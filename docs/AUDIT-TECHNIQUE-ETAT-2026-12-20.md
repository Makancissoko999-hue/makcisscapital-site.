# MAKCISS CAPITAL — audit technique et état des travaux

**État au 20 décembre 2026 — branche de travail uniquement**

Ce document distingue les faits visibles dans le dépôt et les captures Cloudflare des points qui nécessitent encore une vérification sur les services de production. Il ne constitue pas une autorisation de fusion, de migration SQL ou de déploiement.

## 1. Architecture observée

- **Site public** : fichiers statiques publiés depuis le dépôt GitHub Pages. Le fichier `CNAME` contient `makcisscapital.com`.
- **Moteur Worker** : `makcisscapital-site`, accessible par `makcisscapital-site.makancissoko999.workers.dev`. Le front-end appelle directement cette URL pour les API et les images.
- **Base et authentification** : Supabase, projet `enwpmycfpbuavyvihiov`.
- **Ressources Cloudflare visibles dans le tableau de bord** : bindings `AI`, `ASSETS`, `EXEMPLES`.
- **KV de production** : namespace `makcisscapital-site-exemples`, environ 43,49 MB et 105 clés au moment de la capture. Ce namespace doit rester inchangé.
- **Workers Routes** : aucune route personnalisée n'était affichée. Comme le site appelle déjà le Worker via `workers.dev`, ne pas créer de route globale `makcisscapital.com/*` sans re-concevoir d'abord la répartition Pages/Worker.
- **DNS** : la zone Cloudflare montrait des enregistrements A et CNAME dirigés vers GitHub Pages, ainsi que des enregistrements de messagerie. Aucun changement DNS n'a été effectué.

## 2. Travaux préparés sur cette branche

### Déploiement et génération du site
- Ajout du binding `previews.ai.binding` dans `wrangler.jsonc`. Le KV de production n'est volontairement pas relié aux aperçus.
- `preview_urls` reste désactivé : aucun aperçu Worker public n'est exposé.
- `scripts/construire.py` rafraîchit maintenant les sources générées avant de minifier et d'empreinter les fichiers.
- Ajout de workflows de validation et de génération des bundles fingerprintés pour les branches de travail non-`main`.
- Le pipeline vérifie la syntaxe Python, JavaScript, le Worker, le typage Deno de la fonction Radar et les références HTML vers les fichiers minifiés.

### MAXIS TV et stockage vidéo
- Les pages publique et membre utilisent désormais `createSignedUrls()` plutôt que des URL publiques permanentes pour les fichiers vidéo.
- Les URL publiques signées sont limitées à une heure.
- La carte vidéo signale les échecs de signature au lieu de supposer que le fichier est lisible.
- La suppression vérifie le résultat de la suppression de la ligne vidéo puis celui du fichier. Le propriétaire et le fondateur sont prévus dans la nouvelle politique.
- Proposition de migration `supabase/migration50_videos_privees.sql` : rendre le bucket `videos` privé et limiter la signature aux vidéos publiées, au propriétaire et au fondateur.
- Test de configuration en lecture seule : `supabase/tests/videos_storage_privacy.sql`.

**Ordre impératif si la migration est approuvée :** publier d'abord le front-end utilisant les URL signées ; appliquer ensuite la migration du bucket ; enfin tester les droits d'un visiteur, d'un membre, d'un propriétaire et du fondateur. La migration n'a pas été exécutée.

### Audio et confidentialité
- `/api/diag-son` refuse la lecture publique, accepte uniquement les envois POST de première partie en `text/plain`, limite le corps à 2 048 caractères et n'enregistre que les 50 derniers diagnostics.
- La politique de confidentialité générée par `scripts/build_site.py` décrit les données de diagnostic audio : pays estimé, étape, erreur, source audio, navigateur et page.
- **Reste à faire :** ajouter une limitation de fréquence au niveau Cloudflare. Le contrôle d'origine ne constitue pas une protection complète contre les requêtes non navigateur.

### Moteur IA
- Le statut Worker ne prétend plus que texte et image fonctionnent sans test.
- Le texte est marqué testé uniquement après une vraie réponse de santé, mise en cache une heure en cas de succès et deux minutes en cas d'échec.
- Les images sont présentées comme configurées mais non testées automatiquement ; aucun rendu d'image n'est généré uniquement pour un test de santé.
- Le front-end peut basculer vers le moteur Supabase lors d'une panne technique ou d'une réponse 5xx du Worker. Les refus, erreurs d'autorisation et limites 4xx ne sont pas contournés.

### Agents serveur
- La fonction Edge `radars` vérifie maintenant les erreurs lors de l'enregistrement de l'état des agents.
- Elle conserve le dernier succès connu lorsqu'un passage échoue.
- Elle renvoie un statut partiel quand une tâche échoue, au lieu de toujours renvoyer un succès HTTP.
- Le workflow GitHub historique `agents.yml` a un résumé final qui fait remonter les échecs des étapes configurées en `continue-on-error`.

## 3. Risques et vérifications encore ouverts

### A. Vidéos
La migration 16 du dépôt crée le bucket `videos` avec `public = true` et une politique de lecture sur tous les objets du bucket. La RLS de la table `videos` protège les métadonnées, mais un bucket public peut permettre le téléchargement du fichier si son chemin est connu.

C'est un risque confirmé dans la configuration du dépôt ; l'accès effectif dans le bucket de production doit encore être vérifié. La migration 50 reste une proposition non exécutée.

### B. Pipelines Radar historiques
- La fonction serveur Supabase `radars` renseigne bien `secteur` pour Radar Europe, Monde et Canada.
- L'ancienne RPC `agent_deposer` de la migration 7 n'insère pas la colonne `secteur`.
- En conflit, elle ne remplace pas le secteur existant ; elle peut toutefois créer de nouvelles lignes sans secteur.
- Le front-end et l'Apporteur d'affaires filtrent sur `secteur`. Les lignes historiques sans secteur sont donc inutilisables pour cette correspondance.
- Les migrations 15 et les notes agents indiquent que les missions Radar Europe, Radar Monde et Veille ont été déplacées sur le serveur toutes les trois heures. Les workflows GitHub historiques `agents.yml` et `radar.yml` conservent néanmoins des déclencheurs planifiés.

**Décision à prendre après vérification de la production :** exécuter `supabase/tests/diagnostic_cron_agents.sql` dans Supabase SQL Editor. Ce fichier est en lecture seule ; il vérifie les jobs `radars`, `agent-apporteur` et `agent-journaliste`, ainsi que les dernières exécutions. Ne pas désactiver les anciens déclencheurs avant d'avoir confirmé que les jobs serveur sont actifs et réussissent.

### C. Fonction Académie
`/api/veille` n'est référencée par aucune page du front-end dans le dépôt ; la fonction Edge `radars` l'appelle pour l'agent Académie. La route est toutefois accessible publiquement et peut lancer une collecte et des résumés IA à la première requête d'une fenêtre de six heures. Un secret serveur partagé ou un autre mécanisme d'accès interne est à concevoir avant d'exposer davantage cette route. Ne pas casser l'agent Académie lors de la protection.

### D. Migrations Supabase
`migration49_registre_inalterable.sql` dans le dépôt ne contient que la note décrivant le registre ; le texte SQL complet est indiqué comme conservé dans l'historique du tableau de bord Supabase. Récupérer et sauvegarder le SQL réellement appliqué avant de toucher au registre.

### E. Deuxième cible Cloudflare
Le build du Worker `makcisscapital-site` a réussi sur une version précédente de la branche, sans URL de Preview (cohérent avec `preview_urls: false`). Cloudflare a aussi signalé une seconde cible `makcisscapital` en échec et non déployée. Le tableau de bord montré par le fondateur affichait `makcisscapital-site` ; l'autre cible peut être ancienne ou séparée. Ne pas la supprimer avant d'avoir lu ses journaux et vérifié ses usages.

## 4. Tests déjà réalisés

- Syntaxe Python : contrôlée par GitHub Actions.
- Syntaxe des fichiers JavaScript du site : contrôlée.
- Syntaxe du Worker : contrôlée.
- Type-check Deno de `supabase/functions/radars/index.ts` : un premier défaut TypeScript a été détecté puis corrigé ; un passage ultérieur a réussi.
- Build du site : 13 bundles minifiés générés ; les références des pages vers les fichiers fingerprintés ont été vérifiées.
- Build Cloudflare Preview : le Worker `makcisscapital-site` a réussi après l'ajout du bloc `previews.ai`, sur un commit antérieur aux dernières améliorations.
- **Non effectués :** tests réels Supabase, application de migration, tests de rôles Storage en production, test mobile réel, test de génération image, fusion et déploiement Pages/Worker.

## 5. État de gouvernance

- Toutes les modifications décrites sont sur `build/safe-hardening-2026-12`.
- La PR n° 1 reste un brouillon ouvert.
- `main` n'a pas été modifiée.
- Aucun déploiement de production ni migration SQL n'a été lancé.
- Aucune ressource KV de production n'a été créée, renommée, supprimée ou remplacée.
- Aucun DNS, route Worker ou secret de production n'a été modifié.

Les décisions financières restent soumises aux règles du fondateur : les agents n'effectuent aucun paiement, retrait ou engagement financier autonome.


## 6. Dernière validation du 20 décembre 2026

- Le workflow PR `Validate MAKCISS working branch` a terminé avec succès sur le commit de tête `414170eb74f8facec77b2c19101c92c8b73edd6f`.
- Le build Cloudflare Preview du Worker `makcisscapital-site` a réussi sur ce même commit. Aucun URL de Preview n'a été émis, car `preview_urls: false` reste volontairement activé.
- Une cible Cloudflare distincte, nommée `makcisscapital`, a signalé un build en échec et « Not deployed » sur le commit `63b577b`. Son rôle et son usage doivent être identifiés ; ne pas la supprimer ni modifier sa configuration avant examen.
- La PR n° 1 reste ouverte en brouillon, non fusionnée. Le dépôt `main` reste intact.
- Les validations CI ne remplacent pas les tests de rôles Storage, les tests fonctionnels mobiles ou l'exécution de la migration 50 sur un environnement Supabase contrôlé.

## 7. Prochaine vérification de production, en lecture seule

Exécuter `supabase/tests/diagnostic_cron_agents.sql` dans Supabase SQL Editor et examiner les résultats des jobs `radars`, `agent-apporteur` et `agent-journaliste`. Cette sortie permettra de décider si les anciens workflows GitHub redondants doivent être désactivés. Ne pas désactiver de déclencheur sur la base de la seule présence du code.


## 8. Vérification complémentaire — migration vidéo

- Le contrôle PR a terminé avec succès sur le commit `cbb26929c3f12548824b7cbb875fc123f70191c2`.
- Le workflow de compilation des bundles fingerprintés a également terminé avec succès.
- Le test de configuration de la migration 50 vérifie désormais la confidentialité du bucket, les opérations de signature, la restriction aux vidéos publiées/propriétaires/fondateur, le maintien de la politique d'upload et les droits de suppression du propriétaire/fondateur.
- Ce test vérifie la définition des politiques dans `pg_policies` ; il ne remplace pas un test fonctionnel avec de vrais comptes de chaque rôle. La migration 50 n'a toujours pas été exécutée.
- La PR n° 1 reste ouverte en brouillon et non fusionnée.


## 9. Audit du circuit commercial — commandes, stock, livraison et facturation

### Capacités déjà présentes (ne pas dupliquer)
- La commande est créée depuis un produit publié. `preparer_commande()` impose le client connecté, le vendeur, le prix et la devise depuis la fiche produit ; le navigateur ne fixe pas ces valeurs.
- `acceptation_auto` peut faire accepter une commande à la création. Sinon le vendeur accepte/refuse.
- `decompter_stock()` décrémente le stock à l'acceptation, et la création vérifie la quantité disponible. Le scénario `scenario_complet.sql` couvre commande trop grande, stock décrémenté, prix imposé.
- Le fondateur attribue le livreur ; le livreur passe en livraison puis confirme la remise avec une preuve photo.
- `facturer_commission()` crée une facture de commission à la transition vers `livree`, en s'appuyant sur la formule du vendeur. La contrainte unique sur `commande_id` et `ON CONFLICT DO NOTHING` empêchent une seconde facture de commission pour la même commande.
- Les vendeurs déclarent le paiement de leurs factures ; le fondateur confirme ou rejette la réception. Le Trésorier automatise facturation/relances mais son code interdit l'encaissement, le déplacement de fonds et la confirmation.

### Risques et points à corriger avant extension

1. **Champs de commande insuffisamment verrouillés — risque de modification des coordonnées / preuve.**
   Dans `avancer_commande()`, les champs immuables comparés sont client, vendeur, produit, quantité, prix et devise. Le contrôle ne compare pas explicitement `adresse_livraison`, `telephone_livraison`, `note` ni `preuve_livraison`. La policy UPDATE permet à tout participant (client, vendeur ou livreur) d'actualiser la ligne. Le code visible ne démontre donc pas une restriction stricte de ces champs aux rôles attendus. Recommandation : matrice de transitions par rôle et liste blanche des colonnes modifiables ; seule la preuve de livraison doit être ajoutée par le livreur autorisé, et les coordonnées de livraison doivent être modifiables uniquement selon une règle métier explicite avant acceptation / avec journalisation.

2. **Annulation après acceptation / restitution du stock — règle métier à formaliser.**
   Le stock est décrémenté à l'acceptation. Le flux standard ne permet pas au client d'annuler après l'état `nouvelle`, mais l'intervention fondateur et les chemins serveur doivent être audités pour confirmer le traitement du stock si une commande acceptée est annulée. Ne pas ajouter une seconde mécanique de stock : compléter `decompter_stock()` / les transitions existantes si le besoin est validé, avec idempotence et journal.

3. **Preuve de livraison : contrôler le propriétaire du fichier et le chemin.**
   La migration de base lie l'upload au livreur attribué et au dossier de commande. Le trigger vérifie seulement que `preuve_livraison` n'est pas vide à la transition `livree`. Ajouter une vérification serveur que le chemin appartient bien au bucket `preuves`, commence par l'identifiant de la commande et a été déposé par le livreur affecté. Vérifier également qu'une preuve ne peut pas être remplacée après validation sans trace.

4. **Catalogue partenaire : exposition d'images et fraîcheur des données.**
   `supabase/functions/catalogue/index.ts` publie jusqu'à 1 000 produits, avec photos publiques, liens, prix et informations commerciales. Le flux est public et cache 5 minutes. Confirmer que chaque champ publié est volontairement public, que les URLs photo sont bien limitées au bucket `produits`, et prévoir pagination / curseur si le catalogue dépasse 1 000 produits. Le catalogue n'expose pas l'identité ni les coordonnées vendeur selon le code.

5. **Commandes multi-vendeurs : modèle actuel = une commande, un produit, un vendeur.**
   La table `commandes` référence un seul `produit_id` et un seul `vendeur_id`. Le panier multi-vendeurs doit donc être traité par sous-commandes distinctes si cette fonctionnalité existe dans l'interface. Vérifier le front-end et les tests avant de modifier le modèle : ne pas introduire un deuxième système de commande.

### Limites de preuve
- Les constats ci-dessus proviennent des fichiers SQL, fonctions et scénarios du dépôt sur la branche de travail.
- `scenario_complet.sql` décrit des tests transactionnels ; il n'a pas été exécuté dans la base de production durant cet audit.
- L'état effectif des policies, triggers et fonctions en production doit être comparé à la base réelle avant toute migration.
- Aucune migration commerciale n'a été exécutée et aucun flux de paiement réel n'a été lancé.


## 9. Audit du parcours commercial et financier — 20 décembre 2026

### Périmètre inspecté
Code de l'application `assets/app.js`, schéma de base `supabase/schema.sql`, migrations 10, 14, 16, 20, 27–29 et 32, ainsi que `supabase/tests/scenario_argent_tv.sql`. Les éléments ci-dessous décrivent le dépôt versionné. L'état exact de la base de production reste à confirmer par le diagnostic SQL en lecture seule.

