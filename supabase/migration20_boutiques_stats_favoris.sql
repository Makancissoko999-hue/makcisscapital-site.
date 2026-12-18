-- Migration 20 : pages produit et boutiques publiques, vues comptées, statistiques vendeur, favoris.
create table if not exists public.produits_vues (
  produit_id uuid not null references public.produits(id) on delete cascade,
  jour date not null default current_date,
  nb integer not null default 0,
  primary key (produit_id, jour)
);
alter table public.produits_vues enable row level security;
drop policy if exists vues_vendeur on public.produits_vues;
create policy vues_vendeur on public.produits_vues for select to authenticated using (
  public.est_fondateur() or exists (select 1 from public.produits p where p.id = produit_id and p.vendeur_id = auth.uid()));
grant select on public.produits_vues to authenticated;

-- Une vue de plus (visiteur ou membre), seulement pour un produit publié
create or replace function public.produit_vue(p_id uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.produits_vues (produit_id, jour, nb)
  select id, current_date, 1 from public.produits where id = p_id and statut = 'publie'
  on conflict (produit_id, jour) do update set nb = produits_vues.nb + 1;
$$;
grant execute on function public.produit_vue(uuid) to anon, authenticated;

-- Favoris (♥) : chacun ne voit que les siens
create table if not exists public.favoris (
  profil_id uuid not null references public.profils(id) on delete cascade,
  produit_id uuid not null references public.produits(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (profil_id, produit_id)
);
alter table public.favoris enable row level security;
drop policy if exists favoris_soi on public.favoris;
create policy favoris_soi on public.favoris for all to authenticated using (profil_id = auth.uid()) with check (profil_id = auth.uid());
grant select, insert, delete on public.favoris to authenticated;
-- Tableau de bord du vendeur
create or replace function public.stats_vendeur() returns table (produits_publies bigint, vues_30j bigint, vues_7j bigint, commandes bigint, livrees bigint, en_cours bigint, ventes text, note numeric, nb_avis integer, favoris bigint)
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from public.produits where vendeur_id = auth.uid() and statut = 'publie'),
    (select coalesce(sum(v.nb), 0) from public.produits_vues v join public.produits p on p.id = v.produit_id where p.vendeur_id = auth.uid() and v.jour > current_date - 30),
    (select coalesce(sum(v.nb), 0) from public.produits_vues v join public.produits p on p.id = v.produit_id where p.vendeur_id = auth.uid() and v.jour > current_date - 7),
    (select count(*) from public.commandes where vendeur_id = auth.uid()),
    (select count(*) from public.commandes where vendeur_id = auth.uid() and statut = 'livree'),
    (select count(*) from public.commandes where vendeur_id = auth.uid() and statut in ('nouvelle', 'acceptee', 'en_livraison')),
    (select string_agg(to_char(s, 'FM999G999G999G990D00') || ' ' || devise, ' + ') from (select devise, sum(prix_unitaire * quantite) s from public.commandes where vendeur_id = auth.uid() and statut = 'livree' group by devise) x),
    (select max(vendeur_note) from public.produits where vendeur_id = auth.uid()),
    (select max(vendeur_nb_avis) from public.produits where vendeur_id = auth.uid()),
    (select count(*) from public.favoris f join public.produits p on p.id = f.produit_id where p.vendeur_id = auth.uid());
$$;

revoke execute on function public.stats_vendeur() from public, anon;
grant execute on function public.stats_vendeur() to authenticated;
