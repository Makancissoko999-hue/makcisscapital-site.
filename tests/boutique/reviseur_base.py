"""Essai local du Réviseur (base « bq », après gumroad.mjs)."""
import subprocess
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if r.returncode and ok: raise SystemExit(r.stderr[:900])
    return (r.stdout if not r.returncode else 'ERREUR '+r.stderr).strip()
F="select set_config('t.u','11111111-1111-1111-1111-111111111111',false);"; der=lambda s:q(F+s,False).split('\n')[-1]
for i in q("select indexname from pg_indexes where indexname like 'lien\\_%'").split(): q("drop index "+i)
q("""drop table if exists revisions,equipes_etat,vieux cascade; delete from prive_postes where code='reviseur'; drop schema if exists cron cascade; create schema cron; create table cron.job(jobid int primary key,jobname text,command text,schedule text,active boolean default true); create table cron.job_run_details(jobid int,status text,start_time timestamptz,return_message text);
create function cron.schedule(a text,b text,c text) returns bigint language sql as 'select 1::bigint'; create table equipes_etat(cle text primary key,valeur jsonb); insert into equipes_etat values('lieux','[{"nom":"Instagram","publications":40,"visites":1},{"nom":"Facebook","publications":47,"visites":32}]');
insert into cron.job values(1,'bonne','select public.tache_ok()','x'),(2,'cassee','select public.tache_ko()','x'),(3,'piege','delete from profils','x'); insert into cron.job_run_details select 1,'succeeded',now()-interval '9 days' from generate_series(1,2500); insert into cron.job_run_details values(1,'failed',now()-interval '1 hour'),(3,'failed',now()-interval '1 hour');
create or replace function tache_ok() returns int language sql as 'select 1'; create or replace function tache_ko() returns int language plpgsql as $$ begin raise exception 'non'; end $$;
delete from diffusions; alter table diffusions disable trigger all; insert into diffusions(reseau,genre,texte,statut,erreur,cree_le) select 'facebook','film','x','refusee','Confirmez',now() from generate_series(1,4); insert into diffusions(reseau,genre,texte,statut,publie_le) values('instagram','film','x','publiee',now()); alter table diffusions enable trigger all;""")
q("create or replace function lancer_vide() returns int language sql as 'select 1'"); q(open('/tmp/leger/supabase/migrations/20261231080000_reviseur.sql').read())
for l in q("select (case when defaut then 'DÉFAUT ' else 'ok     ' end)||domaine||' | '||titre||' | '||left(preuve,110)||' | '||coalesce(remede,'') from revisions order by defaut desc,cle").split('\n'): print(l)
e=lambda c:q(f"select defaut||' '||statut||' '||coalesce(resultat,'') from revisions where cle='{c}'"); n=[0]
def ok(t,c,d=''): n[0]+=not c; print('ok ' if c else 'KO ',t,'' if c else d)
ok('un inconnu ne décide pas','fondateur' in q("select reviseur_decider('historique',true)",False)); ok('facebook : pas de bouton','bouton' in q(F+"select reviseur_decider('reseau_facebook',true)",False))
r=der("select reviseur_decider('liens_lents',true)"); ok('raccourcis ajoutés et vérifiés',e('liens_lents').startswith('false corrige'),r+e('liens_lents')); r=der("select reviseur_decider('historique',true)"); ok('ménage limité aux vieux relevés','2500' in r and q("select count(*) from cron.job_run_details")=='2' and e('historique').startswith('false corrige'),r+e('historique'))
p=q("select count(*) from profils"); r=der("select reviseur_decider('taches',true)"); ok('relance : seulement une fonction connue','1 tâche' in r and q("select count(*) from profils")==p,r)
q("insert into cron.job_run_details values(1,'succeeded',now()),(3,'succeeded',now()); select agent_reviseur()"); ok('réparé vu au passage suivant',e('taches').startswith('false corrige'),e('taches'))
der("select reviseur_decider('ventes',false)"); q("select agent_reviseur()"); ok('un refus tient',' refuse' in e('ventes'),e('ventes')); q("insert into cron.job_run_details values(2,'failed',now()+interval '1 second')"); q("select agent_reviseur()"); r=der("select reviseur_decider('taches',true)"); ok('échec dit franchement',' echec' in e('taches'),r+e('taches'))
ok('double passage sans changement',q("select agent_reviseur()=agent_reviseur()")=='t'); print('TOUT EST BON' if not n[0] else str(n[0])+' ÉCHEC(S)')
