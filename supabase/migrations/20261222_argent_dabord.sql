-- 1. L'argent d'abord : une commande n'est acceptée que lorsque le vendeur a confirmé avoir reçu le paiement
create or replace function public.preparer_commande() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare p public.produits;
begin
  select * into p from public.produits where id = new.produit_id and statut = 'publie' for update;
  if not found then raise exception 'Produit indisponible'; end if;
  if p.vendeur_id = auth.uid() then raise exception 'Vous ne pouvez pas commander votre propre produit'; end if;
  if p.stock_disponible is not null and new.quantite > p.stock_disponible then raise exception 'Stock insuffisant : % % disponible(s)', p.stock_disponible, p.unite; end if;
  if not exists (select 1 from public.paiement_vendeur where vendeur_id = p.vendeur_id and length(trim(coalesce(instructions, ''))) >= 5) then
    raise exception 'Ce vendeur n’a pas encore relié son compte de réception : la commande n’est pas possible pour le moment.'; end if;
  new.client_id := auth.uid(); new.vendeur_id := p.vendeur_id; new.prix_unitaire := p.prix; new.devise := p.devise;
  new.statut := 'nouvelle'; new.livreur_id := null;
  return new;
end $f$;
create or replace function public.avancer_commande() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare moi uuid := auth.uid();
begin
  if public.contexte_serveur() or public.est_fondateur() then new.modifie_le := now(); return new; end if;
  if (new.client_id, new.vendeur_id, new.produit_id, new.quantite, new.prix_unitaire, new.devise, new.gps_lat, new.gps_lng)
     is distinct from (old.client_id, old.vendeur_id, old.produit_id, old.quantite, old.prix_unitaire, old.devise, old.gps_lat, old.gps_lng) then
    raise exception 'Ces champs ne peuvent pas être modifiés'; end if;
  if new.telephone_confirme_le is distinct from old.telephone_confirme_le and coalesce(current_setting('makciss.suivi', true), '') <> 'oui' then
    raise exception 'Ces champs ne peuvent pas être modifiés'; end if;
  if new.livreur_id is distinct from old.livreur_id then raise exception 'Le livreur est attribué par le fondateur'; end if;
  if new.statut <> old.statut then
    if new.statut in ('annulee', 'refusee') and exists (select 1 from public.paiements where commande_id = old.id and statut in ('declare', 'confirme')) then
      raise exception 'Un paiement est déjà enregistré : répondez d’abord au paiement, ou parlez-vous dans « Discuter ».'; end if;
    if moi = old.client_id and old.statut in ('nouvelle', 'acceptee') and new.statut = 'annulee' then null;
    elsif moi = old.vendeur_id and old.statut = 'nouvelle' and new.statut = 'refusee' then null;
    elsif moi = old.vendeur_id and old.statut = 'nouvelle' and new.statut = 'acceptee' then null; -- seulement si payé : voir paiement_exige
    elsif moi = old.vendeur_id and old.livreur_id is null and old.statut = 'acceptee' and new.statut = 'en_livraison' then null;
    elsif moi = old.client_id and old.livreur_id is null and old.statut = 'en_livraison' and new.statut = 'livree' then null;
    elsif moi = old.livreur_id and old.statut = 'acceptee' and new.statut = 'en_livraison' then null;
    elsif moi = old.livreur_id and old.statut = 'en_livraison' and new.statut = 'livree' then
      if coalesce(new.preuve_livraison, '') = '' then raise exception 'Photo de preuve obligatoire'; end if;
    else raise exception 'Changement d''état non autorisé'; end if;
  end if;
  new.modifie_le := now(); return new;
end $f$;
create or replace function public.paiement_exige() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if ((new.statut in ('acceptee','en_livraison','livree') and new.statut is distinct from old.statut) or (new.livreur_id is not null and new.livreur_id is distinct from old.livreur_id)) and not commande_payee(new.id) then
    raise exception 'Pas encore payé : le vendeur doit d’abord confirmer qu’il a reçu l’argent.'; end if; return new; end $f$;
