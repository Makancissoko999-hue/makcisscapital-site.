"""Premier essai : une publicité présentée, avec un vrai produit de MAKCISS."""
import json
import os
import sys
import urllib.parse
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import monter as M  # noqa: E402

E = json.loads((ICI / "essai.json").read_text(encoding="utf-8"))
if os.environ.get("SANS_IA"):                                                # contrôle du montage sans calcul du visage
    def faire_parler(image, son, sortie, graine=0, crop=2.3):
        import soundfile
        M.ff("-loop", "1", "-i", image, "-t", soundfile.info(str(son)).duration, "-r", 25, "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", sortie)
else:
    from parler import faire_parler
if E.get("photos_locales"):
    photos = [M.Image.open(p).convert("RGB") for p in E["photos_locales"]]
else:
    p = M.U.lire_sb("produits?select=photos&id=eq." + E["produit"])[0]
    photos = M.U.photos_propres([M.U.telecharger_image(M.U.SB + "/storage/v1/object/public/produits/" + urllib.parse.quote(x)) for x in p["photos"][:6]])
s = {**E, "visage": ICI / "visages" / E["visage"], "photos": photos, "musique": str(ICI / "musiques" / E["musique"]) if E.get("musique") and (ICI / "musiques" / E["musique"]).exists() else None}
(ICI / "resultats").mkdir(exist_ok=True)
print("durée", M.monter(s, ICI / "resultats" / f"{E['nom_fichier']}.mp4", faire_parler))
