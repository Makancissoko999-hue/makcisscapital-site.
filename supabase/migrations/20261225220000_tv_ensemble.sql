-- MAKCISS TV : un @nom par membre, republier, mentionner, publier à deux.
alter table public.tv_reglages add column if not exists mentions text not null default 'tous' check (mentions in ('tous', 'abonnes', 'personne')),
  -- Le lieu est caché tant que le membre ne choisit pas de l'afficher ; le métier d'un acheteur aussi
  add column if not exists lieu text not null default 'rien' check (lieu in ('rien', 'pays', 'ville')), add column if not exists montrer_metier boolean;

create table if not exists public.tv_pseudos (
  profil_id uuid primary key references public.profils(id) on delete cascade,
  pseudo text not null unique check (pseudo ~ '^[a-z0-9][a-z0-9_.]{1,22}[a-z0-9]$'),
  le timestamptz not null default now());
create table if not exists public.tv_republications (
  profil_id uuid not null references public.profils(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  le timestamptz not null default now(), primary key (profil_id, video_id));
create index if not exists tv_republications_video on public.tv_republications (video_id);
create table if not exists public.tv_collaborations (
  video_id uuid not null references public.videos(id) on delete cascade,
  invite_id uuid not null references public.profils(id) on delete cascade,
  statut text not null default 'invite' check (statut in ('invite', 'accepte', 'refuse')),
  le timestamptz not null default now(), primary key (video_id, invite_id));
create index if not exists tv_collaborations_invite on public.tv_collaborations (invite_id);
alter table public.tv_pseudos enable row level security; alter table public.tv_republications enable row level security; alter table public.tv_collaborations enable row level security;
revoke all on public.tv_pseudos, public.tv_republications, public.tv_collaborations from anon, authenticated;
grant select on public.tv_republications, public.tv_collaborations to authenticated;
drop policy if exists tv_republications_voir on public.tv_republications;
create policy tv_republications_voir on public.tv_republications for select to authenticated using (profil_id = (select auth.uid()) or public.tv_auteur_actif(profil_id));
drop policy if exists tv_collaborations_voir on public.tv_collaborations;
create policy tv_collaborations_voir on public.tv_collaborations for select to authenticated using (statut = 'accepte' or invite_id = (select auth.uid()) or exists (select 1 from public.videos v where v.id = video_id and v.auteur_id = (select auth.uid())));

-- a peut-il mentionner ou inviter b ? Comptes actifs, aucun blocage, et le réglage choisi par b
create or replace function public.tv_joignable(a uuid, b uuid) returns boolean language sql stable security definer set search_path to 'public'
as $$ select a <> b and public.tv_auteur_actif(a) and public.tv_auteur_actif(b)
  and not exists (select 1 from public.blocages_membres where (bloqueur_id = a and bloque_id = b) or (bloqueur_id = b and bloque_id = a))
  and case coalesce((select mentions from public.tv_reglages where profil_id = b), 'tous') when 'tous' then true when 'personne' then false
      else exists (select 1 from public.tv_abonnements where abonne_id = a and auteur_id = b) end $$;
revoke all on function public.tv_joignable(uuid, uuid) from public, anon, authenticated;

create or replace function public.tv_pseudo_choisir(p_pseudo text) returns text language plpgsql security definer set search_path to 'public'
as $$ declare v text := lower(btrim(coalesce(p_pseudo, ''), ' @')); ancien public.tv_pseudos; begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if v !~ '^[a-z0-9][a-z0-9_.]{1,22}[a-z0-9]$' then raise exception 'Le @nom fait 3 à 24 caractères : lettres sans accent, chiffres, point ou tiret bas'; end if;
  if not public.est_fondateur() and v ~ '(makciss|admin|support|assistance|officiel|fondateur|moderat)' then raise exception 'Ce @nom est réservé'; end if;
  select * into ancien from public.tv_pseudos where profil_id = auth.uid();
  if ancien.pseudo = v then return v; end if;
  if ancien.le > now() - interval '7 days' then raise exception 'Vous pouvez changer de @nom une fois par semaine'; end if;
  begin insert into public.tv_pseudos (profil_id, pseudo) values (auth.uid(), v) on conflict (profil_id) do update set pseudo = excluded.pseudo, le = now();
  exception when unique_violation then raise exception 'Ce @nom est déjà pris'; end;
  return v; end $$;
revoke all on function public.tv_pseudo_choisir(text) from public, anon; grant execute on function public.tv_pseudo_choisir(text) to authenticated;

create or replace function public.tv_pseudo_id(p_pseudo text) returns uuid language sql stable security definer set search_path to 'public'
as $$ select t.profil_id from public.tv_pseudos t where t.pseudo = lower(p_pseudo) and public.tv_auteur_actif(t.profil_id) and auth.uid() is not null $$;
revoke all on function public.tv_pseudo_id(text) from public, anon; grant execute on function public.tv_pseudo_id(text) to authenticated;

-- Chercher un membre : seulement ceux qui ont choisi un @nom et qui acceptent d'être joints
create or replace function public.tv_chercher(p_q text) returns json language sql stable security definer set search_path to 'public'
as $$ select coalesce(json_agg(x), '[]') from (select t.profil_id id, t.pseudo, coalesce(nullif(p.entreprise, ''), p.nom, 'Membre') nom, p.photo from public.tv_pseudos t join public.profils p on p.id = t.profil_id
    where length(btrim(p_q, ' @')) >= 2 and (starts_with(t.pseudo, lower(btrim(p_q, ' @'))) or strpos(lower(coalesce(nullif(p.entreprise, ''), p.nom, '')), lower(btrim(p_q, ' @'))) > 0)
      and public.tv_joignable(auth.uid(), t.profil_id) order by starts_with(t.pseudo, lower(btrim(p_q, ' @'))) desc, t.pseudo limit 8) x $$;
revoke all on function public.tv_chercher(text) from public, anon; grant execute on function public.tv_chercher(text) to authenticated;

-- Mes listes : les gens que je suis, et mes abonnés. Personne d'autre ne les voit.
create or replace function public.tv_mes_liens(p_sens text) returns json language sql stable security definer set search_path to 'public'
as $$ select coalesce(json_agg(x order by x.le desc), '[]') from (select p.id, coalesce(nullif(p.entreprise, ''), p.nom, 'Membre') nom, t.pseudo, p.photo, a.le
    from public.tv_abonnements a join public.profils p on p.id = case when p_sens = 'suivis' then a.auteur_id else a.abonne_id end left join public.tv_pseudos t on t.profil_id = p.id
    where (case when p_sens = 'suivis' then a.abonne_id else a.auteur_id end) = auth.uid() and p.statut = 'actif' order by a.le desc limit 500) x $$;
revoke all on function public.tv_mes_liens(text) from public, anon; grant execute on function public.tv_mes_liens(text) to authenticated;

create or replace function public.tv_republier(p_video uuid, p_oui boolean) returns integer language plpgsql security definer set search_path to 'public'
as $$ declare v public.videos; n int; moi uuid := auth.uid(); begin
  if moi is null or not public.tv_auteur_actif(moi) then raise exception 'Votre compte doit être actif'; end if;
  if p_oui then
    select * into v from public.videos where id = p_video and statut = 'publie' and public.tv_auteur_actif(auteur_id);
    if v.id is null then raise exception 'Vidéo indisponible'; end if;
    if v.auteur_id = moi then raise exception 'C’est déjà votre vidéo'; end if;
    if exists (select 1 from public.blocages_membres where (bloqueur_id = moi and bloque_id = v.auteur_id) or (bloqueur_id = v.auteur_id and bloque_id = moi)) then raise exception 'Vidéo indisponible'; end if;
    if (select count(*) from public.tv_republications where profil_id = moi and le > now() - interval '1 day') >= 50 then raise exception 'Limite atteinte : 50 vidéos republiées par jour'; end if;
    insert into public.tv_republications (profil_id, video_id) values (moi, p_video) on conflict do nothing;
    if found and not exists (select 1 from public.notifications where profil_id = v.auteur_id and type = 'video' and lien = '#tv/' || moi and titre = 'Votre vidéo est republiée' and cree_le > now() - interval '1 day') then
      perform public.notifier(v.auteur_id, 'video', 'Votre vidéo est republiée', (select coalesce(nullif(entreprise, ''), nom, 'Un membre') from public.profils where id = moi) || ' : ' || left(v.titre, 90), '#tv/' || moi); end if;
  else delete from public.tv_republications where profil_id = moi and video_id = p_video; end if;
  select count(*) into n from public.tv_republications where video_id = p_video; return n; end $$;
revoke all on function public.tv_republier(uuid, boolean) from public, anon; grant execute on function public.tv_republier(uuid, boolean) to authenticated;

create or replace function public.tv_inviter(p_video uuid, p_profil uuid) returns void language plpgsql security definer set search_path to 'public'
as $$ declare v public.videos; begin
  select * into v from public.videos where id = p_video and auteur_id = auth.uid(); if v.id is null then raise exception 'Cette vidéo n’est pas à vous'; end if;
  if not public.tv_joignable(auth.uid(), p_profil) then raise exception 'Ce membre n’accepte pas les invitations'; end if;
  if (select count(*) from public.tv_collaborations where video_id = p_video) >= 3 then raise exception 'Trois invitations au maximum par vidéo'; end if;
  insert into public.tv_collaborations (video_id, invite_id) values (p_video, p_profil) on conflict do nothing;
  if found then perform public.notifier(p_profil, 'invitation', 'Invitation à collaborer', v.auteur_affiche || ' vous propose d’afficher sa vidéo sur votre profil : ' || left(v.titre, 90), '#profil/collaborations'); end if; end $$;
revoke all on function public.tv_inviter(uuid, uuid) from public, anon; grant execute on function public.tv_inviter(uuid, uuid) to authenticated;

create or replace function public.tv_repondre(p_video uuid, p_oui boolean) returns void language plpgsql security definer set search_path to 'public'
as $$ declare v public.videos; begin
  if not public.tv_auteur_actif(auth.uid()) then raise exception 'Votre compte doit être actif'; end if;
  update public.tv_collaborations set statut = case when p_oui then 'accepte' else 'refuse' end where video_id = p_video and invite_id = auth.uid();
  if not found then raise exception 'Invitation introuvable'; end if;
  select * into v from public.videos where id = p_video;
  if p_oui then perform public.notifier(v.auteur_id, 'invitation', 'Collaboration acceptée', (select coalesce(nullif(entreprise, ''), nom, 'Un membre') from public.profils where id = auth.uid()) || ' : ' || left(v.titre, 90), '#tv/' || v.auteur_id || '/' || v.id); end if; end $$;
revoke all on function public.tv_repondre(uuid, boolean) from public, anon; grant execute on function public.tv_repondre(uuid, boolean) to authenticated;

-- L'auteur retire une invitation ou une collaboration de sa vidéo
create or replace function public.tv_retirer_collab(p_video uuid, p_profil uuid) returns void language sql security definer set search_path to 'public'
as $$ delete from public.tv_collaborations c using public.videos v where c.video_id = p_video and c.invite_id = p_profil and v.id = c.video_id and v.auteur_id = auth.uid() $$;
revoke all on function public.tv_retirer_collab(uuid, uuid) from public, anon; grant execute on function public.tv_retirer_collab(uuid, uuid) to authenticated;

create or replace function public.tv_mes_invitations() returns json language sql stable security definer set search_path to 'public'
as $$ select coalesce(json_agg(x order by x.le desc), '[]') from (select c.video_id, c.statut, c.le, v.titre, v.chemin, v.auteur_id, v.auteur_affiche from public.tv_collaborations c join public.videos v on v.id = c.video_id
    where c.invite_id = auth.uid() and c.statut <> 'refuse' and v.statut <> 'retire' and public.tv_auteur_actif(v.auteur_id) order by c.le desc limit 100) x $$;
revoke all on function public.tv_mes_invitations() from public, anon; grant execute on function public.tv_mes_invitations() to authenticated;

-- Ce qui s'affiche avec chaque vidéo : les noms des deux, les republications
create or replace function public.tv_infos(p_ids uuid[]) returns json language sql stable security definer set search_path to 'public'
as $$ select coalesce(json_object_agg(v.id, json_build_object(
    'duos', (select coalesce(json_agg(json_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), p.nom, 'Membre'))), '[]') from public.tv_collaborations c join public.profils p on p.id = c.invite_id where c.video_id = v.id and c.statut = 'accepte' and p.statut = 'actif'),
    'nb', (select count(*) from public.tv_republications r where r.video_id = v.id),
    'moi', exists (select 1 from public.tv_republications r where r.video_id = v.id and r.profil_id = auth.uid()),
    'par', (select coalesce(nullif(p.entreprise, ''), p.nom, 'Membre') from public.tv_republications r join public.tv_abonnements a on a.auteur_id = r.profil_id and a.abonne_id = auth.uid() join public.profils p on p.id = r.profil_id and p.statut = 'actif' where r.video_id = v.id order by r.le desc limit 1))), '{}')
  from public.videos v where v.id = any (p_ids[1:200]) and auth.uid() is not null and ((v.statut = 'publie' and public.tv_auteur_actif(v.auteur_id)) or v.auteur_id = auth.uid()) $$;
