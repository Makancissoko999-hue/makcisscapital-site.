"""Agent Pages Métiers : une page par métier et par langue, pour le commerçant qui cherche « página web para peluquería » sur Google.

Chaque page montre de vrais sites d'exemple de ce métier, ce que comprend chaque niveau, le prix, les limites, et ouvre l'essai de 7 jours.
Tout vient de data/modeles.json et de la table METIERS plus bas. Aucune promesse de visites ni de ventes.
Les pages vont dans /metiers/ ; plan du site : sitemap-metiers.xml. Lancé par scripts/construire.py, sans réseau.
"""
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_site as site

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "metiers"
LANGUES = ("fr", "es", "en")
PRIX = {k: int(re.search(r"site: \{[^}]*\b" + k + r": (\d+)", (RACINE / "assets/creations.js").read_text(encoding="utf-8"))[1]) for k in ("simple", "pro", "max")}
NOMS, FERMES = {}, []  # les noms choisis par le fondateur, et ce qu'il a retiré de la vente
try:  # le prix fixé par le fondateur dans l'application passe avant ; sans réseau, celui du code
    _r = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/idees_lecons", data=b"{}", headers={"apikey": "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", "Content-Type": "application/json", "User-Agent": "MAKCISS-pages-metiers"})
    with urllib.request.urlopen(_r, timeout=8) as _f:
        _d = json.load(_f)
    PRIX.update({k: int(v) for k, v in (_d.get("prix") or {}).get("site", {}).items() if k in PRIX})
    NOMS, FERMES = (_d.get("noms") or {}).get("site", {}), (_d.get("fermes") or {}).get("site", [])
except Exception as _x:
    print("Prix du code, base non lue :", type(_x).__name__)

