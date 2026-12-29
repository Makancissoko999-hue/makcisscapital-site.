"""Rapporte vite, pour chaque idée, jusqu'à 9 photos libres possibles (CC0, domaine public) en petit format, avec leur source. Le choix se fait ensuite. Usage : candidats.py SORTIE"""
import io, json, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps
sys.path.insert(0, str(Path(__file__).resolve().parent)); from lire_idees import metiers; from photos import commons, openverse, lire


FIN = time.time() + 17 * 60; OV = {'muet': 0}


def une(idee, so):
    if time.time() > FIN: return []
    bonnes, deja, q0 = [], set(), idee["photo"]; m = q0.split()
    for q in [q0] + ([" ".join(m[:2])] if len(m) > 2 else []) + ([m[-1]] if len(m) > 1 else []):
        for nf, f in enumerate((lambda: commons(q), lambda: openverse(q, "&source=stocksnap"), lambda: openverse(q, "&source=rawpixel&category=photograph"), lambda: openverse(q, "&category=photograph&size=large"))):
            if len(bonnes) >= 9: break
            if time.time() > FIN: break
            ov = nf > 0
            if ov and (OV["muet"] > 5 or len(bonnes) >= 5): continue
            try: L = list(f())
            except Exception as x: L = []; OV["muet"] += ov; print("muet", nf, type(x).__name__, getattr(x, "code", ""), flush=True); time.sleep(2)
            n = 0
            for r in L:
                if len(bonnes) >= 9 or n >= (6 if nf == 0 else 4): break
                if r["id"] in deja or (r["l"] and r["h"] and (min(r["l"], r["h"]) < 900 or max(r["l"], r["h"]) / min(r["l"], r["h"]) > 1.9)): continue
                deja.add(r["id"])
                try: im = ImageOps.exif_transpose(Image.open(io.BytesIO(lire(r["url"], 20)))).convert("RGB")
                except Exception: continue
                if min(im.size) < 850: continue
                if min(im.size) > 1200: im = im.resize([round(c * 1200 / min(im.size)) for c in im.size], Image.LANCZOS)
                k = f"{idee['cle']}-{len(bonnes)}"; im.save(so / f"{k}.jpg", quality=82, optimize=True, progressive=True); n += 1
                bonnes.append(dict(k=k, taille=im.size, licence=r["licence"], auteur=r["auteur"], source=r["page"], titre=r["titre"]))
    print(idee["cle"], len(bonnes), flush=True); return bonnes


if __name__ == "__main__":
    so = Path(sys.argv[1]); so.mkdir(parents=True, exist_ok=True); I = [i for m in metiers() for i in m["idees"]]
    if len(sys.argv) > 2: I = [i for n, i in enumerate(I) if n % 4 == int(sys.argv[2])]
    with ThreadPoolExecutor(5) as ex: T = list(ex.map(lambda i: une(i, so), I))
    (so / f"index-{sys.argv[2] if len(sys.argv) > 2 else 'x'}.json").write_text(json.dumps([x for t in T for x in t], ensure_ascii=False), "utf8")