revoke all on function public.tv_infos(uuid[]) from public, anon; grant execute on function public.tv_infos(uuid[]) to authenticated;

-- Une mention prévient la personne, une seule fois par vidéo ou par commentaire, cinq personnes au plus
create or replace function public.tv_prevenir_mentions(p_auteur uuid, p_texte text, p_titre text, p_lien text) returns void language plpgsql security definer set search_path to 'public'
as $$ declare m record; begin
  for m in select t.profil_id from public.tv_pseudos t where t.pseudo in (select distinct rtrim(lower(x[1]), '.') from regexp_matches(coalesce(p_texte, ''), '(?:^|[^A-Za-z0-9_.@])@([A-Za-z0-9_.]{3,24})', 'g') x) limit 5 loop
    if public.tv_joignable(p_auteur, m.profil_id) and not exists (select 1 from public.notifications where profil_id = m.profil_id and titre = left(p_titre, 120) and lien = p_lien) then perform public.notifier(m.profil_id, 'invitation', p_titre, p_texte, p_lien); end if;
  end loop; end $$;
revoke all on function public.tv_prevenir_mentions(uuid, text, text, text) from public, anon, authenticated;
create or replace function public.tv_mentions() returns trigger language plpgsql security definer set search_path to 'public'
as $$ begin
  if tg_table_name = 'videos' then
    if new.statut = 'publie' then perform public.tv_prevenir_mentions(new.auteur_id, new.titre || ' ' || coalesce(new.legende, ''), new.auteur_affiche || ' vous mentionne', '#tv/' || new.auteur_id || '/' || new.id); end if;
  elsif new.video_id is not null then
    perform public.tv_prevenir_mentions(new.auteur_id, new.texte, new.auteur_affiche || ' vous mentionne en commentaire', (select '#tv/' || auteur_id || '/' || id from public.videos where id = new.video_id)); end if;
  return new; end $$;
