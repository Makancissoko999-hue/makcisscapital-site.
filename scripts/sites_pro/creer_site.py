"""L'Agent Créateur de sites. Chaque jour, il crée seul un site d'exemple pour un nouveau métier, puis le dépose dans « Créations du jour ».
Le fondateur touche Publier ou Refuser : rien n'est montré au public sans lui.

1. il prend le métier du jour ; 2. l'IA libre (Qwen, sur ce même ordinateur) écrit les textes ; 3. un contrôle refuse les promesses et les chiffres inventés ;
4. il cherche des photos libres (CC0) et l'IA les regarde pour garder les meilleures ; 5. la fabrique construit le site ; 6. il l'ouvre, le contrôle et fait la photo de présentation.
Usage : python creer_site.py SORTIE [MÉTIER]
"""
import datetime, base64, io, json, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ICI = Path(__file__).resolve().parent; IA = "http://127.0.0.1:8080/v1/chat/completions"
# métier en français, en espagnol, nom du commerce imaginaire, recherches de photos (la grande, puis le détail), couleurs, lettres, mise en page
METIERS = [
 ("salon de coiffure", "peluquería", "Salón Nudo", "hair salon interior", "hairdresser scissors", "prune", "douce", "cote"), ("garage automobile", "taller mecánico", "Taller Rumbo", "car mechanic garage", "engine repair tools", "acier", "franche", "plein"),
 ("café", "cafetería", "Café Alba", "coffee shop interior", "espresso cup", "brique", "douce", "large"), ("boulangerie", "panadería", "Horno Miga", "fresh bread bakery", "bread loaf flour", "brique", "ronde", "cote"),
 ("maçonnerie et rénovation", "albañilería y reformas", "Obras Nivel", "house renovation construction", "brick wall trowel", "acier", "franche", "large"), ("fleuriste", "floristería", "Flores Rama", "flower shop bouquet", "flowers bouquet table", "pin", "douce", "plein"),
 ("salle de sport", "gimnasio", "Gimnasio Pulso", "gym interior weights", "dumbbells", "encre", "franche", "cote"), ("électricien", "electricista", "Luz Norte", "electrician tools", "light bulb filament", "encre", "ronde", "large"),
 ("bar à tapas", "bar de tapas", "Bar Barrica", "bar interior evening", "tapas food table", "mer", "douce", "cote"), ("jardinier", "jardinería", "Jardín Savia", "garden plants green", "gardening tools soil", "pin", "ronde", "large"),
 ("réparation de téléphones", "reparación de móviles", "Pantalla Nueva", "smartphone repair", "smartphone desk", "encre", "franche", "plein"), ("menuiserie", "carpintería", "Carpintería Veta", "carpenter workshop wood", "wood planks tools", "pin", "douce", "cote"),
 ("photographe", "fotografía", "Estudio Claro", "photo studio camera", "camera lens", "acier", "douce", "large"), ("peinture en bâtiment", "pintura de casas", "Pinturas Mate", "painting wall interior", "paint brush roller", "mer", "ronde", "cote"),
 ("location de vacances", "alquiler vacacional", "Casa Brisa", "beach house terrace", "bedroom window light", "mer", "douce", "plein"), ("pizzeria", "pizzería", "Pizzería Leña", "pizza oven", "pizza table", "brique", "franche", "cote"),
 ("plombier", "fontanería", "Fontanería Cauce", "bathroom modern interior", "faucet water", "mer", "franche", "large"), ("couture et retouches", "costura y arreglos", "Taller Hilván", "sewing machine workshop", "thread fabric", "prune", "douce", "cote"),
 ("vélos et réparation", "bicicletas y reparación", "Ciclos Radio", "bicycle shop workshop", "bicycle wheel", "pin", "franche", "plein"), ("cours particuliers", "clases particulares", "Aula Doce", "classroom desk books", "notebook pencil desk", "encre", "ronde", "large"),
 ("barbier", "barbería", "Barbería Navaja", "barber shop", "barber razor", "acier", "franche", "plein"), ("institut de beauté", "centro de estética", "Estética Lino", "beauty salon", "skin care", "prune", "douce", "large"),
 ("épicerie et fruits", "frutería", "Frutería Huerta", "fruit market", "fresh vegetables", "pin", "ronde", "cote"), ("boutique de vêtements", "tienda de ropa", "Ropa Trama", "clothing store", "folded clothes", "brique", "douce", "large"),
 ("chaussures", "zapatería", "Zapatos Andén", "shoes store", "leather shoes", "encre", "franche", "cote"), ("bijouterie", "joyería", "Joyas Lumbre", "jewelry", "gold ring", "prune", "douce", "plein"),
 ("animaux et toilettage", "peluquería canina", "Patas Limpias", "dog grooming", "dog portrait", "mer", "ronde", "large"), ("meubles et décoration", "muebles y decoración", "Casa Tiento", "living room furniture", "chair interior", "pin", "douce", "plein"),
]
# La photothèque du projet : des photos libres déjà choisies et contrôlées pour les créations. L'agent s'en sert d'abord ; la recherche ailleurs est un secours.
COMMANDES = {"café", "boulangerie", "fleuriste", "pizzeria", "épicerie et fruits", "boutique de vêtements", "chaussures", "bijouterie", "meubles et décoration"}
STOCK = {"salon de coiffure": "coiffure", "garage automobile": "garage", "café": "cafe", "boulangerie": "boulangerie", "maçonnerie et rénovation": "renovation", "fleuriste": "fleurs", "salle de sport": "sport", "jardinier": "jardin", "réparation de téléphones": "telephones", "menuiserie": "menuiserie",
         "pizzeria": "pizzeria", "barbier": "barbier", "institut de beauté": "beaute", "épicerie et fruits": "epicerie", "boutique de vêtements": "vetements", "chaussures": "chaussures", "bijouterie": "bijoux", "animaux et toilettage": "animaux", "meubles et décoration": "deco"}
