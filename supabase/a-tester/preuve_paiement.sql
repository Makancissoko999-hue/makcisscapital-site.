-- NON APPLIQUÉ EN PRODUCTION. Circuit de preuve : événement → vérification → preuve → une seule vente → rapprochement.
create table if not exists public.evenements_paiement (prestataire text not null, evenement text not null, type text not null, ref text, transaction text not null, montant numeric not null, devise text not null, etat text not null check (etat in ('accepte','refuse','attente','essai')), raison text, empreinte text not null, recu_le timestamptz not null default now(), primary key (prestataire, evenement));
create index if not exists evenements_paiement_transaction on public.evenements_paiement (prestataire, transaction);
create table if not exists public.rapprochements (id bigint generated always as identity primary key, prestataire text not null, le timestamptz not null default now(), controles int not null, ecarts jsonb not null);
alter table public.evenements_paiement enable row level security; alter table public.rapprochements enable row level security;
revoke all on public.evenements_paiement, public.rapprochements from anon, authenticated;
alter table public.preuves_paiement add column if not exists rembourse numeric not null default 0 check (rembourse >= 0), add column if not exists litige_le timestamptz;
-- Remboursée en entier ou en litige : ce n'est plus une vente
create or replace function public.est_prouvee(p_ref text) returns boolean language sql stable security definer set search_path to 'public' as $f$ select exists (select 1 from preuves_paiement where ref = p_ref and rembourse < montant and litige_le is null) $f$;
-- Une preuve sans événement signé derrière elle n'est pas acceptée
create or replace function public.prouver_paiement(p_ref text, p_prestataire text, p_transaction text, p_montant numeric, p_devise text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare du numeric; dv text; st text; ex text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if not exists (select 1 from evenements_paiement e where e.prestataire = p_prestataire and e.transaction = p_transaction and e.type = 'paye' and e.ref = p_ref and e.etat <> 'essai') then raise exception 'Aucun message signé pour ce paiement'; end if;
  select x.m, x.d, x.s into du, dv, st from (select 'c:' || id r, quantite * prix_unitaire m, devise d, statut::text s from commandes union all select 'r:' || id, quantite * prix_unitaire, devise, statut from reservations) x where x.r = p_ref;
  if du is null then raise exception 'Commande introuvable'; end if;
  if du is distinct from p_montant or dv is distinct from p_devise then raise exception 'Le montant prouvé ne correspond pas à la commande'; end if;
  if st in ('annulee','refusee') then raise exception 'Commande annulée : argent à rembourser'; end if;
  select transaction into ex from preuves_paiement where ref = p_ref;
  if ex is not null then raise exception 'Commande déjà payée : deuxième paiement à rembourser'; end if;
  insert into preuves_paiement (ref, prestataire, transaction, montant, devise) values (p_ref, p_prestataire, p_transaction, p_montant, p_devise);
  perform tracer('Prestataire de paiement', 'paiement prouvé', p_ref, p_montant || ' ' || p_devise); end $f$;
create or replace function public.traiter_evenement_paiement(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $f$
declare pr text := p->>'prestataire'; tr text := p->>'transaction'; mo numeric := (p->>'montant')::numeric; ty text := p->>'type'; r text := p->>'ref'; essai_ok boolean := coalesce((select valeur from prive_config where cle = 'paiement_mode'), 'reel') = 'essai'; faute text; v preuves_paiement; c commandes; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if pr is null or tr is null or mo is null or ty is null or ty not in ('paye','rembourse','litige','litige_gagne') then raise exception 'Message incomplet'; end if;
  perform pg_advisory_xact_lock(hashtext('paiement:' || pr || ':' || tr)); if r is not null then perform pg_advisory_xact_lock(hashtext('commande:' || r)); end if;
  insert into evenements_paiement (prestataire, evenement, type, ref, transaction, montant, devise, etat, empreinte) values (pr, p->>'evenement', ty, r, tr, mo, p->>'devise', 'attente', p->>'empreinte') on conflict do nothing;
  if not found then return 'déjà reçu'; end if;
  -- Une simulation ne devient jamais une vente
  if (p->>'essai')::boolean is distinct from false and not essai_ok then update evenements_paiement set etat = 'essai' where prestataire = pr and evenement = p->>'evenement'; return 'simulation, non comptée'; end if;
  select * into v from preuves_paiement where prestataire = pr and transaction = tr;
  if ty = 'paye' then
    if v.ref is not null then
      if v.ref = r then update evenements_paiement set etat = 'accepte', raison = 'même paiement, déjà compté' where prestataire = pr and evenement = p->>'evenement'; return 'déjà compté'; end if; faute := 'Paiement déjà utilisé pour une autre commande';
    else begin perform prouver_paiement(r, pr, tr, mo, p->>'devise'); exception when raise_exception then faute := sqlerrm; end; end if;
    if faute is not null then
      update evenements_paiement set etat = 'refuse', raison = faute where prestataire = pr and evenement = p->>'evenement';
      perform notifier_fondateurs('argent', 'Paiement à vérifier', faute || ' · ' || mo || ' ' || (p->>'devise') || ' · ' || tr, '#prive/caisse'); return 'refusé : ' || faute; end if;
    update evenements_paiement set etat = 'accepte' where prestataire = pr and evenement = p->>'evenement';
    -- La commande avance seule : l'argent est prouvé
    if left(r, 2) = 'c:' then select * into c from commandes where 'c:' || id = r;
      if exists (select 1 from paiements where commande_id = c.id and statut in ('declare','confirme')) then update paiements set statut = 'confirme', repondu_le = coalesce(repondu_le, now()) where commande_id = c.id and statut = 'declare';
      else insert into paiements (commande_id, payeur_id, beneficiaire_id, montant, devise, moyen, reference, statut, repondu_le) values (c.id, c.client_id, c.vendeur_id, mo, p->>'devise', pr, tr, 'confirme', now()); end if;
      update commandes set statut = 'acceptee' where id = c.id and statut = 'nouvelle';
    else update reservations set statut = 'payee', maj_le = now() where 'r:' || id = r and statut in ('nouvelle','acceptee','paiement_declare'); end if;
    -- Un remboursement ou un litige arrivé avant le paiement s'applique maintenant
    update preuves_paiement set rembourse = least(montant, coalesce((select max(e.montant) from evenements_paiement e where e.prestataire = pr and e.transaction = tr and e.type = 'rembourse' and e.etat = 'attente'), 0)),
      litige_le = (select min(e.recu_le) from evenements_paiement e where e.prestataire = pr and e.transaction = tr and e.type = 'litige' and e.etat = 'attente') where ref = r;
    update evenements_paiement set etat = 'accepte' where prestataire = pr and transaction = tr and etat = 'attente' and type <> 'paye';
    return 'vente prouvée';
  end if;
  if v.ref is null then return 'en attente du paiement'; end if;
  if ty = 'rembourse' then update preuves_paiement set rembourse = greatest(rembourse, least(montant, mo)) where ref = v.ref;
  elsif ty = 'litige' then update preuves_paiement set litige_le = coalesce(litige_le, now()) where ref = v.ref; else update preuves_paiement set litige_le = null where ref = v.ref; end if;
  update evenements_paiement set etat = 'accepte', ref = v.ref where prestataire = pr and evenement = p->>'evenement';
  perform tracer('Prestataire de paiement', ty, v.ref, mo || ' ' || (p->>'devise'));
  perform notifier_fondateurs('argent', case ty when 'rembourse' then 'Client remboursé' when 'litige' then 'Litige sur un paiement' else 'Litige gagné' end, mo || ' ' || (p->>'devise') || ' · ' || tr, '#prive/caisse'); return ty; end $f$;
-- Rapprochement : la liste du prestataire [{transaction, montant, devise, rembourse}] face à nos preuves, sur la même période
create or replace function public.rapprocher_paiements(p_prestataire text, p_depuis timestamptz, p_liste jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare e jsonb; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  with l as (select * from jsonb_to_recordset(p_liste) x(transaction text, montant numeric, devise text, rembourse numeric)), n as (select * from preuves_paiement where prestataire = p_prestataire and le >= p_depuis)
  select coalesce(jsonb_agg(jsonb_build_object('transaction', t, 'ecart', k) order by t), '[]') into e from (
    select l.transaction t, 'payé chez le prestataire, absent chez nous' k from l where not exists (select 1 from preuves_paiement q where q.prestataire = p_prestataire and q.transaction = l.transaction)
    union all select n.transaction, 'compté chez nous, absent chez le prestataire' from n where not exists (select 1 from l where l.transaction = n.transaction)
    union all select n.transaction, 'montant différent' from n join l using (transaction) where n.montant <> l.montant or n.devise <> l.devise
    union all select n.transaction, 'remboursement différent' from n join l using (transaction) where n.rembourse <> coalesce(l.rembourse, 0)) x;
  insert into rapprochements (prestataire, controles, ecarts) values (p_prestataire, jsonb_array_length(p_liste), e);
  if jsonb_array_length(e) > 0 then perform notifier_fondateurs('argent', 'Écart dans les paiements', jsonb_array_length(e) || ' ligne(s) à vérifier', '#prive/caisse'); end if; return e; end $f$;
-- Ventes : la preuve doit être encore valable ; un remboursement partiel baisse la valeur
do $m$ declare s text; n text; begin select pg_get_functiondef('public.ventes_reelles()'::regprocedure) into s;
  if position('est_prouvee' in s) = 0 then n := replace(s, 'where not est_essai(x.ref)', 'where not est_essai(x.ref) and est_prouvee(x.ref)'); n := replace(n, 'c.quantite * c.prix_unitaire v', 'c.quantite * c.prix_unitaire - p.rembourse v'); n := replace(n, 'r.quantite * r.prix_unitaire, r.quantite * (', 'r.quantite * r.prix_unitaire - p.rembourse, r.quantite * ('); if n = s then raise exception 'ancre'; end if; execute n; end if; end $m$;
do $m$ declare s text; n text; begin select pg_get_functiondef('public.encaissements()'::regprocedure) into s;
  if position('rembourse' in s) = 0 then n := replace(s, 'p.montant m,', 'p.montant - coalesce((select q.rembourse from preuves_paiement q where q.ref = ''c:'' || c.id), 0) m,'); n := replace(n, 'r.titre, r.quantite * r.prix_unitaire,', 'r.titre, r.quantite * r.prix_unitaire - coalesce((select q.rembourse from preuves_paiement q where q.ref = ''r:'' || r.id), 0),');
    if (length(n) - length(s)) < 150 then raise exception 'ancre encaissements'; end if; execute n; end if; end $m$;
do $m$ declare f text; begin foreach f in array array['est_prouvee(text)','prouver_paiement(text,text,text,numeric,text)','traiter_evenement_paiement(jsonb)','rapprocher_paiements(text,timestamptz,jsonb)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop; end $m$;
