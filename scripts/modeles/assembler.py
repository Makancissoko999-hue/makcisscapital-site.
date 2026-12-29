"""Range les photos choisies et écrit data/modeles.json. choix.json : {"idee": {"f": chemin, "x": 50, "y": 50, "source":..., "auteur":..., "licence":...}}. Usage : assembler.py choix.json"""
import json, sys
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(Path(__file__).resolve().parent)); from lire_idees import metiers; from teintes import teintes
C = json.loads(Path(sys.argv[1]).read_text("utf8")); D, S, vu = [], {}, {}
(R / "modeles").mkdir(exist_ok=True)
for m in metiers():
    L = []
    for i in m["idees"]:
        c = C.get(i["cle"])
        if not c: continue
        if c["f"] not in vu:
            im = Image.open(c["f"]).convert("RGB"); im.thumbnail((1700, 1700)); k = min(1, 1080 / min(im.size)); im = im.resize([round(x * k) for x in im.size], Image.LANCZOS)
            n = f"modeles/{i['cle']}.webp"; im.save(R / n, quality=78, method=6); p = im.copy(); p.thumbnail((560, 560)); p.save(R / f"modeles/{i['cle']}-p.webp", quality=72, method=6); vu[c["f"]] = (n, teintes(im)); S[n] = {k: c.get(k) for k in ("source", "auteur", "licence")}
        n, t = vu[c["f"]]; L.append(dict(cle=i["cle"], angle=i["angle"], prix=i["prix"], t=i["t"], photo=dict(f=n, x=c.get("x", 50), y=c.get("y", 50)), teintes=t))
    if len(L) >= 4: D.append(dict(cle=m["cle"], noms=m["noms"], enseigne=m["enseigne"], idees=L))
(R / "data/modeles.json").write_text(json.dumps(dict(metiers=D), ensure_ascii=False, separators=(",", ":")), "utf8"); (R / "data/modeles-photos.json").write_text(json.dumps(S, ensure_ascii=False, indent=0), "utf8")
print(len(D), "métiers", sum(len(m["idees"]) for m in D), "idées", len(vu), "photos")
