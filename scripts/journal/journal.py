"""Le journal de MAKCISS TV, trois fois par jour, en français, espagnol et anglais (décision du fondateur, 30/12/2026).

Matin : les achats publics par pays. Midi : les métiers qui achètent. Soir : la vie de MAKCISS CAPITAL.
Règles : des nombres et des pays, JAMAIS un nom d'entreprise, d'administration ou de ville. Tous les nombres viennent de nos radars au moment du montage.
Chaque journal reste 24 heures à l'antenne, comme une story. Ensuite il quitte le site public ; le fondateur garde une copie légère 3 jours dans « Publier › Journal ».

  python journal.py [matin|midi|soir] [fr,es,en]      sans rien : l'édition qui manque à cette heure
Variables : VOIX_DIR, MUSIQUES (dossier), ESSAI=1 (écrit dans /tmp/journal et ne touche pas au site)
"""
import json, os, shutil, subprocess, sys, tempfile, urllib.request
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


def ecrire(ed, g, quand, r):
    """Le texte et les scènes d'une édition. r : les chiffres lus à l'instant."""
    k = {"fr": 0, "es": 1, "en": 2}[g]; T = lambda fr, es, en: (fr, es, en)[k]; maj = lambda s: s[0].upper() + s[1:]; S = []
    jour = f"{JOURS[g][quand.weekday()]} {quand.day} {T('', 'de ', '')}{MOIS[g][quand.month - 1]}"; n_jour = quand.timetuple().tm_yday; num = lambda c: str(PAYS[c]["id"]).zfill(3); monde = (12, 40, 640, 1330)
    vise = lambda c, z=1500: (*CENTRES[c], z, 1240); src = T("Source : journaux officiels, relevés par nos radars", "Fuente: boletines oficiales, según nuestros radares", "Source: official journals, tracked by our radars")
    nom_ed = {"matin": T("du matin", "de la mañana", "Morning"), "midi": T("de midi", "del mediodía", "Midday"), "soir": T("du soir", "de la noche", "Evening")}[ed]
    titre = T(f"Le journal {nom_ed}", f"Las noticias {nom_ed}", f"{nom_ed} news"); bonjour = {"matin": T("Bonjour", "Buenos días", "Good morning"), "midi": T("Bonjour", "Buenas tardes", "Hello"), "soir": T("Bonsoir", "Buenas noches", "Good evening")}[ed]
    S.append(dict(genre="titre", titre=titre, sous=maj(jour), camera=(60, 30, 560, 1330), dit=T(f"{bonjour}, et bienvenue sur Maxis TV. Voici {titre.lower()}, {jour}.", f"{bonjour}, y bienvenido a Maxis TV. Estas son {titre.lower()}, {jour}.", f"{bonjour}, and welcome to Maxis TV. Here is the {titre.lower()} for {jour}.")))
    par_pays, par_sect = r["pays"], r["secteurs"]; connus = [c for c in par_pays if c in CENTRES]; c_prix = CONSEILS[(n_jour * 3 + list(HEURES).index(ed)) % len(CONSEILS)][g]
    if ed in ("matin", "midi"):
        plus = r["total"] - r["hier"] if r.get("hier") else 0
        suite = T(f" C'est {plus} de plus qu'hier.", f" Son {plus} más que ayer.", f" That is {plus} more than yesterday.") if plus > 1 else ""
    if ed == "matin":
        S.append(dict(genre="nombre", n=r["total"], titre=T("achats publics ouverts", "compras públicas abiertas", "open public tenders"), sous=T(f"dans {len(par_pays)} pays", f"en {len(par_pays)} países", f"in {len(par_pays)} countries"), camera=monde, source=src, dit=T(f"En ce moment, nos radars suivent {r['total']} achats publics ouverts, dans {len(par_pays)} pays.{suite}", f"Ahora mismo, nuestros radares siguen {r['total']} compras públicas abiertas, en {len(par_pays)} países.{suite}", f"Right now, our radars are tracking {r['total']} open public tenders, in {len(par_pays)} countries.{suite}")))
        a, b, c = connus[:3]; S.append(dict(genre="liste", titre=T("Les pays qui achètent le plus", "Los países que más compran", "The countries buying the most"), lignes=[[PAYS[x][g], par_pays[x]] for x in (a, b, c)], pays=[num(x) for x in (a, b, c)], camera=(12, 47, 1250, 1290), source=src, dit=T(f"En tête, {le_pays(a, g)}, avec {par_pays[a]} achats. Puis {le_pays(b, g)}, {par_pays[b]} et {le_pays(c, g)}, {par_pays[c]}.", f"En cabeza, {le_pays(a, g)}, con {par_pays[a]} compras. Después {le_pays(b, g)}, {par_pays[b]} y {le_pays(c, g)}, {par_pays[c]}.", f"First comes {le_pays(a, g)}, with {par_pays[a]} tenders. Then {le_pays(b, g)}, {par_pays[b]} and {le_pays(c, g)}, {par_pays[c]}.")))
        f = [x for x in connus[:10] if x not in (a, b, c)][n_jour % max(1, len([x for x in connus[:10] if x not in (a, b, c)]))]; f = "ESP" if n_jour % 2 == 0 and "ESP" in par_pays else f
        d = sorted(r["detail"][f].items(), key=lambda x: -x[1])[:3]
        S.append(dict(genre="liste", titre=T(f"{maj(en_pays(f, g))}, {par_pays[f]} achats ouverts", f"{maj(en_pays(f, g))}, {par_pays[f]} compras abiertas", f"{maj(en_pays(f, g))}, {par_pays[f]} open tenders"), lignes=[[SECTEURS[x][3 + k], v] for x, v in d], pays=[num(f)], camera=vise(f), source=src, dit=T(f"{maj(en_pays(f, g))}, {par_pays[f]} achats sont ouverts. Ce qui est le plus demandé : {SECTEURS[d[0][0]][k]}.", f"{maj(en_pays(f, g))} hay {par_pays[f]} compras abiertas. Lo más pedido: {SECTEURS[d[0][0]][k]}.", f"{maj(en_pays(f, g))}, {par_pays[f]} tenders are open. Most in demand: {SECTEURS[d[0][0]][k]}.")))
    if ed == "midi":
        s6 = list(par_sect.items())[:6]; S.append(dict(genre="liste", titre=T("Ce que les pays achètent", "Lo que compran los países", "What countries are buying"), lignes=[[SECTEURS[x][3 + k], v] for x, v in s6], camera=(12, 40, 640, 1560), source=src, dit=T(f"Que veulent les acheteurs publics aujourd'hui ? D'abord {SECTEURS[s6[0][0]][k]}, avec {s6[0][1]} achats ouverts. Puis {SECTEURS[s6[1][0]][k]}, avec {s6[1][1]}.{suite and ' Au total, ' + str(r['total']) + '.'}", f"¿Qué buscan hoy los compradores públicos? Primero, {SECTEURS[s6[0][0]][k]}, con {s6[0][1]} compras abiertas. Después, {SECTEURS[s6[1][0]][k]}, con {s6[1][1]}.", f"What do public buyers want today? First, {SECTEURS[s6[0][0]][k]}, with {s6[0][1]} open tenders. Then {SECTEURS[s6[1][0]][k]}, with {s6[1][1]}.")))
        choix = [x for x in par_sect if len([c for c in r["detail"] if x in r["detail"][c] and c in CENTRES]) >= 3]; q = choix[n_jour % len(choix)]; P = sorted([(c, r["detail"][c][q]) for c in r["detail"] if q in r["detail"][c] and c in CENTRES], key=lambda x: -x[1])[:3]
        S.append(dict(genre="liste", titre=T(f"Qui achète\u00a0: {SECTEURS[q][k]}", f"Quién compra: {SECTEURS[q][k]}", f"Who is buying: {SECTEURS[q][k]}"), lignes=[[PAYS[c][g], v] for c, v in P], pays=[num(c) for c, _ in P], camera=(12, 47, 1250, 1290) if P[0][0] not in ("CAN", "USA") else vise(P[0][0], 900), source=src, dit=T(f"Zoom du jour : {SECTEURS[q][k]}. Le plus gros acheteur, c'est {le_pays(P[0][0], g)}, avec {P[0][1]} achats. Ensuite, {le_pays(P[1][0], g)} et {le_pays(P[2][0], g)}.", f"El foco del día: {SECTEURS[q][k]}. Quien más compra es {le_pays(P[0][0], g)}, con {P[0][1]} compras. Después, {le_pays(P[1][0], g)} y {le_pays(P[2][0], g)}.", f"Today's focus: {SECTEURS[q][k]}. The biggest buyer is {le_pays(P[0][0], g)}, with {P[0][1]} tenders. Next come {le_pays(P[1][0], g)} and {le_pays(P[2][0], g)}.")))
    if ed == "soir":
        S.append(dict(genre="images", titre=T(f"{r['produits']} produits sur notre marché", f"{r['produits']} productos en nuestro mercado", f"{r['produits']} products on our market"), images=[dict(src=str(p), l=470, h=560, x=x, y=y, a=a) for p, x, y, a in zip(r["affiches"][g], (290, 790, 540), (850, 890, 1150), (-6, 6, -1))], camera=monde, dit=T(f"Chez nous, ce soir, {r['produits']} produits sont en ligne sur le marché. Dont {r['esim']} forfaits internet pour voyager.", f"En nuestro mercado, esta noche hay {r["produits"]} productos en línea. {r['esim']} son tarifas de internet para viajar.", f"On our own market tonight, {r['produits']} products are online. {r['esim']} of them are travel internet plans.")))
        V = RACINE / "scripts" / "video_pro" / "services"; v = "es" if g == "es" else "fr"
        S.append(dict(genre="images", titre=T("Affiches, vidéos, sites : faits par nous", "Carteles, vídeos y webs: hechos por nosotros", "Posters, videos, websites: made by us"), images=[dict(src=str(V / f"site-restaurant-pc-{v}.jpg"), l=900, h=562, x=560, y=860, a=-3), dict(src=str(V / f"affiche-{g}.jpg"), l=430, h=608, x=290, y=1180, a=-6), dict(src=str(V / f"site-restaurant-tel-{v}.jpg"), l=330, h=714, x=800, y=1190, a=5)], camera=(0, 35, 700, 1330), dit=T("Pour les commerces, nos ateliers fabriquent des affiches, des vidéos et des sites internet. Les exemples sont sur notre page Créations.", "Para los comercios, nuestros talleres hacen carteles, vídeos y páginas web. Los ejemplos están en nuestra página de creaciones.", "For shops and businesses, our studio makes posters, videos and websites. The examples are on our Creations page.")))
        u, x = r["usd"], round(r["xof"]); f3 = f"{u:.3f}"; f3 = f3 if g == "en" else f3.replace(".", ",")
        S.append(dict(genre="change", titre=T("Un euro, aujourd’hui", "Un euro, hoy", "One euro, today"), lignes=[[T("Dollar américain", "Dólar estadounidense", "US dollar"), f3 + " $"], [T("Franc CFA", "Franco CFA", "CFA franc"), f"{x} F"]], camera=(-25, 25, 680, 1400), source=T("Source : Banque centrale européenne, ", "Fuente: Banco Central Europeo, ", "Source: European Central Bank, ") + "/".join(reversed(r["bce"].split("-"))), dit=T(f"Côté change, un euro vaut {int(u)} dollar {round(u % 1 * 100):02d}, et {x} francs CFA.", f"En el cambio, un euro vale {int(u)} dólar con {round(u % 1 * 100):02d}, y {x} francos CFA.", f"On exchange rates, one euro is worth {int(u)} dollar {round(u % 1 * 100):02d}, and {x} CFA francs.")))
    S.append(dict(genre="conseil", label=T("Notre conseil", "Nuestro consejo", "Our advice"), titre=c_prix[0], camera=(20, 20, 760, 1430), dit=c_prix[1]))
    apres = {"matin": T("à midi", "al mediodía", "at midday"), "midi": T("ce soir", "esta noche", "this evening"), "soir": T("demain matin", "mañana por la mañana", "tomorrow morning")}[ed]
    S.append(dict(genre="fin", titre=T(f"La suite {apres}", f"Volvemos {apres}", f"More {apres}"), sous=T("Ce journal disparaît dans 24 heures", "Estas noticias desaparecen en 24 horas", "This news disappears in 24 hours"), notes=[T("Voix créée par IA (Kyutai)", "Voz creada con IA (Kyutai)", "AI-generated voice (Kyutai)"), T("Musique : ", "Música: ", "Music: ") + r["credit"]], camera=(60, 30, 560, 1330), dit=T(f"Retrouvez tout sur makciss capital point com. La suite {apres}.", f"Todo está en makciss capital punto com. Volvemos {apres}.", f"Find it all on makciss capital dot com. More {apres}.")))
    return dict(titre=f"{titre}, {jour}", edition=maj(nom_ed) + ("" if g != "en" else " edition") if g == "en" else T("Édition ", "Edición ", "") + nom_ed, scenes=S)


