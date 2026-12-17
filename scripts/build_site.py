"""Génère les pages HTML du site MAKCISS CAPITAL (en-tête et pied communs).
Usage : python3 scripts/build_site.py   (écrit les fichiers .html à la racine)
"""
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
FORM = "https://mak22.app.n8n.cloud/form/makciss-demande"
EMAIL = "makancissoko999@gmail.com"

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


# ---------- Gabarit ----------
NAV = [
    ("index.html", "Accueil"),
    ("marche.html", "Le marché"),
    ("radar.html", "Radar"),
    ("actualites.html", "Actualités"),
    ("vendre.html", "Vendre"),
    ("acheter.html", "Acheter"),
    ("academie.html", "Académie"),
]

def page(fichier, titre, description, corps):
    liens = "\n".join(
        f'      <a href="{f}"{" aria-current=\"page\"" if f == fichier else ""}>{t}</a>' for f, t in NAV
    )
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titre}</title>
<meta name="description" content="{description}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0E1638">
<link rel="icon" href="assets/logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<a class="lien-evitement" href="#principal">Aller au contenu</a>
<header class="entete">
  <div class="contenu">
    <a class="logo" href="index.html">{LOGO}<span>MAKCISS CAPITAL</span></a>
    <button class="menu-bouton" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav class="nav" id="nav" aria-label="Navigation principale">
{liens}
      <a class="nav-action" href="{FORM}">Déposer une demande</a>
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
        <p>Un marché mondial sans stock. Nous réunissons ceux qui vendent et ceux qui cherchent, avec une vérification humaine à chaque étape.</p>
      </div>
      <div>
        <h2>Le marché</h2>
        <ul>
          <li><a href="acheter.html">Acheter</a></li>
          <li><a href="vendre.html">Vendre</a></li>
          <li><a href="radar.html">Radar des besoins</a></li>
          <li><a href="actualites.html">Actualités</a></li>
          <li><a href="outils.html">Convertisseur de devises</a></li>
          <li><a href="marche.html">Toutes les branches</a></li>
        </ul>
      </div>
      <div>
        <h2>MAKCISS CAPITAL</h2>
        <ul>
          <li><a href="a-propos.html">À propos</a></li>
          <li><a href="systeme.html">Système en direct</a></li>
          <li><a href="academie.html">Académie</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </div>
      <div>
        <h2>Informations</h2>
        <ul>
          <li><a href="mentions-legales.html">Mentions légales</a></li>
          <li><a href="confidentialite.html">Confidentialité</a></li>
        </ul>
      </div>
    </div>
    <div class="pied-bas">
      <span>© 2026 MAKCISS CAPITAL</span>
      <a class="pouls" href="systeme.html" id="pouls">Agents en service</a>
      <span>Ce site n’utilise aucun cookie de suivi.</span>
    </div>
  </div>
</footer>
<script src="assets/site.js" defer></script>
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
      <a class="bouton bouton-plein" href="{FORM}">Déposer une demande</a>
    </div>"""

def appel(titre, texte):
    return f"""<section class="section">
  <div class="contenu">
    <div class="appel">
      <div><h2>{titre}</h2><p>{texte}</p></div>
      <div class="boutons"><a class="bouton bouton-plein" href="{FORM}">Déposer une demande</a></div>
    </div>
  </div>
