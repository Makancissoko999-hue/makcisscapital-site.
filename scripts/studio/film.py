"""Le Studio, en vidéo : la même méthode que les carrousels, en vertical, avec la voix. La vraie page défile, une vraie réservation se fait à l'écran, les prix sont lus dans la base.

Usage : film.py DOSSIER [--histoire site] [--metier jardin] [--style revue] [--langues es,fr,en] [--apercu]   puis   film.py --ranger DOSSIER
  --apercu   : une planche d'images au lieu de la vidéo ; SANS_VOIX=1 : durées estimées, sans moteur de voix
  --ranger   : met les vidéos réussies dans MAKCISS TV et retire celles dont le prix n'est plus vrai
Mémoire : data/studio-films.json (métier, histoire, style, photos et musique déjà utilisés).
"""
import datetime as dt, functools, http.server, io, json, os, random, re, subprocess, sys, tempfile, threading, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ICI = Path(__file__).resolve().parent; sys.path[:0] = [str(ICI), str(ICI.parent / "video_pro/auto")]
import studio as S
R, X, D, LG, FPS = S.R, S.X, S.D, S.LG, 30; MEM = R / "data/studio-films.json"; INDEX = R / "data/videos-ia.json"; TITRES = 14                    # quatorze sujets à l'antenne, en trois langues : le site reste léger
LIBRES = "https://incompetech.com/music/royalty-free/mp3-royaltyfree/"
MUSIQUES = [("Funkorama", "Funkorama.mp3"), ("Carefree", "Carefree.mp3"), ("Life of Riley", "Life%20of%20Riley.mp3"), ("Wallpaper", "Wallpaper.mp3"), ("Bossa Antigua", "Bossa%20Antigua.mp3")]
MINI = {"hook": 2.6, "voir": 5.2, "reserver": 5.4, "prix": 4.4, "galerie": 4.6, "etapes": 4.4, "conseil": 4.2, "fin": 4.6}


def dire(t, l):
    """Ce que la voix lit : les heures et les durées en toutes lettres, sans guillemets."""
    for a, b in X["film"]["dire"]:
        b = b.split("|"); t = t.replace(a, b[LG.index(l)] if len(b) == 3 else b[0])
    return re.sub(r"[«»“”]\s?|\s(?=[»])", "", t).replace("\u00a0", " ").strip()


def filmer_site(nav, base, idee, l, dossier):
    """De vraies captures : la page entière à faire défiler, puis une réservation, geste après geste."""
    E = S.ecrans(nav, base, idee, l, dossier); manque = E.pop("manque", None)
    c = nav.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale=l); g = c.new_page(); g.goto(f"{base}/modele-site.html?i={idee}&l={l}&n=simple"); g.wait_for_timeout(1800)
    g.add_style_tag(content=".mk{display:none!important}html{scroll-behavior:auto!important}"); H = g.evaluate("document.documentElement.scrollHeight")
    for y in range(0, H, 500): g.evaluate(f"scrollTo(0,{y})"); g.wait_for_timeout(90)
    g.evaluate("scrollTo(0,0)"); g.wait_for_timeout(300); f = dossier / f"ecran-{l}-long.png"; g.screenshot(path=str(f), full_page=True); E["long"] = f
    T = g.evaluate("[...document.querySelectorAll('h2,h3,.b')].map(e=>[e.textContent.trim(),e.getBoundingClientRect().top+scrollY])")
    y = lambda motif, d: max(0, min(H - 844, next((p for t, p in T if re.search(motif, t, re.I)), d) - 150))
    prix, heures, ou = y(r"prix|tarif|carte|preci|carta|menu|price", H * .25), y(r"horaire|horario|hours|opening", H * .7), y(r"trouver|sommes|estamos|find us|where", H * .8); arrets = [prix, heures, ou, max(ou, y(r"^(appeler|llamar|call)\b.*\d", H * .85))]
    g.goto(f"{base}/modele-site.html?i={idee}&l={l}&n=pro"); g.wait_for_timeout(1800); g.add_style_tag(content=".mk{display:none!important}html{scroll-behavior:auto!important}")
    gestes, clics = [], []
    if g.evaluate("()=>{const r=[...document.querySelectorAll('.res,.pas')].find(x=>x.querySelector('fieldset'));if(!r)return false;const q=[...r.querySelectorAll('fieldset')].slice(0,3).pop().querySelectorAll('button'),b=q[Math.min(1,q.length-1)].getBoundingClientRect().bottom+scrollY;scrollTo(0,Math.max(r.getBoundingClientRect().top+scrollY-70,b-800));return true}"):
        def photo(): g.wait_for_timeout(350); f = dossier / f"ecran-{l}-clic{len(clics)}.png"; g.screenshot(path=str(f)); clics.append(f)
        photo()
        for n, k in enumerate((0, 1, 1)):
            b = g.locator(".pas fieldset").nth(n).locator("button"); b = b.nth(min(k, b.count() - 1)); q = b.bounding_box()
            if not q or q["y"] + q["height"] > 830: manque = manque or "la réservation en entier"; break
            gestes.append([q["x"] + q["width"] / 2, q["y"] + q["height"] / 2]); b.click(); photo()
    else: manque = "l'écran de réservation"
    c.close(); return {**{k: "/sortie/" + f.name for k, f in E.items()}, "clics": ["/sortie/" + f.name for f in clics]}, arrets, gestes, manque


