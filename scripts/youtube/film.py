"""Équipe YouTube : une vidéo utile à la fois, à part des autres agents. Elle ne publie rien : elle rend un fichier à montrer au fondateur.
python scripts/youtube/film.py sujet sortie [--apercu]"""
import functools, http.server, io, json, os, random, re, subprocess, sys, tempfile, threading, urllib.request
from decimal import ROUND_HALF_UP, Decimal as N
from pathlib import Path
RACINE = Path(__file__).resolve().parents[2]; FPS = 25
MUSIQUES = [("Carefree", "Carefree.mp3"), ("Wallpaper", "Wallpaper.mp3"), ("Bossa Antigua", "Bossa%20Antigua.mp3")]


def euros(x): return str(N(x).quantize(N("0.01"), ROUND_HALF_UP)).replace(".", ",") + " €"


def comptes(d):
    """Le Contrôleur refait chaque calcul à part : un chiffre affiché qui ne tombe pas juste arrête tout."""
    c = d["calcul"]; n = lambda v: N(str(v)); vu = json.dumps(d["scenes"], ensure_ascii=False)
    ht = (n(c["prix"]) / (1 + n(c["tva"]) / 100)).quantize(N("0.01"), ROUND_HALF_UP); cout = sum(map(n, c["ingredients"])); plus = (n(c["ingredients"][0]) * n(c["hausse"]) / 100).quantize(N("0.01"), ROUND_HALF_UP); semaine = plus * c["ventes"]
    attendus = [euros(c["prix"]), euros(ht), euros(cout), euros(ht - cout), euros(plus), f"{int(semaine.quantize(N(1), ROUND_HALF_UP))} €", *[euros(n(x)) for x in c["ingredients"]]]
    f = [f"chiffre absent ou faux : {x}" for x in attendus if x not in vu]
    if not 800 <= semaine * 52 < 900: f.append(f"par an : {semaine * 52}")
    return f


def main():
    d = json.loads((RACINE / f"scripts/youtube/sujets/{sys.argv[1]}.json").read_text("utf8")); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); fautes = comptes(d)
    if fautes: raise SystemExit("REFUSÉE : " + " ; ".join(fautes))
    from playwright.sync_api import sync_playwright
    sys.path.insert(0, str(RACINE / "scripts/video_pro/auto"))
    titre, fichier = random.choice(MUSIQUES); z = out / "musique.mp3"; z.write_bytes(urllib.request.urlopen(urllib.request.Request("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + fichier, headers={"User-Agent": "studio"}), timeout=90).read()); os.environ["MUSIQUE"] = str(z)
    import fabriquer as A
    phrases = [p["dit"] for s in d["scenes"] for p in s["pas"]]; sons = A.voix(phrases, d["langue"])
    D, voix, t, k = [], [], .3, 0
    for i, s in enumerate(d["scenes"]):
        x = {"debut": 0 if i == 0 else round(t, 3), "pas": []}; t += .45 if i else 0
        for _ in s["pas"]: n = len(sons[k]) / A.SR; x["pas"].append(round(t, 3)); voix.append((t, t + n)); t += n + .32; k += 1
        t += .35; D.append(x)
    fin = round(t + 2.2, 2); f = out / f"{d['cle']}.mp4"
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None, "__init__": functools.partialmethod(http.server.SimpleHTTPRequestHandler.__init__, directory=str(RACINE))})); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        nav = pw.chromium.launch(); g = nav.new_page(viewport={"width": 1920, "height": 1080}); g.on("pageerror", lambda e: fautes.append(str(e)[:160])); g.goto(f"http://127.0.0.1:{srv.server_port}/scripts/youtube/film.html"); fautes += g.evaluate("d=>monter(d)", d)
        A.bande(sons, voix, fin, Path(tmp), [x["debut"] for x in D[1:]])
        q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-i", str(Path(tmp) / "son.wav"), "-c:a", "aac", "-b:a", "160k", "-shortest", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(f)], stdin=subprocess.PIPE)
        for n in range(round(fin * FPS)): g.evaluate("([t,D,f])=>image(t,D,f)", [n / FPS, D, fin]); q.stdin.write(g.screenshot(type="jpeg", quality=93))
        q.stdin.close()
        if q.wait(): fautes.append("montage interrompu")
        g.evaluate("d=>miniature(d)", d); g.screenshot(path=str(out / "grande.png")); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out / "grande.png"), "-vf", "scale=1280:720:flags=lanczos", "-q:v", "2", str(out / "miniature.jpg")], check=True); (out / "grande.png").unlink(); nav.close()
    e = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-vf", "blackdetect=d=0.3:pix_th=0.02", "-af", "silencedetect=n=-50dB:d=2.6,volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    if "black_start" in e or "silence_start" in e: fautes.append("noir ou silence dans la vidéo")
    z.unlink(); m = lambda s: f"{int(s) // 60}:{int(s) % 60:02d}"
    (out / "fiche.json").write_text(json.dumps({"titre": d["titre"], "duree": fin, "chapitres": [f"{m(x['debut'])} {s['titre']}" for x, s in zip(D, d["scenes"])], "musique": f"{titre}, Kevin MacLeod, incompetech.com (CC BY 4.0)", "fautes": fautes}, ensure_ascii=False, indent=1), "utf8")
    print((out / "fiche.json").read_text("utf8")); sys.exit(1 if fautes else 0)


if __name__ == "__main__": main()
