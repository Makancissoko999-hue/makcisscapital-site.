"""Génère les pages HTML du site MAKCISS CAPITAL (en-tête et pied communs).
Usage : python3 scripts/build_site.py   (écrit les fichiers .html à la racine)
"""
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
FORM = "app.html#inscription"
SITE = "https://makcisscapital.com"
EMAIL = "contact@makcisscapital.com"

# ---------- Icônes au trait : la même famille que l'application ----------
import re as _re, json as _json0
_SRC_APP = (RACINE / "assets" / "app.js").read_text(encoding="utf-8")
ICONES_PRO = _json0.loads(_re.search(r"const ICONES_PRO = (\{.*?\});", _SRC_APP).group(1))
# La fiche d'identité lue par Google et Bing : ils relient « Makciss » et « Makciss Capital » à ce site.
IDENTITE = "\n" + '<script type="application/ld+json">' + _json0.dumps({"@context": "https://schema.org", "@graph": [
    {"@type": "Organization", "@id": SITE + "/#entreprise", "name": "MAKCISS CAPITAL", "alternateName": ["Makciss", "Makciss Capital", "makcisscapital.com"],
     "url": SITE + "/", "logo": SITE + "/assets/icone-512.png"},
    {"@type": "WebSite", "@id": SITE + "/#site", "name": "MAKCISS CAPITAL", "alternateName": ["Makciss", "Makciss Capital"], "url": SITE + "/",
     "inLanguage": "fr", "publisher": {"@id": SITE + "/#entreprise"}}]}, ensure_ascii=False) + "</script>"


def pro(nom, taille=24):
    return (f'<svg class="ico-pro" viewBox="0 0 24 24" width="{taille}" height="{taille}" fill="none" stroke="currentColor" '
            f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{ICONES_PRO[nom]}"/></svg>')

# ---------- Visuels (SVG originaux) ----------
LOGO = """<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#E0A100"/><path d="M20 33V13" stroke="#0E1638" stroke-width="3.4" stroke-linecap="round"/><path d="M20 21l-8-7M20 17l8-7M20 26l7-5" stroke="#0E1638" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="14" r="2.6" fill="#0E1638"/><circle cx="28" cy="10" r="2.6" fill="#0E1638"/><circle cx="27" cy="21" r="2.6" fill="#0E1638"/></svg>"""

RADAR = """<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="37" fill="#162152" stroke="#2C3870" stroke-width="2"/><circle cx="40" cy="40" r="25" fill="none" stroke="#2C3870" stroke-width="2"/><circle cx="40" cy="40" r="13" fill="none" stroke="#2C3870" stroke-width="2"/><g class="balayage"><path d="M40 40L40 3A37 37 0 0 1 72 22Z" fill="#E0A100" opacity=".28"/><path d="M40 40L40 3" stroke="#E0A100" stroke-width="2.5"/></g><circle cx="56" cy="24" r="3.4" fill="#E0A100"/><circle cx="26" cy="52" r="3" fill="#F5F6FA"/><circle cx="50" cy="58" r="2.6" fill="#F5F6FA" opacity=".7"/><circle cx="40" cy="40" r="3" fill="#E0A100"/></svg>"""

def icone(nom):
    trait = 'fill="none" stroke="#15204B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'
    fond = '<rect width="52" height="52" rx="12" fill="#FFF3D1"/>'
    dessins = {
        "vendeurs": f'<path d="M11 22h30l-3-9H14z" {trait}/><path d="M14 22v16h24V22" {trait}/><path d="M22 38v-8h8v8" {trait}/>',
        "affiliation": f'<path d="M22 30l8-8" {trait}/><path d="M24 18l3-3a6 6 0 0 1 9 9l-3 3" {trait}/><path d="M28 34l-3 3a6 6 0 0 1-9-9l3-3" {trait}/>',
        "radar": f'<circle cx="26" cy="26" r="14" {trait}/><circle cx="26" cy="26" r="6" {trait}/><path d="M26 26l9-9" {trait}/><circle cx="34" cy="32" r="2.4" fill="#E0A100"/>',
        "publicite": f'<path d="M13 22v8h6l12 7V15l-12 7z" {trait}/><path d="M36 21a7 7 0 0 1 0 10" {trait}/>',
        "actualites": f'<rect x="12" y="13" width="28" height="26" rx="3" {trait}/><path d="M17 20h18M17 26h18M17 32h11" {trait}/>',
        "studio": f'<rect x="11" y="15" width="30" height="21" rx="3" {trait}/><path d="M23 21v9l8-4.5z" fill="#15204B"/><path d="M20 40h12" {trait}/>',
        "academie": f'<path d="M10 21l16-8 16 8-16 8z" {trait}/><path d="M17 25v8c0 3 4 5 9 5s9-2 9-5v-8" {trait}/><path d="M42 21v9" {trait}/>',
    }
    return f'<svg viewBox="0 0 52 52" aria-hidden="true">{fond}{dessins[nom]}</svg>'

ETALS = """<svg viewBox="0 0 480 360" role="img" aria-label="Illustration : des étals de marché reliés à un même tronc">
<rect width="480" height="360" rx="22" fill="#15204B"/>
<path d="M240 330V150" stroke="#E0A100" stroke-width="10" stroke-linecap="round"/>
<path d="M240 230L120 150M240 200L360 120M240 270L370 220M240 250L110 260" stroke="#E0A100" stroke-width="6" stroke-linecap="round"/>
<g><rect x="62" y="104" width="116" height="74" rx="8" fill="#F5F6FA"/><path d="M58 112h124l-10-26H68z" fill="#E0A100"/><path d="M68 86l10 26M88 86l6 26M108 86l2 26M128 86l-2 26M148 86l-6 26M168 86l-10 26" stroke="#15204B" stroke-width="3"/><circle cx="92" cy="150" r="11" fill="#2E6B4F"/><rect x="112" y="138" width="22" height="24" rx="3" fill="#24337A"/><circle cx="152" cy="152" r="9" fill="#E0A100"/></g>
<g><rect x="302" y="74" width="116" height="74" rx="8" fill="#F5F6FA"/><path d="M298 82h124l-10-26H308z" fill="#F5F6FA" stroke="#E0A100" stroke-width="4"/><rect x="318" y="100" width="20" height="34" rx="4" fill="#15204B"/><rect x="346" y="96" width="20" height="38" rx="4" fill="#24337A"/><rect x="374" y="104" width="26" height="30" rx="4" fill="#E0A100"/></g>
<g><rect x="316" y="196" width="108" height="64" rx="8" fill="#F5F6FA"/><path d="M332 214h76M332 230h60M332 246h40" stroke="#15204B" stroke-width="5" stroke-linecap="round"/></g>
<g><rect x="54" y="232" width="110" height="64" rx="8" fill="#F5F6FA"/><path d="M72 280l18-22 14 14 10-10 22 18" fill="none" stroke="#2E6B4F" stroke-width="6" stroke-linejoin="round"/></g>
<circle cx="240" cy="150" r="14" fill="#E0A100"/><circle cx="240" cy="150" r="6" fill="#15204B"/>
<path d="M150 330h180" stroke="#F5F6FA" stroke-width="4" stroke-linecap="round" opacity=".5"/>
</svg>"""

ARBRE = """<svg viewBox="0 0 480 360" role="img" aria-label="Illustration : un arbre dont chaque feuille est une connaissance">
<rect width="480" height="360" rx="22" fill="#FFF3D1"/>
<path d="M240 320V170" stroke="#15204B" stroke-width="14" stroke-linecap="round"/>
<path d="M240 220l-70-60M240 195l75-70M240 250l90-40M240 240l-95-30" stroke="#15204B" stroke-width="8" stroke-linecap="round"/>
<g fill="#2E6B4F"><circle cx="160" cy="150" r="28"/><circle cx="322" cy="116" r="32"/><circle cx="338" cy="204" r="24"/><circle cx="138" cy="206" r="22"/><circle cx="240" cy="120" r="36"/></g>
<g fill="#E0A100"><rect x="232" y="112" width="16" height="16" rx="2" transform="rotate(45 240 120)"/><rect x="314" y="108" width="14" height="14" rx="2" transform="rotate(45 321 115)"/><rect x="153" y="143" width="14" height="14" rx="2" transform="rotate(45 160 150)"/></g>
<path d="M150 320h180" stroke="#15204B" stroke-width="6" stroke-linecap="round"/>
<path d="M190 320c10-22 30-28 50-28s40 6 50 28" fill="none" stroke="#15204B" stroke-width="5"/>
</svg>"""

def icone_grand(nom):
    return """<svg viewBox="0 0 480 300" role="img" aria-label="Illustration : des pièces de plusieurs devises reliées entre elles">
<rect width="480" height="300" rx="22" fill="#15204B"/>
<circle cx="150" cy="150" r="70" fill="#E0A100"/><circle cx="150" cy="150" r="54" fill="none" stroke="#15204B" stroke-width="5"/>
<text x="150" y="168" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="700" fill="#15204B">€</text>
<circle cx="330" cy="110" r="52" fill="#F5F6FA"/><text x="330" y="126" text-anchor="middle" font-family="Georgia,serif" font-size="44" font-weight="700" fill="#15204B">$</text>
<circle cx="340" cy="215" r="46" fill="#2E6B4F"/><text x="340" y="229" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" font-weight="700" fill="#F5F6FA">CFA</text>
<path d="M222 132c28-20 44-24 58-22M222 172c36 16 58 28 72 34" fill="none" stroke="#F5F6FA" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>
</svg>"""


CATEGORIES = ["Agroalimentaire", "Agriculture et matières premières", "Textile et mode", "Électronique", "Matériaux de construction", "Machines et équipements", "Cosmétiques et beauté", "Automobile et pièces", "Maison et mobilier", "Autre"]


CATEGORIES_PICTOS = [
    ("Agroalimentaire", "Nourriture", '<path d="M10 30h32a16 16 0 0 1-32 0z" fill="#E0A100"/><path d="M17 22c3-4 1-7 4-10M26 22c3-4 1-7 4-10M35 22c3-4 1-7 4-10" stroke="#15204B" stroke-width="3" fill="none" stroke-linecap="round"/>'),
    ("Agriculture et matières premières", "Agriculture", '<path d="M26 44V16" stroke="#15204B" stroke-width="3.5" stroke-linecap="round"/><g fill="#E0A100"><ellipse cx="20" cy="20" rx="4" ry="7" transform="rotate(-30 20 20)"/><ellipse cx="32" cy="20" rx="4" ry="7" transform="rotate(30 32 20)"/><ellipse cx="20" cy="31" rx="4" ry="7" transform="rotate(-30 20 31)"/><ellipse cx="32" cy="31" rx="4" ry="7" transform="rotate(30 32 31)"/><ellipse cx="26" cy="11" rx="3.5" ry="6"/></g>'),
    ("Textile et mode", "Vêtements", '<path d="M18 10l-9 7 5 7 4-3v21h16V21l4 3 5-7-9-7c-1 4-4 6-8 6s-7-2-8-6z" fill="#E0A100" stroke="#15204B" stroke-width="2.5" stroke-linejoin="round"/>'),
    ("Électronique", "Téléphones", '<rect x="16" y="7" width="20" height="38" rx="4" fill="#15204B"/><rect x="19" y="12" width="14" height="25" rx="1.5" fill="#E0A100"/><circle cx="26" cy="41" r="1.8" fill="#E0A100"/>'),
    ("Matériaux de construction", "Construction", '<g fill="#E0A100" stroke="#15204B" stroke-width="2.5"><rect x="8" y="30" width="17" height="10"/><rect x="27" y="30" width="17" height="10"/><rect x="17" y="18" width="17" height="10"/></g>'),
    ("Machines et équipements", "Machines", '<circle cx="26" cy="26" r="9" fill="#E0A100" stroke="#15204B" stroke-width="3"/><path d="M26 8v6M26 38v6M8 26h6M38 26h6M13 13l4 4M35 35l4 4M13 39l4-4M35 17l4-4" stroke="#15204B" stroke-width="4" stroke-linecap="round"/><circle cx="26" cy="26" r="3" fill="#15204B"/>'),
    ("Cosmétiques et beauté", "Beauté", '<rect x="16" y="20" width="20" height="25" rx="5" fill="#E0A100" stroke="#15204B" stroke-width="2.5"/><rect x="21" y="9" width="10" height="11" rx="2" fill="#15204B"/>'),
    ("Automobile et pièces", "Voitures", '<path d="M8 32l4-10c1-3 3-4 6-4h16c3 0 5 1 6 4l4 10v7H8z" fill="#E0A100" stroke="#15204B" stroke-width="2.5" stroke-linejoin="round"/><circle cx="16" cy="39" r="4.5" fill="#15204B"/><circle cx="36" cy="39" r="4.5" fill="#15204B"/>'),
    ("Maison et mobilier", "Maison", '<path d="M8 25L26 10l18 15" stroke="#15204B" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 23v19h26V23" fill="#E0A100" stroke="#15204B" stroke-width="2.5"/><rect x="22" y="31" width="8" height="11" fill="#15204B"/>'),
    ("Autre", "Autres", '<rect x="10" y="18" width="32" height="24" rx="3" fill="#E0A100" stroke="#15204B" stroke-width="2.5"/><path d="M10 24h32M22 18v8h8v-8" stroke="#15204B" stroke-width="2.5" fill="none"/>'),
]


def picto(svg, taille=52):
    return f'<svg viewBox="0 0 52 52" width="{taille}" height="{taille}" aria-hidden="true">{svg}</svg>'


def tuiles_categories():
    return "\n".join(
        f'<a class="tuile" href="catalogue.html?categorie={nom.replace(" ", "+")}"><span class="tuile-ico">{pro(ICO_CATEGORIE.get(court, "boite"), 28)}</span><span>{court}</span></a>'
        for nom, court, svg in CATEGORIES_PICTOS)

ICO_CATEGORIE = {"Nourriture": "bol", "Agriculture": "pousse", "Vêtements": "vetement", "Téléphones": "mobile", "Construction": "briques",
                 "Machines": "engrenage", "Beauté": "flamme", "Voitures": "voiture", "Maison": "canape", "Autres": "boite"}


PICTO_ETAPES = [
    ('<circle cx="26" cy="18" r="8" fill="#E0A100"/><path d="M11 44a15 15 0 0 1 30 0z" fill="#15204B"/>', "Créez votre compte"),
    ('<rect x="9" y="13" width="34" height="26" rx="4" fill="#15204B"/><circle cx="20" cy="23" r="4" fill="#E0A100"/><path d="M13 36l9-8 6 5 5-4 6 7z" fill="#E0A100"/>', "Choisissez un produit"),
    ('<path d="M9 13h30v19H22l-8 7v-7H9z" fill="#E0A100" stroke="#15204B" stroke-width="2.5" stroke-linejoin="round"/><circle cx="17" cy="22" r="2" fill="#15204B"/><circle cx="24" cy="22" r="2" fill="#15204B"/><circle cx="31" cy="22" r="2" fill="#15204B"/>', "Parlez au vendeur"),
    ('<rect x="6" y="17" width="25" height="17" fill="#E0A100" stroke="#15204B" stroke-width="2.5"/><path d="M31 22h8l6 7v5H31z" fill="#15204B"/><circle cx="14" cy="38" r="4.5" fill="#15204B"/><circle cx="38" cy="38" r="4.5" fill="#15204B"/>', "Recevez la livraison"),
]


def etapes_illustrees():
    return "\n".join(
        f'<li><div class="etape-picto">{picto(svg, 64)}</div><strong>{texte}</strong></li>' for svg, texte in PICTO_ETAPES)


# ---------- Gabarit ----------
import json as _json, os as _os
_MANIF = _os.path.join(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))), "assets", "min", "manifeste.json")
_M = _json.load(open(_MANIF)) if _os.path.exists(_MANIF) else {}
def A(nom):
    return _M.get(nom, "assets/" + nom)

