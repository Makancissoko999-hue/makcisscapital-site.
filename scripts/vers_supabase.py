"""Dépose le travail des agents dans l'espace privé (Supabase).

Lit les fichiers produits pendant ce passage (jamais publiés sur le site)
et les envoie dans les tables privées, lisibles par le fondateur seul.

Il faut une « clé agent », créée par le fondateur dans l'application (Privé > Agents).
Elle se donne par la variable d'environnement MAKCISS_CLE_AGENT
(secret GitHub du même nom, ou fichier agents/cle.txt sur l'ordinateur).
Cette clé permet seulement de DÉPOSER, dans les missions cochées à sa création (Radar, Actualités, Académie),
pendant 90 jours : elle ne peut rien lire ni rien effacer.
"""
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DATA = RACINE / "data"
# Adresse et clé publique du projet (publiques par nature : ce sont celles du site).
URL = os.environ.get("SUPABASE_URL", "https://enwpmycfpbuavyvihiov.supabase.co").rstrip("/")
CLE_PUBLIQUE = os.environ.get("SUPABASE_CLE_PUBLIQUE", "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei")


def cle_agent():
    cle = os.environ.get("MAKCISS_CLE_AGENT", "").strip()
    fichier = RACINE / "agents" / "cle.txt"
    if not cle and fichier.exists():
        cle = fichier.read_text(encoding="utf-8").strip()
    return cle


def deposer(cle, table, lignes):
    total = 0
    for i in range(0, len(lignes), 500):
        req = urllib.request.Request(
            f"{URL}/rest/v1/rpc/agent_deposer",
            data=json.dumps({"p_cle": cle, "p_table": table, "p_lignes": lignes[i:i + 500]}).encode(),
            headers={"apikey": CLE_PUBLIQUE, "Authorization": f"Bearer {CLE_PUBLIQUE}", "Content-Type": "application/json"},
            method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as rep:
                total += int(json.loads(rep.read() or b"0") or 0)
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"{table} : {e.code} {e.read().decode(errors='replace')[:300]}") from None
    return total


def lire(nom):
    f = DATA / nom
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def main():
    cle = cle_agent()
    if not cle:
        print("Clé agent absente : rien n'est envoyé (les résultats restent privés et non publiés).")
        return 0
    agents = []
    r = lire("radar.json")
    if r:
        n = deposer(cle, "prive_radar", [{"id": "ted-" + a["numero"], "zone": "Europe", "titre": a["titre"], "acheteur": a["acheteur"],
                                          "pays": a["pays"], "publie": a["publie"] or None, "date_limite": a["date_limite"] or None,
                                          "lien": a["lien"]} for a in r.get("appels", [])])
        agents.append({"nom": "Radar Europe", "statut": r.get("statut") or "ok", "resultat": f"{n} appels d'offres déposés",
                       "dernier_succes": r.get("mis_a_jour"), "dernier_passage": r.get("essai") or r.get("mis_a_jour")})
    m = lire("radar_monde.json")
    if m:
        n = deposer(cle, "prive_radar", [{"id": "bm-" + a["id"], "zone": "Monde", "titre": a["titre"], "acheteur": a.get("projet"),
                                          "pays": a["pays"], "categorie": a.get("categorie"), "publie": a["publie"] or None,
                                          "date_limite": a["date_limite"] or None, "lien": a["lien"]} for a in m.get("avis", [])])
        agents.append({"nom": "Radar Monde", "statut": m.get("statut") or "ok", "resultat": f"{n} avis déposés",
                       "dernier_succes": m.get("mis_a_jour"), "dernier_passage": m.get("essai") or m.get("mis_a_jour")})
    a = lire("actualites.json")
    if a:
        n = deposer(cle, "prive_actualites", [{"lien": x["lien"], "titre": x["titre"], "source": x["source"], "publie": x["date"] or None}
                                              for x in a.get("articles", [])])
        agents.append({"nom": "Veille", "statut": a.get("statut") or "ok", "resultat": f"{n} titres déposés",
                       "dernier_succes": a.get("mis_a_jour"), "dernier_passage": a.get("essai") or a.get("mis_a_jour")})
    if agents:
        deposer(cle, "prive_agents", agents)
    print("Envoyé dans l'espace privé :", [x["nom"] + " (" + x["resultat"] + ")" for x in agents])
    return 0


if __name__ == "__main__":
    sys.exit(main())