# Les mêmes métiers en anglais : chaque site existe en espagnol, en français et en anglais
METIERS_EN = ["hair salon", "car garage", "café", "bakery", "building and renovation", "florist", "gym", "electrician", "tapas bar", "gardener", "phone repair", "carpentry", "photographer", "house painting", "holiday rental", "pizzeria", "plumber", "sewing and alterations", "bikes and repairs", "private lessons", "barber shop", "beauty salon", "greengrocer", "clothes shop", "shoe shop", "jeweller", "pet grooming", "furniture and decoration"]
assert len(METIERS_EN) == len(METIERS); EN = {m[0]: x for m, x in zip(METIERS, METIERS_EN)}
HORAIRES = [["09:30-14:00", "17:00-20:30"]] * 5 + [["10:00-14:00"], []]
INTERDIT = re.compile(r"(n[°ºo]\s*1\b|numéro un|número uno|meilleur|mejor(es)?\b|leader|líder|garanti|garantiz|guarantee|number one|\bbest\b|years of experience|happy customers|since (19|20)\d\d|award|100 ?%|\d+ ?%|ans d.expérience|años de experiencia|clients satisfaits|clientes satisfechos|depuis (19|20)\d\d|desde (19|20)\d\d|certifi|récompens|premiad|★|⭐|24 ?h|!)", re.I)


def penser(systeme, contenu, schema, maxi=1800):
    d = json.dumps({"messages": [{"role": "system", "content": systeme}, {"role": "user", "content": contenu}], "max_tokens": maxi, "temperature": .5, "response_format": {"type": "json_schema", "json_schema": {"name": "r", "schema": schema}}}).encode()
    with urllib.request.urlopen(urllib.request.Request(IA, d, {"Content-Type": "application/json"}), timeout=1500) as r: t = json.loads(r.read())["choices"][0]["message"]["content"]
    return json.loads(t[t.index("{"):t.rindex("}") + 1])


# La limite de l'IA est plus large que celle du contrôle : trop serrée, elle coupait les phrases en plein mot (« Vous pouvezcho »)
txt = lambda n: {"type": "string", "minLength": 3, "maxLength": n * 2}; obj = lambda **p: {"type": "object", "properties": p, "required": list(p), "additionalProperties": False}
SERVICE = obj(nom=txt(34), description=txt(90), euros={"type": "integer", "minimum": 3, "maximum": 900}); QUESTION = obj(question=txt(70), reponse=txt(170))
SCHEMA = obj(titre=txt(52), accroche=txt(120), services={"type": "array", "items": SERVICE, "minItems": 5, "maxItems": 5}, maison_titre=txt(46), maison_1=txt(210), maison_2=txt(170), questions={"type": "array", "items": QUESTION, "minItems": 3, "maxItems": 3})
REGLES = (ICI / "METIER.md").read_text("utf8")


