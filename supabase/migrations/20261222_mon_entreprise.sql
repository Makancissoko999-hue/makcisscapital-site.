-- Mon entreprise : les agents sont les travailleurs. But commun : regagner l'argent dépensé, puis grandir.
create table if not exists public.livre_entreprise (id uuid primary key default gen_random_uuid(), type text not null check (type in ('depense','gain')), libelle text not null check (length(libelle) between 2 and 120), montant numeric(12,2) not null check (montant > 0 and montant <= 1000000), le date not null default current_date, annule_le timestamptz, cree_le timestamptz not null default now());
create table if not exists public.paliers_atteints (code text primary key, le timestamptz not null default now());
create table if not exists public.visions (le date primary key, code text not null, constat text not null, action text not null, section text, horizon text, cree_le timestamptz not null default now());
alter table public.livre_entreprise enable row level security; alter table public.paliers_atteints enable row level security; alter table public.visions enable row level security;
revoke all on public.livre_entreprise, public.paliers_atteints, public.visions from anon, authenticated;
alter table public.prive_postes add column if not exists service text not null default 'Direction';
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
('visionnaire','Visionnaire','Voir plus loin','Lit chaque jour les vrais chiffres, trouve ce qui bloque les revenus et fixe le cap de toute l’équipe.',array['Promettre un gain','Inventer un chiffre'],1,'base','une fois par jour',40),
('financier','Directeur financier','Regagner l’argent dépensé','Compare l’argent gagné à l’argent dépensé, compte les ventes qui manquent et annonce chaque palier franchi.',array['Toucher à l’argent','Compter un gain non reçu'],1,'base','toutes les heures',41) on conflict do nothing;
update public.prive_postes set service = case
 when code in ('radar_fournisseurs','radar_canada','radar_europe','radar_monde','prospecteur','acheteurs','chasseur_vendeurs','chercheur','chercheur_contacts','besoins','solutions','guetteur','comprendre','selectionneur') then 'Recherche'
 when code in ('courtier','negociateur','apporteur','envoyeur','accords','cj','vitrines','suivi','caissier') then 'Ventes'
 when code in ('annonceur','publicitaire','mesureur','redacteur','journaliste') then 'Publicité'
 when code in ('tresorier','financier','repetiteur') then 'Finances'
 when code in ('analyste','apprentissage','professeur','veille') then 'Académie'
 when code in ('sentinelle','controleur','auditeur','traceur','verificateur') then 'Contrôle' else 'Direction' end;

-- Seulement l'argent vraiment gagné : commissions payées, marge des ventes payées ET commandées, gains notés par le fondateur
create or replace function public.gains_entreprise() returns table(le date, source text, libelle text, montant numeric) language sql stable security definer set search_path to 'public' as $f$
  with b as (
    select coalesce(f.payee_le, f.cree_le)::date le, 'Commission' source, f.libelle, f.montant, f.devise from factures f where f.statut = 'payee'
    union all select r.maj_le::date, 'Vente', r.titre, r.quantite * (r.prix_unitaire - coalesce((select c.cout_eur from cj_produits c where c.produit_id = r.produit_id limit 1), 0)), r.devise from reservations r where r.statut in ('commandee','livree')
    union all select o.modifie_le::date, 'Vente', p.titre, o.quantite * (o.prix_unitaire - coalesce((select c.cout_eur from cj_produits c where c.produit_id = o.produit_id limit 1), 0)), o.devise from commandes o join profils v on v.id = o.vendeur_id and v.role = 'fondateur' left join produits p on p.id = o.produit_id where o.statut = 'livree'
    union all select v.paye_le::date, 'Partenaire', v.reference, v.commission, v.devise from ventes_partenaires v where v.paye_le is not null
    union all select l.le, 'Noté par vous', l.libelle, l.montant, 'EUR' from livre_entreprise l where l.type = 'gain' and l.annule_le is null)
  select b.le, b.source, b.libelle, round(case b.devise when 'EUR' then b.montant else b.montant / 655.957 end, 2) from b where b.devise in ('EUR','XOF') $f$;

