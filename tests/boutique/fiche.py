import json,sys
exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
d=json.load(open('/tmp/leger/data/fiches-partenaires.json')); 
def P(r,i,cat): x=d[r]; return dict(id='%08d-0000-0000-0000-000000000000'%i,titre=x.get('n_en','Aloe Vera'),titre_fr=x.get('n_fr'),titre_es=x.get('n_es'),titre_en=x.get('n_en'),description=x['fr'],description_es=x['es'],description_en=x['en'],prix=31.29,devise='EUR',image=F[0],rayon='beauté',categorie=cat,partenaire_nom='LR Health & Beauty',pays=['Espagne','France'],maj_le='2026-12-29T03:23:29Z')
X=P('29031-1',900,'Maquillage')
S2=STUB.replace("get:function g(_,k){if(k==='then')","get:function g(_,k){if(k==='maybeSingle')return function(){return Promise.resolve({data:"+json.dumps(X).replace('"','\\"' if 0 else '"')+",error:null})};if(k==='then')"); assert S2!=STUB
with sync_playwright() as p:
    n=p.chromium.launch()
    for lg,loc,w,h in (('fr','fr-FR',390,844),('es','es-ES',390,844),('en','en-GB',320,740)):
        x=n.new_context(viewport=dict(width=w,height=h),locale=loc,service_workers='block'); x.set_default_timeout(9000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:160]))
        g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=S2))
        g.goto('http://127.0.0.1:8098/app.html#offre/'+X['id']); g.wait_for_selector('.fiche-desc'); g.wait_for_timeout(1500); print(lg,g.locator('.fiche-titre').inner_text(),'|',g.locator('.fiche-desc').inner_text()[:90],E, g.evaluate('document.documentElement.scrollWidth>innerWidth')); g.screenshot(path=f'/home/claude/bqtest/fi-{lg}.png',full_page=True); x.close()
    n.close()