create or replace function public.rendre_stock() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin if old.statut = 'acceptee' and new.statut in ('annulee','refusee','nouvelle') then update produits set stock_disponible = stock_disponible + new.quantite where id = new.produit_id and stock_disponible is not null; end if; return new; end $f$;
create or replace function public.declarer_paiement_commande(p_commande uuid, p_moyen text, p_reference text default null, p_preuve text default null) returns public.paiements language plpgsql security definer set search_path to 'public' as $f$
declare c public.commandes; p public.paiements;
begin
  select * into c from public.commandes where id = p_commande for update;
  if c.id is null or c.client_id <> auth.uid() then raise exception 'Commande introuvable.'; end if;
  if c.statut in ('refusee', 'annulee') then raise exception 'Cette commande est terminée : ne payez pas.'; end if;
  if exists (select 1 from public.paiements where commande_id = c.id and statut in ('declare', 'confirme')) then raise exception 'Un paiement est déjà déclaré pour cette commande.'; end if;
  if coalesce(trim(p_moyen), '') = '' then raise exception 'Indiquez comment vous avez payé.'; end if;
  if length(coalesce(trim(p_reference), '')) < 4 and coalesce(p_preuve, '') = '' then raise exception 'Ajoutez la référence du paiement ou la photo du reçu de votre banque.'; end if;
  insert into public.paiements(commande_id, payeur_id, beneficiaire_id, montant, devise, moyen, reference, preuve)
  values (c.id, c.client_id, c.vendeur_id, c.quantite * c.prix_unitaire, c.devise, left(trim(p_moyen), 60), left(nullif(trim(p_reference), ''), 120), p_preuve) returning * into p;
  perform public.notifier(c.vendeur_id, 'argent', 'Paiement à vérifier : ' || p.montant || ' ' || p.devise,
    'Le client dit avoir payé la commande ' || c.numero || ' (' || p.moyen || '). Regardez votre compte avant de confirmer.', '#portefeuille');
  return p;
end $f$;
create or replace function public.repondre_paiement(p_paiement uuid, p_recu boolean, p_motif text default null) returns public.paiements language plpgsql security definer set search_path to 'public' as $f$
declare p public.paiements;
begin
  select * into p from public.paiements where id = p_paiement for update;
  if p.id is null or p.beneficiaire_id <> auth.uid() then raise exception 'Paiement introuvable.'; end if;
  if p.statut <> 'declare' then raise exception 'Ce paiement a déjà reçu une réponse.'; end if;
  update public.paiements set statut = case when p_recu then 'confirme' else 'conteste' end,
    motif = case when p_recu then null else left(coalesce(nullif(trim(p_motif), ''), 'Rien reçu'), 300) end, repondu_le = now()
  where id = p.id returning * into p;
  if p_recu then update public.commandes set statut = 'acceptee' where id = p.commande_id and statut = 'nouvelle'; end if;
  perform public.notifier(p.payeur_id, 'argent',
    case when p_recu then 'Paiement confirmé par le vendeur' else 'Paiement contesté par le vendeur' end,
    case when p_recu then 'Le vendeur a bien reçu ' || p.montant || ' ' || p.devise || '. Votre reçu est dans votre portefeuille.'
         else 'Le vendeur dit ne pas avoir reçu ' || p.montant || ' ' || p.devise || ' : ' || p.motif || '. MAKCISS est prévenu.' end, '#portefeuille');
  if not p_recu then
    insert into public.notifications(profil_id, type, titre, corps, lien)
    select id, 'alerte', 'Litige de paiement ' || p.numero, p.montant || ' ' || p.devise || ' — ' || p.motif, '#portefeuille' from public.profils where role = 'fondateur';
  end if;
  return p;
end $f$;
-- Tant que rien n'est payé, seul le client est prévenu. Le vendeur et le propriétaire le sont quand l'argent est là.
create or replace function public.notif_commande() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare t text; e text;
begin
  select titre into t from public.produits where id = new.produit_id;
  if tg_op = 'INSERT' then return new; end if;
  if new.statut is distinct from old.statut then
    e := case new.statut when 'acceptee' then 'payée, le vendeur prépare le colis' when 'refusee' then 'refusée, ne payez pas' when 'en_livraison' then 'en route' when 'livree' then 'livrée' when 'annulee' then 'annulée' end;
    if e is not null then perform public.notifier(new.client_id, 'commande', 'Commande ' || new.numero || ' : ' || e, t, '#commandes'); end if;
    if new.statut = 'acceptee' then
      if not exists (select 1 from public.profils where id = new.vendeur_id and role = 'fondateur') then perform public.notifier(new.vendeur_id, 'commande', 'Commande payée ' || new.numero || ' : à envoyer', new.quantite || ' × ' || t, '#commandes'); end if;
      perform public.notifier_fondateurs('commande', 'Commande payée ' || new.numero, new.quantite || ' × ' || t, '#commandes');
    end if;
    if new.statut = 'livree' then perform public.notifier(new.vendeur_id, 'commande', 'Commande ' || new.numero || ' livrée', t, '#commandes'); end if;
  end if;
  if new.livreur_id is distinct from old.livreur_id and new.livreur_id is not null then
    perform public.notifier(new.livreur_id, 'livraison', 'Nouvelle livraison ' || new.numero, t || ' · ' || left(new.adresse_livraison, 80), '#commandes'); end if;
  return new;
