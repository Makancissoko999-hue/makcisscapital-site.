"""Agent Pages Partenaires : une vraie page indexable par produit LR (photo, prix public, description honnête,
bouton « Acheter » : WhatsApp n'apparaît qu'au moment de terminer la commande, données Google Product), pour que Google trouve chaque produit.

Les pages vont dans /pa/<id>.html (fr), /pa/<id>-es.html (es) et /pa/<id>-en.html (en), un dossier à part : l'agent des produits
du fondateur (pages_produits.py, dossier /p/) ne les touche jamais. Sitemap dédié : sitemap-partenaires.xml.
Aucune promesse de santé. Si la base ne répond pas, rien n'est changé.
"""
import html
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_site as site

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "pa"
URL = os.environ.get("SUPABASE_URL", "https://enwpmycfpbuavyvihiov.supabase.co").rstrip("/")
CLE = os.environ.get("SUPABASE_CLE_PUBLIQUE", "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei")
UUID = re.compile(r"^[0-9a-f-]{36}$")
PARTENAIRE = "LR Health & Beauty"

# Ligne neutre par catégorie : décrit la gamme, JAMAIS d'effet santé (droit de LR + honnêteté)
LIGNE = {
    "fr": {"Nutrition": "Produit LR Lifetakt.", "Maquillage": "Maquillage de la gamme LR Zeitgard.",
           "Appareils beauté": "Appareil de soin LR Zeitgard.", "Parfum": "Eau de parfum de la gamme LR.",
           "_": "Produit de soin de la gamme LR Health & Beauty."},
    "es": {"Nutrition": "Producto LR Lifetakt.", "Maquillage": "Maquillaje de la gama LR Zeitgard.",
           "Appareils beauté": "Dispositivo de cuidado LR Zeitgard.", "Parfum": "Eau de parfum de la gama LR.",
           "_": "Producto de cuidado de la gama LR Health & Beauty."},
    "en": {"Nutrition": "LR Lifetakt product.", "Maquillage": "Makeup from the LR Zeitgard range.",
           "Appareils beauté": "LR Zeitgard care device.", "Parfum": "Eau de parfum from the LR range.",
           "_": "Care product from the LR Health & Beauty range."},
}
MOTS = {
    "fr": {"retour": "‹ Retour au marché", "cta": "Acheter",
           "note": "Prix public, TVA incluse. Connectez-vous pour commander. MAKCISS CAPITAL peut recevoir une commission.",
           "resume": "Achetez-le sur MAKCISS CAPITAL."},
    "es": {"retour": "‹ Volver al mercado", "cta": "Comprar",
           "note": "Precio público, IVA incluido. Inicia sesión para pedir. MAKCISS CAPITAL puede recibir una comisión.",
           "resume": "Cómpralo en MAKCISS CAPITAL."},
    "en": {"retour": "‹ Back to the market", "cta": "Buy",
           "note": "Public price, VAT included. Log in to order. MAKCISS CAPITAL may earn a commission.",
           "resume": "Buy it on MAKCISS CAPITAL."},
}


def lire(chemin, corps=None):
    r = urllib.request.Request(URL + "/rest/v1/" + chemin, data=json.dumps(corps).encode() if corps is not None else None,
                               headers={"apikey": CLE, "Content-Type": "application/json", "User-Agent": "MAKCISS-pages-partenaires"})
    with urllib.request.urlopen(r, timeout=30) as f:
        return json.load(f)


def relire():
    champs = "id,titre,titre_fr,titre_es,titre_en,description,description_es,description_en,prix,devise,image,lien,categorie,partenaire_nom"
    produits = lire(f"produits_partenaires?select={champs}&statut=eq.publie&devise=eq.EUR&limit=2000")
    return [p for p in produits if (p.get("partenaire_nom") == PARTENAIRE
            and (p.get("image") or "").strip() and (p.get("lien") or "").strip().startswith("https://"))]