</section>"""

BRANCHES = [
    ("vendeurs", "Vendeurs partenaires", "Vous avez des produits mais pas assez de clients. Nous les présentons aux acheteurs qui les cherchent.", "construction", "En construction", "vendre.html", "Devenir partenaire"),
    ("radar", "Radar des besoins", "Des agents relèvent les besoins d’achat publiés en Europe et dans les projets financés par la Banque mondiale, dont l’Afrique.", "service", "En service", "radar.html", "Voir le Radar"),
    ("affiliation", "Sélection affiliée", "Des produits choisis chez des marchands reconnus. Les liens d’affiliation seront toujours signalés.", "construction", "En préparation", "marche.html#selection", "En savoir plus"),
    ("publicite", "Publicité des produits", "Des vidéos et des textes pour TikTok, Instagram, YouTube et Pinterest, validés avant chaque publication.", "construction", "En préparation", "marche.html#publicite", "En savoir plus"),
    ("actualites", "Actualités vérifiées", "Les derniers titres de sources officielles (ONU, OMC), chacun avec son lien d’origine.", "service", "En service", "actualites.html", "Lire les actualités"),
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

PAGES["index.html"] = ("MAKCISS CAPITAL — le marché mondial sans stock",
"MAKCISS CAPITAL réunit vendeurs et acheteurs du monde entier, sans stock, avec une vérification humaine avant chaque mise en relation.",
f"""<section class="heros">
  <div class="contenu">
    <div>
      <h1>Vous vendez. Quelqu’un, quelque part, vous cherche.</h1>
      <p class="chapeau">MAKCISS CAPITAL est un marché mondial sans stock. Nous trouvons les acheteurs, nous vérifions les vendeurs, puis nous les mettons en relation.</p>
      <div class="boutons">
        <a class="bouton bouton-plein" href="{FORM}">Je veux acheter</a>
        <a class="bouton bouton-ligne" href="{FORM}">Je veux vendre</a>
      </div>
      <p class="petit">Déposer une demande est gratuit. Chaque demande est relue par une personne.</p>
    </div>
    <aside class="panneau" aria-labelledby="titre-panneau">
      <div class="panneau-haut">
        {RADAR}
        <div>
          <p class="chiffre" id="radar-chiffre">…</p>
          <p id="titre-panneau">besoins d’achat publics relevés cette semaine par notre agent Radar</p>
        </div>
      </div>
      <ul class="flux" id="radar-flux"></ul>
      <p class="panneau-bas"><span id="radar-maj"></span> Source : Journal officiel de l’Union européenne (TED). <a href="radar.html">Voir tous les besoins</a></p>
    </aside>
  </div>
</section>
<div class="motif" aria-hidden="true"></div>

<section class="section section-claire">
  <div class="contenu">
    <div class="tete-section">
      <h2>Comment ça marche</h2>
      <p>Trois étapes, et une personne qui vérifie à chacune d’elles.</p>
    </div>
    <ol class="etapes">
      <li><h3>Vous déposez votre demande</h3><p>Ce que vous vendez ou cherchez, la quantité, le prix, les pays de livraison. En français, anglais ou espagnol.</p></li>
      <li><h3>Nous vérifions et cherchons</h3><p>Nous contrôlons la demande, puis nous cherchons l’acheteur ou le vendeur qui correspond.</p></li>
      <li><h3>Nous vous mettons en relation</h3><p>Seulement après accord des deux côtés. Le paiement et la livraison se font directement entre vous.</p></li>
    </ol>
  </div>
</section>

<section class="section">
  <div class="contenu">
    <div class="tete-section">
      <h2>Un seul marché, plusieurs branches</h2>
      <p>Chaque branche a une seule mission. Toutes partagent le même registre et les mêmes règles.</p>
    </div>
    <div class="branches">
      {cartes_branches()}
    </div>
  </div>
</section>

<section class="section section-claire">
  <div class="contenu duo">
    <div>{ETALS}</div>
    <div class="duo-texte">
      <h2>Vous avez les produits. Nous amenons les clients.</h2>
      <p>Fabricants, grossistes, artisans, commerçants : vous gardez votre stock et votre livraison. Nous présentons vos produits aux acheteurs qui en ont besoin, dans tous les pays où vous livrez.</p>
      <p>Notre commission est fixée par un accord signé avant la première mise en relation, et elle n’est due que sur les ventes réellement payées.</p>
      <div class="boutons"><a class="bouton bouton-indigo" href="vendre.html">Devenir vendeur partenaire</a></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="contenu">
    <div class="tete-section">
      <h2>Ce qui bouge dans le commerce mondial</h2>
      <p>Les derniers titres de sources officielles, relevés automatiquement. <a href="actualites.html">Toutes les actualités</a></p>
    </div>
    <ul class="articles" id="actu-liste" data-max="4"></ul>
  </div>
</section>

