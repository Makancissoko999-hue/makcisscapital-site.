-- MAKCISS CAPITAL — schéma de l'application (Supabase / PostgreSQL)
-- Principe : chacun ne voit que sa face. Les règles sont appliquées par la base
-- (Row Level Security), pas seulement par l'interface.
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run.

-- ============ Rôles ============
create type public.role_utilisateur as enum ('client', 'vendeur', 'livreur', 'fondateur');
create type public.statut_compte as enum ('actif', 'a_verifier', 'suspendu');
create type public.statut_produit as enum ('brouillon', 'en_verification', 'publie', 'retire');
create type public.statut_commande as enum ('nouvelle', 'acceptee', 'refusee', 'en_livraison', 'livree', 'annulee');

create table public.profils (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.role_utilisateur not null default 'client',
  statut public.statut_compte not null default 'actif',
  nom text not null default '',
  telephone text,
  pays text,
  ville text,
  entreprise text,
  cree_le timestamptz not null default now()
);

-- Le fondateur est désigné à la main dans la base, jamais par l'application.
create or replace function public.est_fondateur() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profils where id = auth.uid() and role = 'fondateur' and statut = 'actif');
$$;

-- Vrai quand la requête vient du serveur (éditeur SQL, agents) et non d'un utilisateur de l'application.
-- Les visiteurs non connectés n'ont aucun droit d'écriture grâce aux règles RLS.
create or replace function public.contexte_serveur() returns boolean
language sql stable as $$ select auth.uid() is null $$;

create or replace function public.mon_role() returns public.role_utilisateur
language sql stable security definer set search_path = public as $$
  select role from public.profils where id = auth.uid();
$$;

-- Création automatique du profil à l'inscription. Rôle choisi : client, vendeur ou livreur.
-- Vendeurs et livreurs commencent « à vérifier » : le fondateur les active.
create or replace function public.nouveau_profil() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'client');
begin
  if r not in ('client', 'vendeur', 'livreur') then r := 'client'; end if;
  insert into public.profils (id, role, statut, nom, telephone, pays, ville, entreprise)
  values (new.id, r::public.role_utilisateur,
          case when r = 'client' then 'actif' else 'a_verifier' end::public.statut_compte,
          coalesce(new.raw_user_meta_data->>'nom', ''), new.raw_user_meta_data->>'telephone',
          new.raw_user_meta_data->>'pays', new.raw_user_meta_data->>'ville', new.raw_user_meta_data->>'entreprise');
  return new;
end $$;
create trigger a_l_inscription after insert on auth.users for each row execute function public.nouveau_profil();

-- Un utilisateur ne peut pas changer lui-même son rôle ni son statut.
create or replace function public.proteger_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.contexte_serveur() and not public.est_fondateur() and (new.role <> old.role or new.statut <> old.statut) then
    raise exception 'Seul le fondateur peut changer un rôle ou un statut';
  end if;
  return new;
end $$;
create trigger proteger_profil before update on public.profils for each row execute function public.proteger_profil();