# cle: (adresse, au pluriel ou nom dans la phrase, ce que le client de ce métier veut voir) en fr, es, en
METIERS = {
 "coiffure": (("site-salon-de-coiffure", "salon de coiffure", "Avant de venir, une cliente veut trois choses : voir vos coupes, connaître le prix et choisir son heure. Le site répond aux trois, même quand vous avez les mains occupées."),
              ("pagina-web-peluqueria", "peluquería", "Antes de venir, una clienta quiere tres cosas: ver tus cortes, saber el precio y elegir la hora. La web responde a las tres, aunque tengas las manos ocupadas."),
              ("hair-salon-website", "hair salon", "Before coming in, a customer wants three things: see your cuts, know the price and pick a time. The website answers all three, even when your hands are busy.")),
 "barbier": (("site-barbier", "barbier", "Un client qui veut une coupe ce soir ne téléphone pas à cinq barbiers. Il regarde qui a une heure libre, le prix, et il réserve."),
             ("pagina-web-barberia", "barbería", "Quien quiere cortarse el pelo hoy no llama a cinco barberías. Mira quién tiene hora libre, el precio, y reserva."),
             ("barber-shop-website", "barber shop", "Someone who wants a haircut tonight does not call five barbers. They check who has a free time, the price, and they book.")),
 "beaute": (("site-institut-de-beaute", "institut de beauté", "Vos soins ont des durées et des prix différents. Une liste claire évite les questions répétées, et la cliente choisit son soin et son heure sans vous déranger."),
            ("pagina-web-centro-de-belleza", "centro de belleza", "Tus tratamientos tienen duraciones y precios distintos. Una lista clara evita preguntas repetidas, y la clienta elige tratamiento y hora sin interrumpirte."),
            ("beauty-salon-website", "beauty salon", "Your treatments have different lengths and prices. A clear list saves repeated questions, and the customer picks a treatment and a time without interrupting you.")),
 "restaurant": (("site-restaurant", "restaurant", "Les gens regardent la carte avant de choisir où manger. Mettez vos plats, vos prix et vos horaires, et laissez-les demander une table au lieu d’appeler en plein service."),
                ("pagina-web-restaurante", "restaurante", "La gente mira la carta antes de elegir dónde comer. Pon tus platos, tus precios y tu horario, y deja que pidan mesa sin llamar en pleno servicio."),
                ("restaurant-website", "restaurant", "People look at the menu before choosing where to eat. Show your dishes, prices and hours, and let them ask for a table instead of calling during service.")),
 "pizzeria": (("site-pizzeria", "pizzeria", "Un vendredi soir, on cherche une pizza, un prix et un téléphone. Votre carte et le bouton d’appel sont sur la première page, sans fichier à ouvrir."),
              ("pagina-web-pizzeria", "pizzería", "Un viernes por la noche se busca una pizza, un precio y un teléfono. Tu carta y el botón de llamada están en la primera página, sin archivos que abrir."),
              ("pizzeria-website", "pizzeria", "On a Friday night people look for a pizza, a price and a phone number. Your menu and the call button are on the first page, with no file to open.")),
 "burger": (("site-burger", "restaurant de burgers", "Un burger se choisit avec les yeux. De grandes photos, la composition et le prix juste à côté, puis le plan pour venir."),
            ("pagina-web-hamburgueseria", "hamburguesería", "Una hamburguesa se elige con los ojos. Fotos grandes, los ingredientes y el precio al lado, y el mapa para llegar."),
            ("burger-restaurant-website", "burger restaurant", "A burger is chosen with the eyes. Large photos, what is in it and the price right beside it, then the map to get there.")),
 "cafe": (("site-cafe", "café", "On cherche un café ouvert, pas loin, avec quelque chose de bon à manger. Vos horaires, votre adresse et vos petits-déjeuners se voient en dix secondes."),
          ("pagina-web-cafeteria", "cafetería", "Se busca una cafetería abierta, cerca y con algo rico para comer. Tu horario, tu dirección y tus desayunos se ven en diez segundos."),
          ("coffee-shop-website", "coffee shop", "People look for a coffee shop that is open, nearby and has something good to eat. Your hours, address and breakfasts show in ten seconds.")),
 "boulangerie": (("site-boulangerie-patisserie", "boulangerie-pâtisserie", "Pour un gâteau d’anniversaire, le client veut voir vos créations et savoir comment commander. Montrez-les avec leur prix et recevez la demande sur votre téléphone."),
                 ("pagina-web-panaderia-pasteleria", "panadería y pastelería", "Para una tarta de cumpleaños, el cliente quiere ver tus creaciones y saber cómo encargarla. Muéstralas con su precio y recibe la solicitud en tu móvil."),
                 ("bakery-website", "bakery", "For a birthday cake, customers want to see your work and know how to order. Show it with prices and receive the request on your phone.")),
 "epicerie": (("site-epicerie", "épicerie", "Vos clients veulent savoir ce qui est arrivé et si vous êtes ouvert. L’annonce en haut du site se change en une minute : un nouveau fruit, une fermeture, une promotion."),
              ("pagina-web-fruteria-alimentacion", "frutería o tienda de alimentación", "Tus clientes quieren saber qué ha llegado y si estás abierto. El aviso de arriba se cambia en un minuto: una fruta nueva, un cierre, una oferta."),
              ("grocery-shop-website", "grocery shop", "Customers want to know what has just arrived and whether you are open. The notice at the top changes in a minute: a new fruit, a closing day, an offer.")),
 "vetements": (("site-boutique-de-vetements", "boutique de vêtements", "Une vitrine ne se voit que dans votre rue. Le site montre vos pièces, vos prix et vos horaires à ceux qui n’y passent jamais."),
               ("pagina-web-tienda-de-ropa", "tienda de ropa", "Un escaparate solo se ve en tu calle. La web enseña tus prendas, tus precios y tu horario a quienes nunca pasan por allí."),
               ("clothing-shop-website", "clothing shop", "A shop window is only seen on your street. The website shows your pieces, prices and hours to people who never walk past.")),
 "chaussures": (("site-magasin-de-chaussures", "magasin de chaussures", "« Vous avez ce modèle ? » Montrez vos paires et leurs prix, et laissez le client demander sa pointure sur WhatsApp avant de se déplacer."),
                ("pagina-web-zapateria", "zapatería", "«¿Tenéis este modelo?» Enseña tus zapatos y sus precios, y deja que el cliente pregunte su talla por WhatsApp antes de venir."),
                ("shoe-shop-website", "shoe shop", "“Do you have this style?” Show your shoes and prices, and let customers ask for their size on WhatsApp before they come.")),
 "bijoux": (("site-bijouterie", "bijouterie", "Un bijou est souvent un cadeau, choisi le soir à la maison. De belles photos, un prix clair et la carte cadeau aident à décider sans se tromper."),
            ("pagina-web-joyeria", "joyería", "Una joya suele ser un regalo que se elige en casa por la noche. Buenas fotos, un precio claro y la tarjeta regalo ayudan a decidir."),
            ("jewellery-shop-website", "jewellery shop", "Jewellery is often a gift, chosen at home in the evening. Good photos, a clear price and a gift card help people decide.")),
 "fleurs": (("site-fleuriste", "fleuriste", "On achète des fleurs pour une date précise. Montrez vos bouquets avec leur prix, dites jusqu’à quand commander, et recevez la demande avec le jour voulu."),
            ("pagina-web-floristeria", "floristería", "Las flores se compran para un día concreto. Enseña tus ramos con su precio, di hasta cuándo se puede encargar y recibe la solicitud con el día."),
            ("florist-website", "florist", "Flowers are bought for a set date. Show your bouquets with prices, say how late people can order, and receive the request with the day they need.")),
 "garage": (("site-garage-automobile", "garage automobile", "Un conducteur en panne veut savoir si vous faites sa réparation, à partir de quel prix et quand il peut venir. Il prend rendez-vous, et vous gardez les mains dans le moteur."),
            ("pagina-web-taller-mecanico", "taller mecánico", "Un conductor con una avería quiere saber si haces esa reparación, desde qué precio y cuándo puede ir. Pide cita y tú sigues trabajando."),
            ("car-repair-garage-website", "car repair garage", "A driver with a problem wants to know if you do that repair, from what price and when to come. They book, and you keep working.")),
 "telephones": (("site-reparation-de-telephones", "atelier de réparation de téléphones", "Un écran cassé, c’est urgent. Le prix par réparation et votre adresse, affichés clairement, valent mieux que dix messages par jour."),
                ("pagina-web-reparacion-de-moviles", "taller de reparación de móviles", "Una pantalla rota es urgente. El precio de cada reparación y tu dirección, bien claros, valen más que diez mensajes al día."),
                ("phone-repair-shop-website", "phone repair shop", "A broken screen is urgent. A clear price per repair and your address are worth more than ten messages a day.")),
 "renovation": (("site-entreprise-de-renovation", "entreprise de rénovation", "Avant de confier sa maison, on veut voir des chantiers finis. Mettez vos photos avant et après, vos services, et recevez les demandes de devis au même endroit."),
                ("pagina-web-reformas-albanileria", "empresa de reformas", "Antes de confiar su casa, la gente quiere ver obras terminadas. Pon tus fotos de antes y después, tus servicios, y recibe las solicitudes en un solo sitio."),
                ("renovation-company-website", "renovation company", "Before trusting you with their home, people want to see finished work. Add your before and after photos, your services, and get requests in one place.")),
 "plombier": (("site-plombier", "plombier", "Quand l’eau coule, personne ne lit de longs textes. Le bouton d’appel est en haut, vos services et vos prix de départ juste dessous."),
              ("pagina-web-fontanero", "fontanero", "Cuando hay una fuga, nadie lee textos largos. El botón de llamada está arriba, y tus servicios y precios de partida justo debajo."),
              ("plumber-website", "plumber", "When water is leaking, nobody reads long texts. The call button is at the top, with your services and starting prices right below.")),
 "menuiserie": (("site-menuisier", "menuisier", "Une cuisine ou un placard sur mesure se décide sur photo. Montrez vos réalisations, expliquez ce que vous faites et laissez le client décrire son projet."),
                ("pagina-web-carpinteria", "carpintería", "Una cocina o un armario a medida se decide con fotos. Enseña tus trabajos, explica lo que haces y deja que el cliente describa su proyecto."),
                ("carpenter-website", "carpenter", "A fitted kitchen or wardrobe is decided on photos. Show your work, explain what you do and let customers describe their project.")),
 "menage": (("site-entreprise-de-nettoyage", "entreprise de nettoyage", "Le client ouvre sa porte à quelqu’un qu’il ne connaît pas. Dites qui vous êtes, ce qui est compris et combien ça coûte : c’est ce qui met en confiance."),
            ("pagina-web-empresa-de-limpieza", "empresa de limpieza", "El cliente abre su puerta a alguien que no conoce. Di quién eres, qué está incluido y cuánto cuesta: eso da confianza."),
            ("cleaning-company-website", "cleaning company", "Customers open their door to someone they do not know. Say who you are, what is included and what it costs: that builds trust.")),
 "sport": (("site-salle-de-sport", "salle de sport", "Avant de s’inscrire, on regarde les horaires, les cours et le tarif. Affichez tout, et proposez de réserver une première séance."),
           ("pagina-web-gimnasio", "gimnasio", "Antes de apuntarse, la gente mira el horario, las clases y la tarifa. Muéstralo todo y ofrece reservar una primera sesión."),
           ("gym-website", "gym", "Before joining, people check the hours, the classes and the price. Show it all, and offer to book a first session.")),
 "immobilier": (("site-agence-immobiliere", "agence immobilière", "Un propriétaire choisit son agence sur sa clarté. Présentez vos services, vos honoraires et votre quartier, et recevez les demandes de visite."),
                ("pagina-web-inmobiliaria", "inmobiliaria", "Un propietario elige su agencia por su claridad. Presenta tus servicios, tus honorarios y tu zona, y recibe las solicitudes de visita."),
                ("estate-agency-website", "estate agency", "Owners choose an agency for its clarity. Present your services, fees and area, and receive viewing requests.")),
 "jardin": (("site-jardinier", "jardinier", "Au printemps, tout le monde appelle en même temps. Vos services, vos prix de départ et vos jours libres répondent à votre place."),
            ("pagina-web-jardinero", "jardinero", "En primavera todos llaman a la vez. Tus servicios, tus precios de partida y tus días libres responden por ti."),
            ("gardener-website", "gardener", "In spring everyone calls at once. Your services, starting prices and free days answer for you.")),
 "animaux": (("site-toilettage-animalerie", "salon de toilettage ou animalerie", "Le prix du toilettage dépend de la taille du chien. Un tableau simple évite les surprises, et le maître réserve l’heure qui lui va."),
             ("pagina-web-peluqueria-canina", "peluquería canina o tienda de mascotas", "El precio depende del tamaño del perro. Una tabla sencilla evita sorpresas, y el dueño reserva la hora que le va bien."),
             ("pet-grooming-website", "pet shop or grooming salon", "Grooming prices depend on the size of the dog. A simple list avoids surprises, and the owner books a time that suits them.")),
 "deco": (("site-magasin-de-meubles-decoration", "magasin de meubles et décoration", "On mesure, on compare, on hésite, puis on revient. Vos meubles avec leur prix et vos horaires restent sous les yeux du client entre deux visites."),
          ("pagina-web-tienda-de-muebles", "tienda de muebles y decoración", "Se mide, se compara, se duda y se vuelve. Tus muebles con su precio y tu horario siguen a la vista del cliente entre una visita y otra."),
          ("furniture-shop-website", "furniture and decor shop", "People measure, compare, hesitate, then come back. Your furniture, prices and hours stay in front of them between visits.")),
}
T = {
 "fr": dict(titre="Site internet pour {n} : essai gratuit 7 jours", h1="Un site pour {n}, prêt aujourd’hui", essai="Essayer 7 jours, gratuit", voir="Ouvrir un site d’exemple", sous="Sans carte bancaire. L’essai s’arrête tout seul.",
   desc="Un site pour {n} avec vos services, vos prix, vos horaires et la réservation. Essai gratuit 7 jours, sans carte. Dès {p} €.", exemples="Trois idées de sites pour votre métier", exp="Les commerces sont imaginaires et les images sont créées par IA. Vous mettez votre nom, vos prix et vos photos.", ex="Voir ce site",
   deja="Déjà écrit pour vous, à garder ou à changer", dejap="Votre site s’ouvre avec ces services. Vous corrigez les noms et les prix, ou vous photographiez votre liste de prix : elle se remplit, et vous relisez.",
   prix="Trois niveaux, un seul paiement", prixp="12 mois en ligne compris. Rien ne se renouvelle tout seul.", niv=(("Simple", "Une page : services, prix, horaires, appel, WhatsApp et plan."), ("Pro", "Tout Simple, plus la réservation avec les heures libres, trois langues et vos visites."), ("Pro Max", "Tout Pro, plus plusieurs pages, les commandes, la galerie et les cartes cadeaux avec code.")),
   comment="Comment ça se passe", pas=(("Vous donnez votre nom et votre téléphone", "Le site est en ligne tout de suite, à une adresse makcisscapital.com."), ("Vous l’essayez 7 jours", "Changez les textes, les prix et les photos depuis votre téléphone. Montrez-le à vos clients."), ("Vous décidez", "Il vous plaît : vous payez une fois et il reste en ligne. Sinon, vous ne faites rien et il s’arrête.")),
   q="Ce qu’il faut savoir avant", faq=(("Qui remplit le site ?", "Vous, depuis votre téléphone. Les textes et les photos d’exemple sont déjà là : vous changez ce qui ne vous ressemble pas. C’est pour cela qu’il coûte moins cher qu’un site fait entièrement par quelqu’un d’autre."), ("Quelle est l’adresse du site ?", "Une adresse makcisscapital.com avec le nom de votre commerce. Une adresse à vous, comme moncommerce.com, n’est pas comprise."), ("Que se passe-t-il après 12 mois ?", "Nous vous proposons de continuer, et vous décidez. Vous pouvez aussi télécharger votre site complet et le mettre où vous voulez."), ("Allez-vous m’apporter des clients ?", "Nous ne promettons ni visites ni ventes. Le site vous donne une adresse claire à partager : sur WhatsApp, sur vos réseaux, et avec un QR code sur votre porte.")),
   autres="Les autres métiers", tous="Tous les métiers", hub="Un site pour votre métier", hubp="Choisissez votre métier. Vous voyez de vrais exemples et vous essayez 7 jours, gratuit.", aussi="Il vous faut aussi une vidéo ou une affiche ?", aussil="Voir toutes les créations"),
 "es": dict(titre="Página web para {n}: prueba gratis 7 días", h1="Una web para {n}, lista hoy", essai="Probar 7 días, gratis", voir="Abrir una web de ejemplo", sous="Sin tarjeta. La prueba se para sola.",
   desc="Una web para {n} con tus servicios, precios, horario y reservas. Prueba gratis 7 días, sin tarjeta. Desde {p} €.", exemples="Tres ideas de webs para tu oficio", exp="Los negocios son imaginarios y las imágenes están creadas con IA. Tú pones tu nombre, tus precios y tus fotos.", ex="Ver esta web",
   deja="Ya escrito para ti, para dejarlo o cambiarlo", dejap="Tu web se abre con estos servicios. Corriges los nombres y los precios, o haces una foto a tu lista de precios: se rellena sola y tú la revisas.",
   prix="Tres niveles, un solo pago", prixp="12 meses en línea incluidos. Nada se renueva solo.", niv=(("Simple", "Una página: servicios, precios, horario, llamada, WhatsApp y mapa."), ("Pro", "Todo Simple, más la reserva con horas libres, tres idiomas y tus visitas."), ("Pro Max", "Todo Pro, más varias páginas, los pedidos, la galería y las tarjetas regalo con código.")),
   comment="Cómo funciona", pas=(("Das tu nombre y tu teléfono", "La web está en línea al momento, en una dirección de makcisscapital.com."), ("La pruebas 7 días", "Cambia los textos, los precios y las fotos desde el móvil. Enséñasela a tus clientes."), ("Tú decides", "Si te gusta, pagas una vez y sigue en línea. Si no, no haces nada y se para.")),
   q="Lo que conviene saber antes", faq=(("¿Quién rellena la web?", "Tú, desde el móvil. Los textos y las fotos de ejemplo ya están: cambias lo que no encaja contigo. Por eso cuesta menos que una web hecha entera por otra persona."), ("¿Cuál es la dirección de la web?", "Una dirección de makcisscapital.com con el nombre de tu negocio. Un dominio propio, como minegocio.com, no está incluido."), ("¿Qué pasa después de 12 meses?", "Te proponemos continuar y tú decides. También puedes descargar tu web completa y ponerla donde quieras."), ("¿Me vais a traer clientes?", "No prometemos visitas ni ventas. La web te da una dirección clara para compartir: por WhatsApp, en tus redes y con un código QR en tu puerta.")),
   autres="Otros oficios", tous="Todos los oficios", hub="Una web para tu oficio", hubp="Elige tu oficio. Ves ejemplos de verdad y pruebas 7 días, gratis.", aussi="¿Necesitas también un vídeo o un cartel?", aussil="Ver todas las creaciones"),
 "en": dict(titre="{n} website: free 7-day trial", h1="Your {n} website, ready today", essai="Try it for 7 days, free", voir="Open a sample website", sous="No card needed. The trial stops by itself.",
   desc="Your {n} website with services, prices, opening hours and booking. Free 7-day trial, no card. From €{p}.", exemples="Three website ideas for your trade", exp="The businesses are imaginary and the images are made with AI. You add your name, prices and photos.", ex="See this website",
   deja="Already written for you, to keep or change", dejap="Your website opens with these services. You correct the names and prices, or take a photo of your price list: it fills itself in, and you check it.",
   prix="Three levels, one payment", prixp="12 months online included. Nothing renews by itself.", niv=(("Simple", "One page: services, prices, hours, call, WhatsApp and map."), ("Pro", "All of Simple, plus booking with free times, three languages and your visits."), ("Pro Max", "All of Pro, plus several pages, orders, a gallery and gift cards with a code.")),
   comment="How it works", pas=(("You give your name and phone number", "The website is online right away, at a makcisscapital.com address."), ("You try it for 7 days", "Change the texts, prices and photos from your phone. Show it to your customers."), ("You decide", "If you like it, you pay once and it stays online. If not, you do nothing and it stops.")),
   q="Good to know first", faq=(("Who fills in the website?", "You do, from your phone. Sample texts and photos are already there: you change what does not fit. That is why it costs less than a website made entirely by someone else."), ("What is the website address?", "A makcisscapital.com address with your business name. A domain of your own, such as mybusiness.com, is not included."), ("What happens after 12 months?", "We offer to continue, and you decide. You can also download your complete website and host it wherever you like."), ("Will you bring me customers?", "We do not promise visits or sales. The website gives you a clear address to share: on WhatsApp, on your social pages, and with a QR code on your door.")),
   autres="Other trades", tous="All trades", hub="A website for your trade", hubp="Pick your trade. See real examples and try it for 7 days, free.", aussi="Need a video or a poster too?", aussil="See all creations"),
}
HUB = {"fr": "index", "es": "webs-por-oficio", "en": "websites-by-trade"}
e = html.escape


