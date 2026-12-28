-- SaaS « Rendez-vous » : la page de réservation d'un commerce (coiffeur, réparateur…), son agenda, ses rappels.
-- 30 jours d'essai, puis la formule Rendez-vous. Rien n'est prélevé tout seul.

insert into public.formules (code, nom, prix_eur, prix_xof, commission_pct, avantages, actif, ordre)
  values ('agenda', 'Rendez-vous', 9, 6000, 3, array['Tout le Pro','Votre page de réservation en 3 langues','Un agenda sans double réservation','Rappel WhatsApp en un toucher','Aucune commission sur vos rendez-vous'], true, 4) on conflict (code) do nothing;

create table if not exists public.agendas (
  profil_id uuid primary key references public.profils(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$'),
  commerce text not null check (length(commerce) between 2 and 80),
  telephone text check (telephone ~ '^\+?\d{8,15}$'),
  adresse text check (length(adresse) <= 160),
  prestations jsonb not null, horaires jsonb not null,
  fuseau text not null default 'Europe/Madrid',
  postes int not null default 1 check (postes between 1 and 10),
  fermes date[] not null default '{}',
  actif bool not null default true,
  essai_jusqu_a timestamptz not null default now() + interval '30 days',
  cree_le timestamptz not null default now(), maj_le timestamptz not null default now());
create table if not exists public.rdv (
  id bigint generated always as identity primary key,
  profil_id uuid not null references public.agendas(profil_id) on delete cascade,
  jeton uuid not null unique default gen_random_uuid(),
  nom text not null check (length(nom) between 2 and 80),
  telephone text check (telephone ~ '^\+?\d{8,15}$'),
  prestation text not null, minutes int not null, prix numeric,
  debut timestamptz not null, fin timestamptz not null, check (fin > debut),
  statut text not null default 'confirme' check (statut in ('confirme','annule_client','annule_commerce','venu','absent')),
  langue text not null default 'fr' check (langue in ('fr','es','en')),
  par_client bool not null default true, rappel_le timestamptz, cree_le timestamptz not null default now());
create index if not exists rdv_agenda on public.rdv (profil_id, debut);
alter table public.agendas enable row level security; alter table public.rdv enable row level security;
revoke all on public.agendas, public.rdv from anon, authenticated; grant select on public.agendas, public.rdv to authenticated;
drop policy if exists agendas_a_moi on public.agendas; create policy agendas_a_moi on public.agendas for select to authenticated using (profil_id = (select auth.uid()));
drop policy if exists rdv_a_moi on public.rdv; create policy rdv_a_moi on public.rdv for select to authenticated using (profil_id = (select auth.uid()));

-- Ouvert : commerce vérifié, agenda en marche, et essai en cours ou formule payée
create or replace function public.agenda_ouvert(p uuid) returns bool language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from agendas a join profils f on f.id = a.profil_id where a.profil_id = p and a.actif and f.statut = 'actif' and f.role in ('vendeur','fondateur')
    and (f.role = 'fondateur' or a.essai_jusqu_a > now() or exists (select 1 from abonnements b where b.vendeur_id = p and b.formule in ('agenda','entreprise')))) $$;

-- Les heures libres d'un jour, dans le fuseau du commerce
create or replace function public.agenda_libres(p uuid, p_jour date, p_minutes int) returns setof timestamptz language sql stable security definer set search_path to 'public' as $$
  select t from agendas a
    cross join lateral jsonb_array_elements(coalesce(a.horaires -> extract(isodow from p_jour)::int::text, '[]')) h
    cross join lateral generate_series(p_jour + (h->>0)::time, p_jour + (h->>1)::time - make_interval(mins => p_minutes), interval '15 minutes') g
    cross join lateral (select g at time zone a.fuseau t) z
  where a.profil_id = p and not p_jour = any(a.fermes) and t > now() + interval '30 minutes' and p_jour <= (now() at time zone a.fuseau)::date + 60
    and (select count(*) from rdv r where r.profil_id = p and r.statut in ('confirme','venu') and r.debut < t + make_interval(mins => p_minutes) and r.fin > t) < a.postes
  order by t $$;

