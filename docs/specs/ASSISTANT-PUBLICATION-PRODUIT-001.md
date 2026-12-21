# Assistant de rédaction des fiches produit — MAKCISS

## Parcours vendeur
Le vendeur saisit un titre, choisit une catégorie et renseigne au moins 20 caractères de faits utiles dans le champ Description. L'assistant propose ensuite une description ; le vendeur la relit, la corrige et déclenche lui-même l'envoi du produit à la vérification humaine.

## Données envoyées à l'IA
Seuls le titre, la catégorie, les précisions textuelles et la langue sont transmis. Les photos, le prix, le stock, les coordonnées et les informations de paiement ne sont pas transmis. La première version ne fait aucune analyse visuelle des photos.

## Garde-fous
- La fonction de réservation vérifie que le compte appartient au rôle vendeur et qu'il est actif.
- Quota : 5 rédactions par vendeur sur 24 heures ; plafond global : 40 par jour.
- Les réservations de quota sont sérialisées par des verrous transactionnels PostgreSQL.
- L'IA doit utiliser uniquement les faits saisis et ne peut pas inventer marque, matériaux, dimensions, état, origine, certification, garantie, stock, prix ou délais.
- Aucun produit n'est créé ou publié par l'assistant ; aucun formulaire n'est soumis automatiquement.
- Le vendeur garde le contrôle du texte final et de la soumission pour validation humaine.

## Mise en service
Cette livraison est une proposition sur branche/PR. La migration SQL et la mise à jour des Edge Functions/Worker ne doivent être activées en production qu'après validation du CI, revue du SQL et test sur un environnement de préproduction.