<section class="section section-claire">
  <div class="contenu">
    <div class="tete-section"><h2>Nos règles</h2></div>
    <ul class="principes">
      <li><strong>Une personne décide</strong><span>Aucune mise en relation, aucune publication, aucun paiement sans validation humaine.</span></li>
      <li><strong>Pas de stock, pas d’argent retenu</strong><span>Nous ne gardons jamais l’argent des clients. Le paiement se fait entre acheteur et vendeur.</span></li>
      <li><strong>Seulement le vrai</strong><span>Aucun faux avis, faux stock ou faux compte à rebours. Ce qui n’est pas vérifié n’est pas annoncé.</span></li>
      <li><strong>Vos données protégées</strong><span>Elles servent uniquement à traiter votre demande. Vous pouvez les faire supprimer à tout moment.</span></li>
    </ul>
  </div>
</section>

<section class="section">
  <div class="contenu duo">
    <div class="duo-texte">
      <h2>Comparez les prix d’un pays à l’autre</h2>
      <p>Euro, franc CFA, dollar, yuan et plus de 30 devises, aux taux de référence de la Banque centrale européenne mis à jour automatiquement.</p>
      <div class="boutons"><a class="bouton bouton-indigo" href="outils.html">Ouvrir le convertisseur</a></div>
    </div>
    <div>{icone_grand("devises")}</div>
  </div>
</section>

<section class="section section-safran">
  <div class="contenu duo">
    <div class="duo-texte">
      <h2>L’Académie apprend de chaque vente</h2>
      <p>Chaque semaine, l’Académie étudie les résultats réels du marché : ce qui se vend, où, à quel prix. Elle propose des améliorations, sans rien changer seule, et ne travaille qu’avec des chiffres vérifiés.</p>
      <div class="boutons"><a class="bouton bouton-indigo" href="academie.html">Découvrir l’Académie</a></div>
    </div>
    <div>{ARBRE}</div>
  </div>
</section>

{appel("Prêt à trouver votre acheteur ou votre fournisseur ?", "Déposez votre demande en deux minutes. Nous revenons vers vous après vérification.")}""")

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
      <details><summary>Est-ce payant pour l’acheteur ?</summary><p>Déposer une demande est gratuit. Notre commission est payée par le vendeur, selon un accord signé avec lui.</p></details>
      <details><summary>À qui est-ce que je paie ?</summary><p>Directement au vendeur, ou par un prestataire de paiement réglementé. MAKCISS CAPITAL ne détient jamais votre argent.</p></details>
      <details><summary>Combien de temps faut-il ?</summary><p>Cela dépend du produit et du pays. Nous vous informons après la relecture de votre demande.</p></details>
      <details><summary>Mes coordonnées sont-elles transmises ?</summary><p>Seulement au vendeur retenu, et seulement avec votre accord, au moment de la mise en relation.</p></details>
    </div>
  </div>
</section>
{appel("Votre besoin, en deux minutes", "Formulaire en français, anglais et espagnol.")}""")

PAGES["vendre.html"] = ("Vendre — MAKCISS CAPITAL",
"Devenez vendeur partenaire : vous gardez votre stock, nous vous amenons des acheteurs du monde entier, contre une commission sur les ventes réelles.",
f"""{tete("Vendez plus loin, sans changer votre façon de travailler", "Vous gardez votre stock, vos prix et votre livraison. Nous présentons vos produits aux acheteurs qui les cherchent.", BOUTONS_DEMANDE)}
<section class="section section-claire">
  <div class="contenu duo">
    <div>{ETALS}</div>
    <div class="duo-texte">
      <h2>Pour qui ?</h2>
      <p>Fabricants, usines, grossistes, artisans, coopératives et commerçants qui ont des produits physiques, légaux, disponibles, et qui peuvent livrer.</p>
      <p>Vous choisissez vous-même les pays où vous livrez. Nous ne vous proposons que des acheteurs dans ces pays.</p>
    </div>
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
      <p>Elle est fixée dans l’accord signé avec vous, avant la première mise en relation. Elle n’est due que sur les ventes réellement payées, après retours et remboursements.</p>
      <p>Pas de frais d’inscription, pas d’abonnement.</p>
      <div class="encadre">Nous ne transmettons jamais vos coordonnées à un acheteur sans accord signé.</div>
    </div>
    <div class="questions">
      <h2 style="margin-bottom:1rem">Questions fréquentes</h2>
      <details><summary>Dois-je changer mes prix ?</summary><p>Non. Vous fixez vos prix. Nous vous signalons seulement s’ils sont éloignés de ce que les acheteurs proposent.</p></details>
      <details><summary>Qui livre ?</summary><p>Vous, ou votre transporteur habituel. Vous indiquez vos délais et vos coûts de livraison.</p></details>
      <details><summary>Quels produits sont refusés ?</summary><p>Les produits illégaux, contrefaits, dangereux ou dont l’origine ne peut pas être prouvée.</p></details>
      <details><summary>Mes produits seront-ils publiés sur les réseaux ?</summary><p>Seulement si vous l’acceptez. Chaque publication est validée avant de sortir.</p></details>
    </div>
  </div>
</section>
{appel("Présentez vos produits", "Choisissez « Vendeur » dans le formulaire.")}""")

