-- Objectif officiel (22/12/2026) : 1 020 VENTES payées par semaine. Une démonstration ou un paiement en attente n'est pas une vente.
create table if not exists public.ventes_essai (ref text primary key check (ref ~ '^[crf]:[0-9a-f-]{36}$'), le timestamptz not null default now());
alter table public.ventes_essai enable row level security; revoke all on public.ventes_essai from anon, authenticated;
create or replace function public.est_essai(p_ref text) returns boolean language sql stable security definer set search_path to 'public' as $f$ select exists (select 1 from ventes_essai where ref = p_ref) $f$;
create or replace function public.marquer_essai(p_ref text, p_oui boolean) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if not (exists (select 1 from commandes where 'c:' || id = p_ref) or exists (select 1 from reservations where 'r:' || id = p_ref) or exists (select 1 from factures where 'f:' || id = p_ref)) then raise exception 'Ligne introuvable'; end if;
  if p_oui then insert into ventes_essai (ref) values (p_ref) on conflict do nothing; else delete from ventes_essai where ref = p_ref; end if;
  perform tracer('Fondateur', case when p_oui then 'marqué comme essai' else 'compté comme réel' end, p_ref, null); end $f$;
-- Date du paiement d'une réservation : fixée une seule fois
alter table public.reservations add column if not exists payee_le timestamptz;
update public.reservations set payee_le = maj_le where statut in ('payee','commandee','livree') and payee_le is null;
create or replace function public.reservation_payee() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin if new.statut in ('payee','commandee','livree') and new.payee_le is null then new.payee_le := now(); end if; return new; end $f$;
drop trigger if exists reservation_payee on public.reservations; create trigger reservation_payee before insert or update on public.reservations for each row execute function public.reservation_payee();
alter table public.livre_entreprise add column if not exists categorie text not null default 'autre' check (categorie in ('publicite','outils','autre'));
-- Une ligne = une vente réelle : payée, confirmée, ni annulée, ni essai, ni achat à soi-même
create or replace function public.ventes_reelles() returns table (ref text, jour date, valeur numeric, part numeric, client text, vendeur uuid, produit_id uuid, canal text, livree boolean) language sql stable security definer set search_path to 'public' as $f$
  with x as (select 'c:' || c.id ref, min(p.repondu_le) le, c.quantite * c.prix_unitaire v, part_makciss(c.id) pa, c.devise d, 'm:' || c.client_id cl, c.vendeur_id ve, c.produit_id pr, 'application' ca, c.statut = 'livree' li from commandes c join paiements p on p.commande_id = c.id and p.statut = 'confirme' where c.statut not in ('annulee','refusee') and c.client_id <> c.vendeur_id group by c.id
    union all select 'r:' || r.id, r.payee_le, r.quantite * r.prix_unitaire, r.quantite * (r.prix_unitaire - coalesce((select cout_eur from cj_produits where produit_id = r.produit_id limit 1), 0)), r.devise, 't:' || r.telephone, (select vendeur_id from produits where id = r.produit_id), r.produit_id, r.canal, r.statut = 'livree' from reservations r where r.statut in ('payee','commandee','livree'))
  select x.ref, (x.le at time zone 'Europe/Madrid')::date, round(case x.d when 'EUR' then x.v when 'XOF' then x.v / 655.957 end, 2), round(case x.d when 'EUR' then x.pa when 'XOF' then x.pa / 655.957 end, 2), x.cl, x.ve, x.pr, x.ca, x.li from x where not est_essai(x.ref) $f$;
create or replace function public.ventes_semaine(p_lundi date) returns integer language sql stable security definer set search_path to 'public' as $f$ select count(*)::int from ventes_reelles() where jour between p_lundi and p_lundi + 6 $f$;
drop function if exists public.livre_ajouter(text, text, numeric, date);
create or replace function public.livre_ajouter(p_type text, p_libelle text, p_montant numeric, p_le date default current_date, p_categorie text default 'autre') returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare i uuid; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_type is null or p_type not in ('depense','gain') then raise exception 'Choisissez dépense ou gain'; end if;
  if coalesce(p_categorie, '') not in ('publicite','outils','autre') then raise exception 'Choisissez pour quoi'; end if;
  if length(trim(coalesce(p_libelle, ''))) < 2 then raise exception 'Écrivez ce que c’est'; end if;
  if p_montant is null or p_montant <= 0 or p_montant > 1000000 then raise exception 'Écrivez un montant correct'; end if;
  if p_le > current_date then raise exception 'La date est dans le futur'; end if;
  insert into livre_entreprise (type, libelle, montant, le, categorie) values (p_type, left(trim(p_libelle), 120), round(p_montant, 2), coalesce(p_le, current_date), case when p_type = 'depense' then p_categorie else 'autre' end) returning id into i;
  perform tracer('Fondateur', p_type || ' noté(e)', left(trim(p_libelle), 120), round(p_montant, 2) || ' EUR'); perform agent_financier(); return i; end $f$;
