"""Publicité d'un produit, au niveau de la publicité de nos services (demande du fondateur, 29/12/2026).
Une histoire en cinq temps : l'envie, le produit, ce que c'est, un conseil utile avant de payer, puis le prix et où commander.
Le produit est mis en scène dans un vrai décor (lumière, ombre, caméra qui bouge). Rien n'est inventé : les mots viennent de la fiche.
"""
import re, shutil, subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
ICI = Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / "auto"), str(ICI.parent / "services")]
import fabriquer as A
from fabriquer import W, H, F, out, couper
from pub_services import poser, rond, NUIT
OR = (245, 183, 0)
# Le conseil : vrai pour tout le monde, il aide à ne pas gaspiller son argent. Jamais de promesse de santé ni de gain.
CONSEILS = {
    "esim": {"fr": ("Vérifiez d’abord votre téléphone", "Avant de payer, vérifiez que votre téléphone accepte l'e-sim."), "es": ("Comprueba antes tu móvil", "Antes de pagar, comprueba que tu móvil acepta e-sim."), "en": ("Check your phone first", "Before you pay, check that your phone accepts e-sim.")},
    "peau": {"fr": ("Testez sur une petite zone", "Notre conseil : essayez d'abord sur une petite zone de peau."), "es": ("Prueba en una zona pequeña", "Nuestro consejo: prueba primero en una zona pequeña de la piel."), "en": ("Test a small area first", "Our advice: try it on a small area of skin first.")},
    "parfum": {"fr": ("Un seul flacon suffit", "Notre conseil : un seul flacon, et finissez-le avant d'en racheter."), "es": ("Con un frasco basta", "Nuestro consejo: un solo frasco, y termínalo antes de comprar otro."), "en": ("One bottle is enough", "Our advice: one bottle, and finish it before you buy another.")},
    "nutrition": {"fr": ("Lisez bien la notice", "Avant de payer, lisez la notice. En cas de doute, demandez à votre pharmacien."), "es": ("Lee bien el prospecto", "Antes de pagar, lee el prospecto. Si dudas, pregunta a tu farmacéutico."), "en": ("Read the label first", "Before you pay, read the label. If in doubt, ask your pharmacist.")},
    "autre": {"fr": ("Achetez ce qui vous sert", "Notre conseil : achetez seulement ce qui vous servira vraiment."), "es": ("Compra lo que vas a usar", "Nuestro consejo: compra solo lo que de verdad vas a usar."), "en": ("Buy what you will use", "Our advice: only buy what you will really use.")},
}
MOTS = {"fr": ("Avant de payer", "Lien en description", "avec ", "Publicité · lien partenaire · voix créée par IA"), "es": ("Antes de pagar", "Enlace en la descripción", "con ", "Publicidad · enlace de socio · voz creada con IA"), "en": ("Before you pay", "Link in description", "with ", "Ad · affiliate link · AI-made voice")}
DECORS = [((226, 211, 190), (247, 240, 229)), ((196, 208, 226), (238, 243, 250)), ((224, 204, 200), (248, 238, 235)), ((205, 212, 200), (241, 244, 237))]   # sable, bleu, rose, sauge : clairs et sobres


def conseil(s):
    c = ((s.get("categorie") or "") + " " + s["titre"]).lower()
    return CONSEILS["esim" if s["titre"].startswith("eSIM") else "parfum" if (s.get("categorie") or "") == "Parfum" else "nutrition" if "nutri" in c else "peau" if s.get("partenaire", "").startswith("LR") and not re.search("dent|appareil|tool|cheveu|cabello|hair|shamp|bougie|vela|candle|lot de|duo", c) else "autre"][s["langue"]]


def fond_blanc(i):
    a = np.asarray(i.convert("RGB").resize((200, 200))).astype(int); b = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    return float((b.min(1) > 236).mean()) > .93


