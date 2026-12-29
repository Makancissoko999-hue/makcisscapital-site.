"""Garde le site sous la limite de l'hébergeur (GitHub Pages : 1 Go).

Au-dessus, l'hébergeur annonce « réussi » mais makcisscapital.com reste sur l'ancienne version (panne du 29/12/2026).
  python scripts/alleger.py videos   compresse les vidéos nouvelles ou changées de tv/ia (même taille d'image, son en 96 kb/s)
  python scripts/alleger.py poids    affiche le poids du site, et refuse au-dessus de 950 Mo
"""
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LIMITE = 950  # Mo : 50 Mo de marge


def git(*a):
    return [n for n in subprocess.run(["git", a[0], "-z", *a[1:]], cwd=RACINE, capture_output=True, check=True).stdout.decode().split("\0") if n]


def ffmpeg(*a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True, stdin=subprocess.DEVNULL, timeout=900)


def compresser(video):
    son, v2, s2 = video.with_suffix(".m4a"), video.with_suffix(".leger.mp4"), video.with_suffix(".leger.m4a")
    try:
        ffmpeg("-i", son if son.exists() else video, "-vn", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", s2)
        ffmpeg("-i", video, "-i", s2, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "28",
               "-pix_fmt", "yuv420p", "-g", "60", "-c:a", "copy", "-movflags", "+faststart", v2)
        if v2.stat().st_size < video.stat().st_size:  # sinon, l'original est déjà léger : on le garde
            v2.replace(video)
            if son.exists():
                s2.replace(son)
    finally:
        v2.unlink(missing_ok=True)
        s2.unlink(missing_ok=True)


def main():
    if sys.argv[1:] == ["videos"]:
        noms = set(git("ls-files", "-o", "--", "tv/ia")) | set(git("diff", "--name-only", "--diff-filter=AM", "HEAD", "--", "tv/ia"))
        for n in sorted(noms):
            if n.endswith(".mp4"):
                compresser(RACINE / n)
                print("allégée :", n)
    poids = sum((RACINE / n).stat().st_size for n in set(git("ls-files", "-c") + git("ls-files", "-o", "--exclude-standard", "--", "tv", "data", "assets")) if (RACINE / n).is_file()) / 1e6
    print(f"Poids du site : {poids:.0f} Mo (limite {LIMITE})")
    if poids > LIMITE:
        sys.exit("Trop lourd : l'hébergeur ne mettrait plus le site à jour. Rien n'est publié.")


main()