revoke all on function public.tv_mentions() from public, anon, authenticated;
drop trigger if exists tv_mentions on public.videos; create trigger tv_mentions after insert or update of statut on public.videos for each row execute function public.tv_mentions();
drop trigger if exists tv_mentions on public.commentaires; create trigger tv_mentions after insert on public.commentaires for each row execute function public.tv_mentions();

create or replace function public.tv_createur(p_id uuid) returns json language sql stable security definer set search_path to 'public'
as $$ select json_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), p.nom, 'Membre'), 'pseudo', (select t.pseudo from public.tv_pseudos t where t.profil_id = p.id), 'bio', p.bio, 'photo', p.photo,
    'lieu', case g.lieu when 'pays' then nullif(p.pays, '') when 'ville' then nullif(concat_ws(', ', nullif(p.ville, ''), nullif(p.pays, '')), '') end,
    'boutique', p.role::text = 'vendeur',
    'metier', case when not coalesce(g.montrer_metier, p.role::text <> 'client') then null when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte::text else p.role::text end,
    'abonnes', (select count(*) from public.tv_abonnements a join public.profils x on x.id = a.abonne_id and x.statut = 'actif' where a.auteur_id = p.id),
    'suivis', (select count(*) from public.tv_abonnements a join public.profils x on x.id = a.auteur_id and x.statut = 'actif' where a.abonne_id = p.id),
    'jaime', (select coalesce(sum(v.nb_jaime), 0) from public.videos v where v.auteur_id = p.id and v.statut = 'publie'),
    'suivi', exists (select 1 from public.tv_abonnements a where a.abonne_id = auth.uid() and a.auteur_id = p.id))
  from public.profils p left join public.tv_reglages g on g.profil_id = p.id where p.id = p_id and (p.statut = 'actif' or p.id = auth.uid()) and auth.uid() is not null $$;