class Scene:
    """Le produit posé dans un décor clair, avec sa vraie ombre. La photo garde ses couleurs : son fond blanc prend la lumière du décor."""
    def __init__(s, photo, decor):
        a = np.asarray(photo.convert("RGB")).astype(np.float32); a = np.clip(a / 248 * 255, 0, 255); plein = np.argwhere(a.min(2) < 235)
        (y0, x0), (y1, x1) = (plein.min(0), plein.max(0)) if len(plein) else ((0, 0), a.shape[:2]); a = a[max(0, y0 - 6):y1 + 6, max(0, x0 - 6):x1 + 6]
        k = min(860 / a.shape[1], 760 / a.shape[0]); s.k = k; s.p = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA).clip(0, 255)
        b = 40; s.p = cv2.copyMakeBorder(s.p, b, b, b, b, cv2.BORDER_CONSTANT, value=(255, 255, 255)); s.b = b
        haut, bas = np.array(decor[0], np.float32), np.array(decor[1], np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); T = 1545
        mur = haut + (bas - haut) * np.exp(-(((xx - 540) / 620) ** 2 + ((yy - 1050) / 640) ** 2))[..., None]; sol = (bas * .97) * (1 - .10 * np.clip((yy - T) / (H - T), 0, 1))[..., None]; q = np.clip((yy - T + 26) / 52, 0, 1)[..., None]; q = q * q * (3 - 2 * q)
        s.fond = mur * (1 - q) + sol * q; v = np.clip((900 - yy) / 330, 0, 1)[..., None]; s.voile = v * v * (3 - 2 * v); s.yy, s.xx = yy, xx

    def image(s, z, dx=0., ang=0., base=1640.):
        """z : taille ; base : où le produit touche la table."""
        h, w = s.p.shape[:2]; m = cv2.getRotationMatrix2D((w / 2, h - s.b), ang, z); m[0, 2] += W / 2 + dx - w / 2; m[1, 2] += base - (h - s.b)
        lw = (w - 2 * s.b) * z * .5; o = np.exp(-(((s.xx - W / 2 - dx - 14) / (lw * .98 + 30)) ** 4 + ((s.yy - base + 6) / 26) ** 2)) * .5 + np.exp(-(((s.xx - W / 2 - dx - 40) / (lw * 1.25 + 60)) ** 2 + ((s.yy - base - 4) / 70) ** 2)) * .22
        g = s.fond * (1 - o[..., None] * np.array([.62, .58, .5], np.float32)); p = cv2.warpAffine(s.p, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255)); g = g * p / 255
        return g * (1 - s.voile) + np.array(NUIT, np.float32) * s.voile


