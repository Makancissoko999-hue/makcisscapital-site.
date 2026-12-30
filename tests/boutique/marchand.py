import json,psycopg2,io
from PIL import Image
from playwright.sync_api import sync_playwright
c=psycopg2.connect(host='/tmp',port=5544,user='postgres',dbname='bq'); c.autocommit=True; C=c.cursor(); A='11111111-1111-1111-1111-111111111111'; S='/home/claude/bqtest/'
def ap(f,p,role):
    C.execute("reset role; select set_config('t.u',%s,false)",(A if role=='authenticated' else '',)); C.execute('set role '+role)
    C.execute('select public.%s(%s)'%(f,','.join(n+' => %s' for n in p)),[json.dumps(x) if isinstance(x,(dict,list)) else x for x in p.values()]); return C.fetchone()[0]
C.execute("insert into creations_prix values('boutique','simple',1)")
def route(rt):
    f=rt.request.url.split('/rpc/')[1]; p=json.loads(rt.request.post_data or '{}'); r='authenticated' if rt.request.headers.get('x-moi') else 'anon'
    try: rt.fulfill(status=200,json=ap(f,p,r))
    except psycopg2.Error as e: rt.fulfill(status=400,json={'message':str(e).split('\n')[0].replace('ERROR:  ','')})
