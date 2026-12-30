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
EN = {"Automobile et pièces": "Vehicles and parts", "Électronique": "Electronics and IT", "Maison et mobilier": "Home and furniture", "Machines et équipements": "Machinery and equipment", "Matériaux de construction": "Building materials",
      "Agroalimentaire": "Food", "Textile et mode": "Textiles and clothing", "Agriculture et matières premières": "Agriculture and raw materials", "Cosmétiques et beauté": "Hygiene and beauty"}
MINI = 3  # une page en espagnol ou en anglais n'existe que si trois achats au moins y sont expliqués dans cette langue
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


def expliques(m, langue):
    return sum(1 for x in m["ex"] if (x.get("simple") or {}).get(langue))


def langues(m):
    return ["fr"] + [l for l in ("es", "en") if (l == "es" and m["p"] == "ESP") or (m.get(l) and expliques(m, l) >= MINI)]


def une_page(m, langue, le):
    t = lambda fr, es, en: {"fr": fr, "es": es, "en": en}[langue]
    s, pays, n = {"es": ES, "en": EN}.get(langue, {}).get(m["s"], m["s"]), m[langue], m["n"]
    base = f"marches/{cle(m['s'])}-{cle(m['fr'])}"
    fichier = base + ("" if langue == "fr" else "-" + langue) + ".html"
    titre = t(f"{s} : achats publics ouverts, {pays}", f"{s}: compras públicas abiertas en {pays}", f"{s}: open public tenders in {pays}")
    clairs = [x["simple"][langue].rstrip(". ") for x in m["ex"] if (x.get("simple") or {}).get(langue)]
    resume = (t("En ce moment : ", "Ahora mismo: ", "Right now: ") + " ; ".join(clairs[:2]) + ". " if clairs else "") + t(f"{n} achats publics ouverts. Recevez gratuitement les nouveaux par email.", f"{n} compras públicas abiertas. Reciba gratis las nuevas en su email.", f"{n} open public purchases. Get the new ones free by email.")
    lignes, ia, sep = [], False, ": " if langue != "fr" else " : "
    for x in ([x for x in m["ex"] if (x.get("simple") or {}).get(langue)] if len(clairs) >= MINI else m["ex"]):
        avis, simple = html.unescape(x["titre"]), (x.get("simple") or {}).get(langue)
        morceaux = avis.split(" – ")
        court = (" – ".join(morceaux[1:]) if langue == "fr" else " – ".join(morceaux[2:])) if len(morceaux) > 2 else avis
        fin, lien, ia = jour(x.get("date_limite")), x.get("lien") or "", ia or bool(simple)
        if langue != "fr":
            lien = lien.replace("ted.europa.eu/fr/", f"ted.europa.eu/{langue}/")
        lignes.append(f'<li class="marche-ligne"><strong>{e(simple or court)}</strong>' + (f'<span class="meta" translate="no">{e(court)}</span>' if simple else "")
                      + (f'<span class="meta">{t("Acheteur", "Comprador", "Buyer")}{sep}{e(x["acheteur"])}</span>' if x.get("acheteur") else "") + (f'<span class="meta">{t("Date limite", "Fecha límite", "Deadline")}{sep}{fin}</span>' if fin else "")
                      + (f'<a class="lien-fort" href="{e(lien)}" rel="nofollow noopener" target="_blank">{t("Voir l’avis officiel", "Ver el anuncio oficial", "See the official notice")}</a>' if lien.startswith("https://") else "") + "</li>")
    lien = f"radar-vip.html?s={quote(m['s'])}&amp;p={m['p']}" + ("" if langue == "fr" else "&amp;l=" + langue)
    corps = f"""{site.tete(e(titre), t("Des administrations qui cherchent un fournisseur en ce moment.", "Administraciones que buscan proveedor ahora mismo.", "Public bodies looking for a supplier right now."))}
<section class="section section-claire"><div class="contenu etroit">
  <div class="outil"><p><strong class="marche-nombre">{n}</strong> {t("achats ouverts", "compras abiertas", "open purchases")}</p>
  <h2>{t("Les plus récents", "Las más recientes", "Most recent")}</h2><ul class="marche-liste">{"".join(lignes)}</ul>
  <a class="bouton bouton-plein" href="{lien}">{t("Recevoir les nouveaux gratuitement", "Recibir las nuevas gratis", "Get the new ones free")}</a>
  {'<p class="source">' + t("Les phrases simples sont écrites par une IA, puis relues par une autre. L’avis officiel fait foi.", "Las frases sencillas las escribe una IA y otra las revisa. Solo el anuncio oficial es válido.", "The plain sentences are written by an AI and checked by another. Only the official notice is binding.") + "</p>" if ia else ""}
  <p class="source">{t("Source : avis publics officiels (TED, AchatsCanada). Mis à jour le", "Fuente: anuncios públicos oficiales (TED, CanadaBuys). Actualizado el", "Source: official public notices (TED, CanadaBuys). Updated on")} {jour(le)}. {t("MAKCISS CAPITAL n’est pas une administration. Gagner un marché n’est jamais garanti.", "MAKCISS CAPITAL no es una administración. Ganar un contrato nunca está garantizado.", "MAKCISS CAPITAL is not a public body. Winning a contract is never guaranteed.")}</p>
  <p><a class="lien-fort" href="marches/">{t("Tous les marchés", "Todos los mercados", "All markets")}</a></p></div>
</div></section>"""
    L = langues(m)
    autres = "".join(f'<link rel="alternate" hreflang="{l}" href="{site.SITE}/{base}{"" if l == "fr" else "-" + l}.html">\n' for l in L) if len(L) > 1 else ""
    return gabarit(fichier, langue, titre, resume[:300], corps, autres)


def ecrire(d):
    DOSSIER.mkdir(exist_ok=True)
    marches, faits = [m for m in d["marches"] if m.get("ex")], []
    for m in marches:
        faits += [une_page(m, l, d["le"]) for l in langues(m)]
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
