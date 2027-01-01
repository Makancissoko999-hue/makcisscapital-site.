"""Le Studio : il choisit un métier, une histoire et un style qui n'ont pas servi, réunit la photo, les vrais écrans et les prix, puis fait les images dans les trois langues.

Usage : studio.py dossier [--histoire site] [--metier garage] [--style revue] [--langues es,fr,en]
Sa mémoire (la base, table studio_carrousels) garde chaque photo, chaque style et chaque phrase déjà utilisés : rien ne se répète.
"""
import datetime as dt, json, os, random, sys, threading, http.server, functools
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(R / "scripts")); MEM = Path(os.environ.get("STUDIO_MEMOIRE", "/tmp/studio-memoire.json")); LG = ("fr", "es", "en"); STYLES = ("plein", "aplat", "revue", "affiche", "etiquette"); HISTOIRES = ("site", "conseil", "affiche")
X = json.loads((R / "scripts/studio/textes.json").read_text("utf8")); D = {m["cle"]: m for m in json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"]}
arg = lambda n: sys.argv[sys.argv.index("--" + n) + 1] if "--" + n in sys.argv else None


def memoire(): return json.loads(MEM.read_text("utf8")) if MEM.exists() else {"faits": []}


def aime(faits, cle, options):
    """Ce que les gens ont le plus regardé, seulement avec assez de vraies visites."""
    v = {o: [f.get("visites", 0) for f in faits if f[cle] == o] for o in options}; v = {o: sum(x) / len(x) for o, x in v.items() if len(x) >= 2}
    return max(v, key=v.get) if sum(f.get("visites", 0) for f in faits) >= 20 and v and max(v.values()) > 0 else None


def plus_vieux(options, faits, cle):
    """Ce qui a servi il y a le plus longtemps, ou jamais. À égalité, au hasard."""
    vu = {o: max((i for i, f in enumerate(faits) if (o in f[cle] if isinstance(f[cle], list) else f[cle] == o)), default=-1) for o in options}
    bas = min(vu.values()); return random.choice([o for o in options if vu[o] == bas])


def groupe(m): return next((k for k, w in X["conseil"]["groupes"].items() if m in w), "")


def retirees():
    """Les modèles que le fondateur a retirés du site (bouton « retirer ») : leurs photos ne servent plus dans nos films ni nos affiches."""
    import urllib.request
    r = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/idees_lecons", data=b"{}", headers={"apikey": "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", "Content-Type": "application/json", "User-Agent": "MAKCISS-studio"})
    try: return {x["cle"] for x in json.load(urllib.request.urlopen(r, timeout=10))["retirees"]}
    except Exception as e: print("modèles retirés illisibles :", repr(e), file=sys.stderr); return set()


def choisir(faits):
    gagne = aime(faits, "histoire", HISTOIRES) if random.random() < .35 else None
    h = arg("histoire") or gagne or plus_vieux(HISTOIRES, faits, "histoire")
    libres = [x for x in D if x not in [f["metier"] for f in faits[-8:]]]; prefere = aime(faits, "metier", libres) if random.random() < .35 else None
    m = arg("metier") or prefere or plus_vieux(libres, faits, "metier")
    proches = [f["style"] for f in faits[-3:]] + [f["style"] for f in faits if f["metier"] == m][-1:]
    s = arg("style") or plus_vieux([x for x in STYLES if x not in proches] or list(STYLES), faits, "style")
    non = retirees(); I = {i["cle"]: i for i in D[m]["idees"] if (R / i["photo"]["f"]).exists()}; I = {k: i for k, i in I.items() if k not in non} if len(I.keys() - non) >= 5 else I; prises = []
    for _ in range(5 if h == "conseil" else 2):
        libres = [k for k in I if k not in prises]; prises.append(plus_vieux(libres, faits, "photos"))
    memes = [f for f in faits if f["metier"] == m and f["histoire"] == h]; G = groupe(m); deja = [f for f in faits if f["histoire"] == h and (h != "conseil" or groupe(f["metier"]) == G)]
    return {"histoire": h, "metier": m, "style": s, "photos": prises, "v": len(memes) % 2, "w": len(deja)}


def prix():
    import pages_metiers as p
    import urllib.request
    a = {"affiche": None}
    r = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/idees_lecons", data=b"{}", headers={"apikey": "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", "Content-Type": "application/json", "User-Agent": "MAKCISS-studio"})
    try: a["affiche"] = int(json.load(urllib.request.urlopen(r, timeout=10))["prix"]["affiche"]["simple"])
    except Exception:
        if not os.environ.get("ESSAI_PRIX"): raise SystemExit("Prix non lus : je ne fabrique pas une publicité avec un prix incertain")
        p.PRIX.update(json.loads(os.environ["ESSAI_PRIX"])); a["affiche"] = p.PRIX["affiche"]
    return {**p.PRIX, **a}


def ecrans(nav, base, idee, l, dossier):
    sorties = {}
    for n in ("simple", "pro", "max"):
        c = nav.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2.4, locale=l); g = c.new_page(); g.goto(f"{base}/modele-site.html?i={idee}&l={l}&n={n}"); g.wait_for_timeout(1900)
        g.evaluate("[...document.querySelectorAll('body *')].filter(x=>getComputedStyle(x).position==='fixed'&&x.querySelector('a,button')&&x.innerText.length<160&&!x.closest('header')).forEach(x=>x.style.display='none')")
        f = dossier / f"ecran-{l}-{n}.png"; g.screenshot(path=str(f)); sorties[n] = f
        if n == "pro":
            vu = g.evaluate("()=>{document.documentElement.style.scrollBehavior='auto';const r=[...document.querySelectorAll('.res,.pas')].find(x=>x.querySelector('button')&&x.offsetHeight>200);if(!r)return false;r.scrollIntoView({behavior:'instant'});scrollBy({top:56,behavior:'instant'});return true}"); g.wait_for_timeout(600)
            if not vu: sorties["manque"] = "l'écran de réservation"
            f = dossier / f"ecran-{l}-res.png"; g.screenshot(path=str(f)); sorties["res"] = f
        if n == "max":
            g.evaluate("(document.querySelector('.portes,.carres,#galerie,.galerie')||document.querySelector('main section:nth-of-type(2)')||document.body).scrollIntoView({behavior:'instant'})"); g.wait_for_timeout(500); f = dossier / f"ecran-{l}-gal.png"; g.screenshot(path=str(f)); sorties["gal"] = f
        c.close()
    return sorties


