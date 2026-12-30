"""Photographie les sites d'exemple pour le marché, dans les trois langues, et montre ce que chaque niveau contient :
  Simple  : la page d'accueil sur un téléphone          -> modeles/<idee>-s-<langue>.webp
  Pro     : l'accueil et la réservation, deux téléphones -> modeles/<idee>-s2-<langue>.webp
  Pro Max : l'ordinateur, la galerie et la carte cadeau  -> modeles/<idee>-s3-<langue>.webp
Une idée n'est vendue que sous une seule forme (voir forme()) : pas de doublon. Usage : vignettes.py [idee …]   (serveur local sur $PORT, 8098)"""
import io, json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw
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
            ouvrir(t, i, l, "pro"); a, r = photo(t, 0), photo(t, haut_de(t, ["#reserver", ".pas", "section.res", "form"]) or 900); c = Image.new("RGB", (786, 982), fond); poser(c, a, 34, 70, 372); poser(c, r, 440, 190, 300); c.save(N[1], quality=74, method=6)
            ouvrir(o, i, l, "max"); e = photo(o, 0); ouvrir(t, i, l, "max"); ga = photo(t, haut_de(t, [".gal"]) or 1500); bo = photo(t, haut_de(t, ["section.cadeau"]) or 2300)
            c = Image.new("RGB", (786, 982), fond); poser(c, e, 26, 46, 720, 14); poser(c, ga, 120, 420, 236, 22); poser(c, bo, 418, 470, 236, 22); c.save(N[2], quality=74, method=6); n += 1
print(n, "site(s) photographiés")