STUB="window.supabase={createClient:function(){return {auth:{getSession:function(){return Promise.resolve({data:{session:{user:{id:'"+A+"',email:'a@b.es'}}}})}},storage:{from:function(){return {upload:function(n,b){window.__photo=[n,b.size];return Promise.resolve({})}}}},rpc:function(f,p){return fetch('/rest/v1/rpc/'+f,{method:'POST',headers:{'x-moi':'1'},body:JSON.stringify(p)}).then(function(r){return r.json().then(function(j){return r.ok?{data:j}:{error:j}})})}}}};"
b=io.BytesIO(); Image.open('/tmp/leger/modeles/epicerie-05.webp').convert('RGB').save(b,'JPEG'); ph=b.getvalue()
with sync_playwright() as pw:
    n=pw.chromium.launch(); x=n.new_context(viewport=dict(width=390,height=844)); x.set_default_timeout(6000); E=[]
    def page():
        g=x.new_page(); g.on('pageerror',lambda e:E.append(str(e))); g.route('**/rest/v1/rpc/**',route); g.route('**/*supabase-*.js*',lambda r:r.fulfill(content_type='text/javascript',body=STUB)); g.route('**/storage/v1/**',lambda r:r.fulfill(content_type='image/jpeg',body=ph)); return g
    dep=lambda g: g.evaluate("[...document.querySelectorAll('#ms *')].filter(x=>x.offsetParent&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.className||x.tagName).slice(0,3)")
    g=page(); g.goto('http://127.0.0.1:8098/ma-boutique.html?l=fr'); g.wait_for_selector('form'); I=g.locator('form input'); 
    for i,v in enumerate(('Frutería Ana','612 34 56 78','+34 612 34 56 78','Calle Larga 3, 11403 Jerez')): I.nth(i).fill(v)
    g.screenshot(path=S+'m0.png'); g.locator('form .b').click(); g.wait_for_selector('.on'); g.wait_for_timeout(300); print('ouverte',g.url[-3:],dep(g))
    # produit 1 : photo, nom, rayon, prix
    def nouveau(nom,unite,rayon,opts):
        g.locator('.b',has_text='Ajouter un produit').click(); g.locator('input[type=file]').set_input_files(files=[dict(name='a.jpg',mimeType='image/jpeg',buffer=ph)]); g.wait_for_timeout(500)
        t=g.locator('.carte input:not([type=file])'); t.nth(0).fill(nom); t.nth(1).fill(unite)
        L=g.locator('select option').all_inner_texts()
        if rayon in L: g.locator('select').select_option(label=rayon)
        else: g.locator('select').select_option('+'); g.locator('label input:visible').nth(2).fill(rayon)
        for i,o in enumerate(opts):
            if i: g.locator('.b',has_text='Ajouter une taille').click()
        for i,o in enumerate(opts):
            q=g.locator('.opt').nth(i).locator('input')
            for k,v in enumerate(o): q.nth(k).fill(v)
    nouveau('Fraises','500 g','Fruits',[('3,50','4')]); g.locator('.lg3 button').nth(1).click(); g.locator('.carte input:not([type=file])').nth(0).fill('Fresas'); g.screenshot(path=S+'m1.png',full_page=True); print('fiche',dep(g)); g.locator('.b',has_text='Enregistrer').click(); g.wait_for_selector('.prod')
    nouveau('Tomates','','Légumes',[('500 g','1,50',''),('1 kilo','2.80','3')]); g.screenshot(path=S+'m2.png',full_page=True); print('tailles',dep(g)); g.locator('.b',has_text='Enregistrer').click(); g.wait_for_timeout(500)
    print(g.locator('.prods').all_inner_texts()); 
    g.locator('.b',has_text='Ajouter un produit').click(); g.locator('.carte input:not([type=file])').nth(0).fill('Sans prix'); g.locator('.b',has_text='Enregistrer').click(); print('sans prix:',g.locator('.err').inner_text()); g.on('dialog',lambda d:d.accept()); g.locator('.haut button').click(); g.wait_for_timeout(300)
    # page légale manquante, puis remplie, livraison ouverte
    g.locator('.b',has_text='La remplir').click(); L=g.locator('#legal input'); [L.nth(i).fill(v) for i,v in enumerate(('Ana Ruiz','12345678z','ana@ejemplo.es'))]
    g.locator('[role=switch][aria-label="Livraison"]').click(); g.get_by_label('Prix de la livraison').fill('2,50'); g.get_by_label('Gratuite à partir').fill('30'); g.locator('.teintes button').nth(2).click()
    for i in range(7):
        s=g.locator('.jour [role=switch]').nth(i+2)
        if s.get_attribute('aria-checked')=='false': s.click()
    import datetime as dt; auj=dt.date.today(); g.locator('.b',has_text='Ajouter une fermeture').click(); g.locator('.opt.d input').nth(1).fill(str(auj+dt.timedelta(9))); g.wait_for_timeout(200)
    g.screenshot(path=S+'m3.png',full_page=True); print('réglages',dep(g)); g.locator('.pied .b').click(); g.wait_for_timeout(600); print('légal manquant encore:',g.locator('text=Il manque la page légale').count(), 'err',g.locator('.err').all_inner_texts())
    # l'acheteur commande
    C.execute('reset role; select slug from boutiques'); slug=C.fetchone()[0]; a=page(); a.goto(f'http://127.0.0.1:8098/boutique-client.html?nom={slug}&l=es'); a.wait_for_selector('.bq-p'); a.wait_for_timeout(500); a.screenshot(path=S+'m4.png'); print('vacances:',a.locator('.bq-t p span').first.inner_text())
    a.locator('.bq-p').nth(0).locator('.bq-q button').click(); a.locator('.bq-p').nth(1).locator('.bq-q button').click(); a.locator('.opt button').nth(1).click(); a.locator('.bqd .cta').click(); a.locator('.mode button').nth(1).click(); i=a.locator('.bqd input'); i.nth(0).fill('Leo Díaz'); i.nth(1).fill('622 11 22 33'); i.nth(2).fill('Calle Sol 5, Jerez'); a.locator('.opt button').nth(1).click(); a.locator('.bqd .cta').click(); a.wait_for_timeout(500); print(a.locator('.msgb').inner_text().replace('\n',' | '))
    # le commerçant suit les étapes
    g.locator('.on button').nth(0).click(); g.wait_for_timeout(500); g.screenshot(path=S+'m5.png'); print('commande',dep(g),g.locator('.dem').inner_text().replace('\n',' | '))
    from urllib.parse import unquote
    for m in ('Accepter','C’est prêt','Remise et payée'):
        g.locator('.dem .b',has_text=m).click(); g.wait_for_timeout(400)
        w=g.locator('.dem a',has_text='WhatsApp'); 
        if w.count(): print('  msg:',unquote(w.first.get_attribute('href')))
    a.locator('.bqd .cta',has_text='Seguir mi pedido').click(); a.wait_for_timeout(400); print('acheteur voit:',a.locator('.bqd .titre').inner_text())
    g.locator('.on button').nth(3).click(); g.wait_for_timeout(500); g.screenshot(path=S+'m6.png',full_page=True); print('ventes',dep(g),g.locator('.gros').inner_text())
    with g.expect_download() as d: g.locator('.b',has_text='Télécharger les ventes').click()
    print(open(d.value.path()).read())
    # changer un prix : le stock ne bouge pas ; retirer
    g.locator('.on button').nth(1).click(); g.wait_for_timeout(300); g.locator('.prod').nth(0).click(); g.get_by_label('Prix en €').fill('4'); g.locator('.b',has_text='Enregistrer').click(); g.wait_for_timeout(400); print(g.locator('.prods').all_inner_texts()); g.locator('.prod').nth(1).click(); r=g.locator('.b',has_text='Retirer ce produit'); r.click(); g.locator('.b',has_text='Toucher encore').click(); g.wait_for_timeout(400); print(g.locator('.prod').count(),'produit')
    for l in ('es','en'):
        for w in (320,1280):
            g.set_viewport_size(dict(width=w,height=800)); g.goto(f'http://127.0.0.1:8098/ma-boutique.html?l={l}&w={w}#1'); g.wait_for_selector('.on')
            for k in range(4): g.locator('.on button').nth(k).click(); g.wait_for_timeout(250); z=dep(g); z and print(l,w,k,z)
            g.locator('.on button').nth(1).click(); g.wait_for_timeout(250); g.locator('.prod').first.click(); z=dep(g); z and print(l,w,'fiche',z)
    print('erreurs',E); n.close()