### Constats vérifiés dans le dépôt

1. **Deux flux d'argent distincts sont présents dans le code.**
   - Le flux client → vendeur est présenté dans le portefeuille par la table `public.paiements` et les RPC `declarer_paiement_commande` et `repondre_paiement`.
   - Le flux vendeur → MAKCISS est implémenté par `factures`, `declarer_paiement` et `confirmer_paiement` dans les migrations 14/16.
   - Cette séparation est cohérente avec la règle « MAKCISS ne détient pas l'argent du client ». Il faut conserver deux écritures métier distinctes et ne pas les fusionner.
   - **Blocage de traçabilité :** la table `paiements` et les deux RPC du premier flux ne sont définies ni dans `supabase/schema.sql`, ni dans les migrations versionnées inspectées. Le portefeuille lit cette table et arrête son affichage si cette requête échoue. La base de production peut toutefois contenir une modification appliquée manuellement hors dépôt ; le diagnostic doit le déterminer avant toute correction.
   - Le scénario `scenario_argent_tv.sql` teste les factures de commissions/abonnements et les moyens de paiement du vendeur, mais ne couvre pas le registre `paiements` client → vendeur.

2. **Incohérence de permissions pour les preuves de paiement.**
   - L'interface permet au client de déposer une image de preuve dans le bucket `preuves`.
   - Dans `schema.sql`, la politique d'insertion `preuves envoi` autorise uniquement le livreur assigné à la commande. Aucune politique client d'insertion de preuve de paiement n'est définie dans le schéma versionné.
   - Sauf permission supplémentaire appliquée hors dépôt, l'envoi de la preuve par le client sera refusé par Storage. La politique de lecture actuelle rend les preuves accessibles aux participants de la commande ; il faudra distinguer preuve de livraison et preuve de paiement, sans élargir les accès à tout le bucket.

3. **Confidentialité acheteur non conforme à la règle fournisseur.**
   - La politique `mes commandes` autorise le client, le vendeur, le livreur et le fondateur à lire la ligne complète de `commandes`.
   - Cette ligne contient notamment `client_id`, `adresse_livraison` et `telephone_livraison`.
   - La politique `mes contacts` autorise également la lecture des lignes de profil des personnes liées à une commande ou une conversation.
   - En l'état du schéma versionné, un vendeur participant à une commande peut donc accéder à des données permettant d'identifier et de contacter l'acheteur. Cela contredit la règle MAKCISS selon laquelle le fournisseur ne doit pas connaître l'identité de l'acheteur.
   - La correction devra passer par une exposition minimale des données (vue/RPC contrôlée), et réserver l'adresse précise au service de livraison et au livreur assigné. Ne pas simplement cacher les champs dans l'interface : les restrictions doivent être côté base.

4. **Le parcours de commande est unitaire, pas un panier multi-vendeurs.**
   - La table `commandes` contient un seul `produit_id` et une seule quantité par commande.
   - L'interface crée une commande depuis la fiche d'un produit ; aucune table panier ou ligne de commande multi-articles n'a été trouvée dans le schéma inspecté.
   - Le découpage automatique en sous-commandes par vendeur n'est donc pas démontré par le code versionné. Il faudra concevoir cette capacité autour du modèle existant, sans ajouter un deuxième checkout concurrent.

5. **Frais et orchestration de livraison incomplets dans le modèle inspecté.**
   - La commande contient l'adresse, le téléphone et l'identifiant du livreur ; l'interface permet au fondateur d'attribuer manuellement un livreur.
   - Le livreur fait passer la commande à « en livraison », puis « livrée » après ajout d'une photo.
   - Aucun champ de frais de livraison ni de montant dû au livreur n'est défini dans `commandes` ; aucun calcul de prix de livraison n'apparaît dans le parcours inspecté.
   - Le plafond de livraison de 2 000 FCFA et le choix de rémunération du livreur (mission ou mensuel) ne sont donc pas contrôlés par ce flux de commande.

6. **Le taux de commission n'est pas figé au moment de la commande.**
   - Le trigger `facturer_commission` lit la formule actuellement enregistrée dans `abonnements` lorsque la commande devient `livree`.
   - Un changement de formule entre l'acceptation et la livraison peut donc modifier le taux qui sera appliqué à la vente déjà engagée.
   - Recommandation : figer le taux applicable au moment clairement défini par la règle commerciale (commande acceptée ou accord contractuel) et calculer la facture à partir de cette valeur immuable.

7. **Le contrat de commission n'est pas une condition du flux de commande standard.**
   - Le flux standard permet de créer, accepter et livrer une commande, puis génère une facture de commission.
   - Le modèle `commandes` ne contient pas de référence à un accord signé ni d'état d'acceptation contractuelle qui bloque l'accès aux coordonnées.
   - Le système séparé `affaires`/Négociateur contient des échanges et validations de commission, mais cela ne démontre pas que chaque commande catalogue est bloquée jusqu'à la signature de son accord. Il faut relier cette règle au flux existant plutôt que créer un deuxième contrat parallèle.

8. **Une erreur de lecture peut masquer des factures.**
   - Dans `vuePortefeuille()`, l'interface vérifie les erreurs de requête des commandes et des paiements, mais pas celle de la requête `factures`.
   - Si la lecture des factures échoue, l'affichage peut présenter un portefeuille sans les commissions dues, au lieu de signaler l'erreur.

### Suite technique préparée
Le fichier `supabase/tests/diagnostic_flux_commercial.sql` est un diagnostic strictement en lecture seule. Il contrôle la présence du registre direct des paiements, les fonctions RPC, les règles RLS, les politiques Storage, le bucket de preuves, les triggers et les colonnes de livraison/commission.

**Aucune migration commerciale n'a été exécutée et aucun flux financier ou droit de production n'a été modifié.** Les corrections de code resteront bloquées jusqu'à comparaison de ces résultats avec la base réelle, afin de ne pas écraser une migration manuelle ou casser un parcours déjà utilisé.


## 10. Audit des privilèges des agents, fonctions SECURITY DEFINER et gouvernance

### Contrôles confirmés dans le code

- `est_fondateur()` vérifie le rôle fondateur actif et, si un facteur MFA est vérifié, exige un JWT `aal2`. C'est la barrière centrale des opérations du fondateur.
- `confirmer_paiement()` exige `est_fondateur()`. Les vendeurs peuvent uniquement déclarer un paiement avec une référence ; ils ne peuvent pas confirmer leur propre paiement.
- `agent_tresorier()` crée les factures d'abonnement, relance les factures en attente et déclenche des alertes pour les retards et les paiements déclarés. Le code examiné ne lui donne pas de fonction d'encaissement, de transfert, de confirmation ou d'annulation.
- `agent_negociateur()` prépare des brouillons. `valider_message_affaire()` exige le fondateur et la double protection pour faire partir les propositions manuelles.
- L'envoi automatique fournisseur est conditionné à `prive_config.envoi_auto = oui`, désactivé par défaut, et plafonné par un quota configuré par le fondateur. Le code de prise en charge exige le contexte serveur. Cette capacité reste une délégation d'envoi externe : elle doit être considérée comme une action commerciale engageante, même si elle ne touche pas aux fonds.
- Les fonctions de commande et de commission s'exécutent côté base et non à partir des prix envoyés par le navigateur.

### Risque prioritaire : clés d'agents non cloisonnées par mission

La table `prive_cles_agents` conserve une empreinte SHA-256 de la clé aléatoire. La fonction `agent_deposer(p_cle, p_table, p_lignes)` valide qu'une clé existe et n'est pas révoquée, puis autorise quatre destinations : `prive_radar`, `prive_actualites`, `prive_agents`, `prive_academie`.

Constat : la fonction ne compare pas le nom de la clé (`prive_cles_agents.nom`) à une identité d'agent autorisée, et ne limite pas la destination selon cette identité. Une clé valide peut donc, dans le code actuel, déposer des données dans toutes les destinations autorisées, y compris modifier l'état et le résultat d'autres agents via `prive_agents`. Un agent ou un poste compromis pourrait ainsi falsifier le statut d'un autre agent ou publier des données dans une autre zone de travail. La clé est forte cryptographiquement, mais son périmètre d'autorisation est trop large.

**Correction recommandée :** remplacer l'autorisation globale par une matrice serveur clé → agent → tables/actions autorisées, vérifiée dans la fonction SQL. Les identifiants d'agent et tables cibles doivent être déterminés côté serveur ou validés contre cette matrice ; ne jamais faire confiance au seul nom envoyé par le client. Séparer au minimum les droits d'écriture Radar, actualités, état d'agent et Académie. Ajouter tests négatifs : clé Radar ne peut écrire que dans Radar ; clé Veille ne peut pas modifier le statut du Trésorier ; clé révoquée échoue ; aucune clé agent ne peut écrire dans les tables financières, profils, commandes ou configuration.

### Risque de supervision : un agent peut écrire son propre statut

Même après cloisonnement par mission, les agents doivent uniquement pouvoir mettre à jour leur propre état et ne pas pouvoir déclarer un succès pour un autre agent. Les statuts critiques devraient être calculés à partir d'exécutions serveur identifiées et journalisées, pas librement fournis dans le JSON d'un agent.

### Contrôles complémentaires à terminer

- Auditer les fonctions `SECURITY DEFINER` restantes pour chaque fonction : droits EXECUTE, vérification de l'identité, paramètres, `search_path`, données retournées, possibilités d'abus et journalisation.
- Vérifier les droits effectifs dans Supabase production : les migrations seules ne prouvent pas que les mêmes privilèges sont actuellement déployés.
- Vérifier les secrets de service et leur exposition dans GitHub Actions, Cloudflare Worker, Supabase Edge Functions et les variables d'environnement ; ne jamais afficher ni copier les valeurs de secrets dans les rapports.
- Ajouter des tests d'isolation des clés agents et des tests de refus pour les fonctions financières.
- Vérifier le réglage de l'envoi automatique en production avant de considérer les invitations externes comme manuelles ou automatiques.

### État
Ce constat est une analyse statique des migrations et du code sur la branche d'audit. Aucun secret n'a été lu ni révélé. Aucune clé n'a été révoquée, aucune fonction SQL n'a été modifiée et aucune migration n'a été exécutée.


## 10. Vérification du circuit Affaires / Négociateur

### Ce qui existe déjà et doit être conservé
- `affaires` et `affaire_messages` centralisent les dossiers de mise en relation.
- Le vendeur peut répondre et accepter/refuser l'affaire ; les contre-propositions de commission suivent un circuit séparé.
- `valider_message_affaire` exige `public.est_fondateur()`. La fonction marque le message comme envoyé et ne crée la conversation de demande qu'à l'étape `brouillon_relation`, après validation du fondateur.
- La migration 29 a renforcé le contrôle : l'acceptation du vendeur prépare un brouillon de mise en relation, puis celui-ci attend la validation du fondateur.
- La contre-proposition automatique n'est possible que si le fondateur configure explicitement `commission_auto_min`. En l'absence de réglage, la contre-proposition reste à décider par le fondateur.
- Le scénario versionné `scenario_negociateur.sql` indique 22 contrôles réussis / 0 échoué le 19 décembre 2026. C'est un résultat consigné dans l'en-tête du fichier, pas une exécution refaite pendant cet audit.

### Ce qui n'est pas encore une signature formelle
- Les éléments versionnés contrôlés montrent un accord et des transitions d'état, mais aucun document contractuel signé, version de clauses figée, empreinte du contrat, identité de signataire ou horodatage de signature n'a été repéré dans `affaires` et `affaire_messages`.
- Le bouton vendeur « J’accepte » traduit l'accord métier dans l'état du dossier ; ce mécanisme ne suffit pas à prouver une signature électronique formelle.
- Le parcours standard `commandes` ne référence pas `affaires` ni un état de contrat accepté. Ainsi, le circuit existant des Affaires ne bloque pas à lui seul les coordonnées ou la suite d'une commande catalogue.
- Pour les fournisseurs externes du Radar, l'envoi peut être manuel par email/LinkedIn ; le fondateur enregistre ensuite que l'invitation a été envoyée. Cela doit rester distingué de la preuve qu'un fournisseur a signé les conditions.

### Direction de correction, sans créer de doublon
1. Faire évoluer `affaires` / `affaire_messages` pour enregistrer une version unique des conditions acceptées et une preuve d'acceptation traçable.
2. Relier le flux standard de commande à cette preuve quand la règle de commission s'applique, avant toute divulgation de données personnelles.
3. Exposer les coordonnées minimales selon le rôle et la phase : acheteur, vendeur, livreur assigné, fondateur.
4. Garder la validation humaine du fondateur pour les conditions contractuelles et financières, sauf mandat explicite déjà paramétré et contrôlé.
5. Conserver un seul dossier d'affaire et un seul accord associé à la commande ; ne pas créer un deuxième module de contrats parallèle.

Le diagnostic SQL en lecture seule a été étendu pour relever les fonctions, permissions, colonnes et politiques réellement présentes en production. Aucun changement de schéma n'est appliqué par cet audit.


## 11. Validation continue de la branche — 20 décembre 2026

Sur la tête `adbc949f6ca8ba0a6480f37733a790f3f117842b` :
- `Validate MAKCISS working branch` : réussi, y compris syntaxe Python, JavaScript navigateur, Worker, contrôle de types Deno des fonctions Edge, compilation des bundles et vérification des références HTML.
- `Build fingerprinted MAKCISS site assets` : réussi, y compris construction du site, vérification des fichiers générés et étape de commit des bundles.
- PR n° 1 : toujours ouverte, brouillon, non fusionnée ; branche marquée mergeable.
- Aucun déploiement de production effectué. Les migrations SQL ajoutées restent des diagnostics ou propositions non exécutés.


### Précision sur les deux types d'affaires et de commission
- **Affaire Radar / marché public :** le message du Négociateur affiche le pourcentage d'apport ; le vendeur peut contre-proposer, et cette fonction est explicitement limitée à `genre = 'radar'`. Le fondateur peut décider ou définir à l'avance un seuil d'acceptation automatique.
- **Affaire Demande / acheteur de la marketplace :** le message vendeur indique que « la commission MAKCISS habituelle s'applique quand la vente est livrée », mais n'affiche pas dans ce message le taux précis ni un mécanisme de contre-proposition équivalent. La commission catalogue est ensuite facturée par le trigger de commande, au taux de la formule vendeur lue au passage à `livree`.
- Ces deux mécanismes ont des finalités différentes : commission d'apport sur le marché gagné d'un côté, commission de vente catalogue de l'autre. Ils ne doivent pas être fusionnés. Le point à corriger est la preuve d'acceptation des conditions exactes applicables à chaque parcours, pas la création d'une troisième commission.


## 15. Audit des secrets serveur et des fonctions Edge

### Bonnes protections confirmées
- `prive_config` est verrouillée par RLS ; la migration 9 révoque les droits de lecture/écriture aux rôles `anon` et `authenticated`.
- Les fonctions Edge `radars`, `envoyer-push` et `envoyer-invitations` construisent leur client Supabase avec `SUPABASE_SERVICE_ROLE_KEY` lue dans l'environnement Deno, pas avec une constante codée en dur.
- `RESEND_API_KEY` est elle aussi lue dans l'environnement de la fonction d'envoi. Aucune valeur de secret n'a été lue ni ajoutée au dépôt pendant cet audit.
- Le dépôt ignore `agents/cle.txt`, emplacement local de la clé agent.

### Risque : un même secret partagé entre plusieurs services
Le code des trois fonctions Edge consulte la même valeur `prive_config.push_secret` :
- `radars` : autorise le déclenchement de la collecte et du traitement des six missions serveur ;
- `envoyer-push` : autorise l'envoi d'une notification vers les appareils d'un membre ;
- `envoyer-invitations` : autorise la préparation et l'envoi d'emails externes, lorsque l'option fondateur et le service email sont actifs.

