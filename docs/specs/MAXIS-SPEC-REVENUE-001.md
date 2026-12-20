# MAXIS-SPEC-REVENUE-001 — Global Revenue Intelligence Ecosystem

## Documents complémentaires

- Analyse comparative des parcours publics et API des plateformes : [`docs/research/ECOMMERCE-MARKET-BENCHMARK-001.md`](../research/ECOMMERCE-MARKET-BENCHMARK-001.md).
- Architecture cible commerce, affiliation, dropshipping, Academy et orchestrateur de revenus : [`docs/specs/MAKCISS-COMMERCE-ECOSYSTEM-002.md`](./MAKCISS-COMMERCE-ECOSYSTEM-002.md).

- Statut : spécification initiale — audit du dépôt terminé, validation métier et tests de production requis.
- Base d'architecture : dépôt MAKCISS CAPITAL, branche `main`.
- Principe : étendre les briques existantes avant toute duplication.
- Périmètre de ce document : architecture et règles ; aucune migration Supabase ni activation commerciale n'est autorisée par cette spécification.

## 1. Objectif

Construire un système commercial multi-branches, supervisé par 1051 OS, capable de détecter des opportunités, de les qualifier, de préparer des offres et des contenus, de suivre les résultats et d'améliorer les moteurs de revenus.

Le service doit être disponible 24/7 au niveau de la surveillance et des tâches planifiées. Cela ne signifie pas que tous les agents doivent fonctionner en continu.

## 2. État de l'existant observé dans le dépôt

### Briques présentes
- Radars TED Europe, Banque mondiale et Canada dans `supabase/functions/radars/index.ts`.
- Radar des fournisseurs ayant remporté des contrats publics.
- Veille OMC et collecte de leçons de veille dans l'Académie.
- Agent d'apport d'affaires qui rapproche les opportunités des vendeurs par secteur et leur envoie des notifications internes.
- Portefeuille applicatif : commandes, paiements déclarés/confirmés/contestés, factures et reçus.
- Trésorerie : commissions, abonnements, factures, relances et bilan.
- IA de génération de contenus publicitaires et de réécriture de messages.
- Centre de contrôle du fondateur, journalisation et registre d'empreintes.

### Limites observées
- Le portefeuille est un registre de suivi et de rapprochement ; MAKCISS ne conserve pas les fonds des clients.
- Les radars actuels sont principalement orientés marchés publics ; ils ne forment pas encore un moteur général de prospection B2B.
- L'Académie collecte des informations et des leçons ; le cycle complet de création, validation, commercialisation et suivi de formations reste à construire.
- Aucun moteur d'affiliation Amazon/Alibaba complet n'a été identifié dans les fichiers inspectés.
- Aucun orchestrateur global de tous les départements et objectifs de revenus n'a été identifié dans ce dépôt.
- Le code source ne prouve pas l'état réel des tâches planifiées, des secrets ou des données en production.

## 3. Architecture cible

1. **MAKCISS CAPITAL Governance** — stratégie, règles, approbations et supervision du fondateur.
2. **1051 OS Orchestrator** — planification, distribution des tâches, files de travail, limites, reprise et observabilité.
3. **Opportunity Intelligence** — collecte multi-sources, normalisation, déduplication, qualification, score explicable et expiration.
4. **Partner & Affiliate Engine** — gestion des programmes partenaires, liens de suivi autorisés, attribution, commissions et rapprochement.
5. **Academy Revenue Engine** — recherche de besoins, conception de formations, contrôle qualité, publication et suivi commercial.
6. **Commerce & B2B Engine** — vendeurs, acheteurs, fournisseurs, demandes, offres, commandes et commissions.
7. **Marketing & Content Engine** — contenus, campagnes, calendrier, consentements, performances et optimisation.
8. **Revenue Ledger** — événements de revenus et états financiers distincts, sans portefeuille de conservation.
9. **Security, Compliance & Audit Core** — identité, rôles, permissions, consentements, journal inviolable, alertes et contrôle des accès.

Chaque branche garde ses données, ses autorisations et sa comptabilité logique. Les services partagés sont accessibles par API avec des permissions minimales.

## 4. Contrat de sécurité financière

- Autorité financière automatique : **0 EUR**.
- Aucun agent, administrateur technique ou orchestrateur ne peut retirer, transférer, rembourser, payer ou engager des fonds.
- Les agents peuvent calculer, préparer un dossier, rapprocher des justificatifs et proposer une opération.
- Toute opération financière réelle exige une validation humaine explicite du fondateur dans un parcours sécurisé.
- Les paiements des clients au vendeur restent directs selon le modèle marketplace existant.
- Aucun solde estimé ne doit être présenté comme de l'argent encaissé ou disponible.
- Séparer au minimum : revenu potentiel, revenu attribué, commission en attente, commission validée, montant encaissé, frais, taxes, remboursement, litige et revenu net.
- Les événements financiers doivent être idempotents, traçables et rapprochés avec une preuve externe.

## 5. Cycle d'une opportunité

1. Collecte via une source autorisée.
2. Enregistrement de la source, de la date de collecte et de la référence externe.
3. Normalisation et déduplication.
4. Vérification de la fraîcheur, de l'échéance et de l'éligibilité.
5. Classification par branche et secteur.
6. Score explicable : adéquation, fiabilité de la source, potentiel, coûts, risque et délai.
7. Correspondance avec les vendeurs, produits ou formations existants.
8. Préparation d'une action et de son coût estimé.
9. Validation humaine lorsque l'action engage la marque, une relation commerciale ou un budget.
10. Suivi du résultat et apprentissage à partir des résultats réels.

Une opportunité expirée, non vérifiée ou issue d'une source non autorisée ne doit pas déclencher d'action externe.

