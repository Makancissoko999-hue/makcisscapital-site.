"""L'Agent Penseur. Il invente sans fin de nouvelles idées pour « Créations », avec la méthode de METHODE.md, et n'en garde que peu.

1. il tire une situation que personne n'a encore traitée : métier × client × moment × besoin × ton ;  2. il écrit 8 idées ;  3. les règles en jettent ;
4. un juge sévère note le reste ;  5. il compare avec tout ce qui existe ;  6. il traduit et fait relire ;  7. il trouve une vraie photo libre et la regarde ;
8. il dessine l'affiche, la regarde et refuse si elle ne mérite pas d'être vendue ;  9. ce que le fondateur a retiré devient une leçon, ce que les gens touchent devient un exemple.
Usage : penseur.py MINUTES      Écrit data/modeles.json, modeles/ et scripts/modeles/journal.json"""
import base64, functools, http.server, io, json, os, random, re, sys, threading, time, unicodedata, urllib.request
from difflib import SequenceMatcher
from pathlib import Path
from PIL import Image
ICI = Path(__file__).resolve().parent; R = ICI.parents[1]; sys.path.insert(0, str(ICI))
from lire_idees import ANGLES; from photos import commons, openverse, lire, regarder; from teintes import teintes
IA = "http://127.0.0.1:8080/v1/chat/completions"; METHODE = (ICI / "METHODE.md").read_text("utf8"); JOURNAL = ICI / "journal.json"; DATA = R / "data/modeles.json"
PORTE = "https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/"; CLE = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"
QUI = ["quelqu'un qui repousse depuis des mois", "une personne pressée entre deux rendez-vous", "un parent avec ses enfants", "un couple", "une personne âgée qui vit seule", "un étudiant avec un petit budget", "un voisin qui passe devant tous les jours sans entrer", "un touriste perdu", "quelqu'un qui a eu une mauvaise expérience ailleurs", "quelqu'un qui cherche un cadeau", "un client fidèle", "une personne qui vient d'arriver en ville", "quelqu'un qui n'ose pas demander le prix", "un patron de petit commerce", "un groupe d'amis", "quelqu'un qui veut se faire plaisir sans le dire", "un perfectionniste", "quelqu'un qui a essayé de le faire lui-même", "une future mariée ou un futur marié", "quelqu'un qui travaille la nuit", "un sportif fatigué", "une personne qui déteste choisir"]
QUAND = ["un lundi matin", "un dimanche soir", "un jour de pluie", "le premier jour de chaleur", "la semaine de la rentrée", "la veille d'une fête", "à la dernière minute", "juste après les vacances", "la pause de midi", "un soir d'hiver", "le début du printemps", "le jour d'un anniversaire", "une fin de mois difficile", "un samedi plein de monde", "très tôt le matin", "le jour où tout tombe en panne", "avant de recevoir des invités", "la Saint-Valentin", "la fête des mères", "l'été, quand la ville est vide", "le mois de décembre", "un jour sans envie"]
BESOIN = ["gagner du temps", "être rassuré", "ne pas se tromper", "faire durer ce qu'on a déjà", "se sentir attendu", "retrouver un souvenir", "éviter une honte légère", "ne plus y penser", "partager avec quelqu'un", "voir le travail bien fait", "comprendre avant de payer", "se récompenser", "réparer au lieu de jeter", "essayer quelque chose de nouveau", "avoir une place", "manger, dormir ou respirer mieux", "être beau pour soi", "avoir chaud ou avoir frais"]
TON = ["un clin d'œil", "une question directe", "un conseil d'artisan", "une évidence", "une petite exagération", "une phrase de voisin", "un calme total", "un détail très concret", "le contraire de ce qu'on attend", "une phrase qu'on dit à table"]
VIDE = re.compile(r"meilleur|unique|qualité|professionnel|passion|savoir-faire|excellence|expert|rêve|magi[eq]|service|n.attendez|gratuit|garanti|num[ée]ro 1|n° ?1|%|incroyable|imbattable|parfait|guéri|soigne|miracle|satisf|tradition|bien-être|sublim|mejor|único|calidad|pasión|gratis|garantiza|best|quality|passion|perfect|free\b|guarante", re.I)
txt = lambda a, b: {"type": "string", "minLength": a, "maxLength": b}; obj = lambda **p: {"type": "object", "properties": p, "required": list(p), "additionalProperties": False}; note = {"type": "integer", "minimum": 0, "maximum": 10}
IDEE = obj(verite=txt(10, 130), accroche=txt(6, 44), service=txt(4, 27), euros={"type": "integer", "minimum": 1, "maximum": 900}, photo_en=txt(4, 40))


