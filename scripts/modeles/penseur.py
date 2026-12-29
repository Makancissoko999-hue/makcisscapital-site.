"""L'Agent Penseur. Il invente sans fin de nouvelles idées pour « Créations », avec la méthode de METHODE.md, et n'en garde que peu.

1. il tire une situation que personne n'a encore traitée : métier × client × moment × besoin × ton ;  2. un cerveau fort et gratuit écrit 24 idées en trois langues ;  3. les règles en jettent ;
4. un autre cerveau, très dur, note le reste ;  5. il compare avec tout ce qui existe ;  6. il traduit et fait relire ;  7. il crée une image moderne (Z-Image-Turbo, libre) et la regarde ;
8. il dessine l'affiche, la regarde et refuse si elle ne mérite pas d'être vendue ;  9. ce que le fondateur a retiré devient une leçon, ce que les gens touchent devient un exemple.
Usage : penseur.py MINUTES      Écrit data/modeles.json, modeles/ et scripts/modeles/journal.json"""
import base64, functools, urllib.error, http.server, json, os, random, re, subprocess, sys, threading, time, unicodedata, urllib.request
from difflib import SequenceMatcher
from pathlib import Path
from PIL import Image
ICI = Path(__file__).resolve().parent; R = ICI.parents[1]; sys.path[:0] = [str(ICI), str(ICI / "images")]; import creer
from lire_idees import ANGLES; from photos import regarder; from teintes import teintes
IA = "http://127.0.0.1:8080/v1/chat/completions"; METHODE = (ICI / "METHODE.md").read_text("utf8"); JOURNAL = ICI / "journal.json"; DATA = R / "data/modeles.json"
PORTE = "https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/"; CLE = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei"
QUI = ["quelqu'un qui repousse depuis des mois", "une personne pressée entre deux rendez-vous", "un parent avec ses enfants", "un couple", "une personne âgée qui vit seule", "un étudiant avec un petit budget", "un voisin qui passe devant tous les jours sans entrer", "un touriste perdu", "quelqu'un qui a eu une mauvaise expérience ailleurs", "quelqu'un qui cherche un cadeau", "un client fidèle", "une personne qui vient d'arriver en ville", "quelqu'un qui n'ose pas demander le prix", "un patron de petit commerce", "un groupe d'amis", "quelqu'un qui veut se faire plaisir sans le dire", "un perfectionniste", "quelqu'un qui a essayé de le faire lui-même", "une future mariée ou un futur marié", "quelqu'un qui travaille la nuit", "un sportif fatigué", "une personne qui déteste choisir"]
QUAND = ["un lundi matin", "un dimanche soir", "un jour de pluie", "le premier jour de chaleur", "la semaine de la rentrée", "la veille d'une fête", "à la dernière minute", "juste après les vacances", "la pause de midi", "un soir d'hiver", "le début du printemps", "le jour d'un anniversaire", "une fin de mois difficile", "un samedi plein de monde", "très tôt le matin", "le jour où tout tombe en panne", "avant de recevoir des invités", "la Saint-Valentin", "la fête des mères", "l'été, quand la ville est vide", "le mois de décembre", "un jour sans envie"]
BESOIN = ["gagner du temps", "être rassuré", "ne pas se tromper", "faire durer ce qu'on a déjà", "se sentir attendu", "retrouver un souvenir", "éviter une honte légère", "ne plus y penser", "partager avec quelqu'un", "voir le travail bien fait", "comprendre avant de payer", "se récompenser", "réparer au lieu de jeter", "essayer quelque chose de nouveau", "avoir une place", "manger, dormir ou respirer mieux", "être beau pour soi", "avoir chaud ou avoir frais"]
TON = ["un clin d'œil", "une question directe", "un conseil d'artisan", "une évidence", "une petite exagération", "une phrase de voisin", "un calme total", "un détail très concret", "le contraire de ce qu'on attend", "une phrase qu'on dit à table"]
VIDE = re.compile(r"meilleur|unique|qualité|professionnel|passion|savoir-faire|excellence|expert|rêve|magi[eq]|service|n.attendez|gratuit|garanti|num[ée]ro 1|n° ?1|%|incroyable|imbattable|parfait|guéri|soigne|miracle|satisf|tradition|bien-être|sublim|mejor|único|calidad|pasión|gratis|garantiza|best|quality|passion|perfect|free\b|guarante", re.I)
txt = lambda a, b: {"type": "string", "minLength": a, "maxLength": b}; obj = lambda **p: {"type": "object", "properties": p, "required": list(p), "additionalProperties": False}; note = {"type": "integer", "minimum": 0, "maximum": 10}