NAV = [
    ("catalogue.html", "Produits"),
    ("services.html", "Services"),
    ("vendre.html", "Vendre"),
    ("je-cherche.html", "Je cherche"),
    ("comment-faire.html", "Comment ça marche"),
]

def bloc_guide():
    return f"""<div class="bloc-guide" data-guide>
      <div class="onglets-guide" role="group" aria-label="Choisir un exemple">
        <button type="button" data-parcours="acheter" aria-pressed="true">{pro("sac", 26)}J’achète</button>
        <button type="button" data-parcours="vendre" aria-pressed="false">{pro("boutique", 26)}Je vends</button>
        <button type="button" data-parcours="livrer" aria-pressed="false">{pro("camion", 26)}Je livre</button>
      </div>
      <div class="zone-guide"></div>
      <noscript><p>Activez JavaScript pour voir les exemples en images.</p></noscript>
    </div>"""


def page(fichier, titre, description, corps):
    liens = "\n".join(
        f'      <a href="{f}"{" aria-current=\"page\"" if f == fichier else ""}>{t}</a>' for f, t in NAV
    )
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: data: https: https://enwpmycfpbuavyvihiov.supabase.co; connect-src 'self' https://makcisscapital-site.makancissoko999.workers.dev https://enwpmycfpbuavyvihiov.supabase.co wss://enwpmycfpbuavyvihiov.supabase.co; worker-src 'self'; manifest-src 'self'; object-src 'none'; frame-src {"'self'" if fichier in ('services.html', 'video-pro.html') else "'none'"}; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{titre}</title>
<meta name="description" content="{description}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{SITE}/{"" if fichier == "index.html" else fichier}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="MAKCISS CAPITAL">{IDENTITE if fichier == "index.html" else ""}
<meta property="og:title" content="{titre}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{SITE}/{"" if fichier == "index.html" else fichier}">
<meta property="og:image" content="{SITE}/assets/partage-2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="assets/icone-180.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#0E1638">
<link rel="icon" href="assets/logo.svg" type="image/svg+xml">
<link rel="preload" href="assets/polices/bricolage-grotesque-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/polices/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{A("polices/polices.css")}">
<link rel="stylesheet" href="{A("style.css")}">
<link rel="stylesheet" href="{A("sobre.css")}">
</head>
<body>
<a class="lien-evitement" href="#principal">Aller au contenu</a>
<header class="entete">
  <div class="contenu">
    <a class="logo" href="index.html">{LOGO}<span>MAKCISS CAPITAL</span></a>
    <button class="menu-bouton" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav class="nav" id="nav" aria-label="Navigation principale">
{liens}
      <a class="nav-connexion" href="app.html">Se connecter</a>
      <a class="nav-action" href="app.html#inscription">Créer un compte</a>
    </nav>
  </div>
</header>
<main id="principal">
{corps}
</main>
<footer class="pied">
  <div class="contenu">
    <div class="pied-grille">
      <div>
        <a class="logo" href="index.html">{LOGO}<span>MAKCISS CAPITAL</span></a>
        <p>Un prix clair. Vous achetez chez le vendeur, qui livre.</p>
      </div>
      <div>
        <h2>Acheter</h2>
        <ul>
          <li><a href="catalogue.html">Produits</a></li>
          <li><a href="je-cherche.html">Je cherche un produit</a></li>
          <li><a href="acheter.html">Trouver un fournisseur</a></li>
          <li><a href="vu-en-video.html">Vu en vidéo</a></li>
        </ul>
      </div>
      <div>
        <h2>Vendre</h2>
        <ul>
          <li><a href="vendre.html">Ouvrir une boutique</a></li>
          <li><a href="petit-commerce.html">Petit commerce</a></li>
          <li><a href="materiel.html">Trouver un acheteur</a></li>
          <li><a href="radar-vip.html">Radar des achats publics</a></li>
          <li><a href="livrer.html">Livrer</a></li>
        </ul>
      </div>
      <div>
        <h2>Services</h2>
        <ul>
          <li><a href="services.html">Vidéos, affiches et sites</a></li>
          <li><a href="metiers/">Un site pour votre métier</a></li>
          <li><a href="rendez-vous.html">Rendez-vous en ligne</a></li>
          <li><a href="outils.html">Outils gratuits</a></li>
        </ul>
      </div>
      <div>
        <h2>MAKCISS CAPITAL</h2>
        <ul>
          <li><a href="a-propos.html">À propos</a></li>
          <li><a href="contact.html">Contact</a></li>
          <li><a href="partenaires.html">Partenaires</a></li>
          <li><a href="app.html">Espace membres</a></li>
        </ul>
      </div>
    </div>
    <div class="pied-bas">
      <span>© {__import__("datetime").date.today().year} MAKCISS CAPITAL</span>
      <nav aria-label="Informations"><a href="mentions-legales.html">Mentions légales</a><a href="conditions.html">Règles</a><a href="confidentialite.html">Confidentialité</a></nav>
      <span>Ce site n’utilise aucun cookie de suivi.</span>
    </div>
  </div>
</footer>
{'<script src="' + A("config.js") + '" defer></script><script src="assets/vendor/supabase-2.120.1.js" defer></script><script src="' + A("exemples.js") + '" defer></script>' if fichier in ("catalogue.html", "index.html", "partenaires.html", "produit.html", "reservation.html", "boutique.html", "tv.html", "vendre.html", "desinscription.html", "materiel.html", "outils.html", "accord.html", "je-cherche.html", "video-pro.html", "cuisine-rentable.html", "stock-clair.html", "services.html", "radar-vip.html", "dette.html", "rendez-vous.html", "vu-en-video.html") else ""}
{'<script src="' + A("rayons.js") + '" defer></script>' if fichier in ("catalogue.html", "index.html", "vu-en-video.html") else ""}{'<script src="' + A("creations.js") + '" defer></script>' if fichier in ("services.html", "video-pro.html") else ""}
<script src="{A("apparence.js")}" defer></script>
<script src="{A("langues.js")}" defer></script>
{'<script src="' + A("une.js") + '" defer></script>' if fichier in ("catalogue.html", "index.html") else ""}{'<script src="' + A("accueil.js") + '" defer></script>' if fichier == "index.html" else ""}
<script src="{A("partage.js")}" defer></script>
{'<script src="' + A("tvfil.js") + '" defer></script>' if fichier == "tv.html" else ""}
{'<script src="' + A("outils.js") + '" defer></script>' if fichier == "outils.html" else ""}
<script src="{A("installer.js")}" defer></script>
<script src="{A("guide.js")}" defer></script>
<script src="{A("site.js")}" defer></script>
</body>
</html>
"""

def tete(titre, texte, boutons=""):
    return f"""<section class="tete-page">
  <div class="contenu">
    <h1>{titre}</h1>
    <p>{texte}</p>
    {boutons}
  </div>
</section>
<div class="motif" aria-hidden="true"></div>"""

BOUTONS_DEMANDE = f"""<div class="boutons">
      <a class="bouton bouton-plein" href="{FORM}">Créer mon compte gratuit</a>
    </div>"""

def appel(titre, texte):
    return f"""<section class="section">
  <div class="contenu">
    <div class="appel">
      <div><h2>{titre}</h2><p>{texte}</p></div>
      <div class="boutons"><a class="bouton bouton-plein" href="{FORM}">Créer mon compte gratuit</a></div>
    </div>
  </div>
</section>"""

BRANCHES = [
    ("vendeurs", "Vendeurs partenaires", "Publiez vos produits avec photos. Après vérification, ils apparaissent dans le catalogue de l’application.", "service", "Dans l’application", "app.html", "Créer un compte vendeur"),
    ("radar", "Radar des besoins", "Nos agents repèrent chaque jour, dans le monde entier, ceux qui cherchent à acheter. Un outil interne au service de nos partenaires.", "service", "En service", "vendre.html", "Devenir partenaire"),
    ("affiliation", "Sélection affiliée", "Des produits choisis chez des marchands reconnus. Les liens d’affiliation seront toujours signalés.", "construction", "En préparation", "marche.html#selection", "En savoir plus"),
    ("publicite", "Publicité des produits", "Des vidéos et des textes pour les réseaux, validés avant chaque publication.", "construction", "En préparation", "marche.html#publicite", "En savoir plus"),
    ("actualites", "Messagerie et appels", "Discutez avec le vendeur, envoyez photos, documents et messages vocaux, appelez depuis l’application.", "service", "Dans l’application", "app.html", "Ouvrir l’application"),
    ("studio", "Studio jeunesse", "Des séries animées originales pour les enfants, publiées à heure fixe chaque semaine.", "reserve", "Prochainement", "marche.html#studio", "En savoir plus"),
]

def cartes_branches():
    sortie = []
    for ic, titre, texte, etat, libelle, lien, action in BRANCHES:
        sortie.append(f"""<article class="branche">
        {icone(ic)}
        <h3>{titre}</h3>
        <p>{texte}</p>
        <span class="etat etat-{etat}">{libelle}</span>
        <a class="lien" href="{lien}">{action}</a>
      </article>""")
    return "\n      ".join(sortie)

# ---------- Pages ----------
PAGES = {}

FONCTIONS_ACCUEIL = [
    ("chariot", "Un panier, plusieurs produits", "Ajoutez plusieurs produits, de plusieurs vendeurs, et commandez en une fois."),
    ("loupe", "Dites ce que vous cherchez", "Écrivez votre besoin : MAKCISS vous présente les vendeurs qui l’ont."),
    ("ecran", "MAKCISS TV", "Les vidéos du marché : produits, conseils, nouveautés. J’aime et commentaires."),
    ("bulle", "Messages et appels", "Photos, vocaux, appels. Chaque message peut être lu à voix haute."),
    ("camion", "Livraison suivie", "Vous suivez le colis étape par étape, jusqu’à la remise."),
    ("boutique", "Boutiques notées", "Chaque vendeur a sa page, avec ses produits et les avis des clients."),
    ("billet", "Votre argent reste à vous", "MAKCISS ne garde jamais l’argent. Chaque paiement est tracé, sans retouche possible."),
    ("globe", "En trois langues", "Français, espagnol et anglais, avec les prix dans votre monnaie."),
]

def fonctions_accueil():
    return "\n      ".join(f'<li>{pro(ic, 26)}<strong>{t}</strong><span>{x}</span></li>' for ic, t, x in FONCTIONS_ACCUEIL)

ESPACES_ACCUEIL = [
    ("sac", "Acheteur", "Trouvez un produit ou dites ce que vous cherchez.", ["Acheter chez tous les vendeurs", "Un panier pour plusieurs vendeurs", "Vous payez le vendeur directement"], "client", "Créer un compte acheteur"),
    ("boutique", "Vendeur", "Vendez plus loin sans changer votre façon de travailler.", ["Votre boutique en ligne, gratuite", "Votre stock acheté aux fournisseurs et aux usines", "Commission seulement sur les ventes livrées"], "vendeur", "Créer un compte vendeur"),
    ("boite", "Fournisseur", "Grossiste : votre catalogue en gros pour les vendeurs.", ["Prix de gros et commande minimale", "Des vendeurs qui cherchent du stock", "Achat direct aux usines"], "fournisseur", "Créer un compte fournisseur"),
    ("usine", "Usine", "Vous fabriquez : vendez votre production en gros.", ["Votre production et vos prix d’usine", "Fournisseurs et vendeurs commandent chez vous", "Grands marchés publics à suivre"], "usine", "Créer un compte usine"),
    ("accord", "Collaborateur", "Plateforme, transporteur, marque : travaillons ensemble.", ["Mises en relation proposées par MAKCISS", "Discussion directe avec les membres", "Entreprise vérifiée"], "partenaire", "Créer un compte collaborateur"),
    ("camion", "Livreur", "Recevez des livraisons près de chez vous.", ["Courses près de vous", "Preuve de livraison par photo", "Vous êtes payé directement"], "livreur", "Créer un compte livreur"),
]

# Ce que l'application demande vraiment à chaque compte (voir choixMetier et vueVerification dans app.js)
BESOIN_COMPTE = {"client": "18 ans ou plus. Pas de pièce d’identité.", "vendeur": "Votre pièce d’identité.", "livreur": "Votre pièce d’identité. Avec une moto ou une voiture : le permis et l’assurance."}
BESOIN_COMPTE.update(dict.fromkeys(("fournisseur", "usine", "partenaire"), "Votre pièce d’identité et la preuve de votre entreprise."))

def espaces_accueil(roles):
    def carte(ic, nom, phrase, points, role, bouton):
        li = "".join(f"<li>{pro('ok', 16)}<span>{x}</span></li>" for x in points)
        return f"""<article class="espace-carte">
        <span class="espace-ico">{pro(ic, 28)}</span>
        <h3>{nom}</h3>
        <p>{phrase}</p>
        <ul>{li}</ul>
        <p class="espace-besoin"><strong>Pour ouvrir ce compte</strong> <span>{BESOIN_COMPTE[role]}</span></p>
        <a class="bouton bouton-contour-fonce" href="app.html#inscription-{role}">{bouton}</a>
      </article>"""
    return "\n      ".join(carte(*e) for e in ESPACES_ACCUEIL if e[4] in roles)

def etapes_achat():
    """Comment acheter : le vrai chemin du moment. Chez un partenaire par défaut ; la réservation apparaît quand un vendeur MAKCISS a un produit en vente."""
    return f"""    <ol class="etapes-pro" data-parcours-achat="partenaire">
      <li><span class="etape-num">1</span>{pro("loupe", 30)}<strong>Choisissez</strong><span>Regardez les produits et leur prix.</span></li>
      <li><span class="etape-num">2</span>{pro("boutique", 30)}<strong>Ouvrez la boutique</strong><span>Le bouton vous mène chez le vendeur.</span></li>
      <li><span class="etape-num">3</span>{pro("camion", 30)}<strong>Payez et recevez</strong><span>Vous payez sur le site du vendeur. Il livre le colis et répond pour les retours.</span></li>
    </ol>
    <div data-parcours-achat="reserver" hidden>
    <ol class="etapes-pro">
      <li><span class="etape-num">1</span>{pro("chariot", 30)}<strong>Réservez</strong><span>Choisissez un produit et donnez votre adresse.</span></li>
      <li><span class="etape-num">2</span>{pro("bouclier", 30)}<strong>Nous confirmons</strong><span>Nous vérifions le stock, puis nous vous disons comment payer.</span></li>
      <li><span class="etape-num">3</span>{pro("camion", 30)}<strong>Vous recevez</strong><span>Après votre paiement, le colis part. Vous avez 14 jours après réception pour changer d’avis.</span></li>
    </ol>
    </div>"""

def quelques_partenaires(titre="Chez nos partenaires"):
    return f"""<section class="section" id="chez-partenaires" data-max="4" hidden>
  <div class="contenu">
    <p class="meta"><strong>Publicité</strong> · liens d’affilié</p>
    <h2>{titre}</h2>
    <p class="meta">Ces produits sont vendus par le partenaire, sur son site. MAKCISS CAPITAL peut recevoir une commission.</p><p class="meta">Le prix final est celui affiché chez le vendeur.</p>
    <div class="grille-publique" aria-live="polite"></div>
    <p class="boutons boutons-centre"><a class="bouton bouton-plein" href="catalogue.html">Voir tous les produits</a></p>
  </div>
