# Le juste prix (règle du fondateur, 30/12/2026)

« Chaque site qu'on fait devrait mériter son prix. On fait des choses très propres, transparentes et claires. »

Le prix vient après le travail. Un produit n'est mis en vente que si **toutes** les lignes sont vraies, vérifiées sur le vrai produit :

1. **Il marche en entier.** Un essai complet, du choix à la réponse du commerçant, sur téléphone et ordinateur, dans les trois langues.
2. **Tout ce qui est écrit existe.** Chaque ligne de la formule se touche dans le produit. Pas de « bientôt » dans ce qui est vendu.
3. **L'argent est juste.** Les prix et les totaux sont calculés par le serveur, jamais par l'appareil du client.
4. **Il est en règle.** Qui vend (nom, NIF, adresse, email), comment les données sont utilisées, et pour une boutique : prix avec taxes, frais de livraison, droit de rétractation.
5. **Il est comparé.** Le prix est mis à côté de ce qu'un indépendant demande en Espagne pour la même chose. Si le client fait lui-même une partie du travail, c'est moins cher et c'est écrit.
6. **Les limites sont dites avant de payer.** Ce qui n'est pas compris, la durée, ce qui se passe après 12 mois.
7. **Le client essaie d'abord.** Sept jours gratuits, sans carte.

**Et il doit valoir plus que son prix.** Le client doit recevoir plus que ce qu'il paie, jamais juste assez (fondateur, 30/12/2026).

Une ligne manque : on ne vend pas ce produit, ou on baisse son prix, jusqu'à ce que ce soit réparé.

## Qui vérifie

L'Agent Client mystère (`scripts/qualite/client_mystere.py`) achète nos créations chaque nuit, avec le même programme que les commandes payées, et compte ce qu'il reçoit. Le bilan est dans `data/qualite.json` et dans « Mes prix et mes offres ». Une affiche avec un texte coupé, caché ou posé sur un autre ne part jamais chez un client.

Les prix se règlent dans l'application (« Mes prix et mes offres ») : ce sont ceux-là qui comptent, pas ceux écrits ici. Un lot ne coûte jamais plus cher que les mêmes choses achetées une par une.

## État au 30/12/2026

| Produit | Prix affiché | Ce qui manque |
| --- | --- | --- |
| Site Simple | 149 € | rien : page légale et données en place |
| Site Pro | 349 € | rien : page légale et données en place, demandes effacées après 12 mois |
| Site Pro Max | 790 € | 5 : la photo de la liste des prix remplit les services, mais le client fait encore le reste lui-même ; un indépendant le fait à sa place pour 850 à 1 150 €. Prix à décider par le fondateur |
| Boutique | aucun | la vitrine, les commandes, le stock, le suivi, l'écran du commerçant et l'adresse /b/ marchent, essayés du début à la fin ; reste : un essai en vrai par le fondateur, le remplissage par photo en trois langues, les jours de fermeture, la relecture des textes de vente par le gestor, puis le prix |

Repères : wexpertos.com, novembre 2026, prix d'un indépendant en Espagne sans IVA (page unique 210 à 290 €, cinq pages 850 à 1 150 €, petite boutique 1 450 à 1 950 €).
