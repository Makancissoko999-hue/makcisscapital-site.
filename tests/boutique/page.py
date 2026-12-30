import json,psycopg2,sys
from playwright.sync_api import sync_playwright
c=psycopg2.connect(host='/tmp',port=5544,user='postgres',dbname='bq'); c.autocommit=True; C=c.cursor(); A='11111111-1111-1111-1111-111111111111'
def ap(f,noms,vals,role,u=''):
    C.execute("reset role; select set_config('t.u',%s,false)",(u,)); C.execute('set role '+role)
    C.execute('select public.%s(%s)'%(f,','.join(n+' => %s' for n in noms)),[json.dumps(x) if isinstance(x,(dict,list)) else x for x in vals]); return C.fetchone()[0]
M=lambda f,**k: ap(f,list(k),list(k.values()),'authenticated',A)
C.execute("insert into creations_prix values('boutique','simple',1)"); D=json.load(open('/tmp/leger/data/boutiques-exemples.json'))['fruteria']
K={k:v for k,v in D.items() if k!='produits'}; K.update(titulaire='Ana Ruiz Pérez',nif='12345678Z',courriel='ana@ejemplo.es',horaires=[[['00:00','23:59']]]*7)
r=M('boutique_essayer',p=K); I=r['id']
for i,p in enumerate(D['produits']): M('boutique_produit',p_id=I,p={**{k:v for k,v in p.items() if k!='id'},'sr':i<2})
def route(rt):
    f=rt.request.url.split('/rpc/')[1]; p=json.loads(rt.request.post_data)
    try: j=ap(f,list(p),list(p.values()),'anon'); rt.fulfill(status=200,json=j)
    except psycopg2.Error as e: rt.fulfill(status=400,json={'message':str(e).split('\n')[0].replace('ERROR:  ','')})
S='/home/claude/bqtest/'
with sync_playwright() as pw:
    n=pw.chromium.launch()
    for l,w,h in (('fr',390,844),('es',1440,900),('en',320,640)):
        x=n.new_context(viewport=dict(width=w,height=h)); g=x.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda m:er.append(m.text) if m.type=='error' else 0)
        g.route('**/rest/v1/rpc/**',route); g.goto(f'http://127.0.0.1:8098/boutique-client.html?nom={r["slug"]}&l={l}'); g.wait_for_selector('.bq-p'); g.wait_for_timeout(500)
        dep=lambda: g.evaluate("[...document.querySelectorAll('.bq *,dialog[open] *')].filter(x=>!x.closest('.bq-r')&&x.offsetParent&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.className||x.tagName).slice(0,3)")
        out=[dep()]; g.locator('.bq-p').nth(0).locator('.bq-q button').last.click(); g.locator('.bq-p').nth(1).locator('.bq-q button').click(); g.locator('.opt button').nth(1).click(); g.locator('.bqd .cta').click()
        for _ in range(3): g.locator('.lig .nb').nth(1).locator('button').last.click()
        g.locator('.mode button').nth(1).click()
        if l=='es': C.execute("reset role; update boutiques_produits set options=jsonb_set(options,'{0,c}','400') where id=1")
        a=g.locator('.bqd input'); a.nth(0).fill('Leo Díaz'); a.nth(1).fill('612 34 56 78'); a.nth(2).fill('Calle Larga 3'); g.locator('.bqd .cta').click(); g.wait_for_timeout(500)
        if l=='es':
            out.append(g.locator('.err').inner_text()); g.reload(); g.wait_for_selector('.bq-b'); g.wait_for_timeout(400); g.locator('.bq-b').click(); g.locator('.mode button').nth(1).click(); a=g.locator('.bqd input'); a.nth(0).fill('Leo Díaz'); a.nth(1).fill('612 34 56 78'); a.nth(2).fill('Calle Larga 3'); g.locator('.bqd .cta').click(); g.wait_for_timeout(500)
        out.append(g.locator('.msgb').inner_text().replace('\n',' | ')); g.screenshot(path=S+l+'-1.png')
        g.locator('.bqd button.cta.s').first.click(); g.wait_for_timeout(400); out.append(g.locator('.bqd .titre').inner_text()); g.screenshot(path=S+l+'-2.png')
        if l!='es': b=g.locator('.bqd button.cta.s'); b.click(); b.click(); g.wait_for_timeout(400); out.append(g.locator('.bqd .titre').inner_text())
        g.locator('.bqd-x button').click(); g.locator('.bas .fil').first.click(); g.wait_for_timeout(300); out.append((g.locator('.bqd h3').count(),dep())); g.screenshot(path=S+l+'-3.png'); g.locator('.bqd-x button').click(); out.append(g.locator('.bas .fil').count())
        print(l,er,out); x.close()
    n.close()
C.execute('reset role; select numero,statut,total from boutiques_commandes order by 1'); print(C.fetchall()); C.execute('select options from boutiques_produits where id=1'); print(C.fetchone())
