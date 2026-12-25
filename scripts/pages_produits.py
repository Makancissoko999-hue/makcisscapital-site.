"""Agent Pages : une vraie page par produit en vente (photo, prix, description, aperçu WhatsApp et Facebook, lecture par Google).

Sans argument : relit les produits publics dans la base, puis écrit p/<id>.html (français) et p/<id>-es.html (espagnol, si livré en Espagne).
Avec « --hors-ligne » : réécrit les pages depuis data/produits-pages.json (utilisé quand le style du site change).
Un produit retiré de la vente garde une page qui le dit et montre les produits du moment : les anciens liens (Facebook, WhatsApp) ne tombent jamais dans le vide. Si la base ne répond pas, rien n'est changé.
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
MEMOIRE, DOSSIER = RACINE / "data" / "produits-pages.json", RACINE / "p"
RETIRES = RACINE / "data" / "pages-retirees.json"  # numéros des produits retirés avant que cette page existe
URL = os.environ.get("SUPABASE_URL", "https://enwpmycfpbuavyvihiov.supabase.co").rstrip("/")
CLE = os.environ.get("SUPABASE_CLE_PUBLIQUE", "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei")
PAYS = {"Espagne": "ES", "France": "FR", "Belgique": "BE", "Italie": "IT", "Portugal": "PT", "Allemagne": "DE"}
UUID = re.compile(r"^[0-9a-f-]{36}$")


def lire(chemin, corps=None):
    r = urllib.request.Request(URL + "/rest/v1/" + chemin, data=json.dumps(corps).encode() if corps is not None else None,
                               headers={"apikey": CLE, "Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=30) as f:
        return json.load(f)


def photo(chemin):
    return chemin if chemin.startswith("https:") else URL + "/storage/v1/object/public/produits/" + urllib.request.quote(chemin)


def relire():
    champs = "id,titre,description,prix,devise,unite,photos,categorie,pays_livraison,stock_disponible,vendeur_affiche"
    produits = lire(f"produits?select={champs}&statut=eq.publie&order=cree_le.desc&limit=1000")
    for p in produits:
        if "Espagne" in (p.get("pays_livraison") or []):
            p["es"] = lire("rpc/produit_traduit", {"p_id": p["id"], "p_langue": "es"})
    return produits


def une_page(p, langue):
    es = langue == "es"
    t = p.get("es") if es and p.get("es") else p
    titre, texte = t["titre"].strip(), (t.get("description") or "").strip()
    fichier = f"p/{p['id']}{'-es' if es else ''}.html"
    prix = f"{float(p['prix']):.2f}"
    montre = prix.replace(".", ",") + (" €" if p["devise"] == "EUR" else " " + p["devise"])
    court = " ".join(texte.split("\n\n")[0].split())[:150]
    resume = ("Todavía no está en venta: buscamos un vendedor. " if es else "Pas encore en vente : nous cherchons un vendeur. ") + court
    e = html.escape
    images = [photo(x) for x in (p.get("photos") or [])]
    donnees = {"@context": "https://schema.org", "@type": "Product", "name": titre, "description": texte[:1000], "image": images, "sku": p["id"],
               "offers": {"@type": "Offer", "price": prix, "priceCurrency": p["devise"], "itemCondition": "https://schema.org/NewCondition",
                          "availability": "https://schema.org/" + "OutOfStock",  # pas de stock tant qu'un vendeur n'est pas trouvé
                         
                          "url": f"{site.SITE}/{fichier}", "seller": {"@type": "Organization", "name": p.get("vendeur_affiche") or "MAKCISS CAPITAL"}}}
    if "Livraison comprise" in (p.get("description") or "") and p.get("pays_livraison"):  # seulement ce que la fiche promet vraiment
        codes = [PAYS[x] for x in p["pays_livraison"] if x in PAYS]
        if codes:
            donnees["offers"]["shippingDetails"] = {"@type": "OfferShippingDetails", "shippingRate": {"@type": "MonetaryAmount", "value": 0, "currency": p["devise"]},
                                                    "shippingDestination": [{"@type": "DefinedRegion", "addressCountry": c} for c in codes]}
            if "14 jours après réception" in p["description"]:
                donnees["offers"]["hasMerchantReturnPolicy"] = {"@type": "MerchantReturnPolicy", "applicableCountry": codes, "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow", "merchantReturnDays": 14}
    corps = f"""<section class="section section-fiche">
  <div class="contenu">
    <p><a class="lien-fort" href="catalogue.html">‹ Retour au marché</a></p>
    <div id="fiche-produit" class="fiche-publique" data-id="{p['id']}" aria-live="polite"><div class="fiche-grille"><div class="fiche-photos">{f'<img src="{e(images[0])}" alt="{e(titre)}">' if images else ''}</div><div class="fiche-info"><h1>{e(titre)}</h1><p class="fiche-prix">{e(montre)}</p><p class="fiche-description">{e(texte)}</p></div></div></div>
  </div>