def majuscule(x):
    return x[0].upper() + x[1:]


def euros(n, l):
    return f"€{n}" if l == "en" else f"{n} €"


def offres(l):  # les trois niveaux, avec le nom choisi par le fondateur, sans ceux qu'il a retirés de la vente
    return [(k, e((NOMS.get(k) or {}).get(l) or (NOMS.get(k) or {}).get("fr") or a), b) for k, (a, b) in zip(PRIX, T[l]["niv"]) if k not in FERMES or len(FERMES) >= len(PRIX)]


def forme(cle):  # le même calcul que forme() dans assets/creations.js : seules ces idées sont vendues en site
    k = cle.rfind("-")
    return ("affiche", "video", "site")[(int(cle[k + 1:]) + sum(map(ord, cle[:k]))) % 3]


def adresse(cle, l):
    return f"metiers/{METIERS[cle][LANGUES.index(l)][0]}.html"


def finir(fichier, l, jumelles, titre, desc, corps, donnees, image=None):
    h = site.page("services.html", e(titre) + " — MAKCISS CAPITAL", e(desc), corps)
    h = re.sub(r'<script src="assets/min/creations\.[^"]+" defer></script>', "", h)
    h = h.replace("<head>", '<head>\n<base href="/">', 1).replace('<html lang="fr">', f'<html lang="{l}" data-langue="{l}">', 1)
    h = h.replace(f"{site.SITE}/services.html", f"{site.SITE}/{fichier}").replace('href="#principal"', f'href="{fichier}#principal"').replace(' aria-current="page"', "")
    if image:
        h = h.replace(f"{site.SITE}/assets/partage-2.png", f"{site.SITE}/{image}")
    autres = "".join(f'<link rel="alternate" hreflang="{x}" href="{site.SITE}/{u}">\n' for x, u in jumelles.items())
    h = h.replace("</head>", autres + '<script type="application/ld+json">' + json.dumps(donnees, ensure_ascii=False).replace("<", "\\u003c") + "</script>\n</head>", 1)
    (RACINE / fichier).write_text(h, encoding="utf-8")
    return fichier


