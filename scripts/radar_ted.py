"""Agent Radar de MAKCISS CAPITAL.

Mission unique : lire les appels d'achat publics de fournitures publiés au
Journal officiel de l'UE (TED) et les écrire dans data/radar.json.
Il ne contacte personne, ne publie rien d'autre et ne dépense rien.
Source : TED - Tenders Electronic Daily, (c) Union européenne, https://ted.europa.eu
"""
import json
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

API = "https://api.ted.europa.eu/v3/notices/search"
OUT = Path(__file__).resolve().parent.parent / "data" / "radar.json"
JOURS = 7
MAX = 250
LANGUES = ("fra", "eng", "spa")

FIELDS = [
    "publication-number",
    "publication-date",
    "notice-title",
    "buyer-name",
    "buyer-country",
    "deadline-receipt-tender-date-lot",
]


def premier_texte(valeur):
    """TED renvoie des textes multilingues ou des listes : on garde une chaîne."""
    if valeur is None:
        return ""
    if isinstance(valeur, str):
        return valeur
    if isinstance(valeur, list):
        return premier_texte(valeur[0]) if valeur else ""
    if isinstance(valeur, dict):
        for langue in LANGUES:
            if valeur.get(langue):
                return premier_texte(valeur[langue])
        for v in valeur.values():
            texte = premier_texte(v)
            if texte:
                return texte
    return str(valeur)


def chercher():
    depuis = (date.today() - timedelta(days=JOURS)).strftime("%Y%m%d")
    requete = (
        "contract-nature IN (supplies) AND form-type=competition "
        f"AND publication-date>={depuis} SORT BY publication-number DESC"
    )
    corps = {
        "query": requete,
        "fields": FIELDS,
        "limit": MAX,
        "page": 1,
        "scope": "ALL",
        "paginationMode": "PAGE_NUMBER",
    }
    req = urllib.request.Request(
        API,
        data=json.dumps(corps).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as rep:
        return requete, json.load(rep)


def main():
    maintenant = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    ancien = {}
    if OUT.exists():
        try:
            ancien = json.loads(OUT.read_text(encoding="utf-8"))
        except ValueError:
            ancien = {}

    try:
        requete, data = chercher()
    except Exception as erreur:  # on garde les anciens résultats, on signale l'échec
        ancien.update({"statut": "echec", "erreur": str(erreur)[:300], "essai": maintenant})
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(ancien, ensure_ascii=False, indent=1), encoding="utf-8")
        print("ECHEC:", erreur, file=sys.stderr)
        return 1

    appels = []
    for n in data.get("notices", []):
        numero = premier_texte(n.get("publication-number"))
        if not numero:
            continue
        appels.append({
            "numero": numero,
            "titre": premier_texte(n.get("notice-title"))[:220],
            "acheteur": premier_texte(n.get("buyer-name"))[:140],
            "pays": premier_texte(n.get("buyer-country")),
            "publie": premier_texte(n.get("publication-date"))[:10],
            "date_limite": premier_texte(n.get("deadline-receipt-tender-date-lot"))[:10],
            "lien": f"https://ted.europa.eu/fr/notice/-/detail/{numero}",
        })

    resultat = {
        "statut": "ok",
        "mis_a_jour": maintenant,
        "source": "TED - Tenders Electronic Daily, (c) Union européenne",
        "source_url": "https://ted.europa.eu",
        "periode_jours": JOURS,
        "total_trouve": data.get("totalNoticeCount"),
        "requete": requete,
        "appels": appels,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(resultat, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"OK: {len(appels)} appels écrits")
    return 0


if __name__ == "__main__":
    sys.exit(main())
