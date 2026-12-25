-- Contrôle de chaque personne : voir ses connexions, la déconnecter, la limiter par endroit, la bannir, la supprimer pour toujours.
create table if not exists public.membres_limites (
  id bigint generated always as identity primary key, profil_id uuid not null references public.profils(id) on delete cascade,
  portee text not null check (portee in ('tout', 'boutique', 'tv', 'collaborations', 'messages', 'achats')), motif text not null,
  jusqua timestamptz, retires jsonb not null default '{}', cree_le timestamptz not null default now(), leve_le timestamptz);
create unique index if not exists membres_limites_une on public.membres_limites (profil_id, portee) where leve_le is null;
create table if not exists public.comptes_bannis (empreinte text primary key, le timestamptz not null default now());
alter table public.membres_limites enable row level security; alter table public.comptes_bannis enable row level security;
revoke all on public.membres_limites, public.comptes_bannis from public, anon, authenticated;

create or replace function public.limite_active(p uuid, p_portee text) returns text language sql stable security definer set search_path to 'public' as $$
  select motif from membres_limites where profil_id = p and portee in (p_portee, 'tout') and leve_le is null and (jusqua is null or jusqua > now()) limit 1 $$;
create or replace function public.moi_libre() returns boolean language sql stable security definer set search_path to 'public' as $$ select limite_active(auth.uid(), 'tout') is null $$;
revoke all on function public.limite_active(uuid, text) from public, anon, authenticated;
revoke all on function public.moi_libre() from public, anon; grant execute on function public.moi_libre() to authenticated;

-- Le garde : une personne limitée ne peut plus agir à cet endroit. Argument 1 : l'endroit. Argument 2 : la colonne de la personne, ou « moi ».
create or replace function public.limite_garder() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare qui uuid; m text; begin
  qui := case when tg_argv[1] = 'moi' then auth.uid() else (to_jsonb(new)->>tg_argv[1])::uuid end;
  if qui is null or (auth.uid() is not null and auth.uid() <> qui) then return new; end if;
  if auth.uid() is null and tg_op = 'UPDATE' then return new; end if;
  m := limite_active(qui, tg_argv[0]);
  if m is not null then raise exception 'MAKCISS a limité votre accès ici. Raison : %', m; end if;
  return new; end $$;
revoke all on function public.limite_garder() from public, anon, authenticated;
do $$ declare r text[]; begin
  foreach r slice 1 in array array[['produits','boutique','vendeur_id','insert or update'],['annonces','boutique','vendeur_id','insert'],
    ['videos','tv','auteur_id','insert or update'],['commentaires','tv','auteur_id','insert'],['tv_republications','tv','profil_id','insert'],
    ['tv_collaborations','collaborations','moi','insert or update'],['createurs_offres','collaborations','auteur_id','insert'],['createurs_participations','collaborations','createur_id','insert'],
    ['messages','messages','auteur_id','insert'],['commandes','achats','client_id','insert'],['reservations','achats','client_id','insert']] loop
    execute format('drop trigger if exists a_limite on public.%I', r[1]);
    execute format('create trigger a_limite before %s on public.%I for each row execute function public.limite_garder(%L, %L)', r[4], r[1], r[2], r[3]);
  end loop; end $$;
drop policy if exists "personne bannie ne depose rien" on storage.objects;
create policy "personne bannie ne depose rien" on storage.objects as restrictive for insert to authenticated with check (public.moi_libre());

-- Cacher puis remettre les produits et vidéos ne prévient ni les abonnés ni les acheteurs une deuxième fois
drop trigger if exists notif_produit on public.produits;
create trigger notif_produit after insert or update of statut on public.produits for each row when (current_setting('makciss.limite', true) is distinct from '1') execute function public.notif_produit();
drop trigger if exists courtier on public.produits;
create trigger courtier after update of statut on public.produits for each row when (new.statut = 'publie'::public.statut_produit and current_setting('makciss.limite', true) is distinct from '1') execute function public.declencher_courtier();
drop trigger if exists notif_video on public.videos;
create trigger notif_video after insert or update of statut on public.videos for each row when (current_setting('makciss.limite', true) is distinct from '1') execute function public.notif_video();
drop trigger if exists tv_mentions on public.videos;
create trigger tv_mentions after insert or update of statut on public.videos for each row when (current_setting('makciss.limite', true) is distinct from '1') execute function public.tv_mentions();
drop trigger if exists tv_prevenir on public.videos;
create trigger tv_prevenir after insert or update of statut on public.videos for each row when (current_setting('makciss.limite', true) is distinct from '1') execute function public.tv_prevenir_abonnes();

