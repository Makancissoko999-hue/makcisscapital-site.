# Traduction française des titres du radar — spécification 001

Le radar récupère des avis publics de TED, de la Banque mondiale, du Royaume-Uni et de CanadaBuys. Le champ `prive_radar.titre` reste le texte de la source officielle. Le nouveau champ `titre_fr` stocke une traduction séparée et `titre_fr_le` sa date de génération.

## Comportement
- Le fondateur lance la traduction des huit prochains titres non traduits depuis le radar.
- La traduction apparaît comme titre principal ; le titre original reste visible dessous et n'est jamais écrasé.
- Le bouton peut être réutilisé pour traiter les lots suivants.
- Les liens, dates limites, acheteurs, pays, secteurs et données de commande restent inchangés.

## Sécurité
- Le Worker `/api/traduire-radar` exige un jeton de session et vérifie `est_fondateur()`.
- Lot limité à huit titres ; identifiants uniques ; champs bornés ; format JSON strict.
- Les titres sont des données non fiables, jamais des instructions du modèle.
- La RPC SQL `enregistrer_traductions_radar(jsonb)` vérifie de nouveau le fondateur.
- Aucun droit UPDATE direct sur `prive_radar` n'est accordé au navigateur ; seule la RPC contrôlée peut écrire `titre_fr`.

## Activation
Migration 56 à tester en préproduction. Aucun changement Supabase actif, aucun Worker déployé et aucune traduction de production n'ont été effectués.
