import subprocess,json
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:1200])
    return r.stdout.strip() if ok else r.stderr.strip()
q(open('boucle_socle.sql').read()); q(open('/tmp/leger/supabase/migrations/20261231000000_boucle.sql').read())
print('cle', q("select cle_page('Électronique'),cle_page('Agriculture et matières premières'),cle_page('Bosnie-Herzégovine')"))
print('file', q("select maison,count(*),count(distinct entree->>'secteur'||(entree->>'pays')) from maisons_travaux group by 1").replace('\n',' ; '))
s='{"fr":"Bennes.","es":"Contenedores.","en":"Skips.","pour_qui":"x"}'
def tour(n):
    c={}
    for _ in range(n):
        t=json.loads(q("select maisons_prendre()"))
        if t['genre']=='faire':
            e=t['entree']; k=(t['maison'],e.get('secteur','')[:5],e.get('pays')); c[k]=c.get(k,0)+1; q(f"select maisons_rendre({t['id']},{t['agent']},'{s}'::jsonb,null)")
        else: q(f"select maisons_relire({t['id']},{t['agent']},true,'ok')")
    return c
print('sans visite', tour(60)); q("select agent_boussole()")
for i in range(120): pass
q("set role anon; select visite_page('marches/electronique-grece-en','google') from generate_series(1,60); select visite_page('marches/<script>','google'); select visite_page('app','google')")
print('visites',q("select * from visites_pages")); print('anon', q("set role anon; select * from visites_pages",False)[:60], q("set role anon; select agent_boussole()",False)[:70])
print(q("select radar_abonner('{\"email\":\"a@b.co\",\"langue\":\"en\",\"secteur\":\"Électronique\",\"pays\":\"GRC\"}')")); print('boussole',q("select agent_boussole()"),q("select resultat from prive_agents where nom='Agent Boussole'"))
print('poids',q("select * from marches_poids where poids>0")); print('apres', tour(160))
print('courrier',q("select radar_courrier()")[:400]); print('page',json.dumps(json.loads(q("select radar_pages()"))[0]['ex'][0],ensure_ascii=False)); print('lecon',q("select titre,contenu from prive_academie"))
d=json.loads(q("set t.u='33333333-3333-3333-3333-333333333333'; select maisons_fondateur()")); print(d['lecture'])