def liens_metiers(M, l, sauf=None):
    return '<ul class="pgm-metiers">' + "".join(f'<li><a href="{adresse(m["cle"], l)}"><img src="modeles/{m["idees"][0]["cle"]}-p.webp" alt="" loading="lazy" width="72" height="72"><span>{e(m["noms"][l])}</span></a></li>' for m in M if m["cle"] != sauf) + "</ul>"


# Le classeur « Cuisine rentable » : proposé aux métiers qui servent des plats. Caché tant que la base ne dit pas « en vente ».
CLASSEUR = {"fr": ("Vos plats vous rapportent-ils assez ?", "« Cuisine rentable » est un classeur Excel. Il calcule le vrai coût de chaque plat et montre lequel corriger d’abord.", "Voir le classeur"),
            "es": ("¿Tus platos te dejan lo suficiente?", "«Cocina rentable» es un libro de Excel. Calcula el coste real de cada plato y muestra cuál corregir primero.", "Ver el libro"),
            "en": ("Do your dishes earn you enough?", "“Profitable Kitchen” is an Excel workbook. It works out the real cost of each dish and shows which one to fix first.", "See the workbook")}


def classeur(cle, l):
    if cle not in ("restaurant", "pizzeria", "burger", "cafe"):
        return ""
    a, b, c = CLASSEUR[l]
    return f'\n<section class="section" data-numerique="cuisine" hidden><div class="contenu etroit"><h2>{a}</h2><p class="pgm-large">{b}</p><p class="pgm-boutons"><a class="bouton bouton-ligne-sombre" href="cuisine-rentable.html?l={l}">{c} · <span data-nu-prix></span></a></p></div></section>'


