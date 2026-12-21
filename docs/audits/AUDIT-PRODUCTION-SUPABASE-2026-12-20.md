# AUDIT DE PRODUCTION SUPABASE — MAKCISS CAPITAL
Date du contrôle : 20 décembre 2026
Périmètre : vérification directe en lecture seule du projet Supabase actif, du schéma PostgreSQL, des fonctions, politiques RLS, Storage, Edge Functions, tâches planifiées et avis Supabase.
Projet : `Makciss Capitale` — région `eu-west-1` — PostgreSQL 17.12
Référence du projet : `enwpmycfpbuavyvihiov`

> Cet audit est une revue technique ciblée, pas un test d'intrusion, une certification de sécurité ou un avis juridique. Aucun secret, contenu d'email, document d'identité ou identifiant personnel n'a été extrait dans ce rapport. Aucun changement de production, envoi d'email, déploiement ou migration n'a été exécuté.

## 1. Synthèse exécutive

Le projet actif est opérationnel et possède déjà une base métier substantielle : plus de 50 migrations, six Edge Functions actives, 18 tâches cron actives, des agents, des radars, des fournisseurs, des dossiers et des négociations. La base est donc bien plus avancée qu'un simple squelette d'application.

Les contrôles ont confirmé de bons garde-fous : MFA fondateur présent et sessions observées au niveau AAL2, RLS activée sur les tables publiques, séparation des buckets Storage privés pour les identités, messages et preuves, et opérations de trésorerie soumises à une décision du fondateur.

Le projet ne doit toutefois pas être considéré comme prêt pour une montée en charge commerciale sans traiter les priorités ci-dessous. Les points les plus importants sont :
1. Prospection email automatique activée : conformité à valider avant extension.
2. Buckets Storage publics pour produits, publicités et vidéos : les contenus non publiés n'y sont pas protégés par RLS lors du téléchargement par URL.
3. Helper `contexte_serveur()` trop large : il assimile toute requête sans `auth.uid()` à un contexte serveur.
4. Registre inaltérable incomplet et encore vide : les négociations ne sont pas suivies.
5. Fonctions RPC `SECURITY DEFINER` exposées : contrôles internes présents sur plusieurs fonctions, mais revue exhaustive nécessaire.
6. Protection contre les mots de passe compromis désactivée selon l'advisor Supabase.

## 2. État de la plateforme observé

### 2.1 Projet et données métier

- Projet ciblé : `Makciss Capitale`, statut Supabase `ACTIVE_HEALTHY`.
- Deux autres projets aux noms proches sont en état `INACTIVE`; ils n'ont pas été modifiés.
- PostgreSQL 17.12.
- Plus de 50 migrations enregistrées sur le projet actif.
- Comptes Auth : 2 ; profils applicatifs : 2.
- Radars privés : 1 123 lignes.
- Fournisseurs privés : 737 lignes.
- Dossiers d'opportunité : 1 099 lignes.
- Affaires / négociations : 83 lignes ; messages d'affaires : 83 lignes.
- Agents enregistrés : 22 ; leçons privées de l'Académie : 30 ; notifications : 33.

Les tables de transactions observées sont encore vides : 0 commande, 0 facture, 0 paiement, 0 abonnement, 0 produit publié et 0 vérification d'identité. Cela décrit l'état des tables de ce projet au moment du contrôle ; cela ne prouve pas l'absence de transactions éventuelles sur un autre système.

### 2.2 Automatisation et tâches planifiées

18 tâches cron sont actives. Les exécutions enregistrées pour les tâches ayant déjà tourné étaient en état `succeeded` au dernier contrôle. L'agent `agent-analyste` n'avait pas encore d'exécution enregistrée ; son horaire hebdomadaire est le lundi à 06:00, alors que le contrôle a été effectué le dimanche 20 décembre : ce seul fait ne constitue donc pas une panne.

Six Edge Functions sont actives :
- `radars` v10
- `envoyer-invitations` v4
- `envoyer-push` v2
- `catalogue` v2
- `ia` v3
- `sonde` v6

Les fonctions `radars`, `envoyer-invitations` et `envoyer-push` utilisent une vérification par en-tête secret partagé ; `catalogue` est une lecture publique de données de catalogue ; `ia` et `sonde` ont la vérification JWT activée. La séparation des secrets par fonction serait préférable au secret partagé actuel.

## 3. Sécurité et accès

### 3.1 Authentification fondateur