</section>"""

PAGES["index.html"] = ("MAKCISS CAPITAL — un vrai site pour votre commerce, et de vrais produits",
"Un site avec vos prix et vos réservations, que vous changez depuis votre téléphone. Essai gratuit de 7 jours, sans carte bancaire.",
f"""<section class="ac-site" id="site-commerce">
  <div class="contenu">
    <div class="ac-mots">
      <h1>Un vrai site pour votre commerce.</h1>
      <p>Vos clients voient vos prix et réservent, même quand vous êtes fermé. Vous changez tout depuis votre téléphone.</p>
      <p class="ac-choix" id="ac-choix">Quel est votre métier ?</p>
      <div class="ac-puces" role="group" aria-labelledby="ac-choix"><button type="button" data-m="barbier" aria-pressed="true">Coiffeur</button><button type="button" data-m="restaurant" aria-pressed="false">Restaurant</button><button type="button" data-m="beaute" aria-pressed="false">Beauté</button><button type="button" data-m="boulangerie" aria-pressed="false">Boulangerie</button><button type="button" data-m="garage" aria-pressed="false">Garage</button><button type="button" data-m="fleurs" aria-pressed="false">Fleuriste</button></div>
    </div>
    <a class="ac-tel" id="ac-voir" href="modele-site.html?i=barbier-01&amp;n=pro"><img id="ac-photo" src="assets/accueil/barbier-fr.webp" width="624" height="1264" alt="Exemple de site" fetchpriority="high"></a>
    <div class="ac-suite">
      <div class="boutons">
        <a class="bouton bouton-plein" id="ac-essai" href="mon-site.html?idee=barbier-01&amp;n=pro">Essayer 7 jours, gratuit</a>
        <a class="bouton bouton-ligne-sombre" id="ac-ouvrir" href="modele-site.html?i=barbier-01&amp;n=pro">{pro("oeil", 20)} Visiter cet exemple</a>
      </div>
      <p class="ac-prix" id="ac-prix" hidden><span>À partir de</span> <strong></strong><span>, une seule fois, avec 12 mois en ligne.</span></p>
      <p class="ac-note">Sans carte bancaire. Les commerces montrés sont des exemples.</p>
      <p class="ac-aussi"><a href="services.html?g=affiche">Des affiches</a> <a href="services.html?g=video">Des vidéos</a></p>
    </div>
  </div>
</section>

<section id="alaune"></section>
<section class="section" id="comptes">
  <div class="contenu">
    <h2 class="titre-centre">Choisissez votre compte</h2>
    <p class="sous-centre">C’est gratuit. Chaque compte a son espace et ses droits.</p>
    <div class="espaces-grille">
      {espaces_accueil(("client", "vendeur", "livreur"))}
    </div>
    <details class="autres-metiers">
      <summary>Comptes pour les entreprises</summary>
      <div class="espaces-grille">
      {espaces_accueil(("fournisseur", "usine", "partenaire"))}
      </div>
    </details>
  </div>
</section>

{appel("Prêt à commencer ?", "Créez votre compte en une minute. C’est gratuit pour tout le monde.")}""")

def puces_categories():
    tout = f'<button class="cat-puce" type="button" data-cat="" aria-pressed="true"><span class="cat-puce-icone" aria-hidden="true">{pro_grille(22)}</span><span>Tout</span></button>'
    return tout + "".join(
        f'<button class="cat-puce" type="button" data-cat="{nom}" aria-pressed="false"><span class="cat-puce-icone" aria-hidden="true">{pro(ICO_CATEGORIE.get(court, "boite"), 22)}</span><span>{court}</span></button>'
        for nom, court, svg in CATEGORIES_PICTOS)

def pro_grille(taille=22):
    return (f'<svg class="ico-pro" viewBox="0 0 24 24" width="{taille}" height="{taille}" fill="none" stroke="currentColor" stroke-width="1.7" '
            'stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/>'
            '<rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>')


PAGES["catalogue.html"] = ("Catalogue — MAKCISS CAPITAL",
"Les produits de nos partenaires : maison, sport, outils, vêtements. Vous achetez chez le vendeur, qui livre.",
f"""<h1 class="alaune-h1">Les produits de nos partenaires.</h1>
<section id="alaune"></section>
<section class="section" id="rayons-publics" hidden><div class="contenu"><nav class="rayons-barre" aria-label="Catégories"></nav></div></section>
<section class="section"><div class="contenu"><div id="vrais-produits" class="grille-publique" aria-live="polite"></div></div></section>
<section class="section" id="chez-partenaires" hidden><div class="contenu"><p class="meta"><strong>Publicité</strong> · liens d’affilié</p><h2>Chez nos partenaires</h2><p class="meta">Ces produits sont vendus par le partenaire, sur son site. MAKCISS CAPITAL peut recevoir une commission.</p><p class="meta">Le prix final est celui affiché chez le vendeur.</p><div class="boutiques-publiques"></div><label class="cherche-partenaires" hidden>Livré dans quel pays ?<select><option value="">Le monde entier</option><option value="Espagne">Espagne</option><option value="France">France</option><option value="Allemagne">Allemagne</option><option value="Italie">Italie</option><option value="Portugal">Portugal</option><option value="Belgique">Belgique</option><option value="Pays-Bas">Pays-Bas</option><option value="Autriche">Autriche</option><option value="Suisse">Suisse</option><option value="Royaume-Uni">Royaume-Uni</option><option value="Irlande">Irlande</option><option value="Pologne">Pologne</option><option value="Suède">Suède</option><option value="Danemark">Danemark</option><option value="Norvège">Norvège</option><option value="Finlande">Finlande</option><option value="États-Unis">États-Unis</option><option value="Canada">Canada</option><option value="Brésil">Brésil</option><option value="Mexique">Mexique</option><option value="Australie">Australie</option></select></label><label class="cherche-partenaires" hidden>Chercher chez nos partenaires<input type="search" maxlength="60" placeholder="Chaise, lampe, cuisine…"></label><div class="grille-publique" aria-live="polite"></div><p class="titre-centre"><button class="bouton" type="button" hidden>Voir plus</button></p></div></section>
<section class="section section-claire">
  <div class="contenu">
    <h2 class="titre-centre">Comment acheter</h2>
{etapes_achat()}
  </div>
</section>
<section class="section section-claire">
  <div class="contenu">
    <div class="carte-membres">
      <div>
        <h2>Tout le marché vous attend</h2>
        <ul>
          <li>{pro("loupe", 20)} Chercher parmi tous les produits, par catégorie et par pays</li>
          <li>{pro("bouclier", 20)} Acheter à des vendeurs dont l’identité est vérifiée</li>
          <li>{pro("bulle", 20)} Discuter, commander et payer le vendeur directement</li>
          <li>{pro("camion", 20)} Suivre la livraison jusqu’à la photo de remise</li>
        </ul>
      </div>
      <div class="boutons"><a class="bouton bouton-plein" href="app.html#inscription">Créer mon compte gratuit</a><a class="lien-fort" href="app.html">J’ai déjà un compte</a></div>
    </div>
  </div>
</section>""")

PAGES["desinscription.html"] = ("Désinscription — MAKCISS CAPITAL",
"Ne plus recevoir de messages de MAKCISS CAPITAL.",
"""<section class="section section-claire">
  <div class="contenu etroit">
    <h1>Ne plus recevoir de messages</h1>
    <div id="desinscription" class="carte"><p>Un instant…</p></div>
  </div>
</section>""")

PAGES["accord.html"] = ("Accord de commission — MAKCISS CAPITAL",
"Lire et signer un accord de commission avec MAKCISS CAPITAL.",
"""<section class="section section-claire">
  <div class="contenu etroit"><div id="accord" class="carte accord-page" aria-live="polite"><p>Un instant…</p></div></div>
</section>""")

PAGES["tv.html"] = ("MAKCISS TV — les vidéos du marché MAKCISS CAPITAL",
"MAKCISS TV : les vidéos des vendeurs vérifiés de MAKCISS CAPITAL. Regardez, partagez, achetez.",
"""<section class="section section-tv">
  <div class="contenu">
    <div class="tv-tete"><h1>MAKCISS TV</h1><a class="bouton bouton-plein" href="app.html#tv">Publier ma vidéo</a></div>
    <div id="tv-public" class="tv-flux-public" aria-live="polite"><p class="radar-etat">Chargement des vidéos…</p></div>
  </div>
</section>""")

PAGES["produit.html"] = ("Produit — MAKCISS CAPITAL",
"Un produit d’un vendeur vérifié sur MAKCISS CAPITAL : photos, prix, livraison, paiement direct au vendeur.",
"""<section class="section section-fiche">
  <div class="contenu">
    <p><a class="lien-fort" href="catalogue.html">‹ Retour au marché</a></p>
    <div id="fiche-produit" class="fiche-publique" aria-live="polite"><p class="radar-etat">Chargement du produit…</p></div>
  </div>
</section>""")

PAGES["reservation.html"] = ("Ma réservation — MAKCISS CAPITAL",
"Suivez votre réservation, payez le vendeur et suivez votre colis.",
"""<section class="section section-fiche">
  <div class="contenu etroit"><div id="reservation" class="outil" aria-live="polite"><p>Chargement…</p></div></div>
</section>""")

PAGES["boutique.html"] = ("Boutique — MAKCISS CAPITAL",
"La boutique d’un vendeur vérifié sur MAKCISS CAPITAL : tous ses produits, ses avis et la livraison.",
"""<section class="section section-fiche">
  <div class="contenu">
    <div id="boutique" aria-live="polite"><p class="radar-etat">Chargement de la boutique…</p></div>
    <div class="grille-publique" id="boutique-grille"></div>
  </div>
</section>""")

PAGES["404.html"] = ("Page introuvable — MAKCISS CAPITAL",
"Cette page n’existe pas ou a été déplacée.",
f"""{tete("Page introuvable", "Cette page n’existe pas ou a été déplacée.", '<div class="boutons"><a class="bouton bouton-plein" href="/">Retour à l’accueil</a></div>')}
<section class="section section-claire"><div class="contenu etroit">
  <div data-perdue="marches" hidden><h2>Ce marché a peut-être changé</h2><p>Une page de marché s’affiche quand au moins 5 achats publics sont ouverts.</p><p><a class="lien-fort" href="marches/">Voir tous les marchés</a></p></div>
  <div data-perdue="p" hidden><h2>Ce produit n’est plus en vente</h2><p><a class="lien-fort" href="catalogue.html">Voir les produits en vente</a></p></div>
  <div data-perdue="metiers" hidden><h2>Un site pour votre commerce</h2><p><a class="lien-fort" href="services.html?g=site">Voir les modèles de sites</a></p></div>
</div></section>""")

PAGES["acheter.html"] = ("Acheter — MAKCISS CAPITAL",
"Trouvez le fournisseur qu’il vous faut, partout dans le monde. Déposez votre besoin, nous cherchons et vérifions pour vous.",
f"""{tete("Dites-nous ce que vous cherchez", "Un produit, une quantité, un budget, un pays de livraison. Nous cherchons le fournisseur, nous le vérifions, puis nous vous mettons en relation.", BOUTONS_DEMANDE)}
<section class="section section-claire">
  <div class="contenu">
    <div class="tete-section"><h2>Ce qui se passe après votre demande</h2></div>
    <ol class="etapes">
      <li><h3>Relecture</h3><p>Une personne relit votre demande et vous contacte si une précision manque.</p></li>
      <li><h3>Recherche</h3><p>Nous comparons votre besoin aux vendeurs partenaires et cherchons de nouveaux fournisseurs si besoin.</p></li>
      <li><h3>Mise en relation</h3><p>Nous vous présentons le fournisseur retenu. Vous traitez directement avec lui, prix et livraison compris.</p></li>
    </ol>
  </div>