def textes(fr, es, nom):
    """L'IA écrit en espagnol, se fait corriger tant qu'il reste une faute, puis traduit."""
    remarque = ""
    for essai in range(7):
        t = penser(REGLES, f"Escribe en español de España los textos de la web de un negocio imaginario. Oficio: {es}. Nombre: {nom}. {"Vende productos: los cinco servicios son cinco productos o encargos concretos. " if es in {m[1] for m in METIERS if m[0] in COMMANDES} else ""}Ciudad: Jerez de la Frontera. Los precios son enteros en euros y creíbles para este oficio.{remarque}", SCHEMA)
        fautes = controle(t)
        if not fautes: break
        remarque = " Tu texto anterior tenía estas faltas, corrígelas: " + "; ".join(fautes); print("  à corriger :", "; ".join(fautes))
    else: raise SystemExit("REFUSÉ : les textes ne passent pas le contrôle")
    f = traduire(t, "Tu traduis de l'espagnol vers un français simple et naturel, avec les accents. Vouvoie toujours (vous, votre), jamais « tu ». Garde le sens exact, les mêmes services dans le même ordre et les mêmes prix. N'ajoute rien.", "fr")
    return t, f, traduire(t, "You translate from Spanish into simple, natural British English. Keep the exact meaning, the same services in the same order and the same prices. Add nothing.", "en")


def traduire(t, consigne, g):
    """Les prix viennent toujours du texte espagnol. Une faute est dite à l'IA, qui la corrige ; avant, elle recommençait sans savoir."""
    remarque = ""
    for essai in range(7):
        f = penser(consigne, json.dumps(t, ensure_ascii=False) + remarque, SCHEMA)
        for a, b in zip(f["services"], t["services"]): a["euros"] = b["euros"]
        fautes = controle(f); tu = re.search(r"\b(tu|ton|ta|tes|toi)\b", json.dumps([f[k] for k in f], ensure_ascii=False), re.I) if g == "fr" else None
        if tu: fautes.append(f"tutoiement « {tu[0]} » : écris vous, votre, vos")
        if not fautes: return f
        remarque = "\n\nTa traduction précédente avait ces fautes, corrige-les en gardant le sens : " + "; ".join(fautes); print("  à corriger", g, ":", "; ".join(fautes))
    raise SystemExit("REFUSÉ : la traduction ne passe pas le contrôle (" + g + ")")


# Une phrase coupée au milieu se voit tout de suite : aucun texte ne finit par un petit mot, une virgule ou rien
fin = lambda x: re.search(r"(?:\b(?:el|la|los|las|un|una|y|o|de|del|al|a|en|con|sin|para|por|que|su|tu|le|les|une|et|ou|du|des|à|au|aux|avec|sans|pour|par|votre|vos|son|sa|ses|ce|cette)|[,;:¿(])\s*$", x.strip(), re.I)
# Une dernière « phrase » d’un seul mot (« Matériel. ») est un reste de phrase coupée
phrase_nue = lambda x: len(re.split(r"(?<=[.!?…])\s+", x.strip())[-1].split()) < 2


