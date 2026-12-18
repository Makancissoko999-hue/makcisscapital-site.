"""MAKCISS CAPITAL : les agents qui tournent 24 h/24 sur l'ordinateur du fondateur.

Toutes les 3 heures, chaque agent fait UNE seule mission, sans parler aux autres :
  - Radar Europe   : appels d'offres publics européens (TED)
  - Radar Monde    : avis d'achat ouverts de la Banque mondiale
  - Actualités     : actualités économiques (ONU Info Afrique, OMC)
Puis le dépôt envoie leurs résultats dans l'espace privé (onglet « Privé » de l'application).

Aucun agent ne paie, ne signe, ne publie ni ne contacte personne : il cherche et il dépose.
Le fondateur décide.

Lancer :  python agents/lancer.py            (tourne sans fin)
          python agents/lancer.py --une-fois (un seul passage, pour tester)
"""
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
JOURNAL = RACINE / "agents" / "journal.txt"
INTERVALLE = 3 * 3600
MISSIONS = [
    ("Radar Europe", "scripts/radar_ted.py"),
    ("Radar Monde", "scripts/radar_monde.py"),
    ("Actualités", "scripts/actualites.py"),
    ("Dépôt dans l'espace privé", "scripts/vers_supabase.py"),
]


def noter(texte):
    ligne = f"{datetime.now():%Y-%m-%d %H:%M:%S}  {texte}"
    print(ligne, flush=True)
    lignes = JOURNAL.read_text(encoding="utf-8").splitlines() if JOURNAL.exists() else []
    JOURNAL.write_text("\n".join((lignes + [ligne])[-2000:]) + "\n", encoding="utf-8")


def passage():
    for nom, script in MISSIONS:
        try:
            r = subprocess.run([sys.executable, str(RACINE / script)], cwd=RACINE, capture_output=True, text=True,
                               timeout=1800, encoding="utf-8", errors="replace")
            fin = (r.stdout.strip().splitlines() or [""])[-1]
            if r.returncode == 0 and "echec" not in fin.lower().replace("é", "e"):
                noter(f"OK     {nom} : {fin}")
            elif r.returncode == 0:
                noter(f"ATTENTION {nom} : {fin[:300]}")
            else:
                noter(f"ÉCHEC  {nom} : {(r.stderr.strip().splitlines() or ['erreur inconnue'])[-1]}")
        except subprocess.TimeoutExpired:
            noter(f"ÉCHEC  {nom} : trop long (plus de 30 minutes), arrêté")
        except Exception as e:  # un agent qui tombe ne fait jamais tomber les autres
            noter(f"ÉCHEC  {nom} : {e}")


def main():
    if not (RACINE / "agents" / "cle.txt").exists():
        noter("ATTENTION : pas de fichier agents/cle.txt. Les agents chercheront mais ne pourront rien déposer dans l'espace privé.")
    if "--une-fois" in sys.argv:
        passage()
        return
    noter("Démarrage des agents MAKCISS CAPITAL (un passage toutes les 3 heures). Fermez cette fenêtre pour les arrêter.")
    while True:
        passage()
        noter("Prochain passage dans 3 heures.")
        time.sleep(INTERVALLE)


if __name__ == "__main__":
    main()
