"""Agent Rangement : repère les images et vidéos qui ne servent plus à rien, et les doublons.

Prudence, avant toute suppression :
  1. le fichier n'est cité nulle part dans le site, les scripts ni les réglages ;
  2. il est vu inutile à 3 passages séparés d'au moins 6 jours (soit au moins 12 jours) ;
  3. il n'est pas dans un dossier où les noms sont fabriqués par un programme, ou cités depuis la base de données.
Un fichier qui redevient utile est retiré de la liste. Tout fichier supprimé reste récupérable dans l'historique Git.
Au plus 20 fichiers par passage. Le rapport est dans data/rangement.json.
"""
import hashlib
import json
import subprocess
from datetime import date
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
RAPPORT = RACINE / "data" / "rangement.json"
MEDIAS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".m4a", ".mp3"}
TEXTES = {".html", ".js", ".mjs", ".css", ".json", ".py", ".ts", ".yml", ".yaml", ".xml", ".txt", ".md", ".sql", ".webmanifest", ""}
# Jamais supprimés : noms fabriqués par un programme ou cités par la base (publications programmées, application).
PROTEGES = ("assets/", "tv/ia/", "tv/marque/", "tv/ecrans/", "tv/presentateurs/", "p/", "marches/", "supabase/", "scripts/", ".github/", "favicon", "apple-touch-icon")
PASSAGES, ECART, MAXIMUM = 3, 6, 20


def fichiers():
    sortie = subprocess.run(["git", "ls-files", "-z"], cwd=RACINE, capture_output=True, check=True).stdout.decode()
    return [n for n in sortie.split("\0") if n and (RACINE / n).is_file()]


def main():
    tous = fichiers()
    textes = "\n".join((RACINE / n).read_text(encoding="utf-8", errors="ignore") for n in tous
                       if Path(n).suffix.lower() in TEXTES and n != "data/rangement.json")
    medias = [n for n in tous if Path(n).suffix.lower() in MEDIAS]
    ancien = json.loads(RAPPORT.read_text(encoding="utf-8")) if RAPPORT.exists() else {}
    suivis, aujourdhui = ancien.get("suivis", {}), date.today()
    # Cité par son nom, ou par son nom sans extension (certains programmes ajoutent l'extension)
    inutiles = [n for n in medias if not n.startswith(PROTEGES) and Path(n).name not in textes and Path(n).stem not in textes]

    nouveaux, supprimes = {}, []
    for n in inutiles:
        vus = suivis.get(n, [])
        if not vus or (aujourdhui - date.fromisoformat(vus[-1])).days >= ECART:
            vus = vus + [aujourdhui.isoformat()]
        if len(vus) >= PASSAGES and len(supprimes) < MAXIMUM:
            subprocess.run(["git", "rm", "-q", "--", n], cwd=RACINE, check=True)
            supprimes.append(n)
        else:
            nouveaux[n] = vus

    groupes = {}
    for n in medias:
        if n not in supprimes:
            groupes.setdefault(hashlib.sha256((RACINE / n).read_bytes()).hexdigest(), []).append(n)
    doublons = [g for g in groupes.values() if len(g) > 1]
    rapport = {"le": aujourdhui.isoformat(),
               "fichiers": len(medias) - len(supprimes),
               "taille_mo": round(sum((RACINE / n).stat().st_size for n in medias if n not in supprimes) / 1e6, 1),
               "suivis": nouveaux, "supprimes": supprimes, "doublons": doublons}
    RAPPORT.parent.mkdir(exist_ok=True)
    RAPPORT.write_text(json.dumps(rapport, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{rapport['fichiers']} fichiers, {rapport['taille_mo']} Mo, {len(nouveaux)} à surveiller, {len(supprimes)} supprimés, {len(doublons)} doublons")


if __name__ == "__main__":
    main()
