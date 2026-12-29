"""Vérifie les barrières et le chemin complet du Réparateur, avec de faux cerveaux. Usage : essai_reparateur.py"""
import json, reparateur as r
f = r.R / "scripts/essai_tmp.py"; P = ["scripts/essai_tmp.py"]; C = 'import os\nx = {"a": 1}\nprint(x["b"])\nK = os.environ.get("CLE")\nprix = 15\nif x: print("ok")\n'; f.write_text(C); faux = []
def vrai(nom, c):
    if not c: faux.append(nom)
B = lambda a, b, q=P[0]: r.barrieres(q, P, [dict(avant=a, apres=b)])
try:
    vrai("petite correction acceptée", B('x["b"]', 'x.get("b", 0)')[0]); vrai("autre fichier", not B("a", "b", "scripts/chef/chef.py")[0]); vrai("passage inventé", not B("n'existe pas", "z")[0]); vrai("adresse ajoutée", not B('x["b"]', 'get("https://x.y")')[0])
    vrai("clé lue", not B('print("ok")', 'print(os.environ)')[0]); vrai("prix changé", not B("prix = 15", "tarif = 1")[0]); vrai("erreur avalée", not B('print(x["b"])', 'try: print(x["b"])\nexcept Exception: pass')[0]); vrai("trop grand", not B('x["b"]', "a\n" * 60)[0]); vrai("commande ajoutée", not B('x["b"]', 'subprocess.run("ls")')[0])
    bon = dict(etat="code", cause="b manque", fichier=P[0], changements=[dict(avant='x["b"]', apres='x.get("b", 0)')]); oui = dict(repare=True, cache=False, risque=False)
    vrai("chemin complet", r.soigner("t.yml", "KeyError", P, [], lambda role, s, d: oui if role == "juger" else bon)["etat"] == "code"); vrai("fichier intact", f.read_text() == C)
    vrai("relecteur refuse", r.soigner("t.yml", "KeyError", P, [], lambda role, s, d: dict(oui, cache=True, raison="non") if role == "juger" else bon)["etat"] == "refusee")
    vrai("faute d'écriture", r.soigner("t.yml", "KeyError", P, [], lambda role, s, d: oui if role == "juger" else dict(bon, changements=[dict(avant='x["b"]', apres='x["b"')]))["etat"] == "refusee")
    vrai("dehors", r.soigner("t.yml", "503", P, [], lambda *a: dict(etat="dehors", cause="fermé"))["etat"] == "dehors"); vrai("clé effacée du journal", "abcdefghijkl" not in r.propre("ghs_abcdefghijkl"))
    vrai("programmes de l'atelier", any("atelier_clients" in p for p in r.programmes("atelier-clients.yml", ""))); vrai("jamais le chef", not any("scripts/chef/" in p for p in r.programmes("chef.yml", "")))
finally: f.unlink()
print("Réparateur : tout est juste" if not faux else f"FAUX : {faux}"); raise SystemExit(bool(faux))