PAGES["radar.html"] = ("Radar des besoins d’achat — MAKCISS CAPITAL",
"Les besoins d’achat publiés en Europe et dans les projets financés par la Banque mondiale, relevés automatiquement par nos agents.",
f"""{tete("Radar des besoins d’achat", "Nos agents relèvent les besoins d’achat publiés par des acheteurs publics en Europe et dans les projets financés par la Banque mondiale, dont l’Afrique. Chaque ligne renvoie à l’avis officiel.")}
<section class="section">
  <div class="contenu">
    <div class="onglets" role="tablist" aria-label="Zones du Radar">
      <button type="button" role="tab" aria-selected="true" data-onglet="europe">Europe</button>
      <button type="button" role="tab" aria-selected="false" data-onglet="monde">Monde et Afrique</button>
    </div>
    <div data-panneau="europe">
      <form class="filtres" role="search" onsubmit="return false">
        <label>Pays de l’acheteur<select id="filtre-pays"><option value="">Tous les pays</option></select></label>
        <label>Mot-clé<input id="filtre-texte" type="search" placeholder="Ex. véhicules, textile, ordinateurs"></label>
      </form>
      <p class="radar-etat" id="radar-etat" aria-live="polite">Chargement du Radar…</p>
      <ul class="appels" id="radar-liste"></ul>
      <p style="margin-top:1rem;color:var(--gris);font-size:.92rem">Source : TED, Tenders Electronic Daily, © Union européenne.</p>
    </div>
    <div data-panneau="monde" hidden>
      <form class="filtres" onsubmit="return false">
        <label>Catégorie<select id="monde-cat"><option value="">Toutes</option><option>Fournitures</option><option>Travaux</option><option>Conseil</option><option>Autres services</option></select></label>
      </form>
      <p class="radar-etat" id="monde-etat" aria-live="polite">Chargement du Radar Monde…</p>
      <ul class="appels" id="monde-liste"></ul>
      <p style="margin-top:1rem;color:var(--gris);font-size:.92rem">Source : Banque mondiale, avis de passation de marchés des projets qu’elle finance.</p>
    </div>
    <div class="encadre" style="margin-top:2rem">Vous fournissez l’un de ces produits ? <a href="{FORM}">Déposez une demande en tant que vendeur</a> : nous vous aidons à repérer les avis qui vous concernent. La réponse à un avis se fait toujours auprès de l’acheteur, selon ses règles.</div>
  </div>
</section>""")

PAGES["actualites.html"] = ("Actualités — MAKCISS CAPITAL",
"Les derniers titres de sources officielles sur le commerce et le développement, relevés automatiquement avec leur lien d’origine.",
f"""{tete("Actualités vérifiées", "Les derniers titres de sources officielles sur le commerce mondial et le développement, relevés toutes les 3 heures par notre agent. Nous ne réécrivons rien : chaque titre mène à l’article d’origine.")}
<section class="section">
  <div class="contenu">
    <p class="radar-etat" id="actu-etat" aria-live="polite">Chargement des actualités…</p>
    <ul class="articles" id="actu-liste" data-max="60"></ul>
    <p style="margin-top:1.5rem;color:var(--gris);font-size:.92rem">Sources : ONU Info et Organisation mondiale du commerce. Les titres de l’OMC sont publiés en anglais par leur source.</p>
  </div>
</section>""")

