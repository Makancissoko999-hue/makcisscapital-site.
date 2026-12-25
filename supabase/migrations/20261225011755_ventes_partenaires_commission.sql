-- Ventes partenaires : commission estimée -> confirmée -> encaissée.
--
-- Avant : la commission était calculée avec partenaires_vente.commission_pct (0 % pour
-- tous les partenaires actifs), puis verrouillée par montants_figes. Un zéro était définitif.
--
-- Après :
--   commission_estimee  calculée à la déclaration, puis figée (NULL = inconnue, jamais 0 par défaut)
--   commission          égale à l'estimation, remplacée une seule fois par le montant confirmé
--   confirmee_le        date de confirmation par le partenaire
--   paye_le             date d'encaissement, impossible sans confirmation
-- Les fonctions de revenus existantes lisent « commission where paye_le is not null » :
-- elles ne comptent donc que des montants confirmés et encaissés, sans être modifiées.

begin;

alter table public.ventes_partenaires
  add column produit_id uuid references public.produits_partenaires(id),
  add column commission_estimee numeric(14,2),
  add column confirmee_le timestamptz,
  alter column commission drop not null;

alter table public.ventes_partenaires
  add constraint ventes_partenaires_commission_positive check (commission >= 0),
  add constraint ventes_partenaires_confirmation check (confirmee_le is null or commission is not null),
  add constraint ventes_partenaires_encaissement check (paye_le is null or confirmee_le is not null),
  add constraint ventes_partenaires_statut_paye check ((statut = 'payee') = (paye_le is not null));

create index ventes_partenaires_produit_idx on public.ventes_partenaires (produit_id);

-- Une commande du partenaire ne se déclare qu'une fois
create unique index ventes_partenaires_reference_unique
  on public.ventes_partenaires (partenaire_id, lower(reference));

create or replace function public.vente_partenaire_calcul()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare pct numeric; taux numeric; proprietaire uuid;
begin
  new.reference := nullif(btrim(new.reference), '');
  if new.reference is null then
    raise exception 'Notez la référence de la commande chez le partenaire';
  end if;

  if new.produit_id is not null then
    select p.partenaire_id, v.commission / nullif(p.prix, 0)
      into proprietaire, taux
      from public.produits_partenaires p
      left join public.vitrine_tiktok v on v.produit_id = p.id
      where p.id = new.produit_id;
    if proprietaire is distinct from new.partenaire_id then
      raise exception 'Ce produit n’appartient pas à ce partenaire';
    end if;
  end if;

  if taux is null then
    -- 0 % signifie « non renseigné » pour les partenaires actuels
    select nullif(commission_pct, 0) / 100 into pct from public.partenaires_vente where id = new.partenaire_id;
    taux := pct;
  end if;

  new.commission_estimee := round(new.montant * taux, 2);
  new.commission := new.commission_estimee;
  -- Une vente commence toujours non confirmée et non encaissée
  new.statut := 'declaree';
  new.confirmee_le := null;
  new.paye_le := null;
  return new;
end $function$;

drop trigger vente_partenaire_calcul on public.ventes_partenaires;
create trigger vente_partenaire_calcul before insert on public.ventes_partenaires
  for each row execute function public.vente_partenaire_calcul();

-- « commission » sort de la liste figée : le déclencheur suivant la protège
drop trigger montants_figes on public.ventes_partenaires;
create trigger montants_figes before update on public.ventes_partenaires
  for each row execute function public.montants_figes(
    'partenaire_id', 'produit_id', 'reference', 'montant', 'devise', 'commission_estimee', 'quand');

create function public.vente_partenaire_confirmation()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if old.confirmee_le is not null
     and (new.confirmee_le is distinct from old.confirmee_le or new.commission is distinct from old.commission) then
    raise exception 'Traçabilité : une commission confirmée ne peut plus être modifiée';
  end if;
  if new.commission is distinct from old.commission and new.confirmee_le is null then
    raise exception 'La commission ne change qu’au moment de sa confirmation';
  end if;
  return new;
end $function$;

create trigger vente_partenaire_confirmation before update on public.ventes_partenaires
  for each row execute function public.vente_partenaire_confirmation();

create function public.confirmer_vente_partenaire(p_vente uuid, p_commission numeric)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_commission is null or p_commission < 0 then raise exception 'Écrivez la commission confirmée par le partenaire'; end if;
  update public.ventes_partenaires set commission = round(p_commission, 2), confirmee_le = now()
    where id = p_vente and confirmee_le is null and statut = 'declaree';
  if not found then raise exception 'Vente introuvable, contestée ou déjà confirmée'; end if;
end $function$;

create function public.encaisser_vente_partenaire(p_vente uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  update public.ventes_partenaires set statut = 'payee', paye_le = now()
    where id = p_vente and confirmee_le is not null and statut = 'declaree';
  if not found then raise exception 'Vente introuvable, non confirmée ou déjà encaissée'; end if;
end $function$;

revoke all on function public.confirmer_vente_partenaire(uuid, numeric) from public, anon;
revoke all on function public.encaisser_vente_partenaire(uuid) from public, anon;
revoke all on function public.vente_partenaire_confirmation() from public, anon, authenticated;
grant execute on function public.confirmer_vente_partenaire(uuid, numeric) to authenticated;
grant execute on function public.encaisser_vente_partenaire(uuid) to authenticated;

commit;
