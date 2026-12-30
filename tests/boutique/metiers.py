from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k,u in ((390,844,'tel','metiers/pagina-web-peluqueria.html'),(1280,860,'pc','metiers/site-plombier.html'),(320,640,'petit','metiers/pet-grooming-website.html'),(390,844,'hub','metiers/webs-por-oficio.html')):
        x=n.new_context(viewport=dict(width=w,height=h),locale='es-ES',service_workers='block'); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:150])); g.on('response',lambda r:E.append(r.url[-60:]) if r.status==404 else None)
        g.goto('http://127.0.0.1:8098/'+u); g.wait_for_timeout(1500); H=g.evaluate('document.documentElement.scrollHeight')
        g.evaluate("(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}scrollTo(0,0)})()"); g.wait_for_timeout(1200+H//5)
        print(k,H,g.evaluate("[...document.querySelectorAll('main *')].filter(x=>!x.closest('.mt-exemples')&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.className||x.tagName).slice(0,5)"),g.title(),E[:4], g.locator('.nav a').first.inner_text() if w>1000 else ''); g.screenshot(path=f'/tmp/mt-{k}.png',full_page=True); x.close()
    n.close()