def donnees(nav, base, K, l, P, out, musique):
    i, h, v = LG.index(l), K["histoire"], K["v"]; I = {x["cle"]: x for x in D[K["metier"]]["idees"]}; H = X[h]; F = X["film"]; a, b = I[K["photos"][0]], I[K["photos"][1]]; t = lambda o, k=None: o[(K.get("w", v) if k is None else k) % len(o)][i]; ph = lambda q: {**q["photo"], "f": "/" + q["photo"]["f"]}
    d = {"histoire": h, "style": K["style"], "teintes": a["teintes"], "photo": ph(a), "photo2": ph(b), "prix": P, "m": {k: w[i] for k, w in X["mentions"].items()}, "fin": t(H["fin"]), "finSous": t(H["finSous"]), "fait": F["fait"][i].format(musique=musique)}; fautes = []; adresse = F["adresse"][i]
    if h == "site":
        E, arrets, gestes, manque = filmer_site(nav, base, a["cle"], l, out); fautes += [f"absent : {manque}"] if manque else []
        d.update(titre=t(X["accroches"][K["metier"]], v), voir=t(H["voir"]), liste=[w[i] for w in H["liste"]], reserver=t(H["reserver"]), prixTitre=t(H["prix"]), niveaux=[w[i] for w in H["niveaux"]], note=t(H["note"]), ecrans=E, arrets=arrets, gestes=gestes)
        dit = [d["titre"], d["voir"], d["reserver"], F["prix"][i].format(**P), d["fin"] + " " + adresse]
    elif h == "affiche":
        L = [f"/modeles/social/{k}-{l}.jpg" for k in [a["cle"], b["cle"], *I] if (R / f"modeles/social/{k}-{l}.jpg").exists()]; d.update(titre=t(H["accroche"]), galerie=t(H["galerie"]), etapesTitre=t(H["etapesTitre"]), etapes=[w[i] for w in H["etapes"]], des=t(H["des"]), affiches=list(dict.fromkeys(L))[:3]); dit = [d["titre"], d["galerie"], F["etapes"][i].format(**P), d["fin"] + " " + adresse]
        if len(d["affiches"]) < 3: fautes.append("absent : trois affiches")
    else:
        G = S.groupe(K["metier"]) + H["suites"][K.get("w", 0) % len(H["suites"])]; d.update(titre=H["titre"][G][i], points=[[w[0][i], w[1][i]] for w in H["points"][G]], photos=["/" + I[k]["photo"]["f"] for k in K["photos"][2:5]])
        fin = lambda s: s if s[-1] in ".?!»”" else s + "."; dit = [d["titre"], *[fin(p[0]) + " " + p[1] for p in d["points"]], d["fin"] + " " + adresse]
    return d, [dire(x, l) for x in dit], fautes


