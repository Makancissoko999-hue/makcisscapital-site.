"""Dépose le travail des agents dans l'espace privé (Supabase).

Lit les fichiers produits pendant ce passage (jamais publiés sur le site)
et les envoie dans les tables privées, lisibles par le fondateur seul.
Nécessite les secrets GitHub SUPABASE_URL et SUPABASE_SERVICE_KEY.
"""
import json
import os
import sys
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
CLE = os.environ.get("SUPABASE_SERVICE_KEY", "")


def envoyer(table, lignes, conflit):
    if not lignes:
        return 0
    req = urllib.request.Request(
        f"{URL}/rest/v1/{table}?on_conflict={conflit}",
        data=json.dumps(lignes).encode(),
        headers={"apikey": CLE, "Authorization": f"Bearer {CLE}", "Content-Type": "application/json",
                 "Prefer": "resolution=merge-duplicates,return=minimal"},
        method="POST")
    with urllib.request.urlopen(req, timeout=60):
        return len(lignes)


def lire(nom):
    f = DATA / nom
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def main():
    if not URL or not CLE:
        print("Clé serveur absente : rien n'est envoyé (les résultats restent privés et non publiés).")
        return 0
    agents = []
    r = lire("radar.json")
    if r:
        envoyer("prive_radar", [{"id": "ted-" + a["numero"], "zone": "Europe", "titre": a["titre"], "acheteur": a["acheteur"],
                                 "pays": a["pays"], "publie": a["publie"] or None, "date_limite": a["date_limite"] or None,
                                 "lien": a["lien"]} for a in r.get("appels", [])], "id")
        agents.append({"nom": "Radar Europe", "statut": r.get("statut"), "resultat": f"{len(r.get('appels', []))} appels",
                       "dernier_succes": r.get("mis_a_jour"), "dernier_passage": r.get("essai") or r.get("mis_a_jour")})
    m = lire("radar_monde.json")
    if m:
        envoyer("prive_radar", [{"id": "bm-" + a["id"], "zone": "Monde", "titre": a["titre"], "acheteur": a.get("projet"),
                                 "pays": a["pays"], "categorie": a.get("categorie"), "publie": a["publie"] or None,
                                 "date_limite": a["date_limite"] or None, "lien": a["lien"]} for a in m.get("avis", [])], "id")
        agents.append({"nom": "Radar Monde", "statut": m.get("statut"), "resultat": f"{len(m.get('avis', []))} avis",
                       "dernier_succes": m.get("mis_a_jour"), "dernier_passage": m.get("essai")})
    n = lire("actualites.json")
    if n:
        envoyer("prive_actualites", [{"lien": a["lien"], "titre": a["titre"], "source": a["source"], "publie": a["date"] or None}
                                     for a in n.get("articles", [])], "lien")
        agents.append({"nom": "Actualités", "statut": n.get("statut"), "resultat": f"{len(n.get('articles', []))} titres",
                       "dernier_succes": n.get("mis_a_jour"), "dernier_passage": n.get("essai")})
    envoyer("prive_agents", agents, "nom")
    print("Envoyé dans l'espace privé :", [a["nom"] for a in agents])
    return 0


if __name__ == "__main__":
    sys.exit(main())
