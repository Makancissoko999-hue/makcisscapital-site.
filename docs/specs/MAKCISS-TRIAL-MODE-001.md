# MAKCISS-TRIAL-MODE-001 — Environnement d'essai complet et isolé

- Date : 20 décembre 2026.
- Statut : code et migration versionnée dans la branche `feature/country-aware-onboarding-wallet-2026-12`; validation Supabase de développement encore requise.
- Flag applicatif : `trialModeEnabled: false` jusqu'à cette validation.
- Production : aucune migration 52 appliquée, aucun moyen de paiement réel activé par ce lot.

## 1. Objectif

Le mode essai doit reproduire les parcours de l'application, pas masquer des boutons ni afficher une démo animée sans données.

Un membre peut, dans un espace distinct et synchronisé entre ses appareils :
- jouer l'acheteur ;
- jouer le vendeur ;
- jouer le fournisseur ;
- jouer le livreur ;
- publier des offres et télécharger des photos depuis la galerie ou la caméra ;
- modifier les photos avant et après publication ;
- créer une commande d'essai avec une adresse de livraison fictive obligatoire ;
- accepter/refuser, préparer, prendre une livraison et suivre chaque transition ;
- ajouter une preuve photo d'essai privée correspondant à la bonne commande ;
- simuler le retour du stock si la commande est refusée ou annulée avant expédition ;
- tester un paiement sans transfert d'argent.

Le rôle choisi dans le mode essai est mémorisé dans `essai_sessions`. Il ne change jamais `profils.role`, `profils.statut` ni les accès réels.

## 2. Séparation stricte avec le marché réel

Les entités du bac à sable sont isolées :
- `essai_sessions`
- `essai_produits`
- `essai_commandes`
- `essai_evenements`
- storage `essai-produits` pour photos de démonstration
- storage `essai-preuves` pour preuves de livraison privées

Aucune commande réelle, facture réelle, entrée de portefeuille, paiement ou remboursement n'est créée par les parcours d'essai.

La colonne `essai_commandes.paiement_statut` possède une contrainte qui impose `simulation`. L'action `simuler_paiement` ajoute un événement à l'historique ; elle ne change pas la colonne et n'appelle aucun prestataire financier.

Les produits d'essai sont visibles dans le marché d'essai uniquement. Ils ne sont jamais insérés dans `produits` et ne deviennent jamais des annonces commerciales.

## 3. Scénario complet pour un seul compte

1. Choisir le rôle Fournisseur ou Vendeur et publier un produit avec photo.
2. Revenir au sélecteur de rôle et choisir Acheteur.
3. Saisir une adresse fictive de démonstration puis commander l'offre dans le bac à sable, y compris une offre de son propre compte. Cette exception existe uniquement dans le bac à sable ; n'entrez pas une adresse réelle.
4. Revenir au rôle Vendeur/Fournisseur et accepter la commande puis la marquer prête à enlever.
5. Passer au rôle Livreur, prendre la livraison et la confirmer avec une photo.
6. Repasser au rôle Acheteur et tester le bouton « Paiement simulé ».
7. Consulter l'historique de commande et la preuve de livraison.

Le même parcours fonctionne aussi avec plusieurs comptes de démonstration : chaque participant agit selon son rôle d'essai et les politiques RLS de la commande.

## 4. Sécurité

- Les sessions d'essai ne sont accessibles qu'à leur propriétaire par RLS.
- Le bac à sable vérifie que le compte réel n'est pas suspendu.
- Les RPC d'essai sont autorisées à `authenticated`, jamais à `anon`.
- Les commandes d'essai ne sont pas modifiables directement par le navigateur ; elles passent par `essai_commande_creer` et `essai_commande_agir`.
- Les transitions de commande sont contrôlées dans le serveur.
- La création d'une commande réserve le stock simulé ; un refus ou une annulation avant expédition restitue ce stock, une seule fois.
- L'adresse de livraison est obligatoire dans l'essai, mais l'interface demande explicitement une adresse fictive et aucun colis ne part.
- Les photos de produits d'essai sont conservées dans un bucket privé séparé ; des URL signées temporaires sont émises uniquement pour les membres authentifiés autorisés.
- Les preuves de livraison sont privées ; une règle RLS autorise seulement les participants de la commande. Le RPC serveur vérifie que le fichier appartient au dossier du livreur et de la commande avant d'accepter la livraison.
- Les fichiers téléchargés sont compressés et plafonnés à six images par galerie.
- L'enregistrement de produit commence par une ligne d'essai non publiée, transfère les photos, puis publie. En cas d'échec, les fichiers déjà chargés et la ligne brouillon sont supprimés.
- Les photos des produits réels et les pièces d'identité ne sont pas copiées vers les buckets d'essai.

