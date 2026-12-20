# AUTH-OTP-001 — Connexion OTP e-mail et SMS

## Portée

Cette migration remplace la connexion par mot de passe dans l'interface MAKCISS CAPITAL par deux moyens de premier facteur : code par e-mail ou code par SMS. L'adresse e-mail reste l'identifiant principal lors de l'inscription. La connexion SMS est liée ensuite au même utilisateur Auth, après vérification du numéro.

## Préservation

- Aucun utilisateur Auth n'est supprimé.
- Aucun identifiant UUID, rôle, statut, profil, commande ou historique n'est réécrit.
- Les mots de passe déjà présents restent conservés dans Auth, mais l'interface de connexion passe au OTP.
- Le trigger `public.nouveau_profil()` continue de créer les profils avec les métadonnées métier d'inscription.
- La double authentification TOTP existante est maintenue : après le premier facteur OTP, le parcours existant vérifie le niveau AAL et exige le code TOTP du fondateur avant d'ouvrir son espace privé.
- Pour le compte fondateur, l'interface ne propose pas de désactiver le facteur TOTP vérifié ; les autres membres conservent leur gestion MFA actuelle. Toute rotation ou récupération du facteur fondateur doit suivre une procédure contrôlée, pas une désactivation accidentelle depuis le profil.
- Les politiques RLS et les rôles PostgreSQL ne sont pas modifiés.

## AUTH-OTP-002 — AAL2 serveur obligatoire pour le fondateur

Le contrôle central `public.est_fondateur()` est utilisé directement par des fonctions sensibles et par les politiques RLS. Son ancienne condition acceptait aussi un fondateur AAL1 lorsqu'aucun facteur MFA vérifié n'était enregistré. Cette situation pouvait réouvrir l'espace privé après la suppression du facteur.

La migration `supabase/migration50_fondateur_aal2_obligatoire.sql` ferme cette possibilité :
- fondateur actif + jeton `aal2` : autorisé ;
- fondateur actif + jeton `aal1` : refusé, même si aucun facteur TOTP n'est actuellement lié ;
- vendeur, autre rôle ou identité absente : refusé ;
- `SECURITY DEFINER` conservé pour la fonction centrale utilisée par les politiques et fonctions existantes, avec `search_path = pg_catalog` et références de schéma explicites ;
- aucun utilisateur, UUID, rôle, statut, facteur MFA ou historique n'est modifié.

Le fondateur qui perd son TOTP peut encore ouvrir son profil et réenrôler un facteur, mais tous les accès privilégiés restent fermés jusqu'à l'obtention d'un jeton AAL2. Il ne faut jamais interpréter l'absence de facteur comme une autorisation de secours.

La logique a d'abord été testée dans une transaction temporaire sous le rôle `authenticated`, puis la migration persistante a été appliquée au projet Supabase le 20 décembre 2026 (version `20261220183750`, nom `fondateur_aal2_obligatoire`). Le test post-migration, sous le rôle `authenticated`, confirme : fondateur AAL2 autorisé, fondateur AAL1 refusé, vendeur AAL2 refusé, identité absente refusée. Un test RLS distinct confirme qu'un fondateur AAL1 conserve son propre profil (1 ligne) mais voit 0 agent et 0 entrée radar ; le fondateur AAL2 retrouve les 22 agents et 1 123 entrées radar ; le vendeur AAL2 voit 0 ligne dans ces deux tables privées. Les deux tests ont été exécutés dans des transactions annulées et ne modifient aucune donnée métier ni aucun facteur MFA.

## Flux

### Connexion e-mail
1. Le membre saisit son e-mail.
2. Le client appelle `auth.signInWithOtp({ email, options: { shouldCreateUser: false } })`.
3. Le membre saisit le code.
4. Le client appelle `auth.verifyOtp({ email, token, type: 'email' })`.

### Inscription
1. Le nouvel utilisateur choisit son rôle autorisé (client, vendeur ou livreur) et saisit ses informations.
2. Le client appelle `signInWithOtp` avec `shouldCreateUser: true` et les métadonnées métier existantes.
3. Le trigger actuel crée son profil avec le statut de vérification existant.
4. Le membre valide le code e-mail ; le profil et son rôle restent attachés au même UUID.