</section>
<section class="section">
  <div class="contenu duo">
    <div class="prose">
      <h2>Ce que vous pouvez demander</h2>
      <ul>
        <li>Agroalimentaire, agriculture et matières premières</li>
        <li>Textile, mode et accessoires</li>
        <li>Électronique, machines et équipements</li>
        <li>Matériaux de construction, maison et mobilier</li>
        <li>Cosmétiques et beauté, automobile et pièces</li>
      </ul>
      <div class="encadre">Pour chaque achat entre deux pays, la douane, les taxes et l’autorisation du produit sont vérifiées avant la mise en relation.</div>
    </div>
    <div class="questions">
      <h2 style="margin-bottom:1rem">Questions fréquentes</h2>
      <details><summary>Est-ce payant pour l’acheteur ?</summary><p>L’inscription et la commande sont gratuites pour l’acheteur. Notre commission est payée par le vendeur, selon un accord signé avec lui.</p></details>
      <details><summary>À qui est-ce que je paie ?</summary><p>Directement au vendeur, ou par un prestataire de paiement réglementé. MAKCISS CAPITAL ne détient jamais votre argent.</p></details>
      <details><summary>Combien de temps faut-il ?</summary><p>Cela dépend du produit et du pays. Nous vous informons après la relecture de votre demande.</p></details>
      <details><summary>Mes coordonnées sont-elles transmises ?</summary><p>Seulement au vendeur retenu, et seulement avec votre accord, au moment de la mise en relation.</p></details>
    </div>
  </div>
</section>
{appel("Trouvez votre fournisseur", "Créez votre compte client en deux minutes, puis parcourez le catalogue ou écrivez aux vendeurs.")}""")

PAGES["vendre.html"] = ("Vendre — MAKCISS CAPITAL",
"Devenez vendeur partenaire : vous gardez votre stock, nous vous amenons des acheteurs du monde entier, contre une commission sur les ventes réelles.",
f"""{tete("Vos produits, nos clients", "Vous gardez vos produits, vos prix et votre livraison. Nos agents font la publicité et prennent les commandes. Vous payez une commission seulement quand le client est livré.", '<div class="boutons"><a class="bouton bouton-plein" href="app.html#inscription-vendeur">Ouvrir ma boutique gratuite</a></div>')}
<section class="section section-claire">
  <div class="contenu">
    <h2 class="titre-centre">Comment ça se passe</h2>
    <ol class="etapes-pro">
      <li><span class="etape-num">1</span>{pro("photo", 30)}<strong>Vous publiez</strong><span>Une photo, un prix avec livraison, une quantité. Nous vérifions votre identité.</span></li>
      <li><span class="etape-num">2</span>{pro("porte-voix", 30)}<strong>Vous nous autorisez</strong><span>Une case à cocher. Nos agents font alors des vidéos et des publications, sans rien vous demander à payer.</span></li>
      <li><span class="etape-num">3</span>{pro("camion", 30)}<strong>Vous confirmez et livrez</strong><span>Vous recevez la commande sur votre téléphone. Le client vous paie, vous envoyez.</span></li>
    </ol>
  </div>
</section>
<section class="section">
  <div class="contenu">
    <div class="ligne-titre"><h2>Vos outils de vendeur</h2><a class="lien-fort" href="app.html#inscription-vendeur">Créer ma boutique</a></div>
    <ul class="fonctions-accueil">
      {"".join(f'<li>{pro(ic, 26)}<strong>{t}</strong><span>{x}</span></li>' for ic, t, x in [
        ("boutique", "Votre page boutique", "Vos produits, votre note et les avis de vos clients, sur une page à vous."),
        ("photo", "Produit publié en quelques gestes", "Photos, prix, quantités et pays de livraison. Vérifié avant d’être visible."),
        ("loupe", "Les demandes des acheteurs", "Quand un acheteur écrit ce qu’il cherche et que vous l’avez, MAKCISS vous le présente."),
        ("batiment", "Les achats publics de votre secteur", "Nos agents repèrent chaque jour des administrations qui achètent ce que vous vendez."),
        ("ecran", "Vos vidéos sur MAKCISS TV", "Publiez des vidéos de vos produits, liées à votre fiche produit."),
        ("bulle", "Messages, vocaux et appels", "Discutez directement avec vos clients, dans l’application."),
        ("chariot", "Commandes groupées", "Un client peut commander plusieurs de vos produits en une fois."),
        ("billet", "Vous encaissez directement", "MAKCISS ne garde jamais l’argent ; la commission ne porte que sur les ventes réelles."),
      ])}
    </ul>
    <div class="cherche-accueil" style="margin-top:1rem">
      <div class="cherche-ico">{pro("loupe", 34)}</div>
      <div><h2>Vous avez du matériel à vendre ?</h2><p>Sans compte : écrivez votre produit et voyez combien d’acheteurs le cherchent.</p></div>
      <a class="bouton bouton-plein" href="materiel.html">{pro("loupe", 20)} Trouver un acheteur</a>
    </div>
    <div class="cherche-accueil" style="margin-top:1rem">
      <div class="cherche-ico">{pro("usine", 34)}</div>
      <div><h2>Usine, grossiste, fabricant ?</h2><p>Ouvrez un compte fournisseur : vous vendez en gros, et votre entreprise est vérifiée par MAKCISS.</p></div>
      <a class="bouton bouton-plein" href="app.html#inscription-fournisseur">{pro("usine", 20)} Compte fournisseur</a>
    </div>
  </div>
</section>
<section class="section section-direct" id="marche-direct" aria-busy="true">
  <div class="contenu">
    <p class="direct-pastille"><span class="point-direct"></span> En direct</p>
    <h2 class="direct-titre"><span class="ligne-squelette"></span></h2>
    <p class="direct-sous">Des administrations et des projets achètent ces marchandises en ce moment. Vous les vendez ? Inscrivez-vous : MAKCISS vous présente aux acheteurs.</p>
    <div class="direct-grille"><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div><div class="direct-carte direct-squelette" aria-hidden="true"><span></span><span></span><span></span></div></div>
    <a class="bouton bouton-plein" href="app.html#inscription-vendeur">Devenir vendeur</a>
  </div>
</section>
<section class="section section-claire">
  <div class="contenu pour-qui">
    <div>
      <h2>Pour qui ?</h2>
      <p>Pour ceux qui ont des produits physiques, légaux, disponibles, et qui peuvent livrer.</p>
      <p>Vous choisissez vous-même les pays où vous livrez. Nous ne vous proposons que des acheteurs dans ces pays.</p>
    </div>
    <ul>
      <li>{pro("usine", 26)} Fabricants et usines</li>
      <li>{pro("colis", 26)} Grossistes</li>
      <li>{pro("boutique", 26)} Commerçants</li>
      <li>{pro("accord", 26)} Artisans et coopératives</li>
    </ul>
  </div>
</section>
<section class="section">
  <div class="contenu">
    <div class="tete-section"><h2>Devenir partenaire</h2></div>
    <ol class="etapes">
      <li><h3>Présentez vos produits</h3><p>Déposez une demande en tant que vendeur : produit, quantité, prix, pays de livraison.</p></li>
      <li><h3>Vérification et accord</h3><p>Nous vérifions votre activité, puis nous signons un accord de commission avant toute mise en relation.</p></li>
      <li><h3>Acheteurs présentés</h3><p>Nous vous présentons des acheteurs. Vous vendez, livrez et encaissez directement.</p></li>
    </ol>
  </div>
</section>
<section class="section section-claire">
  <div class="contenu duo">
    <div class="prose">
      <h2>Notre commission</h2>
      <p>1 % du prix d’une vente livrée. Rien à payer si vous ne vendez pas.</p>
      <p>Inscription gratuite. L’abonnement Pro est facultatif.</p>
    </div>
    <div class="questions">
      <h2 style="margin-bottom:1rem">Questions fréquentes</h2>
      <details><summary>Dois-je changer mes prix ?</summary><p>Non. Vous fixez vos prix. Nous vous signalons seulement s’ils sont éloignés de ce que les acheteurs proposent.</p></details>
      <details><summary>Qui livre ?</summary><p>Vous, ou votre transporteur habituel. Vous indiquez vos délais et vos coûts de livraison.</p></details>
      <details><summary>Quels produits sont refusés ?</summary><p>Les produits illégaux, contrefaits, dangereux ou dont l’origine ne peut pas être prouvée.</p></details>
      <details><summary>Mes produits seront-ils publiés sur les réseaux ?</summary><p>Seulement si vous l’acceptez, en cochant la case dans votre espace. Vous pouvez arrêter quand vous voulez.</p></details>
    </div>
  </div>
</section>
{appel("Présentez vos produits", "Créez un compte « Vendeur ». Après vérification, vous publiez vos produits avec photos.")}""")

PAGES["materiel.html"] = ("Vendre du matériel : trouver un acheteur — MAKCISS CAPITAL",
"Écrivez ce que vous vendez et voyez combien d’achats ouverts le cherchent. Machines, véhicules, mobilier, matériaux : MAKCISS cherche l’acheteur pour vous.",
f"""{tete("Vous vendez, nous cherchons l’acheteur", "Machines, véhicules, mobilier, matériaux, équipements. Gratuit : une commission seulement si vous vendez grâce à nous.")}
<section class="section"><div class="contenu etroit">
  <div id="materiel-suivi" class="outil" hidden></div>
  <div id="materiel-depot">
    <form class="outil" id="materiel-recherche">
      <label>{pro("loupe", 22)} Que vendez-vous ?<input id="mat-mot" type="search" maxlength="80" autocomplete="off" placeholder="tracteur, pneus, mobilier de bureau…"></label>
      <div class="boutons" style="margin-top:.9rem"><button class="bouton bouton-plein" type="submit">{pro("loupe", 20)} Voir les acheteurs</button></div>
      <p class="resultat" id="mat-nb" aria-live="polite"></p>
      <p class="source" id="mat-pays"></p>
    </form>
    <form class="outil materiel-form" id="materiel-form" hidden>
      <h2>Confier mon matériel</h2>
      <label>Produit (2 ou 3 mots)<input name="produit" required minlength="3" maxlength="80" placeholder="Tracteur agricole"></label>
      <label>Marque, année, état<textarea name="details" rows="3" maxlength="1500"></textarea></label>
      <div class="materiel-deux">
        <label>État<select name="etat"><option value="neuf">Neuf</option><option value="occasion">Occasion</option></select></label>
        <label>Quantité<input name="quantite" maxlength="60"></label>
        <label>Prix<input name="prix" type="number" min="1" step="0.01" inputmode="decimal"></label>
        <label>Monnaie<select name="devise"><option>EUR</option><option>XOF</option><option>USD</option><option>GBP</option><option>MAD</option></select></label>
      </div>
      <label>Pays où se trouve le matériel<input name="pays" required maxlength="60"></label>
      <label>Votre nom ou entreprise<input name="nom" required maxlength="100" autocomplete="name"></label>
      <label>Email<input name="email" type="email" required maxlength="150" autocomplete="email"></label>
      <label>Téléphone avec l’indicatif<input name="telephone" type="tel" required maxlength="30" autocomplete="tel" placeholder="+34 600 000 000"></label>
      <label>Commission proposée à MAKCISS (%)<input name="commission" type="number" min="1" max="40" step="0.5" value="7" required></label>
      <label class="materiel-case"><input name="envoi_direct" type="checkbox"><span>Je peux envoyer directement au client</span></label>
      <label class="materiel-case"><input name="accord" type="checkbox" required><span>Le matériel est à moi ou j’ai le droit de le vendre. J’accepte le principe de cette commission si la vente vient de MAKCISS ; un accord écrit sera signé avant toute mise en relation.</span></label>
      <label class="materiel-piege" aria-hidden="true">Site<input name="site_web" tabindex="-1" autocomplete="off"></label>
      <button class="bouton bouton-plein" type="submit">{pro("ok", 20)} Confier mon matériel</button>
      <p id="mat-message" role="alert"></p>
      <p class="source">Vos coordonnées sont vues seulement par MAKCISS. Vous pouvez tout retirer quand vous voulez. <a href="confidentialite.html">Confidentialité</a></p>
    </form>
  </div>
</div></section>
<section class="section section-claire"><div class="contenu">
  <ul class="fonctions-accueil">
    <li>{pro("colis", 26)}<strong>1. Vous déposez</strong><span>Votre matériel, sans créer de compte.</span></li>
    <li>{pro("loupe", 26)}<strong>2. L’agent cherche</strong><span>Jour et nuit, il compare votre matériel aux nouveaux achats ouverts.</span></li>
    <li>{pro("accord", 26)}<strong>3. Accord écrit</strong><span>Vous signez la commission avant de recevoir le nom de l’acheteur.</span></li>
    <li>{pro("billet", 26)}<strong>4. Vous vendez</strong><span>L’acheteur vous paie directement.</span></li>
  </ul>
  <p class="source" style="margin-top:1rem">Ces acheteurs sont surtout des administrations et des projets publics. Ils demandent souvent un dossier et des conditions précises, et choisissent librement : la vente n’est pas garantie. Si l’acheteur le demande, vous devez déclarer notre commission.</p>
</div></section>""")

PAGES["je-cherche.html"] = ("Je cherche un produit — MAKCISS CAPITAL",
"Dites ce que vous cherchez : nos agents cherchent un vendeur ou un fournisseur et nous vous répondons. Gratuit, sans compte.",
f"""{tete("Dites ce que vous cherchez", "Nos agents cherchent pour vous. Gratuit, sans compte.")}
<section class="section"><div class="contenu avec-suite">
  <form class="outil materiel-form" id="besoin-form">
    <label>{pro("loupe", 22)} Que cherchez-vous ?<input name="mot" required minlength="3" maxlength="80" placeholder="Une armoire, 10 chaises, un sac…"></label>
    <label>Détails (taille, couleur, quantité)<textarea name="details" rows="3" maxlength="300"></textarea></label>
    <div class="materiel-deux">
      <label>Votre budget<input name="budget" maxlength="40" placeholder="50 €"></label>
      <label>Livré dans quel pays ?<input name="pays" required maxlength="60" autocomplete="country-name"></label>
    </div>
    <label>Votre nom<input name="nom" required maxlength="80" autocomplete="name"></label>
    <label>Téléphone avec l’indicatif (WhatsApp)<input name="telephone" type="tel" maxlength="30" autocomplete="tel" placeholder="+34 600 000 000"></label>
    <label>Ou email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>MAKCISS peut me répondre au sujet de cette demande.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">{pro("partage", 20)} Envoyer ma demande</button>
    <p id="besoin-message" role="alert"></p>
    <p class="source">Votre demande est vue seulement par MAKCISS et effacée après 180 jours. Nous ne pouvons pas promettre de trouver. <a href="confidentialite.html">Confidentialité</a></p>
  </form>
  <aside class="suite"><h2>Ce qui se passe après votre demande</h2>
    <ol><li><strong>Relecture</strong><span>Une personne relit votre demande et vous contacte si une précision manque.</span></li>
    <li><strong>Recherche</strong><span>Nous comparons votre besoin aux vendeurs partenaires et cherchons de nouveaux fournisseurs si besoin.</span></li>
    <li><strong>Mise en relation</strong><span>Nous vous présentons le fournisseur retenu. Vous traitez directement avec lui, prix et livraison compris.</span></li></ol></aside>