-- Une adresse bannie pour toujours ne se réinscrit pas. On garde seulement une empreinte, jamais l'adresse.
create or replace function public.banni_refuse() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin if exists (select 1 from auth.users u join comptes_bannis b on b.empreinte = encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex') where u.id = new.id) then raise exception 'Inscription refusée par MAKCISS'; end if; return new; end $$;
revoke all on function public.banni_refuse() from public, anon, authenticated;
drop trigger if exists a_banni_refuse on public.profils; create trigger a_banni_refuse before insert on public.profils for each row execute function public.banni_refuse();

-- Finir une limite : ce qui avait été caché revient, sauf si autre chose le garde fermé
create or replace function public.limite_finir(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare l membres_limites; x uuid; begin
  update membres_limites set leve_le = now() where id = p_id and leve_le is null returning * into l; if l.id is null then return; end if;
  perform set_config('makciss.limite', '1', true);
  if limite_active(l.profil_id, 'boutique') is null and exists (select 1 from profils where id = l.profil_id and statut = 'actif') then
    perform set_config('makciss.promo', '1', true);
    for x in select jsonb_array_elements_text(coalesce(l.retires->'produits', '[]'))::uuid loop begin update produits set statut = 'publie' where id = x and vendeur_id = l.profil_id and statut = 'retire'; exception when others then null; end; end loop;
    perform set_config('makciss.promo', '', true); end if;
  if limite_active(l.profil_id, 'tv') is null then
    perform set_config('makciss.compteur', '1', true);
    for x in select jsonb_array_elements_text(coalesce(l.retires->'videos', '[]'))::uuid loop begin update videos set statut = 'publie' where id = x and auteur_id = l.profil_id and statut = 'retire'; exception when others then null; end; end loop;
    perform set_config('makciss.compteur', '', true); end if;
  perform set_config('makciss.limite', '', true);
  if l.portee = 'tout' then
    update auth.users set banned_until = null where id = l.profil_id;
    delete from comptes_bannis where empreinte = (select encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') from auth.users where id = l.profil_id); end if;
end $$;
create or replace function public.limites_terminees() returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0; begin for r in select id, profil_id from membres_limites where leve_le is null and jusqua <= now() loop
  perform limite_finir(r.id); perform notifier(r.profil_id, 'compte', 'Votre limite est terminée', 'Vous pouvez de nouveau utiliser cette partie de MAKCISS CAPITAL.', '#profil'); n := n + 1; end loop; return n; end $$;
revoke all on function public.limite_finir(bigint), public.limites_terminees() from public, anon, authenticated;
select cron.schedule('limites-terminees', '*/5 * * * *', 'select public.limites_terminees();');

-- Déconnecter une connexion, ou toutes. Pour soi-même, la connexion en cours reste.
create or replace function public.personne_deconnecter(p_profil uuid, p_session uuid default null) returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int; ici uuid := nullif(auth.jwt()->>'session_id', '')::uuid; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_profil <> auth.uid() and exists (select 1 from profils where id = p_profil and role = 'fondateur') then raise exception 'Un compte fondateur ne se déconnecte pas ici'; end if;
  if p_session is not null and p_session = ici then raise exception 'C’est votre connexion en cours'; end if;
  delete from auth.sessions where user_id = p_profil and (p_session is null or id = p_session) and id is distinct from ici; get diagnostics n = row_count;
  if n > 0 then insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Personne déconnectée', (select coalesce(nullif(entreprise, ''), nom) || ' (' || id || ')' from profils where id = p_profil)); end if;
  return n; end $$;

create or replace function public.personne_limiter(p_profil uuid, p_portee text, p_duree text, p_motif text, p_mdp text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare v text; fin timestamptz; r jsonb := '{}'; a jsonb; nom_m text; ou text; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_portee not in ('tout', 'boutique', 'tv', 'collaborations', 'messages', 'achats') or p_duree not in ('1', '7', '30', 'toujours') then raise exception 'Choix inconnu'; end if;
  if length(trim(coalesce(p_motif, ''))) < 5 then raise exception 'Écrivez la raison'; end if;
  select coalesce(nullif(entreprise, ''), nom) into nom_m from profils where id = p_profil and role <> 'fondateur'; if not found then raise exception 'Membre introuvable'; end if;
  if p_portee = 'tout' then v := verrou_ouvrir(p_mdp); if v <> 'ok' then return v; end if; end if;
  fin := case when p_duree <> 'toujours' then now() + (p_duree || ' days')::interval end;
  -- une limite plus récente remplace l'ancienne, sans perdre la liste de ce qui a été caché
  select retires into r from membres_limites where profil_id = p_profil and portee = p_portee and leve_le is null; r := coalesce(r, '{}');
  update membres_limites set leve_le = now() where profil_id = p_profil and portee = p_portee and leve_le is null;
  perform set_config('makciss.limite', '1', true);
  if p_portee in ('tout', 'boutique') then with u as (update produits set statut = 'retire' where vendeur_id = p_profil and statut = 'publie' returning id) select coalesce(jsonb_agg(id), '[]') into a from u; r := r || jsonb_build_object('produits', coalesce(r->'produits', '[]') || a); end if;
  if p_portee in ('tout', 'tv') then with u as (update videos set statut = 'retire' where auteur_id = p_profil and statut = 'publie' returning id) select coalesce(jsonb_agg(id), '[]') into a from u; r := r || jsonb_build_object('videos', coalesce(r->'videos', '[]') || a); end if;
  perform set_config('makciss.limite', '', true);
  insert into membres_limites (profil_id, portee, motif, jusqua, retires) values (p_profil, p_portee, left(trim(p_motif), 200), fin, r);
  if p_portee = 'tout' then
    delete from auth.sessions where user_id = p_profil; update auth.users set banned_until = coalesce(fin, '2999-01-01') where id = p_profil;
    if fin is null then insert into comptes_bannis (empreinte) select encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') from auth.users where id = p_profil and email is not null on conflict do nothing; end if; end if;
  ou := case p_portee when 'tout' then 'tout le site' when 'boutique' then 'votre boutique' when 'tv' then 'MAKCISS TV' when 'collaborations' then 'les collaborations' when 'messages' then 'les messages' else 'les achats' end;
  perform notifier(p_profil, 'compte', 'Accès limité : ' || ou, 'Raison : ' || left(trim(p_motif), 150) || case when fin is null then '. Sans date de fin.' else '. Jusqu’au ' || to_char(fin at time zone 'Europe/Madrid', 'DD/MM/YYYY') || '.' end || ' Vous pouvez nous écrire.', '#profil');
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', case when p_portee = 'tout' then 'Personne bannie' else 'Personne limitée' end, nom_m || ' (' || p_profil || ')', ou || ' · ' || case when fin is null then 'pour toujours' else p_duree || ' jour(s)' end);
  return 'ok'; end $$;

create or replace function public.personne_lever(p_limite bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare l membres_limites; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into l from membres_limites where id = p_limite and leve_le is null; if l.id is null then raise exception 'Limite déjà levée'; end if;
  if exists (select 1 from demandes_suppression where profil_id = l.profil_id and efface_le is not null) then raise exception 'Ce compte est effacé pour toujours'; end if;
  perform limite_finir(p_limite); perform notifier(l.profil_id, 'compte', 'Votre accès est rétabli', 'Vous pouvez de nouveau utiliser cette partie de MAKCISS CAPITAL.', '#profil');
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Limite levée', (select coalesce(nullif(entreprise, ''), nom) || ' (' || id || ')' from profils where id = l.profil_id)); end $$;

-- Supprimer pour toujours : bannir d'abord, puis passer par l'effacement habituel (il refuse si une commande ou un paiement est en cours)
create or replace function public.personne_supprimer(p_profil uuid, p_motif text, p_mdp text) returns text language plpgsql security definer set search_path to 'public' as $$
declare v text; begin
  v := personne_limiter(p_profil, 'tout', 'toujours', p_motif, p_mdp); if v <> 'ok' then return v; end if;
  perform enregistrer_suppression(p_profil); return 'ok'; end $$;

create or replace function public.personnes_connexions() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('visiteurs', (select count(distinct cle) from bouclier_compteur where cle like 'i:%' and minute > now() - interval '5 minutes'),
    'attaques', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'profil', b.profil_id, 'qui', coalesce(nullif(p.entreprise, ''), p.nom, 'Visiteur ' || regexp_replace(host(b.ip), '[0-9a-f]+$', '…')), 'motif', b.motif, 'fois', b.fois, 'le', b.cree_le, 'jusqua', b.jusqua, 'active', b.leve_le is null and b.jusqua > now()) order by b.cree_le desc), '[]')
      from (select * from bouclier_coupes order by cree_le desc limit 30) b left join profils p on p.id = b.profil_id),
    'personnes', (select coalesce(jsonb_agg(x order by (x->>'en_ligne')::boolean desc, x->>'vu' desc nulls last), '[]') from (select jsonb_build_object('id', p.id, 'moi', p.id = auth.uid(), 'nom', coalesce(nullif(p.entreprise, ''), nullif(p.nom, ''), 'Sans nom'), 'statut', p.statut, 'pays', p.pays,
      'metier', case when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte else p.role::text end,
      'en_ligne', exists (select 1 from bouclier_compteur c where c.cle = 'u:' || p.id and c.minute > now() - interval '5 minutes'),
      'vu', greatest((select max(greatest(s.updated_at, s.refreshed_at at time zone 'UTC')) from auth.sessions s where s.user_id = p.id), (select max(a.vu_le) from membres_appareils a where a.profil_id = p.id)),
      'connexions', (select count(*) from auth.sessions s where s.user_id = p.id), 'appareils', (select coalesce(jsonb_agg(distinct left(s.user_agent, 200)), '[]') from auth.sessions s where s.user_id = p.id),
      'limites', (select coalesce(jsonb_agg(l.portee), '[]') from membres_limites l where l.profil_id = p.id and l.leve_le is null and (l.jusqua is null or l.jusqua > now())),
      'attaques', (select count(*) from bouclier_coupes b where b.profil_id = p.id and b.leve_le is null and b.cree_le > now() - interval '90 days')) x
      from profils p where not exists (select 1 from demandes_suppression d where d.profil_id = p.id and d.efface_le is not null) order by p.cree_le desc limit 500) t)); end $$;

create or replace function public.personne_fiche(p_profil uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare att int; dt int; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if not exists (select 1 from profils where id = p_profil) then raise exception 'Membre introuvable'; end if;
  select count(*) into att from bouclier_coupes where profil_id = p_profil and leve_le is null and cree_le > now() - interval '90 days';
  select coalesce(sum(abs(points)), 0) into dt from membres_constats where profil_id = p_profil and statut = 'a_verifier';
  return (select jsonb_build_object('id', p.id, 'moi', p.id = auth.uid(), 'fondateur', p.role::text = 'fondateur', 'nom', coalesce(nullif(p.entreprise, ''), nullif(p.nom, ''), 'Sans nom'), 'email', u.email, 'statut', p.statut, 'pays', p.pays, 'inscrit', p.cree_le,
    'metier', case when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte else p.role::text end, 'double', exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
    'connexions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'appareil', left(s.user_agent, 200), 'adresse', regexp_replace(host(s.ip), '[0-9a-f]+$', '…'), 'debut', s.created_at, 'vu', greatest(s.updated_at, s.refreshed_at at time zone 'UTC'), 'ici', s.id::text = auth.jwt()->>'session_id') order by greatest(s.updated_at, s.refreshed_at at time zone 'UTC') desc), '[]') from auth.sessions s where s.user_id = p.id),
    'voisins', (select coalesce(jsonb_agg(distinct coalesce(nullif(q.entreprise, ''), q.nom)), '[]') from auth.sessions s join auth.sessions o on o.ip = s.ip and o.user_id <> s.user_id join profils q on q.id = o.user_id where s.user_id = p.id),
    'liens', jsonb_build_object('produits', (select count(*) from produits where vendeur_id = p.id and statut = 'publie'), 'ventes', (select count(*) from commandes where vendeur_id = p.id), 'achats', (select count(*) from commandes where client_id = p.id) + (select count(*) from reservations where client_id = p.id), 'livraisons', (select count(*) from commandes where livreur_id = p.id),
      'videos', (select count(*) from videos where auteur_id = p.id and statut = 'publie'), 'commentaires', (select count(*) from commentaires where auteur_id = p.id), 'abonnes', (select count(*) from tv_abonnements where auteur_id = p.id), 'abonnements', (select count(*) from tv_abonnements where abonne_id = p.id), 'messages', (select count(*) from messages where auteur_id = p.id),
      'collaborations', (select coalesce(jsonb_agg(jsonb_build_object('avec', coalesce(nullif(q.entreprise, ''), q.nom), 'quoi', x.quoi, 'etat', x.etat)), '[]') from (
        select case when v.auteur_id = p.id then c.invite_id else v.auteur_id end avec, 'Vidéo : ' || v.titre quoi, c.statut::text etat from tv_collaborations c join videos v on v.id = c.video_id where p.id in (v.auteur_id, c.invite_id)
        union all select case when o.auteur_id = p.id then k.createur_id else o.auteur_id end, 'Offre : ' || o.titre, k.statut from createurs_participations k join createurs_offres o on o.id = k.offre_id where p.id in (o.auteur_id, k.createur_id) limit 50) x join profils q on q.id = x.avec)),
    'limites', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'portee', l.portee, 'motif', l.motif, 'le', l.cree_le, 'jusqua', l.jusqua, 'active', l.leve_le is null and (l.jusqua is null or l.jusqua > now())) order by l.id desc), '[]') from membres_limites l where l.profil_id = p.id),
    'attaques', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'motif', b.motif, 'le', b.cree_le, 'jusqua', b.jusqua, 'active', b.leve_le is null and b.jusqua > now()) order by b.id desc), '[]') from bouclier_coupes b where b.profil_id = p.id),
    'constats', (select coalesce(jsonb_agg(jsonb_build_object('texte', k.texte, 'points', k.points, 'statut', k.statut, 'le', k.vu_le) order by k.vu_le desc), '[]') from membres_constats k where k.profil_id = p.id and k.statut <> 'ecarte'),
    'suppression', (select jsonb_build_object('prevue', d.prevue_le, 'faite', d.efface_le) from demandes_suppression d where d.profil_id = p.id), 'obstacles', obstacles_effacement(p.id),
    'conseil', case when att >= 3 then 'bannir' when att > 0 then 'couper' when dt >= 40 then 'verifier' else 'rien' end)
    from profils p left join auth.users u on u.id = p.id where p.id = p_profil); end $$;