### Connexion SMS
1. Le membre doit d'abord associer son numéro à son compte e-mail depuis Mon profil.
2. Le site appelle `auth.updateUser({ phone })` et vérifie le code de changement avec `verifyOtp({ phone, token, type: 'phone_change' })`.
3. Après confirmation, le numéro est synchronisé dans `public.profils.telephone`.
4. Les connexions ultérieures utilisent `signInWithOtp({ phone, options: { shouldCreateUser: false } })` puis `verifyOtp({ phone, token, type: 'sms' })`.

Les numéros doivent être au format E.164, par exemple `+34600123456`. Les numéros présents seulement dans `public.profils` ne sont pas considérés comme vérifiés par Auth.

## Configuration Supabase requise avant activation en production

### E-mail OTP
Dans Authentication > Email Templates :
- Modifier le modèle « Magic Link » pour afficher `{{ .Token }}` et retirer `{{ .ConfirmationURL }}` de ce modèle. Dans `signInWithOtp`, Supabase envoie un lien magique si `{{ .ConfirmationURL }}` est présent, et un code OTP si `{{ .Token }}` est présent.
- Le parcours d'inscription de ce site utilise aussi `signInWithOtp({ shouldCreateUser: true }) : il utilise donc le même modèle « Magic Link » pour envoyer le code de validation. Le modèle « Confirm signup » n'est pas utilisé par ce parcours ; il n'a pas besoin d'être modifié pour cette migration.
- Vérifier qu'aucun autre client ou ancien formulaire ne continue d'appeler `signUp()` ou `signInWithPassword()` si l'objectif est d'imposer OTP sur tous les accès.
- Vérifier le Site URL et les Redirect URLs autorisées pour `https://makcisscapital.com` et le domaine de test effectivement utilisé.
- Configurer un SMTP personnalisé pour la production afin de fiabiliser la livraison et les volumes d'e-mails ; le service SMTP intégré de test Supabase est limité.

Exemple de corps de message :
`<h2>Code de connexion MAKCISS CAPITAL</h2><p>Votre code à usage unique : <strong>{{ .Token }}</strong></p><p>Ne communiquez ce code à personne.</p>`

### Blocage serveur des connexions par mot de passe

Le client ne contient plus de connexion par mot de passe, de formulaire de changement de mot de passe ou de lien de récupération ; l'événement `PASSWORD_RECOVERY` ferme la session et renvoie vers l'écran OTP. Cela ne suffit toutefois pas à empêcher un appel direct à l'API Auth. Le fournisseur e-mail reste actif car il est nécessaire à l'OTP ; il faut donc filtrer la méthode au moment de l'émission des jetons.

La solution compatible avec l'offre Free est le hook **Custom Access Token**. Supabase fournit à ce hook `authentication_method` et les méthodes d'authentification présentes dans `claims.amr`. Le hook peut retourner une erreur HTTP 403 et empêcher l'émission du jeton. Le hook **Password Verification Attempt**, qui paraît plus direct, est réservé aux offres Teams et Enterprise : ne pas le retenir pour ce projet Free.

La fonction `public.makciss_access_token_otp_only(jsonb)` a été créée en base par la migration `auth_otp_only_hook` (version `20261220184153`) depuis `supabase/migration51_auth_otp_only_hook.sql`. Elle reste inactive tant que le hook n'est pas sélectionné dans le Dashboard. Elle :
- accepte les premiers facteurs `otp` et `email/signup` seulement si aucun marqueur legacy n'est présent dans `claims.amr` ;
- accepte `totp`, `email_change` et `token_refresh` seulement si la session d'origine contient `otp` ou `email/signup`, sans `password`, `magiclink` ni `recovery` ;
- refuse toute autre méthode avec HTTP 403 ;
- s'exécute sans `SECURITY DEFINER` et ne lit que l'événement JSON ;
- donne `EXECUTE` à `supabase_auth_admin` uniquement et retire les droits de `PUBLIC`, `anon` et `authenticated`.