## 5. Atelier photo

L'atelier déjà intégré permet :
- galerie de fichiers de l'appareil ;
- caméra arrière sur téléphone ;
- aperçu avant publication ;
- retrait et remplacement d'une image ;
- recadrage Original, 1:1, 4:5, 9:16 et 16:9 ;
- rotation ;
- styles naturel, vif, chaud et monochrome ;
- réglage luminosité, contraste et saturation ;
- texte et sticker « NOUVEAU » ;
- modification de la galerie d'un produit déjà publié.

Les modifications sont exportées en JPEG optimisé et sauvegardées dans Supabase Storage. Les mêmes images réapparaissent sur les autres appareils après connexion.

## 6. Catalogue — visibilité de la photo

- Fond blanc et neutre.
- Aucun pseudo-élément coloré au-dessus des images.
- Aucun filtre CSS, opacité ou blend-mode appliqué aux photographies.
- Image ajustée au cadre sans recadrage agressif (`object-fit: contain`).
- Anneau décoratif multicolore des miniatures d'histoire remplacé par une bordure grise neutre.

Une inspection des styles source a confirmé la présence de l'anneau arc-en-ciel dans les vignettes « histoires » et des règles d'image en dégradé de fond. Les styles ont été neutralisés dans les composants catalogue. L'aperçu final sur le site hébergé doit encore être fait dans une recette visuelle.

## 7. Critères d'acceptation

Sur une base Supabase de développement :
1. appliquer `migration52_mode_essai.sql` ;
2. exécuter `tests/scenario_mode_essai.sql` ;
3. créer un compte de test et vérifier la session de rôle ;
4. publier un produit et vérifier le retour de photo sur un deuxième appareil ;
5. créer une commande puis effectuer toutes les transitions autorisées ;
6. confirmer que le paiement reste toujours `simulation` ;
7. confirmer qu'une livraison ne peut être marquée livrée sans preuve photo privée reliée au bon dossier ;
8. vérifier qu'un compte non participant ne peut ni lire la commande ni sa preuve photo ;
9. vérifier que le stock est restauré après refus ou annulation avant expédition ;
10. vérifier qu'un compte suspendu ne peut ni créer de produit ni agir sur une commande ;
11. exécuter le build et le dry-run Cloudflare.

## 8. Conditions d'activation

Ne jamais passer `trialModeEnabled` à `true` avant :
- réussite de migration 52 sur un environnement de développement ;
- réussite des tests de RLS et de transitions ;
- réussite du build et du dry-run ;
- recette visuelle mobile et desktop.

Le mode essai peut être activé pour les utilisateurs après ces validations sans activer les paiements réels. Les ventes réelles restent soumises aux statuts et autorisations commerciaux existants.


## 9. Périmètre livré et extension à venir

Ce lot rend testables de bout en bout les parcours de commerce et de logistique : publication d'offres, galerie photo, commande, acceptation/refus, préparation, affectation livreur, preuve de livraison, historique et paiement simulé.

Il ne faut pas encore présenter l'ensemble de MAKCISS comme un essai universel terminé. Les modules suivants nécessitent leur propre scénario isolé avant d'être annoncés comme testables en essai :
- Académie : recherche, leçons, exercices, validation de contenu et produits de formation ;
- assistance et centre d'aide : demandes, réponses, escalade et suivi de résolution ;
- messagerie et notifications : conversations d'essai, notifications internes et états de lecture ;
- radar d'opportunités et partenariats : prospects simulés, qualification, brouillons et validation humaine ;
- affiliation et connecteurs e-commerce : comptes sandbox, événements de vente simulés et rapprochement fictif ;
- MAXIS TV, studio et publication de contenu : import média de test, modération et publication simulée.

Ces prochaines étapes devront également employer des tables/événements d'essai dédiés. Elles ne doivent pas écrire dans les tables réelles de commandes, ventes, paiements, dossiers privés ou messages commerciaux.

La priorité de la prochaine phase est d'abord de valider la migration 52 et les parcours commerce/livraison en Supabase de développement. Ensuite, chaque module sera ajouté avec des critères d'acceptation explicites et le même principe : expérience complète, données isolées, résultat clairement étiqueté comme simulation et aucun mouvement financier réel.
