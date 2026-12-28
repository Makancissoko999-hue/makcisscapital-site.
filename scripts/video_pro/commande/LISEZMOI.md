# Livrer une commande de vidéo
1. Créer un dossier HORS du dépôt (le dépôt est public) avec les photos du client et `commande.json` (copier `modele.json`).
2. `python commande.py DOSSIER --apercu` : planche de contrôle par langue. À montrer au client avec le texte.
3. Après son accord : `python commande.py DOSSIER` : une vidéo par langue dans DOSSIER/sortie, contrôlée (format, son, durée, poids, image noire, silence).
Mettre `droits` à true seulement si le client a confirmé que les photos sont à lui.
Polices et voix : voir ../exemples/LISEZMOI.md. Python : kokoro-onnx, soundfile, numpy, pillow, playwright.