</div></section>""")

# ---------- Vu en vidéo : le visiteur tape le numéro vu dans la vidéo ----------
def form_numero(ident):
    return f"""<form class="vt-numero" action="vu-en-video.html" method="get">
      <label for="{ident}">Numéro vu dans la vidéo</label>
      <div><input id="{ident}" name="n" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" required placeholder="02"><button class="bouton bouton-plein" type="submit">Ouvrir</button></div>
      <p role="status">Le numéro est à la fin de la vidéo.</p>
    </form>"""


PAGES["vu-en-video.html"] = ("Vu en vidéo — MAKCISS CAPITAL",
"Un produit vous a plu dans une vidéo ? Tapez son numéro : il s’ouvre ici.",
f"""<section class="vt-tete"><div class="contenu">
  <div><h1>Vu en vidéo</h1><p>Un produit vous a plu dans une vidéo ? Tapez son numéro. Il s’ouvre ici.</p></div>
  {form_numero("vt-n")}
</div></section>
<section class="section"><div class="contenu">
  <h2>Choisir un produit</h2>
  <p class="meta">Publicité : MAKCISS peut recevoir une commission.</p>
  <div id="vu-tiktok" class="grille-publique" aria-live="polite"><p class="meta">Chargement…</p></div>
  <noscript><p>Activez JavaScript pour voir les produits.</p></noscript>
  <div class="vt-vendre"><div><h2>Vous vendez ?</h2><p>Ajoutez votre produit sur MAKCISS.</p></div><a class="bouton bouton-plein" href="vendre.html">Ajouter mon produit</a></div>
</div></section>""")


# ---------- Nos services : tout ce que l'atelier crée pour un commerce, au même endroit ----------
PAGES["services.html"] = ("Vidéos, affiches et sites pour votre commerce — MAKCISS CAPITAL",
"Des vidéos, des affiches et des sites, avec un prix clair avant de commander. Vous envoyez vos photos, nous créons. En français, espagnol et anglais.",
"""<section class="tete-page"><div class="contenu"><h1>Nous créons, vous vendez</h1><p>Envoyez vos photos. Vous recevez une vidéo, une affiche ou un site prêt à servir.</p></div></section>
<section class="section" id="creations"><div class="contenu"><h2>Le marché des créations</h2><div id="creations-zone"></div></div></section>
<section class="section"><div class="contenu sv-liste">
  <article class="sv"><img src="assets/services/video.jpg" alt="Une vidéo de restaurant dans un téléphone" width="900" height="900"><div><h2>Vidéo publicitaire</h2><p class="vp-prix" data-prix="video">14 €</p><p>Verticale, 15 à 20 secondes, avec voix et musique. Pour TikTok, Instagram et Facebook.</p><ul class="vp-inclus"><li>En français, espagnol ou anglais.</li><li>Il faut 3 à 6 photos.</li><li>Une correction comprise.</li></ul><a class="bouton bouton-plein" href="video-pro.html?offre=une#express">Commander ma vidéo</a></div></article>
  <article class="sv"><img src="assets/services/affiche.jpg" alt="Une affiche de restaurant avec le plat et le prix" width="900" height="900" loading="lazy"><div><h2>Affiche A4</h2><p class="vp-prix" data-prix="affiche">14 €</p><p>Prête à imprimer pour votre vitrine, et à publier sur vos réseaux.</p><ul class="vp-inclus"><li>Une seule photo suffit.</li><li>Votre prix et votre adresse bien lisibles.</li><li>Une correction comprise.</li></ul><a class="bouton bouton-plein" href="video-pro.html?offre=affiche#express">Commander mon affiche</a></div></article>
  <article class="sv"><img src="assets/services/site.jpg" alt="Deux exemples de sites, sur ordinateur et sur téléphone" width="900" height="900" loading="lazy"><div><h2>Site complet</h2><p class="vp-prix"><span>À partir de</span> <span data-prix="site">114 €</span></p><p>Vos services, vos prix, vos horaires et un bouton pour vous écrire. Sur téléphone et sur ordinateur.</p><ul class="vp-inclus"><li>Pour restaurants, artisans, salons, services et boutiques.</li><li>En une ou plusieurs langues.</li><li>Vous l’essayez 7 jours, sans carte bancaire.</li></ul><a class="bouton bouton-plein" href="services.html?g=site#creations">Essayer 7 jours, gratuit</a> <a class="lien-fort" href="#projet" data-projet="site">Demander un devis</a></div></article>
  <article class="sv"><img src="assets/services/rendez-vous.jpg" alt="Une page de rendez-vous sur un téléphone" width="900" height="900" loading="lazy"><div><h2>Automatisation</h2><p class="vp-prix">Sur devis</p><p>Un travail que vous refaites chaque jour peut se faire tout seul. Dites-nous lequel.</p><ul class="vp-inclus"><li>Rendez-vous en ligne : prêt tout de suite, 9 € par mois. <a href="rendez-vous.html">Voir</a></li><li>Messages, rappels, factures : nous étudions votre demande.</li><li>Vous gardez vos comptes et vos mots de passe.</li></ul><a class="bouton bouton-plein" href="#projet" data-projet="automatisation">Expliquer mon besoin</a></div></article>
  <article class="sv" data-numerique="cuisine" hidden><img data-capture="tableau" src="assets/numerique/tableau-fr.webp" alt="Le tableau de bord du classeur" width="1500" height="1062" loading="lazy"><div><h2>Cuisine rentable</h2><p class="vp-prix" data-nu-prix></p><p>Sachez ce que chaque plat vous rapporte vraiment, et quoi changer demain.</p><ul class="vp-inclus"><li>Un classeur Excel vide, à remplir avec vos plats.</li><li>Un exemple déjà rempli, pour comprendre vite.</li><li>Un seul paiement, sans abonnement.</li></ul><a class="bouton bouton-plein" href="cuisine-rentable.html">Voir le classeur</a></div></article>
  <article class="sv" data-numerique="stock" hidden><img data-capture="stock-tableau" src="assets/numerique/stock-tableau-fr.webp" alt="Le tableau de bord du classeur" width="1500" height="1483" loading="lazy"><div><h2>Stock clair</h2><p class="vp-prix" data-nu-prix></p><p>Sachez ce qu’il reste, quoi racheter, et où votre argent dort.</p><ul class="vp-inclus"><li>Un classeur Excel vide, à remplir avec vos produits.</li><li>Un exemple déjà rempli, pour comprendre vite.</li><li>Un seul paiement, sans abonnement.</li></ul><a class="bouton bouton-plein" href="stock-clair.html">Voir le classeur</a></div></article>
</div></section>
<section class="section" id="projet"><div class="contenu etroit"><h2>Votre projet</h2><p>Répondez à ces questions. Vous recevez un prix et un délai avant de décider.</p>
  <form class="outil materiel-form" id="projet-form">
    <label>Que voulez-vous ?<select name="offre"><option value="site">Un site complet</option><option value="automatisation">Une automatisation</option></select></label>
    <div class="sv-pour" data-pour="site"><label>Votre métier<input data-q="Métier" required maxlength="80"></label><label>Que doit pouvoir faire le visiteur ?<select data-q="But du site"><option value="Écrire ou appeler">M’écrire ou m’appeler</option><option value="Réserver">Réserver</option><option value="Voir la carte ou les prix">Voir ma carte ou mes prix</option><option value="Acheter">Acheter</option></select></label><label>Langues du site<input data-q="Langues" maxlength="80" placeholder="Français, espagnol"></label><label>Vos services et vos prix<textarea data-q="Services et prix" rows="4" required maxlength="700"></textarea></label></div>
    <div class="sv-pour" data-pour="automatisation"><label>Quel travail voulez-vous automatiser ?<select data-q="Travail"><option value="Répondre aux messages">Répondre aux messages</option><option value="Prendre des rendez-vous">Prendre des rendez-vous</option><option value="Envoyer des rappels">Envoyer des rappels</option><option value="Devis et factures">Faire des devis et des factures</option><option value="Publier sur les réseaux">Publier sur mes réseaux</option><option value="Autre">Autre</option></select></label><label>Comment le faites-vous aujourd’hui ?<textarea data-q="Aujourd'hui" rows="4" required maxlength="600"></textarea></label><label>Avec quels outils ?<input data-q="Outils" required maxlength="160" placeholder="WhatsApp, Gmail, Excel"></label><label>Combien de fois par semaine ?<input data-q="Par semaine" type="number" min="1" max="100000" inputmode="numeric"></label><p class="source">N’écrivez jamais un mot de passe ici. Nous n’en demandons pas.</p></div>
    <label>Un lien pour vous connaître (facultatif)<input name="lien" type="url" maxlength="500" placeholder="https://"></label>
    <div class="materiel-deux"><label>Votre commerce<input name="commerce" required minlength="2" maxlength="120" autocomplete="organization"></label><label>Votre pays<input name="pays" required minlength="2" maxlength="60" autocomplete="country-name"></label></div>
    <label>Votre nom<input name="nom" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>Téléphone avec l’indicatif (WhatsApp)<input name="telephone" type="tel" maxlength="30" autocomplete="tel" placeholder="+34 600 000 000"></label><label>Ou email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>MAKCISS peut me répondre.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">Demander mon devis</button><p id="projet-message" role="alert"></p>
    <p class="source">Gratuit et sans engagement. <a href="confidentialite.html">Confidentialité</a></p>
  </form></div></section>
<section class="section section-claire"><div class="contenu etroit"><h2>Comment commander</h2><ol class="sv-etapes"><li>Vous envoyez vos photos et vos mots.</li><li>Vous voyez le prix et le contrat, puis vous payez.</li><li>L’atelier crée, contrôle et vous prévient par email.</li></ol><p class="meta">Les textes, les voix et certaines images d’exemple sont créés avec l’IA. Nous ne promettons ni vues ni ventes.</p></div></section>""")


# ---------- Produit numérique : la page ne propose l'achat que si le fondateur l'a mis en vente ----------
PAGES["cuisine-rentable.html"] = ("Cuisine rentable, le classeur des restaurants — MAKCISS CAPITAL",
"Le vrai coût de chaque plat, le prix minimum, les allergènes et l’effet d’une hausse de prix. Un classeur Excel en français, espagnol et anglais.",
"""<section class="tete-page"><div class="contenu"><h1>Cuisine rentable</h1><p>Sachez ce que chaque plat vous rapporte vraiment, et quoi changer demain.</p><div class="boutons nu-vente" hidden><a class="bouton bouton-plein" href="#acheter"><span>Acheter</span> <strong data-nu-prix></strong></a></div><p class="nu-ferme" hidden>Ce produit n’est pas en vente en ce moment.</p></div></section>
<section class="section"><div class="contenu nu-vues">
  <figure><img data-capture="tableau" src="assets/numerique/tableau-fr.webp" alt="Le tableau de bord du classeur" width="1500" height="1062"><figcaption>Le tableau de bord : les plats à corriger d’abord, et combien il vous manque par semaine.</figcaption></figure>
  <figure><img data-capture="decisions" src="assets/numerique/decisions-fr.webp" alt="La feuille Décisions du classeur" width="1500" height="450" loading="lazy"><figcaption>Décisions : quoi garder, quoi mieux vendre, quoi retirer.</figcaption></figure>
  <figure><img data-capture="hausse" src="assets/numerique/hausse-fr.webp" alt="La feuille Hausse de prix du classeur" width="1500" height="900" loading="lazy"><figcaption>Un ingrédient augmente ? Vous voyez tout de suite les plats touchés et le nouveau prix.</figcaption></figure>
  <p class="meta">Vraies images du classeur. Le restaurant et les prix sont inventés pour l’exemple.</p></div></section>
<section class="section section-claire"><div class="contenu etroit"><h2>Ce que vous recevez</h2><ul class="vp-inclus"><li>Un classeur Excel vide, à remplir avec vos plats.</li><li>Un exemple déjà rempli, pour comprendre vite.</li><li>Les trois langues : français, espagnol, anglais.</li><li>150 ingrédients, 60 plats, 52 semaines de suivi.</li><li>Les 14 allergènes de chaque plat, remplis d’après vos ingrédients.</li><li>Un seul paiement, sans abonnement.</li></ul>
<h2>À savoir avant d’acheter</h2><ul class="vp-inclus"><li>Il faut Excel, LibreOffice ou Google Sheets. Sur téléphone, on peut lire ; pour remplir, un ordinateur est plus facile.</li><li>Il compte les ingrédients. Il ne compte ni les salaires, ni le loyer, ni l’énergie.</li><li>Vous changez d’avis sous 14 jours : remboursé.</li><li>Nous ne promettons pas de gains.</li></ul></div></section>
<section class="section nu-vente" id="acheter" hidden><div class="contenu etroit"><h2>Acheter</h2>
  <form class="outil materiel-form" id="numerique-form" data-cle="cuisine">
    <label>Votre restaurant<input name="commerce" required minlength="2" maxlength="40" autocomplete="organization"></label>
    <label>Votre nom<input name="nom" required minlength="2" maxlength="80" autocomplete="name"></label>
    <div class="materiel-deux"><label>Votre email<input name="email" type="email" required maxlength="160" autocomplete="email"></label><label>Votre pays<input name="pays" required minlength="2" maxlength="60" autocomplete="country-name"></label></div>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>J’ai lu ce que je reçois et les limites.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">Voir le contrat et payer</button><p id="numerique-message" role="alert"></p>
    <p class="source">Vous payez après avoir accepté le contrat. <a href="confidentialite.html">Confidentialité</a></p>
  </form></div></section>""")


PAGES["stock-clair.html"] = ("Stock clair, le classeur des boutiques et des épiceries — MAKCISS CAPITAL",
"Le stock de chaque produit, quoi racheter et en quelle quantité, et les produits qui dorment. Un classeur Excel en français, espagnol et anglais.",
"""<section class="tete-page"><div class="contenu"><h1>Stock clair</h1><p>Sachez ce qu’il reste, quoi racheter, et où votre argent dort.</p><div class="boutons nu-vente" hidden><a class="bouton bouton-plein" href="#acheter"><span>Acheter</span> <strong data-nu-prix></strong></a></div><p class="nu-ferme" hidden>Ce produit n’est pas en vente en ce moment.</p></div></section>
<section class="section"><div class="contenu nu-vues">
  <figure><img data-capture="stock-tableau" src="assets/numerique/stock-tableau-fr.webp" alt="Le tableau de bord du classeur" width="1500" height="1483"><figcaption>Le tableau de bord : ce qui manque, la valeur de votre stock et ce qui vous rapporte le plus.</figcaption></figure>
  <figure><img data-capture="stock-commander" src="assets/numerique/stock-commander-fr.webp" alt="La feuille À commander du classeur" width="1500" height="518" loading="lazy"><figcaption>À commander : la liste est prête, la plus urgente d’abord, avec le total par fournisseur.</figcaption></figure>
  <figure><img data-capture="stock-dormants" src="assets/numerique/stock-dormants-fr.webp" alt="La feuille Produits qui dorment du classeur" width="1500" height="440" loading="lazy"><figcaption>Produits qui dorment : essayez une remise, et voyez si vous gagnez encore.</figcaption></figure>
  <p class="meta">Vraies images du classeur. La boutique et les prix sont inventés pour l’exemple.</p></div></section>