def penser(s, u, schema, chaud=.9, maxi=1600):
    d = json.dumps({"messages": [{"role": "system", "content": s}, {"role": "user", "content": u}], "max_tokens": maxi, "temperature": chaud, "top_p": .95, "response_format": {"type": "json_schema", "json_schema": {"name": "r", "schema": schema}}}).encode()
    with urllib.request.urlopen(urllib.request.Request(IA, d, {"Content-Type": "application/json"}), timeout=1500) as r: t = json.loads(r.read())["choices"][0]["message"]["content"]
    return json.loads(t[t.index("{"):t.rindex("}") + 1])


def net(s): return re.sub(r"[^a-z0-9 ]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
def proche(a, toutes):
    a = net(a); A = {w for w in a.split() if len(w) > 3}
    return any(SequenceMatcher(None, a, b).ratio() > .72 or (A and len(A & {w for w in b.split() if len(w) > 3}) / len(A) > .66) for b in toutes)


def lecons():
    try:
        q = urllib.request.Request(PORTE + "idees_lecons", b"{}", {"apikey": CLE, "Content-Type": "application/json"}); return json.loads(urllib.request.urlopen(q, timeout=20).read()) or {}
    except Exception as x: print("leçons indisponibles :", type(x).__name__); return {}


def choisir(D, J):
    """Le métier le moins servi d'abord ; une fois sur trois, un métier nouveau."""
    M = {m["cle"]: m for m in D["metiers"] + J.get("attente", [])}; n = {k: len(m["idees"]) for k, m in M.items()}
    neufs = [l.split(" ; ") for l in (ICI / "metiers_a_ouvrir.txt").read_text("utf8").splitlines() if l.strip() and l.split(" ; ")[0] not in M]
    ouverts = [m for m in M.values() if len(m["idees"]) < 10]
    if ouverts and random.random() < .7: return min(ouverts, key=lambda m: (len(m["idees"]) < 4, -len(m["idees"]), random.random()))
    if neufs and random.random() < .6:
        p = random.choice(neufs); m = dict(cle=p[0], noms=dict(fr=p[1], es=p[2], en=p[3]), enseigne=p[4], voix=p[5].strip(), idees=[]); J.setdefault("attente", []).append(m); return m
    return min(M.values(), key=lambda m: (n[m["cle"]] + random.random() * 4))


def inventer(m, J, L, dites):
    for _ in range(40):
        s = [random.choice(x) for x in (QUI, QUAND, BESOIN, TON)]; k = "|".join([m["cle"], *(str(x.index(v)) for x, v in zip((QUI, QUAND, BESOIN, TON), s))])
        if k not in J["situations"]: break
    J["situations"].append(k); fr = m["noms"]["fr"]; refus = "".join(f"\n- « {x['accroche']} » : {x['raison']}" for x in L.get("retirees", [])[:12]); aime = "".join(f"\n- « {x} »" for x in L.get("aimees", [])[:8])
    sys_ = "Tu es le meilleur concepteur-rédacteur d'une petite agence. Tu écris en français simple et juste. Suis cette méthode :\n" + METHODE + (("\nLe patron a retiré ces idées. Ne refais pas la même erreur :" + refus) if refus else "") + (("\nLes gens touchent beaucoup celles-ci :" + aime) if aime else "")
    u = f"Métier : {fr}.\nPersonne : {s[0]}.\nMoment : {s[1]}.\nCe qu'elle veut au fond : {s[2]}.\nTon : {s[3]}.\nDéjà dit, interdit : {'; '.join(i['t']['fr'][0] for i in m['idees'][-14:]) or 'rien'}.\nÉcris 8 idées très différentes. verite : ce que la personne pense sans le dire. accroche : 2 à 7 mots, sans point final. service : ce qui est vendu, nommé simplement. euros : prix juste en Espagne. photo_en : 2 ou 3 mots anglais pour chercher UNE photo de l'objet ou du geste (jamais un visage)."
    L8 = penser(sys_, u, obj(idees={"type": "array", "items": IDEE, "minItems": 8, "maxItems": 8}), .95, 2200)["idees"]; bons = []
    for i in L8:
        a = i["accroche"].strip().rstrip("."); mots = len(a.split())
        if not 2 <= mots <= 8 or VIDE.search(a + " " + i["service"]) or proche(a, dites) or re.search(r"\d", a) or net(fr.split()[0]) in net(a): continue
        i["accroche"] = a[0].upper() + a[1:]; bons.append(i)
    if not bons: return None
    n = penser("Tu es un commerçant qui paie ses publicités avec son propre argent, et tu lis très bien le français. Tu es très dur : 5 est la note d'une phrase correcte mais banale ; 8 veut dire « je l'achète et je la colle sur ma porte » ; 9 et 10 sont rares.", f"Mon commerce : {fr}. Note chaque phrase. claire : on comprend tout de suite. propre : elle ne marcherait pas pour un autre métier. envie : on s'arrête, on sourit ou on se reconnaît. francais : la langue est juste et naturelle.\n" + "\n".join(f"{k}. {i['accroche']} ({i['service']}, {i['euros']} €)" for k, i in enumerate(bons)),
        obj(notes={"type": "array", "minItems": len(bons), "maxItems": len(bons), "items": obj(numero={"type": "integer"}, claire=note, propre=note, envie=note, francais=note)}), .2)["notes"]
    pts = {x["numero"]: min(x["claire"], x["propre"], x["envie"], x["francais"]) * 10 + x["envie"] for x in n}; J["ecrites"] += 8
    for k in sorted(pts, key=pts.get, reverse=True):
        if k in range(len(bons)): print("   ", pts[k], bons[k]["accroche"], "|", bons[k]["service"])
    k = max((k for k in pts if k in range(len(bons))), key=pts.get, default=None)
    return dict(bons[k], situation=s) if k is not None and pts[k] >= 77 else None


def traduire(m, i):
    s = obj(es=txt(4, 46), es_service=txt(3, 28), en=txt(4, 46), en_service=txt(3, 28)); q = f"Commerce : {m['noms']['fr']}. Phrase française : « {i['accroche']} ». Service : « {i['service']} ». Idée derrière : {i['verite']}. Réécris-la en espagnol d'Espagne (tutoiement, ¿ et ¡ si besoin) et en anglais : garde l'idée et le sourire, pas les mots. Courte et naturelle, comme si elle était née dans cette langue."
    for _ in range(3):
        t = penser("Tu es rédacteur publicitaire, natif en espagnol et en anglais.", q, s, .5, 400)
        if any(VIDE.search(t[k]) for k in t): continue
        j = penser("Tu relis des publicités. Tu es natif en espagnol et en anglais. Tu refuses tout ce qui sonne traduit, faux ou bizarre.", f"Français : {i['accroche']} ({i['service']}). Espagnol : {t['es']} ({t['es_service']}). Anglais : {t['en']} ({t['en_service']}).", obj(espagnol=note, anglais=note, sens=note), .1, 120)
        if min(j.values()) >= 8: return dict(fr=[i["accroche"], i["service"]], es=[t["es"].rstrip("."), t["es_service"]], en=[t["en"].rstrip("."), t["en_service"]])
    return None


def chercher(m, i, deja, fin):
    vues, best = 0, None; q0 = i["photo_en"]; mots = q0.split()
    for q in dict.fromkeys([q0, " ".join(mots[:2]), mots[-1]]):
        for f in (lambda: commons(q), lambda: openverse(q, "&source=stocksnap"), lambda: openverse(q, "&category=photograph&size=large")):
            if best and best[0] >= 26 or vues >= 9 or time.time() > fin: break
            try: L = list(f())
            except Exception: time.sleep(3); continue
            for r in L[:8]:
                if vues >= 9 or time.time() > fin: break
                if r["id"] in deja or (r["l"] and r["h"] and (min(r["l"], r["h"]) < 900 or max(r["l"], r["h"]) / min(r["l"], r["h"]) > 1.9)): continue
                try: im = Image.open(io.BytesIO(lire(r["url"]))).convert("RGB")
                except Exception: continue
                if min(im.size) < 850: continue
                vues += 1; a = regarder(im, m["noms"]["fr"], [i["accroche"], i["service"]])
                if a["sujet"] >= 8 and a["qualite"] >= 8 and a["idee"] >= 7 and not (a["marque_ou_texte"] or a["visage_reconnaissable"] or a["dessin"]):
                    n = a["sujet"] + a["qualite"] + a["idee"]
                    if not best or n > best[0]: best = (n, im, r, a)
    return best


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def dessiner_et_juger(m, x):
    """Il regarde l'affiche finie. Il refuse un texte illisible, une photo coupée ou un résultat banal."""
    from playwright.sync_api import sync_playwright
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"
    try:
        with sync_playwright() as p:
            g = p.chromium.launch().new_page(viewport={"width": 640, "height": 800}); g.goto(u + "robots.txt"); g.set_content(f'<base href="{u}"><style>body{{margin:0}}</style><script charset=utf-8 src="/assets/modeles.js"></script>'); g.wait_for_function("window.MakModeles")
            d = dict(angle=x["angle"], metier=m["cle"], voix=m.get("voix"), langue="fr", photo=x["photo"]["f"], x=x["photo"]["x"], y=x["photo"]["y"], teintes=x["teintes"], accroche=x["t"]["fr"][0], service=x["t"]["fr"][1], prix=x["prix"], nom=m["enseigne"], tel="612 34 56 78")
            g.evaluate("async d=>{const r=MakModeles.dessiner(d);document.body.appendChild(r);await Promise.all([...document.images].map(i=>i.decode()));await r.pret}", d); b = g.screenshot(type="jpeg", quality=90)
    finally: sv.shutdown()
    q = f"Voici une affiche finie pour « {m['noms']['fr']} ». lisible : tous les textes se lisent facilement sur le fond. photo : le sujet est bien visible, pas coupé ni caché. ensemble : composition digne d'une vraie agence. acheter : un commerçant paierait 15 € pour elle."
    J = json.dumps({"messages": [{"role": "system", "content": "Tu es directeur artistique, très sévère. 6 est une affiche correcte. 8 mérite d'être vendue."}, {"role": "user", "content": [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b).decode()}}, {"type": "text", "text": q}]}], "max_tokens": 120, "temperature": .1, "response_format": {"type": "json_schema", "json_schema": {"name": "r", "schema": obj(lisible=note, photo=note, ensemble=note, acheter=note)}}}).encode()
    with urllib.request.urlopen(urllib.request.Request(IA, J, {"Content-Type": "application/json"}), timeout=900) as r: a = json.loads(json.loads(r.read())["choices"][0]["message"]["content"])
    print("    affiche :", a); return min(a.values()) >= 7


