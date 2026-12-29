"""Rapporte vite, pour chaque recherche de requetes.txt, jusqu'à 7 photos libres possibles (CC0, domaine public) en petit format, avec leur source. Le choix se fait ensuite. Usage : candidats.py SORTIE"""
import io, json, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps
sys.path.insert(0, str(Path(__file__).resolve().parent)); from photos import openverse, lire


FIN = time.time() + 17 * 60


VERROU = threading.Lock()


def cherche(q):
    """Une question à la fois : la bibliothèque demande de ne pas se presser. Un refus passager (429) attend, puis recommence."""
    for k in range(4):
        with VERROU:
            time.sleep(4)
            try: return [r for r in openverse(q, "&source=stocksnap") if r["l"]] or (time.sleep(3) or [r for r in openverse(q, "&category=photograph&size=large") if r["l"]])
            except Exception as x: c = getattr(x, "code", type(x).__name__)
        print("attend", q, c, flush=True); time.sleep(20 * (k + 1))
    return []


def une(t, so, deja):
    if time.time() > FIN: return []
    cle, q = t; bonnes = []
    for r in cherche(q):
        if len(bonnes) >= 7 or time.time() > FIN: break
        if (cle, r["id"]) in deja or min(r["l"], r["h"]) < 900 or max(r["l"], r["h"]) / min(r["l"], r["h"]) > 1.9: continue
        deja.add((cle, r["id"]))
        for k in range(3):
            try: im = ImageOps.exif_transpose(Image.open(io.BytesIO(lire(r["url"], 25)))).convert("RGB"); break
            except Exception as x: im = None; time.sleep(3 * (k + 1))
        if im is None: continue
        if min(im.size) > 1200: im = im.resize([round(c * 1200 / min(im.size)) for c in im.size], Image.LANCZOS)
        k = f"{cle}-{q.replace(' ', '_')}-{len(bonnes)}"; im.save(so / f"{k}.jpg", quality=82, optimize=True, progressive=True); bonnes.append(dict(k=k, taille=im.size, licence=r["licence"], auteur=r["auteur"], source=r["page"], titre=r["titre"]))
    print(cle, "|", q, len(bonnes), flush=True); return bonnes


if __name__ == "__main__":
    so = Path(sys.argv[1]); so.mkdir(parents=True, exist_ok=True); T = [(p[0], q) for l in (Path(__file__).resolve().parent / "requetes.txt").read_text("utf8").splitlines() if l.strip() for p in [l.split(" ; ")] for q in p[1:]]
    part = sys.argv[2] if len(sys.argv) > 2 else None; T = [t for n, t in enumerate(T) if part is None or n % 4 == int(part)]; deja = set()
    with ThreadPoolExecutor(4) as ex: L = list(ex.map(lambda t: une(t, so, deja), T))
    (so / f"index-{part or 'x'}.json").write_text(json.dumps([x for t in L for x in t], ensure_ascii=False), "utf8")
