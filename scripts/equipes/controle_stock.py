"""Contrôleur de « Stock clair » : rouvre chaque classeur fini, le fait recalculer, refait les comptes à part, sans lire une seule formule, et refuse la moindre différence."""
import sys, os, math, json, tempfile, datetime as D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stock as S
from classeur import recalculer

def attendu(lg):
    t, i, M, G = S.T[lg], ("fr", "es", "en").index(lg), S.mouvements(), S.REG; P, suivi = [], (S.JOUR - S.DEBUT).days
    for n, (noms, ray, four, achat, vente, depart, delai, lot, _, _) in enumerate(S.PRO):
        tva = {"fr": (.055, .055, .055, .20, .20), "es": (.10, .10, .10, .21, .21), "en": (0, .20, 0, .20, .20)}[lg][ray]; stock, vendu, sommeil, gain = depart, 0, 0, 0.0
        for j, p, typ, q, prix in M:
            if p != n: continue
            stock += q if typ in (1, 3) else -q; age = (S.JOUR - j).days
            if typ == 0 and age < G["periode"]: vendu += q; gain += q * ((prix or vente) / (1 + tva) - achat)
            if typ == 0 and age < G["dort"]: sommeil += q
        jour = vendu / min(G["periode"], suivi); reste = stock / jour if jour else None
        e = 2 if stock == 0 else 3 if vendu and stock <= jour * (delai + G["reserve"]) else 4 if suivi >= G["dort"] and not sommeil else 5
        cmd = math.ceil(round(max(0, jour * (delai + G["reserve"] + G["couvrir"]) - stock) / lot, 6)) * lot if e in (2, 3) else 0
        P.append(dict(nom=noms[i], four=t["fours"][four], achat=achat, vente=vente, tva=tva, stock=stock, vendu=vendu, reste=reste, etat=t["etats"][e], cmd=cmd, valeur=stock * achat, unite=vente / (1 + tva) - achat, gain=gain, e=e))
    return P, M