def une_page(m, M, l):
    t, (slug, nom, pourquoi) = T[l], METIERS[m["cle"]][LANGUES.index(l)]
    sites = [i for i in m["idees"] if forme(i["cle"]) == "site"][:3]
    phare, canal = sites[0], "&amp;s=google"
    ouvrir = lambda i, n="pro": f'mon-site.html?idee={i["cle"]}&amp;n={n}&amp;l={l}{canal}'
    voir = lambda i: f'modele-site.html?i={i["cle"]}&amp;l={l}&amp;n=pro'
    vus, services = set(), []
    for i in m["idees"]:
        s = i["t"][l][1]
        if s not in vus and i["angle"] != "rendezvous":
            vus.add(s); services.append((s, i["t"][l][0]))
    deux = {"fr": "Deux", "es": "Dos", "en": "Two"}[l]
    exemples = t["exemples"] if len(sites) == 3 else re.sub(r"^\w+", deux, t["exemples"])
    cartes = "".join(f'<li><a href="{voir(i)}"><img src="modeles/{i["cle"]}-s2-{l}.webp" alt="{e(i["t"][l][0])}" loading="lazy" width="786" height="982"><strong>{e(i["t"][l][0])}</strong><span>{t["ex"]}</span></a></li>' for i in sites)
    niveaux = "".join(f'<li><h3>{a}</h3><p class="pgm-prix">{euros(PRIX[k], l)}</p><p>{b}</p><a class="bouton{" bouton-plein" if k == "pro" else " bouton-ligne-sombre"}" href="{ouvrir(phare, k)}">{t["essai"]}</a></li>' for k, a, b in offres(l))
    corps = f"""<div class="pgm" data-pas-traduire translate="no">
<section class="tete-page pgm-tete"><div class="contenu pgm-deux"><div><h1>{e(t["h1"].format(n=nom))}</h1><p>{e(pourquoi)}</p>
  <p class="pgm-boutons"><a class="bouton bouton-plein" href="{ouvrir(phare)}">{t["essai"]}</a><a class="bouton bouton-ligne" href="{voir(phare)}">{t["voir"]}</a></p><p class="pgm-sous">{t["sous"]}</p></div>
  <a class="pgm-ecran" href="{voir(phare)}"><img src="modeles/{phare["cle"]}-s2-{l}.webp" alt="{e(phare["t"][l][0])}" width="786" height="982" fetchpriority="high"></a></div></section>
<section class="section"><div class="contenu"><h2>{exemples}</h2><ul class="pgm-exemples">{cartes}</ul><p class="source">{t["exp"]}</p></div></section>
<section class="section section-claire"><div class="contenu"><h2>{t["deja"]}</h2><p class="pgm-large">{t["dejap"]}</p><ul class="pgm-services">{"".join(f"<li><strong>{e(a)}</strong><span>{e(b)}</span></li>" for a, b in services[:8])}</ul></div></section>
<section class="section"><div class="contenu"><h2>{t["prix"]}</h2><p class="pgm-large">{t["prixp"]}</p><ul class="pgm-niveaux">{niveaux}</ul></div></section>
<section class="section section-claire"><div class="contenu"><h2>{t["comment"]}</h2><ol class="pgm-pas">{"".join(f"<li><strong>{a}</strong><p>{b}</p></li>" for a, b in t["pas"])}</ol></div></section>
<section class="section"><div class="contenu etroit"><h2>{t["q"]}</h2><div class="questions">{"".join(f"<details><summary>{a}</summary><p>{b}</p></details>" for a, b in t["faq"])}</div><p class="pgm-aussi">{t["aussi"]} <a class="lien-fort" href="services.html?l={l}#creations">{t["aussil"]}</a></p></div></section>{classeur(m["cle"], l)}
<section class="section section-claire"><div class="contenu"><h2>{t["autres"]}</h2>{liens_metiers(M, l, m["cle"])}</div></section>
</div>"""
    f = adresse(m["cle"], l)
    donnees = [{"@context": "https://schema.org", "@type": "Service", "name": majuscule(t["titre"].format(n=nom).split(":")[0].strip()), "description": t["desc"].format(n=nom, p=min(PRIX[k] for k, _, _ in offres(l))), "url": f"{site.SITE}/{f}", "inLanguage": l, "provider": {"@type": "Organization", "name": "MAKCISS CAPITAL", "url": site.SITE},
                "offers": [{"@type": "Offer", "name": a, "price": PRIX[k], "priceCurrency": "EUR"} for k, a, _ in offres(l)]},
               {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in t["faq"]]}]
    return finir(f, l, {x: adresse(m["cle"], x) for x in LANGUES}, majuscule(t["titre"].format(n=nom)), t["desc"].format(n=nom, p=min(PRIX[k] for k, _, _ in offres(l))), corps, donnees, f'modeles/{phare["cle"]}-s2-{l}.webp')


