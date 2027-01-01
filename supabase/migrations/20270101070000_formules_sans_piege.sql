-- Formules : un mois payé se rouvre sans repayer, une demande jamais payée s'annule, et elle ne bloque plus le vendeur.
alter table public.factures drop constraint if exists factures_vendeur_id_type_periode_key;
create unique index if not exists factures_un_abonnement_par_mois on public.factures (vendeur_id, type, periode) where statut <> 'annulee';

create or replace function public.facturer_abonnement(p_vendeur uuid, p_mois date) returns integer language plpgsql security definer set search_path = public as $f$
declare f record; pays text; xof boolean; n integer;
begin
  select fo.* into f from abonnements a join formules fo on fo.code = a.formule where a.vendeur_id = p_vendeur;
  if f is null or (f.prix_eur = 0 and f.prix_xof = 0) then return 0; end if;
  select p.pays into pays from profils p where p.id = p_vendeur;
  xof := coalesce(pays, '') in ('Mali', 'Sénégal', 'Côte d’Ivoire', 'Côte d''Ivoire', 'Burkina Faso', 'Niger', 'Bénin', 'Togo', 'Guinée-Bissau');
  insert into factures (vendeur_id, type, libelle, periode, montant, devise)
  values (p_vendeur, 'abonnement', 'Abonnement ' || f.nom || ' — ' || to_char(p_mois, 'MM/YYYY'), date_trunc('month', p_mois)::date,
          case when xof then f.prix_xof else f.prix_eur end, case when xof then 'XOF' else 'EUR' end)
  on conflict (vendeur_id, type, periode) where statut <> 'annulee' do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform notifier(p_vendeur, 'argent', 'Abonnement ' || f.nom, 'Votre facture du mois est prête dans « Mon argent ».', '#argent'); end if;
  return n;
end $f$;

