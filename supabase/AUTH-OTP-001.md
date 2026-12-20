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
- Modifier le modèle « Magic Link » pour afficher `{{ .Token }}` ; c'est ce modèle que Supabase réutilise pour envoyer un code OTP au lieu d'un lien.
- Vérifier le modèle « Confirm signup » séparément seulement si le projet utilise aussi le parcours classique `signUp()`. La migration OTP utilise `signInWithOtp()` pour l'inscription.
- Ne pas exposer un lien de connexion si un code OTP strict est exigé.
- Vérifier le Site URL et les Redirect URLs autorisées pour `https://makcisscapital.com` et le domaine de test effectivement utilisé.
- Configurer un SMTP personnalisé pour la production afin de fiabiliser la livraison et les volumes d'e-mails ; le service SMTP intégré de test Supabase est limité.

Exemple de corps de message :
`<h2>Code de connexion MAKCISS CAPITAL</h2><p>Votre code à usage unique : <strong>{{ .Token }}</strong></p><p>Ne communiquez ce code à personne.</p>`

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

Cette branche contient le code applicatif. La configuration des modèles e-mail et du fournisseur SMS est une configuration Auth du Dashboard qui ne doit pas être simulée par du SQL. Le projet est actuellement sur l'offre Free et aucun numéro téléphonique n'est encore vérifié dans Auth. L'état exact du fournisseur SMS et des modèles e-mail n'a pas pu être lu ou modifié depuis les actions Supabase disponibles dans cette session. Ne pas fusionner ou annoncer le SMS comme actif en production avant la vérification de ces réglages, la configuration du fournisseur et les tests ci-dessus.