create or replace function public.agenda_regler(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); r profils; x jsonb; k text; n int := 0; a agendas; ferme date[]; begin
  select * into r from profils where id = moi; if r.id is null or r.role not in ('vendeur','fondateur') or r.statut <> 'actif' then raise exception 'Réservé aux vendeurs vérifiés'; end if;
  if coalesce(p->>'slug','') !~ '^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$' then raise exception 'Adresse de la page : 3 à 40 lettres sans accent, chiffres ou tirets'; end if;
  if length(trim(coalesce(p->>'commerce',''))) not between 2 and 80 then raise exception 'Écrivez le nom de votre commerce'; end if;
  if coalesce(p->>'telephone','') <> '' and regexp_replace(p->>'telephone','[^\d+]','','g') !~ '^\+?\d{8,15}$' then raise exception 'Téléphone non valable'; end if;
  if jsonb_typeof(p->'prestations') is distinct from 'array' or jsonb_array_length(p->'prestations') not between 1 and 30 then raise exception 'Ajoutez au moins une prestation'; end if;
  for x in select * from jsonb_array_elements(p->'prestations') loop
    if length(trim(coalesce(x->>'nom',''))) not between 2 and 60 or coalesce(x->>'minutes','') !~ '^\d{1,3}$' or (x->>'minutes')::int not between 5 and 480 or (coalesce(x->>'prix','') <> '' and (x->>'prix' !~ '^\d{1,5}(\.\d{1,2})?$')) then raise exception 'Une prestation a un nom, une durée (5 à 480 minutes) et un prix'; end if; end loop;
  if jsonb_typeof(p->'horaires') is distinct from 'object' then raise exception 'Choisissez vos horaires'; end if;
  for k, x in select * from jsonb_each(p->'horaires') loop
    if k !~ '^[1-7]$' or jsonb_typeof(x) <> 'array' or jsonb_array_length(x) > 3 then raise exception 'Horaires non valables'; end if;
    if exists (select 1 from jsonb_array_elements(x) h where coalesce(h->>0,'') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(h->>1,'') !~ '^([01]\d|2[0-3]):[0-5]\d$' or h->>0 >= h->>1) then raise exception 'L’heure de fin vient après l’heure de début'; end if;
    if exists (select 1 from jsonb_array_elements(x) with ordinality u(h,i), jsonb_array_elements(x) with ordinality v(h,i) where u.i < v.i and u.h->>0 < v.h->>1 and v.h->>0 < u.h->>1) then raise exception 'Deux horaires se croisent'; end if;
    n := n + jsonb_array_length(x); end loop;
  if n = 0 then raise exception 'Choisissez vos horaires'; end if;
  if not exists (select 1 from pg_timezone_names where name = coalesce(p->>'fuseau','Europe/Madrid')) then raise exception 'Fuseau inconnu'; end if;
  select coalesce(array_agg(d::date),'{}') into ferme from (select jsonb_array_elements_text(coalesce(p->'fermes','[]')) d limit 60) f where d ~ '^\d{4}-\d{2}-\d{2}$';
  if exists (select 1 from agendas where slug = p->>'slug' and profil_id <> moi) then raise exception 'Cette adresse est déjà prise'; end if;
  insert into agendas as g (profil_id, slug, commerce, telephone, adresse, prestations, horaires, fuseau, postes, fermes, actif)
    values (moi, p->>'slug', trim(p->>'commerce'), nullif(regexp_replace(coalesce(p->>'telephone',''),'[^\d+]','','g'),''), nullif(left(trim(coalesce(p->>'adresse','')),160),''), p->'prestations', p->'horaires', coalesce(p->>'fuseau','Europe/Madrid'), least(10, greatest(1, coalesce((p->>'postes')::int, 1))), ferme, coalesce((p->>'actif')::bool, true))
    on conflict (profil_id) do update set slug = excluded.slug, commerce = excluded.commerce, telephone = excluded.telephone, adresse = excluded.adresse, prestations = excluded.prestations, horaires = excluded.horaires, fuseau = excluded.fuseau, postes = excluded.postes, fermes = excluded.fermes, actif = excluded.actif, maj_le = now()
    returning * into a;
  return to_jsonb(a) || jsonb_build_object('ouvert', agenda_ouvert(moi)); end $$;

