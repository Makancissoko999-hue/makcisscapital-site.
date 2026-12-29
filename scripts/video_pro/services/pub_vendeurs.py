"""Appel aux vendeurs, en français, espagnol et anglais : un vrai conseil d'abord (la lumière, avant de payer une publicité), puis la vraie fiche produit de l'application.
Usage : python pub_vendeurs.py LANGUE SORTIE.mp4      (VOIX_DIR, MUSIQUE et CREDIT comme pour les commandes ; APERCU=1 : planche)"""
import os, subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
import pub_services as S
from pub_services import A, ICI, NUIT, W, H, F, out, doux, couper, poser, tel
T = {"fr": dict(dit=["Votre produit est bon. Mais sur cette photo, personne ne le voit.", "Avant de payer une publicité, changez la lumière.", "Une fenêtre, un fond simple, un prix.", "Puis ouvrez votre boutique sur Makciss Capital. C'est gratuit.", "Vous payez cinq pour cent, seulement quand le client est livré."],
                vu=["Bon produit. Mauvaise photo.", "Changez la lumière", ["Une fenêtre", "Un fond simple", "Un prix"], "Boutique gratuite", None], fin="Vendez avec nous.", lignes=[("Inscription", "0 €"), ("Vente livrée", "5 %"), ("Pas de vente", "0 €")], pied="Exemple : produit et image créés par IA. Nous ne promettons pas de ventes."),
     "es": dict(dit=["Tu producto es bueno. Pero en esta foto, nadie lo ve.", "Antes de pagar publicidad, cambia la luz.", "Una ventana, un fondo sencillo, un precio.", "Después abre tu tienda en Makciss Capital. Es gratis.", "Pagas el cinco por ciento, solo cuando el cliente recibe su pedido."],
                vu=["Buen producto. Mala foto.", "Cambia la luz", ["Una ventana", "Un fondo sencillo", "Un precio"], "Tienda gratis", None], fin="Vende con nosotros.", lignes=[("Registro", "0 €"), ("Venta entregada", "5 %"), ("Sin ventas", "0 €")], pied="Ejemplo: producto e imagen creados con IA. No prometemos ventas."),
     "en": dict(dit=["Your product is good. But in this photo, nobody can see it.", "Before you pay for ads, change the light.", "A window, a plain background, a price.", "Then open your shop on Makciss Capital. It's free.", "You pay five percent, only when the customer has the order."],
                vu=["Good product. Bad photo.", "Change the light", ["A window", "A plain background", "A price"], "Free shop", None], fin="Sell with us.", lignes=[("Sign up", "€0"), ("Delivered sale", "5%"), ("No sale", "€0")], pied="Sample: product and image made with AI. We do not promise sales.")}