def tourner(nav, base, d, dit, l, out, nom, apercu):
    if os.environ.get("SANS_VOIX"): sons = [np.random.default_rng(1).normal(0, .1, int(24000 * (.33 * len(x.split()) + .3))) for x in dit]; SR = 24000
    else: import fabriquer as A; sons = A.voix(dit, l); SR = A.SR
    c = nav.new_context(viewport={"width": 1080, "height": 1920}); g = c.new_page(); fautes = []; g.on("pageerror", lambda e: fautes.append("programme : " + str(e)[:160])); g.goto(base + "/scripts/studio/film.html"); r = g.evaluate("d=>window.monter(d)", d); fautes += r["fautes"]
    debuts, voix, x = [], [], 0.
    for j, (k, s) in enumerate(zip(r["plans"], sons)):
        n = len(s) / SR; debuts.append(round(x, 3)); a = x + (.25 if j == 0 else .38); voix.append((a, a + n)); x = max(a + n + .3, x + MINI[re.sub(r"\d", "", k)])
    fin = round(x + .7, 2); f = out / f"{nom}.mp4"; image = lambda t: g.evaluate("([t,A,f])=>window.image(t,A,f)", [t, debuts, fin])
    if apercu:
        T = [t for j, a in enumerate(debuts) for z in [(debuts + [fin])[j + 1] - a] for t in ((a + .3, a + z * .5, a + z * .93) if j else (.0, .5, z * .9))]; pl = Image.new("RGB", (300 * len(T), 534), "#777")
        for q, t in enumerate(T): image(t); pl.paste(Image.open(io.BytesIO(g.screenshot(type="jpeg", quality=90))).convert("RGB").resize((296, 526), Image.LANCZOS), (300 * q, 4))
        pl.save(out / f"{nom}-planche.jpg", quality=88); c.close(); return fin, fautes
    with tempfile.TemporaryDirectory() as tmp:
        if os.environ.get("SANS_VOIX"): son = []
        else: A.bande(sons, voix, fin, Path(tmp), debuts[1:]); son = ["-i", str(Path(tmp) / "son.wav"), "-c:a", "aac", "-b:a", "128k", "-shortest"]
        q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", *son, "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-maxrate", "7M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(f)], stdin=subprocess.PIPE)
        for n in range(round(fin * FPS)): image(n / FPS); q.stdin.write(g.screenshot(type="jpeg", quality=92))
        q.stdin.close()
        if q.wait(): fautes.append("montage interrompu")
    # La couverture doit être exactement l'image de la vidéo au même instant : sinon des textes d'autres plans se mélangent
    t = round(min(1.9, debuts[1] - .1) * FPS) / FPS; image(t); g.screenshot(path=str(f.with_suffix(".jpg")), type="jpeg", quality=84); c.close()
    v = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", str(f), "-frames:v", "1", "-vf", "scale=270:480", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout; a = np.asarray(Image.open(f.with_suffix(".jpg")).convert("L").resize((270, 480), Image.BILINEAR), float)
    if len(v) != 129600 or abs(np.frombuffer(v, np.uint8).reshape(480, 270) - a).mean() > 6: fautes.append("couverture différente de la vidéo")
    if not os.environ.get("SANS_VOIX"): _, w = A.controler(f); fautes += [z for z in w if "secondes" not in z]
    if not 13 <= fin <= 36: fautes.append(f"durée : {fin} s")
    return fin, fautes


def ranger(out):
    """Se fait sur la dernière version du site, juste avant de l'enregistrer : le travail des autres agents n'est jamais écrasé."""
    F = json.loads((out / "film.json").read_text("utf8")); K, films = F["choix"], F["films"]
    if F["fautes"]: raise SystemExit("Refusé par le contrôleur : " + " ; ".join(F["fautes"]))
    for f in films:
        for e in ("video", "image"): (R / f[e]).write_bytes((out / Path(f[e]).name).read_bytes())
    antenne(films, F["prix"]); m = json.loads(MEM.read_text("utf8")) if MEM.exists() else {"faits": []}; m["faits"] = (m["faits"] + [{**{k: K[k] for k in ("histoire", "metier", "style", "photos", "v", "musique")}, "le": films[0]["cree"]}])[-400:]; MEM.write_text(json.dumps(m, ensure_ascii=False, indent=1), "utf8")


