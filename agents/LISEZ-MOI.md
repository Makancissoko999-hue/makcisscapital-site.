# Agents MAKCISS CAPITAL sur ton ordinateur (facultatif)

**Depuis le 18 décembre 2026, Radar Europe, Radar Monde et Veille tournent directement sur le serveur**
(fonction `radars` de Supabase, toutes les 3 heures). **Tu n'as rien à installer pour qu'ils marchent.**
Cette page ne sert que si tu veux, un jour, faire aussi tourner une copie sur ton ordinateur.

Les agents cherchent toutes les 3 heures (appels d'offres en Europe, avis d'achat dans le monde,
actualités économiques) et déposent ce qu'ils trouvent dans l'onglet **Privé** de l'application.
Ils ne paient rien, ne signent rien, ne publient rien et ne contactent personne.

## Installer (une seule fois, environ 10 minutes)

1. **Python** : sur python.org, télécharge Python 3 pour Windows. Pendant l'installation,
   coche **« Add python.exe to PATH »**.
2. **Les fichiers** : sur la page GitHub du site, bouton vert **Code**, puis **Download ZIP**.
   Sur l'ordinateur, clic droit sur le fichier téléchargé, puis **Extraire tout**.
3. **La clé agent** : dans l'application (sur ton téléphone ou l'ordinateur), onglet **Privé**,
   partie **Agents**, touche **Créer une clé agent**. Copie la clé affichée.
   Dans le dossier `agents`, crée un fichier texte nommé `cle.txt` et colle la clé dedans, puis enregistre.
   Ne donne cette clé à personne. Si tu la perds ou si quelqu'un la voit : **Révoquer** dans Privé, puis crée-en une autre.
4. **Lancer** : double-clic sur `agents\lancer-windows.bat`. Une fenêtre noire s'ouvre et écrit ce que font les agents.
   Tant qu'elle reste ouverte, les agents travaillent.

## Démarrer tout seul quand l'ordinateur s'allume

Touches **Windows + R**, écris `shell:startup`, Entrée. Dans le dossier qui s'ouvre,
fais un clic droit, **Nouveau**, **Raccourci**, et choisis `agents\lancer-windows.bat`.

## Vérifier

- Dans l'application, onglet **Privé** : la partie **Agents** affiche l'heure du dernier passage de chaque agent.
- Sur l'ordinateur, le fichier `agents\journal.txt` garde l'historique.
