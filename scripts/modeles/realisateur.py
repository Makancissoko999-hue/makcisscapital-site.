"""L'Agent Réalisateur. Il ne fait que des films. Il essaie plusieurs montages d'une même idée, le Contrôleur de films les note, et il garde le meilleur.
Ce qu'il apprend reste écrit dans data/films-lecons.json : la fois suivante, il part de ce qui a le mieux marché et il évite ses fautes.

Dans data/modeles.json, champ st de chaque idée vidéo :  r les scènes   f {c caméra 0-2, t passages 0-5, o ouverture 0-1}   n la note sur 100
Usage : realisateur.py [NOMBRE] [--examen]    (--examen : note seulement, ne change rien)"""
import collections, datetime, functools, http.server, io, json, random, sys, threading
from pathlib import Path
import numpy as np
from PIL import Image
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(R / "scripts/modeles")); import fabriquer_idee as atelier; from styliste import Muet, forme
F, L = R / "data/modeles.json", R / "data/films-lecons.json"; TX = 4; ESSAIS = 5
CHOIX = {"c": [0, 1, 2], "t": list(range(6)), "o": [0, 1]}
# Ce qu'on lui a appris. Le Contrôleur retire ces points ; le détail est dans METHODE-FILMS.md
TEXTES = """() => { const V = document.querySelector('.mo-film').getBoundingClientRect(), S = [...document.querySelectorAll('.mo-film>.mo')].filter(s => s.style.visibility !== 'hidden').pop(), o = []; if (!S) return o;
  S.querySelectorAll('.ac>span,.gn>span,.sv,.pr,.tel,.nom,.bt,.lg b,.prix3 b,strong').forEach(x => { const t = x.textContent.trim(), q = document.createRange(); q.selectNodeContents(x); const b = q.getBoundingClientRect(); if (!t || !b.width || x.closest('.tr1,.rb,.cred')) return; let n = x, op = 1; while (n && n !== S) { op *= +getComputedStyle(n).opacity; n = n.parentElement; } if (op < .9) return;
    if (S.querySelector('.eclats')) { const e = [...S.querySelectorAll('.ec')].filter(e => +getComputedStyle(e).opacity > .5).pop(); if (!e.contains(x)) return; } const f = S.querySelector('.fin'); if (f && !f.contains(x)) return;
    o.push([t.slice(0, 24), b.left - V.left, b.top - V.top, b.right - V.left, b.bottom - V.top, getComputedStyle(x).color, parseFloat(getComputedStyle(x).fontSize) / V.width]); }); return o; }"""


def lum(c):
    c = np.asarray(c, float) / 255; c = np.where(c <= .03928, c / 12.92, ((c + .055) / 1.055) ** 2.4); return c @ np.array([.2126, .7152, .0722])


