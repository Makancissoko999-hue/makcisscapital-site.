"""Contrôleur de l'Atelier : ouvre chaque classeur fini, le fait recalculer par LibreOffice, refait les comptes à part et refuse la moindre différence."""
import sys, os, math, subprocess, tempfile, json
from openpyxl import load_workbook
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuisine as C

def recalculer(chemin, d):
    subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", d, chemin], check=True, capture_output=True, timeout=240)
    return load_workbook(os.path.join(d, os.path.basename(chemin)), data_only=True)
def attendu(tva, but=.30):
    cout = [p / q / u for _, _, q, p, u, _, _ in C.ING]; R = []
    for noms, fam, parts, prix, ventes, comp in C.PLATS:
        c = sum(cout[a] * n for a, n in comp) / parts; ht = prix / (1 + tva)
        R.append(dict(fam=fam, cout=c, ht=ht, gain=ht - c, fc=c / ht, conseil=math.ceil(round(c / but * (1 + tva), 4) / .5) * .5, semaine=(ht - c) * ventes, ventes=ventes, al={x for a, _ in comp for x in C.ING[a][6]}, plus=sum(cout[a] * n * {1: .15, 5: .10}.get(a, 0) for a, n in comp) / parts))
    return R
def controler(d):
    fautes, faits = [], 0; pres = lambda a, b: isinstance(a, (int, float)) and abs(a - b) < 1e-6 * max(1, abs(b))
    with tempfile.TemporaryDirectory() as tmp:
        for lg, t in C.T.items():
            for rempli in (True, False):
                n = C.nom_fichier(lg, rempli); w = recalculer(os.path.join(d, n), tmp); F = t["feuilles"]
                def dire(ok, quoi):
                    nonlocal faits; faits += 1
                    if not ok: fautes.append(n + " : " + quoi)
                dire(w.sheetnames == F, "feuilles")
                err = [f"{s.title}!{c.coordinate}" for s in w for l in s.iter_rows() for c in l if isinstance(c.value, str) and (c.value.startswith("#") or "Err:" in c.value)]; dire(not err, "cases en erreur " + str(err[:4]))
                car, dec, sim, al, tab, sem = w[F[4]], w[F[5]], w[F[6]], w[F[7]], w[F[1]], w[F[8]]
                if not rempli: dire(tab["A6"].value in (0, None) and not any(car.cell(r, 12).value for r in range(6, 66)), "le classeur vide n’est pas vide"); continue
                A = attendu(t["tva"]); tot, v = sum(x["semaine"] for x in A), sum(x["ventes"] for x in A)
                for i, x in enumerate(A):
                    r = 6 + i
                    for c, k in ((7, "cout"), (8, "ht"), (9, "gain"), (10, "fc"), (11, "conseil"), (13, "semaine")): dire(pres(car.cell(r, c).value, x[k]), f"{car.cell(r,1).value} {k} : {car.cell(r,c).value} au lieu de {x[k]}")
                    dire(car.cell(r, 12).value == t["avis"][1 if x["fc"] <= .30 else 2 if x["fc"] <= .35 else 3], "avis ligne " + str(r))
                    G = [y for y in A if y["fam"] == x["fam"]]; G = G if len(G) >= 3 else A; vg = sum(y["ventes"] for y in G); pop, rap = x["ventes"] >= .7 * vg / len(G), x["gain"] >= sum(y["semaine"] for y in G) / vg; dire(dec.cell(r, 6).value == t["types"][(0 if rap else 1) if pop else (2 if rap else 3)], "type ligne " + str(r))
                    dire({a for a in range(14) if al.cell(r, 2 + a).value == "●"} == x["al"], "allergènes ligne " + str(r)); dire(pres(sim.cell(15 + i, 3).value, x["cout"] + x["plus"]), "hausse ligne " + str(r))
                dire(pres(tab["C6"].value, tot), "total de la semaine"); dire(pres(tab["B6"].value, sum(x["cout"] * x["ventes"] for x in A) / sum(x["ht"] * x["ventes"] for x in A)), "coût moyen"); dire(tab["A6"].value == len(A), "nombre de plats"); dire(tab["D6"].value == sum(x["fc"] > .35 for x in A), "prix trop bas"); dire(pres(sim["B12"].value, -sum(x["plus"] * x["ventes"] for x in A)), "effet de la hausse")
                stock = None
                for i, (ca, deb, ach, fin) in enumerate(C.SEMAINES): deb = deb if deb is not None else stock; dire(pres(sem.cell(6 + i, 7).value, (deb + ach - fin) / ca), f"semaine {i+1}"); stock = fin
                dire(pres(tab["E6"].value, sem.cell(5 + len(C.SEMAINES), 7).value), "dernier coût réel")
    return dict(controles=faits, fautes=fautes, ok=not fautes)
if __name__ == "__main__":
    b = controler(sys.argv[1]); print(json.dumps(b, ensure_ascii=False, indent=1)); sys.exit(0 if b["ok"] else 1)