- Un compte fondateur actif a été observé.
- Un facteur MFA vérifié est associé à ce compte.
- Les sessions relevées pour le fondateur étaient au niveau AAL2 ; aucune session AAL1 n'a été observée pour ce compte.
- La fonction `est_fondateur()` impose AAL2 dès qu'un facteur MFA vérifié existe.
- L'advisor Supabase signale cependant que la protection contre les mots de passe compromis est désactivée.

**Action recommandée :** activer la protection contre les mots de passe compromis, puis vérifier les exigences de mot de passe, les règles de session et la procédure de récupération du compte fondateur.

### 3.2 RLS et fonctions privilégiées

RLS est activée sur les tables du schéma public observées. `prive_config` a RLS sans politique, mais les droits de table observés sont réservés à `postgres` et `service_role` : cette configuration est cohérente avec une table de configuration serveur, sous réserve de préserver ces privilèges.

L'advisor Supabase signale :
- 8 fonctions `SECURITY DEFINER` exécutables par `anon`.
- 51 fonctions `SECURITY DEFINER` exécutables par `authenticated`.
- Une fonction peut apparaître dans les deux groupes.

Ces avertissements ne signifient pas que chaque fonction est vulnérable. Plusieurs fonctions métier vérifiées contiennent une autorisation interne explicite via `est_fondateur()`, `auth.uid()` ou une vérification de propriété. Les fonctions de paiement, d'annulation de facture, de validation d'identité et de contrôle fondateur inspectées disposent de contrôles internes.

Fonctions publiques examinées :
- `dans_conversation()` vérifie l'appartenance de l'utilisateur à la conversation.
- `est_fondateur()` renvoie une autorisation calculée à partir de l'utilisateur connecté et de son MFA.
- `moyens_vendeur()` renvoie uniquement la liste des moyens acceptés, pas la colonne d'instructions de paiement.
- `marche_en_direct()` renvoie des agrégats de marché.
- `se_desinscrire()` utilise un jeton UUID.
- `produit_vue()` et `video_vue()` sont des points d'entrée publics de comptage ; ils peuvent permettre le gonflement artificiel des vues si aucun mécanisme complémentaire de limitation/déduplication n'est appliqué.

**Action recommandée :** classer toutes les fonctions exposées en trois groupes — RPC utilisateur, fonctions publiques intentionnelles, fonctions serveur privées — puis révoquer les droits publics inutiles. Ne pas révoquer en bloc les fonctions UI légitimes sans tester l'application.

### 3.3 Fonction `agent_deposer`

La fonction est `SECURITY DEFINER` et peut être appelée par `anon` et `authenticated`. Elle exige une clé dont seule l'empreinte SHA-256 est stockée, limite les tables autorisées à `prive_radar`, `prive_actualites`, `prive_agents` et `prive_academie`, et limite chaque lot à 1 000 lignes. Les cinq clés actuellement enregistrées sont toutes révoquées ; aucune clé active n'a été observée.

Le contrôle par clé est une barrière, mais la fonction reste une surface d'attaque inutilement exposée aux rôles publics tant qu'une intégration ne nécessite pas explicitement cette méthode.

**Action recommandée :** vérifier si cette RPC est encore utilisée. Si les agents actuels passent par les Edge Functions serveur, révoquer `EXECUTE` pour `anon` et `authenticated` et conserver uniquement le canal serveur prévu. Ne pas réactiver une clé sans rotation et test.

### 3.4 Helper `contexte_serveur()`

La définition actuelle est équivalente à :

```sql
select auth.uid() is null
```

Neuf fonctions de déclenchement/protection l'utilisent, notamment les protections de commandes, produits, profils, vidéos et annonces, ainsi que les étapes d'invitation et de vérification.

Cette définition confond un contexte serveur utilisant la clé service-role avec une requête anonyme sans utilisateur. Les droits de table observés limitent actuellement les écritures anonymes sur les tables concernées ; aucune exploitation n'a donc été démontrée pendant cet audit. Le helper reste néanmoins une hypothèse de confiance fragile : une future modification de GRANT pourrait transformer cette faiblesse en contournement de garde-fou.

**Priorité élevée :** remplacer ce test par une séparation explicite entre appels serveur authentifiés et appels utilisateurs, sans faire reposer l'autorisation sur la seule absence de `auth.uid()`. Ajouter des tests de non-régression pour `anon`, `authenticated` et `service_role`.

## 4. Stockage des fichiers

Buckets observés :
- Privés : `identites`, `messages`, `preuves`.
- Publics : `produits`, `publicites`, `videos`.

