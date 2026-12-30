"""L'Agent Client mystère. Chaque jour, il commande nos propres créations comme un vrai client et compte ce qu'il reçoit.
Affiches : les trois niveaux, fabriqués par le même programme que les commandes payées. Sites : les trois niveaux, dans trois langues, sur téléphone et ordinateur. Vidéos : un niveau par jour.
Ce qui est promis doit être là. S'il manque une seule chose, l'agent passe au rouge et le Chef le voit. Le bilan est écrit dans data/qualite.json : ni nom ni commande de client.
Usage : client_mystere.py JOUR [--video]   (--video : seulement la vidéo du jour) [--ranger FICHIER]"""
import datetime, functools, http.server, json, os, subprocess, sys, tempfile, threading
from pathlib import Path
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(R / "scripts/modeles")); BILAN = R / "data/qualite.json"
NIVEAUX = ("simple", "pro", "max"); LANGUES = ("fr", "es", "en")
# Ce que les pages de vente promettent (assets/creations.js) : le nombre exact de fichiers
AFFICHES = {"simple": 1, "pro": 3, "max": 15}; FILMS = {"simple": (1, 1), "pro": (3, 1), "max": (6, 3)}
NOMS = ["Bar Sol", "Casa Lucena", "Peluquería Hermanas Domínguez", "L’Atelier du Pain", "Joe’s", "Construcciones y Reformas del Sur"]
ADRESSES = ["956 12 34 56", "Calle Larga 12, Jerez", "monsite-exemple.com"]


def lire(): return json.loads(BILAN.read_text("utf8")) if BILAN.exists() else {"offres": {}, "jours": []}


def commander(genre, niv, m, i, jour):
    """Passe la commande et ouvre le colis."""
    from PIL import Image
    lg = LANGUES[jour % 3]; dos = Path(tempfile.mkdtemp()); t = i["t"][lg]
    (dos / "commande.json").write_text(json.dumps(dict(idee=i["cle"], niveau=niv, offre="affiche" if genre == "affiche" else "une", langue=lg, commerce=NOMS[(jour + NIVEAUX.index(niv)) % len(NOMS)], appel=ADRESSES[jour % 3], atout1=t[0], nom=t[1], prix="18 €", photos=[])), "utf8")
    q = subprocess.run([sys.executable, str(R / "scripts/modeles/fabriquer_idee.py"), str(dos)], capture_output=True, text=True, timeout=3000); F = []
    if q.returncode: return ["fabrication refusée : " + (q.stdout.strip().split("\n")[-1] or "arrêt")[:120]]
    L = json.loads((dos / "livraison.json").read_text("utf8")); images = [x for x in L if x["fichier"].endswith(".jpg")]; films = [x for x in L if x["fichier"].endswith(".mp4")]
    if genre == "affiche" and len(images) != AFFICHES[niv]: F.append(f"{len(images)} fichier(s) reçu(s), {AFFICHES[niv]} promis")
    if genre == "video" and (len(films), len(images)) != FILMS[niv]: F.append(f"{len(films)} vidéo(s) et {len(images)} image(s) reçues, {FILMS[niv][0]} et {FILMS[niv][1]} promises")
    if len({x["nom"] for x in L}) != len(L): F.append("deux fichiers portent le même nom")
    for x in images:
        im = Image.open(dos / x["fichier"]).convert("L").resize((60, 60)); a, b = im.getextrema()
        if b - a < 40: F.append("image vide : " + x["nom"])
    if genre == "affiche" and niv == "max":
        import cv2   # le code QR se lit vraiment
        lus = [cv2.QRCodeDetector().detectAndDecode(cv2.imread(str(dos / x["fichier"])))[0] for x in images if min(Image.open(dos / x["fichier"]).size) < 1000]
        if not lus or not all(lus): F.append("un code QR ne se lit pas")
    return F


def visiter(b, u, i, niv):
    """Ouvre le site comme un client : sur son téléphone et sur un ordinateur, dans les trois langues."""
    F = []
    for lg in LANGUES:
        for large, haut in ((390, 844), (1280, 860)):
            g = b.new_page(viewport={"width": large, "height": haut}); E = []; g.on("pageerror", lambda e: E.append(str(e)[:80])); g.goto(f"{u}modele-site.html?i={i['cle']}&l={lg}&n={niv}"); ou = f" ({lg}, {'téléphone' if large < 500 else 'ordinateur'})"
            try: g.wait_for_selector("section", timeout=15000); g.wait_for_timeout(1200)
            except Exception: F.append("le site ne s’ouvre pas" + ou); g.close(); continue
            x = g.evaluate("""() => { const q = s => document.querySelectorAll(s).length; return {large: document.documentElement.scrollWidth > innerWidth + 1, services: q('section.sec button'), res: q('.res'), langues: [...document.querySelectorAll('button')].filter(x => /^(FR|ES|EN)$/.test(x.textContent.trim())).length, gal: q('.gal'), cadeau: q('.cadeau')}; }""")
            if E: F.append("erreur de page" + ou)
            if x["large"]: F.append("la page dépasse de l’écran" + ou)
            if x["services"] < 4: F.append("pas assez de services" + ou)
            if niv != "simple" and (not x["res"] or x["langues"] < 3): F.append("réservation ou langues absentes" + ou)
            if niv == "max" and (not x["gal"] or not x["cadeau"]): F.append("galerie ou carte cadeau absente" + ou)
            g.close()
    return F


def main(jour, video):
    from fabriquer_idee import Porte
    from styliste import forme
    M = json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"]; S = {g: [(m, i) for m in M for i in m["idees"] if forme(i["cle"]) == g] for g in ("affiche", "video", "site")}; B = {}; le = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    def noter(g, n, i, F): B[f"{g}-{n}"] = dict(le=le, ok=not F, idee=i["cle"], fautes=F[:5]); print("BON " if not F else "À CORRIGER", g, n, i["cle"], " ; ".join(F), flush=True)
    choix = lambda g, k: S[g][(jour * 7 + k * 31) % len(S[g])]   # chaque jour d'autres modèles : en quelques semaines, tous sont passés
    if video: n = NIVEAUX[jour % 3]; m, i = choix("video", 0); noter("video", n, i, commander("video", n, m, i, jour))
    else:
        for k, n in enumerate(NIVEAUX): m, i = choix("affiche", k); noter("affiche", n, i, commander("affiche", n, m, i, jour))
        from playwright.sync_api import sync_playwright
        sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Porte, directory=str(R))); Porte.dos = Path(tempfile.gettempdir()); threading.Thread(target=sv.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            b = p.chromium.launch()
            for k, n in enumerate(NIVEAUX): _, i = choix("site", k); noter("site", n, i, visiter(b, f"http://127.0.0.1:{sv.server_port}/", i, n))
    (Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "qualite-jour.json").write_text(json.dumps(B, ensure_ascii=False), "utf8"); return 1 if any(not x["ok"] for x in B.values()) else 0


def ranger(f):
    D = lire(); N = json.loads(Path(f).read_text("utf8")); D["offres"].update(N); D["jours"] = (D["jours"] + [dict(le=next(iter(N.values()))["le"], bons=sum(x["ok"] for x in N.values()), total=len(N))])[-60:]; BILAN.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8")


if __name__ == "__main__":
    if "--ranger" in sys.argv: ranger(sys.argv[-1]); sys.exit(0)
    sys.exit(main(int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else datetime.date.today().toordinal(), "--video" in sys.argv))
