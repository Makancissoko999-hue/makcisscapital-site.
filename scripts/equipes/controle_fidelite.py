"""Contrôleur de « Clients qui reviennent » : rouvre chaque classeur fini, le fait recalculer, refait les comptes à part, sans lire une seule formule, et refuse la moindre différence.
Il abîme aussi une copie exprès (double, date fausse, trop de récompenses, vieille fiche, tampons) pour vérifier que le classeur le voit."""
import sys, os, math, json, tempfile, datetime as D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fidelite as S
from classeur import recalculer
from openpyxl import load_workbook

jour = lambda x: x.date() if hasattr(x, "date") else x
def compter(clients, visites, auj, g, tampons=False):
    """Les comptes, refaits à la main. clients : (nom, départ, accord) ; visites : (jour, n° client, montant, récompenses)."""
    P = []
    for n, (nom, depart, accord) in enumerate(clients):
        L = [v for v in visites if v[1] == n]; jours = [v[0] for v in L]; nb = len(L)
        gagne = nb if tampons else sum(math.floor(round((v[2] or 0) * g["taux"], 6)) for v in L); donnees = sum(v[3] or 0 for v in L); pts = depart + gagne - donnees * g["besoin"]
        rythme = max(1, math.floor((max(jours) - min(jours)).days / (nb - 1) + .5)) if nb >= 3 else g["rythme"]; depuis = (auj - max(jours)).days if L else None; tard = rythme * (1 + g["retard"])
        double = sum(c[0].lower() == nom.lower() for c in clients) > 1
        e = 0 if double or pts < 0 else 1 if not L else 2 if depuis > g["effacer"] else 3 if depuis > max(g["perdu"], tard) else 4 if depuis > tard else 5 if nb == 1 and not depart else 6
        P.append(dict(nom=nom, nb=nb, der=max(jours) if L else None, pre=min(jours) if L else None, depuis=depuis, rythme=rythme, depense=sum(v[2] or 0 for v in L), pts=pts, prets=max(0, pts // g["besoin"]), e=e, accord=accord, depart=depart))
    return P

def texte(t, p, g):
    if not p["accord"]: return t["non"]
    x = t["m2"] if p["prets"] else t["m1"]
    for mot, v in zip(t["mots"], (p["nom"], t["commerce"], str(g["besoin"] - p["pts"] % g["besoin"]), t["recompense"])): x = x.replace(mot, v)
    return x if "{" not in x else None

def controler(d, langues=None):
    fautes, faits = [], 0; pres = lambda a, b: isinstance(a, (int, float)) and not isinstance(a, bool) and abs(a - b) < 1e-6 * max(1, abs(b)); G = S.REG
    with tempfile.TemporaryDirectory() as tmp:
        for lg, t in S.T.items():
            if langues and lg not in langues: continue
            for rempli in (True, False):
                n = S.nom_fichier(lg, rempli); w = recalculer(os.path.join(d, n), tmp)
                def dire(ok, quoi):
                    nonlocal faits; faits += 1
                    if not ok: fautes.append(n + " : " + quoi)
                def sain(w, ou=""):
                    err = [f"{s.title}!{c.coordinate}" for s in w for l in s.iter_rows() for c in l if isinstance(c.value, str) and (c.value.startswith("#") or "Err:" in c.value)]; dire(not err, ou + "cases en erreur " + str(err[:4]))
                dire(w.sheetnames == t["feuilles"], "feuilles"); sain(w); De, Ta, Cl, Vi, Ra, Re, Si, Mi, Ai = w.worksheets
                if not rempli:
                    dire(all(Ta.cell(6, c).value in (0, None) for c in range(1, 7)), "le tableau de bord vide n’est pas à zéro"); dire(not any(Cl.cell(r, c).value for r in range(6, 506) for c in range(1, 15)), "un client dans le classeur vide"); dire(not any(Vi.cell(r, c).value for r in range(6, 5006) for c in range(1, 7)), "une visite dans le classeur vide")
                    dire(not any(s.cell(r, 2).value for s in (Ra, Re) for r in range(11, 108)), "une liste vide contient une ligne"); dire(not any(Mi.cell(r, c).value for r in range(6, 18) for c in range(1, 8)), "un mois dans le classeur vide"); continue
                clients = [(c[0], c[5], c[6]) for c in S.CLI]; V = S.visites(); P = compter(clients, V, S.JOUR, G); E = t["etats"]
                for k, p in enumerate(P):
                    r = 6 + k; dire(Cl.cell(r, 1).value == p["nom"], "nom ligne " + str(r)); dire(Cl.cell(r, 14).value == E[p["e"]], f"{p['nom']} état : {Cl.cell(r, 14).value} au lieu de {E[p['e']]}"); dire(jour(Cl.cell(r, 7).value) == p["der"], p["nom"] + " dernière visite")
                    for c, x in ((6, "nb"), (8, "depuis"), (9, "rythme"), (10, "depense"), (12, "pts"), (13, "prets")): dire(pres(Cl.cell(r, c).value, p[x]), f"{p['nom']} {x} : {Cl.cell(r, c).value} au lieu de {p[x]}")
                    dire(pres(Cl.cell(r, 11).value, p["depense"] / p["nb"]), p["nom"] + " panier"); dire(p["pts"] >= 0, p["nom"] + " : points négatifs dans l’exemple")
                dire(all(Vi.cell(6 + k, 5).value == "OK" for k in range(len(V))) and not Vi.cell(6 + len(V), 5).value, "contrôle des visites"); dire(all(Vi.cell(6 + k, 6).value == math.floor(v[2] * G["taux"]) for k, v in enumerate(V)), "points par visite")
                rap = sorted((p for p in P if p["e"] == 4), key=lambda p: -p["depense"]); pre = sorted((p for p in P if p["prets"] and p["e"] not in (0, 2)), key=lambda p: -p["pts"]); top = sorted(P, key=lambda p: -p["depense"])[:5]
                dire(len(rap) >= 3 and len(pre) >= 3 and len({p["e"] for p in P}) >= 4, "exemple trop pauvre : " + str([len(rap), len(pre), sorted({p["e"] for p in P})]))
                for s, L, r0, cm in ((Ra, rap, 8, 8), (Re, pre, 11, 7)):
                    dire([s.cell(r0 + k, 2).value or "" for k in range(len(L) + 1)] == [p["nom"] for p in L] + [""], s.title + " : ordre")
                    for k, p in enumerate(L): dire(s.cell(r0 + k, cm).value == texte(t, p, G), f"{s.title} message {p['nom']} : {s.cell(r0 + k, cm).value}")
                donner = sum(p["prets"] for p in pre)
                for c, x in enumerate((len(pre), donner, donner * G["cout"]), 1): dire(pres(Re.cell(6, c).value, x), "récompenses, chiffre " + str(c))
                venus = [p for p in P if p["nb"]]
                for c, x in enumerate((len(P), sum(1 for p in venus if p["depuis"] < 30), len(rap), len(pre), sum(1 for p in venus if p["nb"] > 1) / len(venus), 0), 1): dire(pres(Ta.cell(6, c).value, x), f"tableau de bord {t['tab'][c - 1]} : {Ta.cell(6, c).value} au lieu de {x}")
                dire([Ta.cell(18 + k, 1).value for k in range(5)] == [p["nom"] for p in top], "meilleurs clients"); dire([Ta.cell(10 + k, 1).value or "" for k in range(5)] == ([p["nom"] for p in rap] + [""] * 5)[:5], "à rappeler d’abord")
                for k in range(12):
                    m = k + 1; L = [v for v in V if v[0].month == m]; nv = sum(1 for p in venus if p["pre"].month == m and not p["depart"]); r = sum(v[3] or 0 for v in L); dire(jour(Mi.cell(6 + k, 1).value) == D.date(2026, m, 1), "mois " + str(m))
                    for c, x in ((2, len(L)), (3, sum(v[2] for v in L)), (4, nv), (5, len(L) - nv), (6, r), (7, r * G["cout"])): dire(pres(Mi.cell(6 + k, c).value, x), f"mois {m} colonne {c} : {Mi.cell(6 + k, c).value} au lieu de {x}")
                panier = sum(v[2] for v in V) / len(V)
                for j, (bes, cout) in enumerate([(G["besoin"], G["cout"])] + S.IDEES):
                    achat = bes / G["taux"]; ht = achat / (1 + t["tva"]); gain = ht * G["marge"]; avis = 2 if gain < cout else 1 if cout / gain > G["limite"] else 0; mini = next(x for x in range(1, 100000) if x / G["taux"] / (1 + t["tva"]) * G["marge"] * G["limite"] >= cout - 1e-7)
                    for r, x in ((11, achat), (12, math.ceil(round(achat / panier, 6))), (13, ht), (14, gain), (15, gain - cout), (16, cout / gain), (18, mini)): dire(pres(Si.cell(r, 2 + j).value, x), f"idée {j} ligne {r} : {Si.cell(r, 2 + j).value} au lieu de {x}")
                    dire(Si.cell(17, 2 + j).value == t["sim_a"][avis], f"idée {j} avis : {Si.cell(17, 2 + j).value}")
                # Une copie abîmée exprès, avec des tampons
                x = load_workbook(os.path.join(d, S.nom_fichier(lg, False))); De, Ta, Cl, Vi = x.worksheets[:4]; A = S.JOUR; av = lambda n: A - D.timedelta(days=n)
                for c, v in (("B12", "X"), ("B13", "Y"), ("B14", t["modes"][1]), ("B16", 10), ("B17", 2), ("B19", .5), ("B20", av(1500)), ("B21", A)): De[c] = v
                noms = [("A1", 9), ("B2", 0), ("Double", 0), ("double", 0), ("C3", 0), ("D4", 0), ("E5", 0), ("F6", 0)]
                for k, (c, dep) in enumerate(noms): Cl.cell(6 + k, 1, c); Cl.cell(6 + k, 5, dep or None); Cl.cell(6 + k, 3, t["oui"][0])
                justes = [(av(3), 0, None, None), (av(5), 1, None, 1), (av(1200), 4, 10, None), (av(4), 6, 8.5, None), (av(70), 7, 5, None)]; faux = [("hier", "A1", 1, None, 1), (av(-3), "A1", 1, None, 1), (av(1600), "A1", 1, None, 1), (av(2), "Inconnu", 1, None, 2), (av(2), "A1", -4, None, 3), (av(2), "A1", "dix", None, 3), (av(2), "A1", 5, 1.5, 4)]
                for k, (j, c, m, r) in enumerate(justes): [Vi.cell(6 + k, q, v) for q, v in enumerate((j, noms[c][0], m, r), 1)]
                for k, (j, c, m, r, _) in enumerate(faux, len(justes)): [Vi.cell(6 + k, q, v) for q, v in enumerate((j, c, m, r), 1)]
                f = os.path.join(tmp, "abime-" + lg + ".xlsx"); x.save(f); sous = os.path.join(tmp, "r" + lg); os.makedirs(sous); w = recalculer(f, sous); sain(w, "copie abîmée, "); De, Ta, Cl, Vi, Ra, Re, Si, Mi, Ai = w.worksheets
                g2 = dict(G, besoin=10); Q = compter([(c, dep, 1) for c, dep in noms], justes, A, g2, True)
                for k, q in enumerate(Q): dire(Cl.cell(6 + k, 14).value == E[q["e"]], f"copie abîmée, {q['nom']} état : {Cl.cell(6 + k, 14).value} au lieu de {E[q['e']]}"); dire(pres(Cl.cell(6 + k, 12).value, q["pts"]), f"copie abîmée, {q['nom']} tampons : {Cl.cell(6 + k, 12).value}")
                dire({q["e"] for q in Q} == {0, 1, 2, 4, 5, 6}, "copie abîmée : cas manquants"); dire([Vi.cell(6 + k, 5).value for k in range(len(justes) + len(faux))] == ["OK"] * len(justes) + [t["ctl"][z[4]] for z in faux], "copie abîmée, visites fausses : " + str([Vi.cell(6 + k, 5).value for k in range(12)]))
                dire(pres(Ta["F6"].value, sum(q["e"] in (0, 2) for q in Q) + len(faux)), "copie abîmée, lignes à corriger : " + str(Ta["F6"].value)); dire(Re["B11"].value == "A1" and not Re["B12"].value, "copie abîmée, récompense prête")
    return dict(controles=faits, fautes=fautes, ok=not fautes)
if __name__ == "__main__":
    b = controler(sys.argv[1], sys.argv[2:]); print(json.dumps(b, ensure_ascii=False, indent=1)); sys.exit(0 if b["ok"] else 1)
