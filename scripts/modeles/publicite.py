"""L'Agent Publicitaire. Chaque jour, il fait un film pour NOS créations : affiches, vidéos ou sites, un genre par jour, un métier différent, en trois langues.
Il écrit creations/<clé>/ (creation.mp4, apercu.jpg, fiche.json) : l'Agent Atelier le ramasse et le publie sur Facebook, Instagram, TikTok, YouTube et Telegram.
Usage : publicite.py JOUR LANGUE CLE   (JOUR : nombre de jours, il choisit tout seul le genre, le métier et la phrase). Variables : MUSIQUE, CREDIT, VOIX_DIR. --essai : sans voix ni musique."""
import functools, http.server, json, os, re, subprocess, sys, threading, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]; sys.path[:0] = [str(Path(__file__).resolve().parent), str(R / "scripts/video_pro/auto")]
from styliste import forme
F = 30; ESSAI = "--essai" in sys.argv; D = json.loads((R / "data/modeles.json").read_text("utf8"))["metiers"]; GENRES = ("affiche", "site", "video", "site")   # nos sites, avec l'essai gratuit, passent une fois sur deux
PRIX = {"affiche": {"simple": 14, "pro": 23, "max": 30}, "video": {"simple": 14, "pro": 30, "max": 70}, "site": {"simple": 114, "pro": 290, "max": 590}}
ACCROCHES = {
    "affiche": [("Votre vitrine parle. Que dit-elle ?", "Tu escaparate habla. ¿Qué dice?", "Your window speaks. What does it say?"), ("Une feuille écrite à la main ne vend pas.", "Una hoja escrita a mano no vende.", "A handwritten sheet does not sell."), ("Ils passent devant chez vous. Arrêtez-les.", "Pasan por delante. Haz que entren.", "They walk past your door. Stop them.")],
    "site": [("On vous cherche. On vous trouve ?", "Te buscan. ¿Te encuentran?", "They search for you. Do they find you?"), ("Fermé le soir ? Pas votre site.", "¿Cierras de noche? Tu web no.", "Closed at night? Not your website."), ("Vos prix, sans téléphoner.", "Tus precios, sin llamar.", "Your prices, no phone call needed.")],
    "video": [("On fait défiler. Arrêtez leur pouce.", "Pasan de largo. Haz que paren.", "They keep scrolling. Make them stop."), ("Une photo se regarde. Un film se retient.", "Una foto se mira. Un vídeo se recuerda.", "A photo is seen. A film is remembered."), ("Vingt secondes pour donner envie.", "Veinte segundos para dar ganas.", "Twenty seconds to make them want it.")]}
