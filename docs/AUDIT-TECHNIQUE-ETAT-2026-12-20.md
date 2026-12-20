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