<section class="section section-claire"><div class="contenu etroit"><h2>Ce que vous recevez</h2><ul class="vp-inclus"><li>Un classeur Excel vide, à remplir avec vos produits.</li><li>Un exemple déjà rempli, pour comprendre vite.</li><li>Les trois langues : français, espagnol, anglais.</li><li>300 produits et 3 000 mouvements.</li><li>La quantité à commander, calculée d’après vos ventes et le délai de livraison.</li><li>L’inventaire, les pertes et le gain de chaque mois.</li><li>Un seul paiement, sans abonnement.</li></ul>
<h2>À savoir avant d’acheter</h2><ul class="vp-inclus"><li>Il faut Excel ou LibreOffice. Sur téléphone, on peut lire ; pour remplir, un ordinateur est plus facile.</li><li>Vous notez vos ventes vous-même : il n’est pas relié à votre caisse.</li><li>Il ne compte ni les salaires, ni le loyer, ni l’énergie.</li><li>Vous changez d’avis sous 14 jours : remboursé.</li><li>Nous ne promettons pas de gains.</li></ul></div></section>
<section class="section nu-vente" id="acheter" hidden><div class="contenu etroit"><h2>Acheter</h2>
  <form class="outil materiel-form" id="numerique-form" data-cle="stock">
    <label>Votre commerce<input name="commerce" required minlength="2" maxlength="40" autocomplete="organization"></label>
    <label>Votre nom<input name="nom" required minlength="2" maxlength="80" autocomplete="name"></label>
    <div class="materiel-deux"><label>Votre email<input name="email" type="email" required maxlength="160" autocomplete="email"></label><label>Votre pays<input name="pays" required minlength="2" maxlength="60" autocomplete="country-name"></label></div>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>J’ai lu ce que je reçois et les limites.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">Voir le contrat et payer</button><p id="numerique-message" role="alert"></p>
    <p class="source">Vous payez après avoir accepté le contrat. <a href="confidentialite.html">Confidentialité</a></p>
  </form></div></section>""")


# ---------- Service vidéo payant : commande, devis, contrat et livraison sur la même page (le jeton du client reste après le #) ----------
OFFRES_VIDEO = (("une", "1 vidéo", "14 €", "Un produit ou un service, une langue."), ("trois", "1 vidéo en 3 langues", "59 €", "Français, espagnol et anglais."), ("cinq", "5 vidéos", "119 €", "Cinq produits, une langue."), ("mois", "4 vidéos par mois", "89 €", "Pour un mois. Rien n’est renouvelé sans votre accord."), ("montage", "Montage de vos images", "Sur devis", "Vous avez filmé, nous montons."))
PAGES["video-pro.html"] = ("Une vidéo pour votre commerce — MAKCISS CAPITAL",
"Vidéo verticale de 15 à 20 secondes avec voix et musique, en français, espagnol ou anglais. Prix et devis clairs, une correction comprise.",
f"""<div id="video-suivi" hidden></div><div id="video-vente">
<section class="tete-page"><div class="contenu"><h1>Une vidéo pour votre commerce</h1><p>Vous envoyez vos photos. Nous créons la vidéo, avec voix et musique.</p><div class="boutons"><a class="bouton bouton-plein" href="#commander">Commander ma vidéo</a></div></div></section>
<section class="section"><div class="contenu"><h2>Exemples</h2>
  <div class="vp-exemples">
    <figure><video controls playsinline preload="none" data-exemple="tv/exemples/restaurant" poster="tv/exemples/restaurant-fr.jpg" src="tv/exemples/restaurant-fr.mp4"></video><figcaption>Un restaurant<span>Commerce imaginaire. Images et voix créées par IA.</span></figcaption></figure>
    <figure><video controls playsinline preload="none" data-exemple="tv/exemples/services" poster="tv/exemples/services-fr.jpg" src="tv/exemples/services-fr.mp4"></video><figcaption>Une offre de services<span>Notre propre publicité. Musique : Funkorama, Kevin MacLeod, incompetech.com (CC BY 4.0)</span></figcaption></figure>
  </div></div></section>
<section class="section section-claire"><div class="contenu"><h2>Les prix</h2>
  <div class="vp-offres">{"".join(f'<div class="carte vp-offre" data-pack="{o}"{" hidden" if o in ("trois", "cinq", "mois") else ""}><h3>{a}</h3><strong>{b}</strong><p>{c}</p><a class="bouton bouton-ligne" href="#commander" data-offre="{o}">Choisir</a></div>' for o, a, b, c in OFFRES_VIDEO)}</div>
  <ul class="vp-inclus"><li>Vidéo verticale, prête pour les réseaux.</li><li>Une correction comprise.</li><li>Vous payez après avoir accepté le devis.</li><li>Pas livré à temps : remboursé.</li></ul>
  <p class="meta">La voix est créée par IA. Nous ne promettons ni vues ni ventes.</p></div></section>
<section class="section" id="express" hidden><div class="contenu etroit"><h2>Commander tout de suite</h2>
  <p>Mettez vos photos et vos mots. Après le paiement, l’atelier crée le fichier et vous prévient par email, jour et nuit.</p>
  <form class="outil materiel-form" id="express-form">
    <label>Que voulez-vous ?<select name="offre"><option value="une">Une vidéo</option><option value="affiche">Une affiche A4 à imprimer</option></select></label>
    <label data-video>Modèle de vidéo<select name="modele"><option value="produit">Montrer un produit</option><option value="promo">Annoncer une promotion</option><option value="lieu">Présenter mon commerce</option><option value="service">Expliquer un service</option></select></label>
    <label data-video>Langue de la voix<select name="langue_video"><option value="fr">Français</option><option value="es">Espagnol</option><option value="en">Anglais</option></select></label>
    <label><span id="express-photos-titre">Vos photos (3 à 6)</span><input name="photos" type="file" accept="image/*" multiple required></label>
    <div class="vp-photos" id="express-photos" aria-live="polite"></div>
    <label>Nom du produit, du plat ou du lieu<input name="m_nom" required maxlength="40"></label>
    <label>Son meilleur atout<input name="m_atout1" required maxlength="46" placeholder="Fait à la main"></label>
    <label>Un deuxième atout (facultatif)<input name="m_atout2" maxlength="46"></label>
    <div class="materiel-deux"><label>Prix affiché (facultatif)<input name="m_prix" maxlength="14" placeholder="19,90 €"></label><label>Où acheter<input name="m_appel" required maxlength="40" placeholder="monsite.com"></label></div>
    <div class="materiel-deux"><label>Votre commerce<input name="commerce" required minlength="2" maxlength="40" autocomplete="organization"></label><label>Votre pays<input name="pays" required minlength="2" maxlength="60" autocomplete="country-name"></label></div>
    <label>Votre nom<input name="nom" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>Votre email<input name="email" type="email" required maxlength="160" autocomplete="email"></label>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>J’ai le droit d’utiliser ces photos, et ce que j’écris est vrai.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">Voir mon devis</button>
    <p id="express-message" role="alert"></p>
    <p class="source">Vos photos restent privées. Elles sont effacées après 90 jours. <a href="confidentialite.html">Confidentialité</a></p>
  </form></div></section>
<section class="section" id="commander"><div class="contenu etroit"><h2>Votre commande</h2>
  <form class="outil materiel-form" id="video-form">
    <label>Offre<select name="offre">{"".join(f'<option value="{o}">{a}</option>' for o, a, b, c in OFFRES_VIDEO)}</select></label>
    <label>Modèle de vidéo<select name="modele"><option value="produit">Montrer un produit</option><option value="promo">Annoncer une promotion</option><option value="lieu">Présenter mon commerce</option><option value="service">Expliquer un service</option><option value="autre">Autre</option></select></label>
    <fieldset class="vp-langues"><legend>Langue de la vidéo</legend><label><input type="checkbox" name="lv" value="fr"><span>Français</span></label><label><input type="checkbox" name="lv" value="es"><span>Espagnol</span></label><label><input type="checkbox" name="lv" value="en"><span>Anglais</span></label></fieldset>
    <label>Que doit montrer la vidéo ?<textarea name="sujet" rows="4" required minlength="10" maxlength="1500"></textarea></label>
    <label>Lien de vos photos ou de votre page (facultatif)<input name="lien" type="url" maxlength="500" placeholder="https://"></label>
    <label>Une vidéo que vous aimez (facultatif)<input name="exemple" type="url" maxlength="500" placeholder="https://"></label>
    <label>Pour quelle date ? (facultatif)<input name="date_voulue" type="date"></label>
    <div class="materiel-deux"><label>Votre commerce<input name="commerce" required minlength="2" maxlength="120" autocomplete="organization"></label><label>Votre pays<input name="pays" required minlength="2" maxlength="60" autocomplete="country-name"></label></div>
    <label>Votre nom<input name="nom" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>Téléphone avec l’indicatif (WhatsApp)<input name="telephone" type="tel" maxlength="30" autocomplete="tel" placeholder="+34 600 000 000"></label>
    <label>Ou email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
    <label class="materiel-case"><input name="accord" type="checkbox" required><span>J’ai le droit d’utiliser ces images, et MAKCISS peut me répondre.</span></label>
    <label class="materiel-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
    <button class="bouton bouton-plein" type="submit">Demander mon devis</button>
    <p id="video-message" role="alert"></p>
    <p class="source">Gratuit et sans engagement. <a href="confidentialite.html">Confidentialité</a></p>
  </form></div></section>
<section class="section" id="sites" hidden><div class="contenu"><h2>Un site complet pour votre commerce</h2><p>Ouvrez ces exemples et essayez-les. Les commerces sont imaginaires.</p>
  <div class="vp-sites" id="sites-liste"></div>
  <div class="boutons"><a class="bouton bouton-plein" href="services.html#projet">Demander un devis pour mon site</a></div></div></section>
<section class="section section-claire"><div class="contenu etroit"><h2>Nous sommes aussi sur Fiverr</h2><p>Affiches, vidéos et sites pour les commerces. Une commande passée sur Fiverr se suit et se paie sur Fiverr.</p><div class="boutons"><a class="bouton bouton-ligne-sombre" href="https://www.fiverr.com/mak609" target="_blank" rel="noopener">Voir notre profil Fiverr</a></div></div></section></div>""")


PAGES["radar-vip.html"] = ("Radar des achats publics — MAKCISS CAPITAL",
"Des administrations cherchent un fournisseur maintenant. Choisissez votre secteur et votre pays : nos radars vous préviennent par email, gratuitement.",
f"""{tete("Radar des achats publics", "Des administrations cherchent un fournisseur maintenant. Nos radars lisent les avis pour vous.")}
<section class="section"><div class="contenu etroit"><div id="radar-vip" class="outil" data-pas-traduire aria-live="polite"><p>Chargement…</p></div>
<p style="text-align:center"><a class="lien-fort" href="marches/">Voir tous les marchés</a></p></div></section>""")

PAGES["dette.html"] = ("Suivi de compte — MAKCISS CAPITAL",
"Le suivi d’une somme à régler chez un commerçant.",
"""<section class="section section-fiche"><div class="contenu etroit"><div id="dette" class="outil" data-pas-traduire aria-live="polite"><p>…</p></div></div></section>""")

PAGES["petit-commerce.html"] = ("Votre commerce dans votre téléphone — MAKCISS CAPITAL",
"Carnet de ventes, reçus, dettes des clients, convertisseur, bénéfice et appels dans une seule application. Gratuit pour commencer.",
f"""{tete("Votre commerce dans votre téléphone", "Un seul endroit pour vendre, noter et se faire payer. Gratuit pour commencer.", '<div class="boutons"><a class="bouton bouton-plein" href="app.html#inscription-commerce">Créer mon compte gratuit</a></div>')}
<section class="section"><div class="contenu avec-prix">
  <ul class="marche-liste commerce-liste">
    <li>{pro("liste", 26)}<div><strong>Carnet</strong><span>Vos ventes, vos dépenses et votre bénéfice du mois.</span></div></li>
    <li>{pro("sablier", 26)}<div><strong>Ce qu’on vous doit</strong><span>Le client reçoit un lien, voit ce qui reste et confirme. Vous êtes prévenu en cas de retard.</span></div></li>
    <li>{pro("recu", 26)}<div><strong>Reçus</strong><span>Une image propre à envoyer au client, notée dans le carnet en un toucher.</span></div></li>
    <li>{pro("billet", 26)}<div><strong>Convertisseur</strong><span>Euro, franc CFA, dollar : taux officiels.</span></div></li>
    <li>{pro("bulle", 26)}<div><strong>Messages et appels</strong><span>Parler avec vos clients et vos fournisseurs dans l’application.</span></div></li>
    <li>{pro("boutique", 26)}<div><strong>Boutique en ligne</strong><span>Vos produits en vente, avec une page à partager.</span></div></li>
  </ul>
  <div class="outil prix-carte"><h2>Prix</h2><p><strong>Gratuit</strong></p><p>Tous les outils et 5 suivis de dettes en même temps.</p><p>Le carnet s’ouvre tout de suite. Pour envoyer un suivi ou vendre, une pièce d’identité est demandée.</p><p><strong>Pro : 5 € par mois</strong></p><p>Suivis sans limite et bilan chaque lundi.</p>
  <a class="bouton bouton-plein" href="app.html#inscription-commerce">Créer mon compte gratuit</a> <a class="bouton" href="outils.html#carnet">Voir le carnet en exemple</a>
  <p class="source">Le carnet ne remplace pas votre comptabilité officielle ni une facture légale. MAKCISS CAPITAL ne garde pas votre argent.</p></div>
