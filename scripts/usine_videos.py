"""Usine à vidéos de MAKCISS TV : de vraies vidéos verticales, avec une voix qui parle.

  1. Le journal du marché, chaque jour (français et espagnol) : achats publics réels, taux de change réels, source affichée.
  2. Une publicité par produit réellement en vente (ses photos, son prix). Produit retiré ou prix changé : la vidéo est refaite ou supprimée.
  3. Nos publicités : de vrais écrans de l'application (tv/ecrans).

Voix : Kokoro-82M (libre, licence Apache 2.0), calculée ici : ni abonnement ni clé. La mention « voix créée par IA » est écrite à la fin.
Le son est aussi donné à part (.m4a) pour que MAKCISS TV le joue sur iPhone.
"""
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from anglais import EN, contenance, dire  # noqa: E402
from commun import lire, maintenant  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "tv" / "ia"
ECRANS = RACINE / "tv" / "ecrans"
INDEX = RACINE / "data" / "videos-ia.json"
FICHES = json.loads((RACINE / "scripts" / "fiches_lr.json").read_text(encoding="utf-8"))   # catalogue LR 2026, par numéro de produit
SITE = "https://makcisscapital.com"
MOTEUR = "https://makcisscapital-site.makancissoko999.workers.dev"
SB = "https://enwpmycfpbuavyvihiov.supabase.co"
POLICE = Path(__file__).resolve().parent / "polices" / "atkinson-hyperlegible-latin-700-normal.ttf"
LOGO = RACINE / "assets" / "icone-512.png"
VOIX_DIR = Path(os.environ.get("VOIX_DIR", "/tmp/voix"))
L, H, FPS = 1080, 1920, 30
MAX_PAR_PASSAGE = 60
# Décision du fondateur (30/12) : publier jusqu'à la limite des réseaux, avec des vidéos professionnelles. Au plus 60 vidéos de produits par jour (vingt produits, trois langues) :
# d'abord les produits nouveaux ou au prix changé, puis les anciennes vidéos simples, remplacées peu à peu par le modèle professionnel (décision du 29/12). Le journal sort une fois par semaine, le lundi.
PRODUITS_PAR_JOUR, JOUR_DU_JOURNAL = 60, 0
MODELE = 12                                                                   # 12 : le modèle professionnel, scripts/video_pro/produits. Les vidéos d'un ancien numéro sont refaites, quelques-unes par jour
DUREE_PASSAGE = 70 * 60                                                     # on s'arrête avant la limite de GitHub : ce qui est monté est toujours enregistré
# Qualité : une photo n'est jamais agrandie plus de 1,4 fois, et une photo trop petite n'est pas filmée
PHOTO_MINI, AGRANDIR_MAX = 500, 1.4
TROP_PETITES = set()
# Vidéos à refaire une fois : celles montées avant cette date (UTC) s'en vont. Émirats : le drapeau était caché par le nom du pays
A_REFAIRE = {"6d62c836-5374-44b1-bc8b-065962c5d88d": "2026-12-27T15:00"}
QUALITE = ["-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
# Images en PNG et couleurs écrites clairement : le blanc reste blanc sur tous les écrans
COULEURS = "scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p"
# Musique libre, usage commercial permis avec le nom de l'auteur : la même que sur le profil MAKCISS CAPITAL
MUSIQUE = Path(os.environ.get("MUSIQUE", "/tmp/musique.mp3"))
SONS = SB + "/storage/v1/object/public/sons/59969a14-e3f8-4923-b8ca-ea8e789196b3/"
LIBRES = "https://incompetech.com/music/royalty-free/mp3-royaltyfree/"
# Musiques libres, utilisables en publicité si l'artiste est cité (toujours écrit à la fin de la vidéo) : (titre, adresse, licence, ambiance)
MUSIQUES = [
    ("Chee Zee Jungle", SONS + "biblio-chee-zee-jungle.mp3", "CC BY 3.0", "vive"),
    ("Carefree", LIBRES + "Carefree.mp3", "CC BY 4.0", "vive"),
    ("Life of Riley", LIBRES + "Life%20of%20Riley.mp3", "CC BY 4.0", "vive"),
    ("Funkorama", LIBRES + "Funkorama.mp3", "CC BY 4.0", "vive"),
    ("Bossa Antigua", LIBRES + "Bossa%20Antigua.mp3", "CC BY 4.0", "douce"),
    ("Wallpaper", LIBRES + "Wallpaper.mp3", "CC BY 4.0", "douce"),
]
PISTES = []                                                                  # celles vraiment téléchargées : (fichier, crédit, ambiance)
CREDIT = "Chee Zee Jungle, Kevin MacLeod, incompetech.com (CC BY 3.0)"
NUIT, OR = (14, 22, 56), (245, 183, 0)
LANGUES = ("fr", "es", "en")                                                # décision du fondateur (27/12) : trois langues partout
VOIX = {"fr": ("ff_siwis", "fr-fr", 1.0), "es": ("ef_dora", "es", 1.0), "en": ("af_heart", "en-us", 1.0)}
VOIX_PUB = {"fr": ("ff_siwis", "fr-fr", 1.06), "es": ("em_alex", "es", 1.04), "en": ("af_heart", "en-us", 1.04)}
MOTS = {"fr": {"fin": "Rendez-vous sur makciss capital point com.", "pub": "Pour commander, allez sur makciss capital point com. L'adresse est sur notre profil.", "pub_aff": "Le lien est en description, chez notre partenaire. Ceci est une publicité.", "pub_site": "Rendez-vous sur makciss capital point com. Ceci est une publicité.", "ia": "Voix créée par IA", "ill": "Image d’illustration", "source": "Source : "},
        "es": {"fin": "Te esperamos en makciss capital punto com.", "pub": "Para pedirlo, entra en makciss capital punto com. Tienes la dirección en nuestro perfil.", "pub_aff": "El enlace está en la descripción, en nuestro socio. Esto es publicidad.", "pub_site": "Te esperamos en makciss capital punto com. Esto es publicidad.", "ia": "Voz creada con IA", "ill": "Imagen ilustrativa", "source": "Fuente: "},
        "en": {"fin": "See you on makciss capital dot com.", "pub": "To order, go to makciss capital dot com. The address is on our profile.", "pub_aff": "The link is in the description, at our partner. This is an ad.", "pub_site": "See you on makciss capital dot com. This is an ad.", "ia": "AI-generated voice", "ill": "Illustration", "source": "Source: "}}


def cle_publique():
    """La clé publique de la base est déjà dans le site (assets/config.js)."""
    for f in (RACINE / "assets").glob("config*.js"):
        m = re.search(r"sb_publishable_[A-Za-z0-9_\-]+", f.read_text(encoding="utf-8"))
        if m:
            return m.group(0)
    return ""


def police(taille):
    return ImageFont.truetype(str(POLICE), taille)


def lisible(texte):
    """Vrai si la police sait écrire toutes les lettres : sinon elles sortiraient en carrés (grec, cyrillique)."""
    f = police(40)
    vide = bytes(f.getmask("\uffff"))
    return all(c.isspace() or bytes(f.getmask(c)) != vide for c in texte)


def couper(texte, f, largeur):
    # Les deux-points, le « ? » et le « € » restent collés au mot d'avant : jamais seuls en début de ligne
    mots, lignes, ligne = [m for m in re.sub(r"(\d) (G[oB]|ml|g)\b", "\\1\u00a0\\2", re.sub(r"\s+([:;?!€%])", "\u00a0\\1", texte)).split(" ") if m], [], ""
    for m in mots:
        essai = (ligne + " " + m).strip()
        if f.getlength(essai) <= largeur or not ligne:
            ligne = essai
        else:
            lignes.append(ligne)
            ligne = m
    if ligne:
        lignes.append(ligne)
    return lignes


def couvrir(img, w, h):
    img = img.convert("RGB")
    r = max(w / img.width, h / img.height)
    img = img.resize((max(w, round(img.width * r)), max(h, round(img.height * r))), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def degrade(w, h, debut, alpha_max=235):
    """Voile sombre du bas pour que le texte se lise sur toutes les images."""
    voile = Image.new("L", (1, h), 0)
    for y in range(h):
        t = max(0.0, (y - debut) / max(1, h - debut))
        voile.putpixel((0, y), int(alpha_max * min(1.0, t * 1.4)))
    noir = Image.new("RGBA", (w, h), (12, 14, 40, 255))
    noir.putalpha(voile.resize((w, h)))
    return noir


def bandeau_marque(calque, droite=""):
    d = ImageDraw.Draw(calque)
    logo = Image.open(LOGO).convert("RGBA").resize((76, 76), Image.LANCZOS)
    d.rounded_rectangle((44, 64, 44 + 76 + 24 + int(police(38).getlength("MAKCISS TV")) + 34, 160), 30, fill=(12, 14, 40, 200))
    calque.alpha_composite(logo, (54, 74))
    d.text((150, 113), "MAKCISS TV", font=police(38), fill="white", anchor="lm")
    if droite:
        w = int(police(32).getlength(droite))
        d.rounded_rectangle((L - 44 - w - 48, 72, L - 44, 152), 30, fill=(12, 14, 40, 200))
        d.text((L - 68, 113), droite, font=police(32), fill="white", anchor="rm")


def fond_scene(image, genre):
    """Produit et écran : l'image entière, nette, sur un fond calme. Illustration : plein cadre."""
    if image is None:
        return Image.new("RGB", (L, H), NUIT)
    if genre == "plein":
        return couvrir(image, L, H)
    fond = ImageEnhance.Brightness(couvrir(image, L // 6, H // 6).filter(ImageFilter.GaussianBlur(14)).resize((L, H), Image.BICUBIC)).enhance(0.45) if genre == "photo" else Image.new("RGB", (L, H), NUIT)
    wmax, hmax = (960, 1040) if genre == "photo" else (600, 800)
    r = min(wmax / image.width, hmax / image.height)
    im = image.convert("RGB").resize((round(image.width * r), round(image.height * r)), Image.LANCZOS)
    masque = Image.new("L", im.size, 0)
    ImageDraw.Draw(masque).rounded_rectangle((0, 0, im.width - 1, im.height - 1), 44, fill=255)
    fond.paste(im, ((L - im.width) // 2, 230 + (hmax - im.height) // 2), masque)
    return fond


# MAKCISS TV, TikTok et Instagram écrivent sur le bas de la vidéo : nos textes s'arrêtent au-dessus
BAS_LIBRE = 525


def calque_scene(sc, numero, total, etiquette, langue):
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    c.alpha_composite(degrade(L, H, int(H * 0.55), 250))
    bandeau_marque(c, etiquette)
    d = ImageDraw.Draw(c)
    f = police(84)
    lignes = couper(sc["texte"], f, L - 140)
    while len(lignes) > 4 and f.size > 48:
        f = police(f.size - 6)
        lignes = couper(sc["texte"], f, L - 140)
    y = H - BAS_LIBRE - 150 - len(lignes) * (f.size + 14)
    if sc.get("sur"):
        d.text((70, y - 62), sc["sur"], font=police(42), fill=OR)
    for ligne in lignes:
        d.text((70, y), ligne, font=f, fill="white", stroke_width=2, stroke_fill=NUIT)
        y += f.size + 14
    for i in range(total):
        x = 70 + i * 46
        d.rounded_rectangle((x, H - BAS_LIBRE - 100, x + 34, H - BAS_LIBRE - 90), 5, fill="white" if i <= numero else (255, 255, 255, 90))
    bas = (MOTS[langue]["source"] + sc["source"]) if sc.get("source") else "makcisscapital.com"
    d.text((70, H - BAS_LIBRE - 50), couper(bas, police(36), L - 140)[0], font=police(36), fill=(225, 228, 245))
    if sc.get("genre") == "plein" and sc.get("image") is not None:
        d.text((L - 70, 200), MOTS[langue]["ill"], font=police(28), fill=(235, 238, 250), anchor="rm", stroke_width=2, stroke_fill=NUIT)
    return c


def image_fin(titre, appel, langue):
    fond = Image.new("RGBA", (L, H), NUIT + (255,))
    logo = Image.open(LOGO).convert("RGBA").resize((300, 300), Image.LANCZOS)
    fond.alpha_composite(logo, ((L - 300) // 2, 320))
    d = ImageDraw.Draw(fond)
    y = 740
    for ligne in equilibrer(titre, police(70), L - 160)[:3]:
        d.text((L // 2, y), ligne, font=police(70), fill="white", anchor="mm")
        y += 88
    d.rounded_rectangle((140, y + 50, L - 140, y + 180), 65, fill="white")
    d.text((L // 2, y + 115), appel, font=police(52), fill=NUIT, anchor="mm")
    d.text((L // 2, y + 270), "makcisscapital.com", font=police(52), fill="white", anchor="mm")
    d.text((L // 2, 1322), MOTS[langue]["ia"], font=police(30), fill=(170, 176, 210), anchor="mm")
    return fond.convert("RGB")


_moteur_voix = None


def parler(texte, voix):
    global _moteur_voix
    if _moteur_voix is None:
        from kokoro_onnx import Kokoro
        _moteur_voix = Kokoro(str(VOIX_DIR / "kokoro-v1.0.int8.onnx"), str(VOIX_DIR / "voices-v1.0.bin"))
    nom, lg, vitesse = voix
    son, hz = _moteur_voix.create(texte, voice=nom, speed=vitesse, lang=lg)
    return son, hz


def monter(s, video, audio, poster):
    langue, voix = s["langue"], (VOIX if s["type"] == "journal" else VOIX_PUB)[s["langue"]]
    tmp = Path(tempfile.mkdtemp())
    try:
        scenes = s["scenes"] + [{"dit": s.get("dit_fin", MOTS[langue]["fin"]), "fin": True}]
        sons, durees, hz = [], [], 24000
        for sc in scenes:
            son, hz = parler(sc["dit"], voix)
            n = int(np.ceil(max(len(son) / hz + 0.45, 2.2) * FPS))          # la scène dure exactement le temps de la phrase
            sons.append(np.concatenate([np.zeros(int(0.12 * hz)), son, np.zeros(n * hz // FPS)])[: n * hz // FPS])
            durees.append(n)
        sf.write(tmp / "voix.wav", np.concatenate(sons), hz)
        morceaux = []
        for i, (sc, n) in enumerate(zip(scenes, durees)):
            sortie = tmp / f"s{i}.mp4"
            if sc.get("fin"):
                fin = image_fin(s["titre"], s["appel"], langue)
                credit_musique(ImageDraw.Draw(fin))
                fin.save(tmp / "fin.png")
                filtre, entrees = f"[0:v]fps={FPS},fade=t=in:st=0:d=0.25,{COULEURS}[v]", ["-loop", "1", "-i", str(tmp / "fin.png")]
            else:
                fond_scene(sc.get("image"), sc.get("genre", "photo")).resize((L * 2, H * 2), Image.LANCZOS).save(tmp / f"f{i}.png", compress_level=1)
                calque_scene(sc, i, len(scenes) - 1, s["etiquette"], langue).save(tmp / f"c{i}.png")
                z = f"1+0.05*on/{n}" if i % 2 == 0 else f"1.05-0.05*on/{n}"
                filtre = (f"[0:v]zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={L}x{H}:fps={FPS}[z];[z][1:v]overlay=0:0:format=gbrp,fade=t=in:st=0:d=0.2,{COULEURS}[v]")
                entrees = ["-i", str(tmp / f"f{i}.png"), "-i", str(tmp / f"c{i}.png")]
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entrees, "-filter_complex", filtre, "-map", "[v]", "-frames:v", str(n), *QUALITE, str(sortie)], check=True, timeout=400)
            morceaux.append(f"file '{sortie}'")
        (tmp / "liste.txt").write_text("\n".join(morceaux))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp / "voix.wav"), "-af", "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=8:release=160,loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "44100", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(audio)], check=True, timeout=200)
        ajouter_musique(audio, durees, s["id"], tmp)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "liste.txt"), "-i", str(audio), "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", str(video)], check=True, timeout=200)
        sc = s["scenes"][0]
        fond = fond_scene(sc.get("image"), sc.get("genre", "photo")).convert("RGBA")
        fond.alpha_composite(calque_scene({**sc, "texte": s["titre"]}, 0, 1, s["etiquette"], langue))
        fond.convert("RGB").save(poster, "JPEG", quality=88)
        return round(sum(durees) / FPS, 1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ---------- Publicité d'un produit : photo pleine largeur, prix toujours visible, texte qui entre ----------
def mots_ecrits(img):
    """Combien de mots sont écrits sur la photo. Les photos du fournisseur portent souvent du texte anglais : on préfère les photos propres."""
    if not shutil.which("tesseract"):
        return 0
    d = Path(tempfile.mkdtemp())
    try:
        img.convert("L").resize((1400, round(1400 * img.height / img.width)), Image.LANCZOS).save(d / "p.png")
        t = subprocess.run(["tesseract", str(d / "p.png"), "-", "--psm", "11", "tsv"], capture_output=True, text=True, timeout=60).stdout
        n = 0
        for ligne in t.splitlines()[1:]:
            c = ligne.split("\t")
            if len(c) > 11 and float(c[10]) > 70 and re.fullmatch(r"[A-Za-zÀ-ÿ!.,:'’-]{3,}", c[11].strip()):
                n += 1
        return n
    except Exception:
        return 0
    finally:
        shutil.rmtree(d, ignore_errors=True)


def photos_propres(images):
    notes = [(mots_ecrits(i), k, i) for k, i in enumerate(images)]
    bonnes = [i for n, k, i in notes if n <= 2]
    return bonnes or [min(notes, key=lambda x: (x[0], x[1]))[2]]


# Règle du fondateur : la photo du marché, telle quelle. Entière, nette, sur fond blanc. Jamais floue, coupée ni teintée.
# Le bas bleu nuit porte le prix : MAKCISS TV, TikTok et Instagram écrivent leurs textes en dessous.
BAS_BLANC = 1200
BOITE_PRODUIT = (90, 440, 990, 1160)


def scene_produit(img, k=1):
    """La photo du produit posée sur le blanc, k fois plus grande que l'écran pour que le mouvement reste net."""
    img = img.convert("RGB")
    fond = Image.new("RGB", (L * k, H * k), "white")
    p = np.asarray(img).astype(np.int16)
    bord = np.concatenate([p[:3].reshape(-1, 3), p[-3:].reshape(-1, 3), p[:, :3].reshape(-1, 3), p[:, -3:].reshape(-1, 3)])
    blanc = (bord.min(axis=1) > 240).mean() > .9
    if blanc:                                                               # la marge blanche de la photo ne sert à rien : le produit prend sa place
        b = Image.fromarray(((255 - p.min(axis=2)) > 10).astype(np.uint8) * 255).getbbox()
        img = img.crop(b) if b else img
    x0, y0, x1, y1 = (v * k for v in BOITE_PRODUIT)
    e = min((x1 - x0) / img.width, (y1 - y0) / img.height, AGRANDIR_MAX * k)
    im = img.resize((max(1, round(img.width * e)), max(1, round(img.height * e))), Image.LANCZOS)
    x, y = (x0 + x1 - im.width) // 2, (y0 + y1 - im.height) // 2
    if blanc:
        fond.paste(im, (x, y))
    else:
        m = Image.new("L", im.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), 40 * k, fill=255)
        fond.paste(im, (x, y), m)
    return fond


ACCROCHES = [
    (r"esim|\bsim\b|\bgo\b|data|datos|internet|roaming|forfait|móvil|movil", {"fr": "Internet partout en voyage", "es": "Internet en tus viajes"}),
    (r"tente|tienda|tenda|terreno|terrain|camping|piquet", {"fr": "Une tente qui tient bien", "es": "Tu tienda, bien sujeta"}),
    (r"tournevis|outil|clou|pince|bricol|destorn|herramient|clavo|alicate|balai|jardin|jardín|escoba", {"fr": "Tout faire soi-même ?", "es": "¿Lo arreglas tú?"}),
    (r"range|étag|etag|boîte|boite|sac|bocal|organis|rack|estante|caja|almacen|bolsa|tarro|frutero|support", {"fr": "Plus de place chez vous", "es": "Más orden en casa"}),
    (r"découp|coupe|planche|poêle|cuisine|légume|cortar|cortador|tabla|sart|cocina|verdura|cuill", {"fr": "Cuisinez plus vite", "es": "Cocina más rápido"}),
]


# Une publicité parle du vrai produit : la première phrase dépend de son rayon. Jamais de promesse de santé.
SOIN = ({"fr": "Prenez soin de votre peau", "es": "Cuida tu piel"}, {"fr": "Soin cosmétique de la marque LR", "es": "Cosmética de la marca LR"})
RAYONS = {
    "Parfum": ({"fr": "Trouvez votre parfum", "es": "Encuentra tu perfume"}, {"fr": "Eau de parfum de la marque LR", "es": "Eau de parfum de la marca LR"}),
    "Maquillage": ({"fr": "Votre touche maquillage", "es": "Tu toque de maquillaje"}, {"fr": "Maquillage LR Zeitgard", "es": "Maquillaje LR Zeitgard"}),
    "Nutrition": ({"fr": "Découvrez la gamme LR Lifetakt", "es": "Descubre la gama LR Lifetakt"}, {"fr": "Produit de la marque LR. Suivez la notice", "es": "Producto de la marca LR. Sigue las instrucciones"}),
    "Appareils beauté": ({"fr": "Votre rituel beauté à la maison", "es": "Tu ritual de belleza en casa"}, {"fr": "Appareil de soin LR Zeitgard", "es": "Aparato de cuidado LR Zeitgard"}),
    "Cheveux": ({"fr": "Prenez soin de vos cheveux", "es": "Cuida tu cabello"}, {"fr": "Soin des cheveux de la marque LR", "es": "Cuidado del cabello de la marca LR"}),
    "Hygiène dentaire": ({"fr": "Votre sourire, chaque jour", "es": "Tu sonrisa, cada día"}, {"fr": "Soin dentaire de la marque LR", "es": "Cuidado dental de la marca LR"}),
    "Solaire": ({"fr": "Prêt pour le soleil ?", "es": "¿Listo para el sol?"}, {"fr": "Protection solaire de la marque LR", "es": "Protección solar de la marca LR"}),
    "Maison": ({"fr": "Une belle ambiance chez vous", "es": "Un ambiente bonito en casa"}, {"fr": "Pour la maison, de la marque LR", "es": "Para el hogar, de la marca LR"}),
    "Rasage": ({"fr": "Le moment du rasage", "es": "El momento del afeitado"}, SOIN[1]),
    "Mains": ({"fr": "Prenez soin de vos mains", "es": "Cuida tus manos"}, SOIN[1]),
    "Pieds": ({"fr": "Prenez soin de vos pieds", "es": "Cuida tus pies"}, SOIN[1]),
    "Lèvres": ({"fr": "Prenez soin de vos lèvres", "es": "Cuida tus labios"}, SOIN[1]),
    "Douche": ({"fr": "Le plaisir de la douche", "es": "El placer de la ducha"}, SOIN[1]),
    "Déodorant": ({"fr": "La fraîcheur au quotidien", "es": "Frescor cada día"}, SOIN[1]),
}


# ---------- Tâche 1 : comprendre le produit avant d'écrire quoi que ce soit ----------
# Ce que c'est, d'après son nom (premier motif trouvé). On dit ce qu'est le produit, jamais ce qu'il guérirait.
TYPES = [
    (r"discovery box", "Coffret découverte de parfums", "Caja de descubrimiento de perfumes"),
    (r"bougie|vela", "Bougie parfumée", "Vela perfumada"),
    (r"peeling tool", "Appareil d’exfoliation du visage", "Aparato de exfoliación facial"), (r"cleansing tool", "Appareil de nettoyage du visage", "Aparato de limpieza facial"),
    (r"smoothing tool", "Appareil de soin du visage", "Aparato de cuidado facial"), (r"body skin care tool", "Appareil de soin du corps", "Aparato de cuidado corporal"),
    (r"zeitgard pro set", "Coffret avec appareil de soin", "Set con aparato de cuidado"),
    (r"t[óo]nico y champ", "Coffret tonique et shampooing", "Set de tónico y champú"), (r"acondicionador", "Après-shampooing", "Acondicionador"), (r"cabello y cuerpo", "Shampooing et gel douche 2 en 1", "Champú y gel 2 en 1"), (r"champ[úu]", "Shampooing", "Champú"), (r"sin aclarado", "Soin des cheveux sans rinçage", "Tratamiento capilar sin aclarado"),
    (r"desodorante", "Déodorant à bille", "Desodorante roll-on"), (r"gel de ducha", "Gel douche", "Gel de ducha"), (r"gel dental", "Dentifrice en gel", "Gel dental"), (r"enjuague", "Bain de bouche", "Enjuague bucal"),
    (r"barra de labios", "Baume à lèvres", "Bálsamo labial"), (r"crema de manos", "Crème pour les mains", "Crema de manos"), (r"jab[óo]n.*recarga", "Savon pour les mains, recharge", "Jabón de manos, recarga"), (r"jab[óo]n", "Savon doux pour les mains", "Jabón suave de manos"),
    (r"para pies", "Crème pour les pieds", "Crema para los pies"), (r"gel de rasage", "Gel de rasage", "Gel de afeitar"), (r"espuma de afeitar", "Mousse à raser", "Espuma de afeitar"), (r"after shave", "Baume après-rasage", "Bálsamo para después del afeitado"),
    (r"concealer", "Correcteur de teint", "Corrector"), (r"foundation", "Fond de teint", "Base de maquillaje"), (r"lip gloss", "Brillant à lèvres", "Brillo de labios"), (r"lip liner", "Crayon à lèvres", "Perfilador de labios"), (r"lipstick", "Rouge à lèvres", "Barra de labios"),
    (r"blush", "Fard à joues", "Colorete"), (r"enlumineur|highlighter", "Enlumineur", "Iluminador"), (r"fixing powder", "Poudre de finition", "Polvos fijadores"), (r"mascara deep", "Mascara noir", "Máscara de pestañas negra"), (r"eyeshadow", "Palette de fards à paupières", "Paleta de sombras de ojos"),
    (r"eyebrow gel", "Gel pour les sourcils", "Gel para cejas"), (r"lash serum", "Sérum pour les cils", "Sérum para pestañas"), (r"finish duo", "Duo de maquillage", "Dúo de maquillaje"), (r"set completo lr signature", "Coffret de maquillage complet", "Set completo de maquillaje"),
    (r"after sun", "Gel-crème après-soleil", "Gel crema para después del sol"), (r"kids.*solar", "Spray solaire pour enfants", "Spray solar para niños"), (r"solar", "Lotion solaire", "Loción solar"),
    (r"toallitas", "Lingettes nettoyantes", "Toallitas limpiadoras"), (r"espuma limpiadora", "Mousse nettoyante douce", "Espuma limpiadora suave"), (r"exfoliante", "Exfoliant pour le visage", "Exfoliante facial"), (r"crema y mascarilla de ojos", "Crème et masque pour les yeux", "Crema y mascarilla de ojos"),
    (r"mascarilla nocturna", "Masque de nuit", "Mascarilla de noche"), (r"mascarilla facial", "Masque pour le visage", "Mascarilla facial"), (r"crema de ojos", "Crème pour le contour des yeux", "Crema para el contorno de ojos"), (r"crema de d[íi]a", "Crème de jour", "Crema de día"), (r"crema de noche|cr[èe]me de nuit", "Crème de nuit", "Crema de noche"),
    (r"crema facial|platinum crema", "Crème pour le visage", "Crema facial"), (r"crema corporal|baume corps", "Crème pour le corps", "Crema corporal"), (r"gel corporal", "Gel pour le corps", "Gel corporal"), (r"coffret 2 s[ée]rums", "Coffret de deux sérums", "Set de dos sérums"), (r"s[ée]rum", "Sérum pour la peau", "Sérum para la piel"), (r"aceite", "Huile pour la peau", "Aceite para la piel"),
    (r"special care|all-in-one", "Coffret de soins à l’aloe vera", "Set de cuidado con aloe vera"),
    (r"5 t[ée]s", "Coffret de cinq tisanes", "Set de cinco tés de hierbas"), (r"t[ée] de hierbas", "Tisane aux herbes", "Té de hierbas"), (r"batido", "Boisson en poudre à préparer", "Batido en polvo para preparar"), (r"sopa|soup", "Soupe à préparer", "Sopa para preparar"), (r"berry dream bowl", "Bol gourmand à préparer", "Bowl para preparar"),
    (r"(triple|pack de 3).*|gel set triple", "Lot de trois gels d’aloe vera à boire", "Pack de tres geles de aloe vera bebibles"), (r"gel bebible", "Gel d’aloe vera à boire", "Gel de aloe vera bebible"),
    (r"c[áa]psulas", "Gélules, à prendre selon la notice", "Cápsulas, según las instrucciones"), (r"pastillas", "Comprimés, à prendre selon la notice", "Pastillas, según las instrucciones"), (r"mind master.*(set|pack) de 5", "Lot de cinq boissons", "Pack de cinco bebidas"),
]
# Ce que l'étiquette ou le nom disent vraiment : saveur, public, indice
SAVEURS = [(r"melocot", "Goût pêche", "Sabor melocotón"), (r"a[çc]a[íi]", "Goût açaí", "Sabor açaí"), (r"\bmiel\b", "Au miel", "Con miel"), (r"strawberry", "Goût fraise", "Sabor fresa"), (r"coffee", "Goût café", "Sabor café"), (r"cocoa", "Goût cacao", "Sabor cacao"), (r"vanilla", "Goût vanille", "Sabor vainilla"),
           (r"caramel(?! kiss)", "Goût caramel", "Sabor caramelo"), (r"tomato", "À la tomate", "De tomate"), (r"spicy curry", "Au curry", "De curry"), (r"veggie", "Aux légumes", "De verduras"), (r"sweet potato", "À la patate douce", "De boniato"), (r"frutos rojos", "Aux fruits rouges", "De frutos rojos"), (r"lavanda", "Senteur lavande", "Aroma de lavanda")]


def lire_etiquette(img):
    """Lit l'étiquette deux fois, à deux tailles. On ne garde que ce qui est lu pareil : un chiffre mal lu ne passe jamais."""
    if not shutil.which("tesseract"):
        return {}
    d, lus = Path(tempfile.mkdtemp()), []
    try:
        g = np.asarray(img.convert("RGB"))
        b = Image.fromarray(((255 - g.min(axis=2)) > 10).astype(np.uint8) * 255).getbbox()
        p = (img.crop(b) if b else img).convert("L")
        for k in (3, 4):
            p.resize((p.width * k, p.height * k), Image.LANCZOS).save(d / "p.png")
            x = re.sub(r"\s+", " ", subprocess.run(["tesseract", str(d / "p.png"), "-", "--psm", "11"], capture_output=True, text=True, timeout=60, env={**os.environ, "OMP_THREAD_LIMIT": "1"}).stdout).upper()
            a, s = re.search(r"\b([1-9]\d) ?% ?ALOE VERA", x), re.search(r"\bSPF ?(15|20|30|50)\b", x)
            lus.append({"aloe": a and a.group(1), "spf": s and s.group(1), "allemagne": "MADE IN GERMANY" in x or None})
        return {k: v for k, v in lus[0].items() if v and v == lus[1][k]}
    except Exception as e:
        print("étiquette illisible :", repr(e))
        return {}
    finally:
        shutil.rmtree(d, ignore_errors=True)


def comprendre(p, img):
    """La fiche du produit : ce que c'est, pour qui, et les détails prouvés par son nom ou son étiquette."""
    titre, cat, lu = p.get("titre") or "", p.get("categorie") or "", lire_etiquette(img)
    quoi = next(({"fr": a, "es": b} for m, a, b in TYPES if re.search(m, titre, re.I)), None)
    qui = "her" if re.search(r"for her\b", titre, re.I) else "him" if re.search(r"for him\b", titre, re.I) else None
    if cat == "Parfum" and not re.search("discovery", titre, re.I):
        quoi = {None: {"fr": "Parfum de la marque LR", "es": "Perfume de la marca LR"}, "her": {"fr": "Parfum pour elle", "es": "Perfume para ella"}, "him": {"fr": "Parfum pour lui", "es": "Perfume para él"}}[qui]
    details = []
    fps = re.search(r"FPS ?(\d+)", titre)
    if fps:
        details.append({"fr": f"Indice de protection {fps[1]}", "es": f"Factor de protección {fps[1]}", "en": f"Sun protection factor {fps[1]}"})
    if lu.get("aloe") and cat != "Nutrition":
        details.append({"fr": f"{lu['aloe']} % de gel d’aloe vera", "es": f"{lu['aloe']} % de gel de aloe vera", "en": f"{lu['aloe']}% aloe vera gel"})
    details += [{"fr": a, "es": b} for m, a, b in SAVEURS if re.search(m, titre, re.I)][:1]
    if lu.get("allemagne"):
        details.append({"fr": "Fabriqué en Allemagne", "es": "Fabricado en Alemania"})
    # Le catalogue du fabricant : le numéro du produit est dans l'adresse de sa photo
    num = re.search(r"/product/[^/]+/(\d{5})-", p.get("image") or "")
    f = FICHES.get(num[1]) if num else None
    if f:
        if num[1] == "29032" and "concealer" in titre.lower():
            raise ValueError("le nom dit correcteur, le catalogue dit rouge à lèvres : nom à corriger avant de filmer")
        quoi, aloe = f.get("quoi") or quoi, f.get("aloe")
        if aloe and lu.get("aloe") and int(lu["aloe"]) != aloe:
            aloe = None   # l'étiquette et le catalogue ne disent pas pareil : on n'écrit aucun chiffre
        details = [d for d in details if "aloe" not in d["es"].lower()]
        if f.get("notes"):
            details.insert(0, {"fr": "Notes : " + f["notes"]["fr"], "es": "Notas: " + f["notes"]["es"], "en": "Notes: " + EN[f["notes"]["fr"]]})
        if aloe:
            details.insert(0, {"fr": f"{aloe} % d’aloe vera", "es": f"{aloe} % de aloe vera", "en": f"{aloe}% aloe vera"})
        if f.get("avec"):
            details.insert(1 if aloe else 0, {"fr": "Avec : " + f["avec"]["fr"], "es": "Con: " + f["avec"]["es"], "en": "With: " + EN[f["avec"]["fr"]]})
        if f.get("fait"):
            details.insert(0, f["fait"])
        details = details[:2]
        if f.get("contenance"):
            details.append({"fr": "Contenance : " + f["contenance"]["fr"], "es": "Contenido: " + f["contenance"]["es"], "en": "Contents: " + contenance(f["contenance"]["fr"])})
    return {"quoi": quoi, "details": details, "lu": lu}


# Mots courants qui trahissent une langue. Le nom du produit n'est pas regardé : les marques gardent leur nom anglais.
MOTS_LANGUE = {"fr": r"pour|avec|votre|vos|vous|sur|chez|et|les|des|du|une|achetez|goût|crème|selon", "es": r"para|con|tu|tus|y|el|los|las|del|una|cómpralo|sabor|crema|según", "en": r"the|with|your|for|and|of|buy|flavour|cream|this"}


def melange(s):
    """Les phrases écrites ou dites dans une autre langue que celle de la vidéo."""
    noms = {s["titre"], s["titre"] + "."}
    autres = re.compile(r"\b(" + "|".join(m for g, m in MOTS_LANGUE.items() if g != s["langue"]) + r")\b", re.I)
    return [x for sc in s["scenes"] for x in (sc["texte"], sc["dit"]) if x[:60] not in noms and x.rstrip(".")[:60] not in noms and autres.search(x)]


# ---------- Dernière tâche : contrôler son travail. Une vidéo qui rate un point n'est pas publiée. ----------
def controler(s, video, poster):
    i = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,duration:format=duration", "-of", "json", str(video)], capture_output=True, text=True, check=True, timeout=60).stdout)
    v, a = (next((x for x in i["streams"] if x["codec_type"] == k), {}) for k in ("video", "audio"))
    duree = float(i["format"]["duration"])
    son = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(video), "-vn", "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True, timeout=120).stderr
    volume = float((re.search(r"mean_volume: (-?[\d.]+)", son) or [0, "-99"])[1])
    if (v.get("width"), v.get("height")) != (L, H):
        raise ValueError("contrôle refusé : taille de l'image")
    nettete = lambda g: float(np.abs(4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:]).mean())
    zone = (slice(440, 1160), slice(90, 990))
    # Une publicité garde la même photo jusqu'à l'écran de fin : on la regarde trois fois. Les autres vidéos changent d'image : on compare la première.
    moments, notes = (1.2, duree * .35, duree * .6) if s["type"] == "affilie" else (1.2,), []
    for quand in moments:
        brut = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{quand:.2f}", "-i", str(video), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True, check=True, timeout=60).stdout
        notes.append(nettete(np.frombuffer(brut, np.uint8).reshape(H, L).astype(np.float32)[zone]))
    modele = np.asarray(Image.open(poster).convert("L")).astype(np.float32)[zone]
    points = {
        "Full HD vertical": (v.get("width"), v.get("height")) == (L, H),
        "durée correcte": 5 <= duree <= 75,
        "voix et musique présentes": a.get("codec_name") == "aac" and volume > -30,
        "son aussi long que l'image": abs(float(a.get("duration") or 0) - float(v.get("duration") or 0)) < 0.6,
        "image nette": (max if s["type"] in ("produit", "affilie") else min)(notes) > 0.45 * nettete(modele),
        "textes courts": all(len(x["texte"]) <= 95 for x in s["scenes"]),
    }
    if s["type"] in ("produit", "affilie"):
        points["prix affiché"] = bool(s.get("prix")) and s["prix"].split()[0] in s["legende"]
        points["publicité annoncée"] = s["etiquette"] in ("Publicité", "Publicidad", "Ad")
        points["WhatsApp jamais cité"] = not re.search(r"whatsapp|wa\.me", s["legende"] + s["lien"] + " ".join(x["texte"] + x["dit"] for x in s["scenes"]), re.I)
        points["une seule langue"] = not melange(s)
    points["musique et artiste cité"] = MUSIQUE.exists() and "Kevin MacLeod" in CREDIT
    rates = [k for k, ok in points.items() if not ok]
    if rates:
        raise ValueError("contrôle refusé : " + ", ".join(rates))
    return len(points)


def accroche(titre, langue):
    for motif, t in ACCROCHES:
        if re.search(motif, titre, re.I):
            return dire(t, langue)
    return dire({"fr": "Pour votre maison", "es": "Para tu casa"}, langue)


def cadre_pub(prix, etiquette):
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(c)
    d.rectangle((0, BAS_BLANC, L, H), fill=NUIT)
    c.alpha_composite(Image.open(LOGO).convert("RGBA").resize((60, 60), Image.LANCZOS), (50, 140))
    d.text((126, 170), "MAKCISS CAPITAL", font=police(34), fill=NUIT, anchor="lm")
    d.text((L - 50, 170), etiquette, font=police(30), fill=NUIT, anchor="rm")
    f = police(112)
    w = int(f.getlength(prix))
    d.rounded_rectangle((50, BAS_BLANC + 30, 50 + w + 90, BAS_BLANC + 184), 36, fill=OR)
    d.text((95, BAS_BLANC + 105), prix, font=f, fill=NUIT, anchor="lm")
    return c


def equilibrer(texte, f, largeur):
    """Même nombre de lignes, mais sans mot tout seul à la fin."""
    lignes = couper(texte, f, largeur)
    while len(lignes) > 1 and largeur > 300 and len(couper(texte, f, largeur - 20)) == len(lignes):
        largeur -= 20
    return couper(texte, f, largeur)


def texte_pub(texte, numero, total):
    """Le message, en grand, au-dessus de la photo."""
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    d, f = ImageDraw.Draw(c), police(80)
    while len(couper(texte, f, L - 100)) > 2 and f.size > 44:
        f = police(f.size - 4)
    lignes = equilibrer(texte, f, L - 100)[:3]
    y = 320 - (len(lignes) * (f.size + 10)) // 2
    for ligne in lignes:
        d.text((50, y), ligne, font=f, fill=NUIT)
        y += f.size + 10
    return c


def credit_musique(d):
    if MUSIQUE.exists():
        d.text((L // 2, 1368), CREDIT, font=police(26), fill=(205, 210, 235), anchor="mm")


def ajouter_musique(audio, durees, ident, tmp):
    """La musique est forte et baisse toute seule quand la voix parle."""
    if not MUSIQUE.exists():
        return
    long, depart = sum(durees) / FPS, (sum(map(ord, ident)) % 5) * 16
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(audio), "-ss", str(depart), "-stream_loop", "-1", "-i", str(MUSIQUE), "-filter_complex",
                    f"[0:a]asplit[v1][v2];[1:a]loudnorm=I=-15:TP=-2,afade=t=in:d=0.2,afade=t=out:st={long - 0.8:.2f}:d=0.8[m];[m][v1]sidechaincompress=threshold=0.04:ratio=5:attack=15:release=260[md];[v2][md]amix=inputs=2:normalize=0,alimiter=limit=0.9[o]",
                    "-map", "[o]", "-t", f"{long:.2f}", "-ar", "44100", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(tmp / "mix.m4a")], check=True, timeout=200)
    shutil.copy(tmp / "mix.m4a", audio)


def chercher_musique():
    for k, (titre, url, licence, ambiance) in enumerate(MUSIQUES):
        f = MUSIQUE.with_name(f"musique-{k}.mp3")
        try:
            f.write_bytes(lire(url, timeout=60))
            duree = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)], capture_output=True, text=True, check=True, timeout=60).stdout)
            if duree < 70:
                raise ValueError(f"trop courte : {duree} s")
            PISTES.append((f, f"{titre}, Kevin MacLeod, incompetech.com ({licence})", ambiance))
        except Exception as e:
            print("musique absente :", titre, repr(e))
    print("musiques prêtes :", ", ".join(c.split(",")[0] for _, c, _ in PISTES))


def choisir_musique(s):
    """Une musique par vidéo, toujours la même pour un produit : motivante, plus douce pour les parfums. Nos publicités gardent celle du fondateur."""
    global MUSIQUE, CREDIT
    if not PISTES:
        return
    if s["type"] == "maison":
        choix = PISTES[:1]
    else:
        choix = [p for p in PISTES if p[2] == s.get("ambiance", "vive")] or PISTES
    MUSIQUE, CREDIT, _ = choix[int(hashlib.md5(s["id"].rsplit("-", 1)[0].encode()).hexdigest(), 16) % len(choix)]


def fin_pub(langue, image, prix, partenaire="", affilie=False):
    """Dernière image : le produit, le prix, notre adresse et notre nom. Rien d'autre (décision du fondateur, 27/12 : ni WhatsApp, ni mode d'emploi).
    partenaire : la boutique d'un autre (eSIM), où l'on achète vraiment ; vide quand on achète chez nous."""
    c = Image.new("RGBA", (L, H), NUIT + (255,))
    d = ImageDraw.Draw(c)
    p = scene_produit(image).crop((90, 350, 990, 1250)).resize((420, 420), Image.LANCZOS)
    m = Image.new("L", p.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, 419, 419), 40, fill=255)
    c.paste(p, ((L - 420) // 2, 140), m)
    d.text((L // 2, 640), prix, font=police(100), fill=OR, anchor="mm")
    d.rounded_rectangle((60, 730, L - 60, 890), 40, fill="white")
    adresse = {"fr": "Lien en description", "es": "Enlace en la descripción", "en": "Link in description"}[langue] if partenaire else "makcisscapital.com"
    f = police(84)
    while f.getlength(adresse) > L - 200:
        f = police(f.size - 2)
    d.text((L // 2, 810), adresse, font=f, fill=NUIT, anchor="mm")
    c.alpha_composite(Image.open(LOGO).convert("RGBA").resize((150, 150), Image.LANCZOS), ((L - 150) // 2, 950))
    d.text((L // 2, 1170), "MAKCISS CAPITAL", font=police(84), fill="white", anchor="mm")
    if partenaire:
        d.text((L // 2, 1250), {"fr": "avec ", "es": "con ", "en": "with "}[langue] + partenaire, font=police(44), fill="white", anchor="mm")
    bas = {"fr": "Publicité · lien partenaire · ", "es": "Publicidad · enlace de socio · ", "en": "Ad · affiliate link · "}[langue] if affilie else ""
    d.text((L // 2, 1322), bas + MOTS[langue]["ia"], font=police(26), fill=(205, 210, 235), anchor="mm")
    credit_musique(d)
    return c.convert("RGB")


def monter_pub(s, video, audio, poster):
    langue, voix = s["langue"], VOIX_PUB[s["langue"]]
    tmp = Path(tempfile.mkdtemp())
    try:
        ailleurs = s.get("partenaire", "") if s.get("affilie") and not s["lien"].startswith(SITE) else ""
        scenes = s["scenes"] + [{"dit": MOTS[langue]["pub_aff" if ailleurs else "pub_site" if s.get("affilie") else "pub"], "fin": True}]
        photos, vues, sons, durees, hz = photos_propres(s["images"]), [], [], [], 24000
        # Chaque scène montre une autre photo, toujours entière
        for i in range(len(s["scenes"])):
            j = i % len(photos)
            vues.append(tmp / f"f{j}.png")
            if i == j:
                scene_produit(photos[j], 2).save(vues[i], compress_level=1)
        for sc in scenes:
            son, hz = parler(sc["dit"], voix)
            n = int(np.ceil(max(len(son) / hz + 0.3, 1.9) * FPS))
            sons.append(np.concatenate([np.zeros(int(0.08 * hz)), son, np.zeros(n * hz // FPS)])[: n * hz // FPS])
            durees.append(n)
        sf.write(tmp / "voix.wav", np.concatenate(sons), hz)
        cadre_pub(s["prix"], s["etiquette"]).save(tmp / "cadre.png")
        morceaux = []
        for i, (sc, n) in enumerate(zip(scenes, durees)):
            sortie = tmp / f"s{i}.mp4"
            if sc.get("fin"):
                fin_pub(langue, photos[0], s["prix"], ailleurs, bool(s.get("affilie"))).save(tmp / "fin.png")
                entrees, filtre = ["-loop", "1", "-i", str(tmp / "fin.png")], f"[0:v]fps={FPS},fade=t=in:st=0:d=0.25,{COULEURS}[v]"
            else:
                texte_pub(sc["texte"], i, len(scenes) - 1).save(tmp / f"t{i}.png")
                # Un petit élan au début, puis un mouvement lent
                z = f"1.05-0.05*min(1,on/9)+0.04*on/{n}" if i % 2 == 0 else f"1.0+0.05*min(1,on/9)-0.04*on/{n}"
                entrees = ["-i", str(vues[i]), "-i", str(tmp / "cadre.png"), "-loop", "1", "-framerate", str(FPS), "-i", str(tmp / f"t{i}.png")]
                filtre = (f"[0:v]zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={L}x{H}:fps={FPS}[p];[p][1:v]overlay=0:0:format=gbrp[a];"
                          f"[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[t];[a][t]overlay=0:'if(lt(t,0.3),46*(1-t/0.3),0)':shortest=0:format=gbrp,{COULEURS}[v]")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entrees, "-filter_complex", filtre, "-map", "[v]", "-frames:v", str(n), *QUALITE, str(sortie)], check=True, timeout=400)
            morceaux.append(f"file '{sortie}'")
        (tmp / "liste.txt").write_text("\n".join(morceaux))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp / "voix.wav"), "-af", "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=8:release=160,loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "44100", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(audio)], check=True, timeout=200)
        ajouter_musique(audio, durees, s["id"], tmp)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "liste.txt"), "-i", str(audio), "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", str(video)], check=True, timeout=200)
        une = scene_produit(photos[0]).convert("RGBA")
        une.alpha_composite(cadre_pub(s["prix"], s["etiquette"]))
        une.alpha_composite(texte_pub(s["titre"], 0, 1))
        une.convert("RGB").save(poster, "JPEG", quality=88)
        return round(sum(durees) / FPS, 1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def monter_produit(s, video, audio, poster):
    sys.path.insert(0, str(RACINE / "scripts" / "video_pro" / "produits"))
    import pub_produit
    return pub_produit.monter(s, video, audio, poster, MUSIQUE, CREDIT)


def telecharger_image(url):
    return Image.open(io.BytesIO(lire(url, timeout=60))).convert("RGB")


def lire_sb(chemin):
    cle = cle_publique()
    req = urllib.request.Request(SB + "/rest/v1/" + chemin, headers={"apikey": cle, "Authorization": "Bearer " + cle, "Accept": "application/json", "User-Agent": "MAKCISS-usine"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


# ---------- 1. Le journal du marché ----------
JOURS = {"fr": ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"], "es": ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"], "en": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]}
MOIS = {"fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(), "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(), "en": "January February March April May June July August September October November December".split()}
SECTEUR_ES = {"machines et équipements": "maquinaria y equipos", "agriculture et matières premières": "agricultura y materias primas", "maison et mobilier": "hogar y mobiliario", "agroalimentaire": "alimentación", "textile et mode": "textil y moda",
              "cosmétiques et beauté": "cosmética y belleza", "électronique": "electrónica", "automobile et pièces": "automóvil y recambios", "matériaux de construction": "materiales de construcción"}
SECTEUR_EN = {"machines et équipements": "machinery and equipment", "agriculture et matières premières": "farming and raw materials", "maison et mobilier": "home and furniture", "agroalimentaire": "food", "textile et mode": "textiles and fashion",
              "cosmétiques et beauté": "cosmetics and beauty", "électronique": "electronics", "automobile et pièces": "cars and parts", "matériaux de construction": "building materials"}
ILL = {"une": 17, "achats": 21, "avis": 20, "change": 27, "omc": 16}
INTERDIT = re.compile(r"arme|munition|militaire|blind|missile|explosi|défense|police", re.I)


def ill(n):
    try:
        return telecharger_image(MOTEUR + "/img/ex/ex-%04d.jpg" % ILL[n])
    except Exception:
        return None


def nombre(x, langue, d=2):
    t = f"{x:,.{d}f}".replace(",", " ")
    return t.replace(".", ",")


def journaux(deja):
    auj = datetime.now(ZoneInfo("Europe/Madrid"))
    if auj.hour < 5 or auj.weekday() != JOUR_DU_JOURNAL:
        return []
    a_faire = [g for g in LANGUES if f"journal-{auj:%Y-%m-%d}-{g}" not in deja]
    if not a_faire:
        return []
    actus = lire_sb("tv_actus?select=type,titre,texte,source,cree_le&type=eq.achat&order=cree_le.desc&limit=120")
    # Le résumé par secteur sort une fois par semaine : lu à part, sinon les achats du jour le cachent et il n'y a plus de journal espagnol ni anglais
    actus += lire_sb(f"tv_actus?select=type,titre,texte,source,cree_le&type=eq.opportunites&cree_le=gte.{datetime.now(ZoneInfo('UTC')) - timedelta(days=7):%Y-%m-%dT%H:%M:%SZ}&order=cree_le.desc&limit=40")
    taux = json.loads((RACINE / "data" / "devises.json").read_text(encoding="utf-8"))
    opps = []
    for a in actus:
        m = re.match(r"(\d+) achats publics en (.+) cette semaine", a["titre"]) if a["type"] == "opportunites" else None
        p = re.search(r"dans (\d+) pays", a["texte"] or "")
        if m and p and not any(o[1] == m.group(2) for o in opps):
            opps.append((int(m.group(1)), m.group(2), int(p.group(1))))
    opps.sort(reverse=True)
    k = auj.timetuple().tm_yday
    opps = opps[k % max(1, len(opps)):] + opps[: k % max(1, len(opps))]
    avis = []
    for a in actus:
        m = re.match(r"(.+?) : (.+?) achète — (.+)", a["titre"]) if a["type"] == "achat" else None
        if m and not INTERDIT.search(a["titre"]) and len(m.group(3)) < 70 and len(m.group(2)) < 48 and not any(v[0] == m.group(1) for v in avis):
            q = re.search(r"avant le (\d\d)/(\d\d)/(\d{4})", a["texte"] or "")
            if q and datetime(int(q[3]), int(q[2]), int(q[1])) < datetime.now() + timedelta(days=5):
                continue
            qui = re.sub(r"\b(De|Du|Des|La|Le|Les|Et|D|L)\b", lambda x: x.group(0).lower(), m.group(2).title()) if m.group(2).isupper() else m.group(2)
            qui = qui[0].upper() + qui[1:]
            avis.append((m.group(1), qui, m.group(3), f"{int(q[1])} {MOIS['fr'][int(q[2]) - 1]}" if q else ""))
    t, out = taux["taux"], []
    if "en" in a_faire:
        a_faire.remove("en")
        d, usd, xof = f"{JOURS['en'][auj.weekday()]}, {MOIS['en'][auj.month - 1]} {auj.day}", t["USD"], t["XOF"]
        sc = [{"texte": "The market news", "sur": d, "genre": "plein", "image": ill("une"), "dit": f"Welcome to Maxis TV. Here is the market news for {d}."}]
        for nb, sect, pays in opps[:3]:
            s2 = SECTEUR_EN.get(sect.lower())
            if s2:
                sc.append({"texte": f"{nb} public tenders: {s2}", "sur": f"{pays} countries", "genre": "plein", "image": ill("achats"), "source": "Official journals, 7 days", "dit": f"This week, our radars found {nb} public tenders for {s2}, in {pays} countries."})
        sc.append({"texte": f"€1 = ${usd:.3f}  ·  {xof:.0f} CFA francs", "sur": "Today's exchange rates", "genre": "plein", "image": ill("change"), "source": "European Central Bank, " + taux.get("date_bce", ""),
                   "dit": f"Exchange rates: one euro is worth {int(usd)} dollar {round(usd % 1 * 100):02d}, and {int(round(xof))} CFA francs."})
        if len(sc) >= 4:
            titre = f"The market news, {d}"
            out.append({"id": f"journal-{auj:%Y-%m-%d}-en", "type": "journal", "langue": "en", "titre": titre, "etiquette": "News", "appel": "Sell to these buyers", "lien": "radar-vip.html", "legende": titre + ". Public tenders and exchange rates, official sources.", "hashtags": "#MAKCISSTV #MAKCISS", "scenes": sc, "dit_fin": "Do you sell these products? " + MOTS["en"]["fin"]})
    for g in a_faire:
        d = f"{JOURS[g][auj.weekday()]} {auj.day} {'de ' if g == 'es' else ''}{MOIS[g][auj.month - 1]}"
        fr, sc = g == "fr", []
        sc.append({"texte": "Le journal du marché" if fr else "Las noticias del mercado", "sur": d.capitalize(), "genre": "plein", "image": ill("une"),
                   "dit": f"Bienvenue sur Maxis TV. Voici le journal du marché du {d}." if fr else f"Bienvenido a Maxis TV. Estas son las noticias del mercado del {d}."})
        for nb, sect, pays in opps[: 2 if fr else 3]:
            s2 = sect if fr else SECTEUR_ES.get(sect.lower())
            if s2:
                sc.append({"texte": f"{nb} achats publics : {s2}" if fr else f"{nb} compras públicas: {s2}", "sur": f"{pays} pays" if fr else f"{pays} países", "genre": "plein", "image": ill("achats"), "source": "Journaux officiels, 7 jours" if fr else "Boletines oficiales, 7 días",
                           "dit": f"Cette semaine, nos radars ont relevé {nb} achats publics en {s2}, dans {pays} pays." if fr else f"Esta semana, nuestros radares han encontrado {nb} compras públicas de {s2}, en {pays} países."})
        if fr:
            for pays, qui, quoi, fin in avis[:2]:
                sc.append({"texte": quoi[0].upper() + quoi[1:], "sur": (re.sub(r"( \S{1,3})+$", "", couper(f"{pays} · {qui}", police(42), L - 140)[0]).rstrip(" ,-·") if qui and lisible(qui) else pays), "genre": "plein", "image": ill("avis"), "source": "Avis officiel d’achat public",
                           "dit": f"{pays}. {qui} veut acheter : {quoi}." + (f" Réponse avant le {fin}." if fin else "")})
        usd, xof = t["USD"], t["XOF"]
        sc.append({"texte": f"1 € = {nombre(usd, g, 3)} $  ·  {nombre(xof, g, 0)} F CFA", "sur": "Les devises du jour" if fr else "Las divisas del día", "genre": "plein", "image": ill("change"), "source": ("Banque centrale européenne, " if fr else "Banco Central Europeo, ") + taux.get("date_bce", ""),
                   "dit": (f"Côté change : un euro vaut {int(usd)} dollar {round(usd % 1 * 100):02d}, et {int(round(xof))} francs CFA." if fr else f"En divisas: un euro vale {int(usd)} dólar con {round(usd % 1 * 100):02d}, y {int(round(xof))} francos CFA.")})
        if len(sc) < 4:
            continue
        titre = f"Le journal du marché, {d}" if fr else f"Las noticias del mercado, {d}"
        out.append({"id": f"journal-{auj:%Y-%m-%d}-{g}", "type": "journal", "langue": g, "titre": titre, "etiquette": "Actualités" if fr else "Noticias", "appel": "Vendre à ces acheteurs" if fr else "Vender a estos compradores", "lien": "radar-vip.html",
                    "legende": titre + ". " + ("Achats publics et devises, sources officielles." if fr else "Compras públicas y divisas, fuentes oficiales."), "hashtags": "#MAKCISSTV #MAKCISS", "scenes": sc,
                    "dit_fin": "Vous vendez ces produits ? " + MOTS[g]["fin"] if fr else "¿Vendes estos productos? " + MOTS[g]["fin"]})
    return out


# ---------- 2. Les produits réellement en vente ----------
PAYS_ES = {"France": "Francia", "Espagne": "España", "Belgique": "Bélgica", "Allemagne": "Alemania", "Italie": "Italia", "Portugal": "Portugal"}
SAUTER = re.compile(r"^(modèle|livraison|contenu|attention|mat|taille|delivery|material|atenci|longitud|ancho|largeur|longueur)", re.I)


def phrases(desc):
    out = []
    for x in re.split(r"\n+", desc or ""):
        x = re.sub(r"\s*:.*$", "", x).strip().rstrip(".") if len(x) > 80 and ":" in x else x.strip().rstrip(".")
        if x and not SAUTER.match(x) and 12 < len(x) < 110:
            out.append(x)
    return out[:2]


def cle_produit(p):
    return f"{p['id']}-{round(float(p['prix']) * 100)}-v2"


def produits(deja, en_vente):
    out = []
    for p in en_vente:
        photos, pays = p.get("photos") or [], (p.get("pays_livraison") or [""])[0]
        if not photos or p["devise"] != "EUR":
            continue
        for g in ("fr", "es"):
            ident = f"produit-{cle_produit(p)}-{g}"
            if ident in deja:
                continue
            titre, desc = p["titre"], p["description"]
            if g == "es":
                req = urllib.request.Request(SB + "/rest/v1/rpc/produit_traduit", data=json.dumps({"p_id": p["id"], "p_langue": "es"}).encode(), headers={"apikey": cle_publique(), "Content-Type": "application/json", "User-Agent": "MAKCISS-usine"})
                tr = json.loads(urllib.request.urlopen(req, timeout=60).read())
                if not tr:
                    continue
                titre, desc = tr["titre"], tr["description"]
            fr, prix = g == "fr", float(p["prix"])
            e, c = int(prix), round(prix % 1 * 100)
            dit = (f"{e} euros" + (f" {c:02d}" if c else "")) if fr else (f"{e} euros" + (f" con {c:02d}" if c else ""))
            pp = pays if fr else PAYS_ES.get(pays, pays)
            compris = p.get("vendeur_type") == "proprietaire"
            im = [telecharger_image(SB + "/storage/v1/object/public/produits/" + urllib.parse.quote(x)) for x in photos[:5]]
            im = [i for i in im if max(i.size) >= PHOTO_MINI]
            if not im:
                print("photos trop petites :", p["id"]); TROP_PETITES.add(p["id"])
                break
            prix_ecrit = f"{e},{c:02d} €" if c else f"{e} €"
            acc = accroche(titre + " " + p["titre"], g)
            sc = [{"texte": acc, "dit": acc + "."}, {"texte": titre, "dit": f"{titre}. {dit}."}]
            for x in phrases(desc):
                sc.append({"texte": x, "dit": x + "."})
            if pp:
                sc.append({"texte": (f"Livraison comprise en {pp}" if fr else f"Envío incluido a {pp}") if compris else (f"Livraison : {pp}" if fr else f"Envío: {pp}"), "dit": (f"Livraison comprise en {pp}." if fr else f"Envío incluido a {pp}.") if compris else (f"Livré en {pp}." if fr else f"Se entrega en {pp}.")})
            if compris:
                sc.append({"texte": "Disponible sur notre site" if fr else "Disponible en nuestra web", "dit": "Découvrez-le sur notre site." if fr else "Descúbrelo en nuestra web."})
            out.append({"id": ident, "type": "produit", "langue": g, "produit_id": p["id"], "titre": titre[:60], "etiquette": "Publicité" if fr else "Publicidad", "appel": "Voir le produit" if fr else "Ver el producto", "lien": "produit.html?id=" + p["id"],
                        "legende": f"{titre} — {e},{c:02d} €. makcisscapital.com", "hashtags": "#MAKCISSTV #MAKCISS", "scenes": sc[:6], "images": im, "prix": prix_ecrit})
    return out


# ---------- 2 bis. Les produits affiliés (lien à commission) : même pub, mais la fin envoie chez le partenaire ----------
def cle_affilie(p):
    return f"{p['id']}-{round(float(p['prix']) * 100)}"


def carte_esim(im, titre, langue):
    """L'image du vendeur est écrite en anglais (« 5GB, 30 days ») : on dessine la même carte dans la langue de la vidéo, avec son drapeau."""
    pays, go, jours = re.match(r"eSIM (.+?) ?: (\d+ G[oB]), (\d+ \S+)$", titre).groups()
    c = 1200
    y, x = np.mgrid[0:c, 0:c] / c
    t = ((x + y) / 2)[..., None]
    carte = Image.fromarray(((1 - t) * np.array([30, 52, 140]) + t * np.array(NUIT)).astype("uint8"))
    d = ImageDraw.Draw(carte)
    place = 1060
    if im.width == im.height:   # le drapeau rond, en haut à droite de l'image du vendeur
        e = im.width / 600
        rond = im.crop([round(v * e) for v in (499, 30, 566, 97)]).resize((190, 190), Image.LANCZOS)
        if "mirat" in pays:   # sur l'image du vendeur, le nom du pays recouvre ce drapeau : on le dessine
            f = ImageDraw.Draw(rond)
            for h, couleur in ((0, (0, 132, 61)), (63, (255, 255, 255)), (127, (0, 0, 0))):
                f.rectangle((0, h, 190, 190), fill=couleur)
            f.rectangle((0, 0, 52, 190), fill=(200, 16, 46))
        masque = Image.new("L", (760, 760), 0)
        ImageDraw.Draw(masque).ellipse((12, 12, 747, 747), fill=255)
        carte.paste(rond, (940, 70), masque.resize((190, 190), Image.LANCZOS))
        place = 830
    n = 130
    while police(n).getlength(pays) > place and n > 60:
        n -= 4
    d.text((70, 165), pays, font=police(n), fill="white", anchor="lm")
    d.text((70, 290), "eSIM", font=police(72), fill=OR, anchor="lm")
    d.text((c // 2, 660), go, font=police(330), fill="white", anchor="mm")
    d.text((c // 2, 960), jours, font=police(130), fill="white", anchor="mm")
    return carte


def affilies(deja, src):
    out = []
    for p in src:
        if len(out) >= PRODUITS_PAR_JOUR:   # assez pour ce passage : inutile de télécharger les autres photos
            break
        img_url, lien = (p.get("image") or "").strip(), (p.get("lien") or "").strip()
        if not img_url or not lien or p.get("devise") != "EUR":
            continue
        try:
            prix = float(p["prix"])
        except Exception:
            continue
        titre = (p.get("titre") or "").strip()
        eur, cent = int(prix), round(prix % 1 * 100)
        prix_ecrit = f"{eur},{cent:02d} €" if cent else f"{eur} €"
        part = (p.get("partenaire_nom") or "").strip()
        cat = (p.get("categorie") or "").strip()
        # LR et les eSIM : français, espagnol et anglais, avec le nom du produit dans chaque langue. Les autres : français.
        esim = titre.startswith("eSIM ")
        langues = LANGUES if part == "LR Health & Beauty" or (esim and p.get("titre_en")) else ("fr",)
        origine = titre
        im = fiche = None
        for g in langues:
            ident = f"affilie-{cle_affilie(p)}-{g}"
            if ident in deja:
                continue
            try:
                if im is None:
                    im = telecharger_image(img_url)
                if max(im.size) < PHOTO_MINI:
                    print("photo trop petite :", p["id"], im.size); TROP_PETITES.add(p["id"])
                    break
                titre = (p.get("titre_" + g) or origine).strip()
                prix_ecrit = (f"€{eur}.{cent:02d}" if cent else f"€{eur}") if g == "en" else f"{eur},{cent:02d} €" if cent else f"{eur} €"
                dit_prix = f"{eur} euros" + ({"fr": f" {cent:02d}", "es": f" con {cent:02d}", "en": f" {cent:02d}"}[g] if cent else "")
                # Quatre temps : l'envie, le nom du produit, ce que c'est, le prix et où commander
                fiche = fiche or comprendre(p, im)
                acc, cest = (dire(x, g) for x in RAYONS.get(cat, SOIN)) if part == "LR Health & Beauty" else (accroche(titre, g), {"fr": "Carte eSIM de voyage, reçue par email", "es": "eSIM de viaje, llega por email", "en": "Travel eSIM, sent by email"}[g] if esim else None)
                if cest and fiche["quoi"]:
                    cest = dire(fiche["quoi"], g)
                sc = [{"texte": acc, "dit": acc + ("" if acc.endswith("?") else ".")}, {"texte": titre, "dit": f"{titre}."}]
                sc += [{"texte": x, "dit": x + "."} for x in ([cest] if cest else phrases(p.get("description"))) + [dire(d, g) for d in fiche["details"]]]
                # Commande chez nous : la publicité dit notre nom et mène à la page du produit. WhatsApp n'apparaît qu'au moment d'acheter, sur le site.
                chez_nous = "//wa.me/" in lien or lien.startswith(SITE)
                if chez_nous:
                    lien = f"{SITE}/pa/{p['id']}{'' if g == 'fr' else '-' + g}.html"
                ou = {"fr": "sur MAKCISS CAPITAL", "es": "en MAKCISS CAPITAL", "en": "on MAKCISS CAPITAL"}[g] if chez_nous else {"fr": "chez ", "es": "en ", "en": "at "}[g] + part if part else ""
                achat = {"fr": "Achetez ", "es": "Cómpralo ", "en": "Buy it "}[g] + ou
                sc = sc[:6] + [{"texte": f"{prix_ecrit}. {achat}".strip(), "dit": f"{dit_prix}. {achat}".strip().replace("MAKCISS CAPITAL", "Makciss Capital") + "."}]
                legende = f"{titre} — {prix_ecrit}. " + {"fr": "Publicité · lien partenaire : ", "es": "Publicidad · enlace de socio: ", "en": "Ad · affiliate link: "}[g] + lien
                out.append({"id": ident, "type": "affilie", "affilie": True, "langue": g, "produit_id": None,
                            "titre": titre[:60], "etiquette": {"fr": "Publicité", "es": "Publicidad", "en": "Ad"}[g],
                            "appel": {"fr": "Voir l’offre", "es": "Ver la oferta", "en": "See the offer"}[g], "lien": lien,
                            "legende": legende, "hashtags": "#MAKCISSTV #MAKCISS",
                            "scenes": sc[:7], "images": [carte_esim(im, titre, g) if esim else im], "prix": prix_ecrit, "partenaire": part, "categorie": cat, "ambiance": "douce" if cat == "Parfum" else "vive"})
            except Exception as ex:
                print("affilié en échec", p.get("id"), g, repr(ex))
    return out


# ---------- 3. Nos publicités, avec de vrais écrans ----------
MAISON = [
    ("vendre", "app.html#inscription-vendeur", {"en": ("Sell with MAKCISS", "Open my shop", [("accueil", "Your seller space", "You have products, but not enough customers?"), ("ajouter", "One photo, one price", "Add a photo and a price, and your shop is ready."), ("ventes", "Paid before you ship", "The customer pays you directly. You confirm the money, then you ship."), ("accueil", "Free to start", "It is free to start. The commission comes only when the sale is delivered.")]),
        "fr": ("Vendez avec MAKCISS", "Ouvrir ma boutique", [("accueil", "Votre espace vendeur", "Vous avez des produits, mais pas assez de clients ?"), ("ajouter", "Une photo, un prix", "Ajoutez une photo, un prix, et votre boutique est prête."), ("ventes", "Payé avant l’envoi", "Le client vous paie directement. Vous confirmez l’argent, puis vous envoyez."), ("accueil", "Gratuit pour commencer", "C’est gratuit pour commencer. La commission vient seulement quand la vente est livrée.")]),
        "es": ("Vende con MAKCISS", "Abrir mi tienda", [("accueil", "Tu espacio de vendedor", "¿Tienes productos, pero te faltan clientes?"), ("ajouter", "Una foto, un precio", "Añade una foto, un precio, y tu tienda está lista."), ("ventes", "Cobras antes de enviar", "El cliente te paga directamente. Confirmas el dinero y luego envías."), ("accueil", "Gratis para empezar", "Empezar es gratis. La comisión llega solo cuando la venta está entregada.")])}),
    ("commerce", "petit-commerce.html", {"en": ("Your business in your phone", "Try it for free", [("carnet", "Your sales notebook", "Do you run a small business? Write down your sales on your phone."), ("carnet", "Who owes you money", "See right away who owes you money, and since when."), ("outils", "Receipts, profit, exchange", "Make a receipt, work out your profit, convert a currency.")]),
        "fr": ("Votre commerce dans votre téléphone", "Essayer gratuitement", [("carnet", "Votre carnet de ventes", "Vous avez un petit commerce ? Notez vos ventes dans votre téléphone."), ("carnet", "Qui vous doit de l’argent", "Voyez tout de suite qui vous doit de l’argent, et depuis quand."), ("outils", "Reçus, bénéfice, change", "Faites un reçu, calculez votre bénéfice, convertissez une monnaie.")]),
        "es": ("Tu comercio en tu móvil", "Probar gratis", [("carnet", "Tu cuaderno de ventas", "¿Tienes un pequeño comercio? Anota tus ventas en el móvil."), ("carnet", "Quién te debe dinero", "Mira al momento quién te debe dinero, y desde cuándo."), ("outils", "Recibos, ganancia, cambio", "Haz un recibo, calcula tu ganancia, convierte una moneda.")])}),
    ("metiers", "app.html#inscription", {"en": ("Everyone has a space", "Create my account", [("espaces", "Buyer, seller, courier", "On MAKCISS CAPITAL, every trade has its own space."), ("usine", "Supplier, factory", "The seller finds customers. The supplier finds sellers. The factory sells its production."), ("espaces", "The whole market, together", "Choose your trade, and join the market.")]),
        "fr": ("Chacun son espace", "Créer mon compte", [("espaces", "Acheteur, vendeur, livreur", "Sur MAKCISS CAPITAL, chaque métier a son espace."), ("usine", "Fournisseur, usine", "Le vendeur trouve des clients. Le fournisseur trouve des vendeurs. L’usine vend sa production."), ("espaces", "Tout le marché, ensemble", "Choisissez votre métier, et entrez dans le marché.")]),
        "es": ("Cada uno, su espacio", "Crear mi cuenta", [("espaces", "Comprador, vendedor, repartidor", "En MAKCISS CAPITAL, cada oficio tiene su espacio."), ("usine", "Proveedor, fábrica", "El vendedor encuentra clientes. El proveedor encuentra vendedores. La fábrica vende su producción."), ("espaces", "Todo el mercado, unido", "Elige tu oficio y entra en el mercado.")])}),
]


def maison(deja):
    out = []
    for code, lien, langues in MAISON:
        for g, (titre, appel, scenes) in langues.items():
            ident = f"maison-{code}-v1-{g}"
            if ident in deja:
                continue
            sc = [{"texte": t, "dit": dit, "genre": "ecran", "image": Image.open(ECRANS / f"{g}-{e}.jpg").convert("RGB")} for e, t, dit in scenes]
            out.append({"id": ident, "type": "maison", "langue": g, "titre": titre, "etiquette": "MAKCISS CAPITAL", "appel": appel, "lien": lien, "legende": titre + ". makcisscapital.com", "hashtags": "#MAKCISSTV #MAKCISS", "scenes": sc})
    return out


def main():
    SORTIE.mkdir(parents=True, exist_ok=True)
    index = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else []
    en_vente = lire_sb("produits?select=id,titre,description,prix,devise,photos,pays_livraison,vendeur_type&statut=eq.publie&order=cree_le.desc&limit=60")
    affilies_src = lire_sb("produits_partenaires?select=id,titre,description,image,prix,devise,lien,categorie,partenaire_nom,rayon,titre_fr,titre_en,titre_es&statut=eq.publie&order=importe_le.desc&limit=400")
    # Les produits qui ont un numéro et un texte prêts pour les réseaux passent d'abord ; les compléments alimentaires, jamais annoncés, en dernier
    try:
        q = urllib.request.Request(SB + "/rest/v1/rpc/numeros_video", data=b"{}", headers={"apikey": cle_publique(), "Content-Type": "application/json", "User-Agent": "MAKCISS-usine"})
        rang = {x["id"]: x["n"] for x in json.loads(urllib.request.urlopen(q, timeout=60).read())}
    except Exception as e:
        print("numéros illisibles :", repr(e)); rang = {}
    affilies_src.sort(key=lambda p: rang.get(p["id"], 9000 + (p.get("categorie") == "Nutrition")))
    place_de = {cle_affilie(p): i for i, p in enumerate(affilies_src) if p.get("prix")}
    # Ce qui n'est plus vrai s'en va : anciennes vidéos sans voix, produit retiré, ancien prix, journal de plus de 7 jours
    vivants, limite = {cle_produit(p) for p in en_vente}, f"journal-{datetime.now(ZoneInfo('Europe/Madrid')) - timedelta(days=7):%Y-%m-%d}"
    vivants_aff = {cle_affilie(p) for p in affilies_src if (p.get("image") or "").strip() and (p.get("lien") or "").strip() and p.get("devise") == "EUR"}
    vrai = lambda e: bool(e.get("voix")) and "MAXIS" not in e.get("hashtags", "") and (e["type"] == "maison" or (e["type"] == "journal" and e["id"] >= limite) or (e["type"] == "produit" and e["id"][8:-3] in vivants) or (e["type"] == "affilie" and e["id"][8:-3] in vivants_aff))
    # Décision du fondateur (24/12) : pas de nouvelle vidéo de produit sans lien à commission. Les produits déjà filmés restent refaits et publiés.
    filmes = {e.get("produit_id") for e in index if e["type"] == "produit"}
    try:
        req = urllib.request.Request(SB + "/rest/v1/rpc/produits_avec_commission", data=b"{}", headers={"apikey": cle_publique(), "Content-Type": "application/json", "User-Agent": "MAKCISS-usine"})
        avec_lien = set(json.loads(urllib.request.urlopen(req, timeout=60).read()))
    except Exception as e:
        print("liens à commission illisibles :", repr(e)); avec_lien = set()
    index = [e for e in index if vrai(e) and not any(i in e["id"] and e.get("cree", "") < d for i, d in A_REFAIRE.items())]
    # Une vidéo bonne reste, même si le modèle change : on ne refait plus jamais tout le stock
    deja, a_faire = {e["id"] for e in index}, []
    auj = maintenant()[:10]
    reste = max(0, PRODUITS_PAR_JOUR - sum(e["type"] in ("produit", "affilie") and e.get("cree", "")[:10] == auj for e in index))
    chercher_musique()
    debut = time.monotonic()
    for source in (lambda: journaux(deja), lambda: maison(deja), lambda: produits(deja, [p for p in en_vente if p["id"] in filmes or p["id"] in avec_lien]), lambda: affilies(deja, affilies_src)):
        try:
            a_faire += source()
        except Exception as e:
            print("source en échec :", repr(e))
    index = [e for e in index if not any(i in e["id"] for i in TROP_PETITES)]   # leur ancienne vidéo, floue, s'en va aussi
    # Il reste de la place aujourd'hui : les plus anciennes vidéos simples sont refaites. L'ancienne reste à l'antenne jusqu'à ce que la nouvelle soit réussie
    place = reste - sum(s["type"] in ("produit", "affilie") for s in a_faire)
    vieux = [e["id"] for e in sorted(index, key=lambda e: place_de.get(e["id"][8:-3], 99999)) if e["type"] == "affilie" and (e.get("modele") or 0) < MODELE][:max(0, place)]
    if vieux:
        base = {i[:-3] for i in vieux}
        try:
            a_faire += [s for s in affilies(deja - set(vieux), [p for p in affilies_src if p.get("prix") and "affilie-" + cle_affilie(p) in base]) if s["id"] in vieux]
        except Exception as e:
            print("anciennes vidéos à refaire : échec :", repr(e))
    faits = 0
    pubs = [s for s in a_faire if s["type"] in ("produit", "affilie")]
    print(len(pubs), "vidéo(s) de produits en attente,", reste, "permise(s) aujourd’hui")
    for s in [s for s in a_faire if s["type"] not in ("produit", "affilie")][:MAX_PAR_PASSAGE] + pubs[:reste]:
        if time.monotonic() - debut > DUREE_PASSAGE:
            print("temps écoulé : la suite au prochain passage")
            break
        if not PISTES:
            print("aucune musique disponible : on attend le prochain passage")
            break
        nom = re.sub(r"[^a-z0-9-]", "", s["id"].lower())[:80] + (f"-m{MODELE}" if s["type"] != "journal" else "")
        try:
            choisir_musique(s)
            for essai in (1, 2):
                try:
                    duree = (monter_produit if s["type"] in ("produit", "affilie") else monter)(s, SORTIE / f"{nom}.mp4", SORTIE / f"{nom}.m4a", SORTIE / f"{nom}.jpg")
                    points = controler(s, SORTIE / f"{nom}.mp4", SORTIE / f"{nom}.jpg")
                    break
                except Exception as e:
                    if essai == 2:
                        raise
                    print("à refaire", s["id"], ":", repr(e))
            index = [e for e in index if e["id"] != s["id"]]
            index.insert(0, {**{k: s[k] for k in ("id", "type", "langue", "titre", "lien", "appel", "legende", "hashtags")}, "produit_id": s.get("produit_id"), "modele": MODELE, "video": f"tv/ia/{nom}.mp4", "voix": f"tv/ia/{nom}.m4a", "image": f"tv/ia/{nom}.jpg", "musique": CREDIT if MUSIQUE.exists() else None, "duree": duree, "cree": maintenant()})
            faits += 1
            print("monté :", s["id"], duree, "s |", points, "contrôles réussis | musique :", CREDIT.split(",")[0])
        except Exception as e:
            print("échec", s["id"], ":", repr(e))
    gardes = {Path(e[k]).name for e in index for k in ("video", "voix", "image")}
    for f in SORTIE.iterdir():
        if f.name not in gardes:
            f.unlink()
    INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{faits} vidéo(s) montée(s), {len(index)} à l'antenne")


if __name__ == "__main__":
    main()
