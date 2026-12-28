-- Sauvegarde complète et remise en place.
-- La copie prend toutes les tables, sauf les clés secrètes. La remise en place ajoute ce qui a disparu : elle n'efface rien et ne remplace rien.

create table if not exists public.sauvegarde_passes (
  passe uuid primary key default gen_random_uuid(), profil_id uuid not null, sens text not null check (sens in ('copier','controler','remettre')), expire_le timestamptz not null);
alter table public.sauvegarde_passes enable row level security;
revoke all on public.sauvegarde_passes from anon, authenticated;

-- Jamais copiées : clés d'IA, appareils, essais de mot de passe, compteurs
create or replace function public.sauvegarde_permise(p_table text) returns bool language sql stable set search_path to 'public' as $$
  select p_table not in ('pilote_cerveaux','push_abonnements','verrou_essais','bouclier_compteur','sauvegarde_passes')
    and exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname = p_table) $$;
-- Les réglages gardent des clés secrètes : seuls les oui/non, les nombres et l'identité de l'entreprise passent
create or replace function public.sauvegarde_filtre(p_table text, p_alias text) returns text language sql immutable set search_path to 'public' as $$
  select case when p_table = 'prive_config' then format('(%1$s.valeur ~ ''^(oui|non|\d{1,6}([.,]\d{1,2})?)$'' or %1$s.cle = ''vendeur_identite'')', p_alias) else 'true' end $$;

create or replace function public.sauvegarde_passe_valide(p_passe uuid, p_sens text[]) returns void language plpgsql stable security definer set search_path to 'public' as $$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if not exists (select 1 from sauvegarde_passes where passe = p_passe and profil_id = auth.uid() and expire_le > now() and sens = any(p_sens)) then raise exception 'Le temps est passé. Recommencez avec votre mot de passe'; end if; end $$;

-- Le mot de passe ouvre un passage de 45 minutes et donne la liste des tables, dans l'ordre où elles dépendent les unes des autres
create or replace function public.sauvegarde_commencer(p_mdp text, p_sens text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v text; j uuid; t record; n bigint; plan jsonb := '[]'; rang jsonb := '{}'; tour int := 0; reste int; begin
  v := verrou_ouvrir(p_mdp); if v <> 'ok' then return jsonb_build_object('etat', v); end if;
  delete from sauvegarde_passes where expire_le < now() or (profil_id = auth.uid() and sens = p_sens);
  insert into sauvegarde_passes (profil_id, sens, expire_le) values (auth.uid(), p_sens, now() + interval '45 minutes') returning passe into j;
  loop
    select rang || coalesce(jsonb_object_agg(c.relname, tour), '{}') into rang from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r' and not rang ? c.relname::text
      and (tour > 30 or not exists (select 1 from pg_constraint k join pg_class p on p.oid = k.confrelid where k.contype = 'f' and k.conrelid = c.oid and k.confrelid <> c.oid and p.relnamespace = 'public'::regnamespace and not rang ? p.relname::text));
    select count(*) into reste from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not rang ? relname::text;
    exit when reste = 0; tour := tour + 1; end loop;
  for t in select relname::text nom from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and sauvegarde_permise(relname::text) order by (rang->>relname::text)::int, relname <> 'demandes_suppression', relname loop
    execute format('select count(*) from public.%I x where %s', t.nom, sauvegarde_filtre(t.nom, 'x')) into n; plan := plan || jsonb_build_object('t', t.nom, 'n', n); end loop;
  plan := plan || jsonb_build_object('t', '_comptes', 'n', (select count(*) from auth.users)) || jsonb_build_object('t', '_fichiers', 'n', (select count(*) from storage.objects));
  return jsonb_build_object('etat', 'ok', 'passe', j, 'plan', plan); end $$;

-- Un morceau de la copie : une ligne « T<tab>table », puis une ligne par enregistrement
create or replace function public.sauvegarde_lire(p_passe uuid, p_demandes jsonb) returns text language plpgsql stable security definer set search_path to 'public' as $$
declare d jsonb; t text; cle text; morceau text; sortie text := ''; begin
  perform sauvegarde_passe_valide(p_passe, array['copier']);
  for d in select * from jsonb_array_elements(p_demandes) loop
    t := d->>'t';
    if t = '_comptes' then select string_agg(jsonb_build_object('id', id, 'email', email, 'cree_le', created_at)::text, E'\n') into morceau from (select * from auth.users order by id offset (d->>'d')::int limit (d->>'n')::int) x;
    elsif t = '_fichiers' then select string_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'taille', metadata->'size')::text, E'\n') into morceau from (select * from storage.objects order by id offset (d->>'d')::int limit (d->>'n')::int) x;
    else
      if not sauvegarde_permise(t) then raise exception 'Table refusée'; end if;
      select string_agg(format('x.%I', a.attname), ', ' order by k.i) into cle from pg_constraint c, unnest(c.conkey) with ordinality k(n, i), pg_attribute a where c.conrelid = format('public.%I', t)::regclass and c.contype = 'p' and a.attrelid = c.conrelid and a.attnum = k.n;
      execute format('select string_agg(j, E''\n'') from (select to_jsonb(x)::text j from public.%I x where %s order by %s offset $1 limit $2) z', t, sauvegarde_filtre(t, 'x'), cle) into morceau using (d->>'d')::int, (d->>'n')::int;
    end if;
    sortie := sortie || E'T\t' || t || E'\n' || coalesce(morceau || E'\n', ''); end loop;
  return sortie; end $$;

