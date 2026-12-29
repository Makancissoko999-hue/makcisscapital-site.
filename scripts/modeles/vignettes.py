"""Photographie chaque site d'exemple (téléphone, 3 langues) pour la carte du marché. Usage : vignettes.py [idee …]   (serveur local sur $PORT, 8098)"""
import io, json, os, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parents[2]; U = f"http://localhost:{os.environ.get('PORT', 8098)}/modele-site.html"
D = json.loads((R / "data/modeles.json").read_text("utf8")); veut = sys.argv[1:]; n = 0
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 393, "height": 491}, device_scale_factor=1.2); g.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='.mk{display:none!important}';document.head.append(s)})")
    for i in [i for m in D["metiers"] for i in m["idees"]]:
        for l in ("fr", "es", "en"):
            f = R / f"modeles/{i['cle']}-s-{l}.webp"
            if veut and i["cle"] not in veut or not veut and f.exists(): continue
            g.goto("about:blank"); g.goto(f"{U}?i={i['cle']}&l={l}"); g.wait_for_selector("h1"); g.evaluate("Promise.all([document.fonts.ready,...[...document.images].slice(0,3).map(i=>i.decode().catch(()=>0))])")
            Image.open(io.BytesIO(g.screenshot())).convert("RGB").save(f, quality=62, method=6); n += 1
print(n, "vignettes")