create or replace function public.bilan_entreprise() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with d as (select coalesce(sum(montant), 0) t from livre_entreprise where type = 'depense' and annule_le is null), g as (select coalesce(sum(montant), 0) t from gains_entreprise()),
    mo as (select coalesce(max(s), 0) m from (select sum(montant) s from gains_entreprise() group by date_trunc('month', le)) x),
    ma as (select round(avg(p.prix - c.cout_eur), 2) m from produits p join cj_produits c on c.produit_id = p.id join profils v on v.id = p.vendeur_id where p.statut = 'publie' and v.role = 'fondateur' and p.devise = 'EUR' and p.prix > c.cout_eur),
    ve as (select count(*) n from profils where role = 'vendeur' and statut = 'actif')
  select jsonb_build_object('depense', d.t, 'gagne', g.t, 'reste', greatest(d.t - g.t, 0), 'marge', ma.m, 'ventes_a_faire', case when d.t > g.t and ma.m > 0 then ceil((d.t - g.t) / ma.m) end,
    'paliers', jsonb_build_array(jsonb_build_object('code','premier','titre','Gagner le premier euro','fait',least(g.t, 1),'but',1), jsonb_build_object('code','rembourse','titre','Regagner l’argent dépensé','fait',greatest(least(g.t, d.t), 0),'but',d.t),
      jsonb_build_object('code','mois100','titre','Gagner 100 € en un mois','fait',greatest(least(mo.m, 100), 0),'but',100), jsonb_build_object('code','vendeurs10','titre','Avoir 10 vendeurs actifs','fait',least(ve.n, 10),'but',10), jsonb_build_object('code','mois1000','titre','Gagner 1 000 € en un mois','fait',greatest(least(mo.m, 1000), 0),'but',1000))) from d, g, mo, ma, ve $f$;

create or replace function public.agent_financier() returns int language plpgsql security definer set search_path to 'public' as $f$
declare b jsonb := bilan_entreprise(); p jsonb; n int := 0; begin
  for p in select * from jsonb_array_elements(b->'paliers') loop
    if (p->>'but')::numeric > 0 and (p->>'fait')::numeric >= (p->>'but')::numeric then
      insert into paliers_atteints (code) values (p->>'code') on conflict do nothing;
      if found then n := n + 1; perform tracer('Directeur financier', 'palier franchi', p->>'titre', null); perform notifier_fondateurs('rappel', 'Palier franchi : ' || (p->>'titre'), 'Toute l’équipe passe au palier suivant.', '#prive/entreprise'); end if;
    end if; end loop;
  perform agent_passage('financier', case when (b->>'depense')::numeric = 0 then (b->>'gagne') || ' € gagné(s) · dépenses à noter' else (b->>'gagne') || ' € regagné(s) sur ' || (b->>'depense') || ' €' || coalesce(' · environ ' || (b->>'ventes_a_faire') || ' vente(s) à faire', '') end); return n; end $f$;

create or replace function public.agent_visionnaire() returns text language plpgsql security definer set search_path to 'public' as $f$
declare c text; k text; a text; s text; hz text; part int; vis int; res int; nouv int; av int; best text; sect record; ancien text; begin
  select coalesce(sum(m.partages), 0), coalesce(sum(m.visites), 0), coalesce(sum(m.reservations), 0) into part, vis, res from mesure_canaux() m;
  select count(*) into nouv from reservations where statut in ('nouvelle','paiement_declare');
  select count(*) into av from produits p join profils v on v.id = p.vendeur_id where v.role = 'fondateur' and p.statut = 'publie';
  select r.titre into best from reservations r where r.statut in ('payee','commandee','livree') group by r.titre order by sum(r.quantite) desc limit 1;
  if nouv > 0 then c := 'repondre'; k := nouv || ' client(s) attendent votre réponse.'; a := 'Répondre à la réservation'; s := 'Ventes et publicités';
  elsif av = 0 then c := 'produit'; k := 'Aucun produit n’est en vente.'; a := 'Mettre un produit en vente'; s := 'Produits CJ (vente sans stock)';
  elsif vendeur_identite() is null then c := 'identite'; k := av || ' produit(s) en vente, mais aucun client ne peut être accepté tant que « Qui vend ? » est vide.'; a := 'Remplir « Qui vend ? »'; s := 'Ventes et publicités';
  elsif best is not null then c := 'repeter'; k := '« ' || best || ' » se vend : c’est lui qu’il faut montrer partout.'; a := 'Repartager ce produit'; s := 'Ventes et publicités';
  elsif part = 0 then c := 'partager'; k := av || ' produit(s) en vente, 0 publicité partagée : personne ne les voit.'; a := 'Partager une publicité'; s := 'Ventes et publicités';
  elsif vis < 30 then c := 'visites'; k := part || ' partage(s), ' || vis || ' visite(s). Il en faut plus pour juger un produit.'; a := 'Partager dans un nouveau groupe'; s := 'Ventes et publicités';
  elsif res = 0 then c := 'prix'; k := vis || ' visite(s) et aucune réservation : le prix ou le produit ne convainc pas.'; a := 'Essayer un autre produit'; s := 'Produits CJ (vente sans stock)';
  else c := 'conclure'; k := res || ' réservation(s), aucune vente payée encore.'; a := 'Suivre les réservations'; s := 'Ventes et publicités'; end if;
  select r.secteur, count(*) n into sect from prive_radar r where r.secteur is not null and coalesce(r.date_limite, r.publie + 30) >= current_date group by 1 order by 2 desc limit 1;
  hz := case when sect.n > 0 then 'Demande la plus forte vue par les radars : ' || sect.secteur || ' (' || sect.n || ' achats ouverts). Vendeurs à chercher en priorité dans ce secteur.' end;
  select v.code into ancien from visions v where v.le < current_date order by v.le desc limit 1;
  insert into visions as v (le, code, constat, action, section, horizon) values (current_date, c, k, a, s, hz) on conflict (le) do update set code = excluded.code, constat = excluded.constat, action = excluded.action, section = excluded.section, horizon = excluded.horizon;
  if ancien is distinct from c and not exists (select 1 from notifications n where n.type = 'rappel' and n.lien = '#prive/entreprise' and n.cree_le > now() - interval '20 hours') then perform notifier_fondateurs('rappel', 'Le cap du jour : ' || a, k, '#prive/entreprise'); end if;
  perform agent_passage('visionnaire', 'Cap : ' || a); return c; end $f$;