def une_page(p, langue):
    suite = "" if langue == "fr" else "-" + langue
    m = MOTS[langue]
    titre = (p.get("titre_" + langue) or p.get("titre") or "").strip()
    fichier = f"pa/{p['id']}{suite}.html"
    prix = f"{float(p['prix']):.2f}"
    montre = "€" + prix if langue == "en" else prix.replace(".", ",") + " €"
    # La vraie description de la fiche ; sans elle, la ligne neutre de la catégorie
    ligne = (p.get("description" if langue == "fr" else "description_" + langue) or "").strip() or LIGNE[langue].get((p.get("categorie") or "").strip(), LIGNE[langue]["_"])
    courte = ligne if len(ligne) < 110 else re.split(r"(?<=[.?!]) ", ligne)[0]
    image = p["image"].strip()
    e = html.escape
    resume = f"{titre} — {montre}. {courte} {m['resume']}"
    donnees = {"@context": "https://schema.org", "@type": "Product", "name": titre, "description": ligne,
               "image": [image], "sku": p["id"], "brand": {"@type": "Brand", "name": PARTENAIRE},
               "offers": {"@type": "Offer", "price": prix, "priceCurrency": p["devise"],
                          "availability": "https://schema.org/InStock", "itemCondition": "https://schema.org/NewCondition",
                          "url": f"{site.SITE}/{fichier}", "seller": {"@type": "Organization", "name": "MAKCISS CAPITAL"}}}
    corps = f"""<section class="section section-fiche">
  <div class="contenu">
    <p><a class="lien-fort" href="catalogue.html">{e(m['retour'])}</a></p>
    <div class="fiche-publique"><div class="fiche-grille"><div class="fiche-photos"><img src="{e(image)}" alt="{e(titre)}" loading="lazy"></div><div class="fiche-info"><h1>{e(titre)}</h1><p class="fiche-prix">{e(montre)}</p><p class="fiche-description">{e(ligne)}</p><p><a class="bouton bouton-plein" href="app.html#offre/{p['id']}">{e(m['cta'])}</a></p><p class="source">{e(m['note'])}</p></div></div></div>
  </div>
</section>"""
    h = site.page("produit.html", e(titre) + " — MAKCISS CAPITAL", e(resume), corps)
    h = h.replace("<head>", '<head>\n<base href="/">', 1).replace('<html lang="fr">', f'<html lang="{langue}"{f' data-langue="{langue}"' if suite else ""}>', 1)
    h = h.replace(f"{site.SITE}/produit.html", f"{site.SITE}/{fichier}").replace('href="#principal"', f'href="{fichier}#principal"')
    h = h.replace(f'{site.SITE}/assets/partage-2.png', e(image))
    autres = f'<link rel="alternate" hreflang="fr" href="{site.SITE}/pa/{p["id"]}.html">\n<link rel="alternate" hreflang="es" href="{site.SITE}/pa/{p["id"]}-es.html">\n<link rel="alternate" hreflang="en" href="{site.SITE}/pa/{p["id"]}-en.html">\n'
    ld = json.dumps(donnees, ensure_ascii=False).replace("<", "\\u003c")
    h = h.replace('<meta property="og:type" content="website">', f'<meta property="og:type" content="product">\n<meta property="product:price:amount" content="{prix}">\n<meta property="product:price:currency" content="{e(p["devise"])}">', 1)
    h = h.replace("</head>", f'{autres}<script type="application/ld+json">{ld}</script>\n</head>', 1)
    (RACINE / fichier).write_text(h, encoding="utf-8")
    return fichier


def ecrire(produits):
    DOSSIER.mkdir(exist_ok=True)
    faits = []
    for p in produits:
        if not UUID.match(str(p.get("id"))):
            continue
        faits += [une_page(p, langue) for langue in MOTS]
    # Nettoyage : une page LR dont le produit a disparu est retirée (dossier /pa/ à nous seuls)
    gardes = {Path(x).name for x in faits}
    for f in DOSSIER.glob("*.html"):
        if f.name not in gardes:
            f.unlink()
    (RACINE / "sitemap-partenaires.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{site.SITE}/{x}</loc></url>\n" for x in faits) + "</urlset>\n", encoding="utf-8")
    return len(faits)


def main():
    try:
        produits = relire()
    except Exception as x:  # base absente : on garde les pages d'hier
        print("Base indisponible, rien n'est changé :", x)
        return
    print(ecrire(produits), "page(s) partenaire")


if __name__ == "__main__":
    main()
