exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
import json
O=[dict(genre=g,niveau=n,prix=p,noms={},ouvert=True) for g,P in dict(site=(149,349,790),video=(29,69,149),affiche=(15,39,89)).items() for n,p in zip(('simple','pro','max'),P)]
S3=STUB.replace("rpc:function(n,p){","rpc:function(n,p){window.OF=window.OF||"+json.dumps(O)+";if(n==='creations_offres')return Promise.resolve({data:JSON.parse(JSON.stringify(window.OF))});if(n==='creations_offre_regler'){window.DER=p;window.OF.forEach(function(o){if(o.genre===p.p_genre&&o.niveau===p.p_niveau){o.prix=p.p_prix;o.noms=p.p_noms;o.ouvert=p.p_ouvert}});return Promise.resolve({data:null})}if(n==='idees_lecons')return Promise.resolve({data:{prix:{site:{simple:149,pro:349,max:590}},noms:{site:{max:{fr:'Site Complet'}}},fermes:{site:['simple'],affiche:['pro']},retirees:[]}});")
assert 'creations_offres' in S3
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k in ((390,844,'tel'),(1280,860,'pc'),(320,640,'petit')):
        x=n.new_context(viewport=dict(width=w,height=h),locale='fr-FR'); x.set_default_timeout(15000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:160])); g.on('dialog',lambda d:(print('  question:',d.message[:120]),d.accept())); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=S3)); g.route('**/*.supabase.co/**',lambda r:r.fulfill(status=200,json=[]))
        g.goto('http://127.0.0.1:8098/app.html#prive/offres'); g.wait_for_selector('.carte-offre'); g.wait_for_timeout(700)
        c=g.locator('.carte-offre').nth(2); c.locator('input[type=number]').fill('590'); c.locator('input[type=text]').first.fill('Site Complet'); g.wait_for_timeout(200); print(k,c.locator('.offre-tete').inner_text().replace('\n','|'))
        g.screenshot(path=f'/home/claude/bqtest/of-{k}.png',full_page=False); c.screenshot(path=f'/home/claude/bqtest/ofc-{k}.png'); c.locator('[type=submit]').click(); g.wait_for_timeout(600); print(g.evaluate('JSON.stringify(window.DER)'))
        c=g.locator('.carte-offre').nth(0); c.locator('.porte').click(); c.locator('input[type=number]').fill('900'); c.locator('.porte').click(); c.locator('[type=submit]').click(); g.wait_for_timeout(500)
        print(' déborde',g.evaluate("[...document.querySelectorAll('.offres *')].filter(x=>x.getBoundingClientRect().right>innerWidth+1).length"),E[:2])
        x.close(); x=n.new_context(viewport=dict(width=w,height=h),locale='fr-FR'); x.set_default_timeout(15000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:160])); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=S3)); g.route('**/*.supabase.co/**',lambda r:r.fulfill(status=200,json=[]))
        g.goto('http://127.0.0.1:8098/app.html?g=site&i=coiffure-03#catalogue/creations'); g.wait_for_timeout(5000); g.screenshot(path='/tmp/deb.png'); print(g.evaluate("[location.href,document.querySelectorAll('dialog[open]').length]"))
        g.wait_for_selector('dialog[open]',timeout=2000); print(' fiche',g.locator('dialog .cr-plan').all_inner_texts(),g.locator('dialog .cr-prix').inner_text(),E[:2]); g.locator('dialog a.cr-regler').click(); g.wait_for_selector('.carte-offre'); print(' lien ok',g.evaluate("[location.hash,document.querySelectorAll('dialog[open]').length]"))
        x.close()
    n.close()
