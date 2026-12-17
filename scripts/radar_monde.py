"""Agent Radar Monde de MAKCISS CAPITAL.

Mission unique : relever les avis d'achat publiés par la Banque mondiale pour
les projets qu'elle finance dans le monde (dont l'Afrique), avec le lien officiel.
"""
import json
import sys
import urllib.parse

from commun import ancien, ecrire, lire, maintenant

API = "https://search.worldbank.org/api/v2/procnotices"
CHAMPS_DEBUG = 40


def premier(d, *cles):
    for c in cles:
        v = d.get(c)
        if isinstance(v, list):
            v = v[0] if v else ""
        if v not in (None, ""):
            return str(v).strip()
    return ""


def main():
    precedent = ancien("radar_monde.json")
    params = {"format": "json", "rows": "120", "os": "0", "srt": "noticedate", "order": "desc", "apilang": "fr"}
    try:
        brut = json.loads(lire(API + "?" + urllib.parse.urlencode(params), accept="application/json"))
    except Exception as e:
        precedent.update({"agent": "Radar Monde", "statut": "echec", "erreur": str(e)[:300], "essai": maintenant()})
        ecrire("radar_monde.json", precedent)
        print("ECHEC", e)
        return 0

    notices = brut.get("procnotices") or brut.get("documents") or []
    if isinstance(notices, dict):
        notices = list(notices.values())
    avis = []
    for n in notices:
        if not isinstance(n, dict):
            continue
        ident = premier(n, "id")
        titre = premier(n, "bid_description", "project_name", "notice_text")
        if not ident or not titre:
            continue
        avis.append({
            "id": ident,
            "titre": titre[:220],
            "projet": premier(n, "project_name")[:160],
            "pays": premier(n, "project_ctry_name", "countryname"),
            "region": premier(n, "regionname"),
            "type": premier(n, "notice_type"),
            "categorie": premier(n, "procurement_group", "procurement_group_desc"),
            "publie": premier(n, "noticedate", "notice_posted_date")[:10],
            "date_limite": premier(n, "submission_deadline_date", "submission_date")[:10],
            "lien": premier(n, "url") or f"https://projects.worldbank.org/fr/projects-operations/procurement-detail/{ident}",
        })
    exemple = {k: (str(v)[:60]) for k, v in list(notices[0].items())[:CHAMPS_DEBUG]} if notices and isinstance(notices[0], dict) else {}
    resultat = {
        "agent": "Radar Monde",
        "statut": "ok" if avis else "echec",
        "mis_a_jour": maintenant() if avis else precedent.get("mis_a_jour"),
        "essai": maintenant(),
        "source": "Banque mondiale, avis de passation de marchés",
        "source_url": "https://projects.worldbank.org/fr/projects-operations/procurement",
        "total_trouve": brut.get("total"),
        "avis": avis or precedent.get("avis", []),
        "champs_source": exemple,
    }
    ecrire("radar_monde.json", resultat)
    print(resultat["statut"], len(avis))
    return 0


if __name__ == "__main__":
    sys.exit(main())
