-- Le bouclier : chaque demande à la base passe d'abord ici. Un attaquant est coupé, seul lui. Le reste du site continue.
create table if not exists public.bouclier_coupes (id bigint generated always as identity primary key, ip inet, profil_id uuid references public.profils(id) on delete cascade, motif text not null, fois int not null default 1,
  jusqua timestamptz not null, cree_le timestamptz not null default now(), leve_le timestamptz, check (ip is not null or profil_id is not null));
create index if not exists bouclier_coupes_ip on public.bouclier_coupes (ip) where leve_le is null;
create index if not exists bouclier_coupes_profil on public.bouclier_coupes (profil_id) where leve_le is null;
-- Compteur léger, gardé quelques minutes seulement
create unlogged table if not exists public.bouclier_compteur (cle text not null, minute timestamptz not null, n int not null default 1, primary key (cle, minute));
alter table public.bouclier_coupes enable row level security; alter table public.bouclier_compteur enable row level security;
revoke all on public.bouclier_coupes, public.bouclier_compteur from anon, authenticated;

create or replace function public.bouclier_ip() returns inet language plpgsql stable set search_path to '' as $f$
declare v inet; begin -- Adresse donnée par Cloudflare devant Supabase : le visiteur ne peut pas l'inventer. Pour les adresses longues (IPv6), on compte toute la maison (/64)
  v := (nullif(current_setting('request.headers', true), '')::jsonb->>'cf-connecting-ip')::inet; return case when family(v) = 6 then network(set_masklen(v, 64))::inet else v end; exception when others then return null; end $f$;

-- Couper : 1 heure, puis 24 heures, puis 30 jours. Le fondateur n'est jamais coupé.
create or replace function public.bouclier_couper(p_ip inet, p_profil uuid, p_motif text, p_grave boolean default false) returns void language plpgsql security definer set search_path to 'public' as $f$
declare k int; d interval; begin
  if p_profil is not null and exists (select 1 from profils where id = p_profil and role = 'fondateur') then return; end if;
  if p_ip is null and p_profil is null then return; end if;
  if exists (select 1 from bouclier_coupes where leve_le is null and jusqua > now() and (ip = p_ip or profil_id = p_profil)) then return; end if;
  select count(*) + 1 into k from bouclier_coupes where cree_le > now() - interval '90 days' and leve_le is null and (ip = p_ip or profil_id = p_profil);
  d := case when p_grave and k = 1 then interval '24 hours' when k = 1 then interval '1 hour' when k = 2 then interval '24 hours' else interval '30 days' end;
  insert into bouclier_coupes (ip, profil_id, motif, fois, jusqua) values (p_ip, p_profil, left(p_motif, 200), k, now() + d); end $f$;

-- La porte d'entrée. En cas de panne du bouclier lui-même, le site continue : les autres protections restent en place.
create or replace function public.bouclier_entree() returns void language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb; v inet; u uuid; coupe boolean := false; begin
  begin
    c := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if c->>'role' = 'service_role' then return; end if;
    v := bouclier_ip(); u := nullif(c->>'sub', '')::uuid;
    select exists (select 1 from bouclier_coupes b where b.leve_le is null and b.jusqua > now() and (b.profil_id = u or (b.ip = v and not exists (select 1 from profils p where p.id = u and p.cree_le < b.cree_le)))) into coupe; -- un ancien membre sur le même réseau n'est pas puni pour un autre
    if coupe and u is not null and exists (select 1 from profils p where p.id = u and p.role = 'fondateur') then coupe := false; end if;
    -- Un membre est compté par son compte, un inconnu par son adresse : des voisins sur le même réseau ne se gênent pas
    if not coupe and (u is not null or v is not null) and current_setting('transaction_read_only') = 'off' then
      insert into bouclier_compteur as t (cle, minute) values (coalesce('u:' || u, 'i:' || v), date_trunc('minute', now())) on conflict (cle, minute) do update set n = t.n + 1;
    end if;
  exception when others then coupe := false; end;
  if coupe then raise sqlstate 'PT403' using message = 'Accès coupé par le bouclier MAKCISS', hint = 'BOUCLIER'; end if; end $f$;
revoke all on function public.bouclier_ip(), public.bouclier_couper(inet, uuid, text, boolean), public.bouclier_entree() from public, anon, authenticated;
grant execute on function public.bouclier_entree() to anon, authenticated, service_role;

