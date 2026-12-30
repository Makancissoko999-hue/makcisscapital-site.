import psycopg2, json, datetime as dt, threading
def con(): 
  c=psycopg2.connect(host='/tmp',port=5544,user='postgres',dbname='bq'); c.autocommit=True; return c
C=con().cursor(); A='11111111-1111-1111-1111-111111111111'; B='22222222-2222-2222-2222-222222222222'; bon=mal=0
def ap(cur,f,*a,role=None,u=''):
  cur.execute("reset role; select set_config('t.u',%s,false)",(u,)); 
  if role: cur.execute('set role '+role)
  cur.execute('select %s(%s)'%(f,','.join(['%s']*len(a))),[json.dumps(x) if isinstance(x,(dict,list)) else x for x in a]); return cur.fetchone()[0]
def ok(n,c,x=''):
  global bon,mal
  if c: bon+=1
  else: mal+=1; print('RATÉ',n,x)
def non(n,mot,f,*a,**k):
  try: r=ap(C,f,*a,**k); ok(n,False,r)
  except psycopg2.Error as e: ok(n,mot in str(e),str(e)[:200])
K=json.load(open('/tmp/leger/data/boutiques-exemples.json'))['fruteria']; F={k:v for k,v in K.items() if k!='produits'}; F['horaires']=[[['00:00','23:59']]]*6+[[]]
M=dict(role='authenticated',u=A); V=dict(role='anon')
non('pas ouverte','pas encore ouverte','boutique_essayer',F,**M)
C.execute("reset role; insert into creations_prix values('boutique','simple',1)")
non('anonyme','permission denied','boutique_essayer',F,**V)
r=ap(C,'boutique_essayer',F,**M); I,S=r['id'],r['slug']; ok('slug',S=='fruteria-huerta',S)
non('2e essai','déjà eu','boutique_essayer',F,**M); non('même tél','déjà eu','boutique_essayer',F,role='authenticated',u=B)
for p in K['produits']: g=ap(C,'boutique_produit',I,{k:v for k,v in p.items() if k!='id'},**M)
P=g['K']['produits']; ok('tous',len(P)==len(K['produits'])); ok('ordre',[p['n']['es'] for p in P]==[p['n']['es'] for p in K['produits']])
ok('stock libre',all((a.get('stock')==b['stock']) for p,q in zip(K['produits'],P) for a,b in zip(p['options'],q['options'])))
non('autre commerçant','pas dans votre compte','boutique_gerer',I,role='authenticated',u=B); non('autre produit','pas dans votre compte','boutique_produit',I,{},role='authenticated',u=B)
non('sujet interdit','pas permis','boutique_produit',I,{'n':{'fr':'cannabis'},'options':[{'c':100}]},**M); non('prix absent','prix','boutique_produit',I,{'n':{'fr':'x y'},'options':[{'c':'-5'}]},**M)
fr,to=P[0],P[1]; auj=dt.date.today(); J=next(auj+dt.timedelta(i) for i in range(1,5) if (auj+dt.timedelta(i)).weekday()!=6); dim=next(auj+dt.timedelta(i) for i in range(1,9) if (auj+dt.timedelta(i)).weekday()==6)
def D(l,tot,**k): return {**{'lignes':l,'mode':'retrait','jour':str(J),'nom':'Ana Ruiz','tel':'600 11 22 33','total':tot,'langue':'es'},**k}
L=lambda p,o,q:{'id':p['id'],'o':p['options'][o]['i'],'q':q}
non('pas en règle','pas encore de commandes','boutique_commander',S,D([L(fr,0,1)],350),**V); ok('vitrine dit non',ap(C,'boutique_lire',S,**V)['K']['commande'] is False)
G={**F,'titulaire':'Ana Ruiz','nif':'12345678z','courriel':'a@b.es'}; g=ap(C,'boutique_enregistrer',I,G,**M); ok('en règle',g['K']['commande'] is True)
g=ap(C,'boutique_enregistrer',I,{**G,'fermetures':[[str(J),str(J)],['2020-01-01','2020-01-02'],['x','y'],[str(auj+dt.timedelta(300)),str(auj+dt.timedelta(200))]]},**M); ok('fermetures nettoyées',g['K']['fermetures']==[[str(J)]*2,[str(auj+dt.timedelta(300))]*2],g['K'].get('fermetures')); non('jour fermé','autre jour','boutique_commander',S,D([L(fr,0,1)],350),**V); g=ap(C,'boutique_enregistrer',I,G,**M); ok('rouvert',g['K']['fermetures']==[])
r=ap(C,'boutique_lire',S,**V); ok('email caché','email' not in r['K'])
non('faux prix','prix a changé','boutique_commander',S,D([L(fr,0,1)],1),**V); non('produit faux','plus proposé','boutique_commander',S,D([{'id':'999','o':'x','q':1}],1),**V); non('quantité négative','plus proposé','boutique_commander',S,D([L(fr,0,-2)],-700),**V)
non('trop','plus assez','boutique_commander',S,D([L(fr,0,4)],1400),**V); non('coupé en deux','plus assez','boutique_commander',S,D([L(fr,0,2),L(fr,0,2)],1400),**V)
non('dimanche','autre jour','boutique_commander',S,D([L(fr,0,1)],350,jour=str(dim)),**V); non('hier','autre jour','boutique_commander',S,D([L(fr,0,1)],350,jour=str(auj-dt.timedelta(1))),**V)
non('petit','trop petite','boutique_commander',S,D([L(fr,0,1)],650,mode='livraison',adresse='Calle Larga 3'),**V); non('sans adresse','adresse','boutique_commander',S,D([L(fr,0,1)],650,mode='livraison'),**V)
r=ap(C,'boutique_commander',S,D([L(fr,0,2),L(to,1,3)],2*350+3*280+300,mode='livraison',adresse='Calle Larga 3, Jerez'),**V); ok('total livré',r['total']==1840 and r['numero']=='101',r); jt=r['jeton']
st=lambda: ap(C,'boutique_gerer',I,**M)['K']['produits'][0]['options'][0]['stock']; ok('stock 1',st()==1,st())
r=ap(C,'boutique_commander',S,D([L(to,2,6)],3120,mode='livraison',adresse='Calle Larga 3, Jerez'),**V); ok('offerte',r['total']==3120)
# changer un prix sans toucher au stock, puis ranger les tailles dans un autre ordre
o=[{'i':x['i'],'n':x['n'],'c':x['c']+10} for x in fr['options']]; g=ap(C,'boutique_produit',I,{**fr,'options':o},**M); ok('stock gardé',st()==1); non('ancien prix','prix a changé','boutique_commander',S,D([L(fr,0,1)],350),**V)
g=ap(C,'boutique_produit',I,{**to,'options':to['options'][::-1]},**M); r=ap(C,'boutique_commander',S,D([L(to,0,1)],150),**V); ok('ordre changé',r['total']==150)
# la dernière barquette : dix personnes en même temps
res=[]
def un(i):
  try: res.append(ap(con().cursor(),'boutique_commander',S,D([L(fr,0,1)],360,tel='6001122%02d'%i),role='anon'))
  except psycopg2.Error as e: res.append(None)
