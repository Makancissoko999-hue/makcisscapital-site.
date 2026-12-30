exec(open('/home/claude/bqtest/prive.py').read().split('\nwith sync_playwright()')[0])
STUB=STUB.replace('rpc:function(n){return q(n)}','rpc:function(n,P){if(n==="tv_ia_infos"){var o={};(P.p_ids||[]).forEach(function(i,j){o[i]={vues:(j*37)%1900,jaime:j%9,commentaires:j%4}});return Promise.resolve({data:o,error:null})}return q(n)}')
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k in ((390,844,'tel'),(1280,860,'pc'),(320,640,'petit')):
        x=n.new_context(viewport=dict(width=w,height=h),locale='fr-FR'); x.set_default_timeout(9000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:120])); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=STUB))
        g.goto('http://127.0.0.1:8098/app.html#prive/videos'); g.wait_for_selector('.vi-case'); g.wait_for_timeout(1500); g.screenshot(path=f'/home/claude/bqtest/p-{k}.png')
        dep=lambda s:g.evaluate("s=>[...document.querySelectorAll(s)].filter(x=>x.offsetParent&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.className||x.tagName).slice(0,4)",s)
        print(k,g.locator('.vi-case').count(),g.locator('.vi-zone .profil-onglets button').all_inner_texts(),dep('.vi-zone *'),g.locator('.vi-zone .grille-suite').inner_text())
        g.locator('.vi-outils .bouton').click(); g.wait_for_timeout(500); print('  vues',g.locator('.vi-photo b:not(.vi-duree)').all_inner_texts()[:5]); g.screenshot(path=f'/home/claude/bqtest/p-{k}.png'); g.locator('.vi-zone input').fill('maroc'); print('  maroc',g.locator('.vi-case').count(),g.locator('.vi-case strong').first.inner_text()); g.locator('.vi-zone input').fill('')
        g.locator('.vi-case').first.click(); g.wait_for_timeout(900); g.screenshot(path=f'/home/claude/bqtest/o-{k}.png'); print('  ouverte',g.locator('.vi-detail h2').inner_text(),g.locator('.vi-detail .rayons-boutique button').all_inner_texts(),dep('.vi-ouverte *'))
        g.locator('.vi-detail .rayons-boutique button').nth(1).click(); a=g.locator('.vi-detail h2').inner_text(); g.locator('.vi-rond').nth(1).click(); print('  es:',a,'| suivante:',g.locator('.vi-detail h2').inner_text(),g.locator('.vi-haut .meta').inner_text()); g.locator('.vi-haut .bouton').click(); g.wait_for_timeout(400); print('  fermée',g.locator('.vi-ouverte').count(),[e for e in E if 'undefined (reading' not in e]); x.close()
    n.close()
