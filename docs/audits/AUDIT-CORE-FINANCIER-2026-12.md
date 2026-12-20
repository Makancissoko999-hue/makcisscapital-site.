# AUDIT-CORE-FINANCIER-2026-12

- Date de l'audit : 20 décembre 2026.
- Périmètre : lecture du code de la branche `main` du dépôt MAKCISS CAPITAL.
- Environnement de production : non connecté pendant cet audit.
- Type : audit statique préliminaire, pas un audit de sécurité certifié.
- Aucune donnée de production n'a été lue ou modifiée.

## 1. Résumé

Le dépôt contient déjà un système de facturation, de commissions, de déclaration de paiement, de confirmation humaine, de relance et de suivi du portefeuille. Plusieurs contrôles sont utiles et cohérents avec la règle « les agents ne touchent pas à l'argent ».

La présence du code ne prouve toutefois pas que les migrations sont appliquées, que les fonctions déployées correspondent à `main`, ni que les tâches planifiées fonctionnent réellement.

## 2. Contrôles confirmés dans le code

### Factures et commissions
- `supabase/migration14_argent.sql` crée les formules, abonnements, moyens de paiement, factures et fonctions de trésorerie.
- `facturer_commission()` crée une facture quand une commande passe à l'état `livree`.
- La colonne `commande_id` est unique et l'insertion utilise `ON CONFLICT (commande_id) DO NOTHING`, ce qui protège contre une double facturation par répétition du déclencheur.
- `declarer_paiement()` permet au vendeur de déclarer un paiement avec une référence.
- `confirmer_paiement()` vérifie `est_fondateur()` avant de marquer une facture payée ou de la remettre à payer.
- `bilan_argent()` sépare les factures dues, déclarées, encaissées dans le mois et encaissées au total.

### Permissions et journalisation
- Les factures ont RLS activé et une politique de lecture limitée au vendeur concerné et au fondateur.
- Les opérations de confirmation et d'annulation passent par des fonctions SECURITY DEFINER qui vérifient le rôle du fondateur.
- `migration11_securite.sql` ajoute une vérification MFA AAL2 si un facteur MFA vérifié est configuré pour le fondateur.
- Les fonctions internes de trésorerie et d'orchestration sont révoquées aux rôles publics/utilisateurs et destinées aux tâches serveur.
- `migration49_registre_inalterable.sql` est seulement un fichier de note qui affirme qu'une migration de registre a été appliquée le 19 décembre 2026. Son contenu SQL complet n'est pas présent dans le dépôt inspecté ; l'implémentation réelle n'a donc pas pu être vérifiée ici.

### Agents
- `agent_tresorier()` prépare les factures d'abonnement, relance les factures échues et signale les déclarations de paiement à vérifier.
- `agent_apporteur()` envoie des notifications internes aux vendeurs correspondant aux secteurs d'opportunités publiques.
- `agent_orchestrateur()` surveille les passages des agents et les échecs de tâches cron.
- Le code des radars utilise une fonction de lancement serveur protégée et un secret d'appel.

## 3. Points à corriger ou à vérifier

### P1 — Identifier le contexte serveur de manière robuste
Le helper `contexte_serveur()` retourne vrai lorsque `auth.uid()` est NULL. Ce n'est pas une preuve suffisante que l'appel provient du rôle serveur : un appel anonyme peut aussi ne pas avoir d'UID.

Dans le schéma actuel, les politiques RLS et les privilèges limitent plusieurs voies d'accès ; cet audit ne démontre donc pas une exploitation directe. Toutefois, toute logique de sécurité qui utilise ce helper comme preuve d'un appel serveur doit être revue. Préférer une vérification explicite du rôle JWT/service ou un mécanisme serveur non falsifiable dans le contexte Supabase. Vérifier les droits effectifs sur chaque table et fonction avant toute modification.

### P1 — MFA du fondateur
La fonction `est_fondateur()` exige AAL2 lorsque le fondateur a un facteur MFA vérifié. En l'absence de facteur MFA vérifié, le code autorise encore le rôle fondateur sans AAL2. Il faut vérifier que le compte fondateur de production a bien une MFA activée et qu'une procédure de récupération sûre existe.

### P1 — Registre inaltérable : preuve d'implémentation manquante dans Git
Le fichier `migration49_registre_inalterable.sql` contient uniquement une note et renvoie vers l'historique Supabase. Il faut récupérer la migration SQL complète et vérifier les triggers, les droits de modification/suppression, l'ordre de la chaîne, la gestion de concurrence, la fonction de vérification et les procédures de restauration.

### P2 — Cohérence d'affichage des montants XOF/XAF/GNF
La facture arrondit les devises sans décimales pour XOF/XAF/GNF, mais le message de notification calcule et affiche le montant avec deux décimales. Cela peut produire un écart d'affichage sans changer le montant de facture. Centraliser la règle d'arrondi par devise et réutiliser le même montant calculé.

### P2 — Rejet d'une déclaration de paiement
`confirmer_paiement(..., false)` remet la facture à `a_payer`. La fonction n'enregistre pas de motif de rejet dédié dans la facture et ne conserve pas, dans cette table, un historique complet des décisions successives. Vérifier si le journal général suffit ; sinon créer un historique append-only des déclarations et décisions, avec acteur, date, motif et référence.

### P2 — Horodatage et rapprochement
La confirmation manuelle utilise l'état de facture et l'identité du fondateur, mais le code consulté ne montre pas de rapprochement automatisé avec une preuve bancaire ou un prestataire de paiement. La confirmation doit rester une décision humaine fondée sur une preuve vérifiée, pas sur la seule déclaration du vendeur.

### P2 — Idempotence des événements financiers
La commission est protégée par l'unicité de `commande_id`. Il faut appliquer le même niveau d'idempotence aux futurs événements d'affiliation, webhooks, remboursements et rapprochements. Chaque événement externe doit porter un identifiant fournisseur unique et être traité une seule fois.

## 4. Limites de cet audit

- Le dépôt GitHub a été lu ; aucun accès direct au projet Supabase n'était disponible dans cette étape.
- Les migrations réellement appliquées ne sont pas vérifiées.
- Les politiques RLS effectives en production, les grants, les rôles, les secrets, les cron jobs, les journaux et les sauvegardes ne sont pas vérifiés.
- Le contenu SQL complet du registre annoncé dans la migration 49 est absent du dépôt.
- Aucune tentative d'intrusion ni test dynamique n'a été exécuté.
- Le résultat ne constitue pas une certification de sécurité.

## 5. Plan de correction priorisé

1. Obtenir un accès de lecture contrôlé à Supabase ou un export SQL expurgé des secrets.
2. Comparer les migrations du dépôt avec les migrations effectivement appliquées.
3. Auditer les rôles, grants, RLS et fonctions SECURITY DEFINER.
4. Vérifier MFA du fondateur et tester les parcours de récupération.
5. Récupérer et examiner la migration complète du registre inaltérable.
6. Écrire des tests automatisés d'accès croisé, de double confirmation, de facturation répétée, de concurrence et d'idempotence.
7. Corriger l'arrondi multi-devises et l'historique des décisions de paiement.
8. Déployer d'abord en préproduction ; aucune modification de production sans validation explicite du fondateur.

## 6. Règle de gouvernance à préserver

Les agents peuvent calculer, préparer, rapprocher, notifier et recommander. Ils ne peuvent ni confirmer un encaissement, ni effectuer un paiement, ni transférer, retirer ou rembourser des fonds. L'autorité financière automatique reste à 0 EUR.