def controle(t):
    plat = json.dumps(t, ensure_ascii=False); f = []
    # Chaque texte du site est relu, pas seulement les titres : longueur, phrase finie, mot collé, réponse répétée
    for i, s in enumerate(t["services"], 1):
        if len(s["nom"]) > 34: f.append(f"nom du service {i} trop long : 34 lettres au plus")
        if len(s["description"]) > 110: f.append(f"description du service {i} trop longue : 110 lettres au plus")
        if s["description"].strip()[-1:] not in ".!?…" or fin(s["description"]) or phrase_nue(s["description"]): f.append(f"description du service {i} : écris des phrases entières, finies par un point")
    for i, q in enumerate(t["questions"], 1):
        if len(q["question"]) > 80 or len(q["reponse"]) > 200: f.append(f"question {i} trop longue")
        if not q["question"].strip().endswith("?"): f.append(f"question {i} : il manque le point d’interrogation")
        if q["reponse"].strip()[-1:] not in ".!?…" or fin(q["reponse"]): f.append(f"réponse {i} : écris une phrase entière, finie par un point")
    for k, n in (("accroche", 140), ("maison_titre", 50), ("maison_1", 250), ("maison_2", 210)):
        if len(t[k]) > n: f.append(f"« {k} » trop long : {n} lettres au plus")
    nu = lambda x: re.sub(r"\W+", " ", x.lower()).strip()
    if "?" in t["titre"]: f.append("le titre est une question : dis plutôt un geste ou une image de ce métier")
    if any(nu(q["question"]) == nu(t["titre"]) for q in t["questions"]) or any(nu(q["reponse"]) == nu(t["accroche"]) for q in t["questions"]): f.append("le haut de la page est répété dans les questions")
    if len({nu(s["description"]) for s in t["services"]}) < 5: f.append("descriptions répétées")
    finales = [nu(x) for s in t["services"] for x in re.split(r"[.!?]", s["description"]) if nu(x)]
    if finales and max(finales.count(x) for x in finales) >= 3: f.append("la même phrase revient dans trois services : dis ce que chacun a de différent")
    if (m := INTERDIT.search(plat)): f.append(f"mot interdit « {m[0]} »")
    if len({s["nom"].lower() for s in t["services"]}) < 5: f.append("services répétés")
    if len({s["euros"] for s in t["services"]}) < 3: f.append("prix tous pareils")
    # Le 30/12/2026, un pain à 2,50 € est sorti à 250 € : la description et la case du prix doivent dire la même chose
    for i, s in enumerate(t["services"], 1):
        lus = [float(x.replace(",", ".")) for x in re.findall(r"(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)", s["description"])]
        if lus and all(abs(x - float(s["euros"])) > .005 for x in lus): f.append(f"service {i} : la description dit {lus[0]:g} € mais le prix dit {s['euros']} € : enlève le prix de la description et écris le bon prix")
        elif lus: f.append(f"service {i} : n'écris pas le prix dans la description")
    if len(t["titre"].split()) < 3: f.append("titre trop court")
    if t["titre"].isupper(): f.append("titre en majuscules")
    for k in ("titre", "accroche", "maison_titre", "maison_1", "maison_2"):
        if fin(t[k]): f.append(f"« {k} » est coupé : écris une phrase entière et plus courte")
    if len(t["titre"]) > 44: f.append("titre trop long : 44 lettres au plus")
    if t["titre"].count("?") and not t["titre"].strip().endswith("?"): f.append("titre : une seule phrase")
    for k in ("accroche", "maison_1", "maison_2"):
        if t[k].strip()[-1:] not in ".!?…": f.append(f"« {k} » ne finit pas par un point")
    return f


def lire(u, t=40):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "MAKCISS-createur-de-sites (contact@makcisscapital.com)"}), timeout=t) as r: return r.read(25_000_000)


