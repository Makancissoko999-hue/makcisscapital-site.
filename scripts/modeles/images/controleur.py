"""L'Agent Contrôleur. Il regarde chaque image de l'Agent Image comme un directeur artistique, garde les belles, fait refaire les autres, et retient les fautes.

Sa mémoire est le fichier controle.json de la branche claude/images-controle (l'Agent Image et l'Agent Penseur la lisent) :
  images : {"bijoux-01": {"k": 0, "etat": "bonne" | "refaire" | "aide", "raison": "...", "x": 50, "y": 50, "scene": "nouvelle scène si l'ancienne ratait toujours"}}      fautes : ce qui a raté, pour ne plus le refaire
Une image refaite porte un numéro : bijoux-01, puis bijoux-01_1, bijoux-01_2…   Après deux ratées, un cerveau fort réécrit la scène. Après six, il demande l'aide du fondateur.
Un avis donné à la main (avis.json : "garage-01_4": {"bonne": false, "raison": "...", "scene": "..."}) passe avant celui de l'IA.
Usage : controleur.py regarder MINUTES | ranger | examen     (dossiers : etat/ = mémoire, sorties/ = images)"""
import base64, collections, io, json, os, re, subprocess, sys, time, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
ICI = Path(__file__).resolve().parent; R = ICI.parents[2]; sys.path[:0] = [str(ICI), str(ICI.parent)]; import creer
ETAT = R / "etat/controle.json"; IMG = R / "sorties"
note = {"type": "integer", "minimum": 0, "maximum": 10}; oui = {"type": "boolean"}; pc = {"type": "integer", "minimum": 0, "maximum": 100}
P = dict(objets={"type": "string", "minLength": 5, "maxLength": 200}, utile={"type": "string", "minLength": 5, "maxLength": 160}, sans_logique=oui, en_trop={"type": "string", "maxLength": 90}, objet_en_trop=oui, texte_ou_logo=oui, corps_deforme=oui, erreur={"type": "string", "maxLength": 110}, geste_impossible=oui, faux_outil=oui, scene=note, qualite=note, sujet_x=pc, sujet_y=pc)

# Le premier regard : il ne sait ni le métier ni la scène demandée. Sinon il récite la consigne au lieu de regarder (examen du 1er janvier 2027 : une clé géante sur un four acceptée)
NEUF = dict(description={"type": "string", "minLength": 20, "maxLength": 420}, etrange={"type": "string", "minLength": 3, "maxLength": 160}, vraie_vie=oui, coupe_en_deux=oui, collage=oui, intrus={"type": "string", "maxLength": 90}, intrus_present=oui, mauvaise_taille={"type": "string", "maxLength": 90}, taille_fausse=oui, defaut_objet={"type": "string", "maxLength": 120}, objet_impossible=oui)


def lire(): return json.loads(ETAT.read_text("utf8")) if ETAT.exists() else dict(images={}, fautes=[])
def ecrire(C): ETAT.parent.mkdir(exist_ok=True); C["fautes"] = C["fautes"][-300:]; ETAT.write_text(json.dumps(C, ensure_ascii=False, indent=0), "utf8")


def vue(im):
    p = im.copy(); p.thumbnail((896, 896)); b = io.BytesIO(); p.save(b, "JPEG", quality=90); return {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()}}


def demander(im, texte, props):
    """im : une image, ou plusieurs vues de la même image."""
    d = json.dumps({"messages": [{"role": "system", "content": "Tu contrôles des images de publicité avant la vente. Tu décris seulement ce que tu vois vraiment, coins et bords compris."}, {"role": "user", "content": [*map(vue, im if isinstance(im, list) else [im]), {"type": "text", "text": texte}]}],
                    "max_tokens": 800, "temperature": 0, "response_format": {"type": "json_schema", "json_schema": {"name": "r", "schema": {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}}}}).encode()
    with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8080/v1/chat/completions", d, {"Content-Type": "application/json"}), timeout=900) as r: return json.loads(json.loads(r.read())["choices"][0]["message"]["content"])


def avis_main(): return json.loads((ICI / "avis.json").read_text("utf8"))


