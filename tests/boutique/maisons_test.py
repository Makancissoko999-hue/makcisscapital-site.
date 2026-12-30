import subprocess,json,sys
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:900]+'\n'+s[:300])
    return r.stdout.strip() if ok else r.stderr.strip()
q(open('maisons_socle.sql').read()); q(open('/tmp/leger/supabase/migrations/20261230300000_maisons.sql').read())
print(q("select count(*),count(*) filter(where en_poste),(select min(c) from (select count(*) filter(where not en_poste) c from ecole_eleves group by branche)x) from ecole_eleves")); print(q("select maison,role,count(*) from maisons_agents group by 1,2 order by 1,2").replace('\n',' ; ')); print('école voit',q("select ecole_prendre(), ecole_tableau()"))
j=lambda o:"$j$"+json.dumps(o,ensure_ascii=False)+"$j$::jsonb"
print('semés',q("select maisons_semer()")); print(q("select maison,count(*) from maisons_travaux group by 1 order by 1").replace('\n',' ; '))
vus=[]
for k in range(22):
    t=json.loads(q("select maisons_prendre()")); vus.append((t['genre'],t['maison'],t['agent']))
    if t['genre']=='faire': s=q(f"select maisons_rendre({t['id']},{t['agent']},{j({'fr':'a','es':'b','en':'c','pour_qui':'d'})},{'null' if k!=2 else repr('Phrase coupée')})")
    else: s=q(f"select maisons_relire({t['id']},{t['agent']},{'false' if k in (3,) else 'true'},'raison')")
    vus[-1]+=(s,)
print(*vus,sep='\n'); print('mauvais agent',q("select maisons_rendre((select id from maisons_travaux where statut='libre' limit 1),1,'{}')"))
F="set t.u='33333333-3333-3333-3333-333333333333';"; d=json.loads(q(F+"select maisons_fondateur()")); print(d['ecole'],[(m['nom'],m['agents'],m['jour'],m['bons'],m['refuses'],m['reste']) for m in d['maisons']]); v=q(F+"select maison_voir('espagne')"); print(v[:300]); print(q("select radar_public()")[:200]); print('client:',q("set t.u='11111111-1111-1111-1111-111111111111'; select maisons_fondateur()",False)[:60]); print('anon:',q("set role anon; select maisons_prendre()",False)[:60]); print(q("select resultat from prive_agents where nom='Chef des maisons'"))