PAGES["outils.html"] = ("Convertisseur de devises — MAKCISS CAPITAL",
"Convertissez euros, francs CFA, dollars, yuans et plus de 30 devises avec les taux de référence de la Banque centrale européenne.",
f"""{tete("Convertisseur de devises", "Pour comparer un prix d’achat et un prix de vente entre deux pays. Taux de référence de la Banque centrale européenne, mis à jour automatiquement, et franc CFA à sa parité fixe.")}
<section class="section">
  <div class="contenu">
    <form class="outil" id="convertisseur" onsubmit="return false">
      <label style="margin-bottom:1rem">Montant<input id="conv-montant" type="text" inputmode="decimal" value="100"></label>
      <div class="outil-ligne">
        <label>De<select id="conv-de"></select></label>
        <button class="inverser" type="button" id="conv-inverser" aria-label="Inverser les devises">⇄</button>
        <label>Vers<select id="conv-vers"></select></label>
      </div>
      <p class="resultat" id="conv-resultat" aria-live="polite">Chargement des taux…</p>
      <p class="source" id="conv-source"></p>
    </form>
  </div>
</section>""")

PAGES["systeme.html"] = ("Système en direct — MAKCISS CAPITAL",
"L’état en direct des agents de MAKCISS CAPITAL : mission, rythme, dernier travail réussi.",
f"""{tete("Système en direct", "Chaque agent a une seule mission et travaille seul. Voici ce que chacun fait, à quel rythme, et quand il a réussi son dernier travail.")}
<section class="section">
  <div class="contenu">
    <ul class="agents" id="systeme-liste"></ul>
    <div class="encadre" style="margin-top:2rem;max-width:46rem">Les agents relèvent uniquement des données publiques. Aucun agent ne contacte quelqu’un, ne publie sur les réseaux ou ne touche à de l’argent : ces actions restent validées par une personne.</div>
  </div>
</section>""")

PAGES["marche.html"] = ("Le marché — MAKCISS CAPITAL",
"Les branches du marché MAKCISS CAPITAL : vendeurs partenaires, Radar, sélection affiliée, publicité, actualités vérifiées et studio jeunesse.",
f"""{tete("Le marché et ses branches", "Un seul tronc, plusieurs branches. Chacune a une mission précise, des limites claires, et passe par une validation humaine.")}
<section class="section">
  <div class="contenu">
    <div class="branches">
      {cartes_branches()}
    </div>
  </div>
</section>
<section class="section section-claire">
  <div class="contenu prose">
    <h2 id="selection">Sélection affiliée</h2>
    <p>Des produits choisis chez des marchands reconnus, d’abord en mode et accessoires. Le marchand encaisse, livre et gère les retours. Chaque lien d’affiliation est signalé clairement.</p>
    <h2 id="publicite">Publicité des produits</h2>
    <p>Pour chaque produit validé, nous préparons une vidéo courte et un texte adaptés à TikTok, Instagram, YouTube et Pinterest. Rien n’est publié sans accord du vendeur et validation finale.</p>
    <h2 id="actualites">Actualités vérifiées</h2>
    <p>Toutes les 3 heures, un agent relève les derniers titres de sources officielles et les affiche avec la source, la date et le lien d’origine. Il ne réécrit rien. <a href="actualites.html">Lire les actualités</a>.</p>
    <h2 id="studio">Studio jeunesse</h2>
    <p>Des séries animées originales pour les enfants, publiées à heure fixe chaque semaine, dans le respect des règles des plateformes pour les contenus jeunesse.</p>
    <h2>Comment les branches travaillent ensemble</h2>
    <p>Chaque branche est conduite par un agent qui n’a qu’une mission et des droits limités. Les agents ne communiquent pas entre eux : chacun dépose son travail dans un registre central unique, et le fondateur valide ce qui sort.</p>
  </div>
</section>
{appel("Une question sur une branche ?", "Écrivez-nous ou déposez directement votre demande.")}""")