create or replace function public.sauvegarde_finie(p_passe uuid, p_lignes int) returns void language plpgsql security definer set search_path to 'public' as $$ begin
  perform sauvegarde_passe_valide(p_passe, array['copier']);
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Sauvegarde complète', 'Toutes les données', p_lignes || ' lignes');
  delete from sauvegarde_passes where passe = p_passe; end $$;

-- Compare un morceau du fichier avec la base ; si p_ecrire, ajoute seulement ce qui a disparu
create or replace function public.sauvegarde_remettre(p_passe uuid, p_table text, p_lignes text[], p_ecrire bool default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare tbl regclass; lien text; cols text; nouvelles text[]; effaces text; src text; coupes text[]; pareils int; changes int; oublies int := 0; absents jsonb[]; l jsonb; n int; remis int := 0; attente int := 0; refuses int := 0; raison text; g record; s text; begin
  perform sauvegarde_passe_valide(p_passe, case when p_ecrire then array['remettre'] else array['controler','remettre'] end);
  if cardinality(p_lignes) > 3000 then raise exception 'Morceau trop grand'; end if;
  if p_table in ('_comptes', '_fichiers') then
    select count(*) into n from unnest(p_lignes) x where case p_table when '_comptes' then not exists (select 1 from auth.users u where u.id = (x::jsonb->>'id')::uuid) else not exists (select 1 from storage.objects o where o.bucket_id = x::jsonb->>'dossier' and o.name = x::jsonb->>'nom') end;
    return jsonb_build_object('pareils', cardinality(p_lignes) - n, 'changes', 0, 'absents', n); end if;
  if not sauvegarde_permise(p_table) then return jsonb_build_object('inconnue', true); end if;
  if coalesce(cardinality(p_lignes), 0) = 0 then return jsonb_build_object('pareils', 0, 'changes', 0, 'absents', 0); end if;
  tbl := format('public.%I', p_table)::regclass;
  select string_agg(format('x.%1$I = r.%1$I', a.attname), ' and ') into lien from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey) where c.conrelid = tbl and c.contype = 'p';
  -- Colonnes ajoutées après la copie : on ne les compare pas, et elles prennent leur valeur normale
  select coalesce(array_agg(attname::text), '{}') into nouvelles from pg_attribute where attrelid = tbl and attnum > 0 and not attisdropped and not p_lignes[1]::jsonb ? attname::text;
  select string_agg(format('%I', attname), ', ' order by attnum) into cols from pg_attribute where attrelid = tbl and attnum > 0 and not attisdropped and attgenerated = '' and p_lignes[1]::jsonb ? attname::text;
  -- Une personne qui a demandé l'effacement ne revient jamais ; un rendez-vous de plus de 12 mois non plus
  select coalesce(string_agg(format('r.%I', a.attname), ', '), 'null::uuid') into effaces from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.conrelid = tbl and c.contype = 'f' and c.confrelid = 'public.profils'::regclass;
  if p_table = 'profils' then effaces := effaces || ', r.id'; end if;
  effaces := format('exists (select 1 from demandes_suppression d where d.efface_le is not null and d.profil_id in (%s))', effaces) || case when p_table = 'rdv' then ' or r.debut < now() - interval ''12 months''' when p_table = 'profils' then ' or r.role = ''fondateur''' when p_table = 'envois' then ' or true' else '' end || format(' or not %s', sauvegarde_filtre(p_table, 'r'));
  src := format('unnest($1) with ordinality u(l, i) cross join lateral jsonb_populate_record(null::%1$s, u.l::jsonb) r left join %1$s x on %2$s', tbl, lien);
  execute format('select count(*) filter (where la and not pareil), count(*) filter (where not la and efface), array_agg(l::jsonb order by i) filter (where not la and not efface)
    from (select u.l, u.i, x.ctid is not null la, to_jsonb(x) - $2 = to_jsonb(r) - $2 pareil, x.ctid is null and (%s) efface from %s) z', effaces, src) into changes, oublies, absents using p_lignes, nouvelles;
  pareils := cardinality(p_lignes) - changes - oublies - coalesce(cardinality(absents), 0);
  if p_ecrire and cardinality(absents) > 0 then
    -- Aucune notification, aucun email, aucune facture ne repart pendant la remise ; les liens entre tables restent contrôlés
    select coalesce(array_agg(tgname::text), '{}') into coupes from pg_trigger where tgrelid = tbl and not tgisinternal and tgenabled = 'O';
    foreach s in array coupes loop execute format('alter table %s disable trigger %I', tbl, s); end loop;
    foreach l in array absents loop
      begin
        execute format('insert into %1$s (%2$s) overriding system value select %2$s from jsonb_populate_record(null::%1$s, $1) on conflict do nothing', tbl, cols) using l; get diagnostics n = row_count;
        if n = 1 then remis := remis + 1; else refuses := refuses + 1; raison := 'Existe déjà sous un autre numéro'; end if;
      exception when foreign_key_violation then attente := attente + 1; when others then refuses := refuses + 1; raison := left(sqlerrm, 160); end; end loop;
    foreach s in array coupes loop execute format('alter table %s enable trigger %I', tbl, s); end loop;
    -- Les numéros automatiques repartent après le plus grand
    for g in select attname from pg_attribute where attrelid = tbl and attnum > 0 and not attisdropped loop s := pg_get_serial_sequence(tbl::text, g.attname);
      if s is not null then execute format('select setval(%L, greatest((select last_value from %s), coalesce((select max(%I) from %s), 1)))', s, s, g.attname, tbl); end if; end loop;
    if remis > 0 then insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Données remises', p_table, remis || ' lignes'); end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('pareils', pareils, 'changes', changes, 'absents', coalesce(cardinality(absents), 0), 'effaces', oublies, 'remis', remis, 'attente', attente, 'refuses', refuses, 'raison', raison)); end $$;

-- Un rappel chaque lundi si la dernière copie a plus de 8 jours
create or replace function public.sauvegarde_rappeler() returns void language plpgsql security definer set search_path to 'public' as $$ begin
  if not exists (select 1 from prive_journal where action = 'Sauvegarde complète' and quand > now() - interval '8 days') then
    perform notifier_fondateurs('systeme', 'Faites votre sauvegarde', 'La dernière copie de vos données a plus d’une semaine.', '#prive/r-sauvegarde-de-mon-compte'); end if; end $$;
do $m$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('rappel-sauvegarde', '12 8 * * 1', 'select public.sauvegarde_rappeler()'); end if; end $m$;

revoke all on function public.sauvegarde_permise(text), public.sauvegarde_filtre(text, text), public.sauvegarde_passe_valide(uuid, text[]), public.sauvegarde_rappeler(), public.sauvegarde_commencer(text, text), public.sauvegarde_lire(uuid, jsonb), public.sauvegarde_finie(uuid, int), public.sauvegarde_remettre(uuid, text, text[], bool) from public, anon, authenticated;
grant execute on function public.sauvegarde_commencer(text, text), public.sauvegarde_lire(uuid, jsonb), public.sauvegarde_finie(uuid, int), public.sauvegarde_remettre(uuid, text, text[], bool) to authenticated;
