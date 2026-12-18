-- ============ Migration 6 : publicités, avis, signalements ============

-- ---------- Publicités des vendeurs (validées par le fondateur, affichées 30 jours) ----------
create table public.annonces (
  id uuid primary key default gen_random_uuid(),
  vendeur_id uuid not null references public.profils(id) on delete cascade,
  produit_id uuid references public.produits(id) on delete set null,
  titre text not null check (char_length(titre) between 3 and 80),
  texte text not null default '' check (char_length(texte) <= 200),
  image text not null,
  statut public.statut_produit not null default 'en_verification',
  fin_le timestamptz,
  vendeur_affiche text not null default '',
  cree_le timestamptz not null default now()
);
create index on public.annonces (statut, fin_le);
alter table public.annonces enable row level security;
grant select on public.annonces to anon;
grant select, insert, update, delete on public.annonces to authenticated;
create policy "annonces visibles" on public.annonces for select using (
  (statut = 'publie' and fin_le > now()) or vendeur_id = auth.uid() or public.est_fondateur());
create policy "vendeur cree annonce" on public.annonces for insert to authenticated with check (
  vendeur_id = auth.uid() and exists (select 1 from public.profils where id = auth.uid() and role = 'vendeur' and statut = 'actif'));
create policy "modifier annonce" on public.annonces for update to authenticated using (vendeur_id = auth.uid() or public.est_fondateur());
create policy "supprimer annonce" on public.annonces for delete to authenticated using (vendeur_id = auth.uid() or public.est_fondateur());

create or replace function public.proteger_annonce() returns trigger
language plpgsql security definer set search_path = public as $$
declare pr public.profils;
begin
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then new.statut := 'en_verification'; new.fin_le := null;
    elsif new.statut = 'publie' and old.statut <> 'publie' then raise exception 'La publication est validée par le fondateur';
    elsif (new.titre, new.texte, new.image, new.produit_id) is distinct from (old.titre, old.texte, old.image, old.produit_id) then
      new.statut := 'en_verification';
    end if;
    if tg_op = 'UPDATE' then new.fin_le := old.fin_le; new.vendeur_id := old.vendeur_id; end if;
  end if;
  if new.produit_id is not null and not exists (select 1 from public.produits where id = new.produit_id and vendeur_id = new.vendeur_id) then
    raise exception 'Ce produit ne vous appartient pas';
  end if;
  if new.statut = 'publie' and (tg_op = 'INSERT' or old.statut <> 'publie') then new.fin_le := now() + interval '30 days'; end if;
  select * into pr from public.profils where id = new.vendeur_id;
  new.vendeur_affiche := coalesce(nullif(pr.entreprise, ''), pr.nom, '');
  return new;
end $$;
create trigger proteger_annonce before insert or update on public.annonces for each row execute function public.proteger_annonce();
revoke execute on function public.proteger_annonce() from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('publicites', 'publicites', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']);
create policy "publicites lisibles" on storage.objects for select using (bucket_id = 'publicites');
create policy "vendeur depose publicite" on storage.objects for insert to authenticated with check (
  bucket_id = 'publicites' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "vendeur supprime publicite" on storage.objects for delete to authenticated using (
  bucket_id = 'publicites' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Avis : seulement le client, après une livraison réelle, une fois par commande ----------
create table public.avis (
  id uuid primary key default gen_random_uuid(),
  commande_id uuid not null unique references public.commandes(id) on delete cascade,
  client_id uuid not null references public.profils(id) on delete cascade,
  vendeur_id uuid not null references public.profils(id) on delete cascade,
  note smallint not null check (note between 1 and 5),
  commentaire text not null default '' check (char_length(commentaire) <= 500),
  cree_le timestamptz not null default now()
);
create index on public.avis (vendeur_id);
alter table public.avis enable row level security;
grant select, insert on public.avis to authenticated;
create policy "avis lisibles" on public.avis for select to authenticated using (
  client_id = auth.uid() or vendeur_id = auth.uid() or public.est_fondateur());
create policy "client donne avis" on public.avis for insert to authenticated with check (client_id = auth.uid());

alter table public.produits add column vendeur_note numeric(2,1), add column vendeur_nb_avis integer not null default 0;

create or replace function public.preparer_avis() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.commandes;
begin
  select * into c from public.commandes where id = new.commande_id;
  if not found or c.client_id <> auth.uid() or c.statut <> 'livree' then
    raise exception 'Vous pouvez noter seulement une commande livrée qui est à vous';
  end if;
  new.client_id := c.client_id; new.vendeur_id := c.vendeur_id; new.cree_le := now();
  return new;
end $$;
create trigger preparer_avis before insert on public.avis for each row execute function public.preparer_avis();

-- La note affichée est toujours recalculée depuis les avis : personne ne peut l'écrire à la main.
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
  select round(avg(note)::numeric, 1), count(*) into new.vendeur_note, new.vendeur_nb_avis from public.avis where vendeur_id = new.vendeur_id;
  if tg_op = 'INSERT' or (new.titre, new.description, new.prix, new.photos, new.statut) is distinct from (old.titre, old.description, old.prix, old.photos, old.statut) then
    new.modifie_le := now();
  end if;
  return new;
end $$;

create or replace function public.avis_recu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.produits set vendeur_id = vendeur_id where vendeur_id = new.vendeur_id;
  return new;
end $$;
create trigger avis_recu after insert on public.avis for each row execute function public.avis_recu();
revoke execute on function public.preparer_avis(), public.avis_recu(), public.proteger_produit() from public, anon, authenticated;

-- ---------- Signalements (arnaque, faux produit, comportement) ----------
create table public.signalements (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid not null references public.profils(id) on delete cascade,
  cible_profil uuid references public.profils(id) on delete cascade,
  cible_produit uuid references public.produits(id) on delete cascade,
  motif text not null check (motif in ('arnaque', 'faux_produit', 'comportement', 'autre')),
  details text not null default '' check (char_length(details) <= 1000),
  statut text not null default 'ouvert' check (statut in ('ouvert', 'traite')),
  cree_le timestamptz not null default now(),
  check (cible_profil is not null or cible_produit is not null)
);
create index on public.signalements (statut, cree_le);
alter table public.signalements enable row level security;
grant select, insert, update on public.signalements to authenticated;
create policy "mes signalements" on public.signalements for select to authenticated using (auteur_id = auth.uid() or public.est_fondateur());
create policy "signaler" on public.signalements for insert to authenticated with check (
  auteur_id = auth.uid() and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));
create policy "traiter signalement" on public.signalements for update to authenticated using (public.est_fondateur());

create or replace function public.preparer_signalement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.auteur_id := auth.uid(); new.statut := 'ouvert'; new.cree_le := now();
    if new.cible_produit is not null and new.cible_profil is null then
      select vendeur_id into new.cible_profil from public.produits where id = new.cible_produit;
    end if;
    if new.cible_profil = auth.uid() then raise exception 'Vous ne pouvez pas vous signaler vous-même'; end if;
  end if;
  return new;
end $$;
create trigger preparer_signalement before insert on public.signalements for each row execute function public.preparer_signalement();
revoke execute on function public.preparer_signalement() from public, anon, authenticated;