PAGES["academie.html"] = ("Académie — MAKCISS CAPITAL",
"L’Académie MAKCISS CAPITAL apprend des résultats réels du marché et propose des améliorations, sans jamais inventer un chiffre.",
f"""{tete("L’Académie", "Le centre d’apprentissage du marché. Elle étudie ce qui marche vraiment et le transforme en améliorations.")}
<section class="section section-claire">
  <div class="contenu duo">
    <div>{ARBRE}</div>
    <div class="duo-texte">
      <h2>Apprendre du réel</h2>
      <p>Chaque semaine, l’Académie analyse les demandes reçues, les mises en relation et les ventes confirmées. Elle repère les produits recherchés, les pays actifs et les prix acceptés.</p>
      <p>Elle propose ensuite trois améliorations, chacune avec ses sources. Elle ne modifie rien seule.</p>
    </div>
  </div>
</section>
<section class="section">
  <div class="contenu">
    <div class="tete-section"><h2>Ce qu’elle étudie</h2></div>
    <ul class="principes">
      <li><strong>Les besoins</strong><span>Quels produits sont demandés, en quelle quantité, dans quels pays.</span></li>
      <li><strong>Les ventes</strong><span>Ce qui se vend réellement, et pourquoi certaines demandes n’aboutissent pas.</span></li>
      <li><strong>Les méthodes</strong><span>Les façons de présenter un produit et de trouver des clients, testées sur nos propres résultats.</span></li>
      <li><strong>La sécurité</strong><span>Les signaux de fraude, pour protéger acheteurs et vendeurs.</span></li>
    </ul>
    <div class="encadre" style="margin-top:2.5rem;max-width:44rem">L’Académie démarrera quand le marché aura assez de résultats réels à étudier. Aucun chiffre ne sera publié avant.</div>
  </div>
</section>""")

PAGES["a-propos.html"] = ("À propos — MAKCISS CAPITAL",
"MAKCISS CAPITAL : un tronc commun, plusieurs branches. Notre vision, nos règles et nos projets.",
f"""{tete("Un tronc commun, plusieurs branches", "MAKCISS CAPITAL est né d’une idée simple : beaucoup ont des produits sans clients, beaucoup cherchent sans trouver. Nous construisons le marché qui les réunit.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Notre vision</h2>
    <p>Un marché ouvert au monde entier, de l’Afrique à l’Europe, de l’Asie aux Amériques, où l’on peut vendre sans stock et acheter en confiance.</p>
    <p>Le système est organisé comme un arbre. Les racines sont nos règles. Le tronc est le moteur : un registre central et des agents qui ont chacun une seule mission. Les branches sont les services du marché. L’Académie fait grandir l’ensemble.</p>
    <h2>Nos règles</h2>
    <ul>
      <li>Le fondateur garde la décision finale. Aucune IA ne modifie seule les règles, ne dépense ni ne retire d’argent.</li>
      <li>Nous ne gardons jamais l’argent des clients.</li>
      <li>Ce qui n’est pas vérifié n’est pas annoncé comme fait.</li>
      <li>Un fraudeur est bloqué, les preuves sont conservées, et nous cessons de travailler avec lui.</li>
    </ul>
    <h2>Les autres projets du groupe</h2>
    <p><strong>1051 OS Enterprise</strong>, couche de coordination du groupe. <strong>MAXIS</strong>, mise en relation commerciale sans stock. Un <strong>projet agricole</strong> au Mali. <strong>MATA</strong>, système d’agents IA. <strong>MAK ONE</strong>, ambassadeur digital. <strong>MAK</strong>, marque de mode.</p>
  </div>
</section>
{appel("Travaillons ensemble", "Vendeur, acheteur ou partenaire : commencez par une demande.")}""")

