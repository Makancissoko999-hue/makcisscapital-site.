-- MAKCISS TV pour tous : chaque membre a sa page de vidéos et ses abonnés.
create table if not exists public.tv_abonnements (
  abonne_id uuid not null references public.profils(id) on delete cascade,
  auteur_id uuid not null references public.profils(id) on delete cascade,
  le timestamptz not null default now(),
  primary key (abonne_id, auteur_id), check (abonne_id <> auteur_id));
create index if not exists tv_abonnements_auteur on public.tv_abonnements (auteur_id);
alter table public.tv_abonnements enable row level security;
revoke all on public.tv_abonnements from anon, authenticated;
grant select on public.tv_abonnements to authenticated;
drop policy if exists tv_abonnements_soi on public.tv_abonnements;
create policy tv_abonnements_soi on public.tv_abonnements for select to authenticated using (abonne_id = (select auth.uid()));

-- Les vidéos d'un compte suspendu disparaissent, et reviennent s'il est réactivé
create or replace function public.tv_auteur_actif(p_id uuid) returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.profils where id = p_id and statut = 'actif') $$;
revoke all on function public.tv_auteur_actif(uuid) from public; grant execute on function public.tv_auteur_actif(uuid) to anon, authenticated;
drop policy if exists videos_voir on public.videos;
create policy videos_voir on public.videos for select using ((statut = 'publie' and public.tv_auteur_actif(auteur_id)) or auteur_id = auth.uid() or public.est_fondateur());

create or replace function public.tv_suivre(p_id uuid, p_oui boolean) returns integer language plpgsql security definer set search_path to 'public'
as $$ declare n int;
begin
  if auth.uid() is null or not public.tv_auteur_actif(auth.uid()) then raise exception 'Votre compte doit être actif'; end if;
  if p_oui then
    if p_id = auth.uid() then raise exception 'Vous ne pouvez pas vous abonner à vous-même'; end if;
    if not public.tv_auteur_actif(p_id) then raise exception 'Ce membre n’est plus là'; end if;
    if exists (select 1 from public.blocages_membres where (bloque_id = auth.uid() and bloqueur_id = p_id) or (bloque_id = p_id and bloqueur_id = auth.uid())) then raise exception 'Abonnement impossible'; end if;
    if (select count(*) from public.tv_abonnements where abonne_id = auth.uid() and le > now() - interval '1 day') >= 200 then raise exception 'Limite atteinte : 200 abonnements par jour'; end if;
    insert into public.tv_abonnements (abonne_id, auteur_id) values (auth.uid(), p_id) on conflict do nothing;
  else delete from public.tv_abonnements where abonne_id = auth.uid() and auteur_id = p_id; end if;
  select count(*) into n from public.tv_abonnements where auteur_id = p_id; return n;
end $$;
revoke all on function public.tv_suivre(uuid, boolean) from public, anon; grant execute on function public.tv_suivre(uuid, boolean) to authenticated;

-- La page publique d'un membre : jamais son email, son téléphone ni la liste de ses abonnés
create or replace function public.tv_createur(p_id uuid) returns json language sql stable security definer set search_path to 'public'
as $$ select json_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), p.nom, 'Membre'), 'bio', p.bio, 'photo', p.photo, 'pays', p.pays,
    'metier', case when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte::text else p.role::text end,
    'abonnes', (select count(*) from public.tv_abonnements a where a.auteur_id = p.id),
    'suivis', (select count(*) from public.tv_abonnements a where a.abonne_id = p.id),
    'jaime', (select coalesce(sum(v.nb_jaime), 0) from public.videos v where v.auteur_id = p.id and v.statut = 'publie'),
    'suivi', exists (select 1 from public.tv_abonnements a where a.abonne_id = auth.uid() and a.auteur_id = p.id))
  from public.profils p where p.id = p_id and (p.statut = 'actif' or p.id = auth.uid()) and auth.uid() is not null $$;
revoke all on function public.tv_createur(uuid) from public, anon; grant execute on function public.tv_createur(uuid) to authenticated;

-- Les abonnés sont prévenus dans l'application, une fois par vidéo publiée. Aucun email.
create or replace function public.tv_prevenir_abonnes() returns trigger language plpgsql security definer set search_path to 'public'
as $$ begin
  if new.statut = 'publie' and (tg_op = 'INSERT' or old.statut <> 'publie')
     and not exists (select 1 from public.notifications where type = 'video' and lien = '#tv/' || new.auteur_id and titre = left(new.auteur_affiche || ' : nouvelle vidéo', 120) and corps = left(new.titre, 240)) then
    insert into public.notifications (profil_id, type, titre, corps, lien)
    select a.abonne_id, 'video', left(new.auteur_affiche || ' : nouvelle vidéo', 120), left(new.titre, 240), '#tv/' || new.auteur_id from public.tv_abonnements a where a.auteur_id = new.auteur_id;
  end if; return new;
end $$;
revoke all on function public.tv_prevenir_abonnes() from public, anon, authenticated;
drop trigger if exists tv_prevenir on public.videos;
create trigger tv_prevenir after insert or update of statut on public.videos for each row execute function public.tv_prevenir_abonnes();
