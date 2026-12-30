"""L'Agent Styliste. Il donne à chaque création sa propre allure, puis regarde le résultat : jamais deux pareilles côte à côte, jamais un prix coupé.

Dans data/modeles.json, champ st de chaque idée :
  p dessin Pro (16)   h habit : 0 couleurs de la photo, 1 nuit, 2 couleur opposée   v voix d'imprimerie (9)   r recette du film
  a accueil du site (12)   s carte des services (6)   t en-tête (3)   m présentation du site dans le marché (8)
Il ne touche pas aux idées déjà habillées : le client reçoit ce qu'il a vu. Il change seulement celles qui ont un défaut.
Usage : styliste.py [--tout]   (--tout : tout rhabiller). Il écrit les idées touchées dans $RUNNER_TEMP/stylees.txt"""
import collections, functools, http.server, io, json, os, re, sys, threading
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; F = R / "data/modeles.json"; TMP = Path(os.environ.get("RUNNER_TEMP", "/tmp"))
PROS = "bento magazine tarifs trois dos cercle journal ticket damier diagonale pile bandeaux fenetre tandem colonnes invitation".split()
ACCUEILS = "plein arche moitie agenda trio enseigne cases ruban fenetrep motimage prixdabord coupe".split(); SERVICES = "liste colonne mosaique cartes points geants".split()
TROIS = {"cercle", "damier", "pile", "tandem", "colonnes", "trois", "bandeaux", "bento"}; QUATRE = {"tarifs", "ticket", "journal"}
ELEGANTE, FORTE, MODERNE = ["douce", "fine", "posee", "large"], ["forte", "haute", "nette", "futur"], ["ronde", "nette", "futur", "posee", "large"]
VOIX = {**dict.fromkeys("coiffure beaute bijoux fleurs restaurant boulangerie deco".split(), ELEGANTE), **dict.fromkeys("barbier burger chaussures garage sport renovation plombier".split(), FORTE)}


def forme(cle):
    m, k = cle.rsplit("-", 1); return ("affiche", "video", "site")[(sum(map(ord, m)) + int(k)) % 3]


def possibles(m, i):
    n = len({x["t"]["fr"][1] for x in m["idees"]}); chiffre = re.match(r"\s*\d", i["prix"] or "")
    return [p for p in PROS if not (p in TROIS and n < 3 or p in QUATRE and n < 4 or p == "fenetre" and not (chiffre and len(i["prix"]) <= 5))]


def moins_vu(choix, *listes):
    """Celui qu'on a le moins vu, d'abord dans le même métier, ensuite chez les voisins, ensuite partout."""
    return min(choix, key=lambda c: tuple(l.count(c) for l in listes) + (choix.index(c),))


def habiller(D, tout=False, interdits=None):
    interdits = interdits or {}; faites = []; ordre = [(n, m, i) for n, m in enumerate(D["metiers"]) for i in m["idees"]]
    if tout:
        for _, _, i in ordre: i.pop("st", None)
    for rang, (n, m, i) in enumerate(ordre):
        if i.get("st") and i["cle"] not in interdits: continue
        g = forme(i["cle"]); vus = [(k, x["st"]) for k, _, x in ordre if x.get("st") and x is not i and forme(x["cle"]) == g]; ici = [s for k, s in vus if k == n]; pres = [s for k, s in vus if 0 < abs(k - n) <= 3]; col = lambda L, c: [s[c] for s in L]
        def tourner(L, pas): d = (n * pas + rang) % len(L); return L[d:] + L[:d]
        P = [p for p in possibles(m, i) if p not in interdits.get(i["cle"], ())] or ["magazine"]; pris = lambda c, L: moins_vu(tourner(L, 5), col(ici, c), col(pres, c), col([s for _, s in vus], c))
        st = dict(p=pris("p", P), v=pris("v", VOIX.get(m["cle"], MODERNE)), h=pris("h", [0, 2, 1]), a=pris("a", ACCUEILS), s=pris("s", SERVICES), t=pris("t", [0, 1, 2]), m=pris("m", list(range(8)))); tous = [s["r"] for _, s in vus]; st["r"] = moins_vu(list(range(88)), tous)
        if g == "site" and st["h"] == 1 and (st["a"] == "plein" or st["s"] == "mosaique"): st["h"] = 2
        i["st"] = st; faites.append(i["cle"])
    return faites


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


