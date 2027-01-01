-- Commandes du marché : un seul message par étape pour le client (il en recevait deux ou trois),
-- le vendeur est prévenu d'une nouvelle commande et d'une annulation, et la personne concernée est relancée quand une commande bloque.
create or replace function public.notif_commande() returns trigger language plpgsql security definer set search_path = public as $f$
declare t text; e text; pro boolean := not exists (select 1 from profils where id = new.vendeur_id and role = 'fondateur');
begin
  select titre into t from produits where id = new.produit_id;
  if tg_op = 'INSERT' then
    perform notifier_fondateurs('commande', 'Nouvel achat, à payer : ' || new.numero, new.quantite || ' × ' || t, '#prive/caisse');
    if pro then perform notifier(new.vendeur_id, 'commande', 'Nouvelle commande ' || new.numero || ' : le client doit payer', new.quantite || ' × ' || t, '#commandes'); end if;
    return new;
  end if;
  if new.statut is distinct from old.statut then
    e := case new.statut when 'acceptee' then 'payée, le vendeur prépare le colis' when 'refusee' then 'refusée, ne payez pas' when 'en_livraison' then 'en route' when 'livree' then 'livrée' when 'annulee' then 'annulée' end;
    -- « Paiement confirmé par le vendeur » part au même moment (repondre_paiement) : pas de second message
    if e is not null and not (new.statut = 'acceptee' and exists (select 1 from paiements where commande_id = new.id and statut = 'confirme' and repondu_le = now())) then
      perform notifier(new.client_id, 'commande', 'Commande ' || new.numero || ' : ' || e, t || case when new.statut = 'en_livraison' and new.livreur_id is null then '. À l’arrivée, touchez « J’ai reçu mon colis ».' else '' end, '#commandes');
    end if;
    if new.statut = 'acceptee' then
      if pro then perform notifier(new.vendeur_id, 'commande', 'Commande payée ' || new.numero || ' : à envoyer', new.quantite || ' × ' || t, '#commandes'); end if;
      perform notifier_fondateurs('argent', 'Achat payé ' || new.numero || ' : votre part ' || part_makciss(new.id) || ' ' || new.devise, new.quantite || ' × ' || t, '#prive/caisse');
    end if;
    -- un vendeur reçoit déjà « Vente livrée : bravo ! » avec sa commission
    if new.statut = 'livree' and not pro then perform notifier(new.vendeur_id, 'commande', 'Commande ' || new.numero || ' livrée', t, '#commandes'); end if;
    if new.statut = 'annulee' and pro then perform notifier(new.vendeur_id, 'commande', 'Commande ' || new.numero || ' : annulée', t, '#commandes'); end if;
  end if;
  if new.livreur_id is distinct from old.livreur_id and new.livreur_id is not null then
    perform notifier(new.livreur_id, 'livraison', 'Nouvelle livraison ' || new.numero, t || ' · ' || left(new.adresse_livraison, 80), '#commandes'); end if;
  return new;
end $f$;

create or replace function public.suivi_automatique() returns trigger language plpgsql security definer set search_path = public as $f$
declare e text;
begin
  if tg_op = 'INSERT' then e := case when new.statut = 'acceptee' then 'acceptee' else 'commandee' end;
  elsif new.statut is distinct from old.statut then
    e := case new.statut when 'acceptee' then 'acceptee' when 'refusee' then 'refusee' when 'annulee' then 'annulee' when 'en_livraison' then 'pris_en_charge' when 'livree' then 'livree' end;
  elsif new.livreur_id is distinct from old.livreur_id and new.livreur_id is not null then e := 'livreur';
  end if;
  if e is null then return new; end if;
  insert into suivi_colis (commande_id, etape, auteur) values (new.id, e, auth.uid());
  -- les autres étapes sont déjà annoncées par notif_commande
  if e in ('commandee', 'livreur') then
    perform notifier(new.client_id, 'suivi', case e when 'commandee' then 'Commande à payer : elle passe quand le vendeur a reçu l’argent' else 'Un livreur s’occupe de votre colis' end || ' · ' || new.numero, 'Ouvrez « Commandes » pour voir le suivi.', '#commandes');
  end if;
  return new;
end $f$;

create or replace function public.agent_suivi() returns integer language plpgsql security definer set search_path = public as $f$
declare r record; n integer := 0; k integer;
begin
  for r in select id, numero, statut, modifie_le, client_id, vendeur_id, livreur_id from commandes
           where (statut = 'nouvelle' and exists (select 1 from paiements pa where pa.commande_id = commandes.id and pa.statut = 'declare' and pa.declare_le < now() - interval '24 hours'))
              or (statut = 'acceptee' and livreur_id is null and commande_payee(id) and modifie_le < now() - interval '24 hours')
              or (statut = 'en_livraison' and modifie_le < now() - interval '5 days') loop
    k := alerter('suivi', case when r.statut = 'en_livraison' then 'urgent' else 'attention' end,
      'Commande ' || r.numero || ' bloquée',
      case r.statut when 'nouvelle' then 'Le client dit avoir payé depuis plus de 24 h et le vendeur n’a pas répondu.'
                    when 'acceptee' then 'Payée depuis plus de 24 h mais le colis n’est pas parti.'
                    else 'En livraison depuis plus de 5 jours : le client attend.' end,
      'commande', r.id, 'cmd-' || r.id || '-' || r.statut);
    n := n + k;
    if k > 0 then -- la personne qui peut débloquer est prévenue une fois, en même temps que le fondateur
      if r.statut = 'nouvelle' then perform notifier(r.vendeur_id, 'argent', 'Le client attend votre réponse · ' || r.numero, 'Regardez votre compte, puis dites si l’argent est arrivé.', '#portefeuille');
      elsif r.statut = 'acceptee' then perform notifier(r.vendeur_id, 'commande', 'Colis à envoyer · ' || r.numero, 'La commande est payée depuis plus de 24 heures.', '#commandes');
      elsif r.livreur_id is null then perform notifier(r.client_id, 'commande', 'Avez-vous reçu votre colis ? · ' || r.numero, 'Si oui, touchez « J’ai reçu mon colis ». Sinon, écrivez au vendeur.', '#commandes');
      else perform notifier(r.livreur_id, 'livraison', 'Livraison à terminer · ' || r.numero, 'Le client attend depuis plus de 5 jours.', '#commandes'); end if;
    end if;
  end loop;
  perform agent_passage('suivi', n || ' nouvelle(s) alerte(s), ' || (select count(*) from prive_alertes where agent = 'suivi' and statut = 'ouverte') || ' ouverte(s) au total');
  return n;
end $f$;