T=[threading.Thread(target=un,args=(i,)) for i in range(10)]; [t.start() for t in T]; [t.join() for t in T]; ok('un seul gagne',sum(1 for x in res if x)==1 and st()==0,res)
s=ap(C,'boutique_suivre',jt,**V); ok('suivi',s['statut']=='nouvelle' and s['total']==1840 and s['tel']); s=ap(C,'boutique_suivre',jt,True,**V); ok('annulée, stock rendu',s['statut']=='annulee' and st()==2,(s,st())); ap(C,'boutique_suivre',jt,True,**V); ok('pas rendu deux fois',st()==2)
g=ap(C,'boutique_gerer',I,**M); c=[x for x in g['commandes'] if x['statut']=='nouvelle']; 
for a,b in (('accepter','acceptee'),('preparer','prete'),('remettre','remise')): g=ap(C,'boutique_decider',I,c[0]['id'],a,**M); ok(a,next(x for x in g['commandes'] if x['id']==c[0]['id'])['statut']==b)
non('refuser remise','déjà changé','boutique_decider',I,c[0]['id'],'refuser',**M); non('autre décide','pas dans votre compte','boutique_decider',I,c[1]['id'],'accepter',role='authenticated',u=B)
g=ap(C,'boutique_produit',I,{'id':P[2]['id'],'retirer':True},**M); ok('retiré',len(g['K']['produits'])==len(P)-1)
for f in ('boutique_effacer',): pass
non('outil fermé','permission denied','boutique_mots',{'fr':'x'},30,**V)
C.execute("reset role; set role anon"); 
try: C.execute('select * from boutiques_commandes'); ok('table fermée',False)
except psycopg2.Error: ok('table fermée',True)
C.execute("reset role; update boutiques_commandes set cree_le=now()-interval '13 months' where id=1; select boutiques_effacer()"); ok('effacé',C.fetchone()[0]==1); C.execute('select nom,total from boutiques_commandes where id=1'); ok('montant gardé',C.fetchone()==(None,1840))
C.execute("update boutiques set fin=now()-interval '1 minute'"); non('fini','fermée','boutique_commander',S,D([L(to,0,1)],150),**V); ok('coupée',ap(C,'boutique_lire',S,**V)['ouvert'] is False); non('modif finie','essai est fini','boutique_enregistrer',I,G,**M)
C.execute('reset role; select count(*) from notes'); print('avis',C.fetchone()[0]); print(bon,'bons,',mal,'ratés')
