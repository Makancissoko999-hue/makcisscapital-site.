from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-blink-features=AutomationControlled'])
    for l,w in (('en',390),('es',390),('',390),('en',1280),('es',320)):
        c=b.new_context(viewport={'width':w,'height':900},locale={'en':'en-GB','es':'es-ES'}.get(l,'fr-FR')); g=c.new_page(); vus=[]; er=[]
        g.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
        g.on('request',lambda r: 'visite_page' in r.url and vus.append(r.post_data)); g.on('pageerror',lambda e: er.append(str(e)[:120]))
        g.goto('http://127.0.0.1:8098/marches/electronique-grece'+('-'+l if l else '')+'.html',referer='https://www.google.com/'); g.wait_for_timeout(1500)
        print(l or 'fr',w,g.evaluate("document.documentElement.scrollWidth-innerWidth"),vus,er)
        g.screenshot(path=f'bv-{l or "fr"}-{w}.png',full_page=True)
    b.close()