def monter(s, video, audio, poster, musique, credit, planche=None):
    g = s["langue"]; dos = Path(tempfile.mkdtemp())
    try:
        A.polices(dos); T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf"); av, lien, avec, pied = MOTS[g]; c_vu, c_dit = conseil(s)
        sc = s["scenes"]; milieu = [x for x in sc[2:-1] if x['texte'].lower() not in s['titre'].lower()][:2]; ailleurs = s.get("partenaire") if s.get("affilie") and not s["lien"].startswith("https://makcisscapital.com") else ""
        plans = [("envie", sc[0]["texte"], sc[0]["dit"]), ("nom", sc[1]["texte"], sc[1]["dit"])] + [("quoi", x["texte"], x["dit"]) for x in milieu] + [("conseil", c_vu, c_dit), ("fin", sc[1]["texte"], sc[-1]["dit"])]
        court = lambda t: re.sub(r'^(eSIM .+?) ?: \d.*$', r'\1', t).replace(' — ', ', ')                # la carte montre déjà « 3 Go, 15 jours »
        plans = [(a, court(b), c) for a, b, c in plans]
        sons = A.voix([p[2] for p in plans], g); D, x = [], .3
        for i, a in enumerate(sons): n = len(a) / A.SR; D.append((x, x + n)); x += max(n + .4, 2.1)
        fin = round(D[-1][1] + 1.9, 2); import os; os.environ["MUSIQUE"] = str(musique); A.bande(sons, D, fin, dos); B = [0] + [a - .14 for a, _ in D[1:]] + [fin]
        photos = [p.convert("RGB") for p in s["images"]]; blanc = [fond_blanc(p) for p in photos]; dec = DECORS[sum(map(ord, s["titre"])) % len(DECORS)]
        scenes = [Scene(p, dec) if b else None for p, b in zip(photos, blanc)]; cartes = [rond(p.resize((760, round(760 * p.height / p.width)), Image.LANCZOS), 44) for p in photos]
        yy = np.mgrid[0:H, 0:W][0].astype(np.float32); nuit = Image.fromarray((np.array(NUIT) * (1 + .8 * np.clip(1 - np.abs(yy - 1150) / 1000, 0, 1)[..., None])).clip(0, 255).astype(np.uint8)); T = [couper(p[1], T1, 118 if p[0] == 'conseil' else 160, 920, 3) for p in plans]

        def titre(d, i, tps, y):
            f, taille, L = T[i]; m = 0
            for l in L:
                x = 80
                for mot in l.split():
                    e = float(out((tps - D[i][0] + .06 - .09 * m) / .36))
                    if e > 0: d.text((x, y + (1 - e) * 50), mot, font=f, fill=(255, 255, 255, int(255 * e)))
                    x += f.getlength(mot + " "); m += 1
                y += int(taille * 1.02)

        def decor(i, u, d1, genre):
            q = i % len(photos); S = scenes[q]; e = float(out(u / .6)); lent = u / d1
            if S is not None:                                             # photo sur fond blanc : vraie mise en scène
                if genre == "envie": f = S.image(1.62 - .24 * e - .1 * lent, 60 - 80 * lent, -3 + 2 * lent, 1930 + 60 * (1 - e))
                elif genre == "nom": f = S.image(1.0 + .05 * lent, (1 - e) * 700, 0, 1690)
                elif genre == "quoi": f = S.image(1.16 + .06 * lent, (110 if i % 2 else -110) * (1 - 2 * lent * .25), (2.5 if i % 2 else -2.5) * (1 - lent), 1800)
                else: f = S.image(.90 + .04 * lent, 0, 0, 1660)
                return Image.fromarray(f.clip(0, 255).astype(np.uint8))
            f = nuit.copy(); o = cartes[q]                                  # carte ou photo pleine : posée comme un tirage, avec son ombre
            if genre == "envie": poser(f, o, 250 - (1 - e) * 300, 1330, .8, 12 + 3 * lent); poser(f, o, 850 + (1 - e) * 300, 1390, .8, -11 - 3 * lent); poser(f, o, 540, 1290 + (1 - e) * 800, 1.02 + .05 * lent, -4 + 3 * lent)
            elif genre == "nom": poser(f, o, 540, 1230 + (1 - e) * 900, 1.12 + .05 * lent, 6 - 6 * e)
            elif genre == "quoi": poser(f, o, 540 + (1 - e) * (900 if i % 2 else -900), 1260, 1.18 + .05 * lent, (3 if i % 2 else -3) * (1 - .4 * lent))
            else: poser(f, o, 540, 1330, .9 + .03 * lent, -2)
            return f

        def image(n):
            tps = n / F; i = max(j for j in range(len(plans)) if tps >= B[j]); u, d1, genre = tps - B[i], B[i + 1] - B[i], plans[i][0]; z = lambda a: float(out((u - a) / .45))
            if genre == "fin": f = nuit.copy()
            else: f = decor(i, u, d1, genre)
            p = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(p); f2 = ImageFont.truetype(T2, 46)
            if genre == "conseil":
                k = z(0); lg = f2.getlength(av); d.rounded_rectangle((80, 150, 80 + lg + 64, 232), 41, fill=OR + (int(255 * k),)); d.text((112, 191), av, font=f2, fill=(14, 22, 56, int(255 * k)), anchor="lm"); titre(d, i, tps, 270)
            elif genre != "fin": titre(d, i, tps, 170)
            else:
                fn, tn, L = couper(plans[i][1], T1, 128, 920, 3); y = 130
                for q, l in enumerate(L): k = z(.08 * q); d.text((78, y + (1 - k) * 40), l, font=fn, fill=(255, 255, 255, int(255 * k))); y += int(tn * 1.02)
                y += 40; k = z(.3); fp = ImageFont.truetype(T1, 190); d.text((74, y + (1 - k) * 40), s["prix"], font=fp, fill=OR + (int(255 * k),)); y += 262
                adr = lien if ailleurs else "makcisscapital.com"; k = z(.6); f3, _, _ = couper(adr, T1, 66, 820, 1); lg = f3.getlength(adr); d.rounded_rectangle((80, y + (1 - k) * 24, 180 + lg, y + 132 + (1 - k) * 24), 66, fill=(255, 255, 255, int(255 * k))); d.text((130, y + 66 + (1 - k) * 24), adr, font=f3, fill=(14, 22, 56, int(255 * k)), anchor="lm"); y += 172
                d.text((80, y), "MAKCISS CAPITAL" + (" " + avec + ailleurs if ailleurs else ""), font=ImageFont.truetype(T2, 40), fill=(214, 220, 242, int(255 * z(.75)))); y += 90
                h = 1770 - y; o = cartes[0] if scenes[0] is None else tirage; e = z(.1); poser(f, o, 540, y + h / 2 + 10 + (1 - e) * 700, min(1.05, (h - 30) / o.height, 940 / o.width) * (1 + .03 * u / d1), -2.5 * (1 - .5 * u / d1))
                bas = ImageFont.truetype(T2, 25); d.rectangle((0, 1800, W, H), fill=NUIT + (235,)); d.text((80, 1822), pied, font=bas, fill=(210, 216, 238, 235)); d.text((80, 1858), credit, font=bas, fill=(210, 216, 238, 235))
            f.paste(p, (0, 0), p); return f

        if scenes[0] is not None:                                          # à la fin, le produit dans son décor devient un tirage photo
            t0 = scenes[0].voile; scenes[0].voile = t0 * 0; tirage = Image.fromarray(scenes[0].image(1.12, 0, 0, 1610).clip(0, 255).astype(np.uint8)).crop((40, 640, 1040, 1720)); scenes[0].voile = t0; tirage = rond(tirage, 44)
        if planche:
            ts = [B[i] + min(1.5, (B[i + 1] - B[i]) * .8) for i in range(len(plans))] + [fin - .1]; pl = Image.new("RGB", (324 * len(ts), 576)); [pl.paste(image(round(x * F)).resize((324, 576), Image.LANCZOS), (324 * i, 0)) for i, x in enumerate(ts)]; pl.save(planche, quality=90)
            if not video: return fin
        q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-", "-i", str(dos / "son.wav"), "-vf", "scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-maxrate", "6M", "-bufsize", "10M", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", str(video)], stdin=subprocess.PIPE)
        for n in range(round(fin * F)): q.stdin.write(image(n).tobytes())
        q.stdin.close(); assert q.wait() == 0, "montage refusé"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vn", "-c:a", "copy", "-movflags", "+faststart", str(audio)], check=True); image(round((B[1] + min(1.6, (B[2] - B[1]) * .8)) * F)).save(poster, "JPEG", quality=88)
        return fin
    finally: shutil.rmtree(dos, ignore_errors=True)
