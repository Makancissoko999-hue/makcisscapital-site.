"""Les photos des sites montrées en haut de l'accueil : de vrais exemples, ouverts sur un téléphone, dans les trois langues.
Usage : accueil.py    (à relancer quand le dessin des sites change)"""
import functools, http.server, io, sys, threading
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(R / "scripts/modeles")); from styliste import Muet
SITES = ["barbier-01", "restaurant-01", "beaute-01", "boulangerie-01", "garage-01", "fleurs-01"]; S = R / "assets/accueil"; S.mkdir(exist_ok=True)
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(R))); threading.Thread(target=sv.serve_forever, daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    for i in SITES:
        for l in ("fr", "es", "en"):
            g = b.new_page(viewport={"width": 390, "height": 790}, device_scale_factor=1.6, locale=l); g.goto(f"http://127.0.0.1:{sv.server_port}/modele-site.html?i={i}&l={l}&n=pro"); g.wait_for_selector("h1"); g.wait_for_function("[...document.images].slice(0,3).every(i=>i.complete)"); g.add_style_tag(content='.md-barre,[class*=bandeau],[class*=exemple]{display:none!important}'); g.evaluate("[...document.querySelectorAll('body *')].filter(x=>getComputedStyle(x).position==='fixed'&&x.getBoundingClientRect().top>500).forEach(x=>x.style.setProperty('display','none','important'))"); g.wait_for_timeout(1300)
            Image.open(io.BytesIO(g.screenshot())).convert("RGB").save(S / f"{i.split('-')[0]}-{l}.webp", quality=80, method=6); g.close()