VOIR = """async ([M, k, l]) => { const I = M.idees[k], g = MakCreations.forme(I), d = MakCreations.donnees(M, I, g, 1, l); d.format = g === 'video' ? 'video' : 'affiche'; d.angle = MakModeles.proDe(d);
  document.body.replaceChildren(); const r = g === 'video' ? MakModeles.filmer(d) : MakModeles.dessiner(d); document.body.append(r); await r.pret; await Promise.all([...document.images].map(i => i.decode().catch(() => 0))); if (g !== 'video') r.ajuster(); const R = r.getBoundingClientRect(), fautes = [];
  r.querySelectorAll('.ac span,.gn span,.pr,.tel,.nom,.lg,.lg b,.prix3 b,.cz b,.cz span,.pl,.lt,.sv,.bt').forEach(x => { if (x.closest('.tr1,.rb,.fin')) return; const b = x.getBoundingClientRect(), t = x.textContent.trim(); if (!t || !b.width) return;
    if (b.left < R.left - 2 || b.right > R.right + 2 || b.top < R.top - 2 || b.bottom > R.bottom + 2) fautes.push('sort du cadre : ' + t);
    if (parseFloat(getComputedStyle(x).fontSize) < R.width * .021) fautes.push('trop petit : ' + t); });
  r.querySelectorAll('.ph').forEach(x => { if (x.closest('.fin')) return; const b = x.getBoundingClientRect(); if (b.width < R.width * .1 || b.height < R.height * .05) fautes.push('photo absente'); });
  const T = [...r.querySelectorAll('.ac>span,.sv,.tel,.pr,.prix3>div,.lg,.bt')].filter(x => !x.closest('.rb,.tr1,.fin') && x.textContent.trim()).map(x => [x, x.getBoundingClientRect()]); T.forEach(([x, a], n) => T.slice(0, n).forEach(([y, b]) => { if (!x.contains(y) && !y.contains(x) && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > R.width * .025) fautes.push('textes l’un sur l’autre : ' + y.textContent.slice(0, 20)); }));
  const A = r.querySelector('.ac span'); if (A && parseFloat(getComputedStyle(A).fontSize) < R.width * .05) fautes.push('phrase trop petite'); return fautes; }"""


def regarder(D, cles):
    """Il dessine chaque création dans les trois langues, note les défauts et garde une petite empreinte de l'image."""
    from playwright.sync_api import sync_playwright
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"; E = {}
    with sync_playwright() as p:
        g = p.chromium.launch().new_page(viewport={"width": 260, "height": 470}); g.goto(u + "robots.txt"); g.set_content(f'<meta charset=utf-8><base href="{u}"><link rel=stylesheet href="/assets/style.css"><style>body{{margin:0}}</style><script charset=utf-8 src="/assets/modeles.js"></script><script charset=utf-8 src="/assets/creations.js"></script>'); g.wait_for_function("window.MakCreations")
        F_ = collections.defaultdict(list)
        for m in D["metiers"]:
            petit = dict(cle=m["cle"], noms=m["noms"], enseigne=m["enseigne"], voix=m.get("voix"), idees=m["idees"])
            for k, i in enumerate(m["idees"]):
                if i["cle"] not in cles or forme(i["cle"]) == "site": continue
                for l in ("fr", "es", "en"):
                    F_[i["cle"]] += [f"{i['st']['p']} ({l}) {x}" for x in g.evaluate(VOIR, [petit, k, l])]
                    if l == "fr": E[i["cle"]] = Image.open(io.BytesIO(g.locator(".mo").first.screenshot())).convert("RGB").resize((24, 30))
    sv.shutdown(); F_ = {c: f for c, f in F_.items() if f}
    # deux créations qui se ressemblent trop : la seconde change
    T = [(c, forme(c), list(im.getdata())) for c, im in E.items()]
    for a in range(len(T)):
        for b in range(a):
            if T[a][1] == T[b][1] and sum(abs(x - y) for p, q in zip(T[a][2], T[b][2]) for x, y in zip(p, q)) / len(T[a][2]) / 3 < 14: F_.setdefault(T[a][0], []).append("ressemble trop à " + T[b][0])
    return F_


if __name__ == "__main__":
    D = json.loads(F.read_text("utf8")); faites = set(habiller(D, "--tout" in sys.argv)); non = collections.defaultdict(set); T = [i["cle"] for m in D["metiers"] for i in m["idees"]]; S = {i["cle"]: i for m in D["metiers"] for i in m["idees"]}; voir = T
    for tour in range(8):
        fautes = regarder(D, set(voir))
        for c, f in fautes.items(): print("DÉFAUT", c, "|", " ; ".join(f[:3]), flush=True); non[c].add(S[c]["st"]["p"])
        if not fautes: break
        faites |= set(habiller(D, interdits={c: non[c] for c in fautes})); voir = T if tour % 2 else list(fautes)
    F.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8"); (TMP / "stylees.txt").write_text(" ".join(sorted(faites)))
    n = collections.Counter((forme(c), S[c]["st"]["p"] if forme(c) != "site" else S[c]["st"]["a"]) for c in T); print(len(faites), "habillée(s) |", len(fautes), "défaut(s) restant(s) |", dict(n))
