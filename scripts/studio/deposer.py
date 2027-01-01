"""Le Studio parle à la base : « faits » lit la mémoire, « deposer DOSSIER » envoie le carrousel fini."""
import json, os, sys, urllib.request
from pathlib import Path
U = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/studio"


def appel(url, corps=None, entetes=None, methode="POST"):
    r = urllib.request.Request(url, data=corps, headers={"User-Agent": "MAKCISS-studio", **(entetes or {})}, method=methode)
    try: return urllib.request.urlopen(r, timeout=60).read()
    except urllib.error.HTTPError as e: raise SystemExit(f"Réponse {e.code} : {e.read()[:300].decode('utf8', 'replace')}")


def porte(corps):
    j = json.loads(appel(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=makciss-studio", entetes={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}, methode="GET"))["value"]
    return json.loads(appel(U, json.dumps(corps).encode(), {"Content-Type": "application/json", "x-github-identite": j}))


if sys.argv[1] == "faits":
    d = porte({"action": "faits"}); Path(os.environ["STUDIO_MEMOIRE"]).write_text(json.dumps(d), "utf8"); print("repos" if d["repos"] else "travail")
else:
    D = Path(sys.argv[2]); K = json.loads((D / "carrousel.json").read_text("utf8"))
    if K["fautes"]: raise SystemExit("Refusé par le contrôleur : " + " ; ".join(K["fautes"]))
    for l, noms in K["images"].items():
        P = porte({"action": "deposer", "n": len(noms)})["depots"]
        for n, p in zip(noms, P): appel(p["depot"], (D / n).read_bytes(), {"Content-Type": "image/jpeg"}, "PUT")
        print(porte({"action": "rendre", "carrousel": {**{k: K[k] for k in ("histoire", "metier", "style", "photos", "v")}, "langue": l, "legende": K["legendes"][l], "images": [p["url"] for p in P]}}))