def antenne(films, P):
    """MAKCISS TV : le nouveau sujet en tête. Un prix qui a changé fait partir la vidéo ; les plus anciennes laissent la place."""
    L = json.loads(INDEX.read_text("utf8")); studio = lambda e: e["id"].startswith("maison-studio-"); vrai = lambda e: not studio(e) or all(P.get(k) == v for k, v in (e.get("prix_dits") or {}).items())
    sujet = lambda e: e["id"][:-3]; gardes = list(dict.fromkeys(sujet(e) for e in L if studio(e) and vrai(e)))[:TITRES - 1]; L = films + [e for e in L if not studio(e) or (vrai(e) and sujet(e) in gardes)]
    INDEX.write_text(json.dumps(L, ensure_ascii=False, indent=1), "utf8"); noms = {Path(e[k]).name for e in L for k in ("video", "image")}
    for f in (R / "tv/ia").glob("maison-studio-*"):
        if f.name not in noms: f.unlink()


def main():
    out = Path(sys.argv[1]).resolve(); out.mkdir(parents=True, exist_ok=True); m = json.loads(MEM.read_text("utf8")) if MEM.exists() else {"faits": []}; faits = m["faits"]; K = S.choisir(faits); P = S.prix(); apercu = "--apercu" in sys.argv
    titre, fichier = random.choice([z for z in MUSIQUES if z[0] not in [f.get("musique") for f in faits[-3:]]]); credit = f"{titre}, Kevin MacLeod, incompetech.com (CC BY 4.0)"; K["musique"] = titre
    if not os.environ.get("SANS_VOIX"): z = out / "musique.mp3"; z.write_bytes(urllib.request.urlopen(urllib.request.Request(LIBRES + fichier, headers={"User-Agent": "MAKCISS-studio"}), timeout=90).read()); os.environ["MUSIQUE"] = str(z)
    class Muet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def translate_path(self, p): return str(out / p[8:].split("?")[0]) if p.startswith("/sortie/") else super().translate_path(p)
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=s.serve_forever, daemon=True).start(); base = f"http://127.0.0.1:{s.server_port}"; fautes, films, jour = [], [], dt.datetime.now(dt.timezone.utc)
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        for l in (S.arg("langues") or "es,fr,en").split(","):
            i = LG.index(l); d, dit, w = donnees(nav, base, K, l, P, out, credit); nom = f"maison-studio-{K['histoire']}-{K['metier']}-{jour:%m%d}-{l}"; duree, w2 = tourner(nav, base, d, dit, l, out, nom, apercu); fautes += [f"{l} · {z}" for z in w + w2]
            pts = [z[0] for z in d.get("points", [])] or [""] * 3; g = "site" if K["histoire"] == "site" else "affiche"; texte = X["legendes"][K["histoire"]][0][i].format(titre=d["titre"], lien=f"https://makcisscapital.com/services.html?l={l}&g={g}&i={K['photos'][0]}&s=tv", tags="", p1=pts[0], p2=pts[1], p3=pts[2], **P).strip().replace("dans les images", "dans la vidéo").replace("en las imágenes", "en el vídeo").replace("in the pictures", "in the video")
            films.append({"id": nom, "type": "maison", "langue": l, "titre": d["titre"], "lien": f"services.html?g={g}&i={K['photos'][0]}", "appel": X["film"]["appel"][K["histoire"]][i], "legende": texte, "hashtags": "#MAKCISSTV " + X["legendes"]["tags"][i], "produit_id": None, "modele": 14, "video": f"tv/ia/{nom}.mp4", "voix": f"tv/ia/{nom}.mp4", "image": f"tv/ia/{nom}.jpg", "musique": credit, "duree": duree, "cree": jour.strftime("%Y-%m-%dT%H:%M:%SZ"), "prix_dits": {"site": {k: P[k] for k in ("simple", "pro", "max")}, "affiche": {"affiche": P["affiche"]}, "conseil": {}}[K["histoire"]]})
        nav.close()
    for f in out.glob("ecran-*.png"): f.unlink()
    print(json.dumps({**{k: K[k] for k in ("histoire", "metier", "style", "photos", "musique")}, "durees": [f["duree"] for f in films], "fautes": fautes}, ensure_ascii=False)); (out / "film.json").write_text(json.dumps({"choix": K, "films": films, "fautes": fautes, "prix": P}, ensure_ascii=False, indent=1), "utf8")
    if fautes: sys.exit(3)


if __name__ == "__main__": ranger(Path(sys.argv[2]).resolve()) if sys.argv[1] == "--ranger" else main()
