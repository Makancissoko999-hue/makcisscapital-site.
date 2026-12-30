"""Le journal de MAKCISS TV, trois fois par jour, en français, espagnol et anglais (décision du fondateur, 30/12/2026).

Matin : les achats publics par pays. Midi : les métiers qui achètent. Soir : la vie de MAKCISS CAPITAL.
Règles : des nombres et des pays, JAMAIS un nom d'entreprise, d'administration ou de ville. Tous les nombres viennent de nos radars au moment du montage.
Chaque journal reste 24 heures à l'antenne, comme une story. Ensuite il quitte le site public ; le fondateur garde une copie légère 3 jours dans « Publier › Journal ».

  python journal.py [matin|midi|soir] [fr,es,en]      sans rien : l'édition qui manque à cette heure
Variables : VOIX_DIR, MUSIQUES (dossier), ESSAI=1 (écrit dans /tmp/journal et ne touche pas au site)
"""
import json, os, re, shutil, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
ICI = Path(__file__).resolve().parent; RACINE = ICI.parents[1]; sys.path[:0] = [str(ICI), str(RACINE / "scripts" / "video_pro" / "auto")]
SB, CLE = "https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/", "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"
INDEX, SORTIE, ARCHIVES, DOSSIER_ARCHIVES = RACINE / "data" / "journaux.json", RACINE / "tv" / "journal", RACINE / "data" / "journaux-archives.json", RACINE / "tv" / "journal-archives"
LANGUES, HEURES, FPS = ("fr", "es", "en"), {"matin": 6, "midi": 12, "soir": 18}, 30
PAYS = json.loads((ICI / "pays.json").read_text(encoding="utf-8"))
CENTRES = {"DEU": (10.4, 51), "POL": (19.3, 52), "FRA": (2.5, 46.6), "ESP": (-3.7, 40.2), "ITA": (12.5, 42.8), "ROU": (25, 46), "CAN": (-98, 58), "CZE": (15.3, 49.8), "HRV": (16.4, 45.2), "BGR": (25.3, 42.7), "USA": (-98, 39), "PRT": (-8, 39.6), "BEL": (4.6, 50.6), "NLD": (5.4, 52.2), "SWE": (15, 62), "AUT": (14, 47.6), "HUN": (19.4, 47.2), "GRC": (22.5, 39)}
SECTEURS = {"Machines et équipements": ("les machines", "la maquinaria", "machinery", "Machines", "Maquinaria", "Machinery"), "Agriculture et matières premières": ("l'agriculture", "la agricultura", "farming", "Agriculture", "Agricultura", "Farming"),
            "Maison et mobilier": ("la maison et le mobilier", "el hogar y los muebles", "home and furniture", "Maison, mobilier", "Hogar y muebles", "Home, furniture"), "Agroalimentaire": ("l'alimentation", "la alimentación", "food", "Alimentation", "Alimentación", "Food"),
            "Textile et mode": ("le textile", "el textil", "textiles", "Textile", "Textil", "Textiles"), "Cosmétiques et beauté": ("la beauté", "la belleza", "beauty", "Beauté", "Belleza", "Beauty"), "Électronique": ("l'électronique", "la electrónica", "electronics", "Électronique", "Electrónica", "Electronics"),
            "Automobile et pièces": ("l'automobile", "el automóvil", "cars and parts", "Automobile", "Automóvil", "Cars and parts"), "Matériaux de construction": ("la construction", "la construcción", "building materials", "Construction", "Construcción", "Building")}