def main(minutes):
    D = json.loads(DATA.read_text("utf8")); J = json.loads(JOURNAL.read_text("utf8")) if JOURNAL.exists() else dict(situations=[], ecrites=0, gardees=0, refus={}, attente=[]); S = json.loads((R / "data/modeles-photos.json").read_text("utf8")); L = lecons(); fin = time.time() + minutes * 60; faites = []
    dites = [net(v[0]) for m in D["metiers"] + J["attente"] for i in m["idees"] for v in i["t"].values()] + [net(x["accroche"]) for x in L.get("retirees", [])]; deja = {v.get("id") or v.get("source") for v in S.values()}
    rate = lambda r: J["refus"].__setitem__(r, J["refus"].get(r, 0) + 1) or print("   refus :", r)
    while time.time() < fin - 240 and len(faites) < 12:
        m = choisir(D, J); print("\n=", m["cle"], len(m["idees"])); sys.stdout.flush()
        try:
            i = inventer(m, J, L, dites)
            if not i: rate("aucune phrase assez forte"); continue
            t = traduire(m, i)
            if not t: rate("traduction pas naturelle"); continue
            f = chercher(m, i, deja, min(fin, time.time() + 900))
            if not f: rate("pas de photo assez belle"); continue
            _, im, r, a = f; k = max([int(x["cle"].split("-")[1]) for x in m["idees"]] or [0]) + 1; cle = f"{m['cle']}-{k:02d}"; pris = [x["angle"] for x in m["idees"]]
            q = "question" if "?" in t["fr"][0] and pris.count("question") <= len(pris) / 6 else min((x for x in ANGLES if x != "question"), key=lambda x: (pris.count(x), random.random()))
            z = min(1, 1080 / min(im.size)); im = im.resize([round(c * z) for c in im.size], Image.LANCZOS); nf = f"modeles/{cle}.webp"; im.save(R / nf, quality=78, method=6)
            x = dict(cle=cle, angle=q, prix=f"{i['euros']} €", t=t, photo=dict(f=nf, x=a["sujet_x"], y=a["sujet_y"]), teintes=teintes(im))
            if not dessiner_et_juger(m, x): (R / nf).unlink(); rate("affiche pas digne d'être vendue"); continue
            p = im.copy(); p.thumbnail((560, 560)); p.save(R / f"modeles/{cle}-p.webp", quality=72, method=6); m["idees"].append(x); dites += [net(v[0]) for v in t.values()]; deja.add(r["page"]); S[nf] = dict(source=r["page"], auteur=r["auteur"], licence=r["licence"]); J["gardees"] += 1; faites.append(cle); print("   GARDÉE", cle, t)
        except Exception as e: rate("panne : " + type(e).__name__); time.sleep(2)
        for a_ in [y for y in J["attente"] if len(y["idees"]) >= 4]: J["attente"].remove(a_); D["metiers"].append(a_)
    J["situations"] = J["situations"][-60000:]; DATA.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8"); (R / "data/modeles-photos.json").write_text(json.dumps(S, ensure_ascii=False, indent=0), "utf8"); JOURNAL.write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":")), "utf8")
    print("\nFIN :", len(faites), "gardées", faites, "| refus", J["refus"]); (Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "faites.txt").write_text(" ".join(faites))


if __name__ == "__main__": main(float(sys.argv[1]) if len(sys.argv) > 1 else 60)
