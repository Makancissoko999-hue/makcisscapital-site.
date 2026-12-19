-- Migration 22 : vue d'ensemble du marché pour le fondateur (lecture seule, réservée au fondateur).
CREATE OR REPLACE FUNCTION public.tableau_fondateur()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.est_fondateur() then null else json_build_object(
    'membres', (select count(*) from public.profils where role <> 'fondateur'),
    'membres_7j', (select count(*) from public.profils where role <> 'fondateur' and cree_le > now() - interval '7 days'),
    'clients', (select count(*) from public.profils where role = 'client'),
    'vendeurs', (select count(*) from public.profils where role = 'vendeur'),
    'livreurs', (select count(*) from public.profils where role = 'livreur'),
    'a_verifier', (select count(*) from public.verifications where statut = 'en_attente'),
    'produits_publies', (select count(*) from public.produits where statut = 'publie'),
    'produits_attente', (select count(*) from public.produits where statut = 'en_verification'),
    'commandes_7j', (select count(*) from public.commandes where cree_le > now() - interval '7 days'),
    'commandes_30j', (select count(*) from public.commandes where cree_le > now() - interval '30 days'),
    'livrees_30j', (select count(*) from public.commandes where statut = 'livree' and modifie_le > now() - interval '30 days'),
    'volume_30j', (select string_agg(to_char(s, 'FM999G999G999G990') || ' ' || devise, ' + ') from (select devise, sum(prix_unitaire * quantite) s from public.commandes where statut = 'livree' and modifie_le > now() - interval '30 days' group by devise) x),
    'commissions_dues', (select string_agg(to_char(s, 'FM999G999G990D00') || ' ' || devise, ' + ') from (select devise, sum(montant) s from public.factures where statut in ('a_payer', 'declaree') group by devise) x),
    'encaisse_mois', (select string_agg(to_char(s, 'FM999G999G990D00') || ' ' || devise, ' + ') from (select devise, sum(montant) s from public.factures where statut = 'payee' and payee_le >= date_trunc('month', now()) group by devise) x),
    'vues_7j', (select coalesce(sum(nb), 0) from public.produits_vues where jour > current_date - 7),
    'videos_attente', (select count(*) from public.videos where statut = 'en_verification'),
    'signalements', (select count(*) from public.signalements where statut = 'ouvert'),
    'opportunites', (select count(*) from public.prive_radar where secteur is not null and coalesce(date_limite, publie + 30, current_date) >= current_date),
    'agents_ok', (select count(*) from public.prive_agents where statut = 'ok'),
    'agents_total', (select count(*) from public.prive_agents),
    'invites', (select count(*) from public.profils where invite_par is not null)
  ) end;
$function$
;
revoke execute on function public.tableau_fondateur() from public, anon;
grant execute on function public.tableau_fondateur() to authenticated;
