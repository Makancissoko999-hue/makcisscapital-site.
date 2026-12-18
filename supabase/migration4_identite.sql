-- ============ Migration 4 : vérification d'identité obligatoire ============
-- Tout nouveau compte (client, vendeur, livreur) commence « à vérifier ».
-- Il envoie : pays, type de pièce, photo recto (+ verso), selfie.
-- Les photos vont dans un coffre privé (bucket « identites ») : seul le propriétaire
-- et le fondateur peuvent les ouvrir. Le fondateur valide ou refuse avec un motif.
-- Tant que le compte n'est pas actif : pas de commande, pas de produit, pas de conversation.

create type public.statut_verification as enum ('en_attente', 'validee', 'refusee');

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid not null references public.profils(id) on delete cascade,
  pays text not null check (length(pays) between 2 and 80),
  type_document text not null check (type_document in ('passeport', 'carte_identite', 'permis', 'titre_sejour')),
  nom_document text not null check (length(nom_document) between 2 and 120),
  recto text not null,
  verso text,
  selfie text not null,
  statut public.statut_verification not null default 'en_attente',
  motif text,
  cree_le timestamptz not null default now(),
  traite_le timestamptz,
  traite_par uuid references public.profils(id)
);
create index on public.verifications (statut, cree_le);
create index on public.verifications (profil_id);
alter table public.verifications enable row level security;
revoke all on public.verifications from anon, authenticated;
grant select, insert on public.verifications to authenticated;

create policy "ma verification" on public.verifications for select to authenticated
  using (profil_id = auth.uid() or public.est_fondateur());
create policy "envoyer verification" on public.verifications for insert to authenticated
  with check (profil_id = auth.uid());

create or replace function public.preparer_verification() returns trigger
language plpgsql security definer set search_path = public as $$
declare dossier text;
begin
  if public.contexte_serveur() then return new; end if;
  new.profil_id := auth.uid();
  new.statut := 'en_attente'; new.motif := null; new.traite_le := null; new.traite_par := null; new.cree_le := now();
  dossier := auth.uid()::text || '/';
  if left(new.recto, length(dossier)) <> dossier or left(new.selfie, length(dossier)) <> dossier
     or (new.verso is not null and left(new.verso, length(dossier)) <> dossier) then
    raise exception 'Fichiers invalides';
  end if;
  if exists (select 1 from public.profils where id = auth.uid() and statut <> 'a_verifier') then
    raise exception 'Ce compte n''attend pas de vérification';
  end if;
  if exists (select 1 from public.verifications where profil_id = auth.uid() and statut = 'en_attente') then
    raise exception 'Une vérification est déjà en cours';
  end if;
  return new;
end $$;
create trigger avant_verification before insert on public.verifications
  for each row execute function public.preparer_verification();
revoke execute on function public.preparer_verification() from public, anon, authenticated;

-- Décision du fondateur : valider active le compte ; refuser le laisse « à vérifier » avec un motif.
create or replace function public.decider_verification(p_id uuid, p_valider boolean, p_motif text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v public.verifications;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  select * into v from public.verifications where id = p_id and statut = 'en_attente';
  if not found then raise exception 'Vérification introuvable ou déjà traitée'; end if;
  if not p_valider and coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez le motif du refus'; end if;
  update public.verifications set statut = case when p_valider then 'validee' else 'refusee' end::public.statut_verification,
    motif = case when p_valider then null else trim(p_motif) end, traite_le = now(), traite_par = auth.uid()
    where id = p_id;
  update public.profils set statut = case when p_valider then 'actif' else 'a_verifier' end::public.statut_compte
    where id = v.profil_id;
end $$;
revoke execute on function public.decider_verification(uuid, boolean, text) from public, anon;
grant execute on function public.decider_verification(uuid, boolean, text) to authenticated;

-- Coffre privé des pièces d'identité.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('identites', 'identites', false, 8388608, array['image/jpeg', 'image/png', 'image/webp']);
create policy "identite depot" on storage.objects for insert to authenticated with check (
  bucket_id = 'identites' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "identite lecture" on storage.objects for select to authenticated using (
  bucket_id = 'identites' and ((storage.foldername(name))[1] = auth.uid()::text or public.est_fondateur()));

-- Tout le monde commence « à vérifier » (le client aussi).
create or replace function public.nouveau_profil() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'client');
begin
  if r not in ('client', 'vendeur', 'livreur') then r := 'client'; end if;
  insert into public.profils (id, role, statut, nom, telephone, pays, ville, entreprise)
  values (new.id, r::public.role_utilisateur, 'a_verifier',
          coalesce(new.raw_user_meta_data->>'nom', ''), new.raw_user_meta_data->>'telephone',
          new.raw_user_meta_data->>'pays', new.raw_user_meta_data->>'ville', new.raw_user_meta_data->>'entreprise');
  return new;
end $$;

-- Ouvrir une conversation exige aussi un compte vérifié.
create or replace function public.ouvrir_conversation(p_produit uuid default null, p_commande uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare moi uuid := auth.uid(); autre uuid[]; c uuid; cmd public.commandes;
begin
  if moi is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from public.profils where id = moi and statut = 'actif') then
    raise exception 'Vérifiez d''abord votre identité';
  end if;
  if p_commande is not null then
    select * into cmd from public.commandes where id = p_commande;
    if not found or (not (moi = any (array_remove(array[cmd.client_id, cmd.vendeur_id, cmd.livreur_id], null))) and not public.est_fondateur()) then
      raise exception 'Accès refusé';
    end if;
    select id into c from public.conversations where commande_id = p_commande limit 1;
    autre := array_remove(array[cmd.client_id, cmd.vendeur_id, cmd.livreur_id], null);
  else
    select array[vendeur_id] into autre from public.produits where id = p_produit and statut = 'publie';
    if autre is null then raise exception 'Produit indisponible'; end if;
    select cv.id into c from public.conversations cv
      join public.participants a on a.conversation_id = cv.id and a.profil_id = moi
      join public.participants b on b.conversation_id = cv.id and b.profil_id = autre[1]
      where cv.produit_id = p_produit and cv.commande_id is null limit 1;
  end if;
  if c is null then
    insert into public.conversations (commande_id, produit_id) values (p_commande, p_produit) returning id into c;
  end if;
  insert into public.participants (conversation_id, profil_id)
    select c, x from unnest(array_append(autre, moi)) x on conflict do nothing;
  return c;
end $$;

-- Envoyer un message exige un compte actif.
drop policy "envoyer message" on public.messages;
create policy "envoyer message" on public.messages for insert to authenticated with check (
  public.dans_conversation(conversation_id) and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));

-- ============ Migration 5 : Académie privée (fondateur seulement ; les agents écriront avec auteur = 'agent') ============
create table public.prive_academie (
  id uuid primary key default gen_random_uuid(),
  theme text not null default 'Général' check (length(theme) between 1 and 60),
  titre text not null check (length(titre) between 2 and 200),
  contenu text not null check (length(contenu) between 1 and 20000),
  source text,
  auteur text not null default 'fondateur',
  cree_le timestamptz not null default now()
);
create index on public.prive_academie (theme, cree_le desc);
alter table public.prive_academie enable row level security;
revoke all on public.prive_academie from anon, authenticated;
grant select, insert, delete on public.prive_academie to authenticated;
create policy "fondateur lit academie" on public.prive_academie for select to authenticated using (public.est_fondateur());
create policy "fondateur ecrit academie" on public.prive_academie for insert to authenticated with check (public.est_fondateur() and auteur = 'fondateur');
create policy "fondateur supprime academie" on public.prive_academie for delete to authenticated using (public.est_fondateur());
