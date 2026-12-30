"""Photographie les sites d'exemple pour le marché, dans les trois langues, et montre ce que chaque niveau contient :
  Simple  : la page d'accueil sur un téléphone          -> modeles/<idee>-s-<langue>.webp
  Pro     : huit présentations différentes (st.m), choisies par l'Agent Styliste -> modeles/<idee>-s2-<langue>.webp
  Pro Max : l'ordinateur, la galerie et la carte cadeau  -> modeles/<idee>-s3-<langue>.webp
Une idée n'est vendue que sous une seule forme (voir forme()) : pas de doublon. Usage : vignettes.py [idee …]   (serveur local sur $PORT, 8098)"""
import io, json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]; U = f"http://localhost:{os.environ.get('PORT', 8098)}/modele-site.html"
D = json.loads((R / "data/modeles.json").read_text("utf8")); veut = sys.argv[1:]; n = 0


def forme(cle):
    """affiche, video ou site : le même calcul que forme() dans assets/creations.js"""
    m, k = cle.rsplit("-", 1); return ("affiche", "video", "site")[(sum(map(ord, m)) + int(k)) % 3]


def photo(g, haut=None, clip=None):
    if haut is not None: g.evaluate("y=>scrollTo(0,y)", haut); g.wait_for_timeout(120)
    return Image.open(io.BytesIO(g.screenshot(clip=clip) if clip else g.screenshot())).convert("RGB")


