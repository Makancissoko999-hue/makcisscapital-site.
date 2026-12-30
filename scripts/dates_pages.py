"""Écrit dans les plans du site la vraie date du dernier changement de chaque page, et la liste lue par l'agent Indexeur.

Seul le contenu compte (titre, résumé, texte, données du produit) : un changement de couleur ou de code ne change pas la date.
"""
import datetime as dt
import hashlib
import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
MEMOIRE, SITE = RACINE / "data" / "pages-dates.json", "https://makcisscapital.com/"


def contenu(h):
    morceaux = re.findall(r'<title>.*?</title>|<meta name="description"[^>]*>|<script type="application/ld\+json">.*?</script>|<main.*?</main>', h, re.S)
    return re.sub(r"assets/min/[\w.-]+", "", "".join(morceaux))


def main():
    avant = json.loads(MEMOIRE.read_text(encoding="utf-8")) if MEMOIRE.exists() else {}
    apres, jour = {}, dt.datetime.now(dt.timezone.utc).date().isoformat()
    for plan in ("sitemap.xml", "sitemap-produits.xml", "sitemap-marches.xml", "sitemap-metiers.xml"):
        f = RACINE / plan
        s = re.sub(r"<lastmod>[^<]*</lastmod>", "", f.read_text(encoding="utf-8"))

        def dater(m):
            page = m[1][len(SITE):]
            fichier = RACINE / (page + "index.html" if page == "" or page.endswith("/") else page)
            if not fichier.exists():
                return ""
            e = hashlib.sha256(contenu(fichier.read_text(encoding="utf-8")).encode()).hexdigest()[:12]
            a = avant.get(m[1])
            apres[m[1]] = {"e": e, "d": a["d"] if a and a["e"] == e else jour}
            return f"<url><loc>{m[1]}</loc><lastmod>{apres[m[1]]['d']}</lastmod></url>"

        f.write_text(re.sub(r"<url><loc>([^<]+)</loc></url>", dater, s), encoding="utf-8")
    MEMOIRE.write_text(json.dumps(apres, indent=0) + "\n", encoding="utf-8")
    print(len(apres), "page(s) datée(s)")


if __name__ == "__main__":
    main()
