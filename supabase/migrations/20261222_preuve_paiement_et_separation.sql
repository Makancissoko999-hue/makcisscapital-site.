-- Règle du propriétaire (22/12/2026) : une vente ne compte que si un prestataire de paiement la prouve. La déclaration du vendeur ne suffit pas.
create table if not exists public.preuves_paiement (ref text primary key check (ref ~ '^[cr]:[0-9a-f-]{36}$'), prestataire text not null, transaction text not null, montant numeric not null check (montant > 0), devise text not null, le timestamptz not null default now(), unique (prestataire, transaction));
alter table public.preuves_paiement enable row level security; revoke all on public.preuves_paiement from anon, authenticated;
create or replace function public.est_prouvee(p_ref text) returns boolean language sql stable security definer set search_path to 'public' as $f$ select exists (select 1 from preuves_paiement where ref = p_ref) $f$;
-- Appelée seulement par le serveur, quand un prestataire signe son message. Montant et devise doivent être exacts ; une transaction sert une seule fois.
create or replace function public.prouver_paiement(p_ref text, p_prestataire text, p_transaction text, p_montant numeric, p_devise text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare du numeric; dv text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if length(coalesce(p_transaction, '')) < 6 or length(coalesce(p_prestataire, '')) < 3 then raise exception 'Preuve incomplète'; end if;
  select x.m, x.d into du, dv from (select 'c:' || id r, quantite * prix_unitaire m, devise d from commandes union all select 'r:' || id, quantite * prix_unitaire, devise from reservations) x where x.r = p_ref;
  if du is null then raise exception 'Commande introuvable'; end if;
  if du is distinct from p_montant or dv is distinct from p_devise then raise exception 'Le montant prouvé ne correspond pas à la commande'; end if;
  insert into preuves_paiement (ref, prestataire, transaction, montant, devise) values (p_ref, p_prestataire, p_transaction, p_montant, p_devise);
  perform tracer('Prestataire de paiement', 'paiement prouvé', p_ref, p_montant || ' ' || p_devise); end $f$;
create or replace function public.ventes_reelles() returns table (ref text, jour date, valeur numeric, part numeric, client text, vendeur uuid, produit_id uuid, canal text, livree boolean) language sql stable security definer set search_path to 'public' as $f$
  with x as (select 'c:' || c.id ref, p.le, c.quantite * c.prix_unitaire v, part_makciss(c.id) pa, c.devise d, 'm:' || c.client_id cl, c.vendeur_id ve, c.produit_id pr, 'application' ca, c.statut = 'livree' li from commandes c join preuves_paiement p on p.ref = 'c:' || c.id where c.statut not in ('annulee','refusee') and c.client_id <> c.vendeur_id
    union all select p.ref, p.le, r.quantite * r.prix_unitaire, r.quantite * (r.prix_unitaire - coalesce((select cout_eur from cj_produits where produit_id = r.produit_id limit 1), 0)), r.devise, 't:' || r.telephone, (select vendeur_id from produits where id = r.produit_id), r.produit_id, r.canal, r.statut = 'livree' from reservations r join preuves_paiement p on p.ref = 'r:' || r.id where r.statut in ('payee','commandee','livree'))
  select x.ref, (x.le at time zone 'Europe/Madrid')::date, round(case x.d when 'EUR' then x.v when 'XOF' then x.v / 655.957 end, 2), round(case x.d when 'EUR' then x.pa when 'XOF' then x.pa / 655.957 end, 2), x.cl, x.ve, x.pr, x.ca, x.li from x where not est_essai(x.ref) $f$;
do $m$ declare s text; n text; r record; begin
  for r in select * from (values
    ('encaissements()', 'and not est_essai(''c:'' || c.id)', 'and est_prouvee(''c:'' || c.id) and not est_essai(''c:'' || c.id)'),
    ('encaissements()', 'and not est_essai(''r:'' || r.id)', 'and est_prouvee(''r:'' || r.id) and not est_essai(''r:'' || r.id)'),
    ('gains_entreprise()', 'and commande_payee(o.id)', 'and est_prouvee(''c:'' || o.id)'),
    ('gains_entreprise()', 'and not est_essai(''r:'' || r.id)', 'and est_prouvee(''r:'' || r.id) and not est_essai(''r:'' || r.id)'),
    ('agent_brigade()', 'and not est_essai(''r:'' || r.id)', 'and est_prouvee(''r:'' || r.id) and not est_essai(''r:'' || r.id)'),
    ('mission_fondateur()', 'from reservations where statut in (''payee'',''commandee'',''livree'')', 'from reservations where est_prouvee(''r:'' || id) and statut in (''payee'',''commandee'',''livree'')'),
    ('finances_fondateur()', '''essais'', (select count(*) from ventes_essai where ref !~ ''^f:'')', '''essais'', (select count(*) from ventes_essai where ref !~ ''^f:''), ''sans_preuve'', (select count(*) from commandes c where commande_payee(c.id) and c.statut not in (''annulee'',''refusee'') and not est_prouvee(''c:'' || c.id) and not est_essai(''c:'' || c.id)) + (select count(*) from reservations r where r.statut in (''payee'',''commandee'',''livree'') and not est_prouvee(''r:'' || r.id) and not est_essai(''r:'' || r.id)), ''prestataire'', exists (select 1 from preuves_paiement)')) v(f, a, b) loop
    select pg_get_functiondef(('public.' || r.f)::regprocedure) into s; n := replace(s, r.a, r.b); if n = s then raise exception 'ancre % : %', r.f, r.a; end if; execute n; end loop; end $m$;
-- Contacts : nom, boutique et photo seulement (plus jamais le téléphone, le code d'invitation ou le parrain)
create or replace view public.contacts_profils with (security_invoker = off, security_barrier = true) as select p.id, p.nom, p.entreprise, p.photo from public.profils p
  where p.id = auth.uid() or public.est_fondateur() or exists (select 1 from public.participants a join public.participants b on a.conversation_id = b.conversation_id where a.profil_id = auth.uid() and b.profil_id = p.id)
    or exists (select 1 from public.commandes c where auth.uid() in (c.client_id, c.vendeur_id, c.livreur_id) and p.id in (c.client_id, c.vendeur_id, c.livreur_id));
revoke all on public.contacts_profils from public, anon, authenticated; grant select on public.contacts_profils to authenticated;
-- Les chiffres d'envoi et les comptes qui reçoivent les commissions ne sont plus visibles de tous
revoke execute on function public.quota_envoi() from public, anon, authenticated;
drop policy if exists mm_lire on public.moyens_makciss;
create policy mm_lire on public.moyens_makciss for select using (est_fondateur() or (actif and exists (select 1 from public.factures f where f.vendeur_id = auth.uid() and f.statut in ('a_payer','declaree'))));
do $m$ declare f text; begin foreach f in array array['est_prouvee(text)','prouver_paiement(text,text,text,numeric,text)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop; end $m$;
notify pgrst, 'reload schema';
-- Après la mise en ligne de l’application :
drop policy if exists "mes contacts" on public.profils;