MOTS = {
    "fr": dict(essai=("Écrivez votre nom.", "Écrivez votre nom et vos prix. Le résultat s’affiche tout de suite."), essai_site=("Visitez avant d’acheter.", "Visitez le site en entier, avant d’acheter."), choix=("{m} métiers, {n} modèles.", "{m} métiers, {n} modèles, tous différents."), prix=("Le prix est clair.", "Trois niveaux, trois prix. À partir de {p} euros."), conseil="Conseil", avis=("Essayez d’abord. C’est gratuit.", "Un conseil : essayez d’abord, c’est gratuit. Si ça ne vous plaît pas, n’achetez rien."), avis_site=("Essayez 7 jours. C’est gratuit.", "Un conseil : essayez-le sept jours, c’est gratuit, sans carte bancaire. S’il ne vous plaît pas, n’achetez rien."), fin_site=("7 jours gratuits", "makciss capital point com. Votre site, sept jours gratuits."), fin=("Ouvrez Créations", "makciss capital point com, rubrique créations."), exemple="Exemples : commerces inventés, images créées par IA", ia="Voix et images créées par IA. Musique", noms=["Votre nom ici", "Chez Nora", "Maison Lila"], plans=dict(affiche=["1 affiche", "3 formats", "15 fichiers, 3 langues"], video=["15 secondes", "20 secondes", "3 films, 3 langues"], site=["1 page", "avec réservation", "site complet"]), des="dès ", genre=dict(affiche="Vos affiches", site="Votre site", video="Vos vidéos"), nom="français"),
    "es": dict(essai=("Escribe tu nombre.", "Escribe tu nombre y tus precios. Ves el resultado al momento."), essai_site=("Visítala antes de comprar.", "Visita la web entera, antes de comprar."), choix=("{m} oficios, {n} modelos.", "{m} oficios, {n} modelos, todos diferentes."), prix=("El precio está claro.", "Tres niveles, tres precios. Desde {p} euros."), conseil="Consejo", avis=("Pruébalo primero. Es gratis.", "Un consejo: pruébalo primero, es gratis. Si no te gusta, no compres nada."), avis_site=("Pruébala 7 días. Es gratis.", "Un consejo: pruébala siete días, es gratis, sin tarjeta. Si no te gusta, no compres nada."), fin_site=("7 días gratis", "makciss capital punto com. Tu web, siete días gratis."), fin=("Abre Creaciones", "makciss capital punto com, sección creaciones."), exemple="Ejemplos: negocios inventados, imágenes creadas con IA", ia="Voz e imágenes creadas con IA. Música", noms=["Tu nombre aquí", "Casa Nora", "Taller Lila"], plans=dict(affiche=["1 cartel", "3 formatos", "15 archivos, 3 idiomas"], video=["15 segundos", "20 segundos", "3 vídeos, 3 idiomas"], site=["1 página", "con reservas", "web completa"]), des="desde ", genre=dict(affiche="Tus carteles", site="Tu web", video="Tus vídeos"), nom="espagnol"),
    "en": dict(essai=("Type your name.", "Type your name and your prices. You see the result right away."), essai_site=("Visit before you buy.", "Visit the whole website, before you buy."), choix=("{m} trades, {n} designs.", "{m} trades, {n} designs, all different."), prix=("Clear prices.", "Three levels, three prices. From {p} euros."), conseil="Tip", avis=("Try it first. It is free.", "A tip: try it first, it is free. If you do not like it, do not buy anything."), avis_site=("Try it 7 days. It is free.", "A tip: try it for seven days, it is free, no card needed. If you do not like it, do not buy anything."), fin_site=("7 days free", "makciss capital dot com. Your website, seven days free."), fin=("Open Creations", "makciss capital dot com, creations."), exemple="Samples: made-up businesses, AI-made images", ia="AI-made voice and images. Music", noms=["Your name here", "Nora’s Place", "Lila House"], plans=dict(affiche=["1 poster", "3 formats", "15 files, 3 languages"], video=["15 seconds", "20 seconds", "3 films, 3 languages"], site=["1 page", "with booking", "full website"]), des="from ", genre=dict(affiche="Your posters", site="Your website", video="Your videos"), nom="anglais")}


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def prix():
    """Les vrais prix du moment : le fondateur peut les changer depuis son espace."""
    try:
        cle = re.search(r"sb_publishable_[\w-]+", (R / ".github/workflows/atelier-clients.yml").read_text("utf8"))[0]; q = urllib.request.Request("https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/idees_lecons", b"{}", {"apikey": cle, "Content-Type": "application/json"})
        for g, n in (json.loads(urllib.request.urlopen(q, timeout=30).read()).get("prix") or {}).items(): PRIX.get(g, {}).update({k: round(float(v)) for k, v in n.items()})
    except Exception as e: print("prix lus dans le programme :", type(e).__name__)