Les buckets privés ont des politiques qui limitent l'accès aux propriétaires, participants de conversation, parties d'une commande et fondateur, selon le cas. C'est une bonne séparation pour les pièces d'identité, les messages et les preuves.

**Risque de conception :** Supabase confirme que les téléchargements d'un bucket public sont servis à toute personne possédant l'URL, sans appliquer les politiques RLS de téléchargement. Les règles Storage continuent à contrôler les opérations d'écriture/listage/suppression, mais elles ne protègent pas les téléchargements par URL publique.

Les trois buckets publics sont actuellement vides ; aucune fuite de fichier n'a été constatée au moment du contrôle. Néanmoins, un fichier en attente de validation qui serait téléversé dans `produits`, `publicites` ou `videos` pourrait être lisible avant publication si son chemin est connu.

**Priorité élevée avant les premiers téléversements :** conserver les fichiers en attente dans des buckets privés. Après approbation humaine/métier, déplacer ou copier le fichier vers le bucket public, ou produire une URL signée temporaire pour les consultations non publiques.

Référence Supabase : https://supabase.com/docs/guides/storage/buckets/fundamentals

## 5. Prospection et invitations automatiques

La configuration actuelle indique :
- `envoi_auto = oui`.
- Quota : 10 invitations par 24 heures.
- `email_pret = oui`.
- Dix affaires portent une date d'envoi automatique dans les dernières 24 heures.
- Dix-sept affaires au total sont marquées `invitation_envoyee`.
- Le dernier état de l'agent indiquait 25 invitations jugées sûres encore en attente.

Le code Edge Function n'avance l'affaire en statut envoyé qu'après une réponse HTTP positive de Resend. Cela établit que le service a accepté les demandes d'envoi, pas que les messages ont été remis dans les boîtes de réception.

Le lien de désinscription utilise un jeton UUID généré par `gen_random_uuid()`. La fonction `se_desinscrire()` ajoute l'adresse à `prive_desinscriptions` et bloque les brouillons/invitations correspondants. La page publique appelle cette fonction et fournit un contact de secours. Ce mécanisme de retrait est un élément positif.

### Risque juridique à valider

Le code indique que les destinataires sont des entreprises dont les coordonnées apparaissent dans des avis publics d'attribution de marché. En Espagne, l'article 21 de la Ley 34/2002 encadre l'envoi de communications publicitaires ou promotionnelles par email : consentement préalable demandé/explicite, avec une exception notamment pour une relation contractuelle antérieure portant sur des produits ou services similaires.

La présence d'une adresse email dans un avis public ne démontre pas à elle seule que l'exception s'applique. Le lien de désinscription est positif, mais ne résout pas à lui seul la question de la base juridique initiale du contact.

**Priorité opérationnelle :** faire valider par un conseil juridique espagnol la qualification exacte des messages, la provenance et l'utilisation des coordonnées, la base juridique, les mentions du message et le mécanisme de désinscription avant toute augmentation ou reprise de campagne. Ce rapport ne conclut pas qu'une infraction a été commise.

Sources officielles :
- BOE, Ley 34/2002, article 21 : https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758
- FAQ officielle LSSI : https://lssi.digital.gob.es/lssi/la-ley/preguntas-frecuentes

Aucun réglage d'envoi n'a été modifié durant cet audit.

## 6. Trésorerie et autorité financière

Les fonctions examinées confirment les protections suivantes :
- `confirmer_paiement()` exige `est_fondateur()`.
- `annuler_facture()` exige `est_fondateur()`.
- `bilan_argent()` ne renvoie des données financières que si l'utilisateur est fondateur.
- `agent_tresorier()` est exécutable par `service_role` uniquement ; il prépare les factures d'abonnement, fait des relances et crée des alertes.
- L'agent trésorier ne confirme pas un paiement et ne déclenche aucun transfert de fonds.
- La fonction de déclaration de paiement du vendeur enregistre une référence et demande au fondateur de vérifier l'encaissement.

Cela correspond au principe de séparation entre préparation automatique et autorisation financière humaine.

Les tables de facturation et paiements ne contiennent encore aucune ligne dans ce projet : le flux financier réel n'a donc pas été validé en conditions d'exploitation.

**Point de cohérence :** `facturer_commission()` arrondit les devises XOF/XAF/GNF à zéro décimale pour le montant de facture, mais la notification associe le même calcul à deux décimales. Centraliser l'arrondi pour éviter des montants affichés différents du montant facturé.

## 7. Registre inaltérable

