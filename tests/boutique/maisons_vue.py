exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
import json,subprocess
P=['psql','-h','/tmp','-p','5544','-U','postgres','-qAt','-d','bq']; q=lambda s:json.loads(subprocess.run(P,input="set t.u='33333333-3333-3333-3333-333333333333';"+s,capture_output=True,text=True).stdout.strip())
M=q("select maisons_fondateur()"); V=q("select maison_voir('espagne')")
M['services']=[dict(service=s,agents=n,jour=k,noms=['Agent A','Agent B']) for s,n,k in (('Ventes',23,23),('Contrôle',19,19),('Recherche',17,17),('Direction',14,14),('Publicité',7,7),('Finances',5,5),('Académie',4,3),('Clients',3,3),('Marché',3,3),('Atelier',2,2),('École',1,1),('Autres',8,8))]
V['travaux'][0]['sortie']=dict(fr='Mobilier scolaire pour des écoles.',es='Mobiliario escolar para colegios.',en='School furniture for schools.',pour_qui='Une entreprise qui vend du mobilier scolaire.')
S3=STUB.replace("rpc:function(n,p){","rpc:function(n,p){if(n==='maisons_fondateur')return Promise.resolve({data:"+json.dumps(M)+"});if(n==='maison_voir')return Promise.resolve({data:"+json.dumps(V)+"});")
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k in ((390,844,'tel'),(1280,900,'pc'),(320,640,'petit')):
        x=n.new_context(viewport=dict(width=w,height=h),locale='fr-FR'); x.set_default_timeout(15000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:200])); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=S3)); g.route('**/*.supabase.co/**',lambda r:r.fulfill(status=200,json=[]))
        g.goto('http://127.0.0.1:8098/app.html#prive/maisons'); g.wait_for_selector('.ma-maison',state='attached'); g.wait_for_timeout(700); g.evaluate("document.querySelectorAll('details.partie').forEach(x=>x.open=true)"); g.locator('.ma-maison summary').first.click(); g.wait_for_timeout(500); g.locator('.ma-maison .eq-etude summary').first.click(); g.wait_for_timeout(200); g.screenshot(path=f'ma-{k}.png',full_page=True)
        print(k,g.evaluate("[...document.querySelectorAll('.ma-liste *')].filter(x=>x.getBoundingClientRect().width&&x.getBoundingClientRect().right>innerWidth+1).length"),[e for e in E if 'mois' not in e and 'filter' not in e and 'reduce' not in e]); x.close()
    n.close()