def main(jour, lg, cle):
    prix(); g = GENRES[jour % 4]; tour = jour // 2 if g == "site" else jour // 4; M = [m for m in D if sum(forme(i["cle"]) == g for i in m["idees"]) and any(i.get("neuf") for i in m["idees"])] or D; m = M[(tour * 5) % len(M)]; I = sorted([i for i in m["idees"] if forme(i["cle"]) == g] or m["idees"], key=lambda i: -i.get("neuf", 0)); i = I[tour // len(M) % len(I)]
    x, L = MOTS[lg], ("fr", "es", "en").index(lg); acc = ACCROCHES[g][tour % 3][L]; n = sum(forme(y["cle"]) == g for z in D for y in z["idees"]); f = dict(m=len(D), n=n, p=PRIX[g]["simple"]); es, av, fi = (x["essai_site"], x["avis_site"], x["fin_site"]) if g == "site" else (x["essai"], x["avis"], x["fin"])
    dits = [acc, es[1], x["choix"][1].format(**f), x["prix"][1].format(**f), av[1], fi[1]]; ecran = [acc, es[0], x["choix"][0].format(**f), x["prix"][0], av[0], fi[0]]
    dos = R / "creations" / cle; dos.mkdir(parents=True, exist_ok=True)
    if ESSAI: durees = [2.2, 3.6, 3, 3, 4.4, 2.8]; V = None
    else:
        import fabriquer as fb
        V = fb.voix(dits, lg); durees = [len(a) / fb.SR for a in V]
    T, t = [], 0.0
    for k, d in enumerate(durees): T.append(round(t, 3)); t += max(d + (.62 if k == 0 else .42), 3.4 if k == 1 else 2.3)
    total = round(t + 1.0, 2); sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{sv.server_port}/"
    noms = [dict(nom=y) for y in x["noms"]]; tmp = Path(os.environ.get("RUNNER_TEMP", "/tmp"))
    with sync_playwright() as p:
        b = p.chromium.launch()
        if g == "site":   # trois vraies pages du site Pro Max
            q = b.new_page(viewport={"width": 393, "height": 700}, device_scale_factor=1.5); q.goto(f"{u}modele-site.html?i={i['cle']}&l={lg}&n=max"); q.wait_for_selector("h1"); q.add_style_tag(content=".mk{display:none!important}"); pages = {"fr": ("L’accueil", "Une page par service", "La carte cadeau"), "es": ("El inicio", "Una página por servicio", "La tarjeta regalo"), "en": ("The home page", "A page per service", "The gift card")}[lg]; noms = []
            for k, v in enumerate(("accueil", "service", "offrir")):
                q.evaluate("v=>MK_ALLER(v)", v); q.wait_for_timeout(500); q.evaluate("Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))"); (R / "creations" / f"page-{lg}-{k}.png").write_bytes(q.screenshot()); noms.append(dict(nom=pages[k], image=f"creations/page-{lg}-{k}.png"))
        w = b.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=2); w.on("pageerror", lambda e: print("ERREUR", e)); w.goto(u + "scripts/modeles/publicite.html"); w.wait_for_function("!!(window.MakCreations && window.preparer)")
        c = dict(genre=g, langue=lg, metier=m["cle"], idee=i["cle"], jour=jour, temps=T, duree=total, textes=dict(dits=dits, ecran=ecran, noms=noms, conseil=x["conseil"], exemple=x["exemple"], plans=[[a, x["plans"][g][k], (x["des"] if g == "site" and False else "") + f"{PRIX[g][s]} €"] for k, (a, s) in enumerate((("Simple", "simple"), ("Pro", "pro"), ("Pro Max", "max")))]), credit=f"{x['ia']} : {os.environ.get('CREDIT', '')}"); w.evaluate("c=>preparer(c)", c)
        if ESSAI:
            from PIL import Image; import io
            W = Image.new("RGB", (9 * 276, 480), "#888")
            for k, s in enumerate((0.02, T[1] - .3, T[1] + .6, T[2] - .6, T[3] - .5, T[4] - .5, T[5] - .5, T[5] + 1.4, total - .1)): w.evaluate("t=>aller(t)", s); W.paste(Image.open(io.BytesIO(w.screenshot())).convert("RGB").resize((270, 480)), (k * 276, 0))
            W.save(tmp / f"pub-{g}-{lg}.png"); print(tmp / f"pub-{g}-{lg}.png", total, "s", i["cle"]); return 0
        tr = tmp / f"son-{cle}"; tr.mkdir(exist_ok=True); fb.bande(V, [(a + (.3 if k == 0 else .2), a + d) for k, (a, d) in enumerate(zip(T, durees))], total, tr); so = dos / "creation.mp4"
        ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(F), "-c:v", "mjpeg", "-i", "-", "-i", str(tr / "son.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", f"{total:.3f}", "-movflags", "+faststart", str(so)], stdin=subprocess.PIPE)
        for k in range(round(F * total)): w.evaluate("t=>aller(t)", k / F); ff.stdin.write(w.screenshot(type="jpeg", quality=92))
        ff.stdin.close(); assert ff.wait() == 0; w.evaluate("t=>aller(t)", 1.4); (dos / "apercu.jpg").write_bytes(w.screenshot(type="jpeg", quality=90))
    d, rate = fb.controler(so); rate = [r for r in rate if r not in ("15 à 20 secondes", "silence")]
    if rate or not 15 <= d <= 34: print("REFUSÉE", d, rate); return 3
    lien = f"https://makcisscapital.com/services.html?l={lg}&g={g}"; corps = "\n\n".join([acc, dits[1], dits[2], dits[3], dits[4], "👉 " + lien, f"({x['exemple']}. {x['ia']} : {os.environ.get('CREDIT', '')}.)", {"fr": "#commerce #publicite #petitcommerce #MAKCISSCAPITAL", "es": "#negocio #publicidad #pequeñocomercio #Jerez #MAKCISSCAPITAL", "en": "#smallbusiness #advertising #marketing #MAKCISSCAPITAL"}[lg]])
    (dos / "fiche.json").write_text(json.dumps(dict(titre=f"{x['genre'][g]} : {acc} en {x['nom']}"[:120], genre="video", commerce="MAKCISS CAPITAL", prix_conseille=f"{PRIX[g]['simple']} €", legende=corps, fichier="creation.mp4", note=f"Logo MAKCISS. Publicité de nos créations ({g}), modèle {i['cle']}. Musique libre : {os.environ.get('CREDIT', '')}"), ensure_ascii=False), "utf8"); print("BONNE", cle, d, "s", i["cle"]); return 0


if __name__ == "__main__": A = [a for a in sys.argv[1:] if a != "--essai"]; sys.exit(main(int(A[0]), A[1], A[2]))