</div></section>""")

PAGES["rendez-vous.html"] = ("Rendez-vous en ligne pour votre commerce — MAKCISS CAPITAL",
"Vos clients réservent seuls, jour et nuit. Page de réservation en français, espagnol et anglais. 30 jours gratuits, puis 9 € par mois, sans commission.",
f"""<div id="rdv-client" class="section section-fiche" data-pas-traduire hidden aria-live="polite"></div><div id="rdv-vente">
{tete("Vos clients réservent seuls", "Une page de réservation pour votre salon ou votre atelier. Vous gardez vos clients.", '<div class="boutons"><a class="bouton bouton-plein" href="app.html#inscription-commerce">Essayer 30 jours gratuits</a><a class="bouton bouton-ligne" href="rendez-vous.html#demo">Voir la démonstration</a></div>')}
<section class="section"><div class="contenu avec-prix">
  <ul class="marche-liste commerce-liste">
    <li>{pro("valide", 26)}<div><strong>Réservation jour et nuit</strong><span>Le client choisit la prestation, le jour et l’heure.</span></div></li>
    <li>{pro("sablier", 26)}<div><strong>Jamais deux clients à la même heure</strong><span>Une heure prise disparaît tout de suite.</span></div></li>
    <li>{pro("bulle", 26)}<div><strong>Rappel WhatsApp</strong><span>Un toucher : le message est prêt, dans la langue du client.</span></div></li>
    <li>{pro("liste", 26)}<div><strong>Votre agenda</strong><span>Ajoutez aussi les rendez-vous pris au téléphone.</span></div></li>
  </ul>
  <div class="outil prix-carte"><h2>Prix</h2><p><strong>30 jours gratuits</strong></p><p>Sans carte bancaire. À la fin, rien n’est prélevé.</p><p><strong>Ensuite : 9 € par mois</strong></p><p>Aucune commission sur vos rendez-vous. Vous arrêtez quand vous voulez.</p>
  <a class="bouton bouton-plein" href="app.html#inscription-commerce">Essayer 30 jours gratuits</a>
  <p class="source">Pour ouvrir votre page, une pièce d’identité est vérifiée. Les coordonnées de vos clients sont effacées 12 mois après le rendez-vous.</p></div>
</div></section></div>""")

PAGES["comment-faire.html"] = ("Comment faire — MAKCISS CAPITAL",
"Exemples en images et à écouter : acheter, vendre et livrer sur MAKCISS CAPITAL, étape par étape.",
f"""{tete("Comment faire", "Des exemples en images. Choisissez : acheter, vendre ou livrer.")}
<section class="section section-claire">
  <div class="contenu">
    {bloc_guide()}
    <div class="boutons" style="justify-content:center;margin-top:2rem">
      <a class="bouton bouton-plein" href="app.html#inscription">Créer mon compte</a>
      <a class="bouton bouton-indigo" href="catalogue.html">Voir le marché</a>
    </div>
  </div>
</section>""")

PAGES["partenaires.html"] = ("Collaborer avec MAKCISS CAPITAL",
"Plateformes, usines, transporteurs, marques, services de paiement : travaillons ensemble. Flux catalogue ouvert, vendeurs vérifiés.",
f"""{tete("Collaborons", "Vous avez quelque chose à vendre, à transporter, à faire connaître ou un service à brancher ? La porte est ouverte.")}
<section class="section section-claire">
  <div class="contenu">
    <ul class="metiers-ligne">
      <li>{pro("globe", 22)} Plateformes et marketplaces</li><li>{pro("usine", 22)} Usines et fournisseurs</li><li>{pro("camion", 22)} Transport et livraison</li><li>{pro("boutique", 22)} Marques et grossistes</li>
    </ul>
    <div class="grille-deux">
      <div class="prose">
        <p><a class="bouton bouton-plein" href="app.html#inscription-partenaire">{pro("accord", 20)} Créer un compte partenaire</a></p>
        <h2>Vous faites des vidéos ?</h2>
        <p>Choisissez un produit, filmez-le, publiez avec votre lien. Vous touchez la commission du vendeur sur chaque vente payée et livrée.</p>
        <p><a class="bouton bouton-ligne" href="app.html#createurs">{pro("film", 20)} Devenir créateur</a></p>
        <h2>Ce que nous apportons</h2>
        <ul>
          <li>Des vendeurs et des livreurs dont l’identité est contrôlée.</li>
          <li>Des acheteurs qui disent ce qu’ils cherchent : nous trouvons le bon fournisseur.</li>
          <li>Un catalogue ouvert que votre plateforme peut lire automatiquement.</li>
          <li>Des règles claires : nous ne gardons jamais l’argent des clients.</li>
        </ul>
        <h2>Flux catalogue</h2>
        <p>Lisez nos produits publiés, mis à jour en continu :</p>
        <p><a class="lien-fort" href="https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/catalogue">Format JSON</a> · <a class="lien-fort" href="https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/catalogue?format=csv">Format CSV (tableur)</a></p>
        <p class="meta">Seulement des informations publiques : jamais de nom, de téléphone ni d’adresse de membre.</p>
      </div>
      <form class="outil materiel-form" id="form-partenaire">
        <h2>Proposer une collaboration</h2>
        <div id="partenaire-msg" aria-live="polite"></div>
        <div class="materiel-deux"><label>Organisation<input name="organisation" required minlength="2" maxlength="120" autocomplete="organization"></label><label>Votre nom<input name="contact_nom" required minlength="2" maxlength="120" autocomplete="name"></label></div>
        <div class="materiel-deux"><label>Email<input name="email" type="email" required maxlength="160" autocomplete="email"></label><label>Téléphone (facultatif)<input name="telephone" type="tel" maxlength="40" autocomplete="tel" placeholder="+34 600 000 000"></label></div>
        <div class="materiel-deux"><label>Pays<input name="pays" maxlength="80" autocomplete="country-name"></label><label>Site ou page (facultatif)<input name="site" maxlength="200" placeholder="https://"></label></div>
        <label>Vous êtes
          <select name="type" required>
            <option value="plateforme">Une plateforme ou marketplace</option>
            <option value="fournisseur">Une usine ou un fournisseur</option>
            <option value="marque">Une marque ou un grossiste</option>
            <option value="transport">Un transporteur ou livreur</option>
            <option value="paiement">Un service de paiement</option>
            <option value="publicite">Publicité, médias, créateurs</option>
            <option value="autre">Autre</option>
          </select></label>
        <label>Votre proposition<textarea name="message" rows="4" required minlength="10" maxlength="2000"></textarea></label>
        <input name="site_web" tabindex="-1" autocomplete="off" class="piege" aria-hidden="true">
        <button class="bouton bouton-plein" type="submit">Envoyer</button>
        <p class="meta">La première réponse est immédiate et automatique. Vos informations servent seulement à étudier votre proposition.</p>
      </form>
    </div>
  </div>
</section>""")

PAGES["livrer.html"] = ("Livrer — MAKCISS CAPITAL",
"Devenez livreur partenaire : recevez des livraisons près de chez vous et confirmez chaque remise par une photo.",
f"""{tete("Devenez livreur", "Recevez des livraisons près de chez vous. Chaque remise est confirmée par une photo, et tout le monde voit où en est la commande.", '<div class="boutons"><a class="bouton bouton-plein" href="app.html#inscription-livreur">Devenir livreur</a></div>')}
<section class="section">
  <div class="contenu">
    <ol class="etapes-pro etapes-quatre">
      <li><span class="etape-num">1</span>{pro("personne", 30)}<strong>Inscrivez-vous</strong><span>Votre identité est vérifiée.</span></li>
      <li><span class="etape-num">2</span>{pro("bulle", 30)}<strong>Recevez une livraison</strong><span>Vous discutez avec le client.</span></li>
      <li><span class="etape-num">3</span>{pro("camion", 30)}<strong>Livrez</strong><span>Vous récupérez le colis et vous le portez.</span></li>
      <li><span class="etape-num">4</span>{pro("photo", 30)}<strong>Confirmez</strong><span>Vous prenez une photo de la remise.</span></li>
    </ol>
  </div>