def controler(d, langues=None):
    fautes, faits = [], 0; pres = lambda a, b: isinstance(a, (int, float)) and abs(a - b) < 1e-6 * max(1, abs(b))
    with tempfile.TemporaryDirectory() as tmp:
        for lg, t in S.T.items():
            if langues and lg not in langues: continue
            for rempli in (True, False):
                n = S.nom_fichier(lg, rempli); w = recalculer(os.path.join(d, n), tmp)
                def dire(ok, quoi):
                    nonlocal faits; faits += 1
                    if not ok: fautes.append(n + " : " + quoi)
                dire(w.sheetnames == t["feuilles"], "feuilles")
                err = [f"{s.title}!{c.coordinate}" for s in w for l in s.iter_rows() for c in l if isinstance(c.value, str) and (c.value.startswith("#") or "Err:" in c.value)]; dire(not err, "cases en erreur " + str(err[:4]))
                De, Ta, Pr, Mo, Co, In, Do, Mi, Ai = w.worksheets
                if not rempli:
                    dire(all(Ta.cell(6, c).value in (0, None) for c in range(1, 7)), "le tableau de bord vide n’est pas à zéro"); dire(not any(Pr.cell(r, c).value for r in range(6, 306) for c in range(10, 19)), "des produits dans le classeur vide"); dire(not any(s.cell(r, 2).value for s in (Co, Do) for r in range(8, 68)), "une liste vide contient une ligne"); dire(not any(Mo.cell(r, c).value for r in range(6, 3006) for c in range(1, 8)), "un mouvement dans le classeur vide"); continue
                P, M = attendu(lg)
                for k, p in enumerate(P):
                    r = 6 + k; dire(Pr.cell(r, 1).value == p["nom"], "nom ligne " + str(r)); dire(Pr.cell(r, 13).value == p["etat"], f"{p['nom']} état : {Pr.cell(r, 13).value} au lieu de {p['etat']}")
                    for c, x in ((10, "stock"), (11, "vendu"), (14, "cmd"), (15, "valeur"), (16, "unite"), (18, "gain")): dire(pres(Pr.cell(r, c).value, p[x]), f"{p['nom']} {x} : {Pr.cell(r, c).value} au lieu de {p[x]}")
                    dire(p["reste"] is None and not Pr.cell(r, 12).value or p["reste"] is not None and pres(Pr.cell(r, 12).value, p["reste"]), p["nom"] + " jours restants")
                    dire(p["stock"] >= 0, p["nom"] + " : stock négatif dans l’exemple")
                dire(all(Mo.cell(6 + k, 6).value == "OK" for k in range(len(M))) and not Mo.cell(6 + len(M), 6).value, "contrôle des mouvements")
                urg = sorted((p for p in P if p["cmd"]), key=lambda p: p["reste"] or 0); dort = sorted((p for p in P if p["e"] == 4), key=lambda p: -p["valeur"]); top = sorted(P, key=lambda p: -p["gain"])[:5]
                dire([Co.cell(8 + k, 2).value or "" for k in range(len(urg) + 1)] == [p["nom"] for p in urg] + [""], "liste à commander"); dire(pres(Co["I5"].value, sum(p["cmd"] * p["achat"] for p in urg)), "total de la commande")
                dire([Do.cell(8 + k, 2).value or "" for k in range(len(dort) + 1)] == [p["nom"] for p in dort] + [""], "produits qui dorment"); dire(len(dort) >= 2 and len(urg) >= 3, "exemple trop pauvre")
                for k, p in enumerate(dort):
                    px = round(p["vente"] * (1 - S.REG["remise"]) + 1e-9, 2); g = px / (1 + p["tva"]) - p["achat"]; dire(pres(Do.cell(8 + k, 7).value, g), "gain avec remise " + p["nom"]); dire(Do.cell(8 + k, 8).value == t["dor_a"][0 if g >= 0 else 1], "avis remise " + p["nom"])
                for c, x in enumerate((len(P), len(urg), sum(p["valeur"] for p in P), sum(p["valeur"] for p in dort), sum(p["gain"] for p in P), 0), 1): dire(pres(Ta.cell(6, c).value, x), f"tableau de bord {t['tab'][c - 1]} : {Ta.cell(6, c).value} au lieu de {x}")
                dire([Ta.cell(18 + k, 1).value for k in range(5)] == [p["nom"] for p in top], "ce qui rapporte le plus"); dire([Ta.cell(10 + k, 1).value or "" for k in range(5)] == ([p["nom"] for p in urg] + [""] * 5)[:5], "à racheter d’abord")
                for k in range(4):
                    m = 9 + k; L = [x for x in M if x[0].month == m]; v = sum(q * (px or P[p]["vente"]) / (1 + P[p]["tva"]) for _, p, y, q, px in L if y == 0); c = sum(q * P[p]["achat"] for _, p, y, q, _ in L if y == 0)
                    for col, x in ((2, v), (3, c), (4, v - c), (6, sum(q * P[p]["achat"] for _, p, y, q, _ in L if y == 1)), (7, sum(q * P[p]["achat"] for _, p, y, q, _ in L if y == 2))): dire(pres(Mi.cell(6 + k, col).value, x), f"mois {m} colonne {col} : {Mi.cell(6 + k, col).value} au lieu de {x}")
                dire(not Mi.cell(10, 2).value, "un mois futur est rempli"); dire(In["A6"].value == len(S.INV), "produits comptés"); dire(In["B6"].value == sum(1 for e in S.INV.values() if e), f"écarts : {In['B6'].value}"); dire(pres(In["C6"].value, sum(e * P[p]["achat"] for p, e in S.INV.items())), "valeur des écarts")
    return dict(controles=faits, fautes=fautes, ok=not fautes)
if __name__ == "__main__":
    b = controler(sys.argv[1], sys.argv[2:]); print(json.dumps(b, ensure_ascii=False, indent=1)); sys.exit(0 if b["ok"] else 1)