def chiffres():
    p = lire("rpc/radar_public", {}); detail, pays, sect = {}, {}, {}
    for x in p["liste"]:
        if x["s"] not in SECTEURS or x["p"] not in PAYS: continue
        detail.setdefault(x["p"], {})[x["s"]] = x["n"]; pays[x["p"]] = pays.get(x["p"], 0) + x["n"]; sect[x["s"]] = sect.get(x["s"], 0) + x["n"]
    tri = lambda d: dict(sorted(d.items(), key=lambda x: -x[1])); f = "produits_partenaires?select=id&statut=eq.publie&complet=eq.true"; dev = json.loads((RACINE / "data" / "devises.json").read_text(encoding="utf-8"))
    films = json.loads((RACINE / "data" / "videos-ia.json").read_text(encoding="utf-8")); auj = datetime.now().timetuple().tm_yday; A = {}
    for g in LANGUES:
        L = [e for e in films if e["type"] == "affilie" and e["langue"] == g and not e["titre"].startswith("eSIM") and (e.get("modele") or 0) >= 12]; E = [e for e in films if e["type"] == "affilie" and e["langue"] == g and e["titre"].startswith("eSIM")]
        A[g] = [RACINE / e["image"] for e in (L[auj * 2 % len(L)], L[(auj * 2 + 1) % len(L)], E[auj % len(E)])]
    return dict(total=sum(pays.values()), pays=tri(pays), secteurs=tri(sect), detail=detail, produits=lire(f, compte=True) + lire("produits?select=id&statut=eq.publie", compte=True), esim=lire(f + "&titre=ilike.eSIM*", compte=True), usd=dev["taux"]["USD"], xof=dev["taux"]["XOF"], bce=dev.get("date_bce", ""), affiches=A)


