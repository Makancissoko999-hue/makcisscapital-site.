exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
import json,sys; sys.path.insert(0,'/tmp/leger/scripts/equipes'); sys.argv=['x','--essai']; import equipes as E_
d=json.load(open('/tmp/equipes_fondateur.json')); F=dict(visites={'facebook':{'visite':32,'idee':15},'telegram':{'visite':6,'idee':4},'instagram':{'visite':1}},publications={'facebook':47,'instagram':40,'tiktok':17},jours=1,produits={})
idees=dict(coiffure=23,epicerie=20,barbier=9,burger=8,renovation=6,beaute=5,boulangerie=3,chaussures=3,pizzeria=3,sport=3,vetements=3,cafe=3,restaurant=2,fleurs=1,bijoux=1,plombier=1); com=dict(cafe=341,restaurant=297,epicerie=112,vetements=68,coiffure=52,boulangerie=40,burger=35,beaute=27,sport=24,telephones=16,pizzeria=14,barbier=7,immobilier=11,bijoux=12,chaussures=10,deco=15)
for e in d['etudes']:
    b=next(x for x in E_.B['besoins'] if x['cle']==e['cle']); e['chez_nous']=sum(idees.get(m,0) for m in b['metiers']); e['commerces']=sum(com.get(m,0) for m in b['metiers']); [e.pop(k,None) for k in('lieux','quantite')]
E_.MISSIONS.clear(); E_.stratege(d['etudes'],F); d['lieux']=E_.clients(F); d['missions']=[dict(m,id=i,cree_le='2026-12-30T21:00:00Z') for i,m in enumerate(E_.MISSIONS)]+[m for m in d['missions'] if m['equipe']=='atelier']
S3=STUB.replace("rpc:function(n,p){","rpc:function(n,p){window.EQ=window.EQ||"+json.dumps(d)+";if(n==='equipes_fondateur')return Promise.resolve({data:JSON.parse(JSON.stringify(window.EQ))});if(n==='numerique_regler'){window.DER=p;window.EQ.produits[0].statut=p.p_action==='vendre'?'en_vente':'retiree';window.EQ.produits[0].prix=p.p_prix;window.EQ.produits[0].propose=null;return Promise.resolve({data:'ok'})}if(n==='numerique_lire')return Promise.resolve({data:window.name==='ferme'?null:{noms:{},prix:19}});")
def page(n,w,h,lg='fr-FR'):
    x=n.new_context(viewport=dict(width=w,height=h),locale=lg); x.set_default_timeout(15000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:200])); g.on('dialog',lambda q:(print('  question:',q.message),q.accept())); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=S3)); g.route('**/*.supabase.co/**',lambda r:r.fulfill(status=200,json=[])); return x,g,E
DEB="[...document.querySelectorAll('main *')].filter(x=>{const r=x.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!x.closest('svg')}).slice(0,4).map(x=>x.className||x.tagName)"
with sync_playwright() as p:
    n=p.chromium.launch()
    for w,h,k in ((390,844,'tel'),(1280,900,'pc'),(320,640,'petit')):
        x,g,E=page(n,w,h); g.goto('http://127.0.0.1:8098/app.html#prive/equipes'); g.wait_for_selector('.eq-etude',state='attached'); g.wait_for_timeout(700); g.evaluate("document.querySelectorAll('details.partie').forEach(x=>x.open=true)"); g.wait_for_timeout(200); g.screenshot(path=f'/home/claude/bqtest/eq-{k}.png',full_page=True)
        g.locator('.eq-etude summary').first.click(); g.wait_for_timeout(200); print(k,'déborde',g.evaluate(DEB),E[:3]); g.locator('.carte-offre [type=submit]').click(); g.wait_for_timeout(500); print(g.evaluate('JSON.stringify(window.DER)'),g.locator('.carte-offre .badge-statut').inner_text()); x.close()
    for lg in ('fr-FR','es-ES','en-GB'):
        x,g,E=page(n,390,844,lg); g.goto('http://127.0.0.1:8098/cuisine-rentable.html'); g.wait_for_timeout(1800); g.screenshot(path=f'/home/claude/bqtest/cr-{lg[:2]}.png',full_page=True); print(lg,g.locator('h1').inner_text(),'|',g.locator('.nu-vente').first.inner_text(),'|',g.evaluate("[...document.images].map(i=>i.src.split('/').pop()+(i.naturalWidth?'':' CASSÉE')).filter(x=>/tableau|dec|hausse|CASS/.test(x)).join()"),g.evaluate(DEB),E[:2]); x.close()
    for w,k in ((390,'tel'),(1280,'pc')):
        x,g,E=page(n,w,900); g.goto('http://127.0.0.1:8098/app.html#prive/accueil'); g.wait_for_timeout(3500)
        for a in ('#prive/centre','#prive/commande','#prive/tableau','#prive'):
            if g.locator('.eq-resume').count(): break
            g.evaluate("a=>location.hash=a",a); g.wait_for_timeout(2500)
        print('centre',k,g.evaluate('location.hash'),g.locator('.eq-resume').count(),E[:2])
        if g.locator('.eq-resume').count(): g.locator('.eq-resume').first.screenshot(path=f'/home/claude/bqtest/eq-centre-{k}.png'); print(g.evaluate(DEB))
        x.close()
    n.close()
