"""Agent Présentateurs : fabrique avec HeyGen les petits clips réutilisables de Clara et Mac.

Chaque clip n'est payé qu'une fois : s'il existe, ou s'il a déjà été commandé, rien n'est recommandé.
Un seul nouveau clip par passage. La clé vient du secret HEYGEN_API_KEY et n'est jamais écrite.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://api.heygen.com"
CONFIG = Path("data/presentateurs.json")
RAPPORT = Path("data/presentateurs-rapport.json")
SORTIE = Path("tv/presentateurs")


def appel(chemin, corps=None):
    req = urllib.request.Request(API + chemin, data=json.dumps(corps).encode() if corps else None,
                                 headers={"x-api-key": os.environ["HEYGEN_API_KEY"].strip(), "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "MAKCISS-presentateurs"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return json.loads(r.read()).get("data")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HeyGen {e.code} sur {chemin.split('?')[0]} : {e.read().decode(errors='replace')[:400]}") from None


def solde():
    moi = appel("/v3/users/me") or {}
    return (moi.get("wallet") or {}).get("remaining_balance")


def voix_pour(clip):
    q = urllib.parse.urlencode({"type": "public", "language": clip["langue"], "gender": clip["genre"], "limit": 50})
    liste = appel("/v3/voices?" + q)
    liste = liste if isinstance(liste, list) else (liste or {}).get("voices", [])
    bonnes = [v for v in liste if clip["langue"].lower() in str(v.get("language", "")).lower() and str(v.get("gender", "")).lower() == clip["genre"]]
    if not bonnes:
        raise RuntimeError("aucune voix trouvée pour " + clip["langue"])
    return bonnes[0]


def fabriquer(clip, moteur, etat):
    fichier = SORTIE / f"{clip['id']}.mp4"
    if not etat.get("video_id"):
        look = appel("/v3/avatars/looks/" + urllib.parse.quote(clip["avatar"])) or {}
        moteurs = look.get("supported_api_engines") or []
        etat["moteurs_possibles"] = moteurs
        if moteur not in moteurs:
            raise RuntimeError(f"le moteur {moteur} n'est pas proposé pour ce présentateur")
        voix = voix_pour(clip)
        etat["voix"] = voix.get("name")
        cree = appel("/v3/videos", {"type": "avatar", "avatar_id": clip["avatar"], "title": clip["id"], "script": clip["texte"], "voice_id": voix["voice_id"],
                                    "engine": {"type": moteur}, "resolution": "1080p", "aspect_ratio": "9:16", "background": {"type": "color", "value": "#FFFFFF"}})
        etat["video_id"] = cree["video_id"]
    for _ in range(90):
        v = appel("/v3/videos/" + etat["video_id"]) or {}
        if v.get("status") == "completed":
            with urllib.request.urlopen(v["video_url"], timeout=200) as r:
                fichier.write_bytes(r.read())
            etat.update(statut="prêt", duree=v.get("duration"), fichier=str(fichier))
            return
        if v.get("status") == "failed":
            raise RuntimeError("fabrication refusée : " + str(v.get("failure_message") or v.get("failure_code")))
        time.sleep(10)
    etat["statut"] = "en cours"


def main():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    rapport = json.loads(RAPPORT.read_text(encoding="utf-8")) if RAPPORT.exists() else {"clips": {}}
    SORTIE.mkdir(parents=True, exist_ok=True)
    try:
        rapport.pop("erreur", None)
        rapport["solde_avant"] = solde()
        for clip in config["clips"]:
            if (SORTIE / f"{clip['id']}.mp4").exists():
                continue
            etat = rapport["clips"].setdefault(clip["id"], {})
            if etat.get("statut") == "échec":          # pas de nouvel achat sans correction
                continue
            if not etat.get("video_id") and not (rapport["solde_avant"] or 0) >= 1:
                raise RuntimeError("solde inférieur à 1 $ ou illisible : rien n'est commandé")
            try:
                etat.pop("erreur", None)
                fabriquer(clip, config["moteur"], etat)
            except Exception as e:
                etat["erreur"] = str(e)[:500]
                if "fabrication refusée" in etat["erreur"]:
                    etat["statut"] = "échec"
            break                                       # un seul clip par passage
        rapport["solde_apres"] = solde()
    except Exception as e:
        rapport["erreur"] = str(e)[:500]
    RAPPORT.write_text(json.dumps(rapport, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(rapport, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
