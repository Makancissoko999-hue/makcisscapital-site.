"""Fabrique la commande d'une idée du marché Créations : exactement ce que le client a vu à l'écran, au niveau choisi (simple, pro, max).
Usage : fabriquer_idee.py DOSSIER   (DOSSIER/commande.json + 1.jpg, 2.jpg… si le client a donné ses photos). Résultat : 1.jpg/mp4, 2…, et livraison.json (les noms)."""
import functools, http.server, io, json, os, re, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]; sys.path[:0] = [str(Path(__file__).resolve().parent), str(R / "scripts/video_pro/auto")]
from teintes import teintes
from PIL import Image, ImageOps
F = 30; NOMS = {"fr": ["Affiche A4", "Publication", "Story", "Liste de prix", "Carte cadeau", "Carte de visite", "Vidéo", "Vidéo pour Instagram et Facebook", "Vidéo écran large", "Vidéo sans la voix", "Image de couverture"], "es": ["Cartel A4", "Publicación", "Story", "Lista de precios", "Tarjeta regalo", "Tarjeta de visita", "Vídeo", "Vídeo para Instagram y Facebook", "Vídeo pantalla ancha", "Vídeo sin la voz", "Imagen de portada"], "en": ["A4 poster", "Post", "Story", "Price list", "Gift card", "Business card", "Video", "Video for Instagram and Facebook", "Widescreen video", "Video without the voice", "Cover image"]}
LANGUES = {"fr": "français", "es": "español", "en": "English"}; IA = {"fr": "Voix créée par IA", "es": "Voz creada con IA", "en": "AI-made voice"}; MUS = {"fr": "Musique", "es": "Música", "en": "Music"}
# format : (largeur CSS, hauteur CSS, échelle, taille du fichier)
TAILLE = {"a4": (827, 1170, 3, (2480, 3508)), "affiche": (540, 675, 2, (1080, 1350)), "video": (540, 960, 2, (1080, 1920)), "carte": (510, 330, 3, (1530, 990)), "ecran": (960, 540, 2, (1920, 1080))}

# Le Contrôleur d'affiches regarde chaque pièce avant qu'elle parte : aucun texte coupé, posé sur un autre ou caché par le code QR. Les bandes décoratives (.rb, .tr1) dépassent exprès.
CONTROLE = """() => { const r = document.body.lastElementChild, B = r.getBoundingClientRect(), F = [], T = [], w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n;
  while (n = w.nextNode()) { const e = n.parentElement, s = getComputedStyle(e); if (!n.data.trim() || e.closest('.rb,.tr1,.fin') || s.visibility === 'hidden' || +s.opacity < .05) continue; const g = document.createRange(); g.selectNodeContents(n);
    for (const x of g.getClientRects()) if (x.width > 1) { const h = x.height * .18; T.push({t: n.data.trim().slice(0, 20), e, l: x.left, r: x.right, a: x.top + h, b: x.bottom - h}); } }
  const Q = [...r.querySelectorAll('.qr')].map(q => q.getBoundingClientRect()), sur = (x, l, a, d, b) => Math.min(x.r, d) - Math.max(x.l, l) > 3 && Math.min(x.b, b) - Math.max(x.a, a) > 3;
  T.forEach((x, i) => { if (x.l < B.left - 2 || x.r > B.right + 2 || x.a < B.top - 2 || x.b > B.bottom + 2) F.push('texte coupé'); if (Q.some(q => sur(x, q.left, q.top, q.right, q.bottom))) F.push('code QR sur un texte'); T.slice(0, i).forEach(y => { if (x.e !== y.e && sur(x, y.l, y.a, y.r, y.b)) F.push('textes l’un sur l’autre'); }); });
  if (!T.length) F.push('aucun texte'); return [...new Set(F)]; }"""


def trouver(cle, dos=None):
    vu = dos and dos / "modeles.json"   # la version que le client a vue le jour de sa commande
    for m in json.loads((vu if vu and vu.exists() else R / "data/modeles.json").read_text("utf8"))["metiers"]:
        for i in m["idees"]:
            if i["cle"] == cle: return m, i
    print("REFUSÉE : idée inconnue"); sys.exit(2)


class Porte(http.server.SimpleHTTPRequestHandler):
    dos = None
    def translate_path(self, p): return str(self.dos / Path(p).name) if p.startswith("/__client/") else super().translate_path(p)
    def log_message(self, *a): pass


