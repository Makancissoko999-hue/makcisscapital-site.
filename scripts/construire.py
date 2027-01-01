#!/usr/bin/env python3
"""Construction de MAKCISS CAPITAL : compresse le code, donne à chaque fichier un nom unique (empreinte),
puis écrit les pages. À lancer après chaque changement :  python3 scripts/construire.py

Pourquoi : un fichier compressé se télécharge 3 à 4 fois plus vite ; un nom unique permet au téléphone
de le garder en mémoire pour toujours, sans jamais afficher une vieille version.
"""
import hashlib, json, os, re, subprocess, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(RACINE, "assets")
SORTIE = os.path.join(A, "min")
FICHIERS = ["app.js", "site.js", "langues.js", "tvfil.js", "outils.js", "atelier.js", "apparence.js", "guide.js", "exemples.js", "installer.js", "partage.js", "accueil.js", "rayons.js", "une.js", "categories.js", "config.js", "creations.js", "effets.js",
            "app.css", "theme.css", "style.css", "sobre.css", "polices/polices.css"]

def esbuild(entree, sortie):
    module = entree.endswith("app.js")
    cmd = ["npx", "-y", "esbuild@0.24.0", entree, "--minify", "--log-level=error", "--outfile=" + sortie, "--legal-comments=none"]
    if entree.endswith(".js"):
        cmd += ["--target=es2019"] + (["--format=esm"] if module else [])
    subprocess.run(cmd, check=True, cwd=RACINE)

def main():
    os.makedirs(SORTIE, exist_ok=True)
    anciens = set(os.listdir(SORTIE))
    manifeste = {}
    for nom in FICHIERS:
        src = os.path.join(A, nom)
        temp = os.path.join(SORTIE, "_tmp_" + os.path.basename(nom))
        esbuild(src, temp)
        empreinte = hashlib.sha256(open(temp, "rb").read()).hexdigest()[:10]
        base, ext = os.path.splitext(os.path.basename(nom))
        final = f"{base}.{empreinte}{ext}"
        os.replace(temp, os.path.join(SORTIE, final))
        manifeste[nom] = "assets/min/" + final
    json.dump(manifeste, open(os.path.join(SORTIE, "manifeste.json"), "w"), indent=1)
    for f in anciens - set(os.path.basename(v) for v in manifeste.values()) - {"manifeste.json"}:
        os.remove(os.path.join(SORTIE, f))

    # Les fiches produits (p/ et pa/) sont écrites par d'autres agents, à leur heure : on les met tout de suite aux nouveaux noms,
    # sinon elles cherchent des fichiers qui n'existent plus.
    actuels = {re.sub(r"\.[0-9a-f]{10}(?=\.)", "", os.path.basename(v)): os.path.basename(v) for v in manifeste.values()}
    for dossier in ("p", "pa"):
        for f in sorted(os.listdir(os.path.join(RACINE, dossier))) if os.path.isdir(os.path.join(RACINE, dossier)) else []:
            if f.endswith(".html"):
                ch = os.path.join(RACINE, dossier, f); t = open(ch, encoding="utf-8").read()
                u = re.sub(r"assets/min/([a-z]+)\.[0-9a-f]{10}\.(js|css)", lambda m: "assets/min/" + actuels.get(m[1] + "." + m[2], os.path.basename(m[0])), t)
                if u != t: open(ch, "w", encoding="utf-8").write(u)

    # app.html (page fixe) : on remplace chaque référence par la version compressée
    chemin = os.path.join(RACINE, "app.html")
    html = open(chemin, encoding="utf-8").read()
    if "accueil" not in html:  # la page de bienvenue, ajoutée juste avant le guide
        html = re.sub(r'(<script src="assets/(?:min/)?guide\.)', r'<script src="assets/accueil.js" defer></script>\n\1', html, count=1)
    if "une." not in html:  # « À la une », juste après les catégories
        html = re.sub(r'(<script src="assets/(?:min/)?rayons\.[^\n]*\n)', r'\1<script src="assets/une.js" defer></script>\n', html, count=1)
    if "partage." not in html:  # la feuille de partage, avant la TV
        html = re.sub(r'(<script src="assets/(?:min/)?tvfil\.)', r'<script src="assets/partage.js" defer></script>\n\1', html, count=1)
    for nom, cible in manifeste.items():
        motif = r'assets/(?:min/)?' + re.escape(os.path.splitext(os.path.basename(nom))[0]) + r'(?:\.[0-9a-f]{10})?' + re.escape(os.path.splitext(nom)[1])
        if nom.startswith("polices/"):
            motif = r'assets/(?:min/polices\.[0-9a-f]{10}\.css|polices/polices\.css)'
        html = re.sub(motif, cible, html)
    open(chemin, "w", encoding="utf-8").write(html)

    # les pages du site lisent le manifeste
    subprocess.run([sys.executable, os.path.join(RACINE, "scripts", "build_site.py")], check=True, cwd=RACINE)
    # les pages produit utilisent les mêmes fichiers : on les réécrit depuis la mémoire, sans réseau
    subprocess.run([sys.executable, os.path.join(RACINE, "scripts", "pages_produits.py"), "--hors-ligne"], check=True, cwd=RACINE)
    subprocess.run([sys.executable, os.path.join(RACINE, "scripts", "pages_marches.py"), "--hors-ligne"], check=True, cwd=RACINE)
    # une page par métier et par langue (sites d'exemple et essai de 7 jours)
    subprocess.run([sys.executable, os.path.join(RACINE, "scripts", "pages_metiers.py")], check=True, cwd=RACINE)
    # les pages de vente en espagnol et en anglais, pour les moteurs de recherche
    subprocess.run(["node", os.path.join(RACINE, "scripts", "pages_langues.mjs")], check=True, cwd=RACINE)
    # dates du plan du site : la vraie date du dernier changement de chaque page
    subprocess.run([sys.executable, os.path.join(RACINE, "scripts", "dates_pages.py")], check=True, cwd=RACINE)
    total = sum(os.path.getsize(os.path.join(RACINE, v)) for v in manifeste.values())
    print(f"{len(manifeste)} fichiers compressés ({total // 1024} Ko au total)")

if __name__ == "__main__":
    main()
