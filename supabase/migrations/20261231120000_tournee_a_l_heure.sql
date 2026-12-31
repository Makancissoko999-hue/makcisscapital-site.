-- Agent Tournée : il signe chaque recherche réussie, recommence quand la carte publique ne répond pas, et le dit quand cela dure.
-- Avant : depuis le 30/12, il cherchait trois fois par jour sans signer (d'où « en retard »), et une recherche ratée ne se voyait nulle part.

-- Heures prévues (4, 10, 16 h UTC). Sans réussite depuis 7 heures : un essai toutes les 2 heures, pas plus, car la carte est un service public et gratuit.
create or replace function public.tournee_doit_chercher(p_le timestamptz, p_bon timestamptz) returns boolean language sql immutable set search_path to 'public' as $f$
  select extract(minute from p_le at time zone 'UTC') < 10 and (extract(hour from p_le at time zone 'UTC') in (4, 10, 16)
    or (coalesce(p_bon, '-infinity') < p_le - interval '7 hours' and extract(hour from p_le at time zone 'UTC')::int % 2 = 0)) $f$;

create or replace function public.agent_tournee() returns text language plpgsql security definer set search_path to 'public' as $f$
declare bon timestamptz; begin
  if agents_arretes() then return 'arrêt'; end if;
  select a.dernier_succes into bon from prive_agents a join prive_postes p on p.nom = a.nom where p.code = 'tournee';
  if tournee_doit_chercher(now(), bon) then perform lancer_tournee(); end if;
  -- Une vraie panne se voit : après 24 heures sans réussite, l'agent passe en échec. La date de sa dernière réussite ne bouge pas.
  if coalesce(bon, '-infinity') < now() - interval '24 hours' then
    update prive_agents set statut = 'echec', dernier_passage = now(), resultat = 'La carte publique ne répond pas depuis le ' || coalesce(to_char(bon at time zone 'Europe/Madrid', 'DD/MM à HH24:MI'), 'début') || '. Nouvel essai toutes les 2 heures.'
      where nom = (select nom from prive_postes where code = 'tournee');
  end if;
  return commerces_preparer(); end $f$;

create or replace function public.tournee_deposer(p jsonb) returns integer language plpgsql security definer set search_path to 'public' as $f$
declare n int; begin
  insert into tournee_lieux as t (osm, nom, genre, adresse, lat, lon, ville, metier, telephone, email, site, reseau, horaires)
  select distinct on (x->>'osm') x->>'osm', left(x->>'nom', 120), x->>'genre', nullif(left(x->>'adresse', 160), ''), (x->>'lat')::float8, (x->>'lon')::float8, coalesce(nullif(left(x->>'ville', 60), ''), 'Jerez'), nullif(x->>'metier', ''), nullif(left(x->>'telephone', 40), ''), nullif(left(x->>'email', 120), ''), nullif(left(x->>'site', 200), ''), nullif(left(x->>'reseau', 200), ''), nullif(left(x->>'horaires', 160), '')
    from jsonb_array_elements(p) x where length(coalesce(x->>'nom', '')) > 1
    on conflict (osm) do update set nom = excluded.nom, genre = excluded.genre, adresse = excluded.adresse, lat = excluded.lat, lon = excluded.lon, ville = excluded.ville, metier = excluded.metier, telephone = coalesce(excluded.telephone, t.telephone), email = coalesce(excluded.email, t.email), site = excluded.site, reseau = excluded.reseau, horaires = excluded.horaires, prepare_le = case when (t.site, t.reseau, t.metier) is distinct from (excluded.site, excluded.reseau, excluded.metier) then null else t.prepare_le end;
  get diagnostics n = row_count;
  -- La signature : seulement ici, donc seulement quand des commerces ont vraiment été lus
  if n > 0 then perform agent_passage('tournee', coalesce((select x->>'ville' from jsonb_array_elements(p) x where x->>'ville' <> '' limit 1), 'Jerez') || ' : ' || n || ' commerce(s) lus · ' || (select count(*) filter (where statut = 'nouveau') || ' à voir · ' || count(*) filter (where vu_le is not null) || ' visité(s) · ' || count(distinct ville) || ' ville(s)' from tournee_lieux)); end if;
  return n; end $f$;

revoke all on function public.tournee_doit_chercher(timestamptz, timestamptz), public.agent_tournee(), public.tournee_deposer(jsonb) from public, anon, authenticated;
grant execute on function public.tournee_deposer(jsonb) to service_role;

update public.prive_postes set frequence = 'trois fois par jour', mission = 'Trouve les commerces indépendants de Jerez et des villes autour, les met dans l’ordre du chemin et retient la réponse de chacun.' where code = 'tournee';
-- Sa vraie dernière réussite : le dernier commerce trouvé
update public.prive_agents a set dernier_succes = greatest(a.dernier_succes, z.t), dernier_passage = greatest(a.dernier_passage, z.t) from (select max(trouve_le) t from public.tournee_lieux) z where a.nom = (select nom from public.prive_postes where code = 'tournee') and z.t is not null;
-- Les fausses alertes « en retard » de cet agent, une par heure depuis le 31/12, sont closes (gardées dans l'historique)
update public.prive_alertes set statut = 'traitee' where statut = 'ouverte' and empreinte like 'retard-tournee-%';