do $m$ declare s text; n text; r record; begin
  for r in select * from (values
    ('mission_fondateur()', '1000', '1020'),
    ('encaissements()', 'where p.statut = ''confirme''', 'where p.statut = ''confirme'' and c.client_id <> c.vendeur_id and not est_essai(''c:'' || c.id)'),
    ('encaissements()', 'select r.maj_le::date', 'select (r.payee_le at time zone ''Europe/Madrid'')::date'),
    ('encaissements()', 'select p.repondu_le::date le', 'select (p.repondu_le at time zone ''Europe/Madrid'')::date le'),
    ('encaissements()', 'from reservations r where r.statut in (''payee'',''commandee'',''livree'')', 'from reservations r where r.statut in (''payee'',''commandee'',''livree'') and not est_essai(''r:'' || r.id)'),
    ('encaissements()', 'where f.statut = ''payee''', 'where f.statut = ''payee'' and not est_essai(''f:'' || f.id)'),
    ('gains_entreprise()', 'where f.statut = ''payee''', 'where f.statut = ''payee'' and not est_essai(''f:'' || f.id)'),
    ('gains_entreprise()', 'where r.statut in (''commandee'',''livree'')', 'where r.statut in (''commandee'',''livree'') and not est_essai(''r:'' || r.id)'),
    ('gains_entreprise()', 'where o.statut = ''livree''', 'where o.statut = ''livree'' and commande_payee(o.id) and not est_essai(''c:'' || o.id)'),
    ('agent_brigade()', 'and r.canal = b2.canal and r.statut in', 'and r.canal = b2.canal and not est_essai(''r:'' || r.id) and r.statut in'),
    ('caisse_fondateur()', 'else ''à payer'' end etat from commandes c', 'else ''à payer'' end etat, ''c:'' || c.id ref, est_essai(''c:'' || c.id) essai from commandes c'),
    ('caisse_fondateur()', 'else ''à payer'' end from reservations r', 'else ''à payer'' end, ''r:'' || r.id, est_essai(''r:'' || r.id) from reservations r'),
    ('caisse_fondateur()', 'else ''à payer'' end from factures f', 'else ''à payer'' end, ''f:'' || f.id, est_essai(''f:'' || f.id) from factures f'),
    ('caisse_fondateur()', 'else ''à vérifier'' end from profils u', 'else ''à vérifier'' end, null, false from profils u'),
    ('caisse_fondateur()', 'where devise = ''EUR'' and statut in (''a_payer'',''declaree''))', 'where devise = ''EUR'' and statut in (''a_payer'',''declaree'') and not est_essai(''f:'' || factures.id))'),
    ('caisse_fondateur()', 'and commande_payee(c.id) and c.statut in', 'and commande_payee(c.id) and not est_essai(''c:'' || c.id) and c.statut in')) v(f, a, b) loop
    select pg_get_functiondef(('public.' || r.f)::regprocedure) into s; n := replace(s, r.a, r.b); if n = s then raise exception 'ancre % : %', r.f, r.a; end if; execute n; end loop; end $m$;