def filmer(d, video, son, affiche):
    from playwright.sync_api import sync_playwright
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-i", str(son), "-vf", "scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-maxrate", "3M", "-bufsize", "6M", "-g", "60", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "-shortest", str(video)], stdin=subprocess.PIPE) if video else None
    with sync_playwright() as p:
        n = p.chromium.launch(args=["--allow-file-access-from-files"]); g = n.new_page(viewport=dict(width=1080, height=1920)); pb = []; g.on("pageerror", lambda e: pb.append(str(e))); g.goto((ICI / "scene.html").as_uri())
        g.evaluate("([d,m]) => preparer(d,m)", [d, json.loads((ICI / "monde.json").read_text())])
        # Rien ne dépasse, rien ne se cache sous les boutons de l'application (bas de l'écran)
        for i, s in enumerate(d["scenes"]):
            g.evaluate("t => dessiner(t)", s["t1"] - .3); bas = g.evaluate("i => { const L = [...E[i].querySelectorAll('h1,h2,p,.nb,.l,.ch div,.u,li')].map(e => e.getBoundingClientRect()); return [Math.max(...L.map(r => r.bottom)), Math.max(...[...E[i].querySelectorAll('h1,h2,p,.nb,.l span,.l b,.ch div,.u,li')].map(e => e.scrollWidth > e.clientWidth + 4 && e.clientWidth ? 9999 : e.getBoundingClientRect().right))]; }", i); assert bas[0] < 1400 and bas[1] < 1030, f"texte trop grand, scène {i} : {bas}"
        T = [s["t0"] + min(1.9, (s["t1"] - s["t0"]) * .7) for s in d["scenes"]]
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
        sons = A.voix([s["dit"] for s in S], g); t = .25; D = []
        for s, a in zip(S, sons):
            n = len(a) / A.SR; s["t0"] = round(max(0, t - .25), 3); D.append((t, t + n)); t += max(n + .5, 2.6); s["t1"] = round(t - .25, 3)
        S[0]["t0"] = 0; duree = round(t + .9, 2); S[-1]["t1"] = duree; A.bande(sons, D, duree, dos)
        d = dict(langue=g, edition=e["edition"], duree=duree, valeurs={str(PAYS[c]["id"]).zfill(3): v for c, v in r["pays"].items()}, scenes=[{**{k: v for k, v in s.items() if k != "dit"}, **({"images": [{**i, "src": Path(i["src"]).resolve().as_uri()} for i in s["images"]]} if "images" in s else {})} for s in S])
        dossier.mkdir(parents=True, exist_ok=True); v, a, i = (dossier / f"{nom}.{x}" for x in ("mp4", "m4a", "jpg")); filmer(d, v, dos / "son.wav", i)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(v), "-vn", "-c:a", "copy", "-movflags", "+faststart", str(a)], check=True); assert 18 < duree < 75, duree
        return e, duree
    finally: shutil.rmtree(dos, ignore_errors=True)


