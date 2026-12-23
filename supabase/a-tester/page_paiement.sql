-- NON APPLIQUÉ EN PRODUCTION. À appliquer après preuve_paiement.sql.
-- prive_config.paiement_mode : absent = fermé · « essai » = seulement les commandes marquées « C'est un essai » · « reel » = ouvert
create table if not exists public.sessions_paiement (cle text primary key, ref text not null, essai int not null, session text unique, url text, expire_le timestamptz not null, cree_le timestamptz not null default now(), unique (ref, essai));
alter table public.sessions_paiement enable row level security; revoke all on public.sessions_paiement from anon, authenticated;
-- Pourquoi une commande ne peut pas être payée par carte ; null = elle peut
create or replace function public.refus_carte(p_ref text) returns text language plpgsql stable security definer set search_path to 'public' as $f$
declare m text := (select valeur from prive_config where cle = 'paiement_mode'); v uuid; s text; d text; begin
  if m is null or m not in ('essai','reel') then return 'Paiement par carte pas encore ouvert'; end if;
  if m = 'essai' and not est_essai(p_ref) then return 'Paiement par carte pas encore ouvert'; end if;
  if m = 'reel' and est_essai(p_ref) then return 'Commande d’essai : ne payez pas'; end if;
  select x.v, x.s, x.d into v, s, d from (select 'c:' || id r, vendeur_id v, statut::text s, devise d from commandes union all select 'r:' || r.id, p.vendeur_id, r.statut, r.devise from reservations r join produits p on p.id = r.produit_id) x where x.r = p_ref;
  if s is null then return 'Commande introuvable'; end if;
  if not exists (select 1 from profils where id = v and role = 'fondateur') then return 'Ce vendeur ne reçoit pas encore les cartes'; end if;
  if m = 'reel' and vendeur_identite() is null then return 'Paiement par carte pas encore ouvert'; end if;
  if d <> 'EUR' then return 'Carte possible seulement en euros'; end if;
  if exists (select 1 from preuves_paiement where ref = p_ref) or (left(p_ref, 2) = 'c:' and exists (select 1 from paiements where 'c:' || commande_id = p_ref and statut in ('declare','confirme'))) or s = 'paiement_declare' then return 'Un paiement est déjà enregistré'; end if;
  if left(p_ref, 2) = 'c:' and s not in ('nouvelle','acceptee') or left(p_ref, 2) = 'r:' and s <> 'acceptee' then return 'Cette commande ne se paie pas maintenant'; end if; return null; end $f$;
create or replace function public.preparer_paiement(p_commande uuid, p_jeton uuid, p_client uuid, p_langue text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare rf text; f text; x record; s sessions_paiement; n int; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if p_jeton is not null then select 'r:' || id into rf from reservations where jeton = p_jeton; else select 'c:' || id into rf from commandes where id = p_commande and client_id = p_client; end if;
  if rf is null then return jsonb_build_object('refus', 'Commande introuvable'); end if;
  perform pg_advisory_xact_lock(hashtext('commande:' || rf)); f := refus_carte(rf); if f is not null then return jsonb_build_object('refus', f); end if;
  select * into s from sessions_paiement where ref = rf order by essai desc limit 1;
  -- Une page encore ouverte sert de nouveau : le client ne peut pas payer deux fois en touchant deux fois
  if s.cle is null or s.expire_le < now() + (case when s.url is null then interval '32 minutes' else interval '3 minutes' end) then
    n := coalesce(s.essai, 0) + 1; if n > 20 then return jsonb_build_object('refus', 'Trop d’essais : écrivez-nous'); end if;
    insert into sessions_paiement (cle, ref, essai, expire_le) values ('payer-' || rf || '-' || n, rf, n, date_trunc('second', now()) + interval '1 hour') returning * into s; end if;
  select y.* into x from (select 'c:' || c.id r, c.numero::text numero, c.quantite, c.prix_unitaire prix, c.devise, p.titre, null::text email, null::uuid jeton from commandes c join produits p on p.id = c.produit_id
    union all select 'r:' || id, numero::text, quantite, prix_unitaire, devise, titre, email, jeton from reservations) y where y.r = rf;
  return jsonb_build_object('ref', rf, 'cle', s.cle, 'url', s.url, 'expire', extract(epoch from s.expire_le)::bigint, 'mode', (select valeur from prive_config where cle = 'paiement_mode'), 'numero', x.numero, 'quantite', x.quantite, 'prix', x.prix, 'devise', x.devise, 'titre', x.titre, 'email', x.email, 'jeton', x.jeton, 'langue', p_langue); end $f$;
create or replace function public.ouvrir_paiement(p_cle text, p_session text, p_url text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if; update sessions_paiement set session = p_session, url = p_url where cle = p_cle and session is null; end $f$;
-- Pour l'écran : montrer ou non le bouton « Carte ou Bizum »
create or replace function public.carte_possible(p_commande uuid default null, p_jeton uuid default null) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select refus_carte(x.r) is null from (select 'c:' || id r from commandes where id = p_commande and client_id = auth.uid() union all select 'r:' || id from reservations where jeton = p_jeton) x limit 1), false) $f$;
-- Simulation : acceptée seulement en mode essai ET pour une commande marquée essai ; elle ne compte jamais dans les ventes
do $m$ declare s text; n text; begin select pg_get_functiondef('public.traiter_evenement_paiement(jsonb)'::regprocedure) into s;
  if position('est_essai' in s) = 0 then n := replace(s, ', ''reel'') = ''essai'';', ', ''reel'') = ''essai'' and est_essai(coalesce(p->>''ref'', (select q.ref from preuves_paiement q where q.prestataire = p->>''prestataire'' and q.transaction = p->>''transaction'')));'); if n = s then raise exception 'ancre'; end if; execute n; end if; end $m$;
do $m$ declare f text; begin foreach f in array array['refus_carte(text)','preparer_paiement(uuid,uuid,uuid,text)','ouvrir_paiement(text,text,text)','carte_possible(uuid,uuid)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  grant execute on function public.preparer_paiement(uuid,uuid,uuid,text), public.ouvrir_paiement(text,text,text) to service_role; grant execute on function public.carte_possible(uuid,uuid) to anon, authenticated; end $m$;
