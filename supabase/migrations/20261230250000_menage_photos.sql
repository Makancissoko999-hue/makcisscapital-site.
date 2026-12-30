-- Ménage des photos CJ inutiles, chaque nuit (accord du fondateur, 30/12/2026, 19:17).
-- Inutile = dans le dossier cj/, plus vieille que p_heures, et citée par AUCUNE table, ou seulement par des produits CJ refusés (« ecarte »).
create or replace function public.photos_inutiles(p_heures int default 48) returns text[] language plpgsql volatile security definer set search_path = public as $f$
declare r record; l text[]; begin
  create temp table _refs (t text, f text) on commit drop;
  for r in select tablename t from pg_tables where schemaname = 'public' and tablename <> 'cj_produits' loop
    execute format('insert into _refs select distinct %L, m[1] from public.%I x, regexp_matches(x::text, ''(cj/[0-9A-Za-z-]+\.[A-Za-z]+)'', ''g'') m', r.t, r.t);
  end loop;
  insert into _refs select distinct 'cj', m[1] from cj_produits x, regexp_matches(x::text, '(cj/[0-9A-Za-z-]+\.[A-Za-z]+)', 'g') m where x.statut is distinct from 'ecarte';
  select coalesce(array_agg(o.name order by o.created_at), '{}') into l from storage.objects o
    where o.bucket_id = 'produits' and o.name like 'cj/%' and greatest(o.created_at, o.updated_at) < now() - make_interval(hours => greatest(p_heures, 1)) and not exists (select 1 from _refs where f = o.name);
  drop table _refs; return l; end $f$;
create or replace function public.photos_effacees(p_noms text[]) returns text language plpgsql security definer set search_path = public as $f$
declare mo int; t text; begin
  -- La fiche refusée reste, avec le lien vers la photo d'origine chez CJ (colonne image)
  update cj_produits set photo = null where statut = 'ecarte' and photo = any(p_noms);
  update cj_produits set photos = null where statut = 'ecarte' and photos && p_noms;
  select round(sum((metadata->>'size')::numeric) / 1048576) into mo from storage.objects;
  t := cardinality(p_noms) || ' photo(s) inutile(s) effacée(s) · ' || mo || ' Mo utilisés sur 1000';
  perform agent_passage('menage', t); return t; end $f$;
revoke all on function public.photos_inutiles(int), public.photos_effacees(text[]) from public, anon, authenticated;
grant execute on function public.photos_inutiles(int), public.photos_effacees(text[]) to service_role;
insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('menage', 'Agent Ménage', 'Place des photos',
  'Efface chaque nuit les photos des produits refusés et celles qu’aucune fiche n’utilise, pour que la place ne soit jamais pleine.', array['Effacer une photo de vendeur ou de client','Effacer la photo d’un produit en vente ou proposé'], 1, 'base', 'chaque jour', 77, 'Contrôle') on conflict (code) do nothing;
select cron.schedule('agent-menage', '35 3 * * *', $c$select net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/menage', headers := jsonb_build_object('Content-Type','application/json','x-makciss-secret',(select valeur from prive_config where cle='push_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000)$c$);