Le mécanisme existe : un trigger `registre_suivi` appelle `registre_inscrire()`, utilise un verrou consultatif transactionnel, calcule une empreinte SHA-256 chaînée et un trigger bloque UPDATE, DELETE et TRUNCATE sur `registre`.

Au moment du contrôle :
- 0 ligne dans `registre`.
- 9 tables ont un trigger `registre_suivi` : `abonnements`, `avis`, `commandes`, `factures`, `messages`, `paiement_vendeur`, `paiements`, `signalements`, `verifications`.
- `affaires` et `affaire_messages` ne sont pas couvertes, alors qu'elles contiennent déjà 83 lignes chacune.

La fonction de vérification ne retourne donc aucune anomalie, mais sur une chaîne vide ; ce résultat ne démontre pas que la chaîne a déjà été validée sur des événements réels.

**Priorité élevée :** définir la couverture attendue du registre et y intégrer les transitions importantes des affaires et messages, ainsi que les décisions financières et administratives pertinentes. Puis réaliser un test contrôlé sur préproduction : insertion, mise à jour, vérification de chaîne, refus de modification/suppression et concurrence. Ne pas remplir la base de production avec des données de test.

## 8. Performance et recommandations Supabase

Les advisories de performance ont signalé :
- 50 index non utilisés au moment du contrôle.
- 4 tables avec des politiques permissives multiples pour une même action.
- Plusieurs politiques RLS réévaluant des appels `auth.*` à chaque ligne, avec une recommandation de mise en cache de ces expressions dans une sous-requête `SELECT`.

Le projet est très récent et a peu de trafic transactionnel ; un index non utilisé à ce stade n'est pas nécessairement inutile. **Ne supprimer aucun index sur ce seul signal.** Mesurer les requêtes réelles et plans d'exécution après un volume de tests représentatif.

## 9. Plan de correction proposé

Ordre recommandé, sans exécution automatique :

### P0 — Décisions de sécurité et conformité avant extension
1. Faire examiner la base juridique de la prospection email ; décider du maintien, de la limitation ou de la suspension du flux après cette validation.
2. Confirmer le dispositif de désinscription sur un email de test, y compris le traitement de l'adresse dans les prochains lots.
3. Avant les premiers téléversements utilisateurs, séparer les fichiers privés/en attente des fichiers publiés.

### P1 — Durcissement technique
4. Remplacer `contexte_serveur()` par un mécanisme explicite de confiance serveur ; ajouter les tests de rôles.
5. Décider si `agent_deposer` est encore nécessaire ; retirer l'exécution publique si elle ne l'est pas.
6. Revoir les fonctions `SECURITY DEFINER` par classification et vérifier leurs contrôles d'autorisation, leurs `search_path` et privilèges.
7. Étendre le registre aux affaires, messages d'affaires et transitions sensibles.
8. Activer la protection contre les mots de passe compromis.
9. Séparer les secrets d'Edge Functions et prévoir leur rotation.

### P2 — Fiabilité métier et performance
10. Aligner l'arrondi des factures et notifications par devise.
11. Ajouter une limite/déduplication aux compteurs publics de vues.
12. Optimiser les politiques RLS après analyse des requêtes.
13. Réexaminer les index inutilisés après tests de charge, sans suppression préventive.

## 10. Vérifications encore non réalisées

- Test d'intrusion et tests négatifs avec de vrais JWT `anon`, utilisateur, fondateur AAL1/AAL2 et `service_role`.
- Vérification du comportement HTTP externe des six Edge Functions.
- Vérification de la livraison réelle des emails chez des destinataires de test.
- Test de bout en bout du lien de désinscription avec un email de test.
- Test de concurrence du registre et des fonctions financières sur préproduction.
- Vérification des sauvegardes, restauration PITR, rétention, alertes et procédures de reprise.
- Vérification complète des 51 RPC `SECURITY DEFINER` accessibles à `authenticated`.

## 11. Conclusion

MAKCISS CAPITAL dispose déjà d'une infrastructure automatisée réelle : radars, qualification, agents, tâches planifiées, veille, trésorerie préparatoire, notifications et gestion des négociations. Les contrôles financiers inspectés restent alignés sur une autorisation humaine des paiements.

La prochaine étape n'est pas d'ajouter massivement de nouveaux agents. Elle est de renforcer les frontières de sécurité, la traçabilité, la confidentialité des fichiers en attente, la conformité des emails et les tests de bout en bout. Cela permettra de développer les moteurs de revenus sans transformer une automatisation utile en risque opérationnel ou juridique.

---
Fin de l'audit — 20 décembre 2026