def demander(q, source):
    """Une question à la bibliothèque. Un refus passager (429, 503) attend le temps demandé, puis recommence."""
    if source == "commons":
        sys.path.insert(0, str(ICI.parent / "modeles")); from photos import commons
        f = lambda: [dict(id=r["id"], url=r["url"], width=r["l"], height=r["h"], source="commons", foreign_landing_url=r["page"]) for r in commons(q)]
    else: f = lambda: json.loads(lire("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "license": "cc0,pdm", "page_size": 20}) + source))["results"]
    for k in range(3):
        try: return f()
        except urllib.error.HTTPError as x:
            if x.code not in (429, 503) or k == 2: raise
            r = str(x.headers.get("Retry-After") or ""); n = min(int(r) if r.isdigit() else 30 * (k + 1), 90); print("  bibliothèque occupée, j'attends", n, "s"); time.sleep(n)


def photo(recherche, metier, deja):
    """Photos libres de droits (CC0, domaine public) par Openverse. L'IA regarde chaque photo et donne son avis."""
    vus, bonnes, mots, occupee = set(), [], recherche.split(), 0; essais = [recherche] + ([" ".join(mots[:2])] if len(mots) > 2 else []) + [mots[0]]
    for q, source in [(q, z) for q in essais for z in ("&source=stocksnap", "commons", "&source=rawpixel", "&license_type=commercial")]:
        if len(bonnes) >= 4 or len(vus) >= 26: break
        if source != "commons" and occupee >= 2: continue      # elle refuse encore après l'attente : on n'insiste plus
        try: L = demander(q, source)
        except Exception as x: print("  recherche muette :", q, source, type(x).__name__, getattr(x, "code", "")); occupee += source != "commons"; time.sleep(4); continue
        print(f"  « {q} » {source.lstrip(chr(38))} : {len(L)} photo(s)"); time.sleep(1.5)
        for r in L:
            if len(bonnes) >= 4 or r["id"] in vus or r["id"] in deja: continue
            if r.get("width") and r.get("height") and (min(r["width"], r["height"]) < 700 or max(r["width"], r["height"]) < 1000): continue
            vus.add(r["id"])
            try: i = ImageOps.exif_transpose(Image.open(io.BytesIO(lire(r["url"])))).convert("RGB")
            except Exception as x: print("  photo illisible :", r["source"], type(x).__name__, getattr(x, "code", "")); continue
            if min(i.size) < 640 or max(i.size) < 960 or max(i.size) / min(i.size) > 2: continue
            p = i.copy(); p.thumbnail((640, 640)); b = io.BytesIO(); p.save(b, "JPEG", quality=85)
            a = penser("Tu choisis les photos d'un site professionnel. Tu es sévère.", [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()}}, {"type": "text", "text": f"Métier : {metier}. Donne : sujet (0 à 10, la photo montre-t-elle ce métier ?), qualite (0 à 10, lumière, netteté, composition d'une photo professionnelle d'aujourd'hui), marque_ou_texte (vrai si on voit un logo, une marque ou un texte lisible), visage (vrai si on reconnaît une personne), dessin (vrai si ce n'est pas une vraie photo), description (ce qu'on voit, en français, 12 mots au plus)."}],
                       obj(sujet={"type": "integer", "minimum": 0, "maximum": 10}, qualite={"type": "integer", "minimum": 0, "maximum": 10}, marque_ou_texte={"type": "boolean"}, visage={"type": "boolean"}, dessin={"type": "boolean"}, description=txt(110)), 220)
            print("  photo", r["source"], i.size, {k: a[k] for k in ("sujet", "qualite", "marque_ou_texte", "visage", "dessin")})
            if a["sujet"] >= 7 and a["qualite"] >= 7 and not (a["marque_ou_texte"] or a["visage"] or a["dessin"]): bonnes.append((a["sujet"] + a["qualite"], r["id"], i, a["description"], r.get("foreign_landing_url")))
    if not bonnes: raise SystemExit(f"REFUSÉ : pas de photo assez bonne pour « {recherche} »")
    m = max(bonnes, key=lambda x: x[0]); deja.add(m[1]); return m


def phototheque(metier):
    """Les photos libres du projet pour ce métier : jusqu'à cinq, l'IA met la plus parlante en grand."""
    R = ICI.parents[1]; cle = STOCK.get(metier); m = next((x for x in json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"] if x["cle"] == cle), None) if cle else None
    if not m: return []
    P, L, vus = json.loads((R / "data/modeles-photos.json").read_text("utf8")), [], set()
    for i in m["idees"]:
        f = i["photo"]["f"]; s = P.get(f, {})
        if s.get("licence") not in ("CC0", "PDM", "Public domain") or not (R / f).is_file() or s.get("source") in vus: continue      # seulement de vraies photos, libres de droits
        im = Image.open(R / f).convert("RGB")
        if min(im.size) < 640 or im.width < 900: continue
        vus.add(s.get("source")); L.append([0, f, im, [i["t"][g][1] for g in ("es", "fr", "en")], s.get("source")])
    for x in L:
        p = x[2].copy(); p.thumbnail((512, 512)); b = io.BytesIO(); p.save(b, "JPEG", quality=85)
        try: a = penser("Tu choisis la grande photo d'un site professionnel. Tu es sévère.", [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()}}, {"type": "text", "text": f"Métier : {metier}. sujet : comprend-on tout de suite ce métier (0 à 10) ? qualite : belle en très grand (0 à 10) ?"}], obj(sujet={"type": "integer", "minimum": 0, "maximum": 10}, qualite={"type": "integer", "minimum": 0, "maximum": 10}), 60); x[0] = 2 * a["sujet"] + a["qualite"]
        except Exception as z: print("  avis impossible", type(z).__name__)
        print("  photothèque", x[1], x[2].size, x[0])
    return sorted(L, key=lambda x: -x[0])[:5]


