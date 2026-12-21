"""Usine à vidéos MAKCISS : monte de vraies vidéos verticales (TikTok, Reels, MAXIS TV) et des affiches.

Sources :
  1. Les « kits » préparés chaque jour par l'IA du moteur (images dessinées + textes écrits à la main
     sur les fonctions qui marchent vraiment) : /api/kits.
  2. Les produits publiés par les vendeurs vérifiés (leurs vraies photos), et les produits des boutiques
     partenaires dont l'accord écrit est enregistré (publiés seulement dans ce cas par la base).

Rien n'est publié ici : les fichiers attendent le « Publier » du fondateur dans l'application.
Pas de voix de synthèse ni de musique dans le fichier : MAXIS TV ajoute sa musique en direct, et sur TikTok
on choisit un son de la bibliothèque TikTok (sons autorisés).
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import lire, maintenant  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "tv" / "ia"
INDEX = RACINE / "data" / "videos-ia.json"
MOTEUR = "https://makcisscapital-site.makancissoko999.workers.dev"
SB = "https://enwpmycfpbuavyvihiov.supabase.co"
POLICE = Path(__file__).resolve().parent / "polices" / "atkinson-hyperlegible-latin-700-normal.ttf"
LOGO = RACINE / "assets" / "icone-512.png"
L, H = 1080, 1920
DUREE_SCENE, DUREE_FIN, FPS = 3.2, 3.0, 30
MAX_PAR_PASSAGE = 3
GARDER = 30
INDIGO, VIOLET, OR = (59, 75, 216), (143, 124, 255), (245, 183, 0)


def cle_publique():
    """La clé publique de la base est déjà dans le site (assets/config.js)."""
    for f in (RACINE / "assets").glob("config*.js"):
        m = re.search(r"sb_publishable_[A-Za-z0-9_\-]+", f.read_text(encoding="utf-8"))
        if m:
            return m.group(0)
    return ""


def police(taille):
    return ImageFont.truetype(str(POLICE), taille)


def couper(texte, f, largeur):
    mots, lignes, ligne = texte.split(), [], ""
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


def bandeau_marque(calque):
    d = ImageDraw.Draw(calque)
    logo = Image.open(LOGO).convert("RGBA").resize((86, 86), Image.LANCZOS)
    d.rounded_rectangle((44, 64, 44 + 86 + 24 + int(police(40).getlength("MAKCISS CAPITAL")) + 30, 64 + 86 + 20), 30, fill=(12, 14, 40, 170))
    calque.alpha_composite(logo, (54, 74))
    d.text((54 + 86 + 20, 64 + 53), "MAKCISS CAPITAL", font=police(40), fill="white", anchor="lm")


def calque_scene(texte, titre, numero, total):
    c = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    c.alpha_composite(degrade(L, H, int(H * 0.45)))
    bandeau_marque(c)
    d = ImageDraw.Draw(c)
    f = police(96)
    lignes = couper(texte, f, L - 140)
    while len(lignes) > 4:
        f = police(f.size - 8)
        lignes = couper(texte, f, L - 140)
    y = H - 330 - len(lignes) * (f.size + 14)
    d.text((70, y - 70), titre.upper() if len(titre) < 34 else titre, font=police(44), fill=OR)
    for ligne in lignes:
        d.text((70, y), ligne, font=f, fill="white", stroke_width=3, stroke_fill=(12, 14, 40))
        y += f.size + 14
    # Points de progression (1/4, 2/4…) : on comprend sans lire
    for i in range(total):
        x = 70 + i * 46
        d.rounded_rectangle((x, H - 240, x + 34, H - 228), 6, fill=OR if i <= numero else (255, 255, 255, 110))
    d.text((70, H - 170), "makcisscapital.com", font=police(46), fill="white")
    return c


def image_fin(titre, appel):
    fond = Image.new("RGB", (L, H))
    d = ImageDraw.Draw(fond)
    for y in range(H):
        t = y / H
        d.line([(0, y), (L, y)], fill=tuple(int(INDIGO[i] * (1 - t) + VIOLET[i] * t) for i in range(3)))
    fond = fond.convert("RGBA")
    logo = Image.open(LOGO).convert("RGBA").resize((340, 340), Image.LANCZOS)
    fond.alpha_composite(logo, ((L - 340) // 2, 430))
    d = ImageDraw.Draw(fond)
    y = 850
    for ligne in couper(titre, police(76), L - 160):
        d.text((L // 2, y), ligne, font=police(76), fill="white", anchor="mm")
        y += 92
    d.rounded_rectangle((140, y + 60, L - 140, y + 200), 70, fill=OR)
    d.text((L // 2, y + 130), appel, font=police(58), fill=(12, 14, 40), anchor="mm")
    d.text((L // 2, y + 300), "makcisscapital.com", font=police(56), fill="white", anchor="mm")
    return fond.convert("RGB")


def affiche(img, titre, sous_titre, chemin):
    """Image carrée-portrait 1080x1350 pour Instagram, Facebook, WhatsApp."""
    w, h = 1080, 1350
    base = couvrir(img, w, h).convert("RGBA")
    base.alpha_composite(degrade(w, h, int(h * 0.42)))
    bandeau_marque(base)
    d = ImageDraw.Draw(base)
    f = police(84)
    lignes = couper(titre, f, w - 140)[:3]
    y = h - 260 - len(lignes) * 98
    for ligne in lignes:
        d.text((70, y), ligne, font=f, fill="white", stroke_width=3, stroke_fill=(12, 14, 40))
        y += 98
    d.text((70, y + 10), sous_titre, font=police(46), fill=OR)
    d.text((70, h - 110), "makcisscapital.com", font=police(46), fill="white")
    base.convert("RGB").save(chemin, "JPEG", quality=86)


def monter(images, textes, titre, appel, video, poster, sous_titre):
    tmp = Path(tempfile.mkdtemp())
    try:
        entrees, filtres = [], []
        n = len(images)
        for i, (img, texte) in enumerate(zip(images, textes)):
            fond = couvrir(img, L * 2, H * 2)  # double taille : le zoom lent reste net
            fond.save(tmp / f"fond{i}.jpg", quality=90)
            calque_scene(texte, titre, i, n).save(tmp / f"calque{i}.png")
            entrees += ["-loop", "1", "-t", str(DUREE_SCENE), "-i", str(tmp / f"fond{i}.jpg"), "-i", str(tmp / f"calque{i}.png")]
            images_scene = int(DUREE_SCENE * FPS)
            sens = "1+0.10*on/%d" % images_scene if i % 2 == 0 else "1.10-0.10*on/%d" % images_scene
            filtres.append(f"[{2*i}:v]zoompan=z='{sens}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={images_scene}:s={L}x{H}:fps={FPS}[z{i}];"
                           f"[z{i}][{2*i+1}:v]overlay=0:0,format=yuv420p,fade=t=in:st=0:d=0.25,fade=t=out:st={DUREE_SCENE-0.25}:d=0.25,trim=duration={DUREE_SCENE},setpts=PTS-STARTPTS[s{i}]")
        image_fin(titre, appel).save(tmp / "fin.jpg", quality=92)
        k = 2 * n
        entrees += ["-loop", "1", "-t", str(DUREE_FIN), "-i", str(tmp / "fin.jpg")]
        filtres.append(f"[{k}:v]scale={L}:{H},fps={FPS},format=yuv420p,fade=t=in:st=0:d=0.3,trim=duration={DUREE_FIN},setpts=PTS-STARTPTS[s{n}]")
        entrees += ["-f", "lavfi", "-t", str(n * DUREE_SCENE + DUREE_FIN), "-i", "anullsrc=r=44100:cl=stereo"]
        filtres.append("".join(f"[s{i}]" for i in range(n + 1)) + f"concat=n={n+1}:v=1:a=0[v]")
        cmd = ["ffmpeg", "-y", "-loglevel", "error", *entrees, "-filter_complex", ";".join(filtres),
               "-map", "[v]", "-map", f"{k+1}:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p",
               "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart", str(video)]
        subprocess.run(cmd, check=True, timeout=600)
        affiche(images[0], titre, sous_titre, poster)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def telecharger_image(url):
    import io
    return Image.open(io.BytesIO(lire(url, timeout=60))).convert("RGB")


def sujets_kits(deja):
    try:
        kits = json.loads(lire(MOTEUR + "/api/kits", accept="application/json")).get("kits", [])
    except Exception as e:  # le moteur peut être indisponible : on réessaiera au prochain passage
        print("kits indisponibles :", e)
        return []
    out = []
    for k in kits:
        if "kit-" + k["id"] in deja:
            continue
        out.append({"id": "kit-" + k["id"], "type": "fonction", "titre": k["titre"], "icone": k.get("icone", "✨"), "lien": k.get("lien", ""),
                    "legende": k.get("legende", ""), "hashtags": k.get("hashtags", ""), "appel": "Inscription gratuite",
                    "sous_titre": "Inscription gratuite", "textes": [s["texte"] for s in k["scenes"]],
                    "images": [MOTEUR + s["image"] for s in k["scenes"]]})
    return out


def sujets_produits(deja):
    cle = cle_publique()
    if not cle:
        return []
    h = {"apikey": cle, "Authorization": "Bearer " + cle}
    out = []

    def lire_sb(chemin):
        import urllib.request
        req = urllib.request.Request(SB + "/rest/v1/" + chemin, headers={**h, "Accept": "application/json", "User-Agent": "MAKCISS-usine"})
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())

    try:
        for p in lire_sb("produits?select=id,titre,prix,devise,unite,photos&statut=eq.publie&order=cree_le.desc&limit=12"):
            if "produit-" + p["id"] in deja or not p.get("photos"):
                continue
            photos = [SB + "/storage/v1/object/public/produits/" + urllib.parse.quote(x) for x in p["photos"][:4]]
            prix = f"{float(p['prix']):,.0f} {p['devise']}".replace(",", " ") + (f" / {p['unite']}" if p.get("unite") else "")
            textes = [p["titre"], prix, "Vendeur vérifié", "Commandez sur MAKCISS"]
            out.append({"id": "produit-" + p["id"], "type": "produit", "produit_id": p["id"], "titre": p["titre"][:60], "icone": "🛍️",
                        "lien": "produit.html?id=" + p["id"], "legende": f"{p['titre']} — {prix}. Vendeur vérifié, paiement direct au vendeur. Commandez sur makcisscapital.com",
                        "hashtags": "#MAKCISS #MAXISTV #bonplan #shopping", "appel": "Commander", "sous_titre": prix,
                        "textes": textes, "images": [photos[i % len(photos)] for i in range(4)]})
    except Exception as e:
        print("produits indisponibles :", e)
    try:
        for p in lire_sb("produits_partenaires?select=id,titre,prix,devise,image,partenaire_nom&statut=eq.publie&order=maj_le.desc&limit=12"):
            if "partenaire-" + p["id"] in deja or not p.get("image"):
                continue
            prix = f"{float(p['prix']):,.2f} {p.get('devise') or 'EUR'}".replace(",", " ") if p.get("prix") is not None else "Voir le prix"
            nom = p.get("partenaire_nom") or "notre partenaire"
            out.append({"id": "partenaire-" + p["id"], "type": "partenaire", "titre": p["titre"][:60], "icone": "🤝", "lien": "catalogue.html",
                        "legende": f"{p['titre']} — {prix}, chez {nom}, boutique partenaire de MAKCISS CAPITAL. makcisscapital.com",
                        "hashtags": "#MAKCISS #partenaire #shopping", "appel": "Voir le produit", "sous_titre": prix,
                        "textes": [p["titre"], prix, "Chez " + nom, "Sur makcisscapital.com"], "images": [p["image"]] * 4})
    except Exception as e:
        print("partenaires indisponibles :", e)
    return out


# Vidéos de départ : montées avec les images publicitaires déjà dessinées par l'IA (galerie MAKCISS),
# pour que les premières vidéos existent sans attendre la ration d'IA du jour. Textes écrits à la main, vrais.
def U(n):
    return MOTEUR + "/img/ex/ex-%04d.jpg" % n
DEPART = [
    ("depart-acheter", "Acheter en 4 gestes", "🛒", "app.html#inscription", [19, 25, 27, 29], ["Cherchez votre produit", "Commandez en un toucher", "Payez le vendeur directement", "Recevez votre colis"]),
    ("depart-vendre", "Votre boutique dans votre téléphone", "🏪", "app.html#inscription-vendeur", [18, 26, 28, 22], ["Photographiez votre produit", "Mettez votre prix", "Les acheteurs vous écrivent", "Inscription gratuite"]),
    ("depart-livreur", "Devenez livreur MAKCISS", "🛵", "livrer.html", [15, 29, 28, 27], ["Inscrivez-vous gratuitement", "Livrez près de chez vous", "Confirmez par photo", "Chaque livraison est suivie"]),
    ("depart-maxistv", "MAXIS TV : le marché en vidéo", "📺", "tv.html", [23, 24, 30, 28], ["Le marché du monde en vidéo", "Partout avec vous", "En famille", "Regardez, partagez, achetez"]),
    ("depart-fournisseurs", "Fournisseurs : trouvez des acheteurs", "🏭", "app.html#inscription-vendeur", [21, 20, 16, 17], ["Nos radars lisent les achats publics", "On trouve ceux qui vous concernent", "On vous met en relation", "Vous vendez en grande quantité"]),
]


def sujets_depart(deja):
    return [{"id": i, "type": "fonction", "titre": t, "icone": ic, "lien": l, "appel": "Inscription gratuite", "sous_titre": "Inscription gratuite",
             "legende": t + " — " + " · ".join(tx) + ". makcisscapital.com", "hashtags": "#MAKCISS #MAXISTV #commerce #entrepreneur #afrique #vendre #acheter",
             "textes": tx, "images": [U(n) for n in ims]} for i, t, ic, l, ims, tx in DEPART if i not in deja]


def main():
    SORTIE.mkdir(parents=True, exist_ok=True)
    index = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else []
    deja = {e["id"] for e in index}
    a_faire = (sujets_produits(deja) + sujets_kits(deja) + sujets_depart(deja))[:MAX_PAR_PASSAGE]
    faits = 0
    for s in a_faire:
        try:
            images = [telecharger_image(u) for u in s["images"]]
            nom = re.sub(r"[^a-z0-9-]", "", s["id"].lower())[:60]
            monter(images, s["textes"], s["titre"], s["appel"], SORTIE / f"{nom}.mp4", SORTIE / f"{nom}.jpg", s["sous_titre"])
            entree = {k: s[k] for k in ("id", "type", "titre", "icone", "lien", "legende", "hashtags") if k in s}
            entree.update({"video": f"tv/ia/{nom}.mp4", "image": f"tv/ia/{nom}.jpg", "duree": round(len(images) * DUREE_SCENE + DUREE_FIN, 1),
                           "produit_id": s.get("produit_id"), "cree": maintenant()})
            index.insert(0, entree)
            faits += 1
            print("monté :", s["id"])
        except Exception as e:
            print("échec", s["id"], ":", e)
    # On garde les 30 dernières : les plus anciennes sont soit publiées (copie dans MAXIS TV), soit dépassées.
    for vieux in index[GARDER:]:
        for cle in ("video", "image"):
            (RACINE / vieux[cle]).unlink(missing_ok=True)
    index = index[:GARDER]
    INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{faits} vidéo(s) montée(s), {len(index)} prête(s)")


if __name__ == "__main__":
    main()