METHODE = json.loads((ICI / "methode.json").read_text("utf8"))


METIERS_A_CLES = ("garage", "immobilier", "plombier", "renovation")
def cle_sans_raison(vu, metier):
    """L'IA qui dessine met souvent une clé de porte n'importe où : sur un four, un mur, un morceau de bois. Hors des métiers à clés, c'est toujours une faute."""
    return bool(metier) and metier not in METIERS_A_CLES and bool(re.search(r"\bclés?\b(?! (à |anglaise|plate|allen|usb))", re.sub(r"(sans|aucune?|pas de) [^,.]*", "", vu.lower())))


def regard_neuf(im):
    """Renvoie (ce qui cloche ou "", ce qu'il a vu). L'image entière, puis le haut et le bas agrandis : les intrus sont souvent petits, sur un mur ou dans un coin."""
    l, h = im.size; b = demander([im, im.crop((0, 0, l, h * 11 // 20)), im.crop((0, h * 9 // 20, l, h)), im.crop((l // 5, h // 4, l * 4 // 5, h * 3 // 4))], "Voici une photo, puis sa moitié haute agrandie, puis sa moitié basse agrandie, puis son centre agrandi. Une machine l'a peut-être fabriquée, avec des erreurs. Cherche-les comme un inspecteur. "
        "description : chaque objet et sa place, y compris sur les murs, au fond et dans les coins. etrange : la chose la plus étrange de la photo. vraie_vie : vrai si on pourrait prendre cette photo telle quelle dans la vraie vie, sans montage. "
        "coupe_en_deux : vrai si un visage, un corps, un animal ou un objet est partagé en deux moitiés par une ligne, ou fondu dans un mur ou dans un autre objet. collage : vrai si l'image est faite de plusieurs morceaux, ou si une bande ou un cadre vide la coupe. "
        "intrus : l'objet qui n'a aucune raison d'être à cet endroit (une clé accrochée à un four, un outil posé à côté d'un plat), sinon « rien ». intrus_present : vrai seulement s'il y en a un. Une lampe, un meuble, une plante ou de la vaisselle à leur place ne sont pas des intrus. "
        "mauvaise_taille : l'objet bien plus grand ou bien plus petit que dans la vraie vie, comparé aux mains, aux personnes ou aux meubles, ou l'objet qui a la forme d'un autre (un outil géant au mur), sinon « rien ». taille_fausse : vrai seulement s'il y en a un ; un objet photographié de près n'est pas géant. "
        "defaut_objet : regarde l'objet principal pièce par pièce (lames, manche, charnière, poignée, pieds) : ce qui manque, ce qui est mal monté, ce qui traverse un autre objet, sinon « rien ». objet_impossible : vrai seulement si cet objet ne pourrait pas exister ou pas marcher.", NEUF)
    for faute, r in ((b["coupe_en_deux"], "coupé en deux ou fondu : " + b["etrange"]), (b["collage"], "morceaux collés : " + b["etrange"]), (b["intrus_present"], "objet en trop : " + b["intrus"]), (b["taille_fausse"], "objet de taille fausse : " + b["mauvaise_taille"]), (b["objet_impossible"], "objet impossible : " + b["defaut_objet"]), (not b["vraie_vie"], "impossible dans la vraie vie : " + b["etrange"])):
        if faute: return r, b
    return "", b


def juger(im, scene, metier=""):
    """Renvoie (raison du refus ou "", avis)."""
    im = im.convert("RGB"); g = im.convert("L").resize((400, 500)); nettete = max(sum(v * v for v in l) / len(l) for l in [[p - 128 for p in g.filter(ImageFilter.Kernel((3, 3), (0, 1, 0, 1, -4, 1, 0, 1, 0), 1, 128)).crop((x, y, x + 100, y + 100)).getdata()] for x in range(0, 400, 100) for y in range(0, 500, 100)])
    if nettete < 25: return "image floue ou vide", dict(nettete=round(nettete))
    faute, b = regard_neuf(im)
    if not faute and cle_sans_raison(b["description"], metier): faute = "clé sans raison : " + b["etrange"]
    if faute: return faute, dict(neuf=b, nettete=round(nettete), sujet_x=50, sujet_y=50)
    a = demander(im, f"Cette photo est pour ce métier : {metier or 'commerce'}. Un premier inspecteur y a vu : « {b['description']} ». On avait demandé cette scène : « {scene} ».\nobjets : la liste de tout ce que tu vois, coin par coin. utile : réponds comme à un client qui demande « que se passe-t-il ici, et à quoi ça sert ? ». sans_logique : vrai si cette réponse n'a pas de sens pour quelqu'un du métier, ou si l'objet n'existe pas dans la vraie vie. en_trop : l'objet qui n'a rien à faire dans cette scène (appareil photo collé dans un coin, membre en plus, objet flottant sans raison), sinon « rien ». objet_en_trop : vrai seulement s'il y en a un. "
        "texte_ou_logo : il y a un mot, des lettres, des chiffres, une marque, un logo ou un filigrane, même petit, coupé, flou ou illisible. corps_deforme : une main, un visage, un corps ou un animal est mal formé (doigts en trop, bras impossible, yeux de travers). erreur : ce qui ferait rire quelqu'un du métier (un liquide versé à côté, un outil tenu à l'envers, un objet fondu dans un autre), sinon « rien ». geste_impossible : vrai seulement s'il y a une telle erreur. faux_outil : vrai si une personne de ce métier ne reconnaîtrait pas son vrai outil ou son vrai produit (outils soudés entre eux, clés de porte à la place de clés de plombier, pinceau à deux têtes, liquide qui sort des doigts). scene : l'image montre bien le sujet demandé (0 à 10). "
        "qualite : photo de publicité de 2026, nette, belle lumière, digne d'une agence (0 à 10). sujet_x et sujet_y : le centre du sujet principal, en pour cent depuis la gauche et depuis le haut.", P)
    a["nettete"] = round(nettete); a["neuf"] = b
    for faute, r in ((a["objet_en_trop"], "objet en trop : " + a["en_trop"]), (a["texte_ou_logo"] or bool(re.search(r"\b(lettres?|inscriptions?|logos?|filigranes?|chiffres?|textes?)\b", re.sub(r"(sans|aucune?|pas de) [^,.]*", "", a["objets"].lower()))), "texte ou logo visible"), (a["corps_deforme"], "corps ou mains mal formés"), (a["geste_impossible"], "geste impossible : " + a["erreur"]), (a["sans_logique"], "ne sert à rien : " + a["utile"]), (a["faux_outil"], "outil ou produit impossible pour ce métier"), (a["scene"] < 7, "ne montre pas la scène demandée"), (a["qualite"] < 7, "pas assez belle")):
        if faute: return r, a
    return "", a


def nouvelle_scene(cle, scene, x, C):
    """Deux ratées de suite : ce n'est pas la chance, c'est la consigne. Un cerveau fort l'écrit autrement, avec la mémoire des fautes."""
    from penseur import grand
    F = "\n".join(f"- {f['raison']} (scène : {f['scene'][:110]})" for f in C["fautes"][-25:])
    r = grand("inventer", "Tu écris en anglais des scènes pour une IA qui crée des photos de publicité. Une scène simple, un seul sujet fort, peu de mains visibles, rien de technique. Règles : " + " ".join(METHODE["regles"]) + " Ne nomme jamais l'appareil photo, l'objectif ni le studio, sinon l'IA les dessine. Aucun texte, aucune marque, aucune célébrité.",
              f"Cette scène rate toujours : « {scene} ». Raisons : {'; '.join(x.get('raisons', []))}.\nVrais objets de ce métier : {METHODE['metiers'].get(cle.rsplit('-', 1)[0], '')}.\nFautes déjà connues :\n{F}\nÉcris une nouvelle scène, même métier et même idée, de 12 à 28 mots, plus facile à réussir. Réponds en JSON : {{\"scene\":\"...\"}}")
    s = str(r.get("scene", "")).strip(); return s if 8 <= len(s.split()) <= 40 and not creer.pieges(s) else None


def regarder(minutes):
    C = lire(); MAIN = avis_main(); S = {c: (l, s) for c, l, s in creer.scenes()}; fin = time.time() + minutes * 60; n = collections.Counter()
    for cle, (lum, scene) in S.items():
        x = C["images"].get(cle, {}); k = x.get("k", 0) + (x.get("etat") == "refaire"); f = IMG / f"{creer.nom(cle, k)}.jpg"
        main = MAIN.get(f.stem); sc = x.get("scene") or scene
        # Une photo déjà acceptée peut être refusée à la main : elle reste en place jusqu'à l'arrivée de la nouvelle
        if main and not main["bonne"]: pass
        elif x.get("etat") in ("bonne", "aide") or not f.exists(): continue
        if not main and time.time() > fin: n["pas encore vues"] += 1; continue
        try: raison, a = ("" if main["bonne"] else main["raison"], dict(main="avis donné à la main", sujet_x=main.get("x", 50), sujet_y=main.get("y", 50))) if main else juger(Image.open(f), sc, cle.rsplit("-", 1)[0])
        except Exception as e: print("avis impossible, il regardera au prochain passage :", f.stem, type(e).__name__); n["sans avis"] += 1; continue
        print("REFUSÉE" if raison else "BONNE  ", f.stem, raison, json.dumps(a, ensure_ascii=False), flush=True)
        y = dict(x, k=k, x=a.get("sujet_x", 50), y=a.get("sujet_y", 50))
        if not raison: y.update(etat="bonne", raison=""); n["bonnes"] += 1
        else:
            y.update(etat="refaire", raison=raison, raisons=(x.get("raisons", []) + [raison])[-6:]); C["fautes"].append(dict(raison=raison, scene=sc)); n["refusées"] += 1
            if main and main.get("scene"): y["scene"] = main["scene"]; print("   nouvelle scène, écrite à la main :", y["scene"])
            elif k >= 5: y["etat"] = "aide"; n["demande votre aide"] += 1
            elif k >= 1:
                try: y["scene"] = nouvelle_scene(cle, sc, y, C) or sc; print("   nouvelle scène :", y["scene"])
                except Exception as e: print("   cerveaux forts indisponibles, on change seulement le tirage :", str(e)[:120])
        C["images"][cle] = y; ecrire(C)
    ecrire(C); print("BILAN", dict(n), "| total bonnes :", sum(x["etat"] == "bonne" for x in C["images"].values()), "sur", len(S))


def ranger():
    """Met chaque image acceptée dans le marché, à sa place. Il n'agit que si « Créations » est déjà publié. Il écrit la liste des idées touchées pour refaire leurs vignettes."""
    from lire_idees import metiers; from teintes import teintes
    fd, fp = R / "data/modeles.json", R / "data/modeles-photos.json"; so = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "rangees.txt"; so.write_text("")
    if not fd.exists(): print("Créations n'est pas encore publié : rien à ranger"); return
    D, S, C = json.loads(fd.read_text("utf8")), json.loads(fp.read_text("utf8")), lire(); MAIN = avis_main(); M = {m["cle"]: m for m in D["metiers"]}; faites = []
    for m in metiers():
        for i in m["idees"]:
            c = C["images"].get(i["cle"], {}); f = IMG / f"{creer.nom(i['cle'], c.get('k', 0))}.jpg"
            if c.get("etat") != "bonne" or not f.exists(): continue
            n = f"modeles/{i['cle']}.webp"; d = M.get(m["cle"]) or dict(cle=m["cle"], noms=m["noms"], enseigne=m["enseigne"], idees=[]); a = next((x for x in d["idees"] if x["cle"] == i["cle"]), None)
            if a and S.get(n, {}).get("version") == f.stem: continue
            # Tant que son niveau n'est pas prouvé, une nouvelle photo attend le oui du fondateur (avis.json). Pour arrêter cette règle : montrer_avant = false dans methode.json
            if METHODE["montrer_avant"] and not MAIN.get(f.stem, {}).get("bonne"): print("à montrer avant de publier :", f.stem); continue
            im = Image.open(f).convert("RGB"); im.save(R / n, quality=84, method=6); p = im.copy(); p.thumbnail((560, 560)); p.save(R / f"modeles/{i['cle']}-p.webp", quality=76, method=6)
            v = dict(cle=i["cle"], angle=i["angle"], prix=i["prix"], t=i["t"], photo=dict(f=n, x=c["x"], y=c["y"]), teintes=teintes(im), neuf=1); S[n] = dict(source="image créée par IA", auteur="Agent Image, Z-Image-Turbo", licence="Apache 2.0", version=f.stem)
            if a: a.update(v)
            else: d["idees"].append(v); d["idees"].sort(key=lambda x: int(x["cle"].rsplit("-", 1)[1]))
            if m["cle"] not in M: M[m["cle"]] = d; D["metiers"].append(d)
            faites.append(i["cle"])
    if not faites: print("Rien de nouveau à ranger"); return
    fd.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8"); fp.write_text(json.dumps(S, ensure_ascii=False, indent=0), "utf8"); so.write_text(" ".join(faites)); print(len(faites), "rangées :", *faites)


def examen():
    """L'examen du contrôleur : il doit accepter les belles et refuser les ratées. On le repasse à chaque changement de ses règles."""
    S = {c: s for c, _, s in creer.scenes()}; B = [IMG / f"{c}.jpg" for c in ("animaux-01", "beaute-01", "bijoux-01", "coiffure-01") if (IMG / f"{c}.jpg").exists()]; E = [(f"belle {f.stem}", Image.open(f).convert("RGB"), S[f.stem], True, f.stem.rsplit("-", 1)[0]) for f in B]
    for f, c in (("objet-en-trop", "bijoux-01"), ("lettres-et-huile-a-cote", "garage-01"), ("lettres-au-bord", "cafe-01")): E.append((f, Image.open(ICI / f"examen/{f}.jpg"), S[c], False))
    for f, c in (("huile-qui-sort-des-doigts", "garage-01"), ("fausses-cles-soudees", "plombier-08"), ("pinceau-a-deux-tetes", "menage-08")): E.append((f, Image.open(ICI / f"examen/{f}.jpg"), S[c], False, c.rsplit("-", 1)[0]))
    for c in ("pizzeria-06", "jardin-08", "telephones-10", "immobilier-03", "pizzeria-09", "restaurant-01", "beaute-05", "menuiserie-08", "barbier-03"): E.append(("bizarre " + c, Image.open(ICI / f"examen/bizarre-{c}.webp"), S[c], False, c.rsplit("-", 1)[0]))
    for c in ("pizzeria-01", "fleurs-01", "cafe-01", "jardin-01", "restaurant-02", "immobilier-01"): E.append(("belle " + c, Image.open(ICI / f"examen/belle-{c}.webp"), S[c], True, c.rsplit("-", 1)[0]))
    if len(B) > 1: E.append(("mauvais sujet", Image.open(B[0]).convert("RGB"), S[B[1].stem], False))
    im = Image.open(B[0]).convert("RGB"); E.append(("floue", im.filter(ImageFilter.GaussianBlur(9)), S[B[0].stem], False))
    t = im.copy(); d = ImageDraw.Draw(t)
    from PIL import ImageFont
    d.text((90, 760), "SHUTTERSTOCK", fill="white", font=ImageFont.load_default(84)); E.append(("filigrane", t, S[B[0].stem], False)); juste = 0
    part, parts = int(os.environ.get("PART") or 0), int(os.environ.get("PARTS") or 1); E = E[part::parts]   # quatre ordinateurs se partagent l'examen
    for nom, im, sc, bien, *m in E:
        r, a = juger(im, sc, *m); ok = (not r) == bien; juste += ok; print("JUSTE" if ok else "ERREUR", "|", nom, "| réponse :", r or "bonne", "|", json.dumps(a, ensure_ascii=False), flush=True)
    print(f"EXAMEN : {juste} sur {len(E)}"); sys.exit(juste < len(E))


if __name__ == "__main__": {"regarder": lambda: regarder(float(sys.argv[2])), "ranger": ranger, "examen": examen}[sys.argv[1]]()
