"""Fabrique seul la vidéo (ou l'affiche A4) d'un client : ses photos + ses mots -> une vidéo 1080 x 1920 de 15 à 20 secondes, contrôlée.

Usage : python fabriquer.py DOSSIER        DOSSIER/commande.json + les photos. Résultat : DOSSIER/video.mp4 ou DOSSIER/affiche.jpg
Les mots viennent du client : ce programme n'invente ni prix, ni avis, ni promesse. Le dossier reste HORS du dépôt (public).
Variables : VOIX_DIR (modèle Kokoro). MUSIQUE (mp3 libre) et CREDIT (auteur) sont obligatoires : la musique est promise au client. SANS_MUSIQUE=1 sert aux essais.
"""
import json, os, re, subprocess, sys
from pathlib import Path
import cv2, numpy as np, soundfile as sf
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont, ImageOps

W, H, F, SR = 1080, 1920, 30, 48000
POL = Path(__file__).resolve().parents[3] / "assets" / "polices"
NUIT, SAFRAN = np.array([56, 22, 14], np.float32), (224, 161, 0)
VOIX = {"fr": ("ff_siwis", "fr-fr"), "es": ("em_alex", "es"), "en": ("am_michael", "en-us")}
# Les seules phrases ajoutées aux mots du client : elles n'affirment rien sur le produit
DEBUT = {"fr": {"produit": "Voici {}.", "promo": "En ce moment : {}.", "lieu": "Bienvenue chez {}.", "service": "{}.", "autre": "{}."},
         "es": {"produit": "Te presentamos {}.", "promo": "Ahora mismo: {}.", "lieu": "Bienvenidos a {}.", "service": "{}.", "autre": "{}."},
         "en": {"produit": "This is {}.", "promo": "Right now: {}.", "lieu": "Welcome to {}.", "service": "{}.", "autre": "{}."}}
MENTION = {"fr": "Voix créée par IA", "es": "Voz creada con IA", "en": "AI-made voice"}
CHAMPS = {"nom": 40, "atout1": 46, "atout2": 46, "prix": 14, "appel": 40}