def ranger(index, maintenant):
    """Après 24 heures, le journal quitte le site. Une copie légère reste 3 jours pour le fondateur, puis s'efface."""
    arch = json.loads(ARCHIVES.read_text(encoding="utf-8")) if ARCHIVES.exists() else []; vivants = []; DOSSIER_ARCHIVES.mkdir(parents=True, exist_ok=True); age = lambda e: maintenant - datetime.fromisoformat(e["cree"].replace("Z", "+00:00"))
    for e in index:
        if age(e) < timedelta(hours=24): vivants.append(e); continue
        v = RACINE / e["video"]; petit = DOSSIER_ARCHIVES / v.name
        if v.exists() and age(e) < timedelta(days=4):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(v), "-vf", "scale=540:-2", "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-c:a", "aac", "-b:a", "56k", "-movflags", "+faststart", str(petit)], check=True); shutil.copy(RACINE / e["image"], petit.with_suffix(".jpg"))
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
            index["journaux"].insert(0, dict(id=nom, type="journal", edition=ed, langue=g, titre=e["titre"], lien="radar-vip.html", appel=T("Voir ces achats", "Ver estas compras", "See these tenders"), legende=e["titre"] + ". " + T("Des nombres, des pays, un conseil.", "Cifras, países y un consejo.", "Numbers, countries and one tip."), hashtags="#MAKCISSTV #MAKCISS", produit_id=None, modele=12, video=f"tv/journal/{nom}.mp4", voix=f"tv/journal/{nom}.m4a", image=f"tv/journal/{nom}.jpg", musique=r["credit"], duree=duree, cree=f"{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}")); ok += 1; print("monté :", nom, duree, "s")
        index["totaux"][f"{quand:%Y-%m-%d}"] = r["total"]; index["totaux"] = dict(sorted(index["totaux"].items())[-4:])
    if not essai: INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(ok, "journal(aux) monté(s),", len(index["journaux"]), "à l'antenne")
    if rate and not ok: sys.exit(1)


if __name__ == "__main__": main()
