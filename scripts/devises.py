"""Agent Devises de MAKCISS CAPITAL.

Mission unique : relever les taux de référence quotidiens de la Banque centrale
européenne et ajouter le franc CFA (XOF), dont la parité avec l'euro est fixe.
"""
import sys
import xml.etree.ElementTree as ET

from commun import ancien, ecrire, lire, maintenant

BCE = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
XOF_PAR_EUR = 655.957  # parité fixe euro / franc CFA


def main():
    precedent = ancien("devises.json")
    try:
        racine = ET.fromstring(lire(BCE, accept="application/xml"))
        taux, jour = {"EUR": 1.0, "XOF": XOF_PAR_EUR, "XAF": XOF_PAR_EUR}, ""
        for cube in racine.iter():
            if cube.tag.endswith("Cube"):
                if cube.get("time"):
                    jour = cube.get("time")
                if cube.get("currency") and cube.get("rate"):
                    taux[cube.get("currency")] = float(cube.get("rate"))
        if len(taux) < 10:
            raise ValueError("réponse incomplète")
        resultat = {"agent": "Devises", "statut": "ok", "mis_a_jour": maintenant(), "essai": maintenant(),
                    "date_bce": jour, "base": "EUR", "taux": taux,
                    "source": "Banque centrale européenne, taux de référence ; XOF et XAF : parité fixe"}
    except Exception as e:
        resultat = dict(precedent, agent="Devises", statut="echec", erreur=str(e)[:200], essai=maintenant())
    ecrire("devises.json", resultat)
    print(resultat["statut"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