end $f$;
alter policy pv_lire on public.paiement_vendeur using (public.est_fondateur() or exists (select 1 from public.commandes c where c.vendeur_id = paiement_vendeur.vendeur_id and c.client_id = auth.uid() and c.statut in ('nouvelle','acceptee','en_livraison','livree')));
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.suivi_automatique()'::regprocedure) into s;
  n := replace(replace(s, '''Commande passée''', '''Commande à payer : elle passe quand le vendeur a reçu l’argent'''), '''Commande acceptée : payez le vendeur pour qu’elle parte''', '''Paiement reçu : le vendeur prépare votre colis''');
  if n = s and position('le vendeur prépare votre colis' in s) = 0 then raise exception 'suivi'; end if; execute n;
  select pg_get_functiondef('public.agent_suivi()'::regprocedure) into s;
  n := replace(replace(replace(s, '(statut = ''nouvelle'' and modifie_le < now() - interval ''48 hours'')', '(statut = ''nouvelle'' and exists (select 1 from public.paiements pa where pa.commande_id = commandes.id and pa.statut = ''declare'' and pa.declare_le < now() - interval ''24 hours''))'),
    'Le vendeur n’a pas répondu depuis plus de 48 h.', 'Le client dit avoir payé depuis plus de 24 h et le vendeur n’a pas répondu.'), 'Payée mais aucun livreur attribué depuis plus de 24 h.', 'Payée depuis plus de 24 h mais le colis n’est pas parti.');
  if n = s and position('pa.declare_le' in s) = 0 then raise exception 'agent_suivi'; end if; execute n;
  select pg_get_functiondef('public.agent_encaisseur()'::regprocedure) into s;
  n := replace(s, 'where o.statut = ''acceptee'' and not exists', 'where o.statut in (''nouvelle'',''acceptee'') and not exists'); n := replace(n, 'where o.statut = ''acceptee'' and not commande_payee', 'where o.statut in (''nouvelle'',''acceptee'') and not commande_payee');
  if n = s and position('in (''nouvelle'',''acceptee'')' in s) = 0 then raise exception 'encaisseur'; end if; execute n;
  -- 2. Une formule payante s'ouvre seulement quand MAKCISS a vraiment reçu l'argent
  select pg_get_functiondef('public.confirmer_paiement(uuid[],boolean)'::regprocedure) into s;
  if position('fa.formule' in s) = 0 then
    n := replace(s, '    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)', '    if p_recu then insert into public.abonnements (vendeur_id, formule) select fa.vendeur_id, fa.formule from public.factures fa where fa.numero = r.numero and fa.formule is not null
      on conflict (vendeur_id) do update set formule = excluded.formule, depuis = now() where abonnements.formule is distinct from excluded.formule; end if;
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)');
    if n = s then raise exception 'confirmer'; end if; execute n; end if;
  for s in select pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('assistant_repond','assistance_secours') loop
    n := replace(replace(replace(replace(replace(s, 'Quand la commande est acceptée, vous payez le vendeur directement, puis il envoie le colis.', 'Vous commandez, vous payez le vendeur directement, il confirme avoir reçu l’argent, puis il envoie le colis.'),
      'Quand il accepte, vous payez directement le vendeur, puis il envoie le colis.', 'Payez ensuite le vendeur : la commande passe quand il a reçu l’argent, puis il envoie le colis.'),
      'envoyée au vendeur, il doit l’accepter', 'à payer : elle passe quand le vendeur a reçu l’argent'), 'acceptée par le vendeur, en préparation', 'payée, en préparation'),
      'case when p.acceptation_auto then '' Ce vendeur accepte les commandes automatiquement.'' else '' Le vendeur reçoit votre commande tout de suite.'' end', ''' Payez ensuite le vendeur : la commande passe quand il a reçu l’argent.''');
    n := replace(replace(replace(replace(n, 'enviado al vendedor, debe aceptarlo', 'por pagar: se confirma cuando el vendedor recibe el dinero'), 'aceptado por el vendedor, en preparación', 'pagado, en preparación'), 'sent to the seller, who must accept it', 'to pay: confirmed once the seller has received the money'), 'accepted by the seller, being prepared', 'paid, being prepared');
    execute n;
  end loop;