def main(g, sortie):
    t = T[g]; dos = Path(tempfile.mkdtemp()); A.polices(dos); T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf")
    sons = A.voix(t["dit"], g); D, x = [], .3
    for i, s in enumerate(sons): n = len(s) / A.SR; D.append((x, x + n)); x += n + .28
    fin = round(D[-1][1] + 1.7, 2); A.bande(sons, D, fin, dos); B = [0] + [a - .12 for a, _ in D[1:]] + [fin]
    ph = cv2.imread(str(ICI.parent / "exemples" / "bougie.jpg")); yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
    voile = (np.clip(1 - yy / 1000, 0, 1) ** .8 * .82)[..., None]; bas = np.clip((yy - 1560) / 360, 0, 1)[..., None] * .7
    degr = np.clip(1 - yy / H, 0, 1)[..., None]; fond = Image.fromarray((np.array(NUIT) * (1 + .75 * degr)).clip(0, 255).astype(np.uint8))
    fiche = tel(Image.open(ICI / f"fiche-{g}.jpg").convert("RGB"), 640); r = np.random.default_rng(4); G = [r.normal(0, 2.2, (H, W, 1)).astype(np.float32) for _ in range(4)]; BR = [r.normal(0, 17, (H // 2, W // 2, 1)).astype(np.float32) for _ in range(6)]

    def cadre(k, dy=0., rot=0.):
        """La photo, le bougeoir toujours au centre bas : k = grossissement."""
        m = cv2.getRotationMatrix2D((760, 1860), rot, W / 1536 * k); m[0, 2] += W / 2 - 760; m[1, 2] += 1250 + dy - 1860
        return cv2.warpAffine(ph, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)[..., ::-1].astype(np.float32)

    def ratee(q, n):
        """La même photo, prise sans lumière : sombre, terne, avec du grain."""
        gris = q.mean(2, keepdims=True); q = (gris * .72 + q * .28) * np.array([.74, .86, .8]) * .36 + 14; b = cv2.resize(BR[n // 3 % 6], (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; return cv2.GaussianBlur(q, (0, 0), 1.7) + b * .6

    def titre(d, s, t0, tps, y=170, taille=172, coul=(255, 255, 255)):
        f, tt, L = couper(s, T1, taille, 920, 3); m = 0
        for l in L:
            x = 80
            for mot in l.split():
                e = float(out((tps - t0 + .06 - .08 * m) / .34))
                if e > 0: d.text((x, y + (1 - e) * 50), mot, font=f, fill=coul + (int(255 * e),))
                x += f.getlength(mot + " "); m += 1
            y += int(tt * 1.02)
        return y

    def image(n):
        tps = n / F; s = max(j for j in range(5) if tps >= B[j]); u = tps - B[s]; d1 = B[s + 1] - B[s]; e = float(out(u / .55))
        if s <= 2:
            k = {0: 1.5 + .06 * u / d1, 1: 1.56 - .3 * float(out(u / 1.6)), 2: 1.26 + .34 * float(doux(u / d1))}[s]; q = cadre(k, rot=[-3 + 1.2 * u / d1, -1.8 * (1 - e), 0][s])
            if s == 0: q = ratee(q, n)
            if s == 1:                                   # la lumière entre par la gauche, comme une fenêtre qu'on ouvre
                xx = np.mgrid[0:H, 0:W][1].astype(np.float32); a = np.clip((float(doux(u / 1.05)) * (W + 700) - xx - yy * .22) / 260, 0, 1)[..., None]; q = ratee(q, n) * (1 - a) + q * a + np.exp(-((a - .5) / .22) ** 2) * 46 * np.array([1, .86, .62]) * (0 < float(u) < 1.3)
            f = Image.fromarray((q * (1 - voile) + np.array((8, 6, 14)) * voile).clip(0, 255).astype(np.uint8))
        else: f = fond.copy()
        if s == 3: poser(f, fiche, 540, 1230 + (1 - e) * 900, 1 + .025 * u / d1, 3.5 - 3.5 * e)
        if s == 4: poser(f, fiche, 540, 1890 + (1 - e) * 500, .92, -3)
        p = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(p)
        if s in (0, 1, 3): titre(d, t["vu"][s], D[s][0], tps)
        if s == 2:
            y = 170
            for i, m in enumerate(t["vu"][2]): y = titre(d, m, D[2][0] + i * (D[2][1] - D[2][0]) / 3.1, tps, y, 112) + 20
        if s == 4:
            z = lambda a: float(out((u - a) / .42)); ft, tt, L = couper(t["fin"], T1, 150, 920, 2); y = 130
            for l in L: d.text((78, y + (1 - z(0)) * 40), l, font=ft, fill=(255, 255, 255, int(255 * z(0)))); y += int(tt * 1.02)
            y += 50; f1 = ImageFont.truetype(T1, 64)
            for q, (a, b) in enumerate(t["lignes"]):
                k = z(.3 + .5 * q); al = int(255 * k); d.text((80, y), a, font=f1, fill=(255, 255, 255, al)); d.text((1000, y), b, font=f1, fill=A.SAFRAN + (al,), anchor="ra"); d.line((80, y + 98, 1000, y + 98), fill=(120, 132, 176, int(110 * k)), width=2); y += 124
            k = z(1.5); f3 = ImageFont.truetype(T1, 68); y += 34; L3 = f3.getlength("makcisscapital.com"); d.rounded_rectangle((80, y + (1 - k) * 24, 180 + L3, y + 136 + (1 - k) * 24), 68, fill=(255, 255, 255, int(255 * k))); d.text((130, y + 68 + (1 - k) * 24), "makcisscapital.com", font=f3, fill=(14, 22, 56, int(255 * k)), anchor="lm")
            bs = ImageFont.truetype(T2, 25); d.rectangle((0, 1790, W, H), fill=NUIT + (240,)); d.text((80, 1814), t["pied"], font=bs, fill=(220, 225, 242, 240)); d.text((80, 1854), os.environ.get("CREDIT", ""), font=bs, fill=(220, 225, 242, 240))
        f.paste(p, (0, 0), p); return Image.fromarray(np.clip(np.asarray(f, np.float32) + G[n % 4], 0, 255).astype(np.uint8))

    if os.environ.get("APERCU"):
        ts = [1.6, B[1] + .45, B[2] - .2, B[2] + 1, B[3] - .15, B[3] + 1.6, B[4] + .7, fin - .1]; pl = Image.new("RGB", (360 * 4, 640 * 2)); [pl.paste(image(round(x * F)).resize((360, 640), Image.LANCZOS), (360 * (i % 4), 640 * (i // 4))) for i, x in enumerate(ts)]; pl.save(sortie); print(fin, "s"); return
    q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-", "-i", str(dos / "son.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "9M", "-bufsize", "14M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", sortie], stdin=subprocess.PIPE)
    for n in range(round(fin * F)): q.stdin.write(image(n).tobytes())
    q.stdin.close(); assert q.wait() == 0; image(round((B[2] + 2) * F)).save(sortie[:-4] + ".jpg", quality=88)
    d, rate = A.controler(Path(sortie)); print("À REVOIR : " + ", ".join(rate) if rate else "BON", round(d, 1)); sys.exit(3 if rate else 0)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
