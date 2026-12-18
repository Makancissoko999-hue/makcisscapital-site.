-- Migration 14 : l'argent, sans jamais garder l'argent de personne.
-- Le client paie le vendeur directement (espèces à la livraison, mobile money, virement…).
-- MAKCISS ne touche que sa part : une commission sur chaque vente livrée, et un abonnement mensuel facultatif.
-- Le vendeur paie MAKCISS par les moyens que le fondateur publie ; le fondateur confirme la réception. Aucun agent ne touche à l'argent.

-- 1. Formules (tarifs publics, modifiables par le fondateur seul)
create table if not exists public.formules (
  code text primary key,
  nom text not null,
  prix_eur numeric(10,2) not null default 0 check (prix_eur >= 0),
  prix_xof numeric(12,0) not null default 0 check (prix_xof >= 0),
  commission_pct numeric(5,2) not null check (commission_pct between 0 and 50),
  avantages text[] not null default '{}',
  actif boolean not null default true,
  ordre smallint not null default 0
);
alter table public.formules enable row level security;
drop policy if exists formules_lire on public.formules;
create policy formules_lire on public.formules for select using (true);
drop policy if exists formules_fondateur on public.formules;
create policy formules_fondateur on public.formules for all to authenticated using (public.est_fondateur()) with check (public.est_fondateur());
grant select on public.formules to anon, authenticated;
grant insert, update, delete on public.formules to authenticated;
insert into public.formules (code, nom, prix_eur, prix_xof, commission_pct, avantages, ordre) values
  ('gratuit', 'Gratuit', 0, 0, 5, array['Publier ses produits', 'Messages, appels, commandes', 'Commission de 5 % seulement sur les ventes livrées'], 1),
  ('pro', 'Pro', 5, 3000, 3, array['Tout le Gratuit', 'Commission réduite à 3 %', 'Badge « Vendeur Pro »', 'Publicités prioritaires'], 2),
  ('entreprise', 'Entreprise', 20, 13000, 1.5, array['Tout le Pro', 'Commission réduite à 1,5 %', 'Pour les grossistes et les usines'], 3)
on conflict (code) do nothing;

-- 2. Abonnement de chaque vendeur
create table if not exists public.abonnements (
  vendeur_id uuid primary key references public.profils(id) on delete cascade,
  formule text not null default 'gratuit' references public.formules(code),
  depuis timestamptz not null default now()
);
alter table public.abonnements enable row level security;
drop policy if exists abonnements_lire on public.abonnements;
create policy abonnements_lire on public.abonnements for select to authenticated using (vendeur_id = auth.uid() or public.est_fondateur());
grant select on public.abonnements to authenticated;

-- 3. Comment le vendeur se fait payer par ses clients (directement, sans passer par MAKCISS)
create table if not exists public.paiement_vendeur (
  vendeur_id uuid primary key references public.profils(id) on delete cascade,
  moyens text[] not null default '{}',
  instructions text not null default '' check (length(instructions) <= 500),
  modifie_le timestamptz not null default now()
);
alter table public.paiement_vendeur enable row level security;
drop policy if exists pv_soi on public.paiement_vendeur;
create policy pv_soi on public.paiement_vendeur for all to authenticated using (vendeur_id = auth.uid()) with check (vendeur_id = auth.uid());
drop policy if exists pv_lire on public.paiement_vendeur;
-- Les instructions (numéro mobile money, etc.) ne sont visibles que par un client dont la commande est acceptée
create policy pv_lire on public.paiement_vendeur for select to authenticated using (
  public.est_fondateur() or exists (select 1 from public.commandes c where c.vendeur_id = paiement_vendeur.vendeur_id
    and c.client_id = auth.uid() and c.statut in ('acceptee', 'en_livraison', 'livree')));
grant select, insert, update on public.paiement_vendeur to authenticated;

-- Les moyens acceptés (sans les numéros) sont publics : on les montre sur la fiche produit
create or replace function public.moyens_vendeur(p_vendeur uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select moyens from public.paiement_vendeur where vendeur_id = p_vendeur), '{}');
$$;
grant execute on function public.moyens_vendeur(uuid) to anon, authenticated;

