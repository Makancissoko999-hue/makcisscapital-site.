# Boutique publique vendeur — spécification 001

## Objectif
Enrichir `boutique.html?v=<uuid>` avec les informations déjà enregistrées dans le profil vendeur : photo, biographie et évaluations vérifiées.

## Données affichées
- Nom public : entreprise, sinon nom déjà utilisé sur les fiches produit.
- Pays du vendeur.
- Photo du bucket public `avatars`, uniquement si le chemin appartient au dossier UUID du vendeur.
- Biographie limitée à 600 caractères.
- Note moyenne, nombre d'avis vérifiés et nombre de produits publiés.
- Jusqu'à 12 avis, du plus récent au plus ancien. Le nom et l'identifiant de l'acheteur ne sont jamais renvoyés.

## Vérification des avis
Les RPC publiques joignent `avis` à `commandes` et ne renvoient que les lignes dont la commande est marquée `livree`. Le modèle actuel exige également une commande livrée dans le déclencheur d'insertion de l'avis et limite à un avis par commande.

Les commentaires contenant un email, un numéro de téléphone probable ou une URL sont masqués plutôt que publiés. Le texte est rendu via `textContent`, jamais injecté comme HTML.

## Architecture / sécurité
- Le navigateur n'interroge directement ni `profils` ni `avis`.
- `public.boutique_publique(uuid)` expose uniquement les champs de vitrine prévus.
- `public.avis_boutique_publics(uuid, integer)` expose une liste bornée à 12 éléments et sans identifiant acheteur.
- Les RPC utilisent `SECURITY DEFINER` avec `search_path = pg_catalog, public`, références de tables qualifiées et vérification vendeur actif.
- Les droits par défaut sont révoqués ; `EXECUTE` est accordé uniquement à `anon` et `authenticated`.
- L'accès direct anonyme aux tables `profils` et `avis` reste fermé.
- Les chemins photo sont limités au dossier du vendeur dans `avatars`.

## Fichiers
- `assets/boutique-public.js` : enrichissement progressif de l'en-tête et bloc avis.
- `assets/boutique-public.css` : styles responsive.
- `supabase/migration54_boutique_publique.sql` : RPC publiques limitées et index.
- `supabase/tests/boutique_publique.sql` : contrôle SQL en lecture seule.
- `scripts/test_boutique_publique.py` : garde-fous statiques et workflow CI.

## Activation
Cette livraison est une proposition en branche/PR. La migration n'est pas appliquée au projet Supabase actif, les RPC ne sont pas publiées, et aucun déploiement du site n'est déclenché. La vérification SQL doit être réalisée sur une base de préproduction avant toute fusion / activation.