-- Les pièges : l'application ne les appelle jamais. Celui qui les touche cherche à entrer de force : coupé tout de suite.
create or replace function public.exec_sql(query text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform bouclier_couper(bouclier_ip(), auth.uid(), 'A essayé une commande interdite', true); return '[]'; end $f$;
create or replace function public.get_all_users() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform bouclier_couper(bouclier_ip(), auth.uid(), 'A cherché la liste des membres', true); return '[]'; end $f$;
create or replace function public.set_admin(user_id text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform bouclier_couper(bouclier_ip(), auth.uid(), 'A essayé de devenir administrateur', true); return '[]'; end $f$;
revoke all on function public.exec_sql(text), public.get_all_users(), public.set_admin(text) from public;
grant execute on function public.exec_sql(text), public.get_all_users(), public.set_admin(text) to anon, authenticated;

-- L'Agent Bouclier, chaque minute : trop de demandes d'un coup = coupé. Beaucoup d'attaquants en même temps = règle plus dure pour tous les inconnus, et le fondateur est prévenu.
create or replace function public.agent_bouclier() returns int language plpgsql security definer set search_path to 'public' as $f$
declare r record; n int := 0; vifs int; seuil int; begin
  perform pg_advisory_xact_lock(778140);
  select count(*) into vifs from bouclier_coupes where cree_le > now() - interval '10 minutes';
  seuil := case when vifs >= 10 then 90 else 300 end;
  for r in select cle, max(c.n) m from bouclier_compteur c where minute > now() - interval '3 minutes' group by cle having max(c.n) > case when cle like 'u:%' then 300 else seuil end loop
    perform bouclier_couper(case when r.cle like 'i:%' then substr(r.cle, 3)::inet end, case when r.cle like 'u:%' then substr(r.cle, 3)::uuid end, r.m || ' demandes en une minute'); n := n + 1; end loop;
  delete from bouclier_compteur where minute < now() - interval '10 minutes';
  delete from bouclier_coupes where jusqua < now() - interval '90 days';
  if n > 0 or exists (select 1 from bouclier_coupes where cree_le > now() - interval '1 minute') then
    perform alerter('bouclier', 'urgent', 'Attaque repoussée', 'Le bouclier a coupé un visiteur dangereux. Le site continue. Voir Sécurité, Bouclier.', null, null, 'bouclier-' || to_char(now(), 'YYYYMMDDHH24')); end if;
  if vifs >= 10 then perform notifier_fondateurs('securite', 'Forte attaque en cours', vifs || ' attaquants coupés en 10 minutes. Le bouclier est plus sévère.', '#prive/r-bouclier') where not exists (select 1 from prive_alertes where empreinte = 'forte-' || to_char(now(), 'YYYYMMDDHH24'));
    perform alerter('bouclier', 'urgent', 'Forte attaque', vifs || ' attaquants coupés en 10 minutes.', null, null, 'forte-' || to_char(now(), 'YYYYMMDDHH24')); end if;
  perform agent_passage('bouclier', (select count(*) from bouclier_coupes where leve_le is null and jusqua > now()) || ' coupé(s) en ce moment · ' || (select count(*) from bouclier_coupes where cree_le > now() - interval '30 days') || ' attaque(s) repoussée(s) en 30 jours');
  return n; end $f$;
revoke all on function public.agent_bouclier() from public, anon, authenticated;

create or replace function public.bouclier_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('allume', exists (select 1 from pg_db_role_setting s, unnest(s.setconfig) x where s.setrole = 'authenticator'::regrole and x = 'pgrst.db_pre_request=public.bouclier_entree'),
    'passage', (select dernier_passage from prive_agents where nom = 'Agent Bouclier'), 'mois', (select count(*) from bouclier_coupes where cree_le > now() - interval '30 days'),
    'coupes', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'qui', coalesce(p.nom, 'Visiteur ' || regexp_replace(host(b.ip), '[0-9a-f]+$', '…')), 'motif', b.motif, 'fois', b.fois, 'jusqua', b.jusqua) order by b.cree_le desc), '[]') from (select * from bouclier_coupes where leve_le is null and jusqua > now() order by cree_le desc limit 100) b left join profils p on p.id = b.profil_id),
    'controles', jsonb_build_array(
      jsonb_build_object('t', 'Chaque table a son verrou', 'ok', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity), 'poids', 20),
      jsonb_build_object('t', 'Personne ne peut écrire sans règle', 'ok', not exists (select 1 from pg_policies where schemaname = 'public' and cmd <> 'SELECT' and roles && array['anon', 'public']::name[] and coalesce(qual, with_check) in ('true', '(true)')), 'poids', 15),
      jsonb_build_object('t', 'Votre compte a la double protection', 'ok', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'), 'poids', 15),
      jsonb_build_object('t', 'Les pièces d’identité sont cachées', 'ok', not exists (select 1 from storage.buckets where id in ('identites', 'preuves', 'messages') and public), 'poids', 10),
      jsonb_build_object('t', 'Le bouclier est allumé', 'ok', exists (select 1 from pg_db_role_setting s, unnest(s.setconfig) x where s.setrole = 'authenticator'::regrole and x = 'pgrst.db_pre_request=public.bouclier_entree'), 'poids', 15),
      -- À passer à « true » seulement quand le nom de domaine passera par le pare-feu Cloudflare : la base ne peut pas le voir elle-même
      jsonb_build_object('t', 'Les pages du site ont un pare-feu', 'ok', false, 'poids', 15),
      jsonb_build_object('t', 'Tous les vendeurs ont la double protection', 'ok', not exists (select 1 from profils p where p.role = 'vendeur' and p.statut = 'actif' and not exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified')), 'poids', 10))); end $f$;
create or replace function public.bouclier_rouvrir(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  update bouclier_coupes set leve_le = now() where id = p_id and leve_le is null; if not found then raise exception 'Déjà rouvert'; end if;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Accès rouvert', 'Agent Bouclier'); end $f$;
revoke all on function public.bouclier_tableau(), public.bouclier_rouvrir(bigint) from public, anon;
grant execute on function public.bouclier_tableau(), public.bouclier_rouvrir(bigint) to authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('bouclier', 'Agent Bouclier', 'Repousser les attaques', 'Surveille chaque minute. Il coupe celui qui attaque, pour 1 heure, puis 24 heures, puis 30 jours. Le site continue pour tous les autres.',
   array['Couper le fondateur', 'Arrêter tout le site', 'Attaquer en retour'], 1, 'base', 'chaque minute', 73, 'Contrôle') on conflict (code) do nothing;
select cron.schedule('agent-bouclier', '* * * * *', 'select public.agent_bouclier();');
alter role authenticator set pgrst.db_pre_request = 'public.bouclier_entree';
notify pgrst, 'reload config';
