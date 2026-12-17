"""Agent Actualités de MAKCISS CAPITAL.

Mission unique : relever les derniers titres de sources officielles sur le
commerce et le développement, avec la source, la date et le lien d'origine.
Il ne réécrit rien, ne résume rien, ne publie rien d'autre.
"""
import re
import sys
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

from commun import ancien, ecrire, lire, maintenant

SOURCES = [
    ("ONU Info — Développement économique", "https://news.un.org/feed/subscribe/fr/news/topic/economic-development/feed/rss.xml"),
    ("ONU Info — Afrique", "https://news.un.org/feed/subscribe/fr/news/region/africa/feed/rss.xml"),
    ("Organisation mondiale du commerce", "https://www.wto.org/library/rss/latest_news_e.xml"),
    ("FAO — Actualités", "https://www.fao.org/newsroom/rss/fr/"),
]
PAR_SOURCE = 8


def texte(el, *noms):
    for nom in noms:
        t = el.find(nom)
        if t is not None and (t.text or "").strip():
            return t.text.strip()
        for enfant in el:
            if enfant.tag.split("}")[-1] == nom and (enfant.text or "").strip():
                return enfant.text.strip()
    return ""


def date_iso(brut):
    if not brut:
        return ""
    try:
        return parsedate_to_datetime(brut).strftime("%Y-%m-%dT%H:%M:%SZ")
    except (TypeError, ValueError):
        m = re.match(r"\d{4}-\d{2}-\d{2}", brut)
        return m.group(0) if m else ""


def lire_flux(nom, url):
    racine = ET.fromstring(lire(url, accept="application/rss+xml, application/xml, text/xml"))
    elements = racine.findall(".//item") or [e for e in racine.iter() if e.tag.endswith("entry")]
    sortie = []
    for it in elements[:PAR_SOURCE]:
        titre = re.sub(r"\s+", " ", texte(it, "title"))
        lien = texte(it, "link")
        if not lien:
            for enfant in it:
                if enfant.tag.endswith("link") and enfant.get("href"):
                    lien = enfant.get("href")
                    break
        if titre and lien.startswith("http"):
            sortie.append({
                "titre": titre[:220],
                "lien": lien,
                "source": nom,
                "date": date_iso(texte(it, "pubDate", "published", "updated", "date")),
            })
    return sortie


def main():
    precedent = ancien("actualites.json")
    articles, sources = [], []
    for nom, url in SOURCES:
        try:
            lot = lire_flux(nom, url)
            articles += lot
            sources.append({"nom": nom, "statut": "ok", "articles": len(lot)})
        except Exception as e:
            sources.append({"nom": nom, "statut": "echec", "erreur": str(e)[:160]})
    articles.sort(key=lambda a: a["date"], reverse=True)
    ok = any(s["statut"] == "ok" for s in sources)
    resultat = {
        "agent": "Actualités",
        "statut": "ok" if ok else "echec",
        "mis_a_jour": maintenant() if ok else precedent.get("mis_a_jour"),
        "essai": maintenant(),
        "sources": sources,
        "articles": articles if ok else precedent.get("articles", []),
    }
    ecrire("actualites.json", resultat)
    print(resultat["statut"], len(resultat["articles"]), sources)
    return 0


if __name__ == "__main__":
    sys.exit(main())