</section>
{appel("Prêt à livrer ?", "Créez votre compte livreur. Il est activé après vérification.")}""")

PAGES["outils.html"] = ("Outils gratuits pour vendre : convertisseur, bénéfice, reçu — MAKCISS CAPITAL",
"Convertir euros et francs CFA, calculer son bénéfice, faire un reçu à envoyer au client, trouver qui achète. Outils gratuits pour commerçants.",
f"""{tete("Vos outils de tous les jours", "Convertir, calculer, faire un reçu, trouver des acheteurs. Gratuit.")}
<section class="section"><div class="contenu" id="boite-outils"></div></section>""")

PAGES["a-propos.html"] = ("À propos — MAKCISS CAPITAL",
"MAKCISS CAPITAL : un tronc commun, plusieurs branches. Notre vision, nos règles et nos projets.",
f"""{tete("Un tronc commun, plusieurs branches", "MAKCISS CAPITAL est né d’une idée simple : beaucoup ont des produits sans clients, beaucoup cherchent sans trouver. Nous construisons le marché qui les réunit.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Notre vision</h2>
    <p>Un marché ouvert au monde entier, de l’Afrique à l’Europe, de l’Asie aux Amériques, où l’on peut vendre et acheter en confiance.</p>
    <p>Le marché est organisé comme un arbre : un tronc commun et solide, et des branches pour chaque type de produit et de service.</p>
    <h2>Nos règles</h2>
    <ul>
      <li>Le fondateur garde la décision finale. Aucune IA ne modifie seule les règles, ne dépense ni ne retire d’argent.</li>
      <li>Nous ne gardons jamais l’argent des clients.</li>
      <li>Ce qui n’est pas vérifié n’est pas annoncé comme fait.</li>
      <li>Un fraudeur est bloqué, les preuves sont conservées, et nous cessons de travailler avec lui.</li>
    </ul>
  </div>
</section>
{appel("Travaillons ensemble", "Vendeur, acheteur ou livreur : commencez par créer votre compte.")}""")

PAGES["contact.html"] = ("Contact — MAKCISS CAPITAL",
"Contacter MAKCISS CAPITAL : déposer une demande, écrire par email.",
f"""{tete("Contact", "Le plus rapide pour une affaire : déposer une demande. Pour tout le reste, écrivez-nous.")}
<section class="section">
  <div class="contenu cartes-contact">
    <article class="branche">{icone("vendeurs")}<h3>Une affaire</h3><p>Dites ce que vous cherchez ou ce que vous vendez. Le dépôt est gratuit, sans compte.</p><p><a class="lien" href="je-cherche.html">Je cherche un produit</a></p><p><a class="lien" href="materiel.html">Trouver un acheteur</a></p><p><a class="lien" href="{FORM}">Créer mon compte</a></p></article>
    <article class="branche">{icone("actualites")}<h3>Par email</h3><p>Questions, partenariats, presse.</p><a class="lien" href="mailto:{EMAIL}">{EMAIL}</a></article>
    <article class="branche">{icone("academie")}<h3>Vos données</h3><p>Accès, correction ou suppression de vos données : écrivez-nous par email.</p><a class="lien" href="confidentialite.html">Politique de confidentialité</a></article>
  </div>
</section>""")

PAGES["conditions.html"] = ("Règles — MAKCISS CAPITAL",
"Les règles de la plateforme MAKCISS CAPITAL : commerce, droit, respect, sécurité et suspension.",
f"""{tete("Les règles", "Elles protègent chaque membre et la plateforme. Version du 25 décembre 2026.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>1. Qui nous sommes</h2>
    <p>MAKCISS CAPITAL est une place de marché fondée par Makan Cissoko, son propriétaire. Elle met en relation des acheteurs, vendeurs, fournisseurs, usines, livreurs et collaborateurs. Contact : <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
    <h2>2. Votre compte</h2>
    <p>Il faut avoir 18 ans et donner de vraies informations. Un compte est personnel : ne le prêtez pas. Pour vendre, fournir ou livrer, une pièce d’identité est demandée.</p>
    <h2>3. Les règles du commerce</h2>
    <p>La vente se fait entre l’acheteur et le vendeur. L’acheteur paie le vendeur directement : MAKCISS CAPITAL ne garde pas l’argent des clients. Le prix, les frais de livraison et le délai sont affichés avant la commande. La commission est affichée avant la vente et vient seulement d’une vente réelle.</p>
    <p>Le vendeur répond de son produit : droit de le vendre, sécurité, description exacte, envoi, factures, impôts et garanties prévues par la loi. Une publicité ou un lien qui rapporte une commission doit le dire clairement.</p>
    <h2>4. Les droits de l’acheteur</h2>
    <p>Ces règles ne retirent aucun droit donné par la loi. Dans l’Union européenne, un consommateur qui achète à distance à un professionnel a en général 14 jours pour changer d’avis, avec des exceptions, et une garantie légale de conformité.</p>
    <h2>5. Ce qui est interdit</h2>
    <p>Arnaque, faux avis, faux compte, contrefaçon, produit volé ou interdit par la loi, insulte, menace, discrimination, envoi en masse, vol de données, et toute tentative de contourner la sécurité ou une décision de suspension.</p>
    <h2>6. Robots, IA et accès technique (API)</h2>
    <p>Un robot, une IA extérieure ou un programme n’entre pas sans accord écrit. Un accès autorisé est personnel, limité à une mission, et peut être retiré. Il est interdit de copier le catalogue ou les données des membres. Les moteurs de recherche peuvent lire les pages publiques. Les réseaux et boutiques reliés gardent aussi leurs propres règles.</p>
    <h2>7. Livreurs et collaborateurs</h2>
    <p>Le livreur garde le colis en sécurité, donne une preuve de livraison et possède les papiers et assurances demandés par la loi. Le collaborateur dit qu’il gagne une commission et ne fait aucune fausse promesse. Ils travaillent de façon indépendante ; un contrat signé peut ajouter des conditions précises.</p>
    <h2>8. Vos contenus et les nôtres</h2>
    <p>Vos photos, textes et vidéos restent à vous. Vous nous autorisez à les montrer sur la plateforme et dans sa publicité tant qu’ils sont publiés ; vous pouvez les retirer. Le nom, le logo, les textes et le programme de MAKCISS CAPITAL ne peuvent pas être copiés sans accord écrit.</p>
    <h2>9. Si une limite est dépassée</h2>
    <p>Selon la gravité : avertissement, points retirés, contenu retiré, compte suspendu. Des programmes signalent des doutes, mais une personne décide. Vous pouvez demander la raison et contester à <a href="mailto:{EMAIL}">{EMAIL}</a>. Une autre personne ne doit pas être mise en danger : en cas de danger grave, le compte peut être suspendu tout de suite.</p>
    <h2>10. Ce que nous faisons, et nos limites</h2>
    <p>Nous faisons notre travail avec soin, nous protégeons vos données et nous traitons les signalements. Nous ne promettons ni ventes ni revenus, et le service peut s’arrêter pour une réparation. Rien ici ne limite une responsabilité que la loi interdit de limiter.</p>
    <h2>11. Désaccord et loi</h2>
    <p>Écrivez-nous d’abord : nous cherchons une solution. La loi espagnole s’applique. Un consommateur garde la protection de la loi de son pays et peut saisir le tribunal de son domicile.</p>
    <h2>12. Changement des règles</h2>
    <p>Si les règles changent, la nouvelle version vous est montrée et vous devez l’accepter avant de continuer. Vous pouvez refuser et fermer votre compte. Vos données : <a href="confidentialite.html">Confidentialité</a>.</p>
  </div>
</section>""")

PAGES["mentions-legales.html"] = ("Mentions légales — MAKCISS CAPITAL",
"Mentions légales du site MAKCISS CAPITAL.",
f"""{tete("Mentions légales", "Informations sur l’éditeur et l’hébergement du site.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Éditeur</h2>
    <p>MAKCISS CAPITAL, nom commercial. Fondateur et propriétaire : Makan Cissoko. Contact : <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
    <p>L’identité complète du titulaire, son adresse et son numéro d’identification fiscale seront publiés ici dès l’immatriculation de l’activité.</p>
    <h2>Hébergement</h2>
    <p>Site hébergé par Vercel Inc. (États-Unis). Application et données des membres hébergées par Supabase, région Union européenne. </p>
    <h2>Propriété</h2>
    <p>Les textes, illustrations et le logo de ce site sont la propriété de Makan Cissoko, fondateur de MAKCISS CAPITAL, sauf mention contraire. © 2026 Makan Cissoko. Reproduction interdite sans accord écrit. Les outils libres utilisés gardent leur propre licence.</p>
  </div>
</section>""")

PAGES["confidentialite.html"] = ("Confidentialité — MAKCISS CAPITAL",
"Comment MAKCISS CAPITAL collecte et protège vos données.",
f"""{tete("Confidentialité", "Ce que nous collectons, pourquoi, combien de temps, et comment le faire supprimer.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Données collectées</h2>
    <p>À l’inscription : ce que vous venez faire (acheter, vendre, livrer…), nom, email et pays. Un livreur donne aussi sa ville et son téléphone ; un commerce, son nom. L’adresse est demandée seulement quand vous achetez : elle sert à vous livrer.</p>
    <p>Quand vous confiez du matériel à vendre sans compte : nom, email, téléphone, pays et description du matériel. Si vous le retirez, votre nom, votre email et votre téléphone sont effacés tout de suite.</p>
    <p>Quand vous réservez un produit : nom, téléphone, email si vous le donnez, adresse de livraison. Ils servent à vous répondre et à livrer ; le fournisseur qui expédie et le transporteur reçoivent seulement ce qu’il faut pour la livraison. Si la réservation est refusée ou annulée, ils sont effacés après 60 jours.</p>
    <p>Quand un commerçant note une dette dans son carnet : le nom ou le surnom du client, la somme et, s’il le veut, son téléphone. Le commerçant est responsable de ces informations. Le lien de suivi n’est connu que des personnes à qui il l’envoie et ne montre pas le téléphone. Le client peut signaler une erreur ou demander l’effacement au commerçant ou à nous.</p>
    <p>Quand vous prenez rendez-vous avec un commerce : votre nom, votre téléphone, la prestation et l’heure. Seul ce commerce les voit et il en est responsable. Ils servent à ce rendez-vous et à son rappel, puis sont effacés après 12 mois. Votre lien permet d’annuler.</p>
    <p>Quand vous vous inscrivez au radar des achats publics : votre email, le secteur et le pays choisis. Ils servent seulement à vous envoyer ces alertes, après votre confirmation. Chaque email contient un lien pour arrêter : votre email est alors effacé tout de suite. Sans confirmation, il est effacé après 7 jours.</p>
    <p>Quand vous arrivez depuis une publicité, nous comptons seulement une visite pour ce réseau, sans rien savoir de vous.</p>
    <p>Pour la vérification d’identité, obligatoire pour vendre, fournir ou livrer (un acheteur donne seulement sa date de naissance, il faut avoir 18 ans) : date de naissance, pays, type de pièce (passeport, carte d’identité, permis de conduire ou titre de séjour), nom écrit sur la pièce, photo du devant et du dos de la pièce, et un selfie avec la pièce.</p>
    <p>Pour livrer avec une moto ou une voiture : une photo du permis et de l’assurance, et leurs dates de fin. Ces photos vont dans le même coffre privé que la pièce d’identité et sont effacées avec elle. Notre registre protégé garde le véhicule et ces dates.</p>
    <p>Pendant l’utilisation : produits publiés et leurs photos, commandes, adresses de livraison, messages, photos, documents et messages vocaux échangés, preuves de livraison. Les appels audio passent directement entre les deux appareils : ils ne sont ni enregistrés ni stockés ; seule leur durée est notée dans la conversation.</p>
    <p>La position du téléphone, seulement si vous l’autorisez : elle sert à la livraison. Vous pouvez la refuser ou la couper dans les réglages du téléphone.</p>
    <p>Pour protéger les membres, chaque compte a une note de confiance sur 100. Elle vient de faits : email confirmé, pièce vérifiée, téléphone unique, commandes, avis, signalements, envois en masse (nous comptons les textes identiques, sans les montrer). Nous notons aussi le type d’appareil et si l’application est installée. Aucun compte n’est suspendu par un programme : une personne décide. Vous pouvez demander votre note, la faire corriger ou la contester.</p>
    <h2>Pourquoi</h2>
    <p>Faire fonctionner le marché (catalogue, commandes, messagerie, livraison) et empêcher les fraudes : chaque vendeur, fournisseur et livreur est une vraie personne, identifiée par une pièce officielle. Base légale : l’exécution du service que vous demandez en créant un compte, et notre intérêt légitime à protéger les membres contre les escroqueries.</p>
    <h2>Où et combien de temps</h2>
    <p>Les données sont hébergées dans l’Union européenne (Irlande) chez notre prestataire de base de données. Elles sont conservées tant que votre compte existe. Quand vous demandez la suppression de votre compte, vos données et les photos de votre pièce sont effacées dans un délai de 30 jours, sauf ce que la loi nous oblige à garder. Le texte des messages déjà envoyés reste chez les personnes qui les ont reçus ; vos photos, vocaux et documents envoyés sont retirés. Notre registre protégé, qui sert à prouver les échanges en cas de fraude ou de litige, garde aussi ces messages, l’historique des commandes avec leur adresse, les moyens de paiement indiqués par le vendeur et celui de la vérification d’identité avec le nom vérifié, mais jamais les photos.</p>
    <h2>Qui y a accès</h2>
    <p>Les photos de votre pièce d’identité sont rangées dans un coffre privé : seuls vous et le contrôleur de MAKCISS CAPITAL pouvez les ouvrir, et elles ne sont jamais montrées aux autres membres. Dans l’application, chacun voit seulement ce qui le concerne : un client voit ses commandes et ses conversations, un vendeur les commandes de ses produits, un livreur les livraisons qui lui sont confiées. Nous ne vendons aucune donnée.</p>
    <h2>Vos droits</h2>
    <p>Pour supprimer votre compte : dans l’application, ouvrez « Moi », puis « Supprimer mon compte ». Vous n’avez plus l’application ? Suivez la page <a href="supprimer-compte.html">Supprimer mon compte</a>.</p>
    <p>Accès, correction, suppression, opposition : écrivez à <a href="mailto:{EMAIL}">{EMAIL}</a>. Vous pouvez aussi saisir l’autorité de protection des données de votre pays (en Espagne : l’AEPD).</p>
    <h2>Cookies</h2>
    <p>Ce site n’utilise aucun cookie de suivi. Nous comptons seulement des nombres par jour (visites venues d’une publicité, pages lues, exemples ouverts, essais, commandes), sans savoir qui vous êtes et sans rien garder sur votre appareil. Les polices de caractères sont hébergées sur notre site : aucune demande n’est envoyée à Google pour les afficher.</p>
  </div>
</section>""")


PAGES["supprimer-compte.html"] = ("Supprimer mon compte — MAKCISS CAPITAL",
"Comment supprimer votre compte MAKCISS CAPITAL et vos données.",
f"""{tete("Supprimer mon compte", "Votre compte et vos données sont effacés sous 30 jours.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Depuis l’application ou le site</h2>
    <ol>
      <li>Connectez-vous à <a href="app.html#profil">votre compte MAKCISS CAPITAL</a>.</li>
      <li>Ouvrez « Moi », puis « Supprimer mon compte ».</li>
      <li>Confirmez. La date limite d’effacement s’affiche. Vous pouvez annuler avant cette date.</li>
    </ol>
    <h2>Vous ne pouvez plus vous connecter</h2>
    <p>Écrivez à <a href="mailto:{EMAIL}?subject=Supprimer%20mon%20compte">{EMAIL}</a> depuis l’email de votre compte.</p>
    <h2>Ce qui est effacé</h2>
    <p>Votre profil, vos coordonnées, votre photo, vos produits, vos vidéos, les photos de votre pièce d’identité et les fichiers envoyés dans vos messages. Votre compte est fermé pour toujours et rendu anonyme : une ligne technique sans votre nom ni votre email reste, car les factures et les commandes y sont rattachées.</p>
    <p>Votre site, votre boutique, votre agenda de rendez-vous et les photos envoyées pour vos créations sont aussi effacés. Téléchargez vos affiches et vos vidéos avant.</p>
    <h2>Ce qui est gardé</h2>
    <p>Les factures, les reçus de paiement, les photos de livraison et le mandat de facturation signé, pendant la durée légale. Le texte des messages déjà envoyés reste chez les personnes qui les ont reçus ; vos photos, vocaux et documents envoyés sont retirés. Notre registre protégé, qui sert à prouver les échanges en cas de fraude ou de litige, garde aussi ces messages, l’historique des commandes avec leur adresse, les moyens de paiement indiqués par le vendeur et celui de la vérification d’identité avec le nom vérifié, mais jamais les photos.</p>
    <p>Pour une création payée, nous gardons le contrat et le prix pendant la durée légale.</p>
  </div>
</section>""")


VIDES = ("produit.html", "boutique.html", "desinscription.html")


def main():
    # Ancienne adresse, dite dans des vidéos déjà publiées : elle mène à la nouvelle, avec le numéro
    (RACINE / "vu-sur-tiktok.html").write_text('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>MAKCISS CAPITAL</title><meta name="robots" content="noindex"><link rel="canonical" href="' + SITE + '/vu-en-video.html"><script src="assets/passage.js"></script><meta http-equiv="refresh" content="1;url=vu-en-video.html"></head><body><a href="vu-en-video.html">Vu en vidéo</a></body></html>\n', encoding="utf-8")
    for fichier, (titre, description, corps) in PAGES.items():
        html = page(fichier, titre, description, corps)
        if fichier == "404.html":
            html = html.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex">')
            html = html.replace('<head>', '<head>\n<base href="/">', 1)
        if fichier in ("accord.html", "reservation.html", "dette.html"):  # page privée, ouverte seulement par son lien
            html = html.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, nofollow">')
        if fichier in VIDES:  # vide sans numéro de produit ou de boutique : Google ne doit pas la proposer
            html = html.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">')
        (RACINE / fichier).write_text(html, encoding="utf-8")
    pages_publiques = [f for f in PAGES if f not in ("404.html", "accord.html", "reservation.html", "dette.html", *VIDES)]
    (RACINE / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
        f'  <url><loc>{SITE}/{"" if f == "index.html" else f}</loc></url>\n' for f in pages_publiques) + '</urlset>\n', encoding="utf-8")
    # Robots qui aspirent les pages pour entraîner des IA : refusés. Les moteurs de recherche restent les bienvenus.
    ROBOTS_IA = ("GPTBot", "CCBot", "Google-Extended", "Applebot-Extended", "ClaudeBot", "anthropic-ai", "Bytespider", "meta-externalagent", "Amazonbot", "cohere-ai", "Diffbot", "omgili")
    (RACINE / "robots.txt").write_text("".join(f"User-agent: {r}\n" for r in ROBOTS_IA) + f"Disallow: /\n\nUser-agent: *\nDisallow: /app.html\nAllow: /data/modeles.json\nDisallow: /data/\nDisallow: /agents/\nSitemap: {SITE}/sitemap.xml\nSitemap: {SITE}/sitemap-produits.xml\nSitemap: {SITE}/sitemap-marches.xml\nSitemap: {SITE}/sitemap-metiers.xml\nSitemap: {SITE}/sitemap-partenaires.xml\nSitemap: {SITE}/sitemap-clients.xml\nSitemap: {SITE}/sitemap-boutiques.xml\n", encoding="utf-8")
    (RACINE / "assets" / "logo.svg").write_text(
        LOGO.replace('<svg viewBox', '<svg xmlns="http://www.w3.org/2000/svg" viewBox').replace(' aria-hidden="true"', ''),
        encoding="utf-8")
    # Pictogrammes des catégories, partagés avec l'application (source unique).
    import json as _json
    (RACINE / "assets" / "categories.js").write_text(
        "// Généré par scripts/build_site.py : ne pas modifier à la main.\nwindow.MAK_CATEGORIES = "
        + _json.dumps([[nom, court, '<g transform="translate(8 8) scale(1.5)" fill="none" stroke="#1B2150" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'
                       + ICONES_PRO[ICO_CATEGORIE.get(court, "boite")] + '"/></g>'] for nom, court, svg in CATEGORIES_PICTOS], ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"{len(PAGES)} pages écrites")


if __name__ == "__main__":
    main()
