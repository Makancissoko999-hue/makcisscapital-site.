"""Fabrique la commande d'une idée du marché Créations : exactement ce que le client a vu à l'écran.
Usage : fabriquer_idee.py DOSSIER   (DOSSIER/commande.json + 1.jpg si le client a donné sa photo). Résultat : affiche.jpg (A4, 300 points par pouce) ou video.mp4 (15 s, voix et musique)."""
import functools, http.server, json, os, re, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]; sys.path[:0] = [str(Path(__file__).resolve().parent), str(R / "scripts/video_pro/auto")]
from teintes import teintes
from PIL import Image, ImageOps
F, D = 30, 15


def trouver(cle):
    for m in json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"]:
        for i in m["idees"]:
            if i["cle"] == cle: return m, i
    print("REFUSÉE : idée inconnue"); sys.exit(2)


class Porte(http.server.SimpleHTTPRequestHandler):
    dos = None
    def translate_path(self, p): return str(self.dos / "photo.jpg") if p.startswith("/__photo") else super().translate_path(p)
    def log_message(self, *a): pass


def dessin(c, dos):
    m, i = trouver(c["idee"]); d = dict(angle=i["angle"], metier=m["cle"], voix=m.get("voix"), langue=c["langue"], format="a4" if c["offre"] == "affiche" else "video", photo=i["photo"]["f"], x=i["photo"]["x"], y=i["photo"]["y"], teintes=i["teintes"],
        accroche=c["atout1"], service=c["nom"], prix=c.get("prix") or "", nom=c["commerce"], tel=c["appel"])
    if c.get("photos"):
        im = ImageOps.exif_transpose(Image.open(dos / c["photos"][0])).convert("RGB"); im.thumbnail((3200, 3200)); im.save(dos / "photo.jpg", quality=93); d.update(photo="__photo.jpg", x=50, y=50, teintes=teintes(im))
    return d


def main(dos):
    c = json.loads((dos / "commande.json").read_text("utf8")); d = dessin(c, dos); Porte.dos = dos; sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Porte, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); aff = c["offre"] == "affiche"
    if not aff:
        if not os.environ.get("MUSIQUE") and not os.environ.get("SANS_MUSIQUE"): print("REFUSÉE : musique absente"); sys.exit(4)
        import fabriquer as fb
        fin = re.sub(r"\s+", " ", f"{c['commerce']}. {c['appel']}" if not re.search(r"\d{5}|\d[\d ]{6}", c["appel"]) else c["commerce"]); de = {"fr": "à partir de", "es": "desde", "en": "from"}[c["langue"]]
        S = fb.voix([c["atout1"] + ".", c["nom"] + (f", {de} {c['prix']}" if c.get("prix") else "") + ".", fin + "."], c["langue"]); n = [len(a) / fb.SR for a in S]; t1 = max(.7 + n[0] + .5, 3.4); t2 = max(t1 + n[1] + .4, 11.8)
        if t2 + n[2] > D - .3: t2 = D - .3 - n[2]
        fb.bande(S, [(.7, .7 + n[0]), (t1, t1 + n[1]), (t2, t2 + n[2])], D, dos)
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport={"width": 827 if aff else 540, "height": 1170 if aff else 960}, device_scale_factor=3 if aff else 2)
        g.goto(f"http://127.0.0.1:{sv.server_port}/robots.txt"); g.set_content(f'<base href="http://127.0.0.1:{sv.server_port}/"><style>body{{margin:0;overflow:hidden}}</style><script charset=utf-8 src="/assets/modeles.js"></script>'); g.wait_for_function("window.MakModeles")
        g.evaluate("""async ([d,v])=>{const r=v?MakModeles.filmer(d):MakModeles.dessiner(d);document.body.appendChild(r);await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;await r.pret;window.R=r}""", [d, not aff])
        if aff:
            x = g.screenshot(type="png"); import io; im = Image.open(io.BytesIO(x)).convert("RGB"); im = ImageOps.fit(im, (2480, 3508), Image.LANCZOS); im.save(dos / "affiche.jpg", quality=94, dpi=(300, 300), subsampling=0); assert min(im.convert("L").getextrema()) < 90 and im.size == (2480, 3508); print("BON (affiche A4)"); return 0
        credit = os.environ.get("CREDIT", ""); q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(F), "-c:v", "mjpeg", "-i", "-", "-i", str(dos / "son.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", str(D), "-movflags", "+faststart", "-metadata", "comment=" + ("Musique : " + credit if credit else ""), str(dos / "video.mp4")], stdin=subprocess.PIPE)
        for n in range(F * D): g.evaluate("t=>R.aller(t)", n / F); q.stdin.write(g.screenshot(type="jpeg", quality=94))
        q.stdin.close(); assert q.wait() == 0; x, rate = fb.controler(dos / "video.mp4"); print(("À REVOIR : " + ", ".join(rate)) if rate else "BON", f"({x:.1f} s)"); return 3 if rate else 0


if __name__ == "__main__": sys.exit(main(Path(sys.argv[1]).resolve()))