create or replace function public.finances_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare j date := (now() at time zone 'Europe/Madrid')::date; l date := date_trunc('week', now() at time zone 'Europe/Madrid')::date; mo date := date_trunc('month', now() at time zone 'Europe/Madrid')::date; an date := date_trunc('year', now() at time zone 'Europe/Madrid')::date; pm numeric; mm numeric; pub numeric; pubs numeric; cl int; cls int; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select round(avg(p.prix), 2), round(avg(p.prix - c.cout_eur), 2) into pm, mm from produits p join cj_produits c on c.produit_id = p.id where p.statut = 'publie' and p.vendeur_type = 'proprietaire' and p.devise = 'EUR';
  select coalesce(sum(montant), 0), coalesce(sum(montant) filter (where le >= l), 0) into pub, pubs from livre_entreprise where type = 'depense' and categorie = 'publicite' and annule_le is null;
  select count(*), count(*) filter (where p >= l) into cl, cls from (select client, min(jour) p from ventes_reelles() group by 1) x;
  return jsonb_build_object('buts', jsonb_build_object('jour', 146, 'semaine', 1020, 'mois', 4420, 'annee', 53040),
    'ventes', (select jsonb_build_object('jour', count(*) filter (where jour = j), 'semaine', count(*) filter (where jour >= l), 'mois', count(*) filter (where jour >= mo), 'annee', count(*) filter (where jour >= an), 'total', count(*), 'livrees', count(*) filter (where livree), 'valeur', coalesce(sum(valeur) filter (where jour >= l), 0)) from ventes_reelles()),
    'commandes', jsonb_build_object('payees', (select count(*) from commandes c where commande_payee(c.id) and not est_essai('c:' || c.id)) + (select count(*) from reservations r where r.payee_le is not null and not est_essai('r:' || r.id)),
      'attente', (select count(*) from commandes c where c.statut in ('nouvelle','acceptee') and not commande_payee(c.id) and not est_essai('c:' || c.id)) + (select count(*) from reservations r where r.statut in ('nouvelle','acceptee','paiement_declare') and not est_essai('r:' || r.id)), 'essais', (select count(*) from ventes_essai where ref !~ '^f:')),
    'encaisse', (select jsonb_build_object('semaine', coalesce(sum(montant) filter (where le >= l), 0), 'mois', coalesce(sum(montant) filter (where le >= mo), 0), 'annee', coalesce(sum(montant) filter (where le >= an), 0), 'total', coalesce(sum(montant), 0), 'cout_semaine', coalesce(sum(cout) filter (where le >= l), 0), 'cout', coalesce(sum(cout), 0)) from encaissements()),
    'depenses', (select jsonb_build_object('semaine', coalesce(sum(montant) filter (where le >= l), 0), 'total', coalesce(sum(montant), 0)) from livre_entreprise where type = 'depense' and annule_le is null),
    'cac', jsonb_build_object('pub', pub, 'pub_semaine', pubs, 'clients', cl, 'clients_semaine', cls, 'cout', case when cl > 0 then round(pub / cl, 2) end),
    'a_verifier', (select coalesce(sum(p.montant), 0) from paiements p join profils v on v.id = p.beneficiaire_id and v.role = 'fondateur' where p.statut = 'declare' and p.devise = 'EUR' and not est_essai('c:' || p.commande_id)), 'impayees', (select coalesce(sum(montant), 0) from factures f where devise = 'EUR' and statut in ('a_payer','declaree') and not est_essai('f:' || f.id)),
    'panier', pm, 'marge', mm, 'ca_but', round(1020 * pm), 'marge_but', round(1020 * mm), 'activites', (select coalesce(jsonb_agg(x order by x.m desc), '[]') from (select activite a, sum(montant) m, count(*) n from encaissements() group by 1) x), 'produits', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select coalesce((select titre from produits where id = produit_id), 'Produit retiré') a, sum(valeur) m, count(*) n from ventes_reelles() group by produit_id limit 10) x),
    'semaines', (select jsonb_agg(jsonb_build_object('le', d, 'n', ventes_semaine(d), 'm', (select coalesce(sum(montant), 0) from encaissements() e where e.le between d and d + 6)) order by d) from (select l - 7 * g d from generate_series(0, 5) g) z)); end $f$;
-- Résultats par département et par agent : seulement ce qui est mesuré
create or replace function public.performances_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('depts', (select jsonb_agg(x order by x.ordre) from (select d.ordre, d.nom, count(*) filter (where a.statut = 'actif') actifs, count(*) filter (where a.statut = 'alerte') alertes, coalesce(sum(b.essais), 0) + count(*) filter (where a.cle like 'c:%' and a.resultat !~ '^(Pas encore|Message prêt)') essais, coalesce(sum(b.signes), 0) + coalesce(sum(a.mesure) filter (where a.cle like 'c:%'), 0) signes, coalesce(sum(b.gagnes), 0) gagnes,
        (select count(*) from agents_historique h join agents_ia z on z.id = h.agent where z.dept = d.code and h.fait = 'Résultat' and h.le > now() - interval '7 days') progres
      from departements d join agents_ia a on a.dept = d.code and a.niveau = 3 left join brigade b on a.cle = 'b:' || b.id group by d.code, d.ordre, d.nom) x),
    'agents', (select coalesce(jsonb_agg(x), '[]') from (select a.id, a.nom, b.essais, b.signes, b.gagnes from agents_ia a join brigade b on a.cle = 'b:' || b.id where b.essais > 0 order by b.gagnes desc, b.signes desc, b.essais desc, a.id limit 10) x)); end $f$;
update public.agents_ia set objectif_semaine = 'Rapprocher l’entreprise de 1 020 ventes payées' where niveau = 1;
do $m$ declare f text; begin
  foreach f in array array['est_essai(text)','ventes_reelles()','reservation_payee()','marquer_essai(text,boolean)','livre_ajouter(text,text,numeric,date,text)','performances_fondateur()'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['marquer_essai(text,boolean)','livre_ajouter(text,text,numeric,date,text)','performances_fondateur()'] loop execute 'grant execute on function public.' || f || ' to authenticated'; end loop; end $m$;