def donnees(c, m, i, g, photos):
    """La même construction que donnees() et lister() dans assets/creations.js."""
    f = lambda x: dict(photo=x["photo"]["f"], x=x["photo"]["x"], y=x["photo"]["y"], teintes=x["teintes"], accroche=x["t"][g][0], service=x["t"][g][1], prix=x["prix"]); vu, L = set(), []
    k0 = m["idees"].index(i)
    for x in [i] + m["idees"][k0 + 1:] + m["idees"][:k0]:   # comme apres() dans assets/creations.js
        if x["t"][g][1] not in vu: vu.add(x["t"][g][1]); L.append(f(x))
    t = (c.get("textes") or {}).get(g) or {}; d = dict(f(i), angle=i["angle"], st=i.get("st"), metier=m["cle"], metierNom=m["noms"][g], voix=m.get("voix"), langue=g, nom=c["commerce"], tel=c["appel"], format="a4", prix=c.get("prix") or "")
    if g == c["langue"]: d.update(accroche=c["atout1"], service=c["nom"])
    else: d.update(accroche=t.get("accroche") or d["accroche"], service=t.get("service") or d["service"])
    lignes = [x.strip() for x in (t.get("liste") or "").split("\n") if x.strip()][:7]
    if lignes:
        N = []
        for n, x in enumerate(lignes): k = re.match(r"^(.*?)[\s:–-]*(\d[\d.,]*\s*[^\s\d]{0,4})$", x); N.append(dict(L[n % len(L)], service=(k[1] if k else x)[:34], prix=k[2] if k else ""))
        L = N
    if photos: d.update(photos[0]); L = [dict(x, **photos[n % len(photos)]) for n, x in enumerate(L)]
    d["liste"] = L; return d