PAGES["contact.html"] = ("Contact — MAKCISS CAPITAL",
"Contacter MAKCISS CAPITAL : déposer une demande, écrire par email.",
f"""{tete("Contact", "Le plus rapide pour une affaire : déposer une demande. Pour tout le reste, écrivez-nous.")}
<section class="section">
  <div class="contenu cartes-contact">
    <article class="branche">{icone("vendeurs")}<h3>Une affaire</h3><p>Acheter ou vendre : le formulaire nous donne tout ce qu’il faut pour vous répondre.</p><a class="lien" href="{FORM}">Déposer une demande</a></article>
    <article class="branche">{icone("actualites")}<h3>Par email</h3><p>Questions, partenariats, presse.</p><a class="lien" href="mailto:{EMAIL}">{EMAIL}</a></article>
    <article class="branche">{icone("academie")}<h3>Vos données</h3><p>Accès, correction ou suppression de vos données : écrivez-nous par email.</p><a class="lien" href="confidentialite.html">Politique de confidentialité</a></article>
  </div>
</section>""")

PAGES["mentions-legales.html"] = ("Mentions légales — MAKCISS CAPITAL",
"Mentions légales du site MAKCISS CAPITAL.",
f"""{tete("Mentions légales", "Informations sur l’éditeur et l’hébergement du site.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Éditeur</h2>
    <p>MAKCISS CAPITAL, nom commercial. Contact : <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
    <p>L’identité complète du titulaire, son adresse et son numéro d’identification fiscale seront publiés ici dès l’immatriculation de l’activité.</p>
    <h2>Hébergement</h2>
    <p>Site hébergé par GitHub Pages (GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis). Formulaire de demande opéré avec n8n.</p>
    <h2>Données publiques</h2>
    <p>Les informations du Radar proviennent de TED, Tenders Electronic Daily, © Union européenne, et renvoient aux avis officiels.</p>
    <h2>Propriété</h2>
    <p>Les textes, illustrations et le logo de ce site sont la propriété de MAKCISS CAPITAL, sauf mention contraire.</p>
  </div>
</section>""")

PAGES["confidentialite.html"] = ("Confidentialité — MAKCISS CAPITAL",
"Comment MAKCISS CAPITAL collecte et protège vos données.",
f"""{tete("Confidentialité", "Ce que nous collectons, pourquoi, combien de temps, et comment le faire supprimer.")}
<section class="section section-claire">
  <div class="contenu prose">
    <h2>Données collectées</h2>
    <p>Quand vous déposez une demande : nom, email, téléphone, pays, ville, langue, rôle (acheteur ou vendeur), produit, quantité, prix, devise et pays de livraison.</p>
    <h2>Pourquoi</h2>
    <p>Pour traiter votre demande et, après vérification manuelle et avec votre accord, vous mettre en relation avec un acheteur ou un vendeur. Base légale : votre consentement, donné dans le formulaire.</p>
    <h2>Durée de conservation</h2>
    <p>12 mois après votre dernière demande, puis suppression automatique.</p>
    <h2>Qui y a accès</h2>
    <p>MAKCISS CAPITAL uniquement. Vos coordonnées ne sont transmises qu’au partenaire retenu, au moment de la mise en relation et avec votre accord. Nous ne vendons aucune donnée.</p>
    <h2>Vos droits</h2>
    <p>Accès, correction, suppression, opposition : écrivez à <a href="mailto:{EMAIL}">{EMAIL}</a>. Vous pouvez aussi saisir l’autorité de protection des données de votre pays.</p>
    <h2>Cookies</h2>
    <p>Ce site n’utilise aucun cookie de suivi ni outil de mesure d’audience. Les polices de caractères sont chargées depuis Google Fonts.</p>
  </div>
</section>""")


def main():
    for fichier, (titre, description, corps) in PAGES.items():
        (RACINE / fichier).write_text(page(fichier, titre, description, corps), encoding="utf-8")
    (RACINE / "assets" / "logo.svg").write_text(
        LOGO.replace('<svg viewBox', '<svg xmlns="http://www.w3.org/2000/svg" viewBox').replace(' aria-hidden="true"', ''),
        encoding="utf-8")
    print(f"{len(PAGES)} pages écrites")


if __name__ == "__main__":
    main()