</section>"""
    h = site.page("produit.html", e(titre) + " — MAKCISS CAPITAL", e(resume), corps)
    h = h.replace("<head>", '<head>\n<base href="/">', 1).replace('<html lang="fr">', f'<html lang="{langue}"{" data-langue=\"es\"" if es else ""}>', 1)
    h = h.replace(f"{site.SITE}/produit.html", f"{site.SITE}/{fichier}").replace('href="#principal"', f'href="{fichier}#principal"')
    if images:
        h = h.replace(f'{site.SITE}/assets/partage-2.png', e(next((i for i in images if i.lower().endswith((".jpg", ".jpeg"))), images[0])))  # WhatsApp ignore les images trop lourdes : une photo JPG d'abord
    autres = f'<link rel="alternate" hreflang="fr" href="{site.SITE}/p/{p["id"]}.html">\n<link rel="alternate" hreflang="es" href="{site.SITE}/p/{p["id"]}-es.html">\n' if p.get("es") else ""
    ld = json.dumps(donnees, ensure_ascii=False).replace("<", "\\u003c")
    h = h.replace('<meta property="og:type" content="website">', f'<meta property="og:type" content="product">\n<meta property="product:price:amount" content="{prix}">\n<meta property="product:price:currency" content="{e(p["devise"])}">', 1)
    h = h.replace("</head>", f'{autres}<script type="application/ld+json">{ld}</script>\n</head>', 1)
    (RACINE / fichier).write_text(h, encoding="utf-8")
    return fichier


def page_retiree(nom):
    es = nom.endswith("-es.html")
    titre = "Este producto ya no está a la venta" if es else "Ce produit n’est plus en vente"
    resume = "Este enlace lleva a un producto antiguo. Mira los productos que ofrecen hoy nuestros socios." if es else "Ce lien mène à un ancien produit. Regardez les produits proposés aujourd’hui par nos partenaires."
    corps = f"""<section class="section">
  <div class="contenu">
    <div class="vide-public"><h1>Ce produit n’est plus en vente.</h1><p>Voici des produits proposés aujourd’hui par nos partenaires.</p></div>
  </div>
</section>
{site.quelques_partenaires()}
<section class="section">
  <div class="contenu">
    <p class="boutons boutons-centre"><span>Vous cherchez autre chose ?</span> <a class="lien-fort" href="je-cherche.html">Dites-le-nous</a></p>
  </div>
</section>"""
    h = site.page("produit.html", titre + " — MAKCISS CAPITAL", resume, corps)
    h = h.replace("<head>", '<head>\n<base href="/">', 1).replace('<html lang="fr">', f'<html lang="{"es" if es else "fr"}"{" data-langue=\"es\"" if es else ""}>', 1)
    h = h.replace('content="index, follow"', 'content="noindex, follow"').replace(f"{site.SITE}/produit.html", f"{site.SITE}/p/{nom}").replace('href="#principal"', f'href="p/{nom}#principal"')
    (DOSSIER / nom).write_text(h, encoding="utf-8")


def ecrire(produits):
    DOSSIER.mkdir(exist_ok=True)
    faits = []
    for p in produits:
        if not UUID.match(str(p.get("id"))):
            continue
        faits.append(une_page(p, "fr"))
        if p.get("es"):
            faits.append(une_page(p, "es"))
    anciens = {f.name for f in DOSSIER.glob("*.html")}
    for numero in json.loads(RETIRES.read_text(encoding="utf-8")) if RETIRES.exists() else []:
        anciens |= {f"{numero}.html", f"{numero}-es.html"}
    for nom in sorted(anciens):
        if f"p/{nom}" not in faits and re.fullmatch(r"[0-9a-f-]{36}(-es)?\.html", nom):
            page_retiree(nom)
    (RACINE / "sitemap-produits.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{site.SITE}/{x}</loc></url>\n" for x in faits) + "</urlset>\n", encoding="utf-8")
    return len(faits)


def main():
    if "--hors-ligne" in sys.argv:
        produits = json.loads(MEMOIRE.read_text(encoding="utf-8")) if MEMOIRE.exists() else []
    else:
        try:
            produits = relire()
        except Exception as x:  # base absente : on garde les pages d'hier
            print("Base indisponible, rien n'est changé :", x)
            return
        MEMOIRE.write_text(json.dumps(produits, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(ecrire(produits), "page(s) produit")


if __name__ == "__main__":
    main()
