"""Une commande client -> une vidéo 1080 x 1920 par langue, contrôlée.

Usage : python commande.py DOSSIER [fr es en] [--apercu]
DOSSIER/commande.json : voir modele.json. Les photos du client restent dans DOSSIER, jamais dans le dépôt (public).
Variables : NAVIGATEUR (Chromium, facultatif), VOIX_DIR (modèle Kokoro), POLICES (dossier node_modules). Rien n'est envoyé ni publié.
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from PIL import Image
from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "exemples"))
from son import SR, musique  # noqa: E402

VOIX = {"fr": ("ff_siwis", "fr-fr"), "es": ("ef_dora", "es"), "en": ("af_heart", "en-us")}
POLICES = {"moderne": "@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2", "elegante": "@fontsource/gloock/files/gloock-latin-400-normal.woff2",
           "forte": "@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2", "claire": "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2"}
AMBIANCES = {"calme": "bougie", "soleil": "arroz", "vive": "clean"}
FPS = 30


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def contraste(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True)
    return (a + .05) / (b + .05)


def verifier(c, dos, langues):
    """Refuse la commande avant de fabriquer, avec une phrase claire par problème."""
    pb = []
    if c.get("droits") is not True:
        pb.append("Le client n'a pas confirmé que les photos sont à lui (droits).")
    for p in c["photos"]:
        f = (dos / p["f"]).resolve()
        if dos.resolve() not in f.parents or not f.is_file():
            pb.append(f"Photo absente : {p['f']}")
        elif min(Image.open(f).size) < 900:
            pb.append(f"Photo trop petite : {p['f']} {Image.open(f).size}, il faut 900 points au moins.")
    k = c["couleurs"]
    if contraste(k["fond"], k["texte"]) < 4.5:
        pb.append("Texte illisible sur le fond : changez une couleur.")
    if contraste(k["accent"], k.get("surAccent", k["fond"])) < 4.5:
        pb.append("Bouton illisible : changez l'accent.")
    for lg in langues:
        S = c["langues"].get(lg)
        if not S:
            pb.append(f"Textes absents en {lg}"); continue
        for s in S:
            if s.get("photo") is not None and not 0 <= s["photo"] < len(c["photos"]):
                pb.append(f"{lg} : photo {s['photo']} inconnue")
            if len(s["titre"]) > 3 or not s.get("voix"):
                pb.append(f"{lg} : 3 lignes au plus et une phrase à dire par scène")
    return pb


def bande_son(lg, scenes, ambiance, sortie):
    from kokoro_onnx import Kokoro
    d = Path(os.environ.get("VOIX_DIR", "voix")); k = Kokoro(str(d / "kokoro-v1.0.int8.onnx"), str(d / "voices-v1.0.bin"))
    t, debuts, pistes = .45, [], []
    for s in scenes:
        a, sr = k.create(s["voix"], voice=VOIX[lg][0], speed=1.0, lang=VOIX[lg][1])
        a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
        debuts.append(round(t, 3)); pistes.append(a); t += max(len(a) / SR + .5, 2.4)
    duree = round(t + 1.5, 2); v = np.zeros(int(SR * duree) + 1)
    for x, a in zip(debuts, pistes):
        i = int(x * SR); v[i:i + len(a)] += a[:len(v) - i]
    v *= .82 / abs(v).max(); w = int(.12 * SR); parle = np.convolve(abs(v) > .02, np.ones(w) / w, "same")
    m = np.resize(musique(AMBIANCES[ambiance], duree), len(v)) * (.42 - .27 * np.clip(parle * 1.4, 0, 1))
    s = v + m; sf.write(sortie, s * .93 / abs(s).max(), SR)
    return {"d": duree, "t": debuts}


def fabriquer(c, dos, lg, apercu):
    scenes, base = c["langues"][lg], dos / "sortie"; base.mkdir(exist_ok=True)
    temps = bande_son(lg, scenes, c.get("ambiance", "calme"), base / f"{lg}.wav")
    pol = (Path(os.environ.get("POLICES", "node_modules")).resolve() / POLICES[c.get("police", "moderne")]).as_uri()
    C = {"photos": [{**p, "f": (dos / p["f"]).resolve().as_uri()} for p in c["photos"]], "couleurs": c["couleurs"], "police": pol, "scenes": scenes}
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path=os.environ.get("NAVIGATEUR") or None); p = nav.new_page(viewport={"width": 1080, "height": 1920}); err = []
        p.on("pageerror", lambda e: err.append(str(e))); p.goto((ICI / "scene.html").as_uri())
        mesures = p.evaluate("([c,t])=>preparer(c,t)", [C, temps])
        assert not err, err
        assert all(m["large"] <= 928 for m in mesures), f"Texte trop large : {mesures}"
        vues = []
        for i, t in enumerate(temps["t"]):
            p.evaluate("t=>seek(t)", t + 1.5); f = base / f"{lg}-{i}.jpg"; p.screenshot(path=str(f), type="jpeg", quality=85); vues.append(f)
        ims = [Image.open(f).resize((270, 480)) for f in vues]; pl = Image.new("RGB", (270 * len(ims), 480)); [pl.paste(x, (270 * i, 0)) for i, x in enumerate(ims)]; pl.save(base / f"planche-{lg}.jpg", quality=88)
        for f in vues: f.unlink()
        if apercu:
            nav.close(); return f"{lg} : aperçu prêt, {temps['d']} s"
        final = base / f"video-{lg}.mp4"
        ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-i", str(base / f"{lg}.wav"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-threads", "2", "-pix_fmt", "yuv420p",
                               "-af", "loudnorm=I=-15:TP=-1.5", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", "-shortest", str(final)], stdin=subprocess.PIPE)
        for i in range(round(temps["d"] * FPS)):
            p.evaluate("t=>seek(t)", i / FPS); ff.stdin.write(p.screenshot(type="jpeg", quality=92))
        ff.stdin.close(); assert ff.wait() == 0; nav.close()
    return controler(final, temps["d"], lg)


def controler(f, prevu, lg):
    """Contrôle le fichier fini, pas l'intention."""
    x = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size:stream=codec_type,width,height", "-of", "json", str(f)], capture_output=True, text=True).stdout)
    v = next(s for s in x["streams"] if s["codec_type"] == "video"); d = float(x["format"]["duration"]); mo = int(x["format"]["size"]) / 1e6
    noir = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-vf", "blackdetect=d=0.3:pix_th=0.02", "-af", "silencedetect=n=-50dB:d=1.5", "-f", "null", "-"], capture_output=True, text=True).stderr
    P = {"format 1080 x 1920": (v["width"], v["height"]) == (1080, 1920), "son présent": any(s["codec_type"] == "audio" for s in x["streams"]), "durée juste": abs(d - prevu) < .3, "12 à 20 secondes": 11.5 <= d <= 20.5,
         "moins de 50 Mo": mo < 50, "pas d'image noire": "black_start" not in noir, "pas de silence": "silence_start" not in noir}
    rate = [k for k, ok in P.items() if not ok]
    return f"{lg} : {'BON' if not rate else 'À REVOIR ' + ', '.join(rate)} ({d:.1f} s, {mo:.1f} Mo)"


if __name__ == "__main__":
    dos = Path(sys.argv[1]); c = json.loads((dos / "commande.json").read_text("utf8")); L = [a for a in sys.argv[2:] if a in VOIX] or list(c["langues"])
    pb = verifier(c, dos, L)
    if pb:
        print("COMMANDE REFUSÉE\n- " + "\n- ".join(pb)); sys.exit(2)
    mauvais = False
    for lg in L:
        r = fabriquer(c, dos, lg, "--apercu" in sys.argv); print(r, flush=True); mauvais |= "À REVOIR" in r
    sys.exit(1 if mauvais else 0)
