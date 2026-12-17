"""Outils partagés par les agents (lecture réseau, écriture sûre)."""
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
AGENT_UA = "MAKCISS-CAPITAL-agent/1.0 (+https://makcisscapital.com)"


def maintenant():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def lire(url, donnees=None, timeout=60, accept="*/*"):
    entetes = {"User-Agent": AGENT_UA, "Accept": accept}
    corps = None
    if donnees is not None:
        corps = json.dumps(donnees).encode()
        entetes["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=corps, headers=entetes, method="POST" if corps else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as rep:
        return rep.read()


def ancien(nom):
    f = DATA / nom
    if f.exists():
        try:
            return json.loads(f.read_text(encoding="utf-8"))
        except ValueError:
            pass
    return {}


def ecrire(nom, contenu):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / nom).write_text(json.dumps(contenu, ensure_ascii=False, indent=1), encoding="utf-8")
