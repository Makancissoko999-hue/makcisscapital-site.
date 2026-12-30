# Comment on fait un film qui mérite son prix

L’Agent Réalisateur (`realisateur.py`) ne fait que des films. Il ne touche ni aux textes, ni aux prix, ni aux photos, ni aux autres agents.

## Ce qu’il sait
1. La première image est déjà complète : le nom, la phrase, la photo. On décide en une seconde de rester ou de partir.
2. Un film garde une seule famille de couleurs, du début à la fin : les teintes de sa photo, puis les mêmes de nuit.
3. Une scène dit une seule chose. Entre 3 et 5 secondes, puis on coupe.
4. Des plans rapides montrent les produits en gros, un mot chacun.
5. Rien ne reste figé : la caméra avance ou recule toujours un peu.
6. Chaque coupe tombe sur un temps de la musique (`rythme.py` trouve les temps).
7. Le nom, le prix et le téléphone se lisent sur toutes les photos, même sur un ciel blanc.
8. La fin dit qui, combien, et comment appeler.
9. Deux films du même métier n’ont pas les mêmes scènes.

## Comment il est noté, sur 100
- 80 points pour un film sans faute. On retire : écran presque vide, texte coupé au bord, texte peu lisible, image figée plus de 1,2 seconde.
- 10 points pour le mouvement, 10 points pour des coupes franches.
- On retire jusqu’à 14 points si le film ressemble à un autre du même métier.
- Sous 92, il recommence un autre jour. Au-dessus, le film est gardé et il n’y touche plus.

## Comment il progresse
Il essaie 5 montages par film et garde le meilleur, vérifié en français, en espagnol et en anglais. Chaque note est écrite dans `data/films-lecons.json`. Deux fois sur trois, il repart de ce qui a eu les meilleures notes ; une fois sur trois, il tente autre chose. La moyenne avant et après est écrite chaque jour.

## Ce que cette note ne dit pas
Elle mesure la fabrication, pas les ventes. Un film à 95 est propre et vivant ; seuls les clients disent s’il fait vendre.