def noter(g, D, scenes):
    """Le Contrôleur de films : il regarde le film image par image et dit ce qui ne va pas, scène par scène."""
    fautes, avant, fige, pire, points, vie, coupes, k0 = collections.Counter(), None, 0, 0, 80., [], [], 0; ou = collections.defaultdict(list); W, H = 270, 480
    for n in range(int(D * TX)):
        t = (n + .5) / TX; g.evaluate("t=>R.aller(t)", t); im = np.asarray(Image.open(io.BytesIO(g.screenshot(type="png"))).convert("RGB")); k = max(i for i, s in enumerate(scenes) if t >= s["t"]); u = t - scenes[k]["t"]; p = im[::6, ::6].astype(float)
        if avant is not None: (coupes if k != k0 else vie).append(abs(p - avant).mean()); k0 = k; fige = fige + 1 if abs(p - avant).mean() < .55 else 0; pire = max(pire, fige)
        avant = p; clair = im[::3, ::3].astype(int).reshape(-1, 3); q, c = np.unique(clair // 12, axis=0, return_counts=True)
        if u > .9 and c.max() / c.sum() > .86: fautes["écran presque vide"] += 1; ou[k].append("vide")
        if not (u > .55 * scenes[k]["d"] and n % 2): continue
        for (x, a, b, c_, d, coul, taille) in g.evaluate(TEXTES):
            if a < 3 or c_ > W - 3 or b < 3 or d > H - 3: fautes["texte coupé au bord"] += 1; ou[k].append("coupé")
            z = im[max(0, int(b)):int(d) + 1, max(0, int(a)):int(c_) + 1].reshape(-1, 3)
            if len(z) < 12: continue
            v = [float(y) for y in coul[coul.index("(") + 1:-1].replace("/", ",").replace(" ", ",").split(",") if y][:3]; l = lum(v); fond = lum(z[np.abs(z.astype(int) - np.array(v)).sum(1) > 90]) if (np.abs(z.astype(int) - np.array(v)).sum(1) > 90).sum() > 8 else None
            if fond is None: fautes["texte illisible"] += 1; ou[k].append("illisible"); continue
            pire_fond = np.percentile(fond, 72 if l > .35 else 28); r = (max(l, pire_fond) + .05) / (min(l, pire_fond) + .05); seuil = 2.2 if taille > .06 else 2.7
            if r < seuil: fautes["texte peu lisible"] += 1; ou[k].append("contraste")
    points -= min(30, 5 * fautes["écran presque vide"]) + min(40, 4 * fautes["texte coupé au bord"]) + min(40, 5 * fautes["texte illisible"]) + min(35, 2.5 * fautes["texte peu lisible"]) + min(20, max(0, pire / TX - 1.2) * 10)
    if pire / TX > 1.2: fautes["image figée"] = round(pire / TX, 1)
    # 80 points pour un film sans faute ; les 20 autres se gagnent : 10 pour le mouvement, 10 pour des coupes franches
    points = max(0, points) + min(10, 10 * np.mean(vie) / 5) + min(10, 10 * np.mean(coupes or [0]) / 45); fautes = {**fautes, "mouvement": round(float(np.mean(vie)), 1), "coupes": round(float(np.mean(coupes or [0])), 1)}
    return round(float(points), 1), fautes, {k: sorted(set(v)) for k, v in ou.items()}


def pareil(A, x, autres):
    """Points perdus si un autre film du même métier a les mêmes scènes, la même ouverture ou les mêmes passages."""
    p = 0
    for B, y in autres: p = max(p, 14 * len(set(A) & set(B) - {'eclats', 'ambiance'}) / 6 + 3 * (A[0] == B[0]) + 2 * (y['t'] == x['t']) + (y['o'] == x['o']))
    return max(0, p - 6)


def moyenne(E, cle, v): n, s = E.get(cle, {}).get(str(v), (0, 0)); return (s + 80 * 2) / (n + 2)   # au début, tout vaut 80


def proposer(i, E, hasard, plan):
    """Un nouveau montage : le plus souvent ce qui a bien marché, parfois une idée jamais essayée."""
    f = {k: hasard.choice(V) if hasard.random() < .35 else max(V, key=lambda v: moyenne(E, k, v) + hasard.random() * 4) for k, V in CHOIX.items()}
    risque = lambda a: (lambda n, q: q / (n + 3))(*E.get("scenes", {}).get(a, (0, 0)))   # les scènes où il a déjà fait des fautes
    return dict(r=max(hasard.sample(range(88), 12), key=lambda r: moyenne(E, "r", r % 11) - 25 * sum(map(risque, plan(r))) + hasard.random() * 6), f=f)


def ranger(f):
    """D'autres agents ont pu ajouter des idées pendant le travail : on ne reporte que les réglages des films, rien d'autre."""
    N = {i["cle"]: i["st"] for m in json.loads(Path(f).read_text("utf8"))["metiers"] for i in m["idees"] if i.get("st", {}).get("n") is not None}; D = json.loads(F.read_text("utf8"))
    for m in D["metiers"]:
        for i in m["idees"]:
            if i.get("st") and i["cle"] in N: i["st"].update({k: N[i["cle"]][k] for k in ("r", "f", "n")})
    F.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8")


def main():
    if "--ranger" in sys.argv: return ranger(sys.argv[sys.argv.index("--ranger") + 1])
    nombre = int(next((a for a in sys.argv[1:] if a.isdigit()), 8)); examen = "--examen" in sys.argv; D = json.loads(F.read_text("utf8")); E = json.loads(L.read_text("utf8")) if L.exists() else {}; hasard = random.Random()
    T = [(m, i) for m in D["metiers"] for i in m["idees"] if forme(i["cle"]) == "video" and i.get("st")]; T.sort(key=lambda x: (x[1]["st"].get("n", -1) >= 92 and 1000 or x[1]["st"].get("n", -1), hasard.random())); T = [x for x in T if examen or x[1]["st"].get("n", 0) < 92][:nombre]   # d'abord les films jamais notés, puis les plus faibles
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"; from playwright.sync_api import sync_playwright; avant, apres = [], []
    with sync_playwright() as p:
        b = p.chromium.launch(); lg = ["fr", "es", "en"]
        def film(m, i, st, langue):
            c = dict(commerce=m["enseigne"] if isinstance(m["enseigne"], str) else m["enseigne"][langue], appel="612 34 56 78", langue=langue, atout1=i["t"][langue][0], nom=i["t"][langue][1], prix=i["prix"]); d = dict(atelier.donnees(c, m, i, langue, []), st=st)
            g = b.new_page(viewport={"width": 270, "height": 480}); g.goto(u + "robots.txt"); g.set_content(f'<base href="{u}"><style>body{{margin:0;overflow:hidden}}</style><script charset=utf-8 src="/assets/modeles.js"></script>'); g.wait_for_function("!!window.MakModeles")
            g.evaluate("async d=>{const r=MakModeles.creer(d,'video','max');document.body.appendChild(r);await r.pret;await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));window.R=r}", d); S = g.evaluate("R.scenes"); A = g.evaluate("R.plans.map(s=>s.donnees.angle)"); x = noter(g, g.evaluate("R.duree"), S); g.close(); return x, A
        g0 = b.new_page(); g0.goto(u + 'robots.txt'); g0.set_content(f'<base href="{u}"><script charset=utf-8 src="/assets/modeles.js"></script>'); g0.wait_for_function('!!window.MakModeles')
        def plan(m, i, r=None): return g0.evaluate("d=>MakModeles.recette(d,'max').map(p=>p[0]==='fin'?'ambiance':p[0])", dict(atelier.donnees(dict(commerce='x', appel='', langue='fr', atout1='x', nom='x', prix='1'), m, i, 'fr', []), st=i['st'] if r is None else {**i['st'], 'r': r}))
        for m, i in T:
            voisins = [(plan(m, x), x['st'].get('f') or dict(c=1, t=x['st']['r'] % 6, o=0)) for x in m['idees'] if x is not i and x.get('st') and forme(x['cle']) == 'video']
            st0 = i["st"]; essais = [dict(r=st0["r"], f=st0.get("f") or dict(c=1, t=st0["r"] % 6, o=0))] + ([] if examen else [proposer(i, E, hasard, lambda r: plan(m, i, r)) for _ in range(ESSAIS - 1)]); best = None
            def juger(x):
                """La note d'un montage est sa note la plus basse dans les trois langues : un film doit être bon partout."""
                st = {**{k: v for k, v in st0.items() if k != "n"}, **x}; pires, ou_, A = [], {}, []
                for l in lg:
                    (note, fautes, ou), A = film(m, i, st, l); q = round(pareil(A, x["f"], voisins), 1); pires.append((round(max(0, note - q), 1), {**fautes, **({"ressemble à un autre film": q} if q else {})})); [ou_.setdefault(k, set()).update(v) for k, v in ou.items()]
                    if examen and l == "fr": break
                    if best and pires[-1][0] < best[0] - 6: break   # déjà battu : inutile de voir les autres langues
                note, fautes = min(pires, key=lambda z: z[0])
                for k, v in [*x["f"].items(), ("r", x["r"] % 11)]: q = E.setdefault(k, {}).setdefault(str(v), [0, 0]); q[0] += 1; q[1] = round(q[1] + note, 1)
                for k, a in enumerate(A): q = E.setdefault("scenes", {}).setdefault(a, [0, 0]); q[0] += 1; q[1] += k in ou_
                for a in fautes.keys() - {"mouvement", "coupes"}: E.setdefault("fautes", {})[a] = E.setdefault("fautes", {}).get(a, 0) + 1
                return note, fautes, {A[k]: sorted(v) for k, v in ou_.items()}
            for n, x in enumerate(essais):
                note, fautes, ou = juger(x)
                if not n: avant.append(note); print(i["cle"], "avant", note, fautes, ou, flush=True)
                if best is None or note > best[0] + .5: best = (note, x)   # on ne change que pour mieux
                if best[0] >= 98.5: break
            if not examen: i["st"] = {**st0, **best[1], "n": best[0]}; apres.append(best[0]); print("   gardé", best[0], best[1], flush=True)
    if examen: print("moyenne", round(np.mean(avant), 1)); return
    J = E.setdefault("jours", []); J.append([datetime.date.today().isoformat(), len(apres), round(float(np.mean(avant)), 1) if avant else 0, round(float(np.mean(apres)), 1) if apres else 0]); E["jours"] = J[-60:]
    F.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), "utf8"); L.write_text(json.dumps(E, ensure_ascii=False, indent=1), "utf8"); print(f"{len(apres)} film(s) · avant {J[-1][2]} · après {J[-1][3]}")


if __name__ == "__main__": main()