create or replace function public.entreprise_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return bilan_entreprise() || jsonb_build_object('cap', (select to_jsonb(v) from visions v order by v.le desc limit 1),
    'livre', (select coalesce(jsonb_agg(x), '[]') from (select id, type, libelle, montant, le from livre_entreprise where annule_le is null order by le desc, cree_le desc limit 60) x),
    'gains', (select coalesce(jsonb_agg(x), '[]') from (select * from gains_entreprise() where source <> 'Noté par vous' order by le desc limit 30) x),
    'services', (select jsonb_agg(jsonb_build_object('nom', service, 'gens', gens) order by o) from (select p.service, min(array_position(array['Direction','Finances','Ventes','Publicité','Recherche','Académie','Contrôle'], p.service)) o, jsonb_agg(jsonb_build_object('nom', p.nom, 'poste', p.poste, 'resultat', a.resultat, 'quand', a.dernier_passage, 'actif', coalesce(a.dernier_passage > now() - interval '26 hours' and a.statut = 'ok', false)) order by p.ordre, p.nom) gens from prive_postes p left join prive_agents a on a.nom = p.nom group by p.service) z)); end $f$;

create or replace function public.livre_ajouter(p_type text, p_libelle text, p_montant numeric, p_le date default current_date) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare i uuid; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_type is null or p_type not in ('depense','gain') then raise exception 'Choisissez dépense ou gain'; end if;
  if length(trim(coalesce(p_libelle, ''))) < 2 then raise exception 'Écrivez ce que c’est'; end if;
  if p_montant is null or p_montant <= 0 or p_montant > 1000000 then raise exception 'Écrivez un montant correct'; end if;
  if p_le > current_date then raise exception 'La date est dans le futur'; end if;
  insert into livre_entreprise (type, libelle, montant, le) values (p_type, left(trim(p_libelle), 120), round(p_montant, 2), coalesce(p_le, current_date)) returning id into i;
  perform tracer('Fondateur', p_type || ' noté(e)', left(trim(p_libelle), 120), round(p_montant, 2) || ' EUR'); perform agent_financier(); return i; end $f$;
create or replace function public.livre_annuler(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
declare l livre_entreprise; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  update livre_entreprise set annule_le = now() where id = p_id and annule_le is null returning * into l; if not found then raise exception 'Ligne introuvable'; end if;
  perform tracer('Fondateur', l.type || ' annulé(e)', l.libelle, l.montant || ' EUR'); perform agent_financier(); end $f$;

revoke all on function public.gains_entreprise(), public.bilan_entreprise(), public.agent_financier(), public.agent_visionnaire(), public.entreprise_fondateur(), public.livre_ajouter(text,text,numeric,date), public.livre_annuler(uuid) from public, anon, authenticated;
grant execute on function public.entreprise_fondateur(), public.livre_ajouter(text,text,numeric,date), public.livre_annuler(uuid) to authenticated;
select cron.schedule('agent-financier', '58 * * * *', 'select public.agent_financier()'); select cron.schedule('agent-visionnaire', '34 7 * * *', 'select public.agent_visionnaire()');
