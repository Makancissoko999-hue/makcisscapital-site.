exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k in ((390,844,'tel'),(1280,860,'pc'),(320,640,'petit')):
        x=n.new_context(viewport=dict(width=w,height=h),locale='fr-FR',timezone_id='Europe/Madrid'); x.set_default_timeout(9000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:160])); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=STUB))
        dep=lambda:g.evaluate("[...document.querySelectorAll('main *')].filter(x=>x.offsetParent&&x.getBoundingClientRect().right>innerWidth+1&&!x.closest('.rayons-boutique,nav')).map(x=>x.className||x.tagName).slice(0,4)")
        g.goto('http://127.0.0.1:8098/app.html#profil/trace'); g.wait_for_selector('.trace-ligne'); g.wait_for_timeout(900); g.screenshot(path=f'/home/claude/bqtest/t-{k}.png'); print(k,'trace',g.locator('.trace-ligne').count(),g.locator('.trace-ligne').first.inner_text().replace('\n',' | '),dep())
        g.goto('http://127.0.0.1:8098/app.html#prive/videos'); g.wait_for_selector('.vi-case'); g.wait_for_timeout(900); print('  maison',g.evaluate('location.hash'),g.locator('.vi-case').count(),dep()); g.screenshot(path=f'/home/claude/bqtest/m-{k}.png')
        g.goto('http://127.0.0.1:8098/app.html#vendeur/'+A); g.wait_for_selector('.bqp-case'); g.locator('.profil-onglets button',has_text='Gérer').click(); g.wait_for_timeout(700); g.screenshot(path=f'/home/claude/bqtest/g-{k}.png',full_page=True); print('  gérer',g.locator('.gerer-boutique .ligne-regl').count(),dep()); g.locator('.profil-onglets button',has_text='Avis').click(); g.wait_for_timeout(500); g.screenshot(path=f'/home/claude/bqtest/v-{k}.png',full_page=True); print('  avis',dep(),[e for e in E]); x.close()
    n.close()
