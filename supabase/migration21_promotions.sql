-- Migration 21 : promotions (prix barré) encadrées, sans repasser par la vérification.
-- Seulement une BAISSE de 5 à 70 %, pour 1 à 30 jours ; l'ancien prix revient tout seul.
alter table public.produits add column if not exists prix_barre numeric(14,2);
alter table public.produits add column if not exists promo_fin timestamptz;
create index if not exists produits_promo on public.produits (promo_fin) where prix_barre is not null;

create or replace function public.proteger_produit() returns trigger
language plpgsql security definer set search_path = public as $$
declare pr public.profils;
begin
  if current_setting('makciss.promo', true) = '1' then
    new.modifie_le := now(); return new;
  end if;
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then new.statut := 'en_verification'; new.prix_barre := null; new.promo_fin := null;
    elsif new.statut = 'publie' and old.statut <> 'publie' then
      raise exception 'La publication est validée par le fondateur';
    else
      -- La promotion ne se modifie que par lancer_promo / arreter_promo
      new.prix_barre := old.prix_barre; new.promo_fin := old.promo_fin;
      if old.statut = 'publie' and new.statut = 'publie'
        and (new.titre, new.description, new.prix, new.photos) is distinct from (old.titre, old.description, old.prix, old.photos) then
        new.statut := 'en_verification';
      end if;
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

create or replace function public.lancer_promo(p_produit uuid, p_nouveau_prix numeric, p_jours integer) returns void
language plpgsql security definer set search_path = public as $$
declare p public.produits; base numeric;
begin
  select * into p from public.produits where id = p_produit;
  if p.id is null or p.vendeur_id <> auth.uid() then raise exception 'Ce produit ne vous appartient pas'; end if;
  if p.statut <> 'publie' then raise exception 'Le produit doit être publié pour être en promotion'; end if;
  if p_jours not between 1 and 30 then raise exception 'Une promotion dure de 1 à 30 jours'; end if;
  base := coalesce(p.prix_barre, p.prix);
  if p_nouveau_prix > base * 0.95 then raise exception 'La promotion doit baisser le prix d’au moins 5 %%'; end if;
  if p_nouveau_prix < base * 0.30 then raise exception 'Baisse trop forte : 70 %% maximum'; end if;
  perform set_config('makciss.promo', '1', true);
  update public.produits set prix_barre = base, prix = round(p_nouveau_prix, 2), promo_fin = now() + make_interval(days => p_jours) where id = p_produit;
  perform set_config('makciss.promo', '', true);
end $$;
revoke execute on function public.lancer_promo(uuid, numeric, integer) from public, anon;
grant execute on function public.lancer_promo(uuid, numeric, integer) to authenticated;

create or replace function public.arreter_promo(p_produit uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.produits where id = p_produit and (vendeur_id = auth.uid() or public.est_fondateur())) then raise exception 'Ce produit ne vous appartient pas'; end if;
  perform set_config('makciss.promo', '1', true);
  update public.produits set prix = prix_barre, prix_barre = null, promo_fin = null where id = p_produit and prix_barre is not null;
  perform set_config('makciss.promo', '', true);
end $$;
revoke execute on function public.arreter_promo(uuid) from public, anon;
grant execute on function public.arreter_promo(uuid) to authenticated;

-- Fin automatique des promotions
create or replace function public.finir_promos() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform set_config('makciss.promo', '1', true);
  update public.produits set prix = prix_barre, prix_barre = null, promo_fin = null where prix_barre is not null and promo_fin < now();
  get diagnostics n = row_count;
  perform set_config('makciss.promo', '', true);
  return n;
end $$;
revoke execute on function public.finir_promos() from public, anon, authenticated;
select cron.unschedule('finir-promos') where exists (select 1 from cron.job where jobname = 'finir-promos');
select cron.schedule('finir-promos', '3 * * * *', 'select public.finir_promos()');
