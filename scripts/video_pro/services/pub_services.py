"""Publicité de nos services (vidéo, affiche, site) en français, espagnol et anglais. On ne montre que de vraies créations de l'atelier.
Usage : python pub_services.py LANGUE SORTIE.mp4      (VOIX_DIR, MUSIQUE et CREDIT comme pour les commandes ; APERCU=1 : planche)"""
import json, os, subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
ICI = Path(__file__).resolve().parent; sys.path.insert(0, str(ICI.parent / "auto"))
import fabriquer as A
from fabriquer import W, H, F, out, doux, couper
T = {"fr": dict(dit=["Aujourd'hui, un client vous juge d'abord sur son écran.", "Nous créons votre vidéo.", "Votre affiche, prête à imprimer.", "Et votre site complet.", "Envoyez vos photos sur Makciss Capital, point com."], vu=["On vous juge d’abord à l’écran", "Votre vidéo", "Votre affiche", "Votre site", None], fin="Envoyez vos photos.", lignes=[("Vidéo", "29 €"), ("Affiche A4", "15 €"), ("Site complet", "sur devis")], pied="Commerces d’exemple. Voix et images créées par IA."),
     "es": dict(dit=["Hoy, un cliente te juzga primero en su pantalla.", "Creamos tu vídeo.", "Tu cartel, listo para imprimir.", "Y tu web completa.", "Envía tus fotos en Makciss Capital, punto com."], vu=["Te juzgan primero en la pantalla", "Tu vídeo", "Tu cartel", "Tu web", None], fin="Envía tus fotos.", lignes=[("Vídeo", "29 €"), ("Cartel A4", "15 €"), ("Web completa", "a medida")], pied="Negocios de ejemplo. Voz e imágenes creadas con IA."),
     "en": dict(dit=["Today, customers judge you on a screen first.", "We make your video.", "Your poster, ready to print.", "And your complete website.", "Send your photos at Makciss Capital, dot com."], vu=["They judge you on a screen first", "Your video", "Your poster", "Your website", None], fin="Send your photos.", lignes=[("Video", "€29"), ("A4 poster", "€15"), ("Full website", "on quote")], pied="Sample businesses. Voice and images made with AI.")}
NUIT = (10, 16, 42)


def rond(i, r):
    k = Image.new("L", i.size, 0); ImageDraw.Draw(k).rounded_rectangle((0, 0, i.width - 1, i.height - 1), r, fill=255); i = i.convert("RGBA"); i.putalpha(k); return i


def tel(i, w):
    """Un téléphone simple autour d'un écran."""
    h = round(w * i.height / i.width); b = round(w * .035); c = Image.new("RGBA", (w + 2 * b, h + 2 * b), (0, 0, 0, 0)); ImageDraw.Draw(c).rounded_rectangle((0, 0, c.width - 1, c.height - 1), round(w * .13), fill=(4, 7, 18, 255), outline=(74, 84, 120, 255), width=3); c.alpha_composite(rond(i.resize((w, h), Image.LANCZOS), round(w * .1)), (b, b)); return c