create or replace function public.choisir_formule(p_code text) returns text language plpgsql security definer set search_path = public as $f$
declare moi uuid := auth.uid(); r profils; f formules; x boolean; actuelle text; e factures;
begin
  select * into r from profils where id = moi for update;
  if r.id is null or r.role <> 'vendeur' or r.statut <> 'actif' then raise exception 'Réservé aux vendeurs vérifiés'; end if;
  select * into f from formules where code = p_code and actif; if not found then raise exception 'Formule inconnue'; end if;
  select coalesce((select formule from abonnements where vendeur_id = moi), 'gratuit') into actuelle;
  -- une demande jamais payée et jamais ouverte s'annule quand le vendeur change d'avis (formule n'est remplie que sur les demandes)
  update factures set statut = 'annulee' where vendeur_id = moi and type = 'abonnement' and statut = 'a_payer' and formule is not null and formule <> actuelle and formule <> p_code;
  if exists (select 1 from factures where vendeur_id = moi and statut = 'a_payer' and cree_le < now() - interval '30 days') then raise exception 'Réglez d’abord vos factures de plus de 30 jours'; end if;
  if f.prix_eur = 0 and f.prix_xof = 0 then
    insert into abonnements (vendeur_id, formule) values (moi, p_code) on conflict (vendeur_id) do update set formule = excluded.formule, depuis = now() where abonnements.formule is distinct from excluded.formule;
  elsif actuelle <> p_code then
    select * into e from factures where vendeur_id = moi and type = 'abonnement' and periode = date_trunc('month', current_date)::date and statut <> 'annulee';
    if e.id is not null then
      if e.statut = 'payee' and (e.formule = p_code or (e.formule is null and e.libelle like 'Abonnement ' || f.nom || ' — %')) then
        insert into abonnements (vendeur_id, formule) values (moi, p_code) on conflict (vendeur_id) do update set formule = excluded.formule, depuis = now() where abonnements.formule is distinct from excluded.formule;
        perform notifier(moi, 'argent', 'Formule ' || f.nom || ' rouverte', 'Votre mois est déjà payé : rien à régler.', '#argent');
      elsif e.statut = 'payee' then raise exception 'Vous avez déjà payé une autre formule ce mois-ci. Pour en changer, écrivez-nous dans « Assistance ».';
      else raise exception 'Vous avez déjà une facture d’abonnement ce mois-ci : la formule s’ouvre dès que MAKCISS a reçu l’argent. Pour en changer, écrivez-nous dans « Assistance ».'; end if;
    else
      x := coalesce(r.pays, '') in ('Mali', 'Sénégal', 'Côte d’Ivoire', 'Côte d''Ivoire', 'Burkina Faso', 'Niger', 'Bénin', 'Togo', 'Guinée-Bissau');
      insert into factures (vendeur_id, type, libelle, periode, montant, devise, formule) values (moi, 'abonnement', 'Abonnement ' || f.nom || ' — ' || to_char(current_date, 'MM/YYYY'), date_trunc('month', current_date)::date, case when x then f.prix_xof else f.prix_eur end, case when x then 'XOF' else 'EUR' end, p_code);
      perform notifier(moi, 'argent', 'Abonnement ' || f.nom || ' : à payer', 'La formule s’ouvre dès que MAKCISS a reçu votre paiement.', '#argent');
    end if;
  end if;
  insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (moi, coalesce(nullif(r.entreprise, ''), r.nom), 'Formule choisie', coalesce(nullif(r.entreprise, ''), r.nom), actuelle, p_code);
  return p_code;
end $f$;

create or replace function public.agent_tresorier() returns integer language plpgsql security definer set search_path = public as $f$
declare r record; n integer := 0; relances integer := 0; ab integer := 0;
begin
  -- une demande de formule jamais payée s'efface seule après 14 jours : rien n'a été ouvert, rien n'est dû
  update factures f set statut = 'annulee' where f.type = 'abonnement' and f.statut = 'a_payer' and f.formule is not null and f.cree_le < now() - interval '14 days'
    and f.formule <> coalesce((select a.formule from abonnements a where a.vendeur_id = f.vendeur_id), 'gratuit');
  for r in select vendeur_id from abonnements a join formules f on f.code = a.formule where f.prix_eur > 0 or f.prix_xof > 0 loop
    ab := ab + facturer_abonnement(r.vendeur_id, current_date);
  end loop;
  for r in select f.id, f.vendeur_id, f.numero, f.montant, f.devise, f.formule is not null and f.formule <> coalesce((select a.formule from abonnements a where a.vendeur_id = f.vendeur_id), 'gratuit') demande from factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '7 days'
             and (f.relance_le is null or f.relance_le < now() - interval '7 days') loop
    perform notifier(r.vendeur_id, 'argent', 'Facture ' || r.numero || ' en attente',
      'Montant : ' || r.montant || ' ' || r.devise || case when r.demande then '. La formule s’ouvre après le paiement. Vous n’en voulez plus ? Annulez la demande dans « Mon argent ».' else '. Réglez-la depuis « Mon argent » pour garder votre boutique active.' end, '#argent');
    update factures set relance_le = now() where id = r.id;
    relances := relances + 1;
  end loop;
  for r in select f.vendeur_id, count(*) nb, string_agg(f.montant || ' ' || f.devise, ' + ') du from factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '30 days' group by f.vendeur_id loop
    n := n + alerter('tresorier', 'attention', 'Vendeur en retard de paiement',
      r.nb || ' facture(s) de plus de 30 jours : ' || r.du || '. À toi de décider (rappel, geste, suspension).',
      'profil', r.vendeur_id, 'retard-' || r.vendeur_id || '-' || to_char(now(), 'IYYY-IW'));
  end loop;
  for r in select count(*) nb from factures where statut = 'declaree' and declaree_le < now() - interval '48 hours' having count(*) > 0 loop
    n := n + alerter('tresorier', 'attention', r.nb || ' paiement(s) déclaré(s) à vérifier',
      'Des vendeurs disent avoir payé il y a plus de 48 h. Confirme ou rejette dans Privé > Argent.', null, null, 'declares-' || to_char(now(), 'YYYYMMDD'));
  end loop;
  perform agent_passage('tresorier', ab || ' abonnement(s) facturé(s), ' || relances || ' relance(s), ' || n || ' alerte(s)');
  return n;
end $f$;
