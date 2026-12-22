"""Agent Marchés : une page publique par secteur et pays où au moins 5 achats publics sont ouverts (lecture par Google).

Sans argument : relit la base au plus une fois toutes les 10 heures, puis écrit marches/*.html. « --hors-ligne » : réécrit depuis data/marches.json.
Un marché qui n'est plus actif perd sa page. Si la base ne répond pas, rien n'est changé.
"""
import datetime as dt
import html
import json
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_site as site
from pages_produits import RACINE, lire

MEMOIRE, DOSSIER = RACINE / "data" / "marches.json", RACINE / "marches"
ES = {"Automobile et pièces": "Automoción y recambios", "Électronique": "Electrónica e informática", "Maison et mobilier": "Hogar y mobiliario", "Machines et équipements": "Maquinaria y equipos", "Matériaux de construction": "Materiales de construcción",
      "Agroalimentaire": "Alimentación", "Textile et mode": "Textil y ropa", "Agriculture et matières premières": "Agricultura y materias primas", "Cosmétiques et beauté": "Higiene y belleza"}
e = html.escape


def cle(t):
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()).strip("-")


def jour(d):
    return f"{d[8:10]}/{d[5:7]}/{d[:4]}" if d else None


def gabarit(fichier, langue, titre, resume, corps, autres=""):
    h = site.page("radar-vip.html", e(titre) + " — MAKCISS CAPITAL", e(resume), corps)
    h = h.replace("<head>", '<head>\n<base href="/">', 1).replace('<html lang="fr">', f'<html lang="{langue}" data-langue="{langue}">', 1)
    h = h.replace(f"{site.SITE}/radar-vip.html", f"{site.SITE}/{fichier}").replace('href="#principal"', f'href="{fichier}#principal"').replace("</head>", autres + "</head>", 1)
    (RACINE / fichier).write_text(h, encoding="utf-8")
    return fichier


def une_page(m, langue, le):
    es = langue == "es"
    s, pays = (ES.get(m["s"], m["s"]) if es else m["s"]), m[langue]
    base = f"marches/{cle(m['s'])}-{cle(m['fr'])}"
    fichier = base + ("-es" if es else "") + ".html"
    titre = f"{s}: compras públicas abiertas en {pays}" if es else f"{s} : achats publics ouverts, {pays}"
    n = m["n"]
    resume = (f"{n} compras públicas abiertas. Reciba gratis las nuevas en su email." if es else f"{n} achats publics ouverts. Recevez gratuitement les nouveaux par email.")
    lignes = []
    for x in m["ex"]:
        titre_avis = html.unescape(x["titre"])
        morceaux = titre_avis.split(" – ")
        t = (" – ".join(morceaux[2:]) if es else " – ".join(morceaux[1:])) if len(morceaux) > 2 else titre_avis
        fin = jour(x.get("date_limite"))
        lignes.append(f'<li class="marche-ligne"><strong>{e(t)}</strong>' + (f'<span class="meta">{"Fecha límite" if es else "Date limite"} : {fin}</span>' if fin else "") + "</li>")
    lien = f"radar-vip.html?s={quote(m['s'])}&amp;p={m['p']}" + ("&amp;l=es" if es else "")
    corps = f"""{site.tete(e(titre), ("Administraciones que buscan proveedor ahora mismo." if es else "Des administrations qui cherchent un fournisseur en ce moment."))}
<section class="section section-claire"><div class="contenu etroit">
  <div class="outil"><p><strong class="marche-nombre">{n}</strong> {"compras abiertas" if es else "achats ouverts"}</p>
  <h2>{"Las más recientes" if es else "Les plus récents"}</h2><ul class="marche-liste">{"".join(lignes)}</ul>
  <a class="bouton bouton-plein" href="{lien}">{"Recibir las nuevas gratis" if es else "Recevoir les nouveaux gratuitement"}</a>
  <p class="source">{"Fuente: anuncios públicos oficiales (TED, CanadaBuys). Actualizado el" if es else "Source : avis publics officiels (TED, AchatsCanada). Mis à jour le"} {jour(le)}. {"MAKCISS CAPITAL no es una administración. Ganar un contrato nunca está garantizado." if es else "MAKCISS CAPITAL n’est pas une administration. Gagner un marché n’est jamais garanti."}</p>
  <p><a class="lien-fort" href="marches/">{"Todos los mercados" if es else "Tous les marchés"}</a></p></div>
</div></section>"""
    autres = f'<link rel="alternate" hreflang="fr" href="{site.SITE}/{base}.html">\n<link rel="alternate" hreflang="es" href="{site.SITE}/{base}-es.html">\n' if m["p"] == "ESP" else ""
    return gabarit(fichier, langue, titre, resume, corps, autres)


def ecrire(d):
    DOSSIER.mkdir(exist_ok=True)
    marches, faits = [m for m in d["marches"] if m.get("ex")], []
    for m in marches:
        faits.append(une_page(m, "fr", d["le"]))
        if m["p"] == "ESP":
            faits.append(une_page(m, "es", d["le"]))
    par_pays = {}
    for m in marches:
        par_pays.setdefault(m["fr"], []).append(m)
    blocs = "".join(f'<h2>{e(p)}</h2><ul class="marche-liste">' + "".join(f'<li><a class="lien-fort" href="marches/{cle(m["s"])}-{cle(p)}.html">{e(m["s"])}</a> <span class="meta">{m["n"]} achats ouverts</span></li>' for m in l) + "</ul>" for p, l in sorted(par_pays.items(), key=lambda x: (x[0] != "Espagne", x[0] != "France", x[0])))
    gabarit("marches/index.html", "fr", "Achats publics ouverts par pays", "Les marchés où des administrations cherchent un fournisseur maintenant.",
            f'{site.tete("Achats publics ouverts", "Choisissez un pays et un secteur.")}<section class="section section-claire"><div class="contenu etroit"><div class="outil">{blocs}</div></div></section>')
    for f in DOSSIER.glob("*.html"):
        if f.name != "index.html" and f"marches/{f.name}" not in faits:
            f.unlink()
    (RACINE / "sitemap-marches.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{site.SITE}/{x}</loc></url>\n" for x in ["marches/", *faits]) + "</urlset>\n", encoding="utf-8")
    return len(faits)


def main():
    d = json.loads(MEMOIRE.read_text(encoding="utf-8")) if MEMOIRE.exists() else {"le": None, "marches": []}
    if "--hors-ligne" not in sys.argv:
        maintenant = dt.datetime.now(dt.timezone.utc)
        if d["le"] and maintenant - dt.datetime.fromisoformat(d["le"]) < dt.timedelta(hours=10):
            print("Marchés déjà à jour"); return
        try:
            marches = lire("rpc/radar_pages", {})
        except Exception as x:
            print("Base indisponible, rien n'est changé :", x); return
        if not marches:
            print("Aucun marché reçu, rien n'est changé"); return
        d = {"le": maintenant.isoformat(timespec="seconds"), "marches": marches}
        MEMOIRE.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(ecrire(d), "page(s) marché")


if __name__ == "__main__":
    main()