-- 4. Comment les vendeurs paient MAKCISS : publié par le fondateur seul
create table if not exists public.moyens_makciss (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(nom) between 2 and 60),
  instructions text not null check (length(instructions) between 2 and 400),
  actif boolean not null default true,
  cree_le timestamptz not null default now()
);
alter table public.moyens_makciss enable row level security;
drop policy if exists mm_lire on public.moyens_makciss;
create policy mm_lire on public.moyens_makciss for select to authenticated using (actif or public.est_fondateur());
drop policy if exists mm_fondateur on public.moyens_makciss;
create policy mm_fondateur on public.moyens_makciss for all to authenticated using (public.est_fondateur()) with check (public.est_fondateur());
grant select, insert, update, delete on public.moyens_makciss to authenticated;

-- 5. Factures : ce que chaque vendeur doit à MAKCISS
create sequence if not exists public.factures_seq;
create table if not exists public.factures (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default ('MK-F-' || to_char(now(), 'YYYYMM') || '-' || lpad(nextval('public.factures_seq')::text, 5, '0')),
  vendeur_id uuid not null references public.profils(id) on delete cascade,
  type text not null check (type in ('commission', 'abonnement')),
  libelle text not null,
  commande_id uuid unique references public.commandes(id) on delete set null,
  periode date,
  base numeric(14,2),
  taux numeric(5,2),
  montant numeric(14,2) not null check (montant >= 0),
  devise text not null,
  statut text not null default 'a_payer' check (statut in ('a_payer', 'declaree', 'payee', 'annulee')),
  reference_paiement text check (length(reference_paiement) <= 120),
  declaree_le timestamptz,
  payee_le timestamptz,
  relance_le timestamptz,
  cree_le timestamptz not null default now(),
  unique (vendeur_id, type, periode)
);
create index if not exists factures_vendeur on public.factures (vendeur_id, statut);
alter table public.factures enable row level security;
drop policy if exists factures_lire on public.factures;
create policy factures_lire on public.factures for select to authenticated using (vendeur_id = auth.uid() or public.est_fondateur());
grant select on public.factures to authenticated;

-- Une vente livrée crée la commission, au taux de la formule du vendeur à ce moment
create or replace function public.facturer_commission() returns trigger
language plpgsql security definer set search_path = public as $$
declare t numeric; b numeric;
begin
  if new.statut = 'livree' and old.statut is distinct from 'livree' then
    select f.commission_pct into t from public.formules f
      where f.code = coalesce((select formule from public.abonnements where vendeur_id = new.vendeur_id), 'gratuit');
    b := new.prix_unitaire * new.quantite;
    insert into public.factures (vendeur_id, type, libelle, commande_id, base, taux, montant, devise)
    values (new.vendeur_id, 'commission', 'Commission sur la vente ' || new.numero, new.id, b, coalesce(t, 5),
            round(b * coalesce(t, 5) / 100, case when new.devise in ('XOF', 'XAF', 'GNF') then 0 else 2 end), new.devise)
    on conflict (commande_id) do nothing;
    perform public.notifier(new.vendeur_id, 'argent', 'Vente livrée : bravo !',
      'Commission MAKCISS : ' || round(b * coalesce(t, 5) / 100, 2) || ' ' || new.devise || '. Vous la réglez depuis « Mon argent ».', '#argent');
  end if;
  return new;
end $$;
drop trigger if exists facturer_commission on public.commandes;
create trigger facturer_commission after update of statut on public.commandes for each row execute function public.facturer_commission();

-- Facture d'abonnement d'un mois (devise selon le pays du vendeur)
create or replace function public.facturer_abonnement(p_vendeur uuid, p_mois date) returns integer
language plpgsql security definer set search_path = public as $$
declare f record; pays text; xof boolean; n integer;
begin
  select fo.* into f from public.abonnements a join public.formules fo on fo.code = a.formule where a.vendeur_id = p_vendeur;
  if f is null or (f.prix_eur = 0 and f.prix_xof = 0) then return 0; end if;
  select p.pays into pays from public.profils p where p.id = p_vendeur;
  xof := coalesce(pays, '') in ('Mali', 'Sénégal', 'Côte d’Ivoire', 'Côte d''Ivoire', 'Burkina Faso', 'Niger', 'Bénin', 'Togo', 'Guinée-Bissau');
  insert into public.factures (vendeur_id, type, libelle, periode, montant, devise)
  values (p_vendeur, 'abonnement', 'Abonnement ' || f.nom || ' — ' || to_char(p_mois, 'MM/YYYY'), date_trunc('month', p_mois)::date,
          case when xof then f.prix_xof else f.prix_eur end, case when xof then 'XOF' else 'EUR' end)
  on conflict (vendeur_id, type, periode) do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.notifier(p_vendeur, 'argent', 'Abonnement ' || f.nom, 'Votre facture du mois est prête dans « Mon argent ».', '#argent'); end if;
  return n;