Conséquence : une compromission de ce secret sur un seul chemin élargirait potentiellement l'accès à plusieurs services sans rapport direct. Ce n'est pas la preuve que le secret a été divulgué ; c'est un défaut de cloisonnement.

**Correction recommandée :** séparer les secrets (`radars_secret`, `push_secret`, `invitations_secret`), limiter chaque secret à son endpoint, migrer les appels pg_net et l'éventuel ordonnanceur externe, puis effectuer une rotation coordonnée. L'ordonnanceur exact de `envoyer-invitations` n'est pas déclaré dans les migrations examinées : il faut identifier sa configuration réelle avant de modifier son secret, afin de ne pas interrompre le service.

### Risque : rotation du secret Push à coordonner
`envoyer-push` met en cache dans une variable de module `push_secret` et les clés VAPID après la première lecture de `prive_config`. Modifier uniquement la valeur en base peut donc laisser des instances Edge déjà chaudes avec l'ancienne valeur. Une rotation devra inclure le redéploiement/recyclage des instances et un test d'envoi réel.

### Limite d'accès à la clé de service
Le code montre que la clé de service vient de l'environnement Deno, mais le dépôt ne permet pas de vérifier les secrets réellement configurés dans le tableau de bord Supabase, leurs dates de rotation, ni les personnes ayant accès à ces paramètres. Ces contrôles restent à faire dans le compte de production ; aucun secret ne doit être copié dans GitHub, le navigateur ou un rapport.

## 16. Fiabilité des invitations commerciales automatiques

### Risque de double envoi en cas d'appels simultanés ou de reprise
- `invitations_pretes()` lit les affaires au statut `brouillon_fournisseur` jugées `envoyer`, mais ne réserve pas ces affaires et ne les fait pas passer dans un état intermédiaire avant de les renvoyer à l'Edge Function.
- Deux appels simultanés à `envoyer-invitations` peuvent donc obtenir les mêmes brouillons avant que l'un des appels ait écrit le statut d'envoi.
- Après un envoi Resend réussi, l'Edge Function appelle `marquer_invitation_envoyee()` mais ne vérifie pas le champ `error` du résultat RPC. Elle incrémente `ok` même si la mise à jour de la base échoue.
- Si l'écriture d'état échoue après l'envoi externe, l'affaire peut rester en brouillon et être renvoyée lors d'un passage ultérieur.

Ce scénario décrit une possibilité technique du code, pas une preuve que des emails ont déjà été envoyés en double. Le dépôt ne révèle pas la configuration réelle du déclencheur externe.

**Correction recommandée :** introduire une réservation transactionnelle avec verrouillage de lignes (`FOR UPDATE SKIP LOCKED`) ou mécanisme équivalent, état `en_cours` avec expiration, clé d'idempotence stable par affaire, vérification obligatoire de la réponse RPC de marquage, puis mécanisme de reprise contrôlé. L'envoi externe et l'enregistrement DB ne formant pas une transaction distribuée, le design doit également traiter les délais d'attente et les réponses ambiguës du fournisseur d'email.

### Garde-fous à préserver
- Le réglage `envoi_auto` est initialisé à `non` par défaut et ne peut être modifié que par le fondateur avec la double protection.
- Le quota quotidien est borné entre 1 et 50.
- L'analyse vérifie l'absence de désinscription et une fenêtre de 30 jours pour les invitations déjà envoyées.
- L'email contient un lien de désinscription ; la liste d'opposition est consultée à l'analyse.
- Ne pas désactiver ces protections lors d'une refonte du mécanisme de réservation.

## 17. Revue du sens de « contexte serveur »

La fonction `public.contexte_serveur()` retourne actuellement `auth.uid() is null`. Or cette condition vaut également pour une requête anonyme : l'absence d'utilisateur authentifié n'identifie donc pas, à elle seule, un serveur de confiance.

Dans les migrations consultées, les principales tables protégées par les triggers concernés (`profils`, `produits`, `verifications`, `commandes`) ne donnent pas actuellement de droits d'écriture au rôle `anon`. Cela limite l'exploitabilité directe dans la configuration déclarée. Le constat est néanmoins une faiblesse de conception : toute future table ouverte à l'écriture anonyme qui réutiliserait ces triggers pourrait hériter d'un contournement.

**Correction recommandée :** remplacer le test « auth.uid() absent » par une preuve de rôle serveur explicite (`service_role` ou contexte de migration/base contrôlé), avec tests séparés pour `anon`, `authenticated`, `service_role` et l'exécution SQL administrative. Auditer tous les appels à `contexte_serveur()` avant de modifier cette fonction, car certains scénarios SQL et triggers historiques s'appuient sur son comportement.

### État
Ces constats proviennent de l'inspection statique du code sur la branche d'audit. Ils ne prouvent ni fuite de secret ni doublon d'email en production. Aucune valeur de secret n'a été consultée, aucune configuration de service n'a été modifiée et aucun email n'a été envoyé pendant l'audit.


## 18. Audit des routes publiques du Worker et des coûts déclenchables

### `/api/veille` — route publique qui déclenche du travail IA
La fonction `apiVeille()` :
- n'impose ni méthode HTTP spécifique, ni secret interne, ni authentification ;
- vérifie une clé KV correspondant à une fenêtre de six heures ;
- en cas d'absence de cache, lit plusieurs flux RSS en parallèle puis appelle le moteur IA pour résumer chaque élément ;
- n'enregistre le résultat dans KV que si au moins une leçon a été obtenue.

Le seul appel applicatif trouvé dans le dépôt vient de la mission Académie de la fonction Supabase `radars`. Cette mission appelle pourtant une URL Worker publique sans secret. Un visiteur externe peut donc déclencher la veille et les appels IA, et des appels simultanés avant la première écriture KV peuvent répéter une partie du travail. Une panne/absence de résultats n'est pas mise en cache, ce qui permet des tentatives répétées.

**Correction recommandée :** authentifier l'appel interne depuis Supabase vers Worker avec un secret propre à la Veille, vérifier la méthode, ajouter un verrou de génération à durée courte et un cache négatif en cas d'échec. Ne pas simplement exiger une origine navigateur : l'appel vient d'un serveur. Le secret doit être distinct de `push_secret` et du secret Radar.

### `/api/diag-son` — CORS n'est pas une authentification
La route vérifie que l'en-tête `Origin` appartient aux deux domaines de production, limite le corps à 2 048 caractères, accepte uniquement `POST` et conserve au plus 50 événements dans KV. Ces limites sont utiles.
Cependant, `Origin` peut être forgé par un client HTTP non navigateur ; cette vérification est une barrière CORS, pas une preuve d'identité. Aucun quota par adresse réseau ou jeton n'est implémenté dans cette fonction. Une personne externe pourrait donc injecter de faux diagnostics et remplacer les entrées utiles dans le journal circulaire.

**Correction recommandée :** maintenir la collecte publique si elle est nécessaire aux téléphones, mais activer une limite de débit Cloudflare sur cette route et valider strictement les champs/tailles autorisés. Ne jamais exposer de route publique de lecture du KV de diagnostics. Le journal ne doit pas recevoir de jetons, de coordonnées personnelles ou d'URL contenant des paramètres sensibles.

### `/api/musique` et `/api/sante`
- `/api/musique` peut déclencher `remplirMusique()` lorsque la région n'a pas encore de morceaux en KV. Le choix de région est normalisé et le résultat mis en cache lorsqu'il existe ; un afflux simultané peut cependant répéter des recherches avant la première écriture.
- `/api/sante` lance un court appel IA si le cache n'a pas de résultat. Le résultat positif est gardé une heure et l'échec deux minutes. Cette limitation réduit le coût, mais la route reste publique et peut déclencher plusieurs tests simultanés au premier accès.

Ces deux routes ont un usage public légitime. Priorité moins élevée que `/api/veille` ; conserver leurs interfaces et appliquer des limites de débit/anti-concurrence sans dégrader l'expérience utilisateur.

## 19. Fiabilité des compteurs de vues MAXIS TV

La fonction `public.video_vue(uuid)` est exécutable par `anon` et `authenticated`. Elle incrémente directement `nb_vues` dès lors que la vidéo est publiée. L'interface limite les appels à une fois par élément vidéo et par chargement de page, mais cette limite est côté navigateur seulement : un client peut appeler la RPC plusieurs fois directement.

Impact : les compteurs de vues peuvent être gonflés artificiellement et la fonction peut générer une charge inutile sur la base. Il ne s'agit pas d'une fuite d'identité ou d'un accès financier.

**Correction recommandée :** conserver la lecture publique, mais enregistrer une vue selon une règle d'unicité (par compte connecté et période, ou jeton visiteur éphémère avec limite journalière), puis incrémenter à partir de cet événement unique. Ajouter des tests de répétition et d'accès anonyme ; ne pas faire confiance au Set JavaScript comme mécanisme de sécurité.


## 12. Stock et cycle de vie des commandes — contrôle approfondi

### Mécanismes existants confirmés
- `preparer_commande()` verrouille la ligne produit avec `FOR UPDATE`, vérifie que le produit est publié, interdit l'auto-achat par le vendeur, contrôle la quantité disponible, puis impose côté base le vendeur, le prix et la devise.
- Si `acceptation_auto` est activé, la commande est créée directement avec le statut `acceptee`.
- Le trigger `decompter_stock` réduit le stock lors du passage à `acceptee`, à la création automatique ou après acceptation manuelle. Le verrou de ligne produit et la vérification du stock protègent le chemin contre les acceptations concurrentes dépassant le stock.
- Le scénario `scenario_complet.sql` couvre la commande automatique, le refus d'une quantité supérieure au stock, le prix imposé par la fiche, et le décompte du stock. Ces contrôles sont présents dans le fichier de test ; ils ne constituent pas une nouvelle exécution en production.

### Limites opérationnelles
- Le parcours standard ne prévoit pas d'annulation client après acceptation. Il n'existe donc pas de restitution automatique du stock après acceptation dans le parcours utilisateur actuellement visible. Si une procédure de remboursement/annulation après acceptation est ajoutée, elle devra restituer le stock une seule fois, avec verrou et journal d'événement idempotent.
- L'acceptation automatique engage immédiatement le stock, mais ne réserve pas de livreur. L'attribution du livreur reste une action manuelle du fondateur.
- La commande est marquée `livree` par le livreur après dépôt d'une photo. Le système de commande ne constate pas lui-même que le client a reçu le colis ni que le paiement direct au vendeur a été encaissé.
- Aucun champ de frais de livraison ni rémunération du livreur n'est présent dans le modèle de commande inspecté. Le plafond de 2 000 FCFA n'est donc pas appliqué par ce parcours.
- La vérification du stock est solide dans la fonction versionnée, mais la disponibilité et les triggers effectivement actifs dans la base de production restent à confirmer par diagnostic.

### Tests complémentaires à ajouter après confirmation de la base réelle
1. Deux commandes simultanées pour le dernier stock disponible : une seule doit être acceptée.
2. Double appel / rejeu d'une transition vers `acceptee` : le stock ne doit être décrémenté qu'une fois.
3. Échec de génération de facture après livraison : l'état livré et la facture doivent rester cohérents et l'erreur observable.
4. Attribution, retrait et réattribution du livreur : chaque transition doit être autorisée et journalisée.
5. Preuve de livraison : vérifier que seul le livreur assigné peut téléverser pour la commande et que le fichier est inaccessible aux tiers.


## 20. Cohérence financière : taux de commission appliqué aux commandes en cours

### Comportement constaté
- À la création de la commande, `preparer_commande()` fige le vendeur, le prix unitaire et la devise depuis le produit publié, mais ne fige pas le taux de commission du vendeur.
- Le vendeur peut changer de formule via `choisir_formule()`, qui met à jour immédiatement `abonnements.formule` lorsque les conditions d'accès sont remplies.
- La commission est créée seulement lorsque la commande passe à `livree`. À ce moment-là, `facturer_commission()` relit la formule actuellement enregistrée et applique son taux à la commande.

### Conséquence
Une commande acceptée peut donc être facturée au taux d'une formule choisie après la commande, et non nécessairement au taux en vigueur lorsque le client et le vendeur ont confirmé la vente. Cela peut faire varier la commission en cours d'exécution, à la hausse comme à la baisse. Le dépôt ne contient pas de test qui établit quelle date doit contractuellement fixer le taux.

### Décision métier nécessaire avant correctif
Définir explicitement l'instant où le taux est acquis :
- à la création de commande ;
- à l'acceptation par le vendeur ;
- ou à la livraison, selon la formule encore active.

Pour une tarification prévisible, la solution technique recommandée est de snapshotter le taux et le code de formule dans la commande au moment que la règle métier choisira, puis de facturer exclusivement depuis ce snapshot. Le changement de formule s'appliquerait alors aux nouvelles commandes, sans modifier les commandes déjà engagées.

Aucune modification de table ou règle de commission n'a été appliquée : cette correction dépend de la règle contractuelle à retenir et doit être couverte par un scénario SQL avec changement de formule entre commande et livraison.


## 21. Preuve de livraison : la base valide actuellement une chaîne, pas le fichier

### Constat vérifié
- `avancer_commande()` exige seulement que `preuve_livraison` ne soit pas vide lorsque le livreur passe la commande à `livree`.
- La politique Storage `preuves envoi` limite correctement l'upload au livreur attribué et au dossier de la commande.
- Toutefois, le trigger de commande ne vérifie pas que le chemin `preuve_livraison` correspond à un objet réellement présent dans le bucket `preuves`, ni que cet objet a été envoyé par le livreur assigné.
- Le scénario `scenario_complet.sql` utilise une valeur de test `<commande-id>/preuve.jpg` sans insérer de véritable objet de stockage. Le scénario teste donc la présence d'un texte, pas l'existence ni l'origine de la photo.

### Impact
Un livreur attribué peut, par appel direct à l'API, fournir un chemin fictif non vide et faire passer la commande à `livree`. Le trigger de commission s'exécute ensuite sur cette transition. Le scénario ne prouve pas qu'une livraison frauduleuse s'est produite en production ; il démontre que cette situation n'est pas empêchée par la validation SQL actuelle.

