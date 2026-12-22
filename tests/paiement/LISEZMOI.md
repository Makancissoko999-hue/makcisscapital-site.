# Preuve de paiement : branche de test, rien n'est en production

1. Le prestataire envoie un message signé à `paiement?p=stripe` ou `?p=paypal`.
2. `coeur.js` vérifie la signature (Stripe : HMAC-SHA256, 5 minutes ; PayPal : RSA-SHA256, certificat pris seulement chez PayPal).
3. `traiter_evenement_paiement` vérifie commande, montant, devise, simulation et répétition, puis écrit la preuve.
4. Une preuve = une vente. Remboursement total ou litige : la vente ne compte plus.
5. `rapprocher_paiements` compare la liste du prestataire à nos preuves et signale chaque écart.

Tests : `npm i @electric-sql/pglite pg` puis `node --test tests/paiement/circuit.test.mjs`. Avec `PG_TEST=postgres://…`, 40 messages simultanés sur un vrai PostgreSQL.

Pas encore fait : page de paiement (création du paiement avec la référence de commande), lecture automatique de la liste du prestataire, partage de la commission avec les vendeurs, essai avec un vrai compte de test du prestataire.
