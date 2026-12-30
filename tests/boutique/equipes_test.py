import subprocess,json,re
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:600]+'\n'+s[:200])
    return r.stdout.strip() if ok else r.stderr.strip()
m=open('/tmp/leger/supabase/migrations/20261230290000_equipes_vraies.sql').read(); m=re.sub(r"do \$m\$.*?end \$m\$;",'',m,flags=re.S)
q(m); F="set t.u='33333333-3333-3333-3333-333333333333';"; C="set t.u='11111111-1111-1111-1111-111111111111';"
f=json.loads(q("select equipes_faits()")); print(f)
b=json.load(open('/tmp/bilan.json')); p=b['produit']; j=lambda o:"$j$"+json.dumps(o,ensure_ascii=False)+"$j$::jsonb"
print('fichier absent :',q(f"select equipes_rendre({j(b)})",False)[:80])
q("".join(f"insert into storage.objects values('numeriques','{p['cle']}/{p['empreinte']}/{x['nom']}');" for x in p['fichiers']))
print('client :',q(C+f"select equipes_rendre({j(b)})",False)[:60]); print(q(f"select equipes_rendre({j(b)})")); print(q("select code from prive_postes order by 1").split()); print(q("select nom,resultat from prive_agents"))
d=json.loads(q(F+"select equipes_fondateur()")); print(len(d['missions']),len(d['etudes']),d['pret'],d['produits'][0]['statut']); json.dump(d,open('/tmp/equipes_fondateur.json','w'),ensure_ascii=False)
print('lire avant :',repr(q("select numerique_lire('cuisine')"))); A="jsonb_build_object('cle','cuisine','langue','es','accord',true,'nom','Ana Ruiz','commerce','Bar Ana','pays','España','email','a@b.es')"
print('achat avant :',q(C+f"select numerique_commander({A})",False)[:70]); print('client règle :',q(C+"select numerique_regler('cuisine','vendre',19)",False)[:60]); print('prix 0 :',q(F+"select numerique_regler('cuisine','vendre',0)",False)[:60])
q(F+"select numerique_regler('cuisine','vendre',19)"); print('lire :',q("select numerique_lire('cuisine')")); q(C+f"select numerique_commander({A})"); print(q("select offre,statut,prix,jours,contrat from commandes_video"))
q("update commandes_video set statut='acceptee'; update commandes_video set statut='payee',paye_le=now();"); print(q("select statut,livraison,corrections,jsonb_array_length(numerique_fichiers->'fichiers'),numerique_fichiers->>'empreinte' from commandes_video"))
b2=json.loads(json.dumps(b)); b2['produit']['empreinte']='1.0-aaaaaaaa'; q("".join(f"insert into storage.objects values('numeriques','cuisine/1.0-aaaaaaaa/{x['nom']}');" for x in p['fichiers'])); q(f"select equipes_rendre({j(b2)})"); print('nouvelle version, pas vendue sans accord :',q("select statut,empreinte,propose->>'empreinte' from numeriques"))
b2['produit']['controle']['fautes']=1; print('faute :',q(f"select equipes_rendre({j(b2)})",False)[:60]); q(F+"select numerique_regler('cuisine','retirer')"); print('retiré :',repr(q("select numerique_lire('cuisine')")))
print('anon table :',q("set role anon; select * from numeriques",False)[:60]); print('auth faits :',q("set role authenticated; select equipes_faits()",False)[:70])
