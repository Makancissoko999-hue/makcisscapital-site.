# Preuve de paiement : branche de test, rien n'est en production

1. Le prestataire envoie un message signé à `paiement?p=stripe` ou `?p=paypal`.
2. `coeur.js` vérifie la signature (Stripe : HMAC-SHA256, 5 minutes ; PayPal : RSA-SHA256, certificat pris seulement chez PayPal).
3. `traiter_evenement_paiement` vérifie commande, montant, devise, simulation et répétition, puis écrit la preuve.
4. Une preuve = une vente. Remboursement total ou litige : la vente ne compte plus.
5. `rapprocher_paiements` compare la liste du prestataire à nos preuves et signale chaque écart.

Tests : `npm i @electric-sql/pglite pg` puis `node --test tests/paiement/circuit.test.mjs`. Avec `PG_TEST=postgres://…`, 40 messages simultanés sur un vrai PostgreSQL.

Page de paiement (construite, non déployée) :
- `payer` crée la page Stripe. Le prix vient de la base, jamais du téléphone. Une clé réelle est refusée en mode essai, et l'inverse aussi.
- Boutons « Payer par carte ou Bizum » dans l'application et sur la page de réservation ; invisibles tant que `paiement_mode` est absent.
- `rapprocher` lit la liste de Stripe chaque nuit et signale les écarts.
- Simulateur officiel : `STRIPE_MOCK=http://localhost:12111`.

Pas encore fait : essai avec le vrai compte de test Stripe du propriétaire, partage de la commission avec les vendeurs, PayPal côté page de paiement.