def out(x): return 1 - (1 - np.clip(x, 0, 1)) ** 4
def doux(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def verifier(c, dos):
    pb = [f"champ trop long : {k}" for k, n in CHAMPS.items() if len(str(c.get(k) or "")) > n]
    if c.get("langue") not in VOIX: pb.append("langue inconnue")
    if not c.get("nom") or not c.get("atout1") or not c.get("appel"): pb.append("il manque des mots")
    if not (1 if c.get("offre") == "affiche" else 3) <= len(c.get("photos", [])) <= 6: pb.append("nombre de photos")
    for p in c.get("photos", []):
        f = (dos / p).resolve()
        if dos.resolve() not in f.parents or not f.is_file(): pb.append("photo absente"); continue
        with Image.open(f) as i:
            if min(i.size) < 700 or i.size[0] * i.size[1] > 60e6: pb.append("photo trop petite ou trop grande")
    return pb


def parler(texte, langue):
    """12,99 € se dit « 12 euros 99 » ; une adresse se dit avec « point »."""
    e = {"fr": "euros", "es": "euros", "en": "euros"}[langue]
    texte = re.sub(r"(\d+)[.,](\d\d)\s*€", rf"\1 {e} \2", texte); texte = re.sub(r"(\d+)\s*€", rf"\1 {e}", texte)
    return re.sub(r"(?<=\w)\.(?=[a-z]{2,6}\b)", {"fr": " point ", "es": " punto ", "en": " dot "}[langue], texte)


# Le présentateur de MAKCISS TV : une voix d'homme, la même dans les trois langues, tirée d'une vraie voix donnée librement (CC0).
# Moteur : Pocket TTS de Kyutai (code MIT, modèles CC BY 4.0), calculé ici : ni abonnement ni clé. Choix du fondateur (30/12/2026) : la voix B, après trois essais.
PRESENTATEUR = os.environ.get("VOIX_NOM") or "peter_yearsley"
MODELES = {"fr": "french_24l", "es": "spanish_24l", "en": "english"}
_moteurs = {}


def en_lettres(texte, langue):
    """Les nombres sont écrits en lettres : la voix ne se trompe jamais sur un prix ou un total."""
    from num2words import num2words
    v = {"fr": "virgule", "es": "coma", "en": "point"}[langue]; dit = lambda n: num2words(int(n), lang=langue)
    texte = re.sub(r"(\d+)[.,](\d{1,2})(?!\d)", lambda m: f"{dit(m[1])} {v} {dit(m[2])}", texte)
    texte = re.sub(r"(?<=[^\W\d])(?=\d)|(?<=\d)(?=[^\W\d])", " ", texte)                       # « 5GB » se lit « 5 GB »
    return re.sub(r"\d+", lambda m: dit(m[0]), texte)


def _pocket(langue):
    from pocket_tts import TTSModel
    if langue not in _moteurs:
        m = TTSModel.load_model(MODELES[langue]); _moteurs[langue] = (m, m.get_state_for_audio_prompt(PRESENTATEUR))
    m, etat = _moteurs[langue]; return lambda p: (np.asarray(m.generate_audio(etat, en_lettres(parler(p, langue), langue)).numpy()).squeeze(), m.sample_rate)


def _supertonic(langue):
    from supertonic import TTS
    m = _moteurs.setdefault("supertonic", None) or TTS(auto_download=True); _moteurs["supertonic"] = m; style = m.get_voice_style(voice_name="M1")
    return lambda p: (np.asarray(m.synthesize(en_lettres(parler(p, langue), langue), voice_style=style, lang=langue, total_steps=16, speed=1.08)[0]).squeeze(), getattr(m, "sample_rate", 44100))


def _kokoro(langue):
    from kokoro_onnx import Kokoro
    d = Path(os.environ.get("VOIX_DIR", "voix-modele")); m = Kokoro(str(d / "kokoro-v1.0.int8.onnx"), str(d / "voices-v1.0.bin"))
    return lambda p: m.create(parler(p, langue), voice=VOIX[langue][0], speed=.96, lang=VOIX[langue][1])


def voix(phrases, langue):
    """Une vidéo garde la même voix du début à la fin. Si un moteur ne répond pas, le suivant refait toutes les phrases : rien ne s'arrête."""
    for moteur in (_pocket, _supertonic, _kokoro):
        try:
            dire = moteur(langue); r = []
            for p in phrases:
                a, sr = dire(p); mots = len(p.split()); s = len(a) / sr
                if not .12 * mots < s < 1.1 * mots + 2.5: a, sr = dire(p); s = len(a) / sr                      # phrase coupée ou qui traîne : dite une deuxième fois
                assert .12 * mots < s < 1.1 * mots + 2.5, f"phrase mal dite ({s:.1f} s pour {mots} mots)"
                n = np.flatnonzero(abs(a) > .012 * abs(a).max() / .5); a = a[max(0, n[0] - 200):n[-1] + 1200]; a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a); r.append(a / abs(a).max())
            return r
        except Exception as e:
            print("moteur de voix suivant :", moteur.__name__, repr(e)[:200]); derniere = e
    raise derniere


def temps(sons):
    """Chaque plan dure sa phrase plus une respiration ; on étire pour tenir la promesse : 15 à 20 secondes."""
    nets = [len(a) / SR for a in sons]; reste = max(15.4 - .35 - 1.6 - sum(nets), .32 * len(nets)); trou = min(reste / len(nets), 2.4)
    t, D = .35, []
    for n in nets: D.append((t, t + n)); t += n + trou
    return D, round(max(t - trou + 1.6, 15.2), 2)


def bande(sons, D, T, dos, coups=None):
    n = int(T * SR); v = np.zeros(n); r = np.random.default_rng(5)
    for a, (t, _) in zip(sons, D): i = int(t * SR); m = min(len(a), n - i); v[i:i + m] += a[:m]
    s = np.zeros(n)
    for t in (coups if coups is not None else [x for x, _ in D[1:]]):                                   # un impact grave et court à chaque changement d'image
        u = np.arange(int(.7 * SR)) / SR; b = np.tanh(np.sin(2 * np.pi * (48 * u + 55 * (1 - np.exp(-u * 28)) / 28)) * np.exp(-u * 5) * 1.6); i = int((t - .12) * SR); m = min(len(b), n - i); s[i:i + m] += b[:m] * .3
    sf.write(dos / "voix.wav", v * .8, SR); sf.write(dos / "effets.wav", s, SR); mus = os.environ.get("MUSIQUE")
    chaine = "[0:a]highpass=f=70,equalizer=f=350:t=q:w=1.2:g=-2,equalizer=f=3600:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=3,asplit[v1][v2];"
    if mus: chaine += f"[2:a]loudnorm=I=-16:TP=-2,aresample={SR},afade=t=in:d=0.1,afade=t=out:st={T - 1:.2f}:d=1[m];[m][v1]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=260[md];[v2][1:a][md]amix=inputs=3:normalize=0"
    else: chaine += "[v1]anullsink;[v2][1:a]amix=inputs=2:normalize=0"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(dos / "voix.wav"), "-i", str(dos / "effets.wav"), *(["-stream_loop", "-1", "-i", mus] if mus else []), "-filter_complex", chaine + ",loudnorm=I=-14:TP=-1.5,alimiter=limit=0.84:level=false[o]", "-map", "[o]", "-t", str(T), "-ar", str(SR), str(dos / "son.wav")], check=True, timeout=300)


