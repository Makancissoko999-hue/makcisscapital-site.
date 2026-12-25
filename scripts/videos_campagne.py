"""Vidéos de publicité : un sujet par jour, la même vidéo en trois versions (français, espagnol, anglais).

Les textes sont dans data/campagne-videos.json, les vrais écrans du site dans tv/ecrans/campagne.
Une seule langue par vidéo. Résultat : tv/marque/<sujet>-<langue>.mp4. Une vidéo n'est refaite que si son texte change.
"""
import hashlib
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import usine_videos as u  # noqa: E402

LISTE = u.RACINE / "data" / "campagne-videos.json"
ETAT = u.RACINE / "data" / "campagne-videos-etat.json"
ECRANS = u.ECRANS / "campagne"
SORTIE = u.RACINE / "tv" / "marque"
u.MOTS["en"] = {"fin": "See you at makciss capital dot com.", "ia": "AI-generated voice", "ill": "Illustration", "source": "Source: "}
u.VOIX_PUB["en"] = ("af_heart", "en-us", 1.0)
u.VOIX_PUB["es"] = ("ef_dora", "es", 1.0)
u.VOIX_PUB["fr"] = ("ff_siwis", "fr-fr", 1.04)


def fiche(sujet, lg):
    return {"langue": lg, "type": "pub", "titre": sujet["titre"][lg], "appel": sujet["appel"][lg], "etiquette": sujet["etiquette"][lg],
            "scenes": [{"genre": "ecran", "ecran": f"{lg}-{s['ecran']}.jpg", "texte": s["texte"][lg], "dit": s["dit"][lg], **({"sur": s["sur"][lg]} if "sur" in s else {})} for s in sujet["scenes"]]}


def main():
    etat = json.loads(ETAT.read_text(encoding="utf-8")) if ETAT.exists() else {}
    SORTIE.mkdir(parents=True, exist_ok=True)
    for sujet in json.loads(LISTE.read_text(encoding="utf-8"))["sujets"]:
        for lg in ("fr", "es", "en"):
            nom = f"{sujet['id']}-{lg}"
            f = fiche(sujet, lg)
            empreinte = hashlib.sha256(json.dumps(f, sort_keys=True).encode() + b"".join((ECRANS / x["ecran"]).read_bytes() for x in f["scenes"])).hexdigest()[:16]
            video, poster = SORTIE / f"{nom}.mp4", SORTIE / f"{nom}.jpg"
            if etat.get(nom) == empreinte and video.exists():
                continue
            for s in f["scenes"]:
                s["image"] = Image.open(ECRANS / s["ecran"]).convert("RGB")
            with tempfile.TemporaryDirectory() as d:
                duree = u.monter(f, video, Path(d) / "son.m4a", poster)
            etat[nom] = empreinte
            ETAT.write_text(json.dumps(etat, indent=1, sort_keys=True) + "\n", encoding="utf-8")
            print(f"{nom} : {duree} s", flush=True)


if __name__ == "__main__":
    main()
