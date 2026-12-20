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


OUVERTS = ("Invitation for Bids", "Request for Expression of Interest", "Invitation for Prequalification", "General Procurement Notice")
CATEGORIES = {"GO": "Fournitures", "CW": "Travaux", "CS": "Conseil", "NC": "Autres services"}


def date_avis(brut):
    from datetime import datetime
    for fmt in ("%d-%b-%Y", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d"):
        try:
            return datetime.strptime(brut[:20], fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return brut[:10]


def main():
    precedent = ancien("radar_monde.json")
    params = {"format": "json", "rows": "500", "os": "0", "srt": "noticedate", "order": "desc", "apilang": "fr"}
    try:
        brut = json.loads(lire(API + "?" + urllib.parse.urlencode(params), accept="application/json"))
    except Exception as e:
        precedent.update({"agent": "Radar Monde", "statut": "echec", "erreur": str(e)[:300], "essai": maintenant()})
        ecrire("radar_monde.json", precedent)
        print("ECHEC", e, file=sys.stderr)
        return 1

    if not isinstance(brut, dict):
        precedent.update({"agent": "Radar Monde", "statut": "echec", "erreur": "Réponse Banque mondiale invalide", "essai": maintenant()})
        ecrire("radar_monde.json", precedent)
        print("ECHEC : réponse Banque mondiale invalide", file=sys.stderr)
        return 1

    notices = brut.get("procnotices") or brut.get("documents") or []
    if isinstance(notices, dict):
        notices = list(notices.values())
    avis = []
    for n in notices:
        if not isinstance(n, dict):
            continue
        ident = premier(n, "id")
        titre = premier(n, "bid_description", "project_name", "notice_text")
        if not ident or not titre or premier(n, "notice_type") not in OUVERTS:
            continue
        projet = premier(n, "project_name")
        pays = projet.split(":")[0].strip() if ":" in projet[:40] else ""
        if not pays:
            import re
            m = re.search(r"Country\s*:?\s*(?:</b>|</strong>)?\s*([^<]{2,60})", premier(n, "notice_text"))
            pays = m.group(1).strip() if m else ""
        avis.append({
            "id": ident,
            "titre": titre[:220],
            "projet": premier(n, "project_name")[:160],
            "pays": premier(n, "project_ctry_name", "countryname") or pays,
            "type": premier(n, "notice_type"),
            "categorie": CATEGORIES.get(premier(n, "procurement_group"), premier(n, "procurement_group")),
            "publie": date_avis(premier(n, "noticedate", "notice_posted_date")),
            "date_limite": premier(n, "submission_deadline_date", "submission_date")[:10],
            "lien": premier(n, "url") or f"https://projects.worldbank.org/fr/projects-operations/procurement-detail/{ident}",
        })
    resultat = {
        "agent": "Radar Monde",
        "statut": "ok" if avis else "echec",
        "mis_a_jour": maintenant() if avis else precedent.get("mis_a_jour"),
        "essai": maintenant(),
        "source": "Banque mondiale, avis de passation de marchés",
        "source_url": "https://projects.worldbank.org/fr/projects-operations/procurement",
        "total_trouve": brut.get("total"),
        "avis": avis or precedent.get("avis", []),
    }
    ecrire("radar_monde.json", resultat)
    print(resultat["statut"], len(avis))
    return 0 if avis else 1


if __name__ == "__main__":
    sys.exit(main())
