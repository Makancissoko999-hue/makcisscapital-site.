-- L'agent Suivi respecte le délai annoncé par le vendeur, montre « Un problème ? » au client, prévient l'acheteur d'un colis
-- pas parti après 5 jours, et réveille le livreur qui n'est pas passé chercher le colis.
create or replace function agent_suivi() returns integer language plpgsql security definer set search_path to 'public' as $f$
declare r record; n integer := 0; k integer;
begin
  for r in select z.*, exists (select 1 from signalements s where s.auteur_id = z.client_id and s.statut = 'ouvert' and s.details like 'Commande ' || z.numero || ' ·%') as signale from (
      select c.id, c.numero, c.client_id, c.vendeur_id, c.livreur_id, greatest(5, coalesce(p.delai_max, 0)) as jours,
        case when c.statut = 'nouvelle' and exists (select 1 from paiements pa where pa.commande_id = c.id and pa.statut = 'declare' and pa.declare_le < now() - interval '24 hours') then 'nouvelle'
          when c.statut = 'acceptee' and exists (select 1 from paiements pa where pa.commande_id = c.id and pa.statut = 'confirme' and pa.repondu_le < now() - interval '5 days') then 'retard'
          when c.statut = 'acceptee' and commande_payee(c.id) and c.modifie_le < now() - interval '24 hours' then case when c.livreur_id is null then 'acceptee' else 'a_recuperer' end
          when c.statut = 'en_livraison' and c.modifie_le < now() - make_interval(days => greatest(5, coalesce(p.delai_max, 0))) then 'en_livraison' end as cas
      from commandes c left join produits p on p.id = c.produit_id where c.statut in ('nouvelle', 'acceptee', 'en_livraison')) z where z.cas is not null loop
    k := alerter('suivi', case when r.cas in ('en_livraison', 'retard') then 'urgent' else 'attention' end, 'Commande ' || r.numero || ' bloquée',
      case r.cas when 'nouvelle' then 'Le client dit avoir payé depuis plus de 24 h et le vendeur n’a pas répondu.'
        when 'acceptee' then 'Payée depuis plus de 24 h mais le colis n’est pas parti.'
        when 'a_recuperer' then 'Un livreur est choisi depuis plus de 24 h mais le colis n’est pas parti.'
        when 'retard' then 'Payée depuis plus de 5 jours et le colis n’est toujours pas parti. Le client est prévenu.'
        else 'En livraison depuis plus de ' || r.jours || ' jours : le client attend.' end, 'commande', r.id, 'cmd-' || r.id || '-' || r.cas);
    n := n + k;
    if k > 0 then -- la personne qui peut débloquer est prévenue une fois, en même temps que le fondateur
      if r.cas = 'nouvelle' then perform notifier(r.vendeur_id, 'argent', 'Le client attend votre réponse · ' || r.numero, 'Regardez votre compte, puis dites si l’argent est arrivé.', '#portefeuille');
      elsif r.cas = 'acceptee' then perform notifier(r.vendeur_id, 'commande', 'Colis à envoyer · ' || r.numero, 'La commande est payée depuis plus de 24 heures.', '#commandes');
      elsif r.cas = 'a_recuperer' then perform notifier(r.livreur_id, 'livraison', 'Colis à récupérer · ' || r.numero, 'Le vendeur vous attend depuis plus de 24 heures.', '#commandes');
      elsif r.cas = 'retard' then
        perform notifier(r.vendeur_id, 'commande', 'Colis à envoyer · ' || r.numero, 'La commande est payée depuis plus de 5 jours. Le client est prévenu du retard.', '#commandes');
        if not r.signale then perform notifier(r.client_id, 'commande', 'Votre colis n’est pas encore parti · ' || r.numero, 'Écrivez au vendeur, ou touchez « Un problème ? » sur votre commande.', '#commandes'); end if;
      elsif r.livreur_id is null then
        if not r.signale then perform notifier(r.client_id, 'commande', 'Avez-vous reçu votre colis ? · ' || r.numero, 'Si oui, touchez « J’ai reçu mon colis ». Sinon, touchez « Un problème ? ».', '#commandes'); end if;
      else perform notifier(r.livreur_id, 'livraison', 'Livraison à terminer · ' || r.numero, 'Le client attend depuis plus de 5 jours.', '#commandes'); end if;
    end if;
  end loop;
  perform agent_passage('suivi', n || ' nouvelle(s) alerte(s), ' || (select count(*) from prive_alertes where agent = 'suivi' and statut = 'ouverte') || ' ouverte(s) au total');
  return n;
end $f$;
-- L'acheteur d'un colis en retard reçoit aussi un email
do $m$ declare d text := pg_get_functiondef('courrier_pro_sujet(text,text,text)'::regprocedure); a text := 'when p_type = ''argent'' and p_titre ~ ''^Le client attend votre réponse'; begin
  if position('achat_retard' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'repère absent'; end if;
  execute replace(d, a, 'when p_type = ''commande'' and p_titre ~ ''^Votre colis n’est pas encore parti · '' then ''achat_retard'' ' || a);
end $m$;
