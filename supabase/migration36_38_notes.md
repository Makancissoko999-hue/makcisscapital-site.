# Migrations 36 à 38 (appliquées directement dans Supabase)
- 36 : table prive_priorites + calculer_priorites() ; le Chercheur de solutions met à jour les priorités à chaque passage.
- 37 : le Négociateur choisit le meilleur fournisseur achat par achat (plus de fournisseur unique effacé par l'anti-doublon). Fichier : migration37_negociateur_choix_fournisseur.sql
- 38 : 2 invitations au plus par problème (secteur + pays) et par passage ; les problèmes alternent (rang par secteur + pays, puis score).
Test (annulé ensuite) : 5 invitations sur les 5 plus gros problèmes : Auto/CAN, Auto/DEU, Machines/CAN, Électronique/DEU, Maison/CAN.
- 39 : extension pg_trgm (schéma extensions).
- 40 : fournisseur choisi par ressemblance entre le titre de l'achat et les contrats qu'il a déjà gagnés (seuil 0,35 ; bonus email +0,25, même pays +0,1). Sans ressemblance suffisante : personne n'est invité.
Test (annulé) : leasing de voitures DEU → Fraikin ; serveurs DEU → Dell ; chaises de bureau CAN → Puur Office ; vidéosurveillance CAN → EnviroProcess (faible) ; processeur Bell 412 CAN → Globe Flight (faible).
- 41 : analyse en 3 passes + passe « bon fournisseur » (ressemblance du contrat gagné ; < 0,35 → risque +3). Re-analyse des 25 brouillons : 6 sûrs, 19 à vérifier.
- 42 : la file de 25 ne compte que les invitations sûres ; plafond total 60. Premier passage réel : 5 nouvelles invitations (Fraikin, Volvo, Sutech, Dell, Ahrend).
