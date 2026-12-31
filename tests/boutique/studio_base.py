import subprocess,json
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:900])
    return r.stdout.strip() if ok else r.stderr.strip()[:120]
q("""create schema if not exists storage; create table if not exists storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
drop table diffusions; create table diffusions(id uuid primary key default gen_random_uuid(), reseau text, genre text, annonce_id uuid, produit_id uuid, texte text, lien text, image text, statut text default 'en_envoi', post text, erreur text, cree_le timestamptz default now(), publie_le timestamptz, langue text, idee text, constraint diffusions_genre_check check (true)); 
insert into prive_config(cle,valeur) values('meta_page','{"ig_nom":"x"}') on conflict (cle) do update set valeur=excluded.valeur;
create or replace function diffuseur_creations(p_h int) returns uuid[] language plpgsql as $f$ declare pris uuid[] := '{}'; begin
  if p_h < 9 or p_h > 21 then return pris; end if; return array[gen_random_uuid()]; end $f$;
create or replace function diffuseur_prendre(h int default 12) returns jsonb language plpgsql as $f$ declare pris uuid[] := '{}'; begin
  pris := pris || diffuseur_creations(h);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', df.id, 'reseau', df.reseau, 'image', df.image, 'x', 1)), '[]') from diffusions df where df.id = any (pris)); end $f$;""")
print(q("select string_agg(column_name,',') from information_schema.columns where table_name='diffusions'")); print(q("select string_agg(column_name,',') from information_schema.columns where table_name='prive_academie'"))
q("alter table prive_postes drop constraint if exists prive_postes_lieu_check; alter table prive_postes add constraint prive_postes_lieu_check check (lieu in ('base','ordinateur')) not valid")  # la vraie règle de la base
for f in ('20261231010000_studio','20261231020000_studio_poste'): q(open('/tmp/leger/supabase/migrations/%s.sql' % f).read())
U='https://enwpmycfpbuavyvihiov.supabase.co/storage/v1/object/public/studio/2026-12-31/ab12/%d.jpg'
c=lambda ph,**k: "$j$"+json.dumps({**dict(histoire='site',metier='garage',style='revue',langue='es',photos=[ph,'garage-02'],images=[U%i for i in range(1,6)],legende='Un ruido raro. '*6+'https://makcisscapital.com/services.html?l=es&s=facebook #a #b',v=0),**k})+"$j$::jsonb"
print('rendu',len(q(f"select studio_rendre({c('garage-01')})"))); print('même photo',q(f"select studio_rendre({c('garage-01')})",False)); print('image dehors',q(f"select studio_rendre({c('garage-03',images=['https://evil.com/a.jpg']*4)})",False)); print('promesse',q(f"select studio_rendre({c('garage-04',legende='gana dinero '*8+'makcisscapital.com')})",False))
q(f"select studio_rendre({c('garage-05',metier='sport',style='plein')})")
print('faits',q("select studio_faits()")[:200]); print('envoi 1',q("select jsonb_array_length(diffuseur_prendre())"),q("select reseau,genre,cardinality(images),right(texte,40) from diffusions where carrousel is not null")); print('envoi 2',q("select jsonb_array_length(diffuseur_prendre())"))
q("update diffusions set statut='publiee', publie_le=now(), cree_le=now()-interval '6 hours' where carrousel is not null"); print('6 h après',q("select jsonb_array_length(diffuseur_prendre())"),q("select count(distinct carrousel) from diffusions")); print('nuit',q("select jsonb_array_length(diffuseur_prendre(3))"))
F="set t.u='33333333-3333-3333-3333-333333333333';"; d=json.loads(q(F+"select studio_fondateur()")); print({k:d[k] for k in ('total','attente','publies','photos')}); print('anon',q("set role anon; select studio_fondateur()",False),'|',q("set role anon; select studio_faits()",False)); print('leçons',q("select count(*),min(length(contenu)) from prive_academie where auteur='Studio'"))