# Des conseils vrais pour tout le monde : ne pas gaspiller, ne pas se faire avoir
CONSEILS = [
    {"fr": ("Regardez la date limite", "Notre conseil : avant de répondre à un achat, regardez d'abord la date limite."), "es": ("Mira la fecha límite", "Nuestro consejo: antes de responder a una compra, mira primero la fecha límite."), "en": ("Check the deadline", "Our advice: before you answer a tender, check the deadline first.")},
    {"fr": ("Comptez tous vos frais", "Notre conseil : avant de donner un prix, comptez aussi le transport et les taxes."), "es": ("Cuenta todos los gastos", "Nuestro consejo: antes de dar un precio, cuenta también el transporte y los impuestos."), "en": ("Count every cost", "Our advice: before you give a price, count transport and taxes too.")},
    {"fr": ("Comparez avant de payer", "Notre conseil : comparez toujours deux prix avant d'acheter."), "es": ("Compara antes de pagar", "Nuestro consejo: compara siempre dos precios antes de comprar."), "en": ("Compare before you pay", "Our advice: always compare two prices before you buy.")},
    {"fr": ("Achetez ce qui sert", "Notre conseil : attendez un jour avant un achat. Si vous n'y pensez plus, gardez votre argent."), "es": ("Compra lo que usarás", "Nuestro consejo: espera un día antes de comprar. Si ya no piensas en ello, guarda tu dinero."), "en": ("Buy what you will use", "Our advice: wait one day before you buy. If you forget about it, keep your money.")},
    {"fr": ("Gardez vos preuves", "Notre conseil : gardez toujours la facture et la conversation, jusqu'à la livraison."), "es": ("Guarda las pruebas", "Nuestro consejo: guarda siempre la factura y la conversación, hasta la entrega."), "en": ("Keep your proof", "Our advice: always keep the invoice and the messages until delivery.")},
    {"fr": ("Commencez petit", "Notre conseil : avec un nouveau fournisseur, commencez par une petite commande."), "es": ("Empieza en pequeño", "Nuestro consejo: con un proveedor nuevo, empieza con un pedido pequeño."), "en": ("Start small", "Our advice: with a new supplier, start with a small order.")},
    {"fr": ("Lisez tout le devis", "Notre conseil : lisez le devis jusqu'à la dernière ligne avant de signer."), "es": ("Lee todo el presupuesto", "Nuestro consejo: lee el presupuesto hasta la última línea antes de firmar."), "en": ("Read the whole quote", "Our advice: read the quote to the last line before you sign.")}]