### Correction recommandée
- Dans le trigger existant, vérifier qu'un objet `storage.objects` existe dans le bucket `preuves`, sous le dossier de l'ID de cette commande.
- Vérifier l'ownership / l'identité de l'uploader quand la colonne de stockage le permet, et ne pas accepter le simple texte fourni par le navigateur.
- Empêcher le remplacement de la preuve après livraison, sauf action de correction du fondateur journalisée.
- Adapter le scénario SQL pour créer une preuve de test réellement présente (ou utiliser un test d'intégration Storage), puis vérifier les cas : chemin fictif refusé, autre commande refusée, autre uploader refusé, vraie photo du livreur assigné acceptée.
- Garder le nom du champ `preuve_livraison` et le bucket `preuves` existants ; corriger le contrôle à leur emplacement au lieu de créer un second système de preuves.

Aucune modification de trigger ou de données n'a été exécutée à ce stade.


## 22. Vérification des limites d'accès aux profils — contrôle satisfaisant dans le schéma versionné

Une ancienne version de `schema.sql` contenait une branche de la policy `mes contacts` qui autorisait la lecture d'un profil dès qu'il possédait un produit publié. Cela aurait exposé les colonnes du profil (dont le téléphone) à tout membre connecté consultant le catalogue.

Le même fichier supprime explicitement cette policy puis la recrée sans cette branche. Dans le schéma versionné final, l'accès aux profils d'autres membres est limité aux personnes partageant une conversation ou une commande ; le fondateur conserve son accès administratif. Le catalogue utilise les champs publics `vendeur_affiche` et `vendeur_pays` stockés sur la fiche produit, sans devoir ouvrir le profil complet.

La table `paiement_vendeur` applique également une séparation utile : les moyens généraux peuvent être affichés, mais les instructions/coordonnées de paiement ne sont lisibles que par le vendeur lui-même, le fondateur ou un client ayant une commande acceptée, en livraison ou livrée avec ce vendeur.

**Conclusion :** pas de fuite générale des profils vendeurs démontrée dans les policies versionnées actuelles. La base de production doit encore être comparée au schéma avant de considérer ce contrôle comme validé en production.


## 23. Confidentialité des commandes — exposition des données acheteur aux autres participants

### Constat confirmé dans le schéma versionné et le front-end

La policy RLS `mes commandes` autorise chaque membre associé à une commande à lire la ligne complète :
`client_id`, `vendeur_id`, `livreur_id`, `adresse_livraison`, `telephone_livraison`, `note`, `preuve_livraison`, prix, état et autres colonnes. PostgREST applique cette policy à la ligne, pas à une liste de colonnes choisie par le front-end : cacher un champ dans l'interface ne le protège donc pas d'un accès API direct.

Le composant `carteCommande()` affiche actuellement l'adresse et le téléphone de livraison à toute personne qui n'est pas le client. Cela inclut le vendeur, le livreur assigné et le fondateur. Le code de lecture utilise aussi `select('*')` dans `vueCommandes()`.

La policy `mes contacts` de `profils` permet par ailleurs la lecture du profil complet des personnes partageant une commande, sans condition sur le statut de la commande. Les colonnes de profil incluent le nom, le téléphone, le pays, la ville et l'entreprise. Ainsi, un vendeur ou un livreur ayant accès à une commande peut aussi interroger directement le profil du client, au-delà des informations affichées par l'écran.

### Impact par rôle

- **Vendeur :** peut obtenir le nom, le téléphone et d'autres attributs du client depuis la commande/profil, alors que le vendeur n'a besoin que des informations strictement nécessaires pour traiter la vente.
- **Livreur assigné :** doit obtenir les données pratiques de remise, mais n'a pas besoin du profil complet du client ni de l'historique commercial.
- **Client :** voit sa propre commande et ses propres coordonnées, ce qui correspond à l'usage attendu.
- **Fondateur :** garde un accès administratif complet via la vérification fondateur, qui doit continuer d'exiger MFA lorsque le facteur est activé.

Ce constat entre en conflit avec le principe de confidentialité acheteur/vendeur et de masquage de l'identité acheteur au fournisseur. Il s'agit d'une capacité de lecture autorisée par les policies versionnées ; cela ne prouve pas qu'un membre l'a exploitée.

### Correction recommandée — réutiliser la commande existante

Ne pas créer une seconde commande, ni une nouvelle table parallèle de livraison. Faire évoluer les lectures du système `commandes` déjà en place :

1. Remplacer la lecture générique des lignes par des fonctions RPC ou vues sécurisées à colonnes minimales, distinctes pour le client, le vendeur, le livreur assigné et le fondateur.
2. Pour le vendeur, retourner l'identifiant de commande, l'article, la quantité, le prix, le statut et les informations de traitement nécessaires ; ne pas retourner automatiquement le téléphone et le profil complet du client.
3. Pour le livreur assigné, retourner l'adresse de remise nécessaire à sa mission et une référence opérationnelle. N'exposer le téléphone ou le nom du client que si une règle de livraison explicite le justifie, avec durée/étape d'accès limitée.
4. Pour le client, conserver sa propre adresse et son téléphone ainsi que les informations commerciales du vendeur nécessaires à sa commande.
5. Pour le fondateur, préserver le contrôle complet avec MFA et journalisation.
6. Modifier les lectures de `vueCommandes()`, `vuePortefeuille()`, les jointures `profils` et les reçus pour utiliser ces contrats de données précis. Supprimer les `select('*')` non nécessaires.
7. Ajouter des tests directs API/PostgREST sous les quatre rôles. Vérifier non seulement les champs affichés, mais aussi que les champs interdits ne sont pas présents dans les réponses SQL/API.

### Déploiement prudent
Il ne faut pas simplement retirer la policy actuelle tout de suite : les écrans commandes, portefeuille, reçus, notifications et discussions utilisent les lectures existantes. La correction doit être livrée dans cet ordre : créer les lectures limitées, adapter et tester tous les écrans, vérifier les accès Storage des preuves, puis seulement réduire les droits de lecture directs. Le changement de policy ne doit intervenir qu'une fois le front-end compatible et les scénarios RLS verts.

Aucun changement de policy, de données personnelles ou de migration de production n'a été exécuté pendant cet audit.


## 24. Intégrité des coordonnées de livraison et des preuves dans les UPDATE de commande

La fonction trigger `avancer_commande()` compare les champs suivants pour interdire leur modification par un membre ordinaire : `client_id`, `vendeur_id`, `produit_id`, `quantite`, `prix_unitaire` et `devise`. Elle verrouille également le changement de `livreur_id` aux membres ordinaires et valide les transitions de statut selon le rôle.

En revanche, la comparaison n'inclut pas explicitement `adresse_livraison`, `telephone_livraison`, `note` ni `preuve_livraison`. La policy UPDATE `faire avancer` autorise le client, le vendeur, le livreur assigné ou le fondateur à mettre à jour la ligne. Un appel API direct peut donc tenter de modifier ces champs hors des boutons proposés par le front-end.

### Risques
- Le vendeur ou le livreur pourrait modifier l'adresse ou le téléphone après création, y compris pour détourner une remise ou altérer le contact prévu.
- Le client pourrait changer les coordonnées après acceptation sans que le vendeur/livreur ait nécessairement validé ce changement.
- Une preuve de livraison déjà enregistrée pourrait être remplacée par un autre chemin tant que la logique générale de transition ne bloque pas ce champ.
- La note de commande peut être modifiée par un participant sans règle explicite, ce qui pourrait changer les instructions logistiques après coup.

### Correction recommandée
- Ajouter une liste blanche de champs modifiables selon rôle et état, dans la fonction trigger existante ; ne pas se fier aux champs désactivés dans l'interface.
- Geler adresse, téléphone et note à l'acceptation, sauf procédure explicite de modification par le client avec confirmation requise du vendeur et du livreur.
- Autoriser `preuve_livraison` uniquement au livreur assigné, une fois la commande en `en_livraison`, vers un fichier réellement présent dans le bucket `preuves` sous le dossier de la commande.
- Après passage à `livree`, rendre le chemin de preuve immuable pour les membres ordinaires ; une correction du fondateur doit être journalisée.
- Ajouter des tests RLS/trigger négatifs : vendeur modifie adresse, livreur modifie téléphone, client modifie l'adresse après acceptation, participant remplace une preuve, membre change le montant ou le vendeur. Chaque action non autorisée doit être refusée.
- Garder le workflow de commande existant et faire correspondre les modifications aux nouveaux contrats de lecture différenciés décrits à la section 23.

Aucun changement de trigger n'a été exécuté.


## 25. Traçabilité incomplète du sous-système `paiements`

### Objets utilisés par le front-end
Le portefeuille appelle actuellement :
- la table `public.paiements` pour les paiements entre client et vendeur ;
- `declarer_paiement_commande(p_commande, p_moyen, p_reference, p_preuve)` pour déclarer le règlement ;
- `repondre_paiement(p_paiement, p_recu, p_motif)` pour que le vendeur confirme ou conteste ;
- le bucket Storage `preuves` pour recevoir le justificatif.

La table `paiement_vendeur` définie dans la migration 14 est différente : elle stocke les moyens et instructions de paiement acceptés par le vendeur. Les factures `factures` représentent les sommes dues à MAKCISS. Ces trois objets ne doivent pas être confondus.

### Écart documentaire
Dans les fichiers de migration versionnés examinés, `schema.sql` et les migrations conservées définissent `paiement_vendeur` et `factures`, mais je n'ai pas retrouvé la définition SQL de la table `paiements`, ni les corps de `declarer_paiement_commande` et `repondre_paiement`. Le scénario `scenario_argent_tv.sql` les utilise et le diagnostic commercial cherche expressément ces objets dans la base.

Cela peut signifier que ces objets ont été créés dans une migration SQL exécutée directement dans Supabase et non versée au dépôt, ou qu'ils proviennent d'une version de base plus récente que l'historique conservé. Le dépôt ne permet pas de trancher.

### Risques et action requise
- Impossible de valider statiquement les restrictions exactes : qui peut déclarer, confirmer, contester, remplacer une preuve ou modifier un montant.
- Impossible de confirmer l'unicité d'un paiement par commande, le verrouillage contre les doubles déclarations, ou l'idempotence d'une confirmation.
- Impossible de démontrer, depuis le seul dépôt, que le montant de paiement est calculé par la base depuis la commande et ne peut pas être choisi par le navigateur.
- Le portefeuille doit traiter les erreurs de lecture des tables `commandes`, `paiements` et `factures` comme de vraies erreurs, et ne jamais les transformer en soldes nuls. Le front-end a été corrigé sur la branche pour prendre aussi en compte l'erreur de lecture des factures.

**Prochaine vérification :** exécuter `supabase/tests/diagnostic_flux_commercial.sql` dans Supabase SQL Editor et récupérer les résultats de ses sections 1 à 11. Il est en lecture seule. Les définitions SQL retournées pour `declarer_paiement_commande` et `repondre_paiement`, les RLS de `paiements` et la policy Storage `preuves` permettront d'établir les droits réellement appliqués. Ne pas lancer une migration de remplacement avant cette comparaison.

Aucune table ou fonction de paiement n'a été créée ou modifiée au cours de cet audit.


## 26. Stabilisation des workflows CI — validation réussie

Les groupes de concurrence des deux workflows avaient une interpolation GitHub Actions invalide : `{{ github.ref }}` au lieu de `${{ github.ref }}`. Cette chaîne constante pouvait regrouper des exécutions distinctes ; le workflow de validation avait `cancel-in-progress: true`, ce qui expliquait des validations annulées.

Correction dans la branche :
- `.github/workflows/validate-branch.yml` : groupe désormais `validate-makciss-${{ github.ref }}`.
- `.github/workflows/build-assets.yml` : groupe désormais `build-assets-${{ github.ref }}`.

Contrôles du commit `a3e8ea71b5f431443fe83f7e0cd2b1e965439e8b` :
- Validation complète : réussie (compilation syntaxique Python, JavaScript navigateur, Worker, Deno Edge Functions, build fingerprinté et contrôle des références HTML).
- Construction des assets : réussie (build site, vérification des assets et commit des bundles générés sur la branche).
- PR n° 1 : ouverte, brouillon, non fusionnée et mergeable au moment de ce contrôle.

Ces résultats valident le pipeline de test et la compilation de la branche. Ils ne constituent pas une validation des permissions réelles Supabase ni un test fonctionnel de production. Aucun déploiement de production n'a été effectué.


## 24. Commandes : champs sensibles modifiables par les participants

La policy `faire avancer` autorise les participants à mettre à jour leur ligne de commande. Le trigger `avancer_commande()` protège bien les identifiants client/vendeur/produit, la quantité, le prix, la devise et interdit au vendeur/livreur de changer le livreur assigné.

Cependant, sa liste des champs immuables n'inclut pas :
- `adresse_livraison` ;
- `telephone_livraison` ;
- `note` ;
- `preuve_livraison`.

En conséquence, un participant qui dispose de droits UPDATE sur la commande peut modifier ces valeurs même sans changer le statut. Le trigger n'impose pas non plus que la preuve reste identique après la livraison. Le client, le vendeur ou le livreur peut donc altérer les instructions de livraison ou remplacer le chemin de preuve via l'API si les autres contrôles de la ligne le permettent.

**Correction recommandée :** définir une liste blanche par rôle et par état dans le trigger existant :
- client : adresse, téléphone et note modifiables uniquement avant acceptation, puis verrouillés ;
- vendeur : aucune modification des coordonnées de livraison ;
- livreur : ne peut pas modifier les coordonnées ni la note ; peut ajouter une seule preuve pendant la transition autorisée vers `livree`, après validation du véritable objet Storage ;
- fondateur : correction exceptionnelle journalisée, sans effacer l'historique.

Il faut ajouter des tests négatifs pour chaque rôle et chaque champ, ainsi qu'un test qui tente de remplacer la preuve après livraison. Cette correction complète les points 21 et 23 ; elle ne doit pas créer un second modèle de commande.


## 27. Restitution du stock après annulation administrative

Le mécanisme `decompter_stock()` décrément le stock uniquement au passage vers `acceptee`. Aucun trigger ou fonction de restitution (`stock_disponible = stock_disponible + quantite`) n'a été retrouvé dans les migrations versionnées examinées.

Le parcours standard autorise le client à annuler seulement une commande encore `nouvelle`. Il ne permet donc pas une annulation client après acceptation. En revanche, `avancer_commande()` laisse le fondateur et le contexte serveur passer au-delà des transitions ordinaires ; une annulation administrative d'une commande déjà acceptée ne déclenche actuellement aucune restitution de stock démontrée.

**Correction recommandée :** compléter le trigger de stock existant avec une restitution idempotente uniquement lors d'une transition valide `acceptee → annulee`, après verrouillage de la commande et du produit, et journaliser le geste administratif. Ne pas restaurer deux fois le stock en cas de répétition de requête ; ajouter un test de double annulation, de commande nouvelle annulée et de commande livrée. Une commande déjà livrée ne doit jamais recréditer le stock par cette règle.

Aucune restitution de stock n'a été exécutée ni ajoutée à ce stade ; l'annulation post-acceptation reste à formaliser comme opération administrative.


## 28. Bucket `preuves` partagé entre justificatifs de livraison et reçus de paiement

### Constat dans les fichiers versionnés

Le schéma crée un seul bucket privé `preuves` et deux règles principales :
- lecture : le client, le vendeur, le livreur affecté et le fondateur peuvent lire les objets rangés dans le dossier de la commande ;
- dépôt : seul le livreur affecté à la commande peut envoyer un objet dans ce dossier.

Deux parcours utilisent pourtant ce même bucket :
- le livreur envoie la photo de livraison depuis `carteCommande()` ;
- le client peut joindre une photo du reçu de paiement depuis `vuePortefeuille()`, avec un chemin de type `<commande-id>/paiement-...`.

La règle de dépôt versionnée ne permet pas au client de téléverser ce reçu ; le champ étant présenté comme conseillé et non obligatoire, la déclaration de paiement sans photo peut rester utilisable, mais le justificatif joint risque d'être refusé. Aucun droit distinct de dépôt de reçu par le client n'a été retrouvé dans les migrations conservées.

### Confidentialité secondaire
La règle de lecture donne aussi au livreur accès à tous les fichiers du dossier de commande, y compris les reçus de paiement qui y seraient déposés après ajout d'une permission. Un justificatif de paiement peut contenir des informations personnelles ou financières qui ne sont pas nécessaires au livreur.

### Correction recommandée
- Séparer les usages par espace de chemin ou par bucket : preuve de livraison réservée au livreur assigné ; reçu de paiement déposé par le client et visible seulement par le client, le vendeur bénéficiaire et le fondateur.
- Si le bucket existant est conservé, utiliser un chemin différencié et des politiques fondées sur le dossier + le type de pièce ; ne pas laisser la politique générale de lecture donner accès au reçu au livreur.
- Modifier l'upload portefeuille pour respecter le chemin retenu et contrôler l'erreur Storage avant d'appeler `declarer_paiement_commande`.
- Ajouter tests d'accès négatifs : livreur ne lit pas le reçu de paiement ; vendeur ne remplace pas la preuve de livraison ; client ne peut pas déposer une preuve de livraison ; client peut déposer son reçu de paiement ; vendeur peut lire uniquement le reçu de son propre paiement.
- Le diagnostic commercial en lecture seule retourne déjà les politiques Storage appliquées au bucket `preuves`. L'exécuter dans la base de production avant de conclure, car un droit ajouté manuellement dans Supabase pourrait ne pas être présent dans le dépôt.

Aucune policy Storage ou pièce stockée n'a été modifiée.


## 29. MFA du fondateur — protection conditionnelle, pas obligatoire

### Comportement constaté
- `public.est_fondateur()` exige le rôle fondateur actif et, si un facteur MFA `verified` existe dans `auth.mfa_factors`, exige `aal2`.
- Si aucun facteur MFA vérifié n'est enregistré, la fonction retourne encore vrai pour un fondateur actif en `aal1`.
- `demarrer()` ne demande un code MFA à la connexion que si Supabase indique `currentLevel = aal1` et `nextLevel = aal2`, ce qui suppose qu'un facteur a déjà été configuré.
- `blocDoubleProtection()` présente l'activation comme « fortement conseillée » au fondateur et autorise explicitement le retrait avec confirmation. Elle ne bloque pas l'accès à Privé lorsque le fondateur n'a pas configuré de facteur.
- La route IA réservée à l'envoi de messages exige, elle, explicitement un JWT `aal2`.

### Impact
La protection MFA fonctionne pour un fondateur qui l'a déjà enrôlée. Mais elle n'est pas obligatoire par défaut : un compte fondateur sans facteur vérifié peut accéder aux opérations protégées par `est_fondateur()` avec un simple niveau `aal1`. Le retrait volontaire du dernier facteur rétablit aussi ce comportement. Cela réduit le niveau de sécurité de l'ensemble des actions SQL qui se basent seulement sur `est_fondateur()`.

### Correction recommandée, avec prévention du verrouillage
1. Vérifier dans Supabase Auth que le compte fondateur de production possède bien un facteur TOTP `verified` et qu'une méthode de récupération est disponible.
2. Préparer l'écran d'inscription MFA obligatoire : tant que le fondateur n'a pas terminé le challenge, ne pas afficher Privé ni les fonctions administratives.
3. Modifier ensuite `est_fondateur()` pour exiger systématiquement un facteur vérifié et `aal2`, avec une procédure de récupération hors bande contrôlée par le propriétaire.
4. Supprimer l'action de retrait du dernier facteur pour le fondateur, ou exiger une procédure de remplacement validée avant désactivation.
5. Ajouter des scénarios : fondateur sans facteur refusé ; facteur en attente refusé ; facteur vérifié en `aal1` refusé ; facteur vérifié en `aal2` autorisé ; retrait du dernier facteur bloqué.

**Important :** ne pas modifier la fonction en production avant d'avoir confirmé l'enrôlement TOTP du propriétaire. La rendre obligatoire trop tôt pourrait verrouiller le compte fondateur et bloquer toutes les opérations administratives. Aucune configuration MFA ou politique d'authentification n'a été modifiée pendant cet audit.


## 29. Vérification du lien de désinscription — jeton imprévisible confirmé

La table `affaires` reçoit un champ `jeton uuid not null default gen_random_uuid()` et un index unique. La fonction publique `se_desinscrire(uuid)` ne modifie que l'adresse email associée au jeton exact ; elle ajoute cette adresse à la liste d'opposition et marque les invitations correspondantes comme refusées.

Le jeton UUID aléatoire généré côté base est un bon mécanisme de lien non devinable dans le modèle versionné. Je n'ai pas trouvé de fonction publique qui permette de lister les jetons ou les affaires. La fonction ne révèle pas l'adresse email dans son résultat, seulement `ok` ou `inconnu`.

**Conclusion :** pas de défaut évident de contrôle d'accès dans le flux de désinscription examiné. Il faut préserver la génération aléatoire et l'unicité du jeton ; ne jamais remplacer le jeton par l'ID séquentiel d'une affaire ou une valeur fournie par le navigateur.

## 30. Formulaire public de partenariat — limite anti-abus non atomique

La table `partenariats` accepte les propositions anonymes et authentifiées. La politique de lecture/traitement est réservée au fondateur ; les champs sont bornés par contraintes (longueurs, email, type). Le trigger impose le statut `nouvelle` et la date serveur, et limite à 5 demandes par email sur 24 h et 60 demandes globales sur une heure.

Cependant, le contrôle anti-abus fait un simple `count(*)` avant insertion, sans verrouillage transactionnel ni compteur atomique. Des insertions simultanées peuvent toutes constater un nombre inférieur au seuil puis dépasser la limite. Le plafond horaire global est aussi vulnérable à une rafale distribuée avant que les autres transactions ne voient leurs insertions.

**Correction recommandée :** remplacer le comptage concurrent par un compteur atomique (clé email + fenêtre) ou une limite Cloudflare Turnstile/rate limit, tout en gardant les contraintes de données et la réception anonyme. Ajouter des tests de charge concurrents. Le seuil actuel doit rester un plafond métier, pas devenir un mécanisme de sécurité présumé suffisant.

## 31. Risque transversal confirmé : `contexte_serveur()` ne prouve pas l'identité serveur

La fonction retourne `auth.uid() is null` et elle est exécutable par `anon` et `authenticated`. Une requête anonyme a précisément `auth.uid() = null) ; elle satisfait donc cette fonction comme un appel serveur.

Les triggers concernés utilisent ce résultat pour contourner certaines protections de profil, de commande et de produit, et les fonctions d'invitation l'utilisent pour autoriser des opérations réservées au serveur. Dans les policies versionnées actuelles, plusieurs tables n'accordent pas d'écriture à `anon`, ce qui réduit certaines voies d'accès direct. Mais la fonction reste une mauvaise frontière de confiance : tout endpoint/RPC anonyme qui obtiendrait un chemin d'écriture ou tout nouveau droit accordé plus tard pourrait transformer cette hypothèse en contournement.

**Correction recommandée :**
- Ne jamais traiter `auth.uid() IS NULL` comme une authentification serveur.
- Remplacer les appels concernés par un contrôle de rôle SQL réel (par exemple `auth.role() = 'service_role'`) ou une fonction privée non exécutable par `anon`/membres, en vérifiant le comportement des tâches pg_cron et des migrations.
- Pour les opérations serveur qui ont besoin d'un secret applicatif, utiliser un secret distinct par service et le vérifier côté Edge avant d'appeler une RPC strictement réservée à `service_role`.
- Ajouter tests négatifs sous `anon`, `authenticated` et tests positifs sous `service_role`, plus scénarios de trigger déclenchés par les flux légitimes.

Ce correctif est prioritaire mais transversal : ne pas changer seulement le corps de la fonction sans inventorier chaque trigger et job qui s'appuie sur elle. Aucune fonction ni permission de production n'a été modifiée.


## 30. Contrats SQL du moteur IA Worker absents de l'historique versionné

### Ce que fait le Worker
La route `/api/ia` transmet le JWT du membre à Supabase REST et appelle `public.ia_reserver(p_action, p_produit)`. En cas d'échec du moteur, elle appelle `public.ia_rendre(p_usage)` pour rendre l'usage réservé. Les commentaires du Worker attribuent à `ia_reserver` la vérification du compte actif, de la propriété du produit, du rôle fondateur/MFA et des quotas.

### Ce que le dépôt permet de vérifier
Dans les migrations SQL et schémas versionnés examinés, je n'ai pas retrouvé :
- la définition de `public.ia_reserver` ;
- la définition de `public.ia_rendre` ;
- la table `public.ia_usages` et ses contraintes d'unicité / index de quota.

Le front-end appelle d'abord le Worker puis utilise la fonction Edge `ia` comme secours. Cette Edge Function valide effectivement le JWT avec `admin.auth.getUser`, lit le rôle et le statut du profil, vérifie la propriété du produit, applique des quotas et exige explicitement `aal2` pour l'action `message`. Mais ces contrôles ne prouvent pas que les RPC du Worker appliquent les mêmes garanties.

### Risques à vérifier dans la base installée
- Une permission `EXECUTE` trop large pourrait permettre d'appeler directement les RPC de réservation/remboursement, hors du Worker.
- `ia_rendre` doit vérifier que l'usage appartient au JWT appelant, qu'il est encore réservé et qu'il ne peut être rendu qu'une fois.
- `ia_reserver` doit vérifier le rôle, l'état actif, le propriétaire du produit et le niveau MFA pour chaque action sensible, pas seulement faire confiance au Worker.
- Les quotas doivent être atomiques ou verrouillés côté base. Dans l'Edge Function de secours, les quotas sont lus par comptage puis un usage est inséré après génération ; deux requêtes simultanées pourraient toutes deux lire un compteur inférieur au plafond avant leurs insertions. Cela ne démontre pas un dépassement réel, mais signale une course possible sur le chemin de secours.
- La route Worker renvoie l'état de santé avant d'appeler `ia_reserver` pour `action = statut`. Cette action ne renvoie pas de données de membre, mais doit rester documentée comme endpoint de santé et non comme preuve d'authentification.

### Prochaine vérification
Exécuter le diagnostic de permissions des fonctions (section 3 du `diagnostic_flux_commercial.sql`, à compléter avec `ia_reserver` et `ia_rendre`) pour obtenir leurs signatures, `SECURITY DEFINER`, droits `EXECUTE` pour `anon` et `authenticated`, et corps SQL. Comparer les résultats à la Edge Function de secours avant toute modification. Ne pas remplacer ces RPC ni désactiver le secours sans savoir quelles versions sont effectivement installées.

Aucune clé API, aucun quota et aucune donnée IA n'ont été modifiés.


## 31. Suppression de compte et effacement des fichiers personnels — parcours non automatisé

### Comportement constaté
- Dans `assets/app.js`, l'écran Profil indique au membre d'écrire à l'adresse de contact pour demander la suppression de son compte et de ses données. Aucun bouton d'effacement ni fonction Edge `deleteUser`/suppression de compte n'a été retrouvée dans le dépôt.
- La politique `confidentialite.html` promet l'effacement des données et des photos de pièce sous 30 jours après demande, sous réserve des éléments à conserver légalement.
- La table `verifications` référence `profils` avec suppression en cascade, mais les fichiers photo sont des objets Storage séparés.
- Pour le bucket `identites`, les migrations déclarent une policy d'upload et une policy de lecture ; aucune policy de suppression ni fonction de nettoyage d'objet n'a été retrouvée.
- Des fichiers de produits, de messages, de vidéos, de publicités et de preuves sont eux aussi stockés dans des buckets distincts. La suppression des lignes SQL ne supprime pas automatiquement tous ces objets Storage.

### Impact
La suppression d'un profil ou d'une ligne `verifications` ne prouve pas l'effacement des photos et fichiers rattachés. Le processus par email peut être traité manuellement par le propriétaire, mais le dépôt n'apporte ni mécanisme contrôlable de purge, ni journal de demande, ni preuve de fin de traitement.

Les commandes et factures peuvent aussi devoir être conservées pour des obligations légales ou des litiges ; une suppression globale en cascade serait donc dangereuse et pourrait détruire une piste d'audit financière.

### Correction recommandée
- Maintenir la demande par email si c'est le canal décidé, mais l'enregistrer dans un dossier de demandes de droits avec date de réception, périmètre, échéance, décision et preuve de traitement.
- Définir une règle de conservation/anonymisation par catégorie : identité, profil, catalogue, messages, preuves de livraison, reçus de paiement, factures et journal.
- Prévoir un traitement serveur privilégié qui supprime ou anonymise les données autorisées, puis supprime les objets Storage correspondants dans chaque bucket ; ne jamais donner aux membres un droit de suppression globale.
- Conserver les pièces légales minimales nécessaires, mais retirer les coordonnées et identifiants non nécessaires lorsque la politique et les obligations applicables le permettent.
- Tester qu'après traitement la pièce d'identité n'est plus lisible, qu'aucun objet lié ne reste dans les buckets concernés, et que les enregistrements à conserver sont anonymisés/justifiés sans casser commandes et factures.

### Limite
Le dépôt ne montre pas le processus manuel éventuellement effectué par email ni les actions faites dans le tableau de bord Supabase. Il ne prouve donc pas qu'une demande réelle a été ignorée ; il révèle l'absence de mécanisme vérifiable dans le code versionné. Aucune donnée personnelle n'a été supprimée ni modifiée pendant cet audit.


## 32. Contrôle des types et de la liste des fichiers Storage

### Bucket public des photos de produits
Le schéma de base crée le bucket `produits` en public avec une limite de 8 Mo, mais sans `allowed_mime_types`. La policy `vendeur depose photos` vérifie uniquement que le premier dossier du chemin correspond à `auth.uid()` ; elle ne vérifie pas que le compte a le rôle vendeur et le statut actif. La policy `photos produits lisibles` autorise `SELECT` sur tous les objets du bucket, sans filtre d'opération ni restriction de rôle.

Le front-end compresse les images produit en JPEG, mais cette règle navigateur n'empêche pas un appel direct Storage d'envoyer un autre type de fichier. Un membre connecté non vendeur/non actif peut donc, selon les permissions effectives de la base, déposer un objet dans son propre dossier du bucket public, sans créer de fiche produit.

Supabase documente qu'une policy `SELECT` couvre à la fois la liste et les téléchargements ; dans un bucket public, les URLs publiques peuvent déjà servir les téléchargements sans policy SELECT. La policy générale du dépôt peut donc exposer l'inventaire des objets (chemins et métadonnées) alors que le site n'a besoin que de télécharger les photos publiques. Référence officielle : https://supabase.com/docs/guides/storage/security/access-control et https://supabase.com/docs/guides/storage/security/permissions.

### Autres buckets
- `publicites` : limite de 8 Mo et MIME JPEG/PNG/WebP, mais la policy d'upload vérifie le dossier utilisateur sans vérifier directement le rôle vendeur actif. L'insertion de la ligne `annonces` est, elle, limitée à un vendeur actif ; un dépôt orphelin reste possible.
- `messages` : bucket privé, dépôt réservé à un participant de conversation et limite de 25 Mo, mais aucun `allowed_mime_types` n'est défini dans le schéma versionné. Le sélecteur document accepte tout fichier ; il faut donc éviter de servir des types actifs ou exécutables sans contrôle.
- `preuves` : bucket privé, limite de 8 Mo, aucun `allowed_mime_types` défini dans le schéma versionné. Les sélecteurs du front-end acceptent `image/*`, mais l'API Storage ne doit pas dépendre de cette restriction cliente.
- `identites` : bucket privé avec limite 8 Mo et MIME JPEG/PNG/WebP ; niveau de restriction plus solide.
- `videos` : bucket défini avec limite 60 Mo et MIME MP4/WebM/QuickTime ; migration 50 proposée en branche rend le bucket privé.

### Correction recommandée
- Pour `produits`, exiger dans la policy d'upload un compte vendeur actif, propriétaire du dossier ; fixer le MIME JPEG (aligné avec le front-end qui compresse en JPEG) et conserver la limite 8 Mo.
- Réduire la policy SELECT au strict nécessaire : les URLs publiques n'ont pas besoin d'une policy générale de lecture sur un bucket public. Si une opération Storage authentifiée spécifique doit rester disponible, utiliser les helpers d'opération documentés et tester séparément listing / téléchargement.
- Pour `publicites`, contrôler également le rôle vendeur actif à l'upload, ou supprimer les objets orphelins lors de l'échec de création de l'annonce.
- Pour `messages` et `preuves`, définir une liste MIME adaptée aux vrais types supportés (images, audio et documents acceptés), en refusant explicitement les contenus exécutables/HTML/SVG si non nécessaires ; conserver les tailles actuelles et tester Android/iOS.
- Ajouter des tests d'upload direct avec un client non vérifié, un vendeur inactif, un MIME non autorisé, un fichier supérieur à la limite et des tentatives de listing d'objets.

L'état des buckets dans le tableau de bord Supabase peut avoir été modifié manuellement ; le diagnostic Storage en lecture seule doit donc être exécuté avant de considérer ces points comme avérés dans la configuration de production. Aucune policy, configuration de bucket ou donnée Storage n'a été modifiée.


## 33. Photos non publiées accessibles via les buckets publics

### Constat dans les parcours existants
- Les photos de produits sont téléversées dans le bucket public `produits` avant la création de la fiche produit. La table force ensuite le statut `en_verification` jusqu'à validation.
- Les images de publicité sont téléversées dans le bucket public `publicites` avant l'insertion de l'annonce, qui commence elle aussi en `en_verification`.
- Les deux buckets sont déclarés `public = true`. Leurs policies `photos produits lisibles` et `publicites lisibles` autorisent `SELECT` pour tous les objets du bucket, sans vérifier que la ligne produit/annonce correspondante est publiée.
- Le front-end peut donc cacher la fiche en attente dans les requêtes SQL, mais ces règles Storage ne tiennent pas compte de son statut.

### Impact
Un visiteur peut potentiellement lister les chemins et métadonnées des objets des buckets et accéder aux images d'éléments pas encore approuvés, ainsi qu'aux fichiers orphelins après un upload interrompu. Les politiques RLS des tables `produits` et `annonces` ne protègent pas les objets Storage.

La documentation Supabase précise :
- les téléchargements d'un bucket public par URL ne vérifient pas les policies ;
- les opérations de liste vérifient les policies ;
- une policy SELECT générale sur un bucket public permet de lister tous les objets correspondants ;
- les policies de liste/téléchargement peuvent être séparées avec les helpers d'opération.
Références : https://supabase.com/docs/guides/storage/security/access-control et https://supabase.com/docs/guides/storage/security/permissions.

### Correction recommandée
- Séparer l'étape de dépôt de l'étape de publication : les médias en attente doivent résider dans un bucket privé.
- Après validation par le fondateur, déplacer/copier l'image vers le bucket public actuel ou la servir depuis un bucket privé via un contrôle de signature qui vérifie que le produit/l'annonce est publié.
- Garder le nom des tables `produits` et `annonces` et les écrans actuels ; n'ajouter qu'une étape de stockage sécurisé dans le workflow de validation.
- Ne pas retirer brutalement les buckets publics : les fiches déjà publiées et le catalogue partenaire utilisent des URL publiques. Préparer une transition compatible, mettre à jour le chemin stocké lors de la publication, tester les anciens médias et nettoyer les objets orphelins après vérification.
- Les policies SELECT des buckets publics ne doivent pas autoriser le listing si le site a uniquement besoin de télécharger les fichiers par URL publique.
- Ajouter des tests : produit en vérification non listable/non téléchargeable ; annonce en vérification non listable/non téléchargeable ; produit publié lisible publiquement ; vendeur ne peut pas publier seul ; ancien média public encore affiché.

Aucune modification de bucket, URL publique ou image de membre n'a été effectuée pendant cet audit.


## 34. MAXIS TV — fichiers vidéo non publiés exposés par le bucket initialement public

La migration 16 crée le bucket `videos` avec `public = true` et une policy `videos lisibles` sur tous les objets du bucket. En parallèle, la table `public.videos` applique une RLS qui masque normalement les vidéos dont le statut n'est pas `publie` aux autres membres. Cette séparation ne protège toutefois pas le fichier lui-même : le bucket public sert un objet par son URL publique, et la policy SELECT générale permet également les opérations de liste.

Conséquence : un membre peut ne pas voir la fiche d'une vidéo en attente dans la table, mais son fichier peut rester accessible via Storage indépendamment de la RLS de la table. Le risque s'étend aux fichiers non publiés et aux vidéos retirées si leur objet n'a pas été supprimé.

### Correction déjà proposée sur la branche
La migration 50 :
- passe le bucket `videos` en privé ;
- remplace la policy de lecture générale par une policy de création d'URL signée limitée aux vidéos publiées, au propriétaire ou au fondateur ;
- limite les opérations SELECT aux signatures `storage.object.sign` et `storage.object.sign_many`, sans autoriser la liste ;
- conserve une permission de SELECT ciblée sur `storage.object.delete_many` pour permettre la suppression Storage, en complément de la policy DELETE propriétaire/fondateur ;
- met à jour le front-end MAXIS TV pour utiliser des URL signées temporaires.

Les contrôles SQL de migration 50 vérifient la configuration des policies, mais les tests réels avec des sessions anon, vendeur, livreur et fondateur restent à exécuter. Les URLs signées sont temporaires ; elles restent accessibles jusqu'à leur expiration, même si le statut change après leur création.

### État de production
La migration 50 est uniquement proposée sur la branche d'audit et dans la PR n° 1. Elle n'a pas été appliquée à Supabase. L'état exact du bucket réel doit être vérifié avec `diagnostic_flux_commercial.sql` avant de conclure sur l'exposition effective en production.


## 35. Matrice des rôles : quatre rôles d'authentification, pas six espaces séparés

Le schéma `role_utilisateur` ne déclare que `client`, `vendeur`, `livreur` et `fondateur`. Le front-end `ROLES` et la navigation appliquent les mêmes quatre valeurs.

Les fournisseurs externes recensés par Radar sont des lignes privées dans `prive_fournisseurs` et des dossiers dans `affaires` ; ils ne constituent pas un rôle membre authentifié. Le dépôt ne contient pas de rôle `fournisseur` séparé ni de rôle `administrateur` délégué. Les fonctions de contrôle administratif vérifient `public.est_fondateur()`, donc elles sont réservées au fondateur.

### Écart avec la matrice métier à six espaces
La matrice discutée pour MAKCISS CAPITAL prévoyait les espaces Client, Vendeur, Fournisseur, Livraison, Administrateur et Super Administrateur/Fondateur. Le système livré n'en implémente que quatre au niveau de l'identité et des permissions.

### Décision d'architecture recommandée
- Ne pas créer un deuxième espace vendeur si le fournisseur commercial vend les mêmes produits et utilise les mêmes commandes ; commencer par un sous-type/capacité du rôle vendeur seulement si les différences fonctionnelles sont confirmées.
- Si les fournisseurs Radar restent des entreprises externes invitées à répondre à des opportunités, conserver le modèle actuel de dossiers d'affaires et invitations ; ne leur donner un compte dédié que si elles doivent vraiment gérer leurs propres offres dans le portail.
- N'ajouter un rôle administrateur délégué que si le fondateur veut déléguer des tâches opérationnelles. Il doit avoir des permissions limitées et nominatives ; il ne doit jamais hériter des droits financiers ou du contrôle du Super Administrateur.
- Garder le fondateur comme rôle de souveraineté, avec MFA obligatoire à mettre en place avant de créer des comptes administrateurs délégués.

Cet écart n'est pas nécessairement un défaut du code actuel : il indique que la matrice initiale n'est pas encore implémentée comme six espaces indépendants. Une confirmation de la séparation métier est nécessaire avant d'étendre l'enum, les pages et les policies RLS. Aucune valeur de rôle n'a été ajoutée.


## 36. Livraison : suivi de commande présent, rémunération et planning absents du modèle versionné

### Capacités déjà présentes
Le flux de livraison est intégré à la commande existante :
- un fondateur attribue `livreur_id` ;
- le livreur assigné peut passer la commande à `en_livraison` ;
- il confirme ensuite la remise avec une preuve ;
- notifications et journal suivent l'attribution et les étapes.

### Éléments métier non retrouvés dans le schéma versionné
La table `commandes` ne contient pas de frais de livraison, de rémunération du livreur, de tarif par mission, de contrat mensuel ni de référence de paiement au livreur. Je n'ai pas retrouvé de table ou fonction versionnée qui gère :
- le choix du livreur entre paiement par mission et forfait mensuel ;
- le calcul de rémunération par course ;
- la limite du tarif de livraison définie pour le corridor Mali ;
- le planning de travail et les jours de repos (5 jours de travail / 2 jours de repos) ;
- le versement ou la validation des rémunérations des livreurs.

La page `livrer.html` présente le recrutement et la livraison avec preuve photo, mais ne documente pas ces mécanismes de rémunération dans le parcours membre.

### Conséquence
Le système sait affecter et suivre un livreur, mais il ne permet pas encore de gérer automatiquement le coût logistique, la dette envers le livreur, ni ses préférences de contrat et de disponibilité. Le portefeuille actuel ne doit pas être interprété comme un système de paie du livreur.

### Correction recommandée
- Conserver `commandes` comme source de vérité de la livraison.
- Définir les règles de frais de livraison et de rémunération avant d'ajouter des colonnes ou fonctions : qui paie, quand le montant est arrêté, comment gérer les annulations, les livraisons échouées et les remboursements.
- Ajouter les informations de rémunération et d'accord du livreur dans un sous-ensemble séparé et clairement autorisé si elles sont individuelles, mais éviter une seconde table de suivi de livraison.
- N'afficher au livreur que ses propres missions, ses conditions et ses paiements ; le vendeur et le client ne doivent pas consulter son dossier de rémunération.
- Ajouter tests de calcul par mission, forfait mensuel, limites de frais, jours de repos, annulation et confirmation de paiement. Aucun agent ne doit déclencher de paiement ou de transfert sans validation humaine du fondateur.

Aucun modèle de rémunération ou planning livreur n'a été ajouté. Le constat porte sur les objets versionnés ; la base réelle doit être comparée avant de conclure à l'absence en production.


## 32. Nouveaux contrôles : Courtier, désinscription et concurrence

### 32.1. Confidentialité du texte libre dans le Courtier
La RPC `public.demandes_ouvertes()` est une fonction `SECURITY DEFINER` exécutable par les membres authentifiés. Elle retourne `details` sans filtrage aux vendeurs actifs. Or le formulaire `Je cherche` dit que le nom et le téléphone ne sont jamais montrés aux vendeurs et invite le client à préciser qualité, couleur, taille et délai. Le texte peut cependant contenir téléphone, email, adresse ou autres coordonnées libres.

**Impact :** les colonnes d'identité sont masquées, mais le contenu libre peut révéler indirectement l'identité et les coordonnées. C'est une exposition par contrat de données, pas une preuve qu'un membre a déjà publié un numéro.

**Correction :** ne plus retourner `details` dans le contrat vendeur de `demandes_ouvertes()`. Garder le texte complet visible au client et au traitement interne. Si certaines précisions sont utiles aux vendeurs, définir des champs structurés explicitement autorisés (qualité, couleur, taille, délai) ou un résumé nettoyé côté serveur, sans prétendre qu'un filtre regex garantit l'anonymisation. Adapter l'écran vendeur et les scénarios RLS/API. Ne pas créer de second système de demande.

### 32.2. Désinscription déclenchée par le simple chargement du lien
Le jeton de désinscription est un UUID généré par `gen_random_uuid()`, unique dans `affaires`. C'est une bonne protection contre la devinette. En revanche, la page `desinscription.html` charge `assets/site.js`, dont le code appelle automatiquement `se_desinscrire(p_jeton)` dès le chargement de la page. Aucun bouton de confirmation ni méthode POST explicite ne précède l'appel.

La RPC ajoute définitivement l'adresse à `prive_desinscriptions` et marque les invitations concernées comme refusées. Un scanner de sécurité email, un aperçu automatique ou un robot ouvrant les liens peut donc désinscrire le fournisseur sans action humaine intentionnelle.

**Correction :** le GET initial doit uniquement afficher une page de confirmation et ne rien modifier. Un bouton explicite doit déclencher une action POST/RPC, avec jeton dans le corps et confirmation de résultat. Prévoir un écran idempotent : une adresse déjà désinscrite reste désinscrite, sans erreur. Garder le jeton UUID existant et la même liste d'opposition.

### 32.3. Vérifications d'identité : contrôle concurrent non atomique
Le trigger `preparer_verification()` recherche une vérification `en_attente` pour le membre, puis autorise l'insertion. L'index `(profil_id)` n'impose pas l'unicité d'une vérification en attente. Deux transactions peuvent effectuer le contrôle avant que l'une d'elles ait inséré sa ligne.

**Correction :** ajouter une contrainte unique partielle sur `profil_id` pour `statut = 'en_attente'`, après diagnostic des éventuels doublons existants. Intercepter la violation de contrainte pour renvoyer un message lisible. Ajouter un scénario à deux sessions concurrentes. Garder l'historique des vérifications refusées/validées.

### 32.4. Courtier : création concurrente de conversation
`proposer_a_demande(p_demande)` recherche une conversation existante pour le vendeur et la demande, puis crée une conversation si elle n'en trouve pas. Aucun index unique ne garantit dans les objets versionnés qu'une seule conversation de demande puisse être créée par vendeur et demande. Deux appels simultanés peuvent donc créer deux conversations et envoyer deux notifications.

**Correction :** ajouter une contrainte d'unicité correspondant à l'identité vendeur + demande dans la structure existante, ou une table de participants/association si le schéma actuel ne peut pas porter cette unicité. Utiliser un verrou transactionnel et traiter le conflit avec récupération de l'identifiant existant. Avant migration, détecter et fusionner/préserver les doublons existants sans perdre les messages.

### 32.5. Partenariats : quotas globaux manipulables par concurrence et absence d'IP rate limit
`preparer_partenariat()` compte les demandes de la même adresse email dans les dernières 24 heures (maximum 5) et toutes les demandes dans la dernière heure (maximum 60), puis autorise l'insertion. Le comptage n'est pas protégé par verrou atomique : plusieurs transactions peuvent constater un compteur inférieur au seuil puis insérer en parallèle. Le quota global ne différencie pas les adresses IP / origines ; un acteur peut consommer la capacité commune avec plusieurs emails.

**Correction :** conserver les plafonds métier, les rendre atomiques avec une table de compteurs/clé de fenêtre et verrouillage ou une autre stratégie résistante à la concurrence. Ajouter une limite de débit Cloudflare au formulaire public et éventuellement Turnstile comme seconde barrière. Ne pas utiliser l'adresse IP comme seule identité du partenaire. Ajouter tests de rafale concurrente et d'épuisement du quota.

### 32.6. Contrôles de fréquence généraux
La fonction `freiner()` compte les lignes existantes pour une identité et une période, sans verrouillage/advisory lock par identité. Elle limite par utilisateur authentifié ; quand `auth.uid()` est NULL, elle ne compte rien et retourne immédiatement. Les triggers existants sont surtout attachés à des actions authenticated, mais le même helper ne doit pas être réutilisé pour protéger seul une action anonyme.

**Correction :** garder les limites et ajouter une réservation atomique par clé de quota/identité/fenêtre. Pour les routes publiques, appliquer une limite réseau à l'edge (Cloudflare) et un contrôle applicatif distinct. Un quota ne doit jamais pouvoir être contourné en ouvrant plusieurs connexions simultanées.

### 32.7. Ce qui est déjà correctement limité
- `agent_passage()`, `alerter()` et les fonctions de notification internes sont révoquées des rôles `public`, `anon`, `authenticated` dans les migrations consultées.
- `invitations_pretes()` et `marquer_invitation_envoyee()` sont accordées uniquement à `service_role`.
- `se_desinscrire(uuid)` est publique (anon/authenticated) par conception afin de fonctionner sans compte, mais le jeton doit rester non devinable et le GET ne doit pas muter l'état.

Ces constats sont basés sur les fichiers versionnés. Ils ne remplacent pas la lecture des policies, contraintes et fonctions effectivement installées dans Supabase production.


## 33. File d'invitations : protections existantes et limites de livraison

### Protections existantes
- L'envoi automatique est désactivé par défaut ; le fondateur peut l'activer avec `regler_envoi_auto()`, qui exige `est_fondateur()`.
- Le quota configuré est borné entre 1 et 50 sur 24 heures.
- L'analyse en trois passes vérifie le fournisseur, le domaine email, l'opportunité et l'opposition.
- La fonction d'analyse bloque une entreprise déjà invitée dans les 30 derniers jours.
- Les RPC `invitations_pretes()` et `marquer_invitation_envoyee()` sont exécutables uniquement par `service_role`.

### Défauts de la file
- `invitations_pretes()` sélectionne les affaires encore en `brouillon_fournisseur` et leurs messages `brouillon`, mais ne les réserve pas et n'écrit aucun état transitoire.
- Deux exécutions peuvent donc renvoyer les mêmes lignes, même si les fonctions sont restreintes à `service_role`.
- Le quota 24 h compte uniquement les affaires déjà marquées comme envoyées. Les envois en cours ne réservent aucune place de quota.
- Après une réponse positive de Resend, l'Edge Function appelle `marquer_invitation_envoyee()` sans inspecter le résultat `error` de la RPC. Elle incrémente `ok` même si la transaction de marquage échoue.
- Si l'envoi externe réussit mais que la réponse réseau se perd, ou si la mise à jour SQL échoue, il n'existe pas de moyen fiable de savoir si l'email a été accepté par le fournisseur. Un nouvel essai peut produire un doublon.

### Correction recommandée
- Ajouter une réservation transactionnelle dans `invitations_pretes()` avec `FOR UPDATE SKIP LOCKED`, statut/jeton de réservation et expiration, puis renvoyer seulement les dossiers réservés à l'exécution concernée.
- Compter les réservations actives avec les envois déjà réussis dans le quota des 24 h.
- Faire vérifier par `marquer_invitation_envoyee()` l'identifiant de réservation et l'état attendu ; exiger une mise à jour d'une seule affaire et d'un seul message.
- Dans l'Edge Function, inspecter `error` et le nombre de lignes retourné ; ne jamais annoncer `ok++` si la base n'a pas confirmé le marquage.
- Utiliser une clé d'idempotence stable si Resend la prend en charge dans l'API configurée. Vérifier la documentation de la version de Resend avant de s'appuyer sur ce mécanisme. Sinon, implémenter une file de réconciliation pour les réponses ambiguës, avec contrôle d'événement webhook/fournisseur plutôt qu'un renvoi immédiat.
- Prévoir le délai de réservation, le nettoyage des réservations expirées et une reprise sans doublon. Une réservation expirée ne doit pas signifier automatiquement que l'email n'a pas été envoyé.

### Tests obligatoires
1. Deux exécutions concurrentes : un seul worker obtient la réservation.
2. Quota : les réservations actives + emails envoyés ne dépassent jamais le quota.
3. Désinscription ajoutée pendant qu'un dossier est réservé : le worker doit revalider avant l'appel externe ou annuler la réservation.
4. Resend refuse le message : affaire relâchée/échec, sans état envoyé.
5. Resend accepte, marquage SQL réussit : un seul envoi comptabilisé.
6. Resend accepte, marquage SQL échoue : pas de renvoi automatique aveugle ; dossier en réconciliation.
7. Jeton de réservation périmé : un autre worker peut reprendre seulement après vérification de l'état externe.

Aucun email n'a été envoyé pendant l'audit et aucune file réelle n'a été modifiée.


## 37. Revalidation CI de la branche — commit courant confirmé

Commit de tête contrôlé : `43a908308a1232a20e2a9de761bdffef9cb0bc74`.

Les deux workflows ont terminé avec succès sur ce commit :
- `Validate MAKCISS working branch` : succès. Toutes les étapes sont vertes, dont la syntaxe Python, JavaScript navigateur, syntaxe Worker, contrôle Deno des Edge Functions, construction fingerprintée et validation des références HTML.
- `Build fingerprinted MAKCISS site assets` : succès. Syntaxe, construction du site, contrôle des assets et commit des bundles générés réussis.

La PR n° 1 pointe bien sur ce commit, reste ouverte et en brouillon, et GitHub la signale mergeable. Elle contient 41 fichiers modifiés.

**Portée du résultat :** ces tests valident le code et la génération des assets de la branche. Ils ne valident pas les policies, fonctions SQL et données de la base réelle, ni les comportements de l'application avec de vrais comptes, appareils mobiles et fournisseurs externes. Aucun merge ni déploiement n'a été exécuté.


## 34. Autorisation des clés agents : fonction trop large et état agent usurpable

### Constat
La table `prive_cles_agents` conserve une empreinte SHA-256, un nom libre, un booléen de révocation et une date d'utilisation. La fonction `agent_deposer(p_cle, p_table, p_lignes)` :
1. valide que l'empreinte existe et que la clé n'est pas révoquée ;
2. met à jour sa date d'utilisation ;
3. choisit la destination à partir de `p_table` ;
4. autorise quatre tables : `prive_radar`, `prive_actualites`, `prive_agents`, `prive_academie`.

Aucune vérification ne relie l'identifiant de clé à un agent précis ni à une liste de destinations permises. Une clé valide peut donc écrire dans les quatre destinations. En particulier, une clé créée pour Radar peut modifier le statut/résultat d'un autre agent via `prive_agents`. Le secret est fort et stocké sous forme d'empreinte ; le problème est l'autorisation après authentification.

Le script `scripts/vers_supabase.py` accepte la clé, la table et les lignes comme paramètres génériques. Il ne prouve pas l'identité de l'agent appelant.

### Correction recommandée
- Ajouter à la clé un identifiant d'agent canonique et un ensemble d'autorisations serveur (pas un nom fourni par le client).
- Définir les droits : Radar Europe/Radar Monde → seulement les entrées Radar de leur source ; Actualités → seulement actualités ; Académie → seulement documents Académie ; aucun agent local ne peut modifier `prive_agents`.
- Écrire le statut d'un agent exclusivement depuis son exécution réelle via une fonction serveur dédiée et non depuis une clé de collecte.
- Lier la clé à un agent et, si nécessaire, à un emplacement d'exécution ; le nom d'affichage est un libellé, pas une preuve d'identité.
- Pour chaque clé, valider la table, la source, le nombre de lignes, les domaines d'URL, et le schéma de chaque objet JSON côté serveur.
- Limiter l'EXECUTE de la RPC au minimum nécessaire et envisager un endpoint Worker/Edge qui authentifie et transmet les dépôts, plutôt que d'exposer une RPC générique à `anon`.
- Migrer en phase : créer les nouvelles clés cloisonnées, faire migrer les producteurs et tests, surveiller les dépôts, puis révoquer les anciennes clés seulement après preuve que les anciens producteurs ne les utilisent plus.

### Tests négatifs obligatoires
- Clé Radar Europe → Radar autorisé uniquement ; Actualités, Académie et statut d'agent refusés.
- Clé Actualités → Actualités autorisées uniquement.
- Clé Académie → Académie autorisée uniquement.
- Clé inconnue/révoquée → refus.
- Tentative d'utiliser une clé d'un autre agent ou de modifier l'état d'un autre agent → refus.
- Une exécution réussie et un échec réel mettent à jour le statut par le chemin de supervision officiel, non par la clé de collecte.

Aucune clé existante n'a été révoquée et aucune RPC n'a été modifiée pendant cet audit.


## 38. Négociateur Radar — contrôle de l'accord de commission

### Chemin nominal vérifié dans le code
1. Le fondateur règle `commission_pct` sur le brouillon avant d'envoyer la proposition au vendeur.
2. Le message envoyé au vendeur précise la commission d'apport et lui propose d'accepter ou de refuser.
3. Le vendeur ne peut décider que sur une affaire dont il est le vendeur et dont l'étape est `attente_vendeur`.
4. `decision_vendeur(true)` ne conclut pas directement le dossier : il appelle `accord_affaire()`, qui place un message en brouillon à valider.
5. Le fondateur confirme ce message via `valider_message_affaire()`. Le dossier passe alors à `conclue`.
6. Le vendeur peut ensuite déclarer le marché gagné. `declarer_marche_gagne()` vérifie le vendeur propriétaire, le type Radar, l'étape `conclue`, le montant et la devise, puis crée une facture d'apport. La contrainte unique `factures.affaire_id` et le changement d'étape vers `gagnee` empêchent une seconde facture sur le chemin nominal.

### Contre-propositions
- Le vendeur peut proposer un pourcentage inférieur au taux MAKCISS, dans une fourchette de 0,5 à 30 %.
- Sans seuil automatique configuré, la proposition attend la décision du fondateur via `decider_commission()`.
- Si le fondateur a défini `commission_auto_min`, une contre-proposition au moins égale au seuil est acceptée automatiquement par la fonction SQL ; celle-ci crée encore un brouillon de mise en relation qui doit être validé par le fondateur.
- La règle de seuil est modifiable uniquement par le fondateur et peut être supprimée pour revenir à une décision au cas par cas.

### Conclusion et tests manquants
Aucun raccourci direct permettant au vendeur de créer lui-même la facture d'apport avant accord n'a été retrouvé dans ce chemin versionné. Le vendeur ne peut passer à `conclue` qu'après la décision et la validation du message par le fondateur.

Le scénario `supabase/tests/scenario_negociateur.sql` couvre le chemin nominal : message envoyé après validation fondateur, acceptation du vendeur, validation fondateur de la mise en relation, déclaration du marché gagné par le bon vendeur et facturation de la commission. Il ne couvre pas encore :
- contre-proposition refusée par le fondateur ;
- contre-proposition acceptée manuellement ;
- seuil d'acceptation automatique configuré / retiré ;
- deux décisions concurrentes sur la même affaire ;
- seconde tentative de déclaration du marché gagné et vérification qu'une facture unique demeure.

Ces cas doivent être ajoutés au test transactionnel avant toute extension du mécanisme. Aucun taux de commission, seuil automatique ou contrat n'a été modifié.


## 35. Accord d'affaires, messages du Négociateur et preuve de signature

### Protections présentes
- Le vendeur répond uniquement si l'affaire l'attend ; `decision_vendeur()` verrouille la ligne avec `FOR UPDATE`.
- Une acceptation vendeur fait passer l'affaire à `brouillon_relation` et crée un brouillon de message de mise en relation.
- Le message reste en brouillon jusqu'à `valider_message_affaire()`, réservée au fondateur via `est_fondateur()`.
- À la validation du fondateur, le système crée la conversation entre les deux parties et publie le message d'ouverture ; le fondateur peut corriger le texte avant l'envoi.
- Les messages visibles dans l'espace membre sont filtrés selon le rôle et la phase du dossier. Les brouillons ne sont pas visibles aux parties ordinaires.
- Le Négociateur ne contacte donc pas automatiquement les deux membres à chaque correspondance ; la validation humaine existe bien.

### Limite juridique et probatoire
Les structures `affaires` et `affaire_messages` enregistrent l'état du dossier et les messages envoyés. Je n'ai pas retrouvé de document contractuel signé, version des conditions figée, empreinte du document, identité vérifiée du signataire, horodatage de signature ou preuve de consentement cryptographique.

Le bouton `J'accepte` du vendeur enregistre une décision métier dans l'application ; il ne constitue pas à lui seul la preuve qu'un contrat formel a été signé. Le même circuit ne doit donc pas être décrit comme une signature électronique formelle sans intégrer le niveau de preuve requis.

### Correction recommandée
- Conserver `affaires`, `affaire_messages`, les transitions et la validation humaine existantes.
- Ajouter à ces objets une version des clauses présentées, l'identité de la partie, l'instant de l'acceptation, la méthode de confirmation, l'empreinte du contenu exact accepté et une trace inaltérable.
- Pour toute signature formelle nécessitant un niveau de preuve supérieur, intégrer un prestataire de signature électronique approprié et conserver son reçu de preuve, plutôt que d'inventer une case à cocher qui serait présentée comme une signature qualifiée.
- Relier l'accord accepté à la commande existante uniquement lorsque le parcours commercial l'exige, et bloquer la divulgation des coordonnées avant l'accord applicable.
- Séparer clairement accord commercial dans l'application, acceptation de commission et signature électronique d'un document contractuel.

Aucun modèle d'accord ni aucune preuve de signature n'ont été ajoutés pendant cet audit.


## 39. Diagnostic Supabase élargi — lecture seule

Le script `supabase/tests/diagnostic_flux_commercial.sql` a été complété pour examiner aussi :
- les RPC `ia_reserver`, `ia_rendre`, `agent_deposer`, `contexte_serveur` et `est_fondateur`, avec leur définition, `SECURITY DEFINER`, paramètres de fonction et droits EXECUTE ;
- la présence, les colonnes et les policies des tables `prive_cles_agents`, `prive_config` et `ia_usages` ;
- la configuration réelle des buckets `produits`, `publicites`, `messages`, `preuves`, `identites` et `videos` ;
- toutes les policies de `storage.objects`, afin de repérer des règles supplémentaires ou des règles manuelles qui changeraient les conclusions statiques ;
- les privilèges INSERT/UPDATE/DELETE de `anon` et `authenticated` sur les tables sensibles.

Le diagnostic ne réalise aucune écriture. Il doit être exécuté dans Supabase SQL Editor avec un rôle capable de lire le catalogue système. Les résultats permettront de comparer le schéma versionné à la base réellement installée ; ils ne sont pas encore disponibles dans cette conversation.

## 40. Confirmation du workflow d'accord de commission Radar

La revue des fonctions `decision_vendeur`, `contre_proposer_commission`, `decider_commission`, `accord_affaire`, `valider_message_affaire` et `declarer_marche_gagne` confirme le chemin nominal :
- la commission est réglée par le fondateur avant l'envoi ;
- le vendeur reçoit une proposition qui précise le taux et peut accepter, refuser ou proposer un taux inférieur ;
- une contre-proposition attend le fondateur, sauf si celui-ci a explicitement configuré un seuil d'acceptation automatique ;
- même après accord du vendeur, la mise en relation est préparée en brouillon puis validée par le fondateur ;
- le vendeur ne peut déclarer le marché gagné qu'après l'étape `conclue`, et la fonction crée alors la facture d'apport.

Le test `scenario_negociateur.sql` couvre le chemin nominal et le contrôle de propriété du vendeur. Il manque encore des cas pour les contre-propositions acceptées/refusées, le seuil automatique, les décisions concurrentes et la répétition de déclaration du marché gagné. Aucun contournement direct n'a été démontré dans le chemin nominal versionné ; ces tests complémentaires restent nécessaires.


## 41. MAXIS TV — licence des morceaux Audius non vérifiée par titre

### Écart entre commentaire et implémentation
Dans `worker/index.js`, un ancien commentaire indique que MAXIS TV utilise des enregistrements sous licence libre de Wikimedia Commons. Le code actuel interroge en réalité l'API Audius (`/tracks/search` et `/tracks/trending`) pour sélectionner les morceaux.

La fonction `propreAudius()` :
- filtre les morceaux streamables, non gated, non supprimés, non signalés IA, récents et avec un minimum d'écoutes ;
- filtre les titres/étiquettes pour tenter d'écarter reprises, remix, contenus explicites et titres ressemblant à des chansons avec paroles ;
- ne lit pas la licence individuelle du morceau ;
- remplace cette information par la chaîne fixe `licence: "Audius"`.

La plateforme affiche le titre, le nom de l'artiste et un lien vers sa page Audius, ce qui donne une attribution minimale, mais ne prouve pas le droit de réutiliser chaque morceau dans une chaîne commerciale, une publicité ou une vidéo promotionnelle.

### Conditions Audius consultées
Les conditions officielles Audius (version datée du 5 octobre 2025) prévoient une licence de contenu accordée par les créateurs à Audius qui couvre notamment les services tiers utilisant l'API. Les contenus sont par défaut accessibles aux services tiers via l'API et soumis à l'Open Music License ; le créateur peut désactiver l'accès API et peut choisir une licence alternative Creative Commons. Les restrictions choisies par le créateur s'appliquent aussi aux usages via l'API.

Les variantes possibles comprennent des licences autorisant l'usage commercial (CC BY, CC BY-SA, CC BY-ND) et d'autres qui l'interdisent (CC BY-NC, CC BY-NC-SA, CC BY-NC-ND). Il ne faut donc ni supposer que tous les morceaux Audius sont interdits à tout usage commercial, ni supposer que chaque morceau peut être utilisé sans restriction. Il faut vérifier le régime choisi pour chaque piste et les conditions du fournisseur.

La documentation OpenAPI officielle Audius expose un champ facultatif `license` dans les données de morceau (track response). Le code MAKCISS ne lit pas ce champ et le remplace par la chaîne fixe `licence: "Audius"`. C'est l'écart précis : les restrictions par piste ne sont pas conservées ni appliquées.

Références officielles :
- Conditions Audius, auditeurs et créateurs, pages 6–7 : https://audius.co/documents/TermsOfUse.pdf
- Mise à jour Audius expliquant les licences et l'Open Music License, 8 juillet 2025 : https://blog.audius.co/posts/audius-terms-of-service-update
- Documentation développeur Audius sur les métadonnées des morceaux et les champs licence : https://docs.audius.co/sdk/tracks/
- Conditions API Audius, 2 juillet 2025 : https://artist-coins.audius.co/documents/ApiTerms.pdf

### Risque complémentaire : cache persistant
Le Worker conserve en KV les résultats de recherche Audius (titres, artistes, URL de streaming et champ licence fixe) sous une clé régionale partagée, environ 12 heures, et les rafraîchit avec un cron.

Les conditions API officielles Audius du 2 juillet 2025 indiquent que le cache de contenu ou de données consommateur doit être limité à la session nécessaire au fonctionnement de l'API/de l'application et devenir inaccessible à la fin de cette session. Un cache KV partagé entre utilisateurs et conservé 12 heures par région ne ressemble pas à un cache limité à la session de chaque utilisateur. Ce point paraît incompatible avec le texte des conditions API, au moins pour le contenu/métadonnées relevant de leur définition. Il doit être clarifié par écrit auprès d'Audius ou corrigé avant de continuer à faire dépendre la chaîne de cette persistance.

### Correction recommandée
- Conserver un seul moteur de musique MAXIS TV, mais ajouter un contrôle de licence par morceau avant de l'inscrire au catalogue.
- Lire et conserver le vrai champ licence lorsqu'il est disponible ; sinon marquer le droit comme « non vérifié » et ne pas utiliser le morceau dans les espaces commerciaux/promotionnels tant qu'une autorisation explicite n'est pas obtenue.
- N'accepter en priorité que les licences permettant l'usage envisagé, avec respect des conditions d'attribution et, le cas échéant, de partage à l'identique ; les licences NC doivent être exclues de toute utilisation commerciale.
- Conserver les preuves d'autorisation (type de licence, URL de la piste, identité de l'artiste, date de vérification, restrictions) afin de pouvoir démontrer le droit d'utilisation.
- Remplacer le libellé générique `Audius` par le vrai type de licence ou par un statut explicite « droits non vérifiés ».
- Faire valider le cache KV de 12 h au regard des conditions API Audius avant d'étendre le service.
- En l'absence de preuve de licence, utiliser des compositions originales ou des morceaux dont les droits commerciaux sont documentés et conservés.



### Précision sur le champ de licence API
La référence OpenAPI Audius indique que `license` est une propriété facultative de la réponse GET /tracks. L'absence de valeur doit être traitée comme « non vérifiée » dans MAKCISS ; elle ne permet pas de conclure à une licence commerciale ouverte. Références officielles :
- Conditions Audius, clauses Creator Content License et Open Music License (5 octobre 2025) : https://audius.co/documents/TermsOfUse.pdf
- Blog Audius sur le fonctionnement de l'Open Music License et les paramètres des créateurs : https://blog.audius.co/posts/audius-terms-of-service-update
- Schéma API officiel, GET /tracks et propriété facultative `license` : https://docs.audius.co/api/
- Conditions API Audius, section Content and Data Protection (2 juillet 2025) : https://artist-coins.audius.co/documents/ApiTerms.pdf

Le filtrage technique actuel améliore l'adéquation des morceaux, mais ne doit pas être interprété comme une validation des droits. Aucun morceau n'a été supprimé ni aucun paramètre Audius modifié pendant cet audit.


## 42. Envoyeur d'invitations — idempotence et confirmation d'envoi

### Protections déjà présentes
- Le réglage `envoi_auto` vaut `non` par défaut et ne peut être modifié que par le fondateur.
- Le quota journalier est limité entre 1 et 50.
- `invitations_pretes()` ne renvoie aucune invitation si l'envoi automatique est désactivé.
- Le système analyse les fournisseurs, respecte la liste de désinscription et bloque une entreprise déjà invitée dans les 30 derniers jours.
- Le lien de désinscription repose sur un UUID généré par `gen_random_uuid()`, stocké avec un index unique.
- Les RPC de préparation et de marquage sont réservées au rôle serveur (`service_role`).

### Risque 1 — réservation concurrente non atomique
`invitations_pretes()` compte les invitations envoyées dans les dernières 24 heures, calcule le quota restant puis retourne les affaires en brouillon. La fonction ne verrouille pas les affaires sélectionnées et ne leur attribue pas de statut « réservé/en cours d'envoi » avant de retourner la liste.

Deux exécutions concurrentes (cron et appel manuel, relance ou retry) peuvent donc recevoir la même affaire avant que l'une d'elles ne l'ait marquée envoyée. Le code versionné ne démontre pas qu'un tel chevauchement a eu lieu, mais ne l'empêche pas explicitement.

**Correction recommandée :** faire évoluer la fonction existante `invitations_pretes()` vers une réservation atomique, avec verrouillage `FOR UPDATE SKIP LOCKED` et un état temporaire/jeton de réservation expirant. Le statut final `invitation_envoyee` ne doit être posé qu'après acceptation du fournisseur email. Ajouter un mécanisme de reprise des réservations expirées.

### Risque 2 — erreur du marquage ignorée après envoi
Dans `supabase/functions/envoyer-invitations/index.ts`, après une réponse HTTP réussie de Resend, le code appelle `marquer_invitation_envoyee()` mais ne vérifie pas la propriété `error` du résultat Supabase. Il incrémente ensuite `ok` comme si le marquage avait réussi.

Si l'email part mais que le marquage SQL échoue, l'affaire peut rester en brouillon et être renvoyée lors d'un passage ultérieur. L'état affiché peut aussi annoncer un envoi réussi alors que la base n'a pas enregistré la confirmation.

**Correction recommandée :**
- vérifier le résultat de `marquer_invitation_envoyee()` ;
- ne pas compter l'envoi comme confirmé en base tant que le marquage n'est pas réussi ;
- enregistrer séparément l'acceptation du fournisseur email et la confirmation de persistance ;
- prévoir un état « envoi accepté / confirmation à réconcilier » afin d'éviter une répétition aveugle ;
- conserver l'identifiant de message retourné par Resend si disponible, pour réconcilier l'état sans renvoyer le même email.

### Test d'intégration nécessaire
Simuler deux appels concurrents de `invitations_pretes()`, une réponse Resend réussie suivie d'un échec SQL, un timeout après acceptation distante et une relance. Vérifier qu'une entreprise ne reçoit pas deux invitations identiques et que le quota n'est jamais dépassé.

Aucun email n'a été envoyé pendant l'audit. Aucun réglage d'envoi automatique ni aucune affaire n'a été modifié.


## 43. `contexte_serveur()` — confusion entre requête anonyme et contexte serveur

### Définition actuelle
Dans `supabase/schema.sql`, la fonction est définie comme :
`select auth.uid() is null`.

Son commentaire dit qu'elle détecte les appels du serveur (éditeur SQL, agents), mais cette expression signifie en réalité « aucun utilisateur authentifié ». Une requête avec le rôle API `anon` a également `auth.uid() = NULL`. La fonction est accordée à `anon` et `authenticated`.

### Usages sensibles retrouvés
La fonction est utilisée comme bypass dans plusieurs triggers et fonctions :
- `avancer_commande()` : le test serveur/fondateur court-circuite les contrôles de transition et de champs immuables ;
- `proteger_produit()`, `proteger_annonce()` et les triggers de promotion : le test serveur/fondateur contourne certaines règles de statut ;
- `preparer_verification()` : le contexte serveur saute la normalisation et les contrôles de propriétaire du dossier ;
- `invitations_pretes()` et `marquer_invitation_envoyee()` : la fonction utilise le prédicat comme garde « serveur uniquement ».

### Portée réelle du risque
Cette définition n'est pas une preuve d'identité du serveur : elle retourne aussi vrai pour un appel anonyme. Cependant, cela ne démontre pas à lui seul un contournement exploitable des tables. Les tables principales ont des privilèges SQL et des policies RLS qui peuvent encore empêcher un visiteur anonyme d'effectuer les écritures concernées ; les RPC d'envoi d'invitations sont en plus explicitement réservées à `service_role`.

Il s'agit donc d'un défaut de conception transversal et d'une protection fragile, dont l'impact effectif dépend des droits SQL/RLS réels et de chaque chemin d'appel. Il ne faut pas le présenter comme une élévation de privilèges déjà exploitée.

### Correction recommandée
- Remplacer le test `auth.uid() IS NULL` par une détection explicite du rôle de confiance serveur, fondée sur le contexte JWT signé et/ou un rôle SQL interne non accessible à `anon` et `authenticated`.
- Ne jamais exposer une fonction générique « contexte serveur » qui retourne vrai pour les visiteurs anonymes.
- Pour les opérations serveur, conserver des grants stricts à `service_role` et des fonctions dédiées ; les triggers doivent valider le propriétaire et les champs même lorsqu'ils sont appelés par une requête ordinaire.
- Ajouter des tests de rôle : `anon` ne doit jamais être reconnu comme serveur ; `authenticated` ne doit jamais être reconnu comme serveur ; `service_role` et le rôle de migration autorisé doivent suivre leur chemin explicitement défini.
- Avant déploiement, vérifier les policies et privilèges réels de chaque table affectée, puis tester les triggers sur la base de staging.

**Priorité élevée :** cette fonction est une dépendance commune à plusieurs contrôles métier. La remplacer sans cartographier chaque appel pourrait bloquer les agents, les validations de produits, les vidéos, les promotions et les opérations de commande. Aucune fonction ni permission de production n'a été modifiée.


## 44. Envoi d'emails à des fournisseurs trouvés dans des avis publics — blocage juridique avant activation

### Ce que fait réellement le code
- `prive_fournisseurs` contient des adresses email de fournisseurs, obtenues à partir de données d'achats/attributions publiques.
- `analyser_invitation()` donne un bonus de qualité quand un email public existe et décide `envoyer` en fonction du délai, du secteur, du fournisseur, de la correspondance email/domaine et de l'absence de désinscription.
- L'analyse ne vérifie pas l'existence d'une demande préalable ou d'une autorisation expresse du destinataire à recevoir des emails commerciaux.
- `envoyer-invitations` transmet ensuite à Resend une proposition commerciale MAKCISS (accompagnement d'offre, commission d'apport si le marché est gagné), avec un lien de désinscription.
- Le texte de confidentialité public décrit surtout les données des membres inscrits ; il ne décrit pas clairement la collecte de coordonnées professionnelles issues de sources publiques, leur source exacte, ni leur utilisation pour des invitations commerciales.

### Exigences espagnoles vérifiées
Le texte consolidé officiel de la Ley 34/2002 (LSSI), tel qu'affiché par le BOE et dont la dernière mise à jour publiée indiquée est le 23 janvier 2025, prévoit à l'article 21 :
- interdiction des communications publicitaires ou promotionnelles par email qui n'ont pas été demandées ou expressément autorisées au préalable ;
- exception limitée lorsqu'il existe une relation contractuelle préalable, les coordonnées ont été obtenues licitement, et les communications portent sur des produits/services propres similaires à ceux déjà contractés ;
- procédure simple et gratuite d'opposition dans les communications, et une adresse électronique ou autre adresse électronique valable permettant d'exercer ce droit.

Un fournisseur trouvé dans un avis public d'attribution, sans relation contractuelle MAKCISS antérieure ni consentement déjà obtenu, ne correspond pas à l'exception décrite par le code de loi. Le lien de désinscription est une protection utile, mais il ne remplace pas l'autorisation préalable exigée pour une communication commerciale qui entre dans le champ de l'article 21.

Source officielle : https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758 (article 20–22 ; version consolidée affichée par le BOE, dernière mise à jour publiée : 23/01/2025).

### Données professionnelles et RGPD
L'AEPD indique que l'intérêt légitime pour traiter des données professionnelles de personnes travaillant pour une personne morale peut être présumé dans certaines limites : seules les données nécessaires à leur localisation professionnelle, et uniquement pour maintenir des relations avec les personnes morales pour lesquelles elles travaillent. Cette indication concerne la base de traitement de données de contact ; elle ne supprime pas les exigences spécifiques de l'article 21 LSSI pour l'envoi d'emails commerciaux.

L'article 14 RGPD et les indications AEPD sur les données obtenues indirectement exigent, en principe, que la personne soit informée au plus tard au premier contact de l'identité du responsable, des finalités et bases juridiques, des catégories de données, de la source (y compris si elle est publique), des destinataires et des droits applicables. Le message actuel dit seulement que l'entreprise apparaît dans un avis public, et le lien va au site général ; il ne fournit pas une notice spécifique indiquant l'origine détaillée des données et les informations de traitement. La politique de confidentialité actuelle ne décrit pas ce traitement de prospection.

Sources officielles :
- AEPD, données de contact professionnels : https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/2-aplicacion-de-la-normativa/FAQ-0203-sobre-la-aplicacion-del-rgpd-a-los-datos-de-contacto
- AEPD, information lorsque les données n'ont pas été obtenues directement : https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0218-que-informacion-debe-facilitarse-cuando-los-datos-no-se-hayan-obtenido-directamente-del-afectado
- RGPD, article 14 (texte officiel via BOE) : https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807

### Conclusion opérationnelle
**L'envoi automatique d'emails de prospection aux fournisseurs extraits d'avis publics ne doit pas être activé sur la seule base de l'adresse publique et d'un lien de désinscription.** Le réglage est codé désactivé par défaut ; conserver ce réglage à `non` tant qu'un juriste compétent n'a pas validé la base légale et le parcours de consentement pour les pays des destinataires.

### Correction technique recommandée — ne pas créer un deuxième moteur d'envoi
- Faire évoluer le registre existant des fournisseurs et le flux d'invitation pour exiger une preuve de droit de contact avant toute décision `envoyer` : consentement préalable documenté, demande explicite du fournisseur, ou autre exception validée et tracée.
- La seule mention « email public » ne doit plus ajouter de score de conformité ni suffire à rendre une invitation admissible.
- Enregistrer pour chaque adresse le type de base légale retenue, la date, la source précise, le périmètre autorisé, la preuve et la date de révision ; les adresses sans preuve restent en statut `à vérifier` et ne sont jamais transmises à Resend.
- Ajouter une notice d'information Article 14 spécifique aux coordonnées professionnelles issues de sources publiques, avec origine, catégories, finalités, base juridique, destinataires/prestataires et droits ; la présenter au premier contact lorsque la loi l'exige.
- Ajouter des tests négatifs : email public sans consentement = bloqué ; email explicitement autorisé avec preuve = admissible selon validation juridique ; désinscription = bloquée définitivement ; relation contractuelle antérieure = seulement si l'exception de l'article 21 s'applique réellement.
- Conserver les protections existantes : désinscription gratuite, limite d'une invitation par entreprise / 30 jours, quota quotidien et validation humaine des invitations lorsque l'envoi automatique est désactivé.

### Limites
L'analyse ci-dessus identifie un risque sérieux à partir du fonctionnement prévu du code et des textes officiels espagnols/UE. La qualification juridique définitive dépend de la nature précise de chaque message, de la relation avec chaque entreprise, du pays du destinataire et de la situation de la personne contactée. Une validation par un juriste espagnol de la communication commerciale et de la protection des données est nécessaire avant toute activation. Aucun email n'a été envoyé pendant l'audit et aucune configuration `envoi_auto` n'a été changée.
