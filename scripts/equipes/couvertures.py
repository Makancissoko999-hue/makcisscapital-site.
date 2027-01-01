"""Images de la fiche Gumroad de « Cuisine rentable » : les vraies feuilles du classeur, photographiées. Lancer après cuisine.py si le classeur change."""
import pathlib, sys
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; A = R / 'assets/numerique'
CSS = """*{margin:0;box-sizing:border-box}body{width:1600px;height:900px;overflow:hidden;font-family:'Liberation Sans',Arial,sans-serif;color:#16213f;background:#fff}
.f{position:absolute;box-shadow:0 30px 70px #0b132b40;border-radius:6px}h1{font-size:92px;line-height:1.02;letter-spacing:-3px;font-weight:700}h2{font-size:62px;line-height:1.08;letter-spacing:-1.6px;font-weight:700}p{font-size:33px;line-height:1.4}"""
def img(n): return f'file://{A}/{n}-en.webp'
PAGES = [
 # 1. la question du restaurateur, devant un vrai plat
 f"""<div style="position:absolute;inset:0;background:#16213f"></div><div style="position:absolute;right:0;top:0;width:760px;height:900px;background:url(file://{R}/PHOTO) center/cover"></div>
 <div style="position:absolute;left:90px;top:96px;width:720px;color:#fff"><h1 style="font-size:88px">What does this dish really earn you?</h1><p style="margin-top:40px;width:600px">An Excel workbook that costs your recipes and tells you what to change first.</p></div>
 <div style="position:absolute;left:90px;bottom:80px;color:#fff"><strong style="font-size:38px">Profitable Kitchen</strong><p style="font-size:29px">English, Español, Français</p></div>""",
 # 2. la feuille en grand
 f"""<div style="position:absolute;inset:0;background:#e9edf6"></div><div style="position:absolute;left:90px;top:64px;width:1420px"><h2>See which dishes to fix first.</h2><p style="margin-top:12px">And what each one costs you every week.</p></div><img class="f" src="{img('tableau')}" style="left:210px;top:236px;width:1180px">""",
 # 3. la décision, plat par plat
 f"""<div style="position:absolute;inset:0;background:#16213f"></div><div style="position:absolute;left:90px;top:84px;width:1420px;color:#fff"><h2>Keep it, promote it, rework it or drop it.</h2><p style="margin-top:18px">One clear line of advice for every dish on your menu.</p></div><img class="f" src="{img('decisions')}" style="left:90px;top:330px;width:1420px">""",
 # 4. la hausse
 f"""<div style="position:absolute;inset:0;background:#f7f4ec"></div><img class="f" src="{img('hausse')}" style="left:620px;top:160px;width:920px"><div style="position:absolute;left:90px;top:200px;width:470px"><h2>Prawns up 15%? See the new price.</h2><p style="margin-top:34px">Type the rise. The workbook shows every dish it hits.</p></div>"""]
if __name__ == '__main__':
    photo = sys.argv[1]
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport={'width': 1600, 'height': 900})
        for i, h in enumerate(PAGES, 1):
            f = pathlib.Path('/tmp/couv/p.html'); f.write_text(f'<!doctype html><meta charset=utf-8><style>{CSS}</style>' + h.replace('PHOTO', photo)); g.goto(f.as_uri()); g.wait_for_timeout(250); assert g.evaluate("[...document.images].every(i=>i.naturalWidth)")
            g.screenshot(path=str(A / f'gumroad-cuisine-{i}.jpg'), type='jpeg', quality=88)
        b.close()
