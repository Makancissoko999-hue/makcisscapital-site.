exec(open('/home/claude/bqtest/marchand.py').read().split('with sync_playwright()')[0])
from PIL import ImageDraw,ImageFont
im=Image.new('RGB',(3000,4000),'#f4efe2'); d=ImageDraw.Draw(im); F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',110)
for i,x in enumerate(('BAR LA ESQUINA','Tapas','Croquetas de jamon  3,50','Aceitunas','Bebidas','Vino tinto  2,80')): d.text((300,300+i*420),x,fill='#222',font=F)
b=io.BytesIO(); im.save(b,'JPEG',quality=95); menu=b.getvalue()
R=lambda f,e,a:dict(fr=f,es=e,en=a)
REP=[dict(r=R('Tapas','Tapas','Tapas'),n=R('Croquettes au jambon','Croquetas de jamón','Ham croquettes'),d={},c=350),dict(r=R('Tapas','Tapas','Tapas'),n=R('Olives','Aceitunas','Olives'),d={},c=None),dict(r=R('Boissons','Bebidas','Drinks'),n=R('Vin rouge','Vino tinto','Red wine'),d=R('du pays','de la tierra','local'),c=280),dict(r={},n=R('Erreur','Error','Mistake'),d={},c=100)]
STUB=STUB.replace("user:{id","access_token:'x',user:{id"); etat=[200]; recu=[]
def ia(rt):
    if rt.request.method=='OPTIONS': return rt.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})
    j=json.loads(rt.request.post_data); recu.append((j['action'],j['genre'],len(j['image'])//1024)); h={'Access-Control-Allow-Origin':'*'}
    rt.fulfill(status=etat[0],headers=h,json={'resultat':{'produits':REP[:1] if j['genre']=='produit' else REP}} if etat[0]==200 else {'erreur':'x'})
with sync_playwright() as pw:
    n=pw.chromium.launch(); x=n.new_context(viewport=dict(width=390,height=844)); x.set_default_timeout(8000); E=[]
    g=x.new_page(); g.on('pageerror',lambda e:E.append(str(e))); g.on('console',lambda m:E.append(m.text) if m.type=='error' else 0); g.route('**/rest/v1/rpc/**',route); g.route('**/*supabase-*.js*',lambda r:r.fulfill(content_type='text/javascript',body=STUB)); g.route('**/storage/v1/**',lambda r:r.fulfill(content_type='image/jpeg',body=ph,headers={'Access-Control-Allow-Origin':'*'})); g.route('**/api/ia',ia)
    dep=lambda: g.evaluate("[...document.querySelectorAll('#ms *')].filter(x=>x.offsetParent&&!x.closest('.cache')&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.className||x.tagName).slice(0,3)")
    g.goto('http://127.0.0.1:8098/ma-boutique.html?l=fr'); I=g.locator('form input'); [I.nth(i).fill(v) for i,v in enumerate(('Bar La Esquina','612345678','','Calle Larga 3'))]; g.locator('form .b').click(); g.wait_for_selector('.on')
    P=lambda: g.locator('.b',has_text='Lire une photo').click(); F2=dict(name='m.jpg',mimeType='image/jpeg',buffer=menu)
    P(); etat[0]=429; g.locator('input[type=file]').set_input_files(files=[F2]); g.wait_for_selector('.err:not(:empty)'); print('limite:',g.locator('.err').inner_text()); etat[0]=200
    g.screenshot(path=S+'p0.png'); g.locator('input[type=file]').set_input_files(files=[F2]); g.wait_for_selector('.lp'); print(recu,dep(),g.locator('.lp').count()); g.screenshot(path=S+'p1.png',full_page=True)
    B=g.locator('.carte > .b').first; B.click(); print('prix manquant:',g.locator('.err').inner_text()); g.locator('.lp').nth(1).locator('input').nth(1).fill('2'); g.locator('.lp').nth(3).locator('button').click(); print(B.inner_text()); B.click(); g.wait_for_selector('.prod'); print(g.locator('.prods').all_inner_texts())
    g.locator('.b',has_text='Ajouter un produit').click(); g.locator('input[type=file]').set_input_files(files=[dict(name='a.jpg',mimeType='image/jpeg',buffer=ph)]); q=g.locator('.b',has_text='Écrire la fiche'); q.wait_for(); q.click(); g.locator('.err',has_text='Relisez').wait_for(); print('fiche:',g.locator('.carte input:not([type=file])').nth(0).input_value(),recu[-1])
    print('erreurs',E); n.close()