def presenter(so, cle, nom, metier):
    """Ouvre le site comme un visiteur, le contrôle, puis fait l'image de présentation pour les réseaux."""
    from playwright.sync_api import sync_playwright
    fautes = []
    with sync_playwright() as p:
        n = p.chromium.launch(); V = {}
        for k, w, h in (("pc", 1440, 900), ("tel", 390, 844)):
            g = n.new_page(viewport={"width": w, "height": h}, device_scale_factor=2 if k == "tel" else 1); g.on("pageerror", lambda x: fautes.append("erreur dans la page")); g.goto((so / "site" / ("index.html" if k == "pc" else "fr.html")).as_uri()); g.wait_for_timeout(900)
            if k == "pc" and g.locator("[data-tout]").count(): g.click("[data-tout]"); g.wait_for_timeout(1800)
            if g.evaluate("document.documentElement.scrollWidth") > w: fautes.append("la page déborde : " + k)
            if g.evaluate("[...document.images].some(i=>i.complete&&!i.naturalWidth)"): fautes.append("image cassée")
            V[k] = Image.open(io.BytesIO(g.screenshot())).convert("RGB"); [b.click() for b in g.locator("[data-plus]").all()[:2]]
            if g.locator("[data-plus]").count() and "2 " not in g.locator("[data-total]").inner_text(): fautes.append("le total ne se calcule pas")
            g.fill("[name=nom]", "Ana"); g.locator("form button, button[form]").last.click()
            if not g.locator("[data-reponse]").is_visible(): fautes.append("le formulaire ne répond pas")
        n.close()
    if fautes: raise SystemExit("REFUSÉ : " + ", ".join(sorted(set(fautes))))
    pol = lambda t, v="Bold": ImageFont.truetype(str(so / "t.ttf"), t)
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    x = instantiateVariableFont(TTFont(ICI / "polices" / "schibsted-grotesk-latin-wght-normal.woff2"), {"wght": 800}); x.flavor = None; x.save(so / "t.ttf")
    c = Image.new("RGB", (1080, 1350), (14, 22, 56)); d = ImageDraw.Draw(c); d.text((70, 70), "Un site pour votre", font=pol(74), fill="white"); d.text((70, 150), "commerce", font=pol(74), fill="white")
    c.paste(V["pc"].resize((1010, 631), Image.LANCZOS), (70, 275)); tel = V["tel"].resize((300, 649), Image.LANCZOS); k = Image.new("L", tel.size, 0); ImageDraw.Draw(k).rounded_rectangle((0, 0, 299, 648), 32, fill=255); d.rounded_rectangle((690, 630, 1010, 1299), 42, fill=(6, 10, 26)); c.paste(tel, (700, 640), k)
    d.text((70, 1010), nom, font=pol(58), fill="white"); d.text((70, 1086), "Exemple :", font=pol(32), fill=(201, 207, 234)); d.text((70, 1126), metier, font=pol(32), fill=(201, 207, 234)); d.text((70, 1244), "makcisscapital.com", font=pol(38), fill=(224, 161, 0)); c.save(so / "creation.jpg", quality=90)
    V["pc"].resize((1200, 750), Image.LANCZOS).save(so / "apercu.jpg", quality=82); (so / "t.ttf").unlink()


def fiche(cle, titre, metier, note):
    return {"titre": titre, "genre": "site", "commerce": metier, "prix_conseille": "149 €", "fichier": "creation.jpg", "note": note,
            "legende": f"Un site clair, des prix lisibles, un bouton pour écrire : voilà un exemple pour ce métier : {metier}. (Commerce imaginaire.)\n\nVous avez un commerce ? Votre site, prêt en quelques minutes. Essai de 7 jours gratuit, sans carte bancaire.\nPour en parler : makcisscapital.com/contact.html\n\n#siteweb #commerce #{re.sub(r'[^a-zàâçéèêëîïôûùüÿœ]', '', metier.split(' ')[0].lower())}",
            "legende_es": "Una web clara, precios a la vista y un botón para escribir. (Negocio imaginario.)\n\n¿Tienes un negocio? Tu web, lista en unos minutos. Prueba gratis de 7 días, sin tarjeta.\nmakcisscapital.com/contact.html", "legende_en": "A clear website, visible prices and one button to write. (Imaginary business.)\n\nmakcisscapital.com/contact.html"}


