-- MAKCISS TV : répondre, aimer un commentaire, enregistrer, envoyer une vidéo à un membre, et voir son activité.
alter table public.commentaires add column if not exists reponse_a uuid references public.commentaires(id) on delete cascade;
alter table public.tv_ia_commentaires add column if not exists reponse_a uuid references public.tv_ia_commentaires(id) on delete cascade;
create index if not exists commentaires_reponse_idx on public.commentaires(reponse_a) where reponse_a is not null;
create index if not exists tv_ia_commentaires_reponse_idx on public.tv_ia_commentaires(reponse_a) where reponse_a is not null;

create table if not exists public.tv_commentaires_jaime (commentaire_id uuid not null, profil_id uuid not null references public.profils(id) on delete cascade, le timestamptz not null default now(), primary key (commentaire_id, profil_id));
create index if not exists tv_commentaires_jaime_profil_idx on public.tv_commentaires_jaime(profil_id);
create table if not exists public.tv_enregistrements (profil_id uuid not null references public.profils(id) on delete cascade, cible text not null check (cible ~ '^(son:)?[a-z0-9-]{8,130}$'), le timestamptz not null default now(), primary key (profil_id, cible));
create index if not exists tv_enregistrements_cible_idx on public.tv_enregistrements(cible);
create table if not exists public.tv_envois (de uuid not null references public.profils(id) on delete cascade, a uuid not null references public.profils(id) on delete cascade, video text not null check (video ~ '^[a-z0-9-]{8,130}$'), titre text not null, le timestamptz not null default now(), primary key (de, a, video));
create index if not exists tv_envois_a_idx on public.tv_envois(a, le desc);
alter table public.tv_commentaires_jaime enable row level security; alter table public.tv_enregistrements enable row level security; alter table public.tv_envois enable row level security;
revoke all on public.tv_commentaires_jaime, public.tv_enregistrements, public.tv_envois from anon, authenticated;
-- Ce que je garde ne regarde que moi : personne d'autre ne le lit, seul le nombre est public
drop policy if exists tv_enregistrements_moi on public.tv_enregistrements;
create policy tv_enregistrements_moi on public.tv_enregistrements for select to authenticated using (profil_id = (select auth.uid()));
grant select on public.tv_enregistrements to authenticated;
drop policy if exists personne on public.tv_commentaires_jaime; create policy personne on public.tv_commentaires_jaime for all to authenticated using (false);
drop policy if exists personne on public.tv_envois; create policy personne on public.tv_envois for all to authenticated using (false);

-- Deux membres dont l'un a bloqué l'autre ne se voient pas
create or replace function public.tv_bloques(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path to 'public' as
$$ select exists (select 1 from blocages_membres where (bloqueur_id = p_a and bloque_id = p_b) or (bloqueur_id = p_b and bloque_id = p_a)) $$;

-- Une réponse reste sous la même vidéo, sur un seul niveau, et prévient la personne à qui l'on répond
create or replace function public.tv_reponse_controle() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare p_auteur uuid; p_video text; p_parent uuid; a uuid; l text; begin
  if new.reponse_a is null then return new; end if;
  if tg_table_name = 'commentaires' then select auteur_id, video_id::text, reponse_a into p_auteur, p_video, p_parent from commentaires where id = new.reponse_a;
  else select auteur_id, video_id, reponse_a into p_auteur, p_video, p_parent from tv_ia_commentaires where id = new.reponse_a; end if;
  if p_auteur is null or p_video is distinct from new.video_id::text then raise exception 'Ce commentaire n’est plus là'; end if;
  if tv_bloques(new.auteur_id, p_auteur) then raise exception 'Réponse impossible'; end if;
  if p_parent is not null then new.reponse_a := p_parent; end if;
  if tg_table_name = 'commentaires' then select auteur_id into a from videos where id::text = p_video; l := '#tv/' || a || '/' || p_video; else l := '#tv'; end if;
  if p_auteur <> new.auteur_id and p_auteur is distinct from a then perform notifier(p_auteur, 'video', new.auteur_affiche || ' a répondu à votre commentaire', left(new.texte, 120), l); end if;
  return new; end $$;
drop trigger if exists z_reponse on public.commentaires; create trigger z_reponse before insert on public.commentaires for each row execute function public.tv_reponse_controle();
drop trigger if exists z_reponse on public.tv_ia_commentaires; create trigger z_reponse before insert on public.tv_ia_commentaires for each row execute function public.tv_reponse_controle();
create or replace function public.tv_commentaire_efface() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin delete from tv_commentaires_jaime where commentaire_id = old.id; return null; end $$;
drop trigger if exists z_efface on public.commentaires; create trigger z_efface after delete on public.commentaires for each row execute function public.tv_commentaire_efface();
drop trigger if exists z_efface on public.tv_ia_commentaires; create trigger z_efface after delete on public.tv_ia_commentaires for each row execute function public.tv_commentaire_efface();

create or replace function public.tv_commentaires(p_video text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); a uuid; r jsonb; begin
  if moi is null then raise exception 'Connexion requise'; end if;
  if p_video ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then
    select auteur_id into a from videos where id = p_video::uuid and ((statut = 'publie' and tv_auteur_actif(auteur_id)) or auteur_id = moi or est_fondateur());
    if a is null then return '[]'; end if;
  else select profil_id into a from tv_pseudos where pseudo = 'makcisscapital'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.cree_le desc), '[]') into r from (
    select c.id, c.auteur_id, c.texte, c.cree_le, c.reponse_a, coalesce(nullif(p.entreprise, ''), nullif(split_part(coalesce(p.nom, ''), ' ', 1), ''), 'Membre') nom, p.photo, c.auteur_id = a createur, p.role::text = 'fondateur' maison,
      (select count(*) from tv_commentaires_jaime j where j.commentaire_id = c.id) jaime, exists (select 1 from tv_commentaires_jaime j where j.commentaire_id = c.id and j.profil_id = moi) moi
    from (select id, auteur_id, texte, cree_le, reponse_a from commentaires where video_id::text = p_video union all select id, auteur_id, texte, cree_le, reponse_a from tv_ia_commentaires where video_id = p_video) c
    join profils p on p.id = c.auteur_id and p.statut = 'actif' where not tv_bloques(moi, c.auteur_id) order by c.cree_le desc limit 300) x;
  return r; end $$;