def poser(fond, im, x, y, w, r=26, bord="#14141a"):
    h = round(im.height * w / im.width); im = im.resize((w, h), Image.LANCZOS); b = 7; S = 3
    c = Image.new("L", ((w + 2 * b) * S, (h + 2 * b) * S), 0); ImageDraw.Draw(c).rounded_rectangle((0, 0, c.width - 1, c.height - 1), (r + b) * S, fill=255); c = c.resize((w + 2 * b, h + 2 * b), Image.LANCZOS)
    o = Image.new("RGB", c.size, "#000000"); fond.paste(o, (x + 2, y + 9), c.point(lambda v: v * 22 // 100)); fond.paste(Image.new("RGB", c.size, bord), (x, y), c)
    m = Image.new("L", (w * S, h * S), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * S, fill=255); fond.paste(im, (x + b, y + b), m.resize((w, h), Image.LANCZOS))


def haut_de(g, mots):
    """La hauteur de la première partie qui contient un de ces sélecteurs"""
    return g.evaluate("L=>{for(const s of L){const e=document.querySelector(s);if(e)return Math.max(0,e.getBoundingClientRect().top+scrollY-16)}return null}", mots)


def pencher(im, angle):
    """Un écran penché, avec ses coins ronds et son ombre."""
    S = 2; w, h = im.size; m = Image.new("L", (w * S, h * S), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * S - 1, h * S - 1), 30 * S, fill=255); o = im.convert("RGBA"); o.putalpha(m.resize((w, h), Image.LANCZOS)); return o.rotate(angle, Image.BICUBIC, expand=True)


def coller(fond, o, x, y, ombre=70):
    a = o.getchannel("A"); z = Image.new("L", (o.width + 60, o.height + 60), 0); z.paste(a.point(lambda v: v * ombre // 255), (30, 30)); z = z.filter(ImageFilter.GaussianBlur(14)); fond.paste(Image.new("RGB", z.size, "#000000"), (x - 30, y - 14), z); fond.paste(o.convert("RGB"), (x, y), a)


def presenter(k, i, t, o, tel, ordi):
    """Huit présentations. tel(sélecteurs) et ordi(sélecteurs) photographient la partie voulue du vrai site."""
    T = i["teintes"]; W, H = 786, 982; c = Image.new("RGB", (W, H), T[("t", "a", "n", "t", "c", "a", "n", "t")[k]]); l = lambda im, w: im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if k == 0: poser(c, tel(None), 34, 70, 372); poser(c, tel(["#services"]), 440, 190, 300)
    elif k == 1: poser(c, ordi(None), 26, 120, 720, 14); poser(c, tel(["#services"]), 470, 470, 256)
    elif k == 2: [coller(c, pencher(l(x, 330), a), px, py) for x, a, px, py in ((tel(["#services"]), 9, -60, 150), (tel(["#reserver", "#infos"]), -9, 440, 150), (tel(None), 0, 228, 90))]
    elif k == 3: coller(c, pencher(l(ordi(None), 1060), -11), -70, -40); coller(c, pencher(l(ordi(["#services"]), 1060), -11), -190, 560)
    elif k == 4: poser(c, tel(None), 150, 60, 480, 40)
    elif k == 5: [c.paste(l(x, W - 72), (36, y)) for x, y in ((ordi(None), 36), (ordi(["#services"]), 36 + 414 + 14), (ordi([".mot", "#reserver"]), 36 + 2 * 428))]
    elif k == 6: poser(c, ordi(None), 60, 90, 1060, 18); poser(c, tel(None), 50, 420, 268)
    else: coller(c, pencher(l(tel(None), 400), -6), 20, 40); coller(c, pencher(l(tel([".mot", "#services"]), 400), -6), 60, 850); coller(c, pencher(l(tel(["#services"]), 400), -6), 440, -110); coller(c, pencher(l(tel(["#reserver", "#infos"]), 400), -6), 480, 700)
    return c


CACHE = "document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='.mk{display:none!important}*{scroll-behavior:auto!important}';document.head.append(s)})"
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 393, "height": 491}, device_scale_factor=1.2); t = b.new_page(viewport={"width": 393, "height": 780}, device_scale_factor=1.5); o = b.new_page(viewport={"width": 1240, "height": 720}, device_scale_factor=1)
    for x in (g, t, o): x.add_init_script(CACHE)
    def ouvrir(q, i, l, niv):
        q.goto("about:blank"); q.goto(f"{U}?i={i['cle']}&l={l}&n={niv}"); q.wait_for_selector("h1"); q.evaluate("Promise.all([document.fonts.ready,...[...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>0)})])")
    for i in [i for m in D["metiers"] for i in m["idees"]]:
        if forme(i["cle"]) != "site" or (veut and i["cle"] not in veut): continue
        for l in ("fr", "es", "en"):
            N = [R / f"modeles/{i['cle']}-{s}-{l}.webp" for s in ("s", "s2", "s3")]
            if not veut and all(f.exists() for f in N): continue
            ouvrir(g, i, l, "simple"); photo(g).save(N[0], quality=66, method=6); fond = i["teintes"]["t"]
            ouvrir(t, i, l, "pro"); ouvrir(o, i, l, "pro"); prendre = lambda q: (lambda L: photo(q, 0 if L is None else (haut_de(q, L) or 900)))
            presenter((i.get("st") or {}).get("m", 0), i, t, o, prendre(t), prendre(o)).save(N[1], quality=76, method=6)
            ouvrir(o, i, l, "max"); e = photo(o, 0); ouvrir(t, i, l, "max"); t.evaluate("MK_ALLER('service')"); t.wait_for_timeout(150); t.evaluate("Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))"); ga = photo(t, 0); t.evaluate("MK_ALLER('offrir')"); bo = photo(t, 0)
            z = (i.get("st") or {}).get("m", 0) % 3; c = Image.new("RGB", (786, 982), i["teintes"][("t", "n", "a")[z]])
            if z == 0: poser(c, e, 26, 46, 720, 14); poser(c, ga, 120, 420, 236, 22); poser(c, bo, 418, 470, 236, 22)
            elif z == 1: poser(c, ga, 60, 40, 250, 22); poser(c, bo, 440, 90, 250, 22); poser(c, e, 26, 500, 720, 14)
            else: coller(c, pencher(ga.resize((330, round(ga.height * 330 / ga.width))), 7), -40, 380); coller(c, pencher(bo.resize((330, round(bo.height * 330 / bo.width))), -7), 440, 400); poser(c, e, 26, 40, 720, 14)
            fait = c; c.save(N[2], quality=74, method=6); n += 1
print(n, "site(s) photographiés")
