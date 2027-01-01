"""Essai local de l'accord fournisseur (base « bq », après reviseur_base.py)."""
import subprocess,json
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if r.returncode and ok: raise SystemExit(r.stderr[:700])
    return (r.stdout if not r.returncode else 'ERREUR '+r.stderr).strip()
F="select set_config('t.u','11111111-1111-1111-1111-111111111111',false);"; moi=lambda s:q(F+s,False).split('\n')[-1] if 'ERREUR' not in q(F+s,False) else q(F+s,False)
q("drop table if exists accords_cadre cascade; drop function if exists accord_cadre_fige() cascade; create schema if not exists extensions; create extension if not exists pgcrypto with schema extensions"); q(open('/tmp/leger/supabase/migrations/20261231130000_accord_fournisseur.sql').read()); n=[0]
def ok(t,c,d=''): n[0]+=not c; print('ok ' if c else 'KO ',t,'' if c else d)
C=lambda e="'Copeplas, S.L.'",p='8.5',l='es': f"select accord_cadre_creer({e},'productos de limpieza',{p},'{l}')->>'jeton'"
ok('un inconnu ne crée rien','fondateur' in q(C(),False)); ok('commission folle refusée','30' in q(F+C(p='60'),False)); j=q(F+C()).split('\n')[-1]; j2=q(F+C()).split('\n')[-1]; ok('même accord : même lien',j==j2)
d=json.loads(q(f"select accord_cadre_lire('{j}')")); ok('texte espagnol, 8,5 %, 9 points','8,5 %' in d['texte'] and '9. Ley' in d['texte'] and 'Copeplas, S.L., el' in d['texte'],d['texte'][:300]); print(d['texte'])
S=lambda x:q(f"select accord_cadre_signer('{j}',true,{x})",False); ok('sans case cochée : refusé','Cochez' in S("'Ana Ruiz','Gerente','a@b.es',false")); ok('email faux : refusé','Email' in S("'Ana Ruiz','Gerente','ab',true")); ok('signature',S("'Ana Ruiz','Gerente','Ana@B.es',true")=='signe'); ok('pas deux fois','plus être signé' in S("'X Y Z','Gerente','a@b.es',true"))
ok('texte signé intouchable','ERREUR' in q("update accords_cadre set texte='x'",False) and 'ERREUR' in q("delete from accords_cadre",False)); ok('le fondateur le voit signé',json.loads(q(F+"select accords_cadre_fondateur()").split('\n')[-1])[0]['statut']=='signe')
for l in ('fr','en'): j=q(F+C(l=l)).split('\n')[-1]; ok('langue '+l,'9. L' in json.loads(q(f"select accord_cadre_lire('{j}')"))['texte'])
q("alter table accords_cadre disable trigger all; update accords_cadre set cree_le=now()-interval '31 days' where langue='en'; alter table accords_cadre enable trigger all"); ok('expiré après 30 jours',json.loads(q(f"select accord_cadre_lire('{j}')"))['statut']=='expire'); print('TOUT EST BON' if not n[0] else str(n[0])+' ÉCHEC(S)')