create or replace function public.tv_commentaire_aimer(p_id uuid, p_oui boolean) returns integer language plpgsql security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); a uuid; m text; n int; begin
  if moi is null or not tv_auteur_actif(moi) then raise exception 'Votre compte doit être actif'; end if;
  m := limite_active(moi, 'tv'); if m is not null then raise exception 'MAKCISS a limité votre accès ici. Raison : %', m; end if;
  if p_oui then
    select auteur_id into a from (select c.id, c.auteur_id from commentaires c join videos v on v.id = c.video_id and v.statut = 'publie' union all select id, auteur_id from tv_ia_commentaires) c where c.id = p_id;
    if a is null or tv_bloques(moi, a) then raise exception 'Ce commentaire n’est plus là'; end if;
    if (select count(*) from tv_commentaires_jaime where profil_id = moi and le > now() - interval '1 day') >= 300 then raise exception 'Limite atteinte pour aujourd’hui'; end if;
    insert into tv_commentaires_jaime (commentaire_id, profil_id) values (p_id, moi) on conflict do nothing;
  else delete from tv_commentaires_jaime where commentaire_id = p_id and profil_id = moi; end if;
  select count(*) into n from tv_commentaires_jaime where commentaire_id = p_id; return n; end $$;

create or replace function public.tv_enregistrer(p_cible text, p_oui boolean) returns integer language plpgsql security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); n int; begin
  if moi is null or not exists (select 1 from profils where id = moi and statut::text <> 'suspendu') then raise exception 'Connexion requise'; end if;
  if p_oui then
    if p_cible ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' and not exists (select 1 from videos where id::text = p_cible and statut = 'publie') then raise exception 'Vidéo indisponible'; end if;
    if p_cible like 'son:%' and not exists (select 1 from sons where 'son:' || id = p_cible and statut = 'publie' and public) then raise exception 'Son indisponible'; end if;
    if p_cible !~ '^((son:)?[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}|(journal|produit|affilie|maison|guide|pro)-[a-z0-9-]{2,120})$' then raise exception 'Vidéo indisponible'; end if;
    if (select count(*) from tv_enregistrements where profil_id = moi) >= 1000 then raise exception 'Limite atteinte : 1000 enregistrements'; end if;
    insert into tv_enregistrements (profil_id, cible) values (moi, p_cible) on conflict do nothing;
  else delete from tv_enregistrements where profil_id = moi and cible = p_cible; end if;
  select count(*) into n from tv_enregistrements where cible = p_cible; return n; end $$;
create or replace function public.tv_enregistres(p_cibles text[]) returns jsonb language sql stable security definer set search_path to 'public' as
$$ select coalesce(jsonb_object_agg(cible, jsonb_build_object('nb', nb, 'moi', moi)), '{}') from (select cible, count(*) nb, bool_or(profil_id = auth.uid()) moi from tv_enregistrements where cible = any (p_cibles[1:500]) and auth.uid() is not null group by cible) x $$;