if __name__ == "__main__":
    so = Path(sys.argv[1]).resolve(); cle = so.name; jour = datetime.date.today().toordinal(); so.mkdir(parents=True, exist_ok=True); src = so / "source"; src.mkdir(exist_ok=True)
    choisis = [m for m in METIERS if len(sys.argv) > 2 and m[0] == sys.argv[2]] or [METIERS[(jour + 7 * n) % len(METIERS)] for n in range(4)]
    if len(sys.argv) <= 2 or not sys.argv[2]:      # jamais deux fois le même métier : ceux déjà faits passent à la fin, du plus ancien au plus récent
        try:
            rq = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/atelier_deja", b"{}", {"apikey": "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", "Content-Type": "application/json"})
            faits = [x["commerce"] for x in json.load(urllib.request.urlopen(rq, timeout=30))]
        except Exception as x: faits = []; print("mémoire illisible :", x)
        neufs = [m for i in range(len(METIERS)) for m in [METIERS[(jour + 7 * i) % len(METIERS)]] if m[0] not in faits] if len(METIERS) % 7 else [m for m in METIERS if m[0] not in faits]
        choisis = (neufs + sorted((m for m in METIERS if m[0] in faits), key=lambda m: -faits.index(m[0]))); print("déjà faits :", faits)
    if len(sys.argv) <= 2 or not sys.argv[2]: choisis = sorted(choisis, key=lambda m: (m[0] in faits, m[0] not in STOCK))[:4]      # d'abord les nouveaux métiers qui ont déjà leurs photos
    for n, (fr, es, nom, q1, q2, palette, lettres, mise) in enumerate(choisis):      # un métier sans bonne photo ou sans bon texte : on passe au suivant
        print("Métier :", fr)
        try:
            t, f, a = textes(fr, es, nom); S = phototheque(fr)
            if len(S) < 2: deja = set(); u = photo(q1, fr, deja); v = photo(q2, fr, deja); S = [[0, "", u[2], [es, u[3], EN[fr]], u[4]], [0, "", v[2], [es, v[3], EN[fr]], v[4]]]
            break
        except SystemExit as x:
            print(x)
            if n == len(choisis) - 1: raise
    for k, x in enumerate(S): x[2].save(src / f"p{k}.jpg", quality=93)
    def lang(x, g, metier, alts, note):
        eur = lambda n: f"{n} €"
        return dict(metier=metier, titre=x["titre"].rstrip("."), accroche=x["accroche"], alt_une=alts[0], alt_detail=alts[1], alt_galerie=alts[2:], services=[[s["nom"], s["description"], eur(s["euros"])] for s in x["services"]], note_prix=note, maison=[x["maison_titre"].rstrip("."), x["maison_1"], x["maison_2"]], questions=[[q["question"], q["reponse"]] for q in x["questions"]], adresse=["Calle del Ejemplo, 8", "11400 Jerez de la Frontera"])
    F = dict(modele="vitrine", action="commande" if fr in COMMANDES else "rendez-vous", exemple=True, nom=nom, langues=["es", "fr", "en"], palette=palette, lettres=lettres, mise=mise, tel="600 000 000", whatsapp="", fuseau="Europe/Madrid", horaires=HORAIRES, url=f"https://makcisscapital.com/sites/{cle}/", sources_photos=[x[4] for x in S], galerie=len(S) - 2 if len(S) >= 5 else 0, credit_photo={"es": "Fotos libres de derechos", "fr": "Photos libres de droits", "en": "Royalty-free photos"},
             photos={"une": {"fichier": "p0.jpg", "large": 1700}, "detail": {"fichier": "p1.jpg", "large": 1300}, "partage": {"fichier": "p0.jpg", "large": 1200}, **({"g" + "abc"[k - 2]: {"fichier": f"p{k}.jpg", "large": 900} for k in range(2, len(S))} if len(S) >= 5 else {})},
             textes={"es": lang(t, "es", es, [x[3][0] for x in S], "Precios de ejemplo."), "fr": lang(f, "fr", fr, [x[3][1] for x in S], "Prix d’exemple."), "en": lang(a, "en", EN[fr], [x[3][2] for x in S], "Sample prices.")})
    (src / "fiche-site.json").write_text(json.dumps(F, ensure_ascii=False, indent=1), "utf8")
    subprocess.run([sys.executable, str(ICI / "fabriquer_site.py"), str(src / "fiche-site.json"), str(so / "site")], check=True); presenter(so, cle, nom, fr)
    (so / "fiche.json").write_text(json.dumps(fiche(cle, f"Site pour {fr} : {nom}", fr, "Créé seul par l’Agent Créateur de sites. Textes écrits par l’IA, photos libres de droits. Commerce imaginaire. Regardez les mots et la photo avant de publier."), ensure_ascii=False, indent=1), "utf8"); print("PRÊT À VALIDER")