-- ============ Produits ============
create table public.produits (
  id uuid primary key default gen_random_uuid(),
  vendeur_id uuid not null references public.profils(id) on delete cascade,
  titre text not null check (char_length(titre) between 3 and 140),
  description text not null default '',
  categorie text not null,
  prix numeric(12,2) not null check (prix >= 0),
  devise text not null default 'EUR',
  unite text not null default 'pièce',
  stock_disponible integer check (stock_disponible >= 0),
  pays_livraison text[] not null default '{}',
  photos text[] not null default '{}',
  statut public.statut_produit not null default 'en_verification',
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index on public.produits (statut, categorie);

-- Un vendeur ne publie pas lui-même : le fondateur valide.
create or replace function public.proteger_produit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then new.statut := 'en_verification';
    elsif new.statut = 'publie' and old.statut <> 'publie' then
      raise exception 'La publication est validée par le fondateur';
    elsif old.statut = 'publie' and new.statut = 'publie'
      and (new.titre, new.description, new.prix, new.photos) is distinct from (old.titre, old.description, old.prix, old.photos) then
      new.statut := 'en_verification';
    end if;
  end if;
  new.modifie_le := now();
  return new;
end $$;
create trigger proteger_produit before insert or update on public.produits for each row execute function public.proteger_produit();

-- ============ Commandes et livraisons ============
create table public.commandes (
  id uuid primary key default gen_random_uuid(),
  numero text unique not null default ('MK-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 5))),
  client_id uuid not null references public.profils(id),
  vendeur_id uuid not null references public.profils(id),
  produit_id uuid not null references public.produits(id),
  quantite integer not null check (quantite > 0),
  prix_unitaire numeric(12,2) not null,
  devise text not null,
  adresse_livraison text not null,
  telephone_livraison text,
  note text,
  statut public.statut_commande not null default 'nouvelle',
  livreur_id uuid references public.profils(id),
  preuve_livraison text,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index on public.commandes (client_id);
create index on public.commandes (vendeur_id);
create index on public.commandes (livreur_id);

-- Le prix et le vendeur viennent du produit publié, jamais du navigateur.
create or replace function public.preparer_commande() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.produits;
begin
  select * into p from public.produits where id = new.produit_id and statut = 'publie';
  if not found then raise exception 'Produit indisponible'; end if;
  new.client_id := auth.uid();
  new.vendeur_id := p.vendeur_id;
  new.prix_unitaire := p.prix;
  new.devise := p.devise;
  new.statut := 'nouvelle';
  new.livreur_id := null;
  return new;
end $$;
create trigger preparer_commande before insert on public.commandes for each row execute function public.preparer_commande();

-- Qui peut faire avancer une commande, et vers quel état.
create or replace function public.avancer_commande() returns trigger
language plpgsql security definer set search_path = public as $$
declare moi uuid := auth.uid();
begin
  if public.contexte_serveur() or public.est_fondateur() then new.modifie_le := now(); return new; end if;
  if (new.client_id, new.vendeur_id, new.produit_id, new.quantite, new.prix_unitaire, new.devise)
     is distinct from (old.client_id, old.vendeur_id, old.produit_id, old.quantite, old.prix_unitaire, old.devise) then
    raise exception 'Ces champs ne peuvent pas être modifiés';
  end if;
  if new.livreur_id is distinct from old.livreur_id then
    raise exception 'Le livreur est attribué par le fondateur';
  end if;
  if new.statut <> old.statut then
    if moi = old.client_id and old.statut = 'nouvelle' and new.statut = 'annulee' then null;
    elsif moi = old.vendeur_id and old.statut = 'nouvelle' and new.statut in ('acceptee', 'refusee') then null;
    elsif moi = old.livreur_id and old.statut = 'acceptee' and new.statut = 'en_livraison' then null;
    elsif moi = old.livreur_id and old.statut = 'en_livraison' and new.statut = 'livree' then
      if coalesce(new.preuve_livraison, '') = '' then raise exception 'Photo de preuve obligatoire'; end if;
    else raise exception 'Changement d''état non autorisé';
    end if;
  end if;
  new.modifie_le := now();
  return new;
end $$;
create trigger avancer_commande before update on public.commandes for each row execute function public.avancer_commande();

-- ============ Messagerie ============
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  commande_id uuid references public.commandes(id) on delete set null,
  produit_id uuid references public.produits(id) on delete set null,
  cree_le timestamptz not null default now(),
  dernier_message_le timestamptz not null default now()
);
create table public.participants (
  conversation_id uuid references public.conversations(id) on delete cascade,
  profil_id uuid references public.profils(id) on delete cascade,
  lu_le timestamptz,
  primary key (conversation_id, profil_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  auteur_id uuid not null references public.profils(id),
  type text not null default 'texte' check (type in ('texte', 'photo', 'document', 'vocal', 'appel')),
  contenu text not null default '',
  fichier text,
  nom_fichier text,
  envoye_le timestamptz not null default now()
);
create index on public.messages (conversation_id, envoye_le);

create or replace function public.dans_conversation(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.participants where conversation_id = c and profil_id = auth.uid());
$$;

-- Ouvre (ou retrouve) la conversation entre moi et un vendeur, à propos d'un produit publié,
-- ou entre les parties d'une commande. Impossible d'écrire à n'importe qui.
create or replace function public.ouvrir_conversation(p_produit uuid default null, p_commande uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare moi uuid := auth.uid(); autre uuid[]; c uuid; cmd public.commandes;
begin
  if moi is null then raise exception 'Connexion requise'; end if;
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

create or replace function public.message_envoye() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.auteur_id := auth.uid();
  update public.conversations set dernier_message_le = now() where id = new.conversation_id;
  return new;
end $$;
create trigger message_envoye before insert on public.messages for each row execute function public.message_envoye();

-- ============ Espace privé du fondateur ============
create table public.prive_radar (
  id text primary key,
  zone text not null,
  titre text not null,
  acheteur text,
  pays text,
  categorie text,
  publie date,
  date_limite date,
  lien text not null,
  releve_le timestamptz not null default now()
);
create table public.prive_actualites (
  lien text primary key,
  titre text not null,
  source text not null,
  publie timestamptz,
  releve_le timestamptz not null default now()
);
create table public.prive_agents (
  nom text primary key,
  statut text not null,
  resultat text,
  dernier_succes timestamptz,
  dernier_passage timestamptz
);

-- ============ Règles d'accès (RLS) ============
alter table public.profils enable row level security;
alter table public.produits enable row level security;
alter table public.commandes enable row level security;
alter table public.conversations enable row level security;
alter table public.participants enable row level security;
alter table public.messages enable row level security;
alter table public.prive_radar enable row level security;
alter table public.prive_actualites enable row level security;
alter table public.prive_agents enable row level security;

-- Profils : je vois le mien ; je vois le nom et l'entreprise des personnes avec qui j'ai une commande ou une conversation.
create policy "mon profil" on public.profils for select using (id = auth.uid() or public.est_fondateur());
create policy "mes contacts" on public.profils for select using (
  exists (select 1 from public.participants a join public.participants b on a.conversation_id = b.conversation_id
          where a.profil_id = auth.uid() and b.profil_id = profils.id)
  or exists (select 1 from public.commandes c where auth.uid() in (c.client_id, c.vendeur_id, c.livreur_id)
             and profils.id in (c.client_id, c.vendeur_id, c.livreur_id))
  or exists (select 1 from public.produits p where p.vendeur_id = profils.id and p.statut = 'publie'));
create policy "modifier mon profil" on public.profils for update using (id = auth.uid() or public.est_fondateur());

-- Produits : tout le monde voit les produits publiés ; le vendeur voit et gère les siens.
create policy "catalogue public" on public.produits for select using (statut = 'publie' or vendeur_id = auth.uid() or public.est_fondateur());
create policy "vendeur ajoute" on public.produits for insert with check (
  vendeur_id = auth.uid() and exists (select 1 from public.profils where id = auth.uid() and role = 'vendeur' and statut = 'actif'));
create policy "vendeur modifie" on public.produits for update using (vendeur_id = auth.uid() or public.est_fondateur());
create policy "vendeur retire" on public.produits for delete using (vendeur_id = auth.uid() or public.est_fondateur());

-- Commandes : chacun voit seulement les siennes.
create policy "mes commandes" on public.commandes for select using (
  auth.uid() in (client_id, vendeur_id, livreur_id) or public.est_fondateur());
create policy "client commande" on public.commandes for insert with check (
  auth.uid() is not null and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));
create policy "faire avancer" on public.commandes for update using (
  auth.uid() in (client_id, vendeur_id, livreur_id) or public.est_fondateur());

-- Messagerie : seulement les participants.
create policy "mes conversations" on public.conversations for select using (public.dans_conversation(id) or public.est_fondateur());
create policy "participants visibles" on public.participants for select using (public.dans_conversation(conversation_id) or public.est_fondateur());
create policy "marquer lu" on public.participants for update using (profil_id = auth.uid());
create policy "lire messages" on public.messages for select using (public.dans_conversation(conversation_id) or public.est_fondateur());
create policy "envoyer message" on public.messages for insert with check (public.dans_conversation(conversation_id));

-- Espace privé : le fondateur seulement. Les agents écrivent avec la clé serveur (hors RLS).
create policy "fondateur radar" on public.prive_radar for select using (public.est_fondateur());
create policy "fondateur actualites" on public.prive_actualites for select using (public.est_fondateur());
create policy "fondateur agents" on public.prive_agents for select using (public.est_fondateur());

-- ============ Temps réel ============
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.commandes;

-- ============ Fichiers (photos, documents, vocaux) ============
insert into storage.buckets (id, name, public, file_size_limit)
values ('produits', 'produits', true, 8388608),
       ('messages', 'messages', false, 26214400),
       ('preuves', 'preuves', false, 8388608)
on conflict (id) do nothing;

-- Photos produits : lisibles par tous, déposées par le vendeur dans son dossier.
create policy "photos produits lisibles" on storage.objects for select using (bucket_id = 'produits');
create policy "vendeur depose photos" on storage.objects for insert with check (
  bucket_id = 'produits' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "vendeur supprime photos" on storage.objects for delete using (
  bucket_id = 'produits' and (storage.foldername(name))[1] = auth.uid()::text);
-- Fichiers de messagerie : dossier = conversation ; seuls ses participants y accèdent.
create policy "fichiers conversation lecture" on storage.objects for select using (
  bucket_id = 'messages' and public.dans_conversation(((storage.foldername(name))[1])::uuid));
create policy "fichiers conversation envoi" on storage.objects for insert with check (
  bucket_id = 'messages' and public.dans_conversation(((storage.foldername(name))[1])::uuid));
-- Preuves de livraison : dossier = commande ; livreur, client, vendeur et fondateur.
create policy "preuves lecture" on storage.objects for select using (
  bucket_id = 'preuves' and exists (select 1 from public.commandes c where c.id::text = (storage.foldername(name))[1]
    and (auth.uid() in (c.client_id, c.vendeur_id, c.livreur_id) or public.est_fondateur())));
create policy "preuves envoi" on storage.objects for insert with check (
  bucket_id = 'preuves' and exists (select 1 from public.commandes c where c.id::text = (storage.foldername(name))[1]
    and auth.uid() = c.livreur_id));

-- ============ Droits d'accès de l'API (les règles RLS ci-dessus filtrent ensuite les lignes) ============
grant usage on schema public to anon, authenticated, service_role;
grant select on public.produits to anon;
grant select, insert, update, delete on public.profils, public.produits, public.commandes,
  public.conversations, public.participants, public.messages to authenticated;
grant select on public.prive_radar, public.prive_actualites, public.prive_agents to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.ouvrir_conversation(uuid, uuid), public.est_fondateur(), public.mon_role(),
  public.dans_conversation(uuid) to authenticated;

-- ============ Migration 2 : durcissement des fonctions ============
alter function public.contexte_serveur() set search_path = public;
revoke execute on function public.avancer_commande(), public.message_envoye(), public.nouveau_profil(),
  public.preparer_commande(), public.proteger_produit(), public.proteger_profil()
  from public, anon, authenticated;
revoke execute on function public.ouvrir_conversation(uuid, uuid), public.mon_role() from public, anon;
grant execute on function public.ouvrir_conversation(uuid, uuid), public.mon_role() to authenticated;
grant execute on function public.est_fondateur(), public.dans_conversation(uuid), public.contexte_serveur() to anon, authenticated;

-- ============ Migration 3 : fiches vendeurs protégées ============
revoke all on all tables in schema public from anon, authenticated;
grant select on public.produits to anon;
grant select, insert, update, delete on public.profils, public.produits, public.commandes,
  public.conversations, public.participants, public.messages to authenticated;
grant select on public.prive_radar, public.prive_actualites, public.prive_agents to authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter table public.produits add column vendeur_affiche text not null default '', add column vendeur_pays text;
create or replace function public.proteger_produit() returns trigger
language plpgsql security definer set search_path = public as $$
declare pr public.profils;
begin
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then new.statut := 'en_verification';
    elsif new.statut = 'publie' and old.statut <> 'publie' then
      raise exception 'La publication est validée par le fondateur';
    elsif old.statut = 'publie' and new.statut = 'publie'
      and (new.titre, new.description, new.prix, new.photos) is distinct from (old.titre, old.description, old.prix, old.photos) then
      new.statut := 'en_verification';
    end if;
  end if;
  select * into pr from public.profils where id = new.vendeur_id;
  new.vendeur_affiche := coalesce(nullif(pr.entreprise, ''), pr.nom, '');
  new.vendeur_pays := pr.pays;
  new.modifie_le := now();
  return new;
end $$;
revoke execute on function public.proteger_produit() from public, anon, authenticated;
drop policy "mes contacts" on public.profils;
create policy "mes contacts" on public.profils for select to authenticated using (
  exists (select 1 from public.participants a join public.participants b on a.conversation_id = b.conversation_id
          where a.profil_id = auth.uid() and b.profil_id = profils.id)
  or exists (select 1 from public.commandes c where auth.uid() in (c.client_id, c.vendeur_id, c.livreur_id)
             and profils.id in (c.client_id, c.vendeur_id, c.livreur_id)));