def main():
    out = Path(sys.argv[1]).resolve(); out.mkdir(parents=True, exist_ok=True); m = memoire(); K = choisir(m["faits"]); M = D[K["metier"]]; I = {i["cle"]: i for i in M["idees"]}
    class Muet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def translate_path(self, p): return str(out / p[8:].split("?")[0]) if p.startswith("/sortie/") else super().translate_path(p)
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=s.serve_forever, daemon=True).start(); base = f"http://127.0.0.1:{s.server_port}"
    P = prix(); h, v = K["histoire"], K["v"]; fautes, images = [], {}
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        for l in (arg("langues") or ("es", "fr", "es", "en")[len(m["faits"]) % 4]).split(","):
            i = LG.index(l); t = lambda o, k=None: (lambda a: a[(K.get("w", v) if k is None else k) % len(a)][i])(o); H = X[h]; a, b = I[K["photos"][0]], I[K["photos"][1]]
            d = {"histoire": h, "style": K["style"], "v": v, "teintes": a["teintes"], "photo": {**a["photo"], "f": "/" + a["photo"]["f"]}, "photo2": {**b["photo"], "f": "/" + b["photo"]["f"]}, "prix": P, "m": {k: w[i] for k, w in X["mentions"].items()}, "fin": t(H["fin"]), "finSous": t(H["finSous"])}
            if h == "site":
                E = ecrans(nav, base, a["cle"], l, out); fautes += [f"{l} · absent : " + E.pop("manque")] if "manque" in E else []; d.update(titre=t(X["accroches"][K["metier"]], v), sous=t(H["suite"]), voir=t(H["voir"]), liste=[w[i] for w in H["liste"]], reserver=t(H["reserver"]), prixTitre=t(H["prix"]), niveaux=[w[i] for w in H["niveaux"]], note=t(H["note"]), ecrans={k: "/sortie/" + f.name for k, f in E.items()})
            elif h == "affiche":
                A = [f"/modeles/social/{k}-{l}.jpg" for k in [a["cle"], *[x for x in I if x != a["cle"]]] if (R / f"modeles/social/{k}-{l}.jpg").exists()][:1]; reste = [f"/modeles/social/{k}-{l}.jpg" for k in I if k != a["cle"] and (R / f"modeles/social/{k}-{l}.jpg").exists()]; random.Random(a["cle"]).shuffle(reste)
                d.update(titre=t(H["accroche"]), sous="", galerie=t(H["galerie"]), etapesTitre=t(H["etapesTitre"]), etapes=[w[i] for w in H["etapes"]], des=t(H["des"]), affiches=(A + reste)[:3])
            else:
                G = groupe(K["metier"]) + H["suites"][K.get("w", 0) % len(H["suites"])]; d.update(titre=H["titre"][G][i], sous="", points=[[w[0][i], w[1][i]] for w in H["points"][G]], photos=["/" + I[k]["photo"]["f"] for k in K["photos"][2:5]])
            c = nav.new_context(viewport={"width": 5400, "height": 1350}); g = c.new_page(); g.on("pageerror", lambda e: fautes.append("programme : " + str(e)[:120])); g.goto(base + "/scripts/studio/studio.html"); r = g.evaluate("d=>window.monter(d)", d); fautes += [f"{l} · {w}" for w in r["fautes"]]
            images[l] = []
            for k in range(r["n"]):
                f = out / f"{l}-{k + 1}.png"; g.screenshot(path=str(f), clip={"x": 1080 * k, "y": 0, "width": 1080, "height": 1350}); j = f.with_suffix(".jpg"); Image.open(f).convert("RGB").save(j, quality=88, subsampling=0, optimize=True); f.unlink(); images[l].append(j.name)
            c.close()
            lien = f"https://makcisscapital.com/services.html?l={l}&g={'site' if h == 'site' else 'affiche'}&i={a['cle']}&s=facebook"; pts = [w[0] for w in d.get("points", [])] or [""] * 3
            K.setdefault("legendes", {})[l] = X["legendes"][h][0][i].format(titre=d["titre"], lien=lien, tags=X["legendes"]["tags"][i], p1=pts[0], p2=pts[1], p3=pts[2], **P)
        nav.close()
    for f in out.glob("ecran-*.png"): f.unlink()
    K.update(images=images, fautes=fautes, le=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")); (out / "carrousel.json").write_text(json.dumps(K, ensure_ascii=False, indent=1), "utf8")
    if not fautes and "--sans-memoire" not in sys.argv:  # essai hors ligne : la mémoire suit dans un fichier ; en vrai, c'est la base
        m["faits"] = (m["faits"] + [{k: K[k] for k in ("histoire", "metier", "style", "photos", "v", "le")}])[-600:]; MEM.write_text(json.dumps(m, ensure_ascii=False), "utf8")
    print(json.dumps({k: K[k] for k in ("histoire", "metier", "style", "photos", "fautes")}, ensure_ascii=False))


if __name__ == "__main__": main()
