# Notifications par type — spécification 001

La table `public.notifications`, la RLS par propriétaire, le flux Realtime et les déclencheurs serveur existaient déjà. Les types présents dans la base active au moment de l'audit incluaient `affaire`, `radar`, `alerte`, `compte` et `opportunite`. Le code gère également message, commande, livraison, suivi, produit, publicité, identité, validation, signalement, argent, invitation et demande.

## Fonctionnalités
- Catégories : messages ; commandes et livraisons ; boutique ; compte et sécurité ; opportunités et affaires ; finances ; alertes et validation ; autres.
- Filtre « Non lues uniquement ».
- Marquage individuel et marquage global.
- Chargement limité aux 100 notifications les plus récentes.
- Mise à jour du compteur de la cloche après chaque action.
- L'ouverture de la page ne marque plus automatiquement les notifications comme lues.

## Sécurité
- Réutilisation du client Supabase Auth de l'application.
- RLS existante maintenue.
- Migration 55 : retrait du privilège UPDATE global, puis droit UPDATE limité à la colonne `lu`.
- Aucun accès client pour modifier titre, corps, destinataire, type ou date.
- Rendu via `textContent`, sans injection HTML.
- Test SQL en lecture seule pour vérifier RLS et privilèges de colonnes.

## Construction et activation
Les nouveaux fichiers UI sont inclus dans `scripts/construire.py`. Livraison dans une branche/PR de travail. Aucune migration n'a été appliquée sur Supabase actif, aucune modification de notifications n'a été exécutée en production et aucun déploiement n'a été lancé. Le test SQL doit être effectué en préproduction avant fusion.
