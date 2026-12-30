from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch()
    for i,n in (('restaurant-01','simple'),('restaurant-01','pro'),('restaurant-01','max')):
        c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=3,locale='es-ES'); g=c.new_page(); g.goto(f'http://127.0.0.1:8098/modele-site.html?i={i}&l=es&n={n}'); g.wait_for_timeout(2200)
        g.evaluate("[...document.querySelectorAll('body *')].filter(x=>getComputedStyle(x).position==='fixed'&&/Quiero esta web/.test(x.innerText)).forEach(x=>x.style.display='none')")
        g.screenshot(path=f'v-{n}.png')
        if n=='simple': g.screenshot(path='v-simple-long.png',full_page=True)
        if n=='pro':
            g.evaluate("document.querySelector('.res').scrollIntoView()"); g.wait_for_timeout(700); g.screenshot(path='v-pro-res.png')
        if n=='max':
            g.evaluate("(document.querySelector('#galerie')||document.body).scrollIntoView()"); g.wait_for_timeout(700); g.screenshot(path='v-max-gal.png')
    b.close()
from PIL import Image
s=Image.new('RGB',(1500,900),'#888')
for k,f in enumerate(['v-simple','v-pro-res','v-max-gal','v-max']): s.paste(Image.open(f+'.png').convert('RGB').resize((300,649)),(k*305,0))
l=Image.open('v-simple-long.png').convert('RGB');l.thumbnail((280,900));s.paste(l,(1225,0));s.save('vue.png')