-- Envoyer une vidéo : seulement entre membres liés (l'un suit l'autre), 30 par jour, jamais deux fois la même
create or replace function public.tv_envoyer(p_a uuid, p_video text, p_titre text) returns void language plpgsql security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); m text; t text := left(btrim(p_titre), 120); au uuid; begin
  if moi is null or not tv_auteur_actif(moi) then raise exception 'Votre compte doit être actif'; end if;
  m := limite_active(moi, 'tv'); if m is not null then raise exception 'MAKCISS a limité votre accès ici. Raison : %', m; end if;
  if p_a = moi or not tv_auteur_actif(p_a) or tv_bloques(moi, p_a) or not exists (select 1 from tv_abonnements where (abonne_id = moi and auteur_id = p_a) or (abonne_id = p_a and auteur_id = moi)) then raise exception 'Envoi impossible à ce membre'; end if;
  if p_video ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then select titre, auteur_id into t, au from videos where id::text = p_video and statut = 'publie' and tv_auteur_actif(auteur_id); if t is null then raise exception 'Vidéo indisponible'; end if;
  elsif p_video !~ '^(journal|produit|affilie|maison|guide|pro)-[a-z0-9-]{2,120}$' then raise exception 'Vidéo indisponible'; else t := 'MAKCISS TV'; end if;
  if (select count(*) from tv_envois where de = moi and le > now() - interval '1 day') >= 30 then raise exception 'Limite atteinte : 30 envois par jour'; end if;
  insert into tv_envois (de, a, video, titre) values (moi, p_a, p_video, t) on conflict do nothing;
  if found then perform notifier(p_a, 'video', (select left(coalesce(nullif(entreprise, ''), nullif(split_part(coalesce(nom, ''), ' ', 1), ''), 'Un membre'), 60) from profils where id = moi) || ' vous envoie une vidéo', t, case when au is null then '#tv/v-' || p_video else '#tv/' || au || '/' || p_video end); end if; end $$;

-- Mon activité : qui a fait quoi, sur mes vidéos et mes commentaires
create or replace function public.tv_activite() returns jsonb language sql stable security definer set search_path to 'public' as $$
  with moi as (select auth.uid() id), maison as (select exists (select 1 from tv_pseudos t, moi where t.pseudo = 'makcisscapital' and t.profil_id = moi.id) oui),
  mescomm as (select c.id, c.video_id::text video, c.texte from commentaires c, moi where c.auteur_id = moi.id and c.video_id is not null union all select c.id, c.video_id, c.texte from tv_ia_commentaires c, moi where c.auteur_id = moi.id),
  tout as (
    select 'jaime' genre, j.profil_id qui, null::text texte, v.id::text video, null::uuid comm, j.cree_le le from videos_jaime j join videos v on v.id = j.video_id, moi where v.auteur_id = moi.id
    union all select 'jaime', j.profil_id, null, j.video_id, null, j.cree_le from tv_ia_jaime j, maison where maison.oui
    union all select 'jaime_comm', j.profil_id, m.texte, m.video, m.id, j.le from tv_commentaires_jaime j join mescomm m on m.id = j.commentaire_id
    union all select 'reponse', c.auteur_id, c.texte, c.video_id::text, c.id, c.cree_le from commentaires c join mescomm m on m.id = c.reponse_a
    union all select 'reponse', c.auteur_id, c.texte, c.video_id, c.id, c.cree_le from tv_ia_commentaires c join mescomm m on m.id = c.reponse_a
    union all select 'commentaire', c.auteur_id, c.texte, c.video_id::text, c.id, c.cree_le from commentaires c join videos v on v.id = c.video_id, moi where v.auteur_id = moi.id and (c.reponse_a is null or c.reponse_a not in (select id from mescomm))
    union all select 'commentaire', c.auteur_id, c.texte, c.video_id, c.id, c.cree_le from tv_ia_commentaires c, maison where maison.oui and (c.reponse_a is null or c.reponse_a not in (select id from mescomm))
    union all select 'republie', r.profil_id, null, v.id::text, null, r.le from tv_republications r join videos v on v.id = r.video_id, moi where v.auteur_id = moi.id
    union all select 'envoi', e.de, e.titre, e.video, null, e.le from tv_envois e, moi where e.a = moi.id)
  select coalesce(jsonb_agg(to_jsonb(x) order by x.le desc), '[]') from (select t.genre, t.texte, t.video, t.comm, exists (select 1 from tv_commentaires_jaime j where j.commentaire_id = t.comm and j.profil_id = moi.id) aime, t.le, p.id qui, coalesce(nullif(p.entreprise, ''), nullif(split_part(coalesce(p.nom, ''), ' ', 1), ''), 'Membre') nom, p.photo, p.role::text = 'fondateur' maison, v.titre, v.chemin, v.auteur_id auteur
    from tout t join moi on moi.id is not null and t.qui <> moi.id join profils p on p.id = t.qui and p.statut = 'actif' left join videos v on v.id::text = t.video where not tv_bloques(moi.id, t.qui) order by t.le desc limit 200) x $$;

revoke all on function public.tv_bloques(uuid, uuid), public.tv_reponse_controle(), public.tv_commentaire_efface(), public.tv_commentaires(text), public.tv_commentaire_aimer(uuid, boolean), public.tv_enregistrer(text, boolean), public.tv_enregistres(text[]), public.tv_envoyer(uuid, text, text), public.tv_activite() from public, anon, authenticated;
grant execute on function public.tv_commentaires(text), public.tv_commentaire_aimer(uuid, boolean), public.tv_enregistrer(text, boolean), public.tv_enregistres(text[]), public.tv_envoyer(uuid, text, text), public.tv_activite() to authenticated;
