-- Agent Tournée : les commerces indépendants de Jerez à aller voir à pied, dans le bon ordre
create table if not exists public.tournee_lieux (osm text primary key, nom text not null, genre text not null, adresse text, lat double precision not null, lon double precision not null, statut text not null default 'nouveau' check (statut in ('nouveau','interesse','inscrit','repasser','non','ferme')), revenir_le date, note text, vu_le timestamptz, trouve_le timestamptz not null default now());
alter table public.tournee_lieux enable row level security; revoke all on public.tournee_lieux from anon, authenticated;
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('tournee','Agent Tournée','Préparer les visites de commerces','Trouve les commerces indépendants de Jerez, les met dans l’ordre du chemin et retient la réponse de chacun.',array['Écrire à un commerce sans accord','Renvoyer chez quelqu’un qui a dit non'],1,'base','chaque semaine',46,'Ventes') on conflict do nothing;
create or replace function public.tournee_distance(a double precision, b double precision, c double precision, d double precision) returns double precision language sql immutable set search_path to 'public' as $f$ select 111320 * sqrt(power(a - c, 2) + power((b - d) * cos(radians(a)), 2)) $f$;
create or replace function public.tournee_deposer(p jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int; begin
  insert into tournee_lieux as t (osm, nom, genre, adresse, lat, lon) select distinct on (x->>'osm') x->>'osm', left(x->>'nom', 120), x->>'genre', nullif(left(x->>'adresse', 160), ''), (x->>'lat')::float8, (x->>'lon')::float8 from jsonb_array_elements(p) x where length(coalesce(x->>'nom', '')) > 1
    on conflict (osm) do update set nom = excluded.nom, genre = excluded.genre, adresse = excluded.adresse, lat = excluded.lat, lon = excluded.lon; get diagnostics n = row_count;
  perform agent_passage('tournee', (select count(*) from tournee_lieux where statut = 'nouveau') || ' commerces à voir à Jerez · ' || (select count(*) from tournee_lieux where vu_le is not null) || ' visité(s)'); return n; end $f$;
create or replace function public.tournee(p_lat double precision default null, p_lon double precision default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare la float8; lo float8; pris text[] := '{}'; l record; r jsonb := '[]'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_lat between 36.5 and 36.9 and p_lon between -6.4 and -5.9 then la := p_lat; lo := p_lon; else select lat, lon into la, lo from tournee_lieux where vu_le > now() - interval '4 hours' order by vu_le desc limit 1; end if;
  la := coalesce(la, 36.6817); lo := coalesce(lo, -6.1376);
  for i in 1..8 loop
    select t.*, tournee_distance(la, lo, t.lat, t.lon) m into l from tournee_lieux t where not (t.osm = any(pris)) and (t.statut = 'nouveau' or (t.statut = 'repasser' and t.revenir_le <= current_date)) order by tournee_distance(la, lo, t.lat, t.lon) limit 1; exit when not found;
    r := r || jsonb_build_object('osm', l.osm, 'nom', l.nom, 'genre', l.genre, 'adresse', l.adresse, 'lat', l.lat, 'lon', l.lon, 'metres', round(l.m), 'deja', l.statut = 'repasser', 'note', l.note); pris := pris || l.osm; la := l.lat; lo := l.lon; end loop;
  return jsonb_build_object('route', r, 'reste', (select count(*) from tournee_lieux where statut = 'nouveau'), 'vus', (select count(*) from tournee_lieux where vu_le is not null), 'aujourdhui', (select count(*) from tournee_lieux where (vu_le at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date),
    'suivis', (select coalesce(jsonb_agg(jsonb_build_object('osm', osm, 'nom', nom, 'adresse', adresse, 'statut', statut, 'note', note, 'lat', lat, 'lon', lon) order by vu_le desc), '[]') from tournee_lieux where statut in ('interesse','inscrit'))); end $f$;
create or replace function public.tournee_noter(p_osm text, p_resultat text, p_note text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare l tournee_lieux; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_resultat is null or p_resultat not in ('interesse','inscrit','repasser','non','ferme') then raise exception 'Réponse inconnue'; end if;
  update tournee_lieux set statut = p_resultat, revenir_le = case when p_resultat = 'repasser' then current_date + 3 end, note = coalesce(nullif(left(trim(p_note), 300), ''), note), vu_le = now() where osm = p_osm returning * into l; if not found then raise exception 'Commerce introuvable'; end if;
  perform tracer('Fondateur', 'visite : ' || p_resultat, l.nom, l.genre); end $f$;
do $m$ declare s text; n text; begin select pg_get_functiondef('public.recettes_revenu()'::regprocedure) into s;
  if position('tournee_lieux' in s) = 0 then n := replace(s, '  union all select ''invitations''', '  union all select ''tournee'', ''Aller voir des commerces'', (select count(*) from tournee_lieux where vu_le is not null), (select count(*) from tournee_lieux where statut in (''interesse'',''inscrit'')), (select count(*) from tournee_lieux where statut = ''inscrit''), (select count(*) from tournee_lieux, j where vu_le >= j.d), 3
  union all select ''invitations'''); if n = s then raise exception 'recettes_revenu a changé'; end if; execute n; end if; end $m$;
create or replace function public.lancer_tournee() returns bigint language sql security definer set search_path to 'public', 'extensions' as $f$ select net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/tournee', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000) $f$;
revoke all on function public.tournee_distance(double precision,double precision,double precision,double precision), public.tournee_deposer(jsonb), public.tournee(double precision,double precision), public.tournee_noter(text,text,text), public.lancer_tournee() from public, anon, authenticated;
grant execute on function public.tournee_deposer(jsonb) to service_role; grant execute on function public.tournee(double precision,double precision), public.tournee_noter(text,text,text) to authenticated;
-- Tant que la liste est vide (carte publique en panne), l'agent réessaie toutes les 10 minutes ; ensuite, chaque lundi
create or replace function public.agent_tournee() returns text language plpgsql security definer set search_path to 'public' as $f$
begin if (select count(*) from tournee_lieux) < 30 or (extract(isodow from now()) = 1 and extract(hour from now()) = 4 and extract(minute from now()) < 10) then perform lancer_tournee(); return 'lancé'; end if;
  perform agent_passage('tournee', (select count(*) from tournee_lieux where statut = 'nouveau') || ' commerces à voir à Jerez · ' || (select count(*) from tournee_lieux where vu_le is not null) || ' visité(s)'); return 'à jour'; end $f$;
revoke all on function public.agent_tournee() from public, anon, authenticated;
select cron.schedule('agent-tournee', '6-59/10 * * * *', 'select public.agent_tournee()');