def main(dos):
    c = json.loads((dos / "commande.json").read_text("utf8")); m, i = trouver(c["idee"], dos); niv = c.get("niveau") or "simple"; aff = c["offre"] == "affiche"; P = []
    for n, f in enumerate(c.get("photos") or []):
        im = ImageOps.exif_transpose(Image.open(dos / f)).convert("RGB"); im.thumbnail((3200, 3200)); im.save(dos / f"photo-{n}.jpg", quality=93); P.append(dict(photo=f"__client/photo-{n}.jpg", x=50, y=50, teintes=teintes(im)))
    if not aff and not os.environ.get("MUSIQUE") and not os.environ.get("SANS_MUSIQUE"): print("REFUSÉE : musique absente"); return 4
    MUSIQUE = os.environ.get("MUSIQUE"); Porte.dos = dos; sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Porte, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"; sorties, faute = [], []
    langues = [c["langue"]] + ([g for g in ("fr", "es", "en") if g != c["langue"]] if niv == "max" else []); N0 = NOMS[c["langue"]]
    with sync_playwright() as p:
        b = p.chromium.launch()
        def page(d, js, fmt):
            w, h, k, _ = TAILLE[fmt]; g = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=k); g.goto(u + "robots.txt"); g.set_content(f'<base href="{u}"><style>body{{margin:0;overflow:hidden}}</style><script charset=utf-8 src="/assets/vendor/qrcode-2.js"></script><script charset=utf-8 src="/assets/modeles.js"></script>'); g.wait_for_function("window.MakModeles")
            g.evaluate("async ([d,f])=>{const r=(new Function('d','return '+f))(d);document.body.appendChild(r);await r.pret;await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;if(r.ajuster)r.ajuster();window.R=r}", [d, js]); return g
        for lg in langues:
            d = donnees(c, m, i, lg, P); suf = f" · {LANGUES[lg]}" if len(langues) > 1 else ""
            if aff:
                pro = "Object.assign({},d,{angle:MakModeles.proDe(d)"
                pieces = {"simple": [(0, "MakModeles.dessiner(d)", "a4")], "pro": [(k, f"MakModeles.dessiner({pro},format:'{f}'}}))", f) for k, f in ((0, "a4"), (1, "affiche"), (2, "video"))],
                    "max": [(k, f"MakModeles.dessiner(Object.assign({{}},d,{{angle:MakModeles.pieceDe(d,{n}),format:'{f}'}}))", f) for n, (k, f) in enumerate(((0, "a4"), (2, "video"), (3, "a4"), (4, "carte"), (5, "carte")))]}[niv]
                for k, js, fmt in pieces:
                    g = page(d, js, fmt); faute.extend(g.evaluate(CONTROLE)); im = ImageOps.fit(Image.open(io.BytesIO(g.screenshot())).convert("RGB"), TAILLE[fmt][3], Image.LANCZOS); f = f"{len(sorties) + 1}.jpg.fini"; im.save(dos / f, "JPEG", quality=94, dpi=(300, 300), subsampling=0); g.close(); sorties.append(dict(fichier=f, nom=N0[k] + suf))
                continue
            import fabriquer as fb
            import numpy as np
            credit = os.environ.get("CREDIT", ""); d["credit"] = (f"{MUS[lg]} : {credit}. " if credit else "") + IA[lg]
            if niv != "simple" and MUSIQUE:   # les coupes tombent sur les temps de la musique
                import rythme; d["tempo"] = rythme.preparer(MUSIQUE, dos / "musique-prete.wav", 38); os.environ["MUSIQUE"] = str(dos / "musique-prete.wav")
            g = page(d, f"MakModeles.creer(d,'video','{niv}')", "video"); D = g.evaluate("R.duree"); S = g.evaluate("R.scenes||null"); de = {"fr": "à partir de", "es": "desde", "en": "from"}[lg]; pr = f"{d['service']}" + (f", {de} {d['prix']}" if re.match(r"\s*\d", d["prix"] or "") else "")
            if S:
                P_ = [x for x in S if x["dit"]]; dits = [x["dit"] for x in P_]; dits[-1] = d["nom"]; dits = [re.sub(r"[?!.]?$", lambda z: z[0] or ".", x, count=1) for x in dits]; k = next((n for n, x in enumerate(P_) if n and x["dit"] == g.evaluate("l=>MakModeles.MOTS[l].prix", lg)), len(dits) - 2); dits[k] = pr + "."; T = [x["t"] + (.5 if x is S[0] else .4) for x in P_]
            else: dits = [d["accroche"] + ("" if d["accroche"][-1] in "?!." else "."), pr + ".", d["nom"] + "."]; T = [.7, 0, 0]
            V = fb.voix(dits, lg); L = [len(a) / fb.SR for a in V]
            if not S: T[1] = max(T[0] + L[0] + .5, 3.4); T[2] = min(max(T[1] + L[1] + .4, 11.8), D - .3 - L[2])
            for n in range(1, len(T)): T[n] = max(T[n], T[n - 1] + L[n - 1] + .12)
            assert T[-1] + L[-1] <= D - .1, "la voix dépasse"
            coups = [x["t"] for x in S[1:]] if S else None; fb.bande(V, [(t, t + x) for t, x in zip(T, L)], D, dos, coups)
            def filmer(g, fmt, nom):
                f = f"{len(sorties) + 1}.mp4"
                q = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(F), "-c:v", "mjpeg", "-i", "-", "-i", str(dos / "son.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-maxrate", "11M", "-bufsize", "22M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", f"{D:.3f}", "-movflags", "+faststart", str(dos / f)], stdin=subprocess.PIPE)
                for n in range(round(F * D)): g.evaluate("t=>R.aller(t)", n / F); q.stdin.write(g.screenshot(type="jpeg", quality=93))
                q.stdin.close(); assert q.wait() == 0; g.close(); fb.W, fb.H = TAILLE[fmt][3]; x, rate = fb.controler(dos / f); rate = [r for r in rate if r not in ("15 à 20 secondes", "silence")]; faute.extend(rate); sorties.append(dict(fichier=f, nom=N0[nom] + suf)); print(f"{lg} {fmt} {x:.1f} s", rate or "", flush=True); return f
            g.evaluate("R.aller(R.couv)"); couverture = g.screenshot(type="jpeg", quality=95); f1 = filmer(g, "video", 6)
            if lg == langues[0] and niv != "simple":
                filmer(page(d, f"MakModeles.creer(Object.assign(d,{{film:'affiche'}}),'video','{niv}')", "affiche"), "affiche", 7)
                if niv == "max": filmer(page(d, "MakModeles.ecran(d,'max')", "ecran"), "ecran", 8)
                fb.bande([np.zeros(200)], [(0, .01)], D, dos, coups); f = f"{len(sorties) + 1}.mp4"
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(dos / f1), "-i", str(dos / "son.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{D:.3f}", "-movflags", "+faststart", str(dos / f)], check=True, timeout=120); sorties.append(dict(fichier=f, nom=N0[9] + suf))
            f = f"{len(sorties) + 1}.jpg.fini"; (dos / f).write_bytes(couverture); sorties.append(dict(fichier=f, nom=N0[10] + suf))
    for x in sorties:
        if x["fichier"].endswith(".fini"): (dos / x["fichier"]).rename(dos / x["fichier"].replace(".jpg.fini", "-fini.jpg")); x["fichier"] = x["fichier"].replace(".jpg.fini", "-fini.jpg")
    (dos / "livraison.json").write_text(json.dumps(sorties, ensure_ascii=False), "utf8"); print(("À REVOIR : " + ", ".join(sorted(set(faute)))) if faute else "BON", len(sorties), "fichier(s)"); return 3 if faute else 0


if __name__ == "__main__": sys.exit(main(Path(sys.argv[1]).resolve()))