JOURS = {"fr": "lundi mardi mercredi jeudi vendredi samedi dimanche".split(), "es": "lunes martes miércoles jueves viernes sábado domingo".split(), "en": "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()}
MOIS = {"fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(), "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(), "en": "January February March April May June July August September October November December".split()}


def lire(chemin, corps=None, compte=False):
    e = {"apikey": CLE, "Authorization": "Bearer " + CLE, "Content-Type": "application/json", "User-Agent": "MAKCISS-journal", **({"Prefer": "count=exact", "Range": "0-0"} if compte else {})}
    with urllib.request.urlopen(urllib.request.Request(SB + chemin, data=None if corps is None else json.dumps(corps).encode(), headers=e), timeout=60) as r:
        return int(r.headers["Content-Range"].split("/")[1]) if compte else json.loads(r.read())


def le_pays(c, g):                                                     # « l'Allemagne », « la Pologne », « le Canada »
    n = PAYS[c][g]
    if g == "en": return ("the " if n in ("Netherlands", "United States", "United Kingdom", "Philippines") else "") + n
    if g == "es": return ("los " if n.startswith(("Países", "Estados")) else "") + n
    if n in ("Chypre", "Malte", "Israël", "Singapour", "Cuba", "Monaco", "Taïwan"): return n
    if n[0] in "AEÉIOUÎ" and not n.endswith("s"): return "l'" + n
    return ("les " if n in ("Pays-Bas", "États-Unis", "Émirats arabes unis", "Philippines") else "la " if n.endswith("e") and n not in ("Mexique", "Mozambique", "Cambodge", "Zimbabwe") else "le ") + n


def en_pays(c, g):                                                     # « en Espagne », « au Canada », « aux États-Unis »
    if g != "fr": return "in " + le_pays(c, g) if g == "en" else "en " + PAYS[c]["es"]
    x = le_pays(c, g); return "au " + x[3:] if x.startswith("le ") else "aux " + x[4:] if x.startswith("les ") else "à " + x if x == PAYS[c]["fr"] else "en " + PAYS[c]["fr"]


M = "modeles/{}.webp".format
PHOTOS = {"Machines et équipements": M("garage-08"), "Agriculture et matières premières": M("jardin-05"), "Maison et mobilier": M("deco-05"), "Agroalimentaire": M("epicerie-05"), "Textile et mode": M("vetements-03"), "Cosmétiques et beauté": M("beaute-03"), "Électronique": M("telephones-08"), "Automobile et pièces": M("garage-05"), "Matériaux de construction": M("renovation-02")}
PHOTOS_CONSEILS = [M("plombier-06"), M("plombier-01"), M("epicerie-04"), M("vetements-02"), M("garage-06"), M("jardin-05"), M("renovation-03")]   # dans l'ordre de CONSEILS


def ecrire(ed, g, quand, r):
    """Le texte et les plans d'une édition. La première seconde pose une question ou un chiffre : c'est elle qui retient. r : les chiffres lus à l'instant."""
    k = {"fr": 0, "es": 1, "en": 2}[g]; T = lambda fr, es, en: (fr, es, en)[k]; maj = lambda s: s[0].upper() + s[1:]; S = []; n_jour = quand.timetuple().tm_yday; num = lambda c: str(PAYS[c]["id"]).zfill(3)
    jour = f"{JOURS[g][quand.weekday()]} {quand.day} {T('', 'de ', '')}{MOIS[g][quand.month - 1]}"; court = f"{quand.day} {T('', 'de ', '')}{MOIS[g][quand.month - 1]}"
    nom_ed = {"matin": T("du matin", "de la mañana", "Morning"), "midi": T("de midi", "del mediodía", "Midday"), "soir": T("du soir", "de la noche", "Evening")}[ed]; titre = T(f"Le journal {nom_ed}", f"Las noticias {nom_ed}", f"{nom_ed} news")
    src = T("Journaux officiels, relevés par nos radars", "Boletines oficiales, según nuestros radares", "Official journals, tracked by our radars"); monde = (14, 34, 760, 1500); sec = lambda x: SECTEURS[x][k]; Sec = lambda x: SECTEURS[x][3 + k]
    PLACE = {"DEU": (10.4, 51.2), "POL": (19.3, 52.2), "FRA": (2.4, 46.6)}; pt = lambda c, n: dict(id=num(c), nom=PAYS[c][g], n=n, lon=PLACE.get(c, CENTRES[c])[0], lat=PLACE.get(c, CENTRES[c])[1])

    def epingles(L):                                                   # les étiquettes ne se couvrent jamais : la plus à l'ouest part à gauche, la plus à l'est à droite, la troisième en haut ou en bas
        P = [pt(c, n) for c, n in L]; o = sorted(P, key=lambda x: x["lon"]); m = o[1]; o[0].update(dx=-330, dy=60); o[2].update(dx=20, dy=60); m.update(dx=-120, dy=(-150 if m["lat"] >= sum(x["lat"] for x in P) / 3 else 260)); return P

    def carte(L):
        E = [c for c, _ in L if c not in ("CAN", "USA")]; x = [CENTRES[c] for c in (E or [c for c, _ in L])]; lo, la = [a for a, _ in x], [b for _, b in x]; ecart = max((max(lo) - min(lo)) * .62, max(la) - min(la), 8); return ((max(lo) + min(lo)) / 2, (max(la) + min(la)) / 2 - 1, max(1000, min(1900, 20500 / ecart)), 960)
    par_pays, par_sect = r["pays"], r["secteurs"]; connus = [c for c in par_pays if c in CENTRES and c not in ("CAN", "USA")]; ic = (n_jour * 3 + list(HEURES).index(ed)) % len(CONSEILS); conseil = CONSEILS[ic][g]
    if ed == "matin":
        S.append(dict(genre="depart", n=r["total"], titre=T("achats publics ouverts", "compras públicas abiertas", "open public tenders"), sous=T("Qui achète le plus ?", "¿Quién compra más?", "Who buys the most?"), camera=monde, source=src, dit=T(f"{r['total']} achats publics sont ouverts en ce moment, dans {len(par_pays)} pays. Qui achète le plus ?", f"Hay {r['total']} compras públicas abiertas ahora mismo, en {len(par_pays)} países. ¿Quién compra más?", f"{r['total']} public tenders are open right now, in {len(par_pays)} countries. Who buys the most?")))
        a, b, c = connus[:3]; L = [(x, par_pays[x]) for x in (a, b, c)]
        S.append(dict(genre="carte", titre=T(f"{PAYS[a][g]} en tête", f"{PAYS[a][g]}, en cabeza", f"{PAYS[a][g]} leads"), petit=1, points=epingles(L), camera=carte(L), source=src, dit=T(f"En Europe, {le_pays(a, g)}, avec {par_pays[a]} achats. Juste derrière, {le_pays(b, g)} et {le_pays(c, g)}.", f"En Europa, {le_pays(a, g)}, con {par_pays[a]} compras. Justo detrás, {le_pays(b, g)} y {le_pays(c, g)}.", f"In Europe, {le_pays(a, g)}, with {par_pays[a]} tenders. Right behind, {le_pays(b, g)} and {le_pays(c, g)}.")))
        autres = [x for x in connus[:10] if x not in (a, b, c) and len(r["detail"][x]) >= 2]; f = "ESP" if n_jour % 2 == 0 and "ESP" in par_pays else autres[n_jour % len(autres)]; d = sorted(r["detail"][f].items(), key=lambda x: -x[1])[:2]
        S.append(dict(genre="photo", photo=PHOTOS[d[0][0]], n=d[0][1], titre=Sec(d[0][0]), sous=maj(en_pays(f, g)), source=src, dit=T(f"Et {en_pays(f, g)} ? {par_pays[f]} achats ouverts. Le plus demandé : {sec(d[0][0])}.", f"¿Y {en_pays(f, g)}? {par_pays[f]} compras abiertas. Lo más pedido: {sec(d[0][0])}.", f"And {en_pays(f, g)}? {par_pays[f]} open tenders. Most in demand: {sec(d[0][0])}.")))
        S.append(dict(genre="photo", photo=PHOTOS[d[1][0]], n=d[1][1], titre=Sec(d[1][0]), sous=maj(en_pays(f, g)), source=src, dit=T(f"Et tout de suite après, {sec(d[1][0])}.", f"Y justo después, {sec(d[1][0])}.", f"And right after that, {sec(d[1][0])}.")))
    if ed == "midi":
        top = list(par_sect.items())[:5]
        S.append(dict(genre="depart", titre=T("Que veulent acheter les pays ?", "¿Qué quieren comprar los países?", "What do countries want to buy?"), sous=T("Les cinq premiers", "Los cinco primeros", "The top five"), camera=monde, source=src, dit=T("Que veulent acheter les pays aujourd'hui ? Voici les cinq premiers.", "¿Qué quieren comprar hoy los países? Estos son los cinco primeros.", "What do countries want to buy today? Here are the top five.")))
        ORD = T(("", "", "En deux", "En trois", "En quatre", "En cinq"), ("", "", "En segundo lugar", "Tercero", "Cuarto", "Quinto"), ("", "", "Number two", "Number three", "Number four", "Number five"))
        for q in (5, 4, 3, 2): x, n = top[q - 1]; S.append(dict(genre="rang", rang=str(q), photo=PHOTOS[x], titre=Sec(x), petit=1, sous=f"{n} " + T("achats ouverts", "compras abiertas", "open tenders"), source=src, dit=f"{ORD[q]}, {sec(x)}."))
        x, n = top[0]; S.append(dict(genre="rang", rang="1", photo=PHOTOS[x], titre=Sec(x), petit=1, sous=f"{n} " + T("achats ouverts", "compras abiertas", "open tenders"), source=src, dit=T(f"Et en premier, {sec(x)}, avec {n} achats ouverts.", f"Y en primer lugar, {sec(x)}, con {n} compras abiertas.", f"And number one, {sec(x)}, with {n} open tenders.")))
        choix = [x for x in par_sect if len([c for c in connus if x in r["detail"][c]]) >= 3]; q = choix[n_jour % len(choix)]; P = sorted([(c, r["detail"][c][q]) for c in connus if q in r["detail"][c]], key=lambda x: -x[1])[:3]
        S.append(dict(genre="carte", titre=T(f"En Europe\u00a0: {sec(q)}", f"En Europa: {sec(q)}", f"In Europe: {sec(q)}"), petit=1, points=epingles(P), camera=carte(P), source=src, dit=T(f"Et {sec(q)} ? En Europe, c'est {le_pays(P[0][0], g)} qui en achète le plus.", f"¿Y {sec(q)}? En Europa, quien más compra es {le_pays(P[0][0], g)}.", f"What about {sec(q)}? In Europe, the biggest buyer is {le_pays(P[0][0], g)}.")))
    if ed == "soir":
        A = r["affiches"][g]; S.append(dict(genre="depart", n=r["produits"], titre=T("produits sur notre marché", "productos en nuestro mercado", "products on our market"), images=[dict(src=str(p), l=430, h=390, x=x, y=y, a=a) for p, x, y, a in zip(A, (265, 815), (1050, 1070), (-6, 5))], camera=monde, dit=T(f"{r['produits']} produits vous attendent ce soir sur notre marché.", f"{r['produits']} productos te esperan esta noche en nuestro mercado.", f"{r['produits']} products are waiting for you on our market tonight.")))
        S.append(dict(genre="voyage", titre=T("Vous partez en voyage ?", "¿Te vas de viaje?", "Going on a trip?"), petit=1, images=[dict(src=str(p), l=420, h=430, x=x, y=y, a=a) for p, x, y, a in zip(r["cartes"][g], (270, 810, 540), (900, 880, 960), (-9, 9, 0))], camera=(30, 24, 900, 1500), dit=T(f"Vous partez en voyage ? {r['esim']} forfaits internet sont prêts, à installer avant de partir.", f"¿Te vas de viaje? Hay {r['esim']} tarifas de internet listas para instalar antes de salir.", f"Going on a trip? {r['esim']} internet plans are ready to install before you leave.")))
        V = "scripts/video_pro/services/"; v = "es" if g == "es" else "fr"
        S.append(dict(genre="ateliers", titre=T("Votre commerce, en mieux", "Tu negocio, mejor", "Your business, better"), petit=1, images=[dict(src=f"{V}site-restaurant-pc-{v}.jpg", l=930, h=580, x=560, y=850, a=-3), dict(src=f"{V}affiche-{g}.jpg", l=400, h=566, x=270, y=960, a=-7), dict(src=f"{V}site-restaurant-tel-{v}.jpg", l=290, h=628, x=820, y=960, a=6)], camera=(0, 35, 760, 1500), dit=T("Vous avez un commerce ? Nous fabriquons vos affiches, vos vidéos et votre site.", "¿Tienes un negocio? Hacemos tus carteles, tus vídeos y tu página web.", "Do you run a business? We make your posters, your videos and your website.")))
        u, x = r["usd"], round(r["xof"]); f3 = f"{u:.3f}"; f3 = f3 if g == "en" else f3.replace(".", ",")
        S.append(dict(genre="change", titre=T("Un euro, aujourd’hui", "Un euro, hoy", "One euro, today"), petit=1, lignes=[[T("Dollar", "Dólar", "Dollar"), f3 + " $"], [T("Franc CFA", "Franco CFA", "CFA franc"), f"{x} F"]], camera=(-20, 22, 820, 1420), source=T("Banque centrale européenne, ", "Banco Central Europeo, ", "European Central Bank, ") + "/".join(reversed(r["bce"].split("-"))), dit=T(f"Votre argent : un euro vaut {int(u)} dollar et {round(u % 1 * 100)} centimes, ou {x} francs CFA.", f"Tu dinero: un euro vale {int(u)} dólar y {round(u % 1 * 100)} centavos, o {x} francos CFA.", f"Your money: one euro is worth {int(u)} dollar and {round(u % 1 * 100)} cents, or {x} CFA francs.")))
    S.append(dict(genre="conseil", photo=PHOTOS_CONSEILS[ic], label=T("Notre conseil", "Nuestro consejo", "Our advice"), titre=conseil[0], dit=conseil[1]))
    S.append(dict(genre="fin", titre=T("Vous vendez ?", "¿Vendes?", "Do you sell?") if ed != "soir" else T("À demain", "Hasta mañana", "See you tomorrow"), sous=T("Voyez qui achète chez vous", "Mira quién compra en tu país", "See who is buying near you") if ed != "soir" else T("Tout est ici", "Todo está aquí", "It is all here"), lien=1, notes=[T("Ce journal disparaît dans 24 heures", "Estas noticias desaparecen en 24 horas", "This news disappears in 24 hours"), T("Voix créée par IA (Kyutai) · Photos d’illustration", "Voz creada con IA (Kyutai) · Fotos ilustrativas", "AI-generated voice (Kyutai) · Illustration photos"), T("Images de la Terre : NASA", "Imágenes de la Tierra: NASA", "Earth images: NASA"), T("Musique : ", "Música: ", "Music: ") + r["credit"]], camera=(20, 30, 640, 1720), muet=1,
                  dit=T("Vous vendez ? Voyez qui achète, sur makciss capital point com.", "¿Vendes? Mira quién compra, en makciss capital punto com.", "Do you sell? See who is buying, at makciss capital dot com.") if ed != "soir" else T("Tout est sur makciss capital point com. À demain.", "Todo está en makciss capital punto com. Hasta mañana.", "It is all at makciss capital dot com. See you tomorrow.")))
    return dict(titre=f"{titre}, {jour}", edition=T(f"Journal {nom_ed} · {court}", f"Noticias {nom_ed}", f"{nom_ed} news · {court}"), scenes=S)


def chiffres():
    p = lire("rpc/radar_public", {}); detail, pays, sect = {}, {}, {}
    for x in p["liste"]:
        if x["s"] not in SECTEURS or x["p"] not in PAYS: continue
        detail.setdefault(x["p"], {})[x["s"]] = x["n"]; pays[x["p"]] = pays.get(x["p"], 0) + x["n"]; sect[x["s"]] = sect.get(x["s"], 0) + x["n"]
    tri = lambda d: dict(sorted(d.items(), key=lambda x: -x[1])); f = "produits_partenaires?select=id&statut=eq.publie&complet=eq.true"; dev = json.loads((RACINE / "data" / "devises.json").read_text(encoding="utf-8"))
    films = json.loads((RACINE / "data" / "videos-ia.json").read_text(encoding="utf-8")); auj = datetime.now().timetuple().tm_yday; A, C = {}, {}
    for g in LANGUES:
        L = [e for e in films if e["type"] == "affilie" and e["langue"] == g and not e["titre"].startswith("eSIM") and (e.get("modele") or 0) >= 12]; E = [e for e in films if e["type"] == "affilie" and e["langue"] == g and e["titre"].startswith("eSIM")]
        A[g] = [e["image"] for e in (L[auj * 2 % len(L)], L[(auj * 2 + 1) % len(L)])]; C[g] = [E[(auj + x) % len(E)]["image"] for x in range(3)]
    return dict(total=sum(pays.values()), pays=tri(pays), secteurs=tri(sect), detail=detail, produits=lire(f, compte=True) + lire("produits?select=id&statut=eq.publie", compte=True), esim=lire(f + "&titre=ilike.eSIM*", compte=True), usd=dev["taux"]["USD"], xof=dev["taux"]["XOF"], bce=dev.get("date_bce", ""), affiches=A, cartes=C)


def plans(e, g, r, duree):
    """Ce que la page doit dessiner : les adresses des images et le texte affiché (le nom de la marque s'écrit comme il faut)."""
    ecrit = lambda s: re.sub(r"makciss capital (point|punto|dot) com", "makcisscapital.com", s).replace("Maxis TV", "MAKCISS TV"); adr = lambda p: (RACINE / p).resolve().as_uri(); L = []
    for s in e["scenes"]:
        x = {k: v for k, v in s.items() if k != "dit"}; x["texte"] = ecrit(s["dit"])
        if "photo" in x: x["photo"] = adr(x["photo"])
        if "images" in x: x["images"] = [{**i, "src": adr(i["src"])} for i in x["images"]]
        L.append(x)
    return dict(langue=g, edition=e["edition"], duree=duree, scenes=L)


def filmer(d, video, son, affiche):
    from playwright.sync_api import sync_playwright
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-i", str(son), "-vf", "scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-maxrate", "1500k", "-bufsize", "4M", "-g", "60", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "-shortest", str(video)], stdin=subprocess.PIPE) if video else None
    with sync_playwright() as p:
        n = p.chromium.launch(args=["--allow-file-access-from-files", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = n.new_page(viewport=dict(width=1080, height=1920)); pb = []; g.on("pageerror", lambda e: pb.append(str(e))); g.goto((ICI / "scene.html").as_uri())
        g.evaluate("([d,m,a,b]) => preparer(d,m,a,b)", [d, json.loads((ICI / "monde.json").read_text()), (ICI / "terre-nuit.jpg").as_uri(), (ICI / "terre-jour.jpg").as_uri()])
        # Rien ne dépasse, rien ne se cache sous les boutons de l'application (bas de l'écran)
        for i, s in enumerate(d["scenes"]):
            g.evaluate("t => dessiner(t)", s["t1"] - .3); bas = g.evaluate("i => { const L = [...E[i].querySelectorAll('.t > *, .pin')].filter(e => e.textContent).map(e => e.getBoundingClientRect()), c = document.createRange(); let d = 0; E[i].querySelectorAll('h1,h2,p,.nb,.ligne,.u,.notes div').forEach(e => { c.selectNodeContents(e); d = Math.max(d, c.getBoundingClientRect().right); }); return [Math.max(...L.map(r => r.bottom)), Math.max(d, ...L.filter(r => r.width < 700).map(r => r.right)), Math.min(...L.map(r => r.left))]; }", i)
            assert bas[0] < (1400 if s["genre"] == "fin" else 1240) and bas[1] < 1062 and bas[2] > 14, f"texte trop grand ou hors cadre, scène {i} ({s['genre']}) : {bas}"
        T = [s["t0"] + min(2.3, (s["t1"] - s["t0"]) * .8) for s in d["scenes"]]
        g.evaluate("t => dessiner(t)", T[0]); g.screenshot(path=str(affiche), type="jpeg", quality=88)
        if ff:
            for k in range(round(d["duree"] * FPS)): g.evaluate("t => dessiner(t)", k / FPS); ff.stdin.write(g.screenshot(type="jpeg", quality=92))
        else:
            for i, t in enumerate(T): g.evaluate("t => dessiner(t)", t); g.screenshot(path=str(affiche).replace(".jpg", f"-{i}.jpg"), type="jpeg", quality=80)
        n.close(); assert not pb, pb
    if ff: ff.stdin.close(); assert ff.wait() == 0, "montage refusé"


def fabriquer(ed, g, quand, r, dossier, nom):
    import fabriquer as A
    e = ecrire(ed, g, quand, r); S = e["scenes"]; dos = Path(tempfile.mkdtemp())
    try:
        sons = A.voix([s["dit"] for s in S], g); t = .18; D = []
        for s, a in zip(S, sons):
            n = len(a) / A.SR; s["t0"] = round(max(0, t - .16), 3); s["v0"], s["v1"] = round(t, 3), round(t + n, 3); D.append((t, t + n)); t += max(n + .26, 1.5); s["t1"] = round(t - .16, 3)
        S[0]["t0"] = 0; duree = round(t + 1.3, 2); S[-1]["t1"] = duree; A.bande(sons, D, duree, dos); d = plans(e, g, r, duree)
        dossier.mkdir(parents=True, exist_ok=True); v, i = (dossier / f"{nom}.{x}" for x in ("mp4", "jpg")); filmer(d, v, dos / "son.wav", i)
        assert 15 < duree < 75, duree
        return e, duree
    finally: shutil.rmtree(dos, ignore_errors=True)


def ranger(index, maintenant):
    """Après 24 heures, le journal quitte le site. Une copie légère reste 3 jours pour le fondateur, puis s'efface."""
    arch = json.loads(ARCHIVES.read_text(encoding="utf-8")) if ARCHIVES.exists() else []; vivants = []; DOSSIER_ARCHIVES.mkdir(parents=True, exist_ok=True); age = lambda e: maintenant - datetime.fromisoformat(e["cree"].replace("Z", "+00:00"))
    for e in index:
        if age(e) < timedelta(hours=24): vivants.append(e); continue
        v = RACINE / e["video"]; petit = DOSSIER_ARCHIVES / v.name
        if v.exists() and age(e) < timedelta(days=4):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(v), "-vf", "scale=480:-2", "-c:v", "libx264", "-preset", "slow", "-crf", "32", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", str(petit)], check=True); shutil.copy(RACINE / e["image"], petit.with_suffix(".jpg"))
            arch.insert(0, {**e, "archive": True, "video": f"tv/journal-archives/{petit.name}", "voix": f"tv/journal-archives/{petit.name}", "image": f"tv/journal-archives/{petit.stem}.jpg"})
    arch = [e for e in arch if age(e) < timedelta(days=4)]
    for dossier, liste in ((SORTIE, vivants), (DOSSIER_ARCHIVES, arch)):
        garde = {Path(e[k]).name for e in liste for k in ("video", "voix", "image")}
        for f in dossier.glob("*"):
            if f.name not in garde: f.unlink()
    ARCHIVES.write_text(json.dumps(arch, ensure_ascii=False, indent=1), encoding="utf-8"); return vivants


def travail():
    """Y a-t-il quelque chose à faire ? Répond en une seconde, sans rien installer."""
    q = datetime.now(ZoneInfo("Europe/Madrid")); ed = next((k for k in reversed(HEURES) if q.hour >= HEURES[k]), None); L = json.loads(INDEX.read_text(encoding="utf-8"))["journaux"] if INDEX.exists() else []
    manque = ed and any(f"journal-{q:%Y-%m-%d}-{HEURES[ed]:02d}-{ed}-{g}" not in {e["id"] for e in L} for g in LANGUES); vieux = any(datetime.now(timezone.utc) - datetime.fromisoformat(e["cree"].replace("Z", "+00:00")) > timedelta(hours=24) for e in L)
    print("oui=" + ("1" if manque or vieux or os.environ.get("GITHUB_REF", "refs/heads/main") != "refs/heads/main" else "0"))


def main():
    if sys.argv[1:] == ["travail"]: return travail()
    quand = datetime.now(ZoneInfo("Europe/Madrid")); essai = bool(os.environ.get("ESSAI")); a = sys.argv[1:]
    ed = a[0] if a and a[0] else next((k for k in reversed(HEURES) if quand.hour >= HEURES[k]), None); langues = a[1].split(",") if len(a) > 1 and a[1] else LANGUES
    index = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {"journaux": [], "totaux": {}}; SORTIE.mkdir(parents=True, exist_ok=True)
    if not essai: index["journaux"] = ranger(index["journaux"], datetime.now(timezone.utc))
    ok = 0; rate = 0
    if ed:
        r = chiffres(); r["credit"] = os.environ.get("CREDIT", ""); r["hier"] = index["totaux"].get(f"{quand - timedelta(days=1):%Y-%m-%d}"); assert r["total"] > 100, "les radars ne répondent pas"
        noms = {g: f"journal-{quand:%Y-%m-%d}-{HEURES[ed]:02d}-{ed}-{g}" for g in langues}; reste = [g for g in langues if essai or not any(e["id"] == noms[g] for e in index["journaux"])]
        with ProcessPoolExecutor(3) as pool: films = {g: pool.submit(fabriquer, ed, g, quand, r, Path("/tmp/journal") if essai else SORTIE, noms[g]) for g in reste}
        for g in reste:
            nom = noms[g]
            try: e, duree = films[g].result()
            except Exception as x: rate += 1; print("échec", nom, repr(x)); continue
            T = lambda fr, es, en: {"fr": fr, "es": es, "en": en}[g]
            index["journaux"].insert(0, dict(id=nom, type="journal", edition=ed, langue=g, titre=e["titre"], lien="radar-vip.html", appel=T("Voir ces achats", "Ver estas compras", "See these tenders"), legende=e["titre"] + ". " + T("Des nombres, des pays, un conseil.", "Cifras, países y un consejo.", "Numbers, countries and one tip."), hashtags="#MAKCISSTV #MAKCISS", produit_id=None, modele=12, video=f"tv/journal/{nom}.mp4", voix=f"tv/journal/{nom}.mp4", image=f"tv/journal/{nom}.jpg", musique=r["credit"], duree=duree, cree=f"{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}")); ok += 1; print("monté :", nom, duree, "s")
        index["totaux"][f"{quand:%Y-%m-%d}"] = r["total"]; index["totaux"] = dict(sorted(index["totaux"].items())[-4:])
    if not essai: INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(ok, "journal(aux) monté(s),", len(index["journaux"]), "à l'antenne")
    if rate and not ok: sys.exit(1)


if __name__ == "__main__": main()