def poser(f, o, cx, cy, ech=1., ang=0., ombre=.5):
    """Pose un objet avec son ombre."""
    if ech != 1: o = o.resize((max(1, round(o.width * ech)), max(1, round(o.height * ech))), Image.BILINEAR)
    if ang: o = o.rotate(ang, Image.BICUBIC, expand=True)
    a = np.asarray(o.getchannel("A").resize((o.width // 8 or 1, o.height // 8 or 1))); p = 10; a = cv2.GaussianBlur(np.pad(a, p), (0, 0), 4.5); s = Image.fromarray((a * ombre).astype(np.uint8)).resize(((a.shape[1]) * 8, (a.shape[0]) * 8), Image.BILINEAR)
    x, y = round(cx - o.width / 2), round(cy - o.height / 2); f.paste((2, 4, 14), (x - p * 8 + 8, y - p * 8 + 34), s); f.paste(o, (x, y), o)


def main(g, sortie):
    t = T[g]; dos = Path(tempfile.mkdtemp()); A.polices(dos); T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf"); sg = "fr" if g == "fr" else "es"
    sons = A.voix(t["dit"], g); D, x = [], .35
    for i, s in enumerate(sons): n = len(s) / A.SR; D.append((x, x + n)); x += max(n + .45, [2.4, 2.9, 2.5, 3.4, 0][i])
    fin = round(D[-1][1] + 1.7, 2); A.bande(sons, D, fin, dos); B = [0] + [a - .14 for a, _ in D[1:]] + [fin]
    c = cv2.VideoCapture(str(ICI / f"extrait-{g}.mp4")); film = []
    while True:
        ok, i = c.read()
        if not ok: break
        film.append(Image.fromarray(i[..., ::-1]))
    aff = Image.open(ICI / f"affiche-{g}.jpg").convert("RGBA").resize((760, 1075), Image.LANCZOS); pc = {k: rond(Image.open(ICI / f"site-{k}-pc-{sg}.jpg").resize((1280, 800), Image.LANCZOS), 20) for k in ("restaurant", "menage")}; tl = {k: tel(Image.open(ICI / f"site-{k}-tel-{sg}.jpg"), 330) for k in ("restaurant", "menage")}
    pl = cv2.imread(str(ICI / "plat.jpg")); yy = np.mgrid[0:H, 0:W][0].astype(np.float32); degr = np.clip(1 - yy / H, 0, 1)[..., None]; fond = Image.fromarray((np.array(NUIT) * (1 + .75 * degr)).clip(0, 255).astype(np.uint8)); haut = (np.clip(1 - yy / 1050, 0, 1) ** .7 * .88)[..., None]
    G = [np.random.default_rng(s).normal(0, 2.4, (H, W, 1)).astype(np.float32) for s in range(4)]

    def titre(d, s, t0, tps):
        f, taille, L = couper(s, T1, 172, 920, 3); y, m = 170, 0
        for l in L:
            x = 80
            for mot in l.split():
                e = float(out((tps - t0 + .06 - .09 * m) / .36))
                if e > 0: d.text((x, y + (1 - e) * 50), mot, font=f, fill=(255, 255, 255, int(255 * e)))
                x += f.getlength(mot + " "); m += 1
            y += int(taille * 1.02)

    def image(n):
        tps = n / F; s = max(j for j in range(5) if tps >= B[j]); u = tps - B[s]; d1 = B[s + 1] - B[s]
        if s == 0:
            k = 1.75 - .5 * float(out(u / 1.2)) - .1 * u / d1; m = cv2.getRotationMatrix2D((768, 1600), -5 + 3 * u, W / 1536 * k * 1.25); m[0, 2] += W / 2 - 768; m[1, 2] += 1230 - 1600; q = cv2.warpAffine(pl, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)[..., ::-1].astype(np.float32); f = Image.fromarray((q * (1 - haut) + np.array(NUIT) * haut).astype(np.uint8))
        else: f = fond.copy()
        e = float(out(u / .55)); lent = u / d1
        if s == 1: poser(f, tel(film[min(len(film) - 1, int(u * F))], 660), 540, 1190 + (1 - e) * 900, 1 + .03 * lent, 4 - 4 * e)
        if s == 2: poser(f, aff, 540, 1130 + (1 - e) * 800, .98 + .06 * lent, -9 * (1 - e) - 2.5)
        if s == 3:
            k = "restaurant" if u < d1 * .5 else "menage"; v = u if k == "restaurant" else u - d1 * .5; e = float(out(v / .5)); e2 = float(out((v - .16) / .5)); poser(f, pc[k], 640 + (1 - e) * 1100, 880, 1.02 + .02 * v); poser(f, tl[k], 770, 1400 + (1 - e2) * 900, 1.05)
        if s == 4:
            e = float(out(u / .6)); poser(f, aff, 235, 1500 + (1 - e) * 700, .5, 5); poser(f, pc["restaurant"], 860, 1545 + (1 - e) * 800, .5, -3); poser(f, tel(film[len(film) // 2], 300), 590, 1500 + (1 - e) * 900, .98)
        p = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(p)
        if s < 4: titre(d, t["vu"][s], D[s][0], tps)
        else:
            z = lambda a: float(out((u - a) / .45)); ft, tt, L = couper(t["fin"], T1, 150, 920, 2); y = 130
            for l in L: d.text((78, y + (1 - z(0)) * 40), l, font=ft, fill=(255, 255, 255, int(255 * z(0)))); y += int(tt * 1.02)
            y += 60; f1, f2 = ImageFont.truetype(T1, 60), ImageFont.truetype(T1, 60)
            for q, (a, b) in enumerate(t["lignes"]):
                k = z(.35 + .16 * q); al = int(255 * k); d.text((80, y), a, font=f1, fill=(255, 255, 255, al)); d.text((1000, y), b, font=f2, fill=A.SAFRAN + (al,), anchor="ra"); d.line((80, y + 92, 1000, y + 92), fill=(120, 132, 176, int(110 * k)), width=2); y += 116
            k = z(.95); f3 = ImageFont.truetype(T1, 68); y += 34; L3 = f3.getlength("makcisscapital.com"); d.rounded_rectangle((80, y + (1 - k) * 24, 180 + L3, y + 136 + (1 - k) * 24), 68, fill=(255, 255, 255, int(255 * k))); d.text((130, y + 68 + (1 - k) * 24), "makcisscapital.com", font=f3, fill=(14, 22, 56, int(255 * k)), anchor="lm")
            bas = ImageFont.truetype(T2, 25); d.rectangle((0, 1800, W, H), fill=NUIT + (235,)); d.text((80, 1822), t["pied"], font=bas, fill=(210, 216, 238, 235)); d.text((80, 1858), os.environ.get("CREDIT", ""), font=bas, fill=(210, 216, 238, 235))
        f.paste(p, (0, 0), p); return Image.fromarray(np.clip(np.asarray(f, np.float32) + G[n % 4], 0, 255).astype(np.uint8))

    if os.environ.get("APERCU"):
        ts = [1.2, B[1] + .2, B[1] + 1.6, B[2] + 1.2, B[3] + .9, B[3] + 2.6, B[4] + .3, fin - .1]; pl2 = Image.new("RGB", (270 * len(ts), 480)); [pl2.paste(image(round(x * F)).resize((270, 480)), (270 * i, 0)) for i, x in enumerate(ts)]; pl2.save(sortie); print(fin, "s"); return
    q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-", "-i", str(dos / "son.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "9M", "-bufsize", "14M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", sortie], stdin=subprocess.PIPE)
    for n in range(round(fin * F)): q.stdin.write(image(n).tobytes())
    q.stdin.close(); assert q.wait() == 0; image(round((fin - .1) * F)).save(sortie[:-4] + ".jpg", quality=86)
    d, rate = A.controler(Path(sortie)); print("À REVOIR : " + ", ".join(rate) if rate else "BON", round(d, 1)); sys.exit(3 if rate else 0)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
