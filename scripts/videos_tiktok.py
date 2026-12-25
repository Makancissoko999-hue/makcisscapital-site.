"""Vidéos « Vu sur TikTok » : 10 à 15 secondes, un produit, une langue, un numéro à taper sur le site.

Ce programme ne publie RIEN : il prépare des essais (tv/essais) et écrit pour chacun ce qui bloque la publication.
Une vidéo n'est « prête » que si le contrôle ne trouve aucun problème ET si le fondateur l'a validée (« valide » dans la fiche).

  python scripts/videos_tiktok.py              numérote les nouveaux produits et monte les essais
  python scripts/videos_tiktok.py --verifier   refait seulement le contrôle
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont

RACINE = Path(__file__).resolve().parent.parent
NUMEROS = RACINE / "data" / "vu-tiktok.json"
FICHE = RACINE / "data" / "videos-tiktok.json"
ESSAIS = RACINE / "tv" / "essais"
TITRE_WOFF = RACINE / "assets" / "polices" / "bricolage-grotesque-latin-wght-normal.woff2"
TEXTE_TTF = RACINE / "scripts" / "polices" / "atkinson-hyperlegible-latin-700-normal.ttf"
LOGO = RACINE / "assets" / "icone-512.png"

L, H, FPS = 1080, 1920, 30
NUIT, OR, FOND, CLAIR = (14, 20, 51), (246, 196, 69), (233, 230, 223), (198, 203, 228)
PHOTO_MIN = 720          # en dessous, la photo est agrandie et devient floue
PRIX_JOURS = 7           # un prix plus vieux n'est plus montré
REPOS_JOURS = 30         # le même produit ne revient pas avant
LANGUE_DU_COMPTE = {"makcisscapital": "es", "mg": "fr"}   # une seule langue par compte

# Les essais demandés : numéro, compte, phrase d'ouverture
ESSAIS_DEMANDES = [
    (2, "mg", "Prêt à partir ?"),
    (2, "makcisscapital", "¿Listo para viajar?"),
    (4, "makcisscapital", "¿Colchón nuevo?"),
    (5, "makcisscapital", "¿Lo arreglas tú?"),
]
MOTS = {
    "fr": {"pub": "Publicité", "vu": "Prix vu le ", "voir": "Voir ce produit", "ia": "Voix créée par IA",
           "fin": "Pour le voir, tapez le numéro {n} sur makciss capital point com."},
    "es": {"pub": "Publicidad", "vu": "Precio visto el ", "voir": "Ver este producto", "ia": "Voz creada con IA",
           "fin": "Para verlo, escribe el número {n} en makciss capital punto com."},
}


# ---------- Contrôle avant publication ----------
def date_prix(description):
    m = re.search(r"Prix vu le (\d\d)/(\d\d)/(\d{4})", description or "")
    return datetime(int(m[3]), int(m[2]), int(m[1]), tzinfo=timezone.utc) if m else None


def controler(video, produit, publiees, maintenant=None):
    """La liste de ce qui empêche de publier. Liste vide : rien ne bloque."""
    maintenant = maintenant or datetime.now(timezone.utc)
    refus = []
    if not produit:
        return ["Le produit n’est plus en vente."]
    if LANGUE_DU_COMPTE.get(video["compte"]) != video["langue"]:
        refus.append("La langue n’est pas celle du compte.")
    if abs(float(produit["prix"]) - float(video["prix"])) > 0.001:
        refus.append("Le prix a changé.")
    vu = date_prix(produit.get("description"))
    if not vu or maintenant - vu > timedelta(days=PRIX_JOURS):
        refus.append("Le prix n’est pas récent.")
    if min(video["photo"]) < PHOTO_MIN:
        refus.append("La photo est trop petite.")
    if not re.match(r"https://", produit.get("lien") or "") or re.search(r"tiktok\.com/@[^/]+/?$", produit["lien"]):
        refus.append("Il manque le lien direct du produit.")
    for p in publiees:
        if p["compte"] == video["compte"] and p["n"] == video["n"] and maintenant - datetime.fromisoformat(p["le"].replace("Z", "+00:00")) < timedelta(days=REPOS_JOURS):
            refus.append("Ce produit est déjà passé il y a moins de 30 jours.")
            break
    return refus


# ---------- Numéros : un nouveau produit prend le suivant, un ancien numéro n'est jamais repris ----------
def numeroter(numeros, en_vente):
    connus = {p["id"] for p in numeros["produits"]}
    suivant = max([p["n"] for p in numeros["produits"]] or [0]) + 1
    for x in sorted((x for x in en_vente if x["id"] not in connus), key=lambda x: x["id"]):
        numeros["produits"].append({"n": suivant, "id": x["id"]})
        suivant += 1
    return numeros


# ---------- Image ----------
_polices = {}


def titre(taille):
    if "ttf" not in _polices:
        from fontTools.ttLib import TTFont
        from fontTools.varLib.instancer import instantiateVariableFont
        f = TTFont(str(TITRE_WOFF))
        f = instantiateVariableFont(f, {a.axisTag: (760 if a.axisTag == "wght" else a.defaultValue) for a in f["fvar"].axes})
        f.flavor = None
        _polices["ttf"] = str(Path(tempfile.mkdtemp()) / "titre.ttf")
        f.save(_polices["ttf"])
    return _polices.setdefault(taille, ImageFont.truetype(_polices["ttf"], taille))


def texte(taille):
    return _polices.setdefault(("t", taille), ImageFont.truetype(str(TEXTE_TTF), taille))


def lignes(t, f, largeur):
    out = [""]
    for mot in t.split():
        essai = (out[-1] + " " + mot).strip()
        if f.getlength(essai) <= largeur or not out[-1]:
            out[-1] = essai
        else:
            out.append(mot)
    return out


def calque():
    return Image.new("RGBA", (L, H), (0, 0, 0, 0))


def bloc(t, taille, largeur, haut, maxi):
    """Un titre qui tient toujours dans la place prévue."""
    while True:
        f = titre(taille)
        ls = lignes(t, f, largeur)
        if taille <= 56 or (len(ls) <= maxi and max(f.getlength(x) for x in ls) <= largeur):
            break
        taille -= 4
    c = calque()
    d = ImageDraw.Draw(c)
    for i, x in enumerate(ls):
        d.text((65, haut + i * round(taille * 1.08)), x, font=f, fill=NUIT + (255,))
    return c


def sans_marge(p):
    """Retire le blanc autour du produit : il prend toute sa place, sans toucher le texte."""
    b = ImageChops.difference(p, Image.new("RGB", p.size, "white")).convert("L").point(lambda a: 255 if a > 18 else 0).getbbox()
    return p.crop(b) if b else p


def douceur(t, debut, duree):
    x = min(1.0, max(0.0, (t - debut) / duree))
    return 1 - (1 - x) ** 3


def poser(image, c, opacite, dy=0):
    if opacite <= 0:
        return
    if opacite < 1:
        c = c.copy()
        c.putalpha(c.getchannel("A").point(lambda a: round(a * opacite)))
    image.paste(c, (0, round(dy)), c)


class Film:
    """Quatre temps : la question, le produit, le prix, puis le numéro. Le bas et la droite restent libres pour les boutons de TikTok."""

    def __init__(self, video, photo, coupes):
        m = MOTS[video["langue"]]
        self.coupes = coupes                                   # débuts du produit, du prix et de la fin, puis durée totale
        self.photo = sans_marge(photo.convert("RGB"))
        self.accroche = bloc(video["accroche"], 140, 800, 285, 2)
        self.nom = bloc(video["titre"], 88, 850, 285, 3)
        self.pub = calque()
        d = ImageDraw.Draw(self.pub)
        f = texte(40)
        d.rounded_rectangle((60, 185, 60 + f.getlength(m["pub"]) + 56, 253), 34, fill=(255, 255, 255, 225))
        d.text((88, 219), m["pub"], font=f, fill=NUIT + (255,), anchor="lm")
        self.prix = calque()
        d = ImageDraw.Draw(self.prix)
        d.text((60, 1265), video["prix_ecrit"], font=titre(200), fill=NUIT + (255,))
        d.text((66, 1495), m["vu"] + video["prix_vu"], font=texte(44), fill=NUIT + (255,))
        self.fin = Image.new("RGB", (L, H), NUIT)
        d = ImageDraw.Draw(self.fin)
        logo = Image.open(LOGO).convert("RGBA").resize((160, 160), Image.LANCZOS)
        self.fin.paste(logo, (85, 330), logo)
        d.text((78, 535), "N° %02d" % video["n"], font=titre(330), fill="white")
        d.text((87, 975), m["voir"], font=texte(66), fill="white")
        d.text((85, 1085), "makcisscapital.com", font=titre(92), fill=OR)
        d.text((87, 1370), m["pub"] + " · " + m["ia"], font=texte(40), fill=CLAIR)

    def image(self, t):
        produit, prix, fin, _ = self.coupes
        if t >= fin + 0.5:
            return self.fin
        im = Image.new("RGB", (L, H), FOND)
        # la photo : grande au début, puis elle recule quand le nom arrive ; le blanc du fond disparaît
        w, h = self.photo.size
        echelle = min(930 / w, 640 / h) * (1 - 0.1 * douceur(t, produit, 0.8) - 0.03 * t / fin)
        w, h = round(w * echelle), round(h * echelle)
        p, x, y = self.photo.resize((w, h), Image.LANCZOS), 500 - w // 2, 1245 - h
        im.paste(ImageChops.multiply(im.crop((x, y, x + w, y + h)), p), (x, y))
        a, b = douceur(t, 0, 0.35), douceur(t, produit, 0.3)
        poser(im, self.accroche, a * (1 - b), 70 * (1 - a))
        poser(im, self.nom, douceur(t, produit + 0.15, 0.4), 50 * (1 - douceur(t, produit + 0.15, 0.4)))
        poser(im, self.prix, douceur(t, prix, 0.35), 70 * (1 - douceur(t, prix, 0.35)))
        poser(im, self.pub, 1)
        if t >= fin:
            im.paste(self.fin, (0, round(H * (1 - douceur(t, fin, 0.5)))))
        return im


# ---------- Voix et montage ----------
def prix_dit(prix, langue):
    e, c = int(prix), round(prix % 1 * 100)
    if not c:
        return f"{e} euros"
    return f"{e} euros {c:02d}" if langue == "fr" else f"{e} euros con {c}"


def prix_ecrit(prix):
    e, c = int(prix), round(prix % 1 * 100)
    return f"{e},{c:02d} €" if c else f"{e} €"


def monter(video, photo, base):
    import soundfile as sf
    from usine_videos import VOIX_PUB, parler
    lg, sons, coupes, total = video["langue"], [], [], 0.0
    phrases = [video["accroche"], video["titre"] + ".", prix_dit(float(video["prix"]), lg) + ".", MOTS[lg]["fin"].format(n=video["n"])]
    for i, phrase in enumerate(phrases):
        son, hz = parler(phrase, VOIX_PUB[lg])
        n = int(np.ceil(max(len(son) / hz + 0.3, (1.6, 2.2, 2.0, 4.0)[i]) * FPS))
        sons.append(np.concatenate([np.zeros(int(0.1 * hz)), son, np.zeros(n * hz // FPS)])[: n * hz // FPS])
        total += n / FPS
        coupes.append(total)
    film, tmp = Film(video, photo, coupes), Path(tempfile.mkdtemp())
    try:
        sf.write(tmp / "voix.wav", np.concatenate(sons), hz)
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{L}x{H}", "-r", str(FPS), "-i", "-", "-i", str(tmp / "voix.wav"),
               "-af", "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=8:release=160,loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "44100", "-c:a", "aac", "-b:a", "128k",
               "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-shortest", "-movflags", "+faststart", str(base) + ".mp4"]
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for k in range(round(total * FPS)):
            ff.stdin.write(film.image(k / FPS).tobytes())
        ff.stdin.close()
        if ff.wait(timeout=300):
            raise RuntimeError("le montage a échoué")
        film.image(coupes[1] + 0.6).resize((720, 1280), Image.LANCZOS).save(str(base) + ".jpg", "JPEG", quality=86)
        return round(total, 1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def lire_json(chemin, defaut):
    return json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else defaut


def main():
    from usine_videos import lire_sb, telecharger_image
    en_vente = lire_sb("produits_partenaires?select=id,titre,description,prix,image,lien,partenaire_nom&statut=eq.publie&complet=eq.true&partenaire_nom=ilike.*tiktok&limit=500")
    numeros = numeroter(lire_json(NUMEROS, {"produits": []}), en_vente)
    NUMEROS.write_text("{\n \"produits\": [\n" + ",\n".join("  " + json.dumps(p, ensure_ascii=False) for p in numeros["produits"]) + "\n ]\n}\n", encoding="utf-8")
    par_numero, par_id = {p["n"]: p for p in numeros["produits"]}, {x["id"]: x for x in en_vente}
    fiche = lire_json(FICHE, {"videos": [], "publiees": []})
    if "--verifier" not in sys.argv:
        ESSAIS.mkdir(parents=True, exist_ok=True)
        anciennes, fiche["videos"] = {v["id"]: v for v in fiche["videos"]}, []
        for n, compte, accroche in ESSAIS_DEMANDES:
            x, lg = par_id.get(par_numero.get(n, {}).get("id")), LANGUE_DU_COMPTE[compte]
            if not x:
                print("numéro", n, ": produit plus en vente, pas de vidéo")
                continue
            photo, vu = telecharger_image(x["image"]), date_prix(x["description"])
            v = {"id": f"n{n:02d}-{lg}", "n": n, "compte": compte, "langue": lg, "accroche": accroche, "titre": x["titre"] if lg == "fr" else par_numero[n].get(lg),
                 "prix": x["prix"], "prix_ecrit": prix_ecrit(float(x["prix"])), "prix_vu": f"{vu:%d/%m/%Y}" if vu else "", "photo": list(photo.size), "valide": False}
            if not v["titre"] or not vu:
                print(v["id"], ": titre traduit ou date du prix absents, pas de vidéo")
                continue
            v["duree"] = monter(v, photo, ESSAIS / v["id"])
            v["video"], v["image"] = f"tv/essais/{v['id']}.mp4", f"tv/essais/{v['id']}.jpg"
            # l'accord du fondateur vaut pour cette vidéo exacte, pas pour une autre version
            a = anciennes.get(v["id"], {})
            v["valide"] = bool(a.get("valide")) and all(a.get(k) == v[k] for k in ("accroche", "titre", "prix", "prix_vu", "photo"))
            fiche["videos"].append(v)
            print("essai monté :", v["id"], v["duree"], "s")
    for v in fiche["videos"]:
        v["refus"] = controler(v, par_id.get(par_numero[v["n"]]["id"]), fiche["publiees"])
        v["prete"] = bool(v["valide"]) and not v["refus"]
        print(v["id"], "prête" if v["prete"] else "bloquée : " + " ".join(v["refus"] or ["attend l’accord du fondateur"]))
    FICHE.write_text(json.dumps(fiche, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