-- Ce que voit le client : jamais les noms ni les rendez-vous des autres
create or replace function public.agenda_public(p_slug text, p_jour date default null, p_prestation int default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare a agendas; m int; begin
  select * into a from agendas where slug = lower(p_slug); if not found then raise exception 'Page inconnue'; end if;
  if not agenda_ouvert(a.profil_id) then return jsonb_build_object('commerce', a.commerce, 'ouvert', false, 'telephone', a.telephone); end if;
  m := (a.prestations -> p_prestation ->> 'minutes')::int;
  return jsonb_build_object('ouvert', true, 'commerce', a.commerce, 'telephone', a.telephone, 'adresse', a.adresse, 'fuseau', a.fuseau, 'prestations', a.prestations,
    'jours', (select coalesce(jsonb_agg(d::date order by d),'[]') from generate_series((now() at time zone a.fuseau)::date, (now() at time zone a.fuseau)::date + 60, interval '1 day') d where jsonb_array_length(coalesce(a.horaires -> extract(isodow from d)::int::text,'[]')) > 0 and not d::date = any(a.fermes)),
    'heures', case when p_jour is not null and m is not null then (select coalesce(jsonb_agg(l),'[]') from agenda_libres(a.profil_id, p_jour, m) l) end); end $$;

create or replace function public.rdv_prendre(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a agendas; s jsonb; m int; t timestamptz; tel text := regexp_replace(coalesce(p->>'telephone',''),'[^\d+]','','g'); r rdv; begin
  if coalesce(p->>'site','') <> '' then return jsonb_build_object('jeton', gen_random_uuid()); end if;
  if (p->>'accord')::bool is not true then raise exception 'Cochez la case pour continuer'; end if;
  if length(trim(coalesce(p->>'nom',''))) not between 2 and 80 then raise exception 'Écrivez votre nom'; end if;
  if tel !~ '^\+?\d{8,15}$' then raise exception 'Téléphone non valable'; end if;
  select * into a from agendas where slug = lower(p->>'slug'); if not found or not agenda_ouvert(a.profil_id) then raise exception 'Les réservations sont fermées'; end if;
  s := a.prestations -> (p->>'prestation')::int; if s is null then raise exception 'Choisissez une prestation'; end if;
  m := (s->>'minutes')::int; t := (p->>'debut')::timestamptz;
  perform pg_advisory_xact_lock(hashtext('rdv' || a.profil_id));
  if (select count(*) from rdv where profil_id = a.profil_id and right(telephone,9) = right(tel,9) and statut = 'confirme' and debut > now()) >= 3 then raise exception 'Vous avez déjà 3 rendez-vous ici. Appelez le commerce'; end if;
  if (select count(*) from rdv where profil_id = a.profil_id and par_client and cree_le > now() - interval '1 hour') >= 20 then raise exception 'Trop de demandes en ce moment. Appelez le commerce'; end if;
  if not exists (select 1 from agenda_libres(a.profil_id, (t at time zone a.fuseau)::date, m) l where l = t) then raise exception 'Cette heure vient d’être prise. Choisissez-en une autre'; end if;
  insert into rdv (profil_id, nom, telephone, prestation, minutes, prix, debut, fin, langue) values (a.profil_id, trim(p->>'nom'), tel, s->>'nom', m, nullif(s->>'prix','')::numeric, t, t + make_interval(mins => m), case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end) returning * into r;
  perform notifier(a.profil_id, 'rdv', 'Nouveau rendez-vous', r.nom || ' · ' || r.prestation || ' · ' || to_char(t at time zone a.fuseau, 'DD/MM HH24:MI'), '#rendezvous');
  return jsonb_build_object('jeton', r.jeton); end $$;

create or replace function public.rdv_lien(p_jeton uuid, p_annuler bool default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r rdv; a agendas; begin
  select * into r from rdv where jeton = p_jeton for update; if not found then raise exception 'Lien inconnu'; end if; select * into a from agendas where profil_id = r.profil_id;
  if p_annuler and r.statut = 'confirme' and r.debut > now() then update rdv set statut = 'annule_client' where id = r.id returning * into r;
    perform notifier(a.profil_id, 'rdv', 'Rendez-vous annulé', r.nom || ' · ' || to_char(r.debut at time zone a.fuseau, 'DD/MM HH24:MI') || ' : l’heure est de nouveau libre.', '#rendezvous'); end if;
  return jsonb_build_object('commerce', a.commerce, 'slug', a.slug, 'telephone', a.telephone, 'adresse', a.adresse, 'fuseau', a.fuseau, 'nom', r.nom, 'prestation', r.prestation, 'minutes', r.minutes, 'prix', r.prix, 'debut', r.debut, 'statut', r.statut, 'annulable', r.statut = 'confirme' and r.debut > now()); end $$;

-- Le commerce : noter un rendez-vous pris au téléphone, un rappel, une venue ou une absence
create or replace function public.rdv_decider(p_id bigint, p_action text, p jsonb default '{}') returns bigint language plpgsql security definer set search_path to 'public' as $$
declare r rdv; a agendas; s jsonb; t timestamptz; m int; tel text := nullif(regexp_replace(coalesce(p->>'telephone',''),'[^\d+]','','g'),''); begin
  select * into a from agendas where profil_id = auth.uid(); if not found then raise exception 'Réglez d’abord votre agenda'; end if;
  if p_action = 'ajouter' then
    if not agenda_ouvert(a.profil_id) then raise exception 'Votre essai est fini. Choisissez la formule Rendez-vous dans « Mon argent »'; end if;
    s := a.prestations -> (p->>'prestation')::int; if s is null then raise exception 'Choisissez une prestation'; end if; m := (s->>'minutes')::int;
    if length(trim(coalesce(p->>'nom',''))) not between 2 and 80 then raise exception 'Écrivez le nom du client'; end if; if tel is not null and tel !~ '^\+?\d{8,15}$' then raise exception 'Téléphone non valable'; end if;
    t := (p->>'debut')::timestamp at time zone a.fuseau; if t is null or t < now() - interval '1 day' then raise exception 'Choisissez le jour et l’heure'; end if;
    perform pg_advisory_xact_lock(hashtext('rdv' || a.profil_id));
    if (select count(*) from rdv x where x.profil_id = a.profil_id and x.statut in ('confirme','venu') and x.debut < t + make_interval(mins => m) and x.fin > t) >= a.postes then raise exception 'Cette heure est déjà prise'; end if;
    insert into rdv (profil_id, nom, telephone, prestation, minutes, prix, debut, fin, langue, par_client) values (a.profil_id, trim(p->>'nom'), tel, s->>'nom', m, nullif(s->>'prix','')::numeric, t, t + make_interval(mins => m), case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end, false) returning * into r; return r.id; end if;
  select * into r from rdv where id = p_id and profil_id = a.profil_id for update; if not found then raise exception 'Rendez-vous introuvable'; end if;
  if p_action = 'rappele' then update rdv set rappel_le = now() where id = r.id;
  elsif p_action = 'annuler' and r.statut = 'confirme' then update rdv set statut = 'annule_commerce' where id = r.id;
  elsif p_action in ('venu','absent') and r.statut in ('confirme','venu','absent') and r.debut < now() + interval '15 minutes' then update rdv set statut = p_action where id = r.id;
  else raise exception 'Action impossible sur ce rendez-vous'; end if; return r.id; end $$;

-- Les coordonnées des clients ne restent pas : effacées 12 mois après le rendez-vous
create or replace function public.rdv_nettoyer() returns void language sql security definer set search_path to 'public' as $$ delete from rdv where debut < now() - interval '12 months' $$;
do $m$ declare d text; n text; begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('nettoyer-rendez-vous', '41 3 * * *', 'select public.rdv_nettoyer()'); end if;
  d := pg_get_functiondef('public.effacer_compte(uuid)'::regprocedure);
  if d not like '%from agendas%' then n := replace(d, 'delete from carnet where profil_id = p_profil;', 'delete from carnet where profil_id = p_profil; delete from agendas where profil_id = p_profil;'); if n = d then raise exception 'effacer_compte a changé : à relire'; end if; execute n; end if;
  -- La porte du SaaS, et la mesure du travail : visites, devis, ventes
  d := pg_get_functiondef('public.portes_regulieres()'::regprocedure);
  if d not like '%''saas''%' then
    n := replace(d, 'select case type when ''abonnement'' then ''pro''', 'select case type when ''abonnement'' then case when formule = ''agenda'' or libelle like ''Abonnement Rendez-vous%'' then ''saas'' else ''pro'' end');
    n := replace(n, 'where formule <> ''gratuit''), ''ouverte''', 'where formule not in (''gratuit'', ''agenda'')), ''ouverte''
      union all select 15, ''saas'', (select count(*) from abonnements where formule = ''agenda''), ''ouverte''');
    n := replace(n, '''a_renouveler'',', '''mesure'', jsonb_build_object(''commerces'', (select count(*) from tournee_lieux), ''visites'', (select count(*) from tournee_lieux where vu_le is not null), ''interesses'', (select count(*) from tournee_lieux where statut in (''interesse'', ''inscrit'', ''repasser'')), ''devis'', (select count(*) from commandes_video where contrat is not null), ''payes'', (select count(*) from commandes_video where paye_le is not null), ''essais'', (select count(*) from agendas g join profils f on f.id = g.profil_id where f.role <> ''fondateur''), ''rdv'', (select count(*) from rdv v join profils f on f.id = v.profil_id where f.role <> ''fondateur'')),
      ''a_renouveler'',');
    if n not like '%''saas'' else%' or n not like '%15, ''saas''%' or n not like '%''mesure''%' then raise exception 'portes_regulieres a changé : à relire'; end if; execute n; end if;
end $m$;

revoke all on function public.agenda_ouvert(uuid), public.agenda_libres(uuid, date, int), public.rdv_nettoyer(), public.agenda_regler(jsonb), public.rdv_decider(bigint, text, jsonb), public.agenda_public(text, date, int), public.rdv_prendre(jsonb), public.rdv_lien(uuid, bool) from public, anon, authenticated;
grant execute on function public.agenda_regler(jsonb), public.rdv_decider(bigint, text, jsonb) to authenticated;
grant execute on function public.agenda_public(text, date, int), public.rdv_prendre(jsonb), public.rdv_lien(uuid, bool) to anon, authenticated;
