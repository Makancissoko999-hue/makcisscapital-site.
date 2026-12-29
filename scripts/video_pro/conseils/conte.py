"""Fabrique une vidéo « conseil » (15 à 20 s) ou son affiche, à partir d'une recette : {photo, x, effet, fin, nom, metier, langue, dit0, vu0}.
Usage : python conte.py RECETTE.json SORTIE.mp4|.jpg       (VOIX_DIR, MUSIQUE, CREDIT ; APERCU=1 : planche)"""
import json, os, subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
ICI = Path(__file__).resolve().parent; sys.path[:0] = [str(ICI), str(ICI.parent / "services"), str(ICI.parent / "auto")]
import pub_services as S
from pub_services import A, NUIT, W, H, F, out, doux, couper, poser, tel, rond
from idees import IDEES, CARTES, FINS, PIED, CHARGE


def cadrer(f, x):
    """La photo en hauteur, coupée autour du sujet."""
    i = Image.open(f).convert("RGB"); k = max(1300 / i.width, 2310 / i.height); i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS); g = min(max(0, round(i.width * x / 100 - 650)), i.width - 1300); return np.asarray(i.crop((g, (i.height - 2310) // 2, g + 1300, (i.height - 2310) // 2 + 2310)))


def pub(ph, r, T1, T2):
    """La publicité terminée, comme sur le téléphone du client."""
    i = Image.fromarray(ph).resize((720, 1279), Image.LANCZOS).convert("RGBA"); v = Image.new("RGBA", i.size, (0, 0, 0, 0)); d = ImageDraw.Draw(v)
    for y in range(1279): d.line((0, y, 720, y), fill=(8, 10, 24, int(205 * max(0, (y - 620) / 659) ** .8) if y > 620 else 0))
    i.alpha_composite(v); d = ImageDraw.Draw(i); f, tt, L = couper(r["nom"], T1, 104, 620, 2); y = 1279 - 130 - len(L) * tt - 90
    for l in L: d.text((50, y), l, font=f, fill="white"); y += int(tt * 1.0)
    d.text((52, y + 18), r["metier"][:1].upper() + r["metier"][1:], font=ImageFont.truetype(T2, 44), fill=(226, 230, 244)); return i.convert("RGB")


def affiche(r, ph, T1, T2, sortie):
    g = r["langue"]; dit, vu = IDEES[r["effet"]][g]; W2, H2 = 1080, 1350; i = Image.fromarray(ph[330:330 + 1625]).resize((W2, H2), Image.LANCZOS).convert("RGBA"); v = Image.new("RGBA", i.size); d = ImageDraw.Draw(v)
    for y in range(H2): a = max(np.clip(1 - y / 560, 0, 1) ** .7 * 225, np.clip((y - 700) / 420, 0, 1) ** .8 * 238); d.line((0, y, W2, y), fill=(8, 11, 28, int(a)))
    i.alpha_composite(v); d = ImageDraw.Draw(i); f, tt, L = couper(vu[1], T1, 138, 930, 2); y = 78
    for l in L: d.text((74, y), l, font=f, fill="white"); y += int(tt * 1.0)
    y = 905; f = ImageFont.truetype(T1, 58)
    for n, m in enumerate(vu[2]): d.text((74, y), str(n + 1), font=f, fill=A.SAFRAN); d.text((140, y), m, font=f, fill="white"); y += 84
    d.rounded_rectangle((74, 1192, 74 + 60 + ImageFont.truetype(T1, 42).getlength("makcisscapital.com"), 1270), 39, fill="white"); d.text((104, 1231), "makcisscapital.com", font=ImageFont.truetype(T1, 42), fill=(14, 22, 56), anchor="lm"); d.text((74, 1296), "MAKCISS CAPITAL", font=ImageFont.truetype(T2, 26), fill=(206, 212, 234)); i.convert("RGB").save(sortie, quality=92)


def main(recette, sortie):
    r = json.loads(Path(recette).read_text("utf8")); g, ef = r["langue"], r["effet"]; dit, vu = IDEES[ef][g]; df, vf, fin_t, lignes = FINS[r["fin"]][g]; dos = Path(tempfile.mkdtemp()); A.polices(dos); T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf")
    ph = cadrer(Path(recette).parent / r["photo"], r.get("x", 50))
    if sortie.endswith(".jpg") and not os.environ.get("APERCU"): return affiche(r, ph, T1, T2, sortie)
    dit = [r.get("dit0") or dit[0], *dit[1:], *df]; vu0 = r.get("vu0") or vu[0]; sons = A.voix(dit, g); D, x = [], .3
    trou = max(.28, min(.9, (15.3 - .3 - 1.7 - sum(len(s) / A.SR for s in sons)) / 4))
    for s in sons: n = len(s) / A.SR; D.append((x, x + n)); x += n + trou
    fin = round(D[-1][1] + 1.7, 2); A.bande(sons, D, fin, dos); B = [0] + [a - .12 for a, _ in D[1:]] + [fin]
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32); xx = np.mgrid[0:H, 0:W][1].astype(np.float32); voile = (np.clip(1 - yy / 1000, 0, 1) ** .7 * .84)[..., None]; degr = np.clip(1 - yy / H, 0, 1)[..., None]
    fond = Image.fromarray((np.array(NUIT) * (1 + .75 * degr)).clip(0, 255).astype(np.uint8)); ecran = tel(pub(ph, r, T1, T2), 640); rg = np.random.default_rng(4); G = [rg.normal(0, 2.2, (H, W, 1)).astype(np.float32) for _ in range(4)]; BR = [rg.normal(0, 17, (H // 2, W // 2, 1)).astype(np.float32) for _ in range(6)]; mini = [None]

    def cadre(k, rot=0., cy=1330):
        m = cv2.getRotationMatrix2D((650, cy), rot, W / 1300 * k); m[0, 2] += W / 2 - 650; m[1, 2] += 1105 - cy; return cv2.warpAffine(ph, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)

    def faute(q, n):
        """La même image avec le défaut dont on parle."""
        if ef == "sombre": gris = q.mean(2, keepdims=True); b = cv2.resize(BR[n // 3 % 6], (W, H))[..., None]; return cv2.GaussianBlur((gris * .72 + q * .28) * np.array([.74, .86, .8]) * .36 + 14, (0, 0), 1.7) + b * .6
        if ef == "floue": return cv2.GaussianBlur(q, (0, 0), 24)
        if ef == "terne": return (q.mean(2, keepdims=True) * .6 + q * .4) * np.array([1.02, .84, .46]) * .8 + 12
        return q

    def titre(d, s, t0, tps, y=170, taille=172):
        f, tt, L = couper(s, T1, taille, 920, 3); m = 0
        for l in L:
            x = 80
            for mot in l.split():
                e = float(out((tps - t0 + .06 - .08 * m) / .34))
                if e > 0: d.text((x, y + (1 - e) * 50), mot, font=f, fill=(255, 255, 255, int(255 * e)))
                x += f.getlength(mot + " "); m += 1
            y += int(tt * 1.02)
        return y

    def carte(d, s, u):
        """La question du client sur une carte blanche, puis la réponse."""
        av, ap = CARTES[ef][g]; e = float(out(u / .5)); t = av if s == 0 else ap; f, tt, L = couper(t, T1, 150 if len(t) < 7 else 92, 780, 2); l = max(f.getlength(z) for z in L); h = len(L) * tt + 90; y = 1330 + (1 - e) * 240 if s < 2 else 1330; al = int(255 * (e if s < 2 else 1))
        d.rounded_rectangle((80, y, 80 + l + 120, y + h), 46, fill=(255, 255, 255, al)); [d.text((140, y + 36 + k * tt), z, font=f, fill=(14, 22, 56, al)) for k, z in enumerate(L)]

    def image(n):
        tps = n / F; s = max(j for j in range(5) if tps >= B[j]); u = tps - B[s]; d1 = B[s + 1] - B[s]; e = float(out(u / .55)); w = float(doux(u / .95))
        if s <= 2:
            k0 = 1.2 + .05 * u / d1; k, rot = {0: (k0, -1.5 + u / d1), 1: (1.3 - .12 * float(out(u / 1.6)), -.6 * (1 - e)), 2: (1.18 + .22 * float(doux(u / d1)), 0)}[s]
            if ef == "penchee": rot = -11 if s == 0 else -11 * (1 - float(out(u / .9))) if s == 1 else 0; k = max(k, 1.42) if s < 2 else k
            q = cadre(k, rot)
            if ef == "loin" and s < 2:                    # le sujet perdu au milieu d'un grand vide, puis on s'approche
                z = .3 if s == 0 else .3 + .7 * float(out(u / 1.2)); fd = cv2.GaussianBlur(cadre(1.5), (0, 0), 60) * .55; p = cv2.resize(q, (round(W * z), round(H * z)), interpolation=cv2.INTER_AREA); a, b = (W - p.shape[1]) // 2, round((H - p.shape[0]) * .72); fd[b:b + p.shape[0], a:a + p.shape[1]] = p; q = fd
            if s == 0: q = faute(q, n)
            if s == 1 and ef in ("sombre", "floue", "terne"): a = np.clip((w * (W + 700) - xx - yy * .22) / 260, 0, 1)[..., None]; q = faute(q, n) * (1 - a) + q * a + (np.exp(-((a - .5) / .22) ** 2) * 40 * np.array([1, .88, .66]) if u < 1.2 else 0)
            f = Image.fromarray((q * (1 - voile) + np.array((8, 8, 18)) * voile).clip(0, 255).astype(np.uint8))
        else: f = fond.copy()
        if s == 3: poser(f, ecran, 540, 1240 + (1 - e) * 900, 1 + .025 * u / d1, 3.5 - 3.5 * e)
        if s == 4: poser(f, ecran, 540, 1890 + (1 - e) * 500, .92, -3)
        p = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(p)
        if ef == "charge" and s < 2:                      # trop de textes partout ; au geste, ils tombent
            for q, m in enumerate(CHARGE[g]):
                c = 0 if s == 0 else max(0, u - .05 * q) ** 2 * 3400; a = float(out((tps - .06 * q) / .25)); fz = ImageFont.truetype(T1, [104, 58, 66, 78, 56, 62, 110, 54][q]); d.text(([60, 330, 90, 200, 420, 70, 330, 120][q], 150 + q * 196 + c), m, font=fz, fill=[(255, 226, 60), (255, 255, 255), (255, 120, 90), (120, 235, 255)][q % 4] + (int(255 * a),), stroke_width=4, stroke_fill=(20, 20, 40, int(255 * a)))
        if ef in CARTES and s < 3: carte(d, s, u)
        if s == 0 and vu0: titre(d, vu0, D[0][0], tps)
        if s == 1: titre(d, vu[1], D[1][0], tps)
        if s == 2:
            y = 170
            for i, m in enumerate(vu[2]): y = titre(d, m, D[2][0] + i * (D[2][1] - D[2][0]) / 3.1, tps, y, 112) + 20
        if s == 3: titre(d, vf, D[3][0], tps)
        if s == 4:
            z = lambda a: float(out((u - a) / .42)); ft, tt, L = couper(fin_t, T1, 150, 920, 2); y = 130
            for l in L: d.text((78, y + (1 - z(0)) * 40), l, font=ft, fill=(255, 255, 255, int(255 * z(0)))); y += int(tt * 1.02)
            y += 50; f1 = ImageFont.truetype(T1, 64)
            for q, (a, b) in enumerate(lignes): k = z(.25 + .35 * q); al = int(255 * k); d.text((80, y), a, font=f1, fill=(255, 255, 255, al)); d.text((1000, y), b, font=f1, fill=A.SAFRAN + (al,), anchor="ra"); d.line((80, y + 98, 1000, y + 98), fill=(120, 132, 176, int(110 * k)), width=2); y += 124
            k = z(1.2); f3 = ImageFont.truetype(T1, 68); y += 34; L3 = f3.getlength("makcisscapital.com"); d.rounded_rectangle((80, y + (1 - k) * 24, 180 + L3, y + 136 + (1 - k) * 24), 68, fill=(255, 255, 255, int(255 * k))); d.text((130, y + 68 + (1 - k) * 24), "makcisscapital.com", font=f3, fill=(14, 22, 56, int(255 * k)), anchor="lm")
            bs = ImageFont.truetype(T2, 25); d.rectangle((0, 1790, W, H), fill=NUIT + (240,)); d.text((80, 1814), PIED[g], font=bs, fill=(220, 225, 242, 240)); d.text((80, 1854), os.environ.get("CREDIT", ""), font=bs, fill=(220, 225, 242, 240))
        f.paste(p, (0, 0), p); return Image.fromarray(np.clip(np.asarray(f, np.float32) + G[n % 4], 0, 255).astype(np.uint8))

    if os.environ.get("APERCU"):
        ts = [1.6, B[1] + .4, B[2] - .2, B[3] - .15, B[3] + 1.5, fin - .1]; pl = Image.new("RGB", (240 * 6, 427)); [pl.paste(image(round(x * F)).resize((240, 427), Image.LANCZOS), (240 * i, 0)) for i, x in enumerate(ts)]; pl.save(sortie); print(fin, "s"); return
    q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-", "-i", str(dos / "son.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "9M", "-bufsize", "14M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", sortie], stdin=subprocess.PIPE)
    for n in range(round(fin * F)): q.stdin.write(image(n).tobytes())
    q.stdin.close(); assert q.wait() == 0; image(round((B[3] - .15) * F)).save(sortie[:-4] + ".jpg", quality=88)
    for i, x in enumerate((1.6, B[2] - .3, B[3] - .15, fin - .1)): image(round(x * F)).resize((540, 960)).save(f"{sortie[:-4]}-vue{i}.jpg", quality=86)
    d, rate = A.controler(Path(sortie)); print("À REVOIR : " + ", ".join(rate) if rate else "BON", round(d, 1)); sys.exit(3 if rate else 0)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
