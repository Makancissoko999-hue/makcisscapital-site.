# Migrations 36 à 38 (appliquées directement dans Supabase)
- 36 : table prive_priorites + calculer_priorites() ; le Chercheur de solutions met à jour les priorités à chaque passage.
- 37 : le Négociateur choisit le meilleur fournisseur achat par achat (plus de fournisseur unique effacé par l'anti-doublon). Fichier : migration37_negociateur_choix_fournisseur.sql
- 38 : 2 invitations au plus par problème (secteur + pays) et par passage ; les problèmes alternent (rang par secteur + pays, puis score).
Test (annulé ensuite) : 5 invitations sur les 5 plus gros problèmes : Auto/CAN, Auto/DEU, Machines/CAN, Électronique/DEU, Maison/CAN.