## 6. Moteurs de revenus — ordre de réalisation

### MVP 1 — Consolider le revenu existant
- Fiabiliser le rapprochement des commissions et factures MAKCISS.
- Vérifier les événements de paiement, les reçus, les litiges et le registre.
- Ajouter des indicateurs par branche et par devise.
- Distinguer strictement prévisions et encaissements confirmés.

### MVP 2 — Affiliation conforme
- Créer un registre des programmes partenaires et de leurs conditions.
- Commencer uniquement après acceptation officielle du programme.
- Utiliser uniquement les liens, API, flux et ressources média autorisés.
- Enregistrer clics, conversions rapportées, annulations, remboursements et commissions validées.
- Afficher les mentions de transparence requises.
- Ne jamais supposer que l'autorisation d'affiliation autorise la copie libre des catalogues ou des images.

### MVP 3 — Académie commerciale
- Détecter les besoins d'apprentissage documentés.
- Produire un plan de cours et un contenu sourcé.
- Ajouter contrôle qualité, droits d'utilisation, version, auteur et date de révision.
- Soumettre le cours à validation avant publication commerciale.
- Suivre ventes, remboursements, coûts et satisfaction.

### MVP 4 — Prospection B2B contrôlée
- Étendre les radars à des sources publiques et partenaires autorisés.
- Qualifier les entreprises et acheteurs sans inférer de données sensibles.
- Préparer les messages et dossiers de partenariat.
- N'envoyer que lorsque la base légale, le consentement ou l'exception applicable est documenté et que les règles de désinscription sont respectées.
- Respecter les conditions d'utilisation des plateformes et les limites anti-spam.

## 7. Modèle minimal de données à concevoir

- `revenue_sources` : programme ou canal, propriétaire, conditions, statut et date de vérification.
- `opportunities` : source, référence externe, secteur, score, statut, expiration et preuves.
- `opportunity_matches` : correspondance entre opportunité et branche/produit/vendeur.
- `partner_programs` : partenaire, contrat, pays, commissions, restrictions et état d'approbation.
- `affiliate_events` : clics, conversions rapportées, annulations et preuves de rapprochement.
- `academy_products` : cours, versions, validation, prix, droits et statut.
- `revenue_events` : événements financiers immuables avec source, devise, statut et référence.
- `agent_runs` : agent, tâche, début/fin, résultat, coût, erreur et identifiant de corrélation.
- `human_approvals` : demande, décision, approbateur, horodatage et preuve.

Ce sont des entités cibles, pas des tables à créer immédiatement. Les schémas existants doivent être réutilisés ou migrés après inspection des dépendances.

## 8. Gouvernance des agents

Chaque agent doit avoir :
- une mission unique et documentée ;
- un propriétaire fonctionnel ;
- des sources autorisées ;
- des permissions minimales ;
- un budget de calcul plafonné ;
- un quota et une fréquence ;
- un délai maximal et une stratégie de reprise ;
- des critères de qualité ;
- des actions interdites ;
- une procédure d'escalade vers un humain.

L'orchestrateur ne doit pas relancer indéfiniment une tâche en échec. Les files doivent gérer l'idempotence, les reprises, les délais et les files d'échec.

## 9. Qualité, sécurité et tests obligatoires

- Tests d'accès inter-utilisateurs et inter-branches.
- Tests RLS et tests des fonctions SECURITY DEFINER.
- Tests de concurrence et d'idempotence.
- Tests de rejeu de webhooks et d'événements en double.
- Tests de rapprochement de commissions et de remboursements.
- Tests d'expiration d'opportunités et de désinscription.
- Tests de panne d'une source externe, de timeout et de reprise.
- Tests de permissions prouvant qu'aucun agent ne peut effectuer une opération financière.
- Alertes de fraîcheur des données, d'échec et de dépassement de quotas.
- Sauvegarde, restauration et procédure de retour arrière documentées.

Aucune migration ne doit être appliquée en production avant revue, tests sur environnement de préproduction et validation explicite.

## 10. Indicateurs de pilotage

- opportunités collectées, qualifiées, rejetées et expirées ;
- taux de correspondance et taux de conversion par source ;
- clics affiliés, conversions attribuées, commissions en attente et commissions validées ;
- ventes de formations, remboursements et marge nette ;
- coût IA et coût d'infrastructure par moteur ;
- temps de traitement, taux d'échec et fraîcheur des données ;
- litiges, désinscriptions, plaintes et incidents de sécurité.

Le nombre d'agents ou d'opportunités n'est pas un indicateur de réussite à lui seul. La mesure centrale est la valeur nette réellement confirmée, après coûts et risques.

## 11. Conditions de passage en production

Un moteur ne passe en production que si :
- ses conditions contractuelles et légales sont documentées ;
- ses données sources sont traçables ;
- les contrôles d'accès et les tests sont verts ;
- les coûts et quotas sont plafonnés ;
- les indicateurs et alertes sont opérationnels ;
- les procédures de panne et de désactivation existent ;
- le fondateur a validé explicitement son activation.

## 12. Prochaines étapes techniques

1. Vérifier la configuration réelle de Supabase : migrations appliquées, fonctions déployées, tâches cron, RLS et secrets, sans afficher ni extraire les secrets.
2. Cartographier précisément les tables et fonctions déjà utilisées par le portefeuille, l'Académie, les radars et le centre de contrôle.
3. Établir les tests de référence et les risques prioritaires.
4. Concevoir les seules extensions de schéma nécessaires.
5. Développer un moteur à la fois, en commençant par le rapprochement financier et l'affiliation conforme.
6. Tester en préproduction, documenter puis demander validation avant activation.