def polices(dos):
    f = instantiateVariableFont(TTFont(POL / "bricolage-grotesque-latin-wght-normal.woff2"), {"wght": 800}); f.flavor = None; f.save(dos / "titre.ttf")
    f = TTFont(POL / "atkinson-hyperlegible-latin-700-normal.woff2"); f.flavor = None; f.save(dos / "texte.ttf")


def couper(texte, police, taille, large, lignes=3):
    """Le plus grand corps qui tient, coupé entre les mots, sans jamais couper un mot."""
    mini = min(40, taille)
    while taille >= mini:
        f = ImageFont.truetype(police, taille); L = [""]
        for m in texte.split():
            if f.getlength((L[-1] + " " + m).strip()) <= large: L[-1] = (L[-1] + " " + m).strip()
            else: L.append(m)
        if len(L) <= lignes and all(f.getlength(x) <= large for x in L): return f, taille, [x for x in L if x]
        taille -= 4
    raise ValueError("texte trop long pour l'image")


def monter(c, dos, D, T):
    img = []
    for p in c["photos"]:
        i = ImageOps.exif_transpose(Image.open(dos / p)).convert("RGB"); k = 2200 / max(i.size); i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS) if k < 1 else i; img.append(cv2.cvtColor(np.asarray(i), cv2.COLOR_RGB2BGR))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); vig = (1 - .34 * np.clip(((xx / W - .5) ** 2 + (yy / H - .5) ** 2) * 2.2, 0, 1))[..., None]
    haut = (np.clip(1 - yy / 1000, 0, 1) ** .7 * .86)[..., None]; bas = np.clip((yy[:1360] - 1000) / 360, 0, 1)[..., None]; bas = bas * bas * (3 - 2 * bas); h0, w0 = img[0].shape[:2]; hc = min(h0, round(w0 * 1360 / W)); y0 = round((h0 - hc) * .68); dernier = img[0][y0:y0 + hc]; T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf"); fin = len(D) - 1; B = [0] + [t - .12 for t, _ in D[1:]] + [T]
    # plus de photos que de phrases : les plans longs en montrent deux
    plans, k = [], 0
    for j in range(fin):
        a, b = B[j], B[j + 1]; reste = len(img) - k; deux = reste > fin - j and b - a > 1.8
        for q in range(2 if deux else 1): plans.append((a + (b - a) / 2 * q if deux else a, k % len(img))); k += 1
    tit = [couper(x, T1, 190, 920) for x in c["titres"]]; grain = [np.random.default_rng(s).normal(0, 2.6, (H, W, 1)).astype(np.float32) for s in range(4)]

    def photo(im, u, n, zw, zh, zoom=1.0):
        """La photo entière remplit le cadre ; la caméra avance ou recule doucement."""
        h, w = im.shape[:2]; k = max(zw / w, zh / h); z = (1.16 - .13 * u if n % 2 else 1.03 + .13 * u) * zoom; dx = (.5 - u) * .05 * zw * (1 if n % 3 else -1)
        m = np.array([[k * z, 0, zw / 2 - w * k * z / 2], [0, k * z, zh / 2 - h * k * z / 2]], np.float32); marge = max(0, (w * k * z - zw) / 2); m[0, 2] += np.clip(dx, -marge, marge)
        return cv2.warpAffine(im, m, (zw, zh), flags=cv2.INTER_AREA if k * z < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

    def image(n):
        t = n / F; p = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(p); s = max(j for j in range(fin + 1) if t >= B[j]); u = t - B[s]
        if s < fin:
            i = max(j for j, x in enumerate(plans) if t >= x[0]); a, q = plans[i]; b = plans[i + 1][0] if i + 1 < len(plans) else B[fin]
            g = photo(img[q], float(doux((t - a) / (b - a))) * .5 + .5 * float(out((t - a) / (b - a))), i, W, H, 1 + .07 * float(np.exp(-(t - a) * 9))).astype(np.float32) * vig; g = g * (1 - haut) + NUIT * haut
            f, tail, L = tit[s]; y, mot = 210, 0
            for l in L:
                x = 80
                for m in l.split():
                    e = float(out((t - D[s][0] + .08 - .11 * mot) / .38))
                    if e > 0: d.text((x, y + (1 - e) * 56), m, font=f, fill=(255, 255, 255, int(255 * e)))
                    x += f.getlength(m + " "); mot += 1
                y += int(tail * 1.02)
        else:
            # l'image de fin : la première photo en haut, entière et lumineuse, qui se fond dans la nuit ; les mots dessous
            g = np.tile(NUIT * .62, (H, W, 1)).astype(np.float32); g[:1360] = photo(dernier, min(1, u / 5), 1, W, 1360, 1 + .05 * float(np.exp(-u * 5))) * (1 - bas) + g[:1360] * bas; L = []; e = lambda a: float(out((u - a) / .5))
            fc, _, lc = couper(c["commerce"], T2, 44, 920, 1); fn, tn, ln = couper(c["nom"], T1, 132, 920, 2); fa, _, la = couper(c["appel"], T1, 58, 520 if c.get("prix") else 800, 2)
            pied = " · ".join(x for x in (MENTION[c["langue"]], os.environ.get("CREDIT", "") if os.environ.get("MUSIQUE") else "") if x); fm, _, lm = couper(pied, T2, 27, 920, 2)
            for q, l in enumerate(lm): d.text((80, 1800 + q * 34), l, font=fm, fill=(255, 255, 255, int(190 * e(.1))))
            yb = 1672; k = e(.7); a = int(255 * k); hb = 62 * len(la) + 62; lg = max(fa.getlength(l) for l in la); xb = 1000 - lg - 100 if c.get("prix") else 80
            d.rounded_rectangle((xb, yb - hb / 2 + 24 * (1 - k), xb + lg + 100, yb + hb / 2 + 24 * (1 - k)), 60, fill=(255, 255, 255, a))
            for q, l in enumerate(la): d.text((xb + 50, yb + (q - (len(la) - 1) / 2) * 62 + 24 * (1 - k)), l, font=fa, fill=(14, 22, 56, a), anchor="lm")
            if c.get("prix"): fp, _, lp = couper(c["prix"], T1, 170, max(300, xb - 80 - 50), 1); d.text((76, yb + 24 * (1 - k)), lp[0], font=fp, fill=(255, 255, 255, a), anchor="lm")
            y = 1530 - int(tn * 1.02) * len(ln); d.text((80, y - 66), lc[0], font=fc, fill=(255, 255, 255, int(225 * e(.05))))
            for q, l in enumerate(ln): k = e(.12 + .1 * q); d.text((78, y + (1 - k) * 44), l, font=fn, fill=(255, 255, 255, int(255 * k))); y += int(tn * 1.02)
        g = np.clip(g, 0, 255) / 255; g = g + (g * g * (3 - 2 * g) - g) * .2; g = np.clip(g * 255 + grain[n % 4], 0, 255).astype(np.uint8)
        r = Image.fromarray(g[..., ::-1]); r.paste(p, (0, 0), p); return r

    if os.environ.get("APERCU"):
        ts = [B[j] + min(1.6, (B[j + 1] - B[j]) * .8) for j in range(fin + 1)] + [T - .2]; pl = Image.new("RGB", (270 * len(ts), 480))
        for i, t in enumerate(ts): pl.paste(image(round(t * F)).resize((270, 480)), (270 * i, 0))
        pl.save(dos / "planche.jpg", quality=90); return
    q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-", "-i", str(dos / "son.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "12M", "-bufsize", "18M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(dos / "video.mp4")], stdin=subprocess.PIPE)
    for n in range(round(T * F)): q.stdin.write(image(n).tobytes())
    q.stdin.close(); assert q.wait() == 0, "montage refusé"


def controler(f):
    """Contrôle le fichier fini : rien ne part au client s'il manque quelque chose."""
    x = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size:stream=codec_type,width,height", "-of", "json", str(f)], capture_output=True, text=True).stdout)
    v = next(s for s in x["streams"] if s["codec_type"] == "video"); d = float(x["format"]["duration"])
    e = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-vf", "blackdetect=d=0.3:pix_th=0.02", "-af", "silencedetect=n=-50dB:d=2.6,volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    P = {"format": (v["width"], v["height"]) == (W, H), "son": any(s["codec_type"] == "audio" for s in x["streams"]), "15 à 20 secondes": 14.9 <= d <= 20.6, "poids": int(x["format"]["size"]) < 48e6, "image noire": "black_start" not in e, "silence": "silence_start" not in e or bool(os.environ.get("SANS_MUSIQUE")),
         "volume": float(re.search(r"mean_volume: (-?[\d.]+)", e)[1]) > -28}
    return d, [k for k, ok in P.items() if not ok]


def affiche(c, dos):
    """Affiche A4 verticale à 300 points par pouce : la photo en grand, puis le nom, les atouts, le prix et où acheter."""
    w, h, m = 2480, 3508, 170; T1, T2 = str(dos / "titre.ttf"), str(dos / "texte.ttf"); nuit = tuple(int(x) for x in NUIT[::-1]); bas = []
    fn, tn, ln = couper(c["nom"], T1, 330, w - 2 * m, 2); at = [x for x in (c["atout1"], c.get("atout2")) if x]; fa, ta, _ = couper(max(at, key=len), T2, 88, w - 2 * m, 1); fc, _, lc = couper(c["commerce"], T1, 100, w - 2 * m, 1)
    fp, tp, lp = couper(c["prix"], T1, 400, 1300, 1) if c.get("prix") else (None, 0, []); fb, _, lb = couper(c["appel"], T1, 96, (w - 2 * m - (fp.getlength(lp[0]) + 90 if fp else 0)) - 150, 2)
    pied = max(int(tp * 1.15), 120 * len(lb) + 110); haut = h - m - pied - 70 - int(ta * 1.45) * len(at) - 75 - int(tn * 1.02) * len(ln) - 110
    a = Image.new("RGB", (w, h), nuit); p = ImageOps.exif_transpose(Image.open(dos / c["photos"][0])).convert("RGB"); a.paste(ImageOps.fit(p, (w, haut), Image.LANCZOS, centering=(.5, .68)), (0, 0)); d = ImageDraw.Draw(a)
    voile = Image.new("L", (1, 520)); voile.putdata([int(190 * (1 - i / 520) ** 1.4) for i in range(520)]); a.paste(Image.new("RGB", (w, 520), nuit), (0, 0), voile.resize((w, 520))); d.text((m, 130), lc[0], font=fc, fill="white"); y = haut + 80
    for l in ln: d.text((m, y), l, font=fn, fill="white"); y += int(tn * 1.02)
    y += 75
    for x in at: d.text((m, y), x, font=fa, fill=(201, 207, 234)); y += int(ta * 1.45)
    cy = h - m - pied // 2 + 20; x = m
    if fp: d.text((m - 8, cy), lp[0], font=fp, fill=SAFRAN, anchor="lm"); x = w - m - max(fb.getlength(l) for l in lb) - 150
    H2 = 120 * len(lb) + 90; d.rounded_rectangle((x, cy - H2 / 2, x + max(fb.getlength(l) for l in lb) + 150, cy + H2 / 2), 90, fill="white")
    for q, l in enumerate(lb): d.text((x + 75, cy + (q - (len(lb) - 1) / 2) * 120), l, font=fb, fill=nuit, anchor="lm")
    a.save(dos / "affiche.jpg", quality=93, dpi=(300, 300), subsampling=0); assert haut > 1200, "photo trop petite sur l'affiche"


if __name__ == "__main__":
    dos = Path(sys.argv[1]).resolve(); c = json.loads((dos / "commande.json").read_text("utf8")); pb = verifier(c, dos)
    if pb: print("REFUSÉE : " + " ; ".join(sorted(set(pb)))); sys.exit(2)
    if c.get("offre") == "affiche": polices(dos); affiche(c, dos); print("BON (affiche A4)"); sys.exit(0)
    if not os.environ.get("MUSIQUE") and not os.environ.get("SANS_MUSIQUE"): print("REFUSÉE : musique absente"); sys.exit(4)
    g = c["langue"]; phr = [DEBUT[g].get(c.get("modele"), "{}.").format(c["nom"]), c["atout1"] + "."] + ([c["atout2"] + "."] if c.get("atout2") else []); c["titres"] = [c["nom"], c["atout1"]] + ([c["atout2"]] if c.get("atout2") else [])
    phr.append((c["prix"] + ". " if c.get("prix") else "") + c["appel"] + "."); sons = voix(phr, g); D, T = temps(sons); polices(dos); bande(sons, D, T, dos); monter(c, dos, D, T)
    if not os.environ.get("APERCU"):
        d, rate = controler(dos / "video.mp4"); print(("À REVOIR : " + ", ".join(rate)) if rate else "BON", f"({d:.1f} s)"); sys.exit(3 if rate else 0)