end $m$;
alter table public.factures add column if not exists formule text references public.formules(code);
create or replace function public.choisir_formule(p_code text) returns text language plpgsql security definer set search_path to 'public' as $f$
declare moi uuid := auth.uid(); r public.profils; f public.formules; x boolean; actuelle text;
begin
  select * into r from public.profils where id = moi;
  if r.id is null or r.role <> 'vendeur' or r.statut <> 'actif' then raise exception 'Réservé aux vendeurs vérifiés'; end if;
  select * into f from public.formules where code = p_code and actif; if not found then raise exception 'Formule inconnue'; end if;
  if exists (select 1 from public.factures where vendeur_id = moi and statut = 'a_payer' and cree_le < now() - interval '30 days') then raise exception 'Réglez d’abord vos factures de plus de 30 jours'; end if;
  select coalesce((select formule from public.abonnements where vendeur_id = moi), 'gratuit') into actuelle;
  if f.prix_eur = 0 and f.prix_xof = 0 then
    insert into public.abonnements (vendeur_id, formule) values (moi, p_code) on conflict (vendeur_id) do update set formule = excluded.formule, depuis = now() where abonnements.formule is distinct from excluded.formule;
  elsif actuelle <> p_code then
    if exists (select 1 from public.factures where vendeur_id = moi and type = 'abonnement' and periode = date_trunc('month', current_date)::date) then
      raise exception 'Vous avez déjà une facture d’abonnement ce mois-ci : la formule s’ouvre dès que MAKCISS a reçu l’argent. Pour en changer, écrivez-nous dans « Assistance ».'; end if;
    x := coalesce(r.pays, '') in ('Mali', 'Sénégal', 'Côte d’Ivoire', 'Côte d''Ivoire', 'Burkina Faso', 'Niger', 'Bénin', 'Togo', 'Guinée-Bissau');
    insert into public.factures (vendeur_id, type, libelle, periode, montant, devise, formule) values (moi, 'abonnement', 'Abonnement ' || f.nom || ' — ' || to_char(current_date, 'MM/YYYY'), date_trunc('month', current_date)::date, case when x then f.prix_xof else f.prix_eur end, case when x then 'XOF' else 'EUR' end, p_code);
    perform public.notifier(moi, 'argent', 'Abonnement ' || f.nom || ' : à payer', 'La formule s’ouvre dès que MAKCISS a reçu votre paiement.', '#argent');
  end if;
  insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (moi, coalesce(nullif(r.entreprise, ''), r.nom), 'Formule choisie', coalesce(nullif(r.entreprise, ''), r.nom), actuelle, p_code);
  return p_code;
end $f$;
-- 3. Un téléphone ne reçoit que les notifications du compte ouvert dessus
create or replace function public.appareil_a_moi(p_endpoint text, p_p256dh text, p_auth text, p_appareil text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if auth.uid() is null then raise exception 'Connexion requise'; end if;
  delete from push_abonnements where endpoint = p_endpoint and profil_id <> auth.uid();
  insert into push_abonnements (profil_id, endpoint, p256dh, auth, appareil) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_appareil, 120)) on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth; end $f$;
create or replace function public.oublier_appareil(p_endpoint text) returns void language sql security definer set search_path to 'public' as $f$ delete from push_abonnements where endpoint = p_endpoint and profil_id = auth.uid() $f$;
revoke all on function public.appareil_a_moi(text,text,text,text), public.oublier_appareil(text) from public, anon;
grant execute on function public.appareil_a_moi(text,text,text,text), public.oublier_appareil(text) to authenticated;
-- Reprise de l'existant : commandes acceptées sans paiement remises « à payer », formules payantes jamais payées refermées
update public.commandes c set statut = 'nouvelle' where statut = 'acceptee' and not public.commande_payee(c.id);
update public.factures fa set formule = a.formule from public.abonnements a where a.vendeur_id = fa.vendeur_id and fa.type = 'abonnement' and fa.formule is null and fa.statut in ('a_payer','declaree');
update public.abonnements a set formule = 'gratuit' where formule <> 'gratuit' and not exists (select 1 from public.factures f where f.vendeur_id = a.vendeur_id and f.type = 'abonnement' and f.statut = 'payee');
