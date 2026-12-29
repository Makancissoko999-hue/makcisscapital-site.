"""Lit idees.txt : les métiers, et pour chacun ses 10 idées en trois langues."""
from pathlib import Path
ANGLES = ["vedette", "question", "conseil", "sourire", "nouveau", "rendezvous", "cadeau", "geste", "aujourdhui", "ambiance"]


def metiers():
    M = []
    for l in (Path(__file__).resolve().parent / "idees.txt").read_text("utf8").splitlines():
        l = l.strip()
        if not l or l[0] == "#": continue
        p = [x.strip() for x in l.lstrip("= ").split(" ; ")]
        if l[0] == "=": M.append(dict(cle=p[0], noms=dict(fr=p[1], es=p[2], en=p[3]), enseigne=p[4], idees=[])); continue
        n = len(M[-1]["idees"]); t = {g: x.split(" / ") for g, x in zip(("fr", "es", "en"), p[2:])}
        M[-1]["idees"].append(dict(cle=f"{M[-1]['cle']}-{n + 1:02d}", angle=ANGLES[n % 10], photo=p[0], prix=p[1], t=t))
    return M