do $$ declare f text; begin foreach f in array array['personne_deconnecter(uuid,uuid)', 'personne_limiter(uuid,text,text,text,text)', 'personne_lever(bigint)', 'personne_supprimer(uuid,text,text)', 'personnes_connexions()', 'personne_fiche(uuid)'] loop
  execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop; end $$;

-- La porte d'entrée : une connexion fermée par le fondateur s'arrête tout de suite, une personne bannie aussi
create or replace function public.bouclier_entree() returns void language plpgsql security definer set search_path to 'public' as $$
declare c jsonb; v inet; u uuid; s uuid; coupe boolean := false; dehors boolean := false; begin
  begin
    c := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if c->>'role' = 'service_role' then return; end if;
    v := bouclier_ip(); u := nullif(c->>'sub', '')::uuid; s := nullif(c->>'session_id', '')::uuid;
    select exists (select 1 from bouclier_coupes b where b.leve_le is null and b.jusqua > now() and (b.profil_id = u or (b.ip = v and not exists (select 1 from profils p where p.id = u and p.cree_le < b.cree_le)))) into coupe; -- un ancien membre sur le même réseau n'est pas puni pour un autre
    if not coupe and u is not null then coupe := limite_active(u, 'tout') is not null; end if;
    if coupe and u is not null and exists (select 1 from profils p where p.id = u and p.role = 'fondateur') then coupe := false; end if;
    if not coupe and s is not null then dehors := not exists (select 1 from auth.sessions x where x.id = s); end if;
    -- Un membre est compté par son compte, un inconnu par son adresse : des voisins sur le même réseau ne se gênent pas
    if not coupe and not dehors and (u is not null or v is not null) and current_setting('transaction_read_only') = 'off' then
      insert into bouclier_compteur as t (cle, minute) values (coalesce('u:' || u, 'i:' || v), date_trunc('minute', now())) on conflict (cle, minute) do update set n = t.n + 1;
    end if;
  exception when others then coupe := false; dehors := false; end;
  if coupe then raise sqlstate 'PT403' using message = 'Accès coupé par le bouclier MAKCISS', hint = 'BOUCLIER'; end if;
  if dehors then raise sqlstate 'PT401' using message = 'Connexion fermée. Reconnectez-vous.', hint = 'DECONNECTE'; end if; end $$;