Après création de la fonction par la migration versionnée, l'activation dans le Dashboard se fait avec l'URI Postgres :
`pg-functions://postgres/public/makciss_access_token_otp_only`.

Le hook ne doit pas être activé avant la configuration du modèle Magic Link en OTP et un test réel de réception du code e-mail. À activer ensuite seulement après ces essais :
- Connexion directe par mot de passe refusée avec HTTP 403.
- Connexion e-mail OTP existante acceptée.
- Inscription OTP d'un nouveau membre acceptée.
- Connexion SMS OTP acceptée après confirmation du numéro.
- TOTP du fondateur accepté après OTP ; accès privé toujours interdit avant AAL2.
- Renouvellement d'une session OTP accepté ; renouvellement d'une session legacy par mot de passe refusé.
- `magiclink` et `recovery` refusés.
- Changement de numéro/e-mail après une session OTP vérifiée toujours fonctionnel.

Les jetons d'accès déjà émis après une connexion par mot de passe peuvent rester valides jusqu'à leur expiration ; le hook bloquera leur renouvellement en vérifiant `claims.amr`. Ne pas supprimer ni remplacer les mots de passe existants dans `auth.users` pour faire ce blocage.

### SMS OTP
Dans Authentication > Sign In / Providers > Phone :
- Activer le fournisseur Phone.
- Configurer un prestataire SMS pris en charge (Twilio, Twilio Verify, MessageBird, Vonage ou Textlocal).
- Renseigner ses identifiants uniquement dans le Dashboard Supabase, jamais dans le dépôt Git, le navigateur ou le code source.
- Après activation et test du fournisseur, passer `smsOtpEnabled` à `true` dans `assets/config.js`, puis reconstruire l'application avec `python3 scripts/construire.py` avant déploiement.
- Vérifier le modèle SMS avec `{{ .Code }}`, la fréquence d'envoi et la durée de validité.
- Configurer CAPTCHA et les limites d'envoi avant ouverture publique.
- Ajouter un numéro de test avec un code fixe pour valider l'intégration sans envoyer de SMS payant ; supprimer ce numéro de test avant production.

## Tests de recette

- Connexion OTP e-mail pour les deux comptes déjà existants.
- Échec de connexion SMS tant qu'aucun numéro n'est associé et confirmé.
- Association SMS d'un compte existant sans changement d'UUID ni de rôle.
- Connexion SMS après association confirmée.
- Inscription d'un nouveau client, vendeur et livreur ; aucun choix public du rôle fondateur.
- Vérifier que le statut de profil suit le trigger existant.
- Connexion du fondateur par e-mail OTP, puis exigence TOTP avant l'espace privé.
- Connexion du fondateur par SMS OTP, puis exigence TOTP avant l'espace privé.
- Vérifier qu'un vendeur n'accède toujours pas aux données privées du fondateur.
- Vérifier les sessions expirées, codes erronés, codes expirés et le délai anti-spam.

## Limites du déploiement

Cette branche contient le code applicatif et les migrations SQL AUTH-OTP-002 et AUTH-OTP-003, toutes deux appliquées au projet Supabase. La fonction du hook OTP strict est créée avec ses droits restreints, mais **le hook lui-même n'est pas activé dans Authentication > Hooks**. L'activation du hook et la configuration du fournisseur SMS doivent être faites dans le Dashboard Supabase, dont les réglages Auth ne sont pas modifiables depuis les actions disponibles dans cette session. Le projet est actuellement sur l'offre Free et aucun numéro téléphonique n'est encore vérifié dans Auth. La logique du hook a passé 15 tests d'autorisation/refus et les droits SQL ont été vérifiés (`supabase_auth_admin` autorisé, `anon`/`authenticated` refusés). Ne pas fusionner ou annoncer l'OTP strict e-mail/SMS comme actif en production avant la configuration du modèle Magic Link, l'activation du hook, la configuration SMS et les tests de bout en bout.
