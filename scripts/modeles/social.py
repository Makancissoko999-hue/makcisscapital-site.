"""Prépare les affiches de « Créations » pour Facebook, Instagram et Telegram : 1080 x 1350, en français, espagnol et anglais.
Seulement les idées avec une image moderne acceptée par le Contrôleur. L'Agent Diffuseur en publie une par jour, dans les trois langues. Usage : social.py [idee …]"""
import functools, http.server, io, json, sys, threading
from pathlib import Path
from PIL import Image, ImageOps
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent)); from fabriquer_idee import donnees
R = Path(__file__).resolve().parents[2]; D = json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"]; S = json.loads((R / "data/modeles-photos.json").read_text("utf8")); SO = R / "modeles/social"; SO.mkdir(exist_ok=True); F = R / "data/social.json"
L = json.loads(F.read_text("utf8"))["idees"] if F.exists() else []; deja = {x["idee"] for x in L if x.get("signe")}; veut = {a for a in sys.argv[1:] if "-" in a[1:]}


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def signer(f):
    """Notre logo et notre adresse sous chaque affiche : on doit savoir qui l'a créée."""
    q = b.new_page(viewport={"width": 540, "height": 675}, device_scale_factor=2); q.goto(f"{u}scripts/modeles/marque.html?f=/{f.relative_to(R).as_posix()}"); assert q.evaluate("pret") == 1; x = Image.open(io.BytesIO(q.screenshot())).convert("RGB"); q.close(); x.save(f, quality=88)


ANCIENNES = [6]   # les affiches d'avant, sans logo, sont refaites par petits groupes
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"; n = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for m in D:
        for i in m["idees"]:
            if not S.get(i["photo"]["f"], {}).get("version") or (i["cle"] in deja and i["cle"] not in veut): continue
            if i["cle"] not in veut and any(x["idee"] == i["cle"] for x in L):
                if not ANCIENNES[0]: continue
                ANCIENNES[0] -= 1
            for g in ("fr", "es", "en"):
                d = donnees(dict(commerce=m["enseigne"], appel="", atout1=i["t"][g][0], nom=i["t"][g][1], langue=g, prix=i["prix"]), m, i, g, []); d["format"] = "affiche"
                q = b.new_page(viewport={"width": 540, "height": 675}, device_scale_factor=2); q.goto(u + "robots.txt"); q.set_content(f'<base href="{u}"><style>body{{margin:0;overflow:hidden}}</style><script charset=utf-8 src="/assets/modeles.js"></script>'); q.wait_for_function("window.MakModeles")
                q.evaluate("async d=>{d.prix=MakModeles.prixDans(d.prix,d.langue);const r=MakModeles.dessiner(d);document.body.appendChild(r);await r.pret;await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;if(r.ajuster)r.ajuster();r.querySelectorAll('*').forEach(x=>{if(!x.childElementCount&&!x.textContent.trim()&&parseFloat(getComputedStyle(x).paddingLeft)>0)x.style.display='none'})}", d)
                ImageOps.fit(Image.open(io.BytesIO(q.screenshot())).convert("RGB"), (1080, 1350), Image.LANCZOS).save(SO / f"{i['cle']}-{g}.jpg", quality=88); q.close(); signer(SO / f"{i['cle']}-{g}.jpg")
            L = [x for x in L if x["idee"] != i["cle"]] + [dict(idee=i["cle"], metier=m["cle"], noms=m["noms"], t=i["t"], signe=1)]; n += 1
    # Nos sites aussi : la présentation du site Pro, trois nouveaux au plus à chaque passage
    from styliste import forme
    k = 0
    for i, m in sorted(((i, m) for m in D for i in m["idees"] if forme(i["cle"]) == "site" and i["cle"] not in {x["idee"] for x in L if x.get("signe")}), key=lambda x: (sum(y["metier"] == x[1]["cle"] and y.get("genre") == "site" for y in L), x[0]["cle"])):
        V = [R / f"modeles/{i['cle']}-s2-{g}.webp" for g in ("fr", "es", "en")]
        if k >= int(sys.argv[sys.argv.index("--sites") + 1] if "--sites" in sys.argv else 3) or not all(f.exists() for f in V): continue
        for g, f in zip(("fr", "es", "en"), V): ImageOps.fit(Image.open(f).convert("RGB"), (1080, 1350), Image.LANCZOS).save(SO / f"{i['cle']}-{g}.jpg", quality=84); signer(SO / f"{i['cle']}-{g}.jpg")
        L = [x for x in L if x["idee"] != i["cle"]]; L.append(dict(idee=i["cle"], metier=m["cle"], noms=m["noms"], t=i["t"], genre="site", signe=1)); k += 1
    print(k, "site(s) prêts pour les réseaux")
F.write_text(json.dumps(dict(idees=L), ensure_ascii=False, separators=(",", ":")), "utf8"); print(n, "affiche(s) prêtes en trois langues,", len(L), "au total")