def net(s): return re.sub(r"[^a-z0-9 ]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
def proche(a, toutes):
    a = net(a); A = {w for w in a.split() if len(w) > 3}
    return any(SequenceMatcher(None, a, b).ratio() > .72 or (A and len(A & {w for w in b.split() if len(w) > 3}) / len(A) > .66) for b in toutes)


def lecons():
    try:
        q = urllib.request.Request(PORTE + "idees_lecons", b"{}", {"apikey": CLE, "Content-Type": "application/json"}); return json.loads(urllib.request.urlopen(q, timeout=20).read()) or {}
    except Exception as x: print("leçons indisponibles :", type(x).__name__); return {}


def fautes():
    """Ce que l'Agent Contrôleur a refusé : on ne refait pas la même erreur dans les nouvelles images."""
    try: F = json.loads(urllib.request.urlopen("https://raw.githubusercontent.com/Makancissoko999-hue/makcisscapital-site./claude/images-controle/controle.json", timeout=20).read())["fautes"][-12:]
    except Exception: return ""
    return "".join(f"\n- {x['raison']} (scène : {x['scene'][:90]})" for x in F)


def choisir(D, J):
    """Le métier le moins servi d'abord ; une fois sur trois, un métier nouveau."""
    M = {m["cle"]: m for m in D["metiers"] + J.get("attente", [])}; n = {k: len(m["idees"]) for k, m in M.items()}
    neufs = [l.split(" ; ") for l in (ICI / "metiers_a_ouvrir.txt").read_text("utf8").splitlines() if l.strip() and l.split(" ; ")[0] not in M]
    ouverts = [m for m in M.values() if len(m["idees"]) < 10]
    if ouverts and random.random() < .7: return min(ouverts, key=lambda m: (len(m["idees"]) < 4, -len(m["idees"]), random.random()))
    if neufs and random.random() < .6:
        p = random.choice(neufs); m = dict(cle=p[0], noms=dict(fr=p[1], es=p[2], en=p[3]), enseigne=p[4], voix=p[5].strip(), idees=[]); J.setdefault("attente", []).append(m); return m
    return min(M.values(), key=lambda m: (n[m["cle"]] + random.random() * 4))


def grand(role, systeme, demande):
    """Les cerveaux forts et gratuits du fondateur, derrière leur porte. Sans eux, l'agent n'invente rien : la petite IA locale n'écrit pas assez bien."""
    if not os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"): raise RuntimeError("pas d'identité GitHub")
    q = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=makciss-penseur", headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}); j = json.loads(urllib.request.urlopen(q, timeout=20).read())["value"]
    q = urllib.request.Request(PORTE.replace("/rest/v1/rpc/", "/functions/v1/penseur"), json.dumps(dict(role=role, systeme=systeme, demande=demande)).encode(), {"Content-Type": "application/json", "x-github-identite": j})
    try: r = json.loads(urllib.request.urlopen(q, timeout=280).read())
    except urllib.error.HTTPError as e: raise RuntimeError(f"cerveaux {e.code} {e.read()[:300].decode('utf8', 'ignore')}")
    print("   (", role, ":", r["modele"], ")"); return r["reponse"]


def inventer(m, J, L, dites):
    """Six situations neuves, quatre idées pour chacune, dans les trois langues ; puis un autre cerveau les juge."""
    fr = m["noms"]["fr"]; S = []
    for _ in range(200):
        s = [random.choice(x) for x in (QUI, QUAND, BESOIN, TON)]; k = "|".join([m["cle"], *(str(x.index(v)) for x, v in zip((QUI, QUAND, BESOIN, TON), s))])
        if k not in J["situations"]: J["situations"].append(k); S.append(s)
        if len(S) == 6: break
    refus = "".join(f"\n- « {x['accroche']} » : {x['raison']}" for x in L.get("retirees", [])[:25]); aime = "".join(f"\n- « {x} »" for x in L.get("aimees", [])[:8])
    sys_ = "Tu es le meilleur concepteur-rédacteur d'une agence. Tu écris dans un français simple et juste, un espagnol d'Espagne naturel et un anglais naturel. Tu suis cette méthode :\n" + METHODE + (("\nLe patron a retiré ces idées. Ne refais pas la même erreur :" + refus) if refus else "") + (("\nLes gens touchent beaucoup celles-ci :" + aime) if aime else "")
    rates = fautes(); sys_ += ("\nImages ratées à ne pas refaire :" + rates) if rates else ""
    u = (f"Métier : {fr} ({m['noms']['es']} / {m['noms']['en']}).\nSituations :\n" + "\n".join(f"{n}. {s[0]}, {s[1]}. Au fond, cette personne veut : {s[2]}. Ton : {s[3]}." for n, s in enumerate(S)) + f"\nDéjà dit, interdit : {'; '.join(i['t']['fr'][0] for i in m['idees'][-40:]) or 'rien'}.\n"
         "Écris 4 idées très différentes par situation, 24 en tout. Réponds seulement en JSON : {\"idees\":[{\"verite\":\"ce que la personne pense sans le dire\",\"fr\":\"accroche, 2 à 7 mots, 44 signes au plus, sans point final\",\"es\":\"la même idée, née en espagnol, tutoiement\",\"en\":\"the same idea, born in English\",\"service_fr\":\"ce qui est vendu, nommé simplement, 26 signes au plus\",\"service_es\":\"\",\"service_en\":\"\",\"euros\":prix juste en Espagne, nombre entier,\"scene\":\"en anglais, 15 à 30 mots : la photo de publicité de 2026 qui répond à la phrase. Un seul sujet fort, un détail inattendu ou drôle, une couleur de fond précise. Aucun texte, aucune marque, aucune célébrité\",\"lumiere\":\"S studio couleur au flash, N intérieur clair et actuel, ou D nuit premium\"}]}")
    bons = []
    for i in grand("inventer", sys_, u).get("idees", []):
        try:
            t = {g: [str(i[g]).strip().strip("«»\"“” ").rstrip("."), str(i["service_" + g]).strip().rstrip(".")] for g in ("fr", "es", "en")}; euros = int(float(i["euros"]))
        except (KeyError, ValueError, TypeError): continue
        a = t["fr"][0]
        if not 1 <= euros <= 900 or any(not 4 <= len(v[0]) <= 46 or not 3 <= len(v[1]) <= 28 for v in t.values()) or not 2 <= len(a.split()) <= 8 or any(VIDE.search(" ".join(v)) or re.search(r"\d", v[0]) for v in t.values()) or any(proche(v[0], dites) for v in t.values()) or net(fr.split()[0]) in net(a): continue
        for v in t.values(): v[0] = v[0][0].upper() + v[0][1:]; v[1] = v[1][0].upper() + v[1][1:]
        bons.append(dict(t=t, euros=euros, scene=str(i.get("scene", "")).strip()[:300], lumiere=str(i.get("lumiere", "S"))[:1].upper(), verite=str(i.get("verite", ""))[:140]))
    J["ecrites"] += 24
    if not bons: return []
    n = grand("juger", "Tu es un commerçant qui paie ses publicités avec son propre argent. Tu lis parfaitement le français, l'espagnol d'Espagne et l'anglais. Tu es très dur : 5 est une phrase correcte mais banale ; 8 veut dire « je l'achète et je la colle sur ma porte » ; 9 et 10 sont rares. Tu refuses tout ce qui sonne traduit, flou, prétentieux ou bizarre.",
        f"Mon commerce : {fr}. Pour chaque idée, note de 0 à 10. claire : on comprend tout de suite ce qu'on y gagne. propre : elle ne marcherait pas pour un autre métier. envie : on s'arrête, on sourit ou on se reconnaît. fr, es, en : la phrase est naturelle dans cette langue. prix : le prix est juste pour ce service en Espagne.\n" + "\n".join(f"{k}. FR « {i['t']['fr'][0]} » ({i['t']['fr'][1]}, {i['euros']} €) | ES « {i['t']['es'][0]} » ({i['t']['es'][1]}) | EN « {i['t']['en'][0]} » ({i['t']['en'][1]})" for k, i in enumerate(bons)) + '\nRéponds seulement en JSON : {"notes":[{"numero":0,"claire":0,"propre":0,"envie":0,"fr":0,"es":0,"en":0,"prix":0}]}').get("notes", [])
    R_ = []
    for x in n:
        try: k = int(x["numero"]); v = [float(x[z]) for z in ("claire", "propre", "envie", "fr", "es", "en", "prix")]; i = bons[k]
        except (KeyError, ValueError, TypeError, IndexError): continue
        print("   ", min(v), v[2], i["t"]["fr"][0], "|", i["t"]["fr"][1]); 
        if min(v[:6]) >= 8 and v[6] >= 7: R_.append((v[2] + min(v), i))
    G, vues = [], []
    for _, i in sorted(R_, key=lambda x: -x[0]):
        if not proche(i["t"]["fr"][0], vues): vues.append(net(i["t"]["fr"][0])); i["accroche"], i["service"] = i["t"]["fr"]; G.append(i)
    return G[:4]


def yeux():
    """Allume l'IA qui regarde, seulement quand les images sont faites : les deux ne tiennent pas ensemble dans la mémoire."""
    b = next((R / "ia/bin").rglob("llama-server")); b.chmod(0o755)
    p = subprocess.Popen([str(b), "-m", "ia/m.gguf", "--mmproj", "ia/v.gguf", "-c", "8192", "-np", "1", "-t", str(os.cpu_count()), "--host", "127.0.0.1", "--port", "8080"], cwd=R, env=dict(os.environ, LD_LIBRARY_PATH=str(b.parent)), stdout=open("/tmp/ia.log", "w"), stderr=subprocess.STDOUT)
    for _ in range(150):
        try: urllib.request.urlopen("http://127.0.0.1:8080/health", timeout=3); return p
        except Exception: time.sleep(2)
    p.kill(); raise RuntimeError("l'IA qui regarde ne démarre pas")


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
    D = json.loads(DATA.read_text("utf8")); J = json.loads(JOURNAL.read_text("utf8")) if JOURNAL.exists() else dict(situations=[], ecrites=0, gardees=0, refus={}, attente=[]); S = json.loads((R / "data/modeles-photos.json").read_text("utf8")); L = lecons(); fin = time.time() + minutes * 60; faites, vides, P = [], 0, []
    dites = [net(v[0]) for m in D["metiers"] + J["attente"] for i in m["idees"] for v in i["t"].values()] + [net(x["accroche"]) for x in L.get("retirees", [])]
    def rate(r): J["refus"][r] = J["refus"].get(r, 0) + 1; print("   refus :", r, flush=True)
    # 1. inventer et juger les phrases : les cerveaux forts, en quelques minutes
    voulu = max(2, int((minutes - 20) // 19))
    for _ in range(8):
        if len(P) >= voulu or vides >= 3: break
        m = choisir(D, J); print("\n=", m["cle"], len(m["idees"]), flush=True)
        try: I = inventer(m, J, L, dites)
        except Exception as e: rate("panne : " + str(e)[:200]); vides += 1; time.sleep(5); continue
        if not I: rate("aucune phrase assez forte"); continue
        for i in I[:2]: P.append((m, i)); dites += [net(v[0]) for v in i["t"].values()]
    # 2. créer les images, une par une
    tmp = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "images"; tmp.mkdir(exist_ok=True)
    for n, (m, i) in enumerate(P):
        if time.time() > fin - 35 * 60: break
        creer.une(f"n{n}", f"{i['scene'].rstrip('.')}. {creer.LUMIERE.get(i['lumiere'], creer.LUMIERE['S'])}. {creer.TOUJOURS}", tmp, graine=random.randrange(1 << 30))
    # 3. regarder chaque image, dessiner l'affiche, la regarder encore
    if any(tmp.glob("n*.jpg")):
        oeil = yeux()
        try:
            for n, (m, i) in enumerate(P):
                f = tmp / f"n{n}.jpg"
                if not f.exists(): continue
                try:
                    im = Image.open(f).convert("RGB"); a = regarder(im, m["noms"]["fr"], [i["accroche"], i["service"]]); t = i["t"]; print("  ", t["fr"][0], a, flush=True)
                    if a["sujet"] < 7 or a["qualite"] < 7 or a["marque_ou_texte"] or a["dessin"]: rate("image pas assez belle"); continue
                    k = max([int(x["cle"].split("-")[1]) for x in m["idees"]] + [10]) + 1; cle = f"{m['cle']}-{k:02d}"; pris = [x["angle"] for x in m["idees"]]
                    q = "question" if "?" in t["fr"][0] and pris.count("question") <= len(pris) / 6 else min((x for x in ANGLES if x != "question"), key=lambda x: (pris.count(x), random.random()))
                    nf = f"modeles/{cle}.webp"; im.save(R / nf, quality=84, method=6); x = dict(cle=cle, angle=q, prix=f"{i['euros']} €", t=t, photo=dict(f=nf, x=50, y=50), teintes=teintes(im))
                    if not dessiner_et_juger(m, x): (R / nf).unlink(); rate("affiche pas digne d'être vendue"); continue
                    p = im.copy(); p.thumbnail((560, 560)); p.save(R / f"modeles/{cle}-p.webp", quality=76, method=6); m["idees"].append(x); S[nf] = dict(source="image créée par IA", auteur="Agent Image, Z-Image-Turbo", licence="Apache 2.0"); J["gardees"] += 1; faites.append(cle); print("   GARDÉE", cle, t, flush=True)
                except Exception as e: rate("panne : " + str(e)[:160])
        finally: oeil.kill()
    for y in [y for y in J["attente"] if len(y["idees"]) >= 4]: J["attente"].remove(y); D["metiers"].append(y)
    J["situations"] = J["situations"][-60000:]; DATA.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8"); (R / "data/modeles-photos.json").write_text(json.dumps(S, ensure_ascii=False, indent=0), "utf8"); JOURNAL.write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":")), "utf8")
    print("\nFIN :", len(faites), "gardées", faites, "| refus", J["refus"]); (Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "faites.txt").write_text(" ".join(faites))


if __name__ == "__main__": main(float(sys.argv[1]) if len(sys.argv) > 1 else 60)