end $$;
revoke execute on function public.facturer_abonnement(uuid, date) from public, anon, authenticated;

-- Le vendeur choisit sa formule
create or replace function public.choisir_formule(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare moi uuid := auth.uid(); r public.profils;
begin
  select * into r from public.profils where id = moi;
  if r.id is null or r.role <> 'vendeur' or r.statut <> 'actif' then raise exception 'Réservé aux vendeurs vérifiés'; end if;
  if not exists (select 1 from public.formules where code = p_code and actif) then raise exception 'Formule inconnue'; end if;
  if exists (select 1 from public.factures where vendeur_id = moi and statut = 'a_payer' and cree_le < now() - interval '30 days') then
    raise exception 'Réglez d’abord vos factures de plus de 30 jours';
  end if;
  insert into public.abonnements (vendeur_id, formule) values (moi, p_code)
    on conflict (vendeur_id) do update set formule = excluded.formule, depuis = now()
    where abonnements.formule is distinct from excluded.formule;
  perform public.facturer_abonnement(moi, current_date);
  insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
    values (moi, coalesce(nullif(r.entreprise, ''), r.nom), 'Formule choisie', coalesce(nullif(r.entreprise, ''), r.nom), null, p_code);
  return p_code;
end $$;
grant execute on function public.choisir_formule(text) to authenticated;

-- Le vendeur déclare avoir payé (avec la référence de son reçu)
create or replace function public.declarer_paiement(p_ids uuid[], p_reference text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; total text;
begin
  if length(coalesce(trim(p_reference), '')) < 3 then raise exception 'Indiquez la référence du paiement (numéro de transaction ou du reçu)'; end if;
  update public.factures set statut = 'declaree', reference_paiement = left(trim(p_reference), 120), declaree_le = now()
    where id = any(p_ids) and vendeur_id = auth.uid() and statut = 'a_payer';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Aucune facture à déclarer'; end if;
  select string_agg(s || ' ' || devise, ' + ') into total from (select sum(montant) s, devise from public.factures where id = any(p_ids) group by devise) x;
  perform public.notifier_fondateurs('argent', 'Paiement déclaré : ' || total, n || ' facture(s), référence ' || left(trim(p_reference), 60) || '. Vérifiez la réception puis confirmez.', '#prive');
  return n;
end $$;
grant execute on function public.declarer_paiement(uuid[], text) to authenticated;

-- Le fondateur confirme (argent bien reçu) ou rejette (rien reçu)
create or replace function public.confirmer_paiement(p_ids uuid[], p_recu boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  for r in update public.factures set statut = case when p_recu then 'payee' else 'a_payer' end,
             payee_le = case when p_recu then now() end, declaree_le = case when p_recu then declaree_le end
           where id = any(p_ids) and statut = 'declaree' returning vendeur_id, numero loop
    n := n + 1;
    perform public.notifier(r.vendeur_id, 'argent', case when p_recu then 'Paiement reçu, merci' else 'Paiement introuvable' end,
      'Facture ' || r.numero || case when p_recu then ' réglée.' else ' : nous n’avons pas reçu l’argent. Vérifiez la référence.' end, '#argent');
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
      values (auth.uid(), 'Fondateur', 'Paiement ' || case when p_recu then 'confirmé' else 'rejeté' end, r.numero, 'declaree', case when p_recu then 'payee' else 'a_payer' end);
  end loop;
  return n;
end $$;
grant execute on function public.confirmer_paiement(uuid[], boolean) to authenticated;

-- Le fondateur peut annuler une facture (geste commercial, erreur)
create or replace function public.annuler_facture(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  update public.factures set statut = 'annulee' where id = p_id and statut in ('a_payer', 'declaree');
  insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
    select auth.uid(), 'Fondateur', 'Facture annulée', numero, null, 'annulee' from public.factures where id = p_id;
end $$;
grant execute on function public.annuler_facture(uuid) to authenticated;

-- 6. Agent Trésorier : facture les abonnements le 1er du mois, relance gentiment, prévient le fondateur. Ne touche jamais à l'argent.
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('tresorier', 'Trésorier', 'Commissions et abonnements',
   'Prépare les factures d’abonnement chaque mois, relance poliment les vendeurs en retard (après 7 jours, puis chaque semaine), te signale les paiements déclarés à vérifier et les retards de plus de 30 jours.',
   array['Encaisser ou déplacer de l’argent', 'Confirmer un paiement', 'Annuler une facture', 'Suspendre un vendeur'], 1, 'base', 'toutes les 12 heures', 9)
on conflict (code) do update set mission = excluded.mission, interdits = excluded.interdits, frequence = excluded.frequence;

create or replace function public.agent_tresorier() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; relances integer := 0; ab integer := 0;
begin
  for r in select vendeur_id from public.abonnements a join public.formules f on f.code = a.formule where f.prix_eur > 0 or f.prix_xof > 0 loop
    ab := ab + public.facturer_abonnement(r.vendeur_id, current_date);
  end loop;
  for r in select f.id, f.vendeur_id, f.numero, f.montant, f.devise from public.factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '7 days'
             and (f.relance_le is null or f.relance_le < now() - interval '7 days') loop
    perform public.notifier(r.vendeur_id, 'argent', 'Facture ' || r.numero || ' en attente',
      'Montant : ' || r.montant || ' ' || r.devise || '. Réglez-la depuis « Mon argent » pour garder votre boutique active.', '#argent');
    update public.factures set relance_le = now() where id = r.id;
    relances := relances + 1;
  end loop;
  for r in select f.vendeur_id, count(*) nb, string_agg(f.montant || ' ' || f.devise, ' + ') du from public.factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '30 days' group by f.vendeur_id loop
    n := n + public.alerter('tresorier', 'attention', 'Vendeur en retard de paiement',
      r.nb || ' facture(s) de plus de 30 jours : ' || r.du || '. À toi de décider (rappel, geste, suspension).',
      'profil', r.vendeur_id, 'retard-' || r.vendeur_id || '-' || to_char(now(), 'IYYY-IW'));
  end loop;
  for r in select count(*) nb from public.factures where statut = 'declaree' and declaree_le < now() - interval '48 hours' having count(*) > 0 loop
    n := n + public.alerter('tresorier', 'attention', r.nb || ' paiement(s) déclaré(s) à vérifier',
      'Des vendeurs disent avoir payé il y a plus de 48 h. Confirme ou rejette dans Privé > Argent.', null, null, 'declares-' || to_char(now(), 'YYYYMMDD'));
  end loop;
  perform public.agent_passage('tresorier', ab || ' abonnement(s) facturé(s), ' || relances || ' relance(s), ' || n || ' alerte(s)');
  return n;
end $$;
revoke execute on function public.agent_tresorier() from public, anon, authenticated;

select cron.unschedule('agent-tresorier') where exists (select 1 from cron.job where jobname = 'agent-tresorier');
select cron.schedule('agent-tresorier', '13 */12 * * *', 'select public.agent_tresorier()');

-- 7. Tableau de bord argent du fondateur
create or replace function public.bilan_argent() returns table (devise text, du numeric, declare numeric, encaisse_mois numeric, encaisse_total numeric, nb_vendeurs_retard bigint)
language sql stable security definer set search_path = public as $$
  select f.devise,
    sum(montant) filter (where statut = 'a_payer'),
    sum(montant) filter (where statut = 'declaree'),
    sum(montant) filter (where statut = 'payee' and payee_le >= date_trunc('month', now())),
    sum(montant) filter (where statut = 'payee'),
    count(distinct vendeur_id) filter (where statut = 'a_payer' and cree_le < now() - interval '30 days')
  from public.factures f where public.est_fondateur() group by f.devise order by 1;
$$;
grant execute on function public.bilan_argent() to authenticated;

