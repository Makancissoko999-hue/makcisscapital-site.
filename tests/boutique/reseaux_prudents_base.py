"""Essai local : Facebook demande une identité, Instagram continue (base de test « bq », après studio_films_base.py)."""
import subprocess
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:900])
    return r.stdout.strip() if ok else r.stderr.strip()[:130]
q("""create table if not exists notifications(titre text, corps text, cree_le timestamptz default now());
create or replace function notifier_fondateurs(a text,b text,c text,d text) returns void language sql as 'insert into notifications(titre,corps) values(b,c)';
create or replace function diffuseur_note(a text,b text) returns void language sql as 'select';
drop function if exists diffuseur_rendre(uuid,jsonb);
create function public.diffuseur_rendre(p_id uuid, p_resultat jsonb) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d diffusions; begin
  update diffusions set statut = p_resultat->>'statut', post = p_resultat->>'post', erreur = p_resultat->>'erreur', publie_le = case when p_resultat->>'statut' = 'publiee' then now() end where id = p_id and statut = 'en_envoi' returning * into d; if d.id is null then return; end if;
  if d.statut = 'refusee' and d.erreur ~ '\\[(190|102|10|200)\\]' then perform notifier_fondateurs('produit', 'x', 'x', 'x'); end if; end $function$;
do $m$ declare s text; begin s := pg_get_functiondef('public.diffuseur_prendre'::regproc); if s not like '%erreur is distinct from%' then execute replace(s, E'begin\\n', E'begin\\n  if (select count(*) from diffusions where statut = ''refusee'' and erreur is distinct from ''page du produit pas encore en ligne'') >= 5 then return ''[]''; end if;\\n'); end if; end $m$;
alter table diffusions add column if not exists erreur text; alter table diffusions add column if not exists post text; alter table diffusions add column if not exists publie_le timestamptz; delete from diffusions; update studio_films set statut='pret';""")
q(open('/tmp/leger/supabase/migrations/20261231050000_reseaux_prudents.sql').read())
E="Confirmez votre identité [368]"
def tour():
    r=q("select string_agg(x->>'reseau',',' order by x->>'reseau') from jsonb_array_elements(diffuseur_prendre(12)) x"); return r
def rend(res,st,err=''): q(f"select diffuseur_rendre(id, jsonb_build_object('statut','{st}','erreur',nullif('{err}',''))) from diffusions where statut='en_envoi' and reseau='{res}'")
print('1 deux réseaux :',tour()); rend('facebook','refusee',E); rend('instagram','publiee')
q("update diffusions set cree_le=cree_le-interval '125 minutes', publie_le=publie_le-interval '125 minutes'"); print('2 h après, Facebook fermé :',tour()); rend('instagram','publiee')
q("update diffusions set cree_le=cree_le-interval '125 minutes', publie_le=publie_le-interval '125 minutes'"); print('4 h après, un seul nouvel essai :',tour()); rend('facebook','refusee',E); rend('instagram','publiee')
print('notifications :',q("select count(*)||' '||max(titre) from notifications where titre like 'Facebook%'"))
q("insert into diffusions(reseau,genre,texte,statut,erreur,cree_le) select 'facebook','produit','x','refusee','"+E+"',now()-interval '4 hours' from generate_series(1,6)"); q("update diffusions set cree_le=cree_le-interval '125 minutes', publie_le=publie_le-interval '125 minutes'"); q("insert into studio_films select 'maison-studio-conseil-t'||g||'-0101-es','maison-studio-conseil-t'||g||'-0101','es','T','tv/ia/maison-studio-t'||g||'.mp4',repeat('makcisscapital.com ',5) from generate_series(1,3) g on conflict do nothing"); print('six refus [368], Instagram continue :',tour())
q("update diffusions set conteneur='123' where statut='en_envoi' and reseau='instagram'"); print('reprises :',q("select jsonb_array_length(diffuseur_reprises())")); print('anon',q("set role anon; select diffuseur_reprises()",False))