def main():
    M = json.loads((RACINE / "data/modeles.json").read_text(encoding="utf-8"))["metiers"]
    DOSSIER.mkdir(exist_ok=True)
    # Un métier nouveau, sans texte écrit pour lui ou sans site d'exemple, attend : pas de page vide
    M = [m for m in M if m["cle"] in METIERS and any(forme(i["cle"]) == "site" for i in m["idees"])]
    faits = [une_page(m, M, l) for m in M for l in LANGUES]
    for l in LANGUES:
        t = T[l]
        corps = f'<div class="pgm" data-pas-traduire translate="no"><section class="tete-page"><div class="contenu"><h1>{t["hub"]}</h1><p>{t["hubp"]}</p></div></section><section class="section"><div class="contenu">{liens_metiers(M, l)}</div></section></div>'
        faits.append(finir(f"metiers/{HUB[l]}.html", l, {x: f"metiers/{HUB[x]}.html" for x in LANGUES}, t["hub"], t["hubp"], corps, {"@context": "https://schema.org", "@type": "CollectionPage", "name": t["hub"], "inLanguage": l, "url": f"{site.SITE}/metiers/{HUB[l]}.html"}))
    gardes = {Path(f).name for f in faits}
    for f in DOSSIER.glob("*.html"):
        if f.name not in gardes:
            f.unlink()
    (RACINE / "sitemap-metiers.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{site.SITE}/{f}</loc></url>\n" for f in faits) + "</urlset>\n", encoding="utf-8")
    print(len(faits), "page(s) métier")


if __name__ == "__main__":
    main()
