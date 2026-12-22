-- Pas de livraison ni de reçu sans paiement confirmé (décision du fondateur, 22/12/2026). La règle vaut pour tout le monde, le fondateur compris.
create or replace function public.commande_payee(p uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$ select exists (select 1 from paiements where commande_id = p and statut = 'confirme') $f$;
create or replace function public.paiement_exige() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if ((new.statut in ('en_livraison','livree') and new.statut is distinct from old.statut) or (new.livreur_id is not null and new.livreur_id is distinct from old.livreur_id)) and not commande_payee(new.id) then
    raise exception 'Pas encore payé : le vendeur doit d’abord confirmer qu’il a reçu l’argent.'; end if; return new; end $f$;
create or replace trigger paiement_exige before update on public.commandes for each row execute function public.paiement_exige();
create or replace function public.rendre_stock() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin if old.statut = 'acceptee' and new.statut in ('annulee','refusee') then update produits set stock_disponible = stock_disponible + new.quantite where id = new.produit_id and stock_disponible is not null; end if; return new; end $f$;
create or replace trigger rendre_stock after update of statut on public.commandes for each row execute function public.rendre_stock();
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.avancer_commande()'::regprocedure) into s;
  if position('declare'',''confirme' in s) = 0 then n := replace(s, 'if moi = old.client_id and old.statut = ''nouvelle'' and new.statut = ''annulee'' then null;', 'if moi = old.client_id and old.statut = ''nouvelle'' and new.statut = ''annulee'' then null;
    elsif moi = old.client_id and old.statut = ''acceptee'' and new.statut = ''annulee'' and not exists (select 1 from public.paiements where commande_id = old.id and statut in (''declare'',''confirme'')) then null;'); if n = s then raise exception 'avancer'; end if; execute n; end if;
  select pg_get_functiondef('public.notif_commande()'::regprocedure) into s; n := replace(s, 'when ''acceptee'' then ''acceptée par le vendeur''', 'when ''acceptee'' then ''acceptée, à payer maintenant'''); if n = s and position('à payer maintenant' in s) = 0 then raise exception 'notif'; end if; execute n;
  select pg_get_functiondef('public.suivi_automatique()'::regprocedure) into s; n := replace(s, '''Commande acceptée par le vendeur''', '''Commande acceptée : payez le vendeur pour qu’elle parte'''); if n = s and position('pour qu’elle parte' in s) = 0 then raise exception 'suivi'; end if; execute n;
  select pg_get_functiondef('public.agent_suivi()'::regprocedure) into s; if position('commande_payee' in s) = 0 then n := replace(s, 'statut = ''acceptee'' and livreur_id is null and', 'statut = ''acceptee'' and livreur_id is null and public.commande_payee(id) and'); n := replace(n, 'Acceptée depuis plus de 24 h mais aucun livreur attribué.', 'Payée mais aucun livreur attribué depuis plus de 24 h.'); if n = s then raise exception 'agent_suivi'; end if; execute n; end if;
  select pg_get_functiondef('public.ajouter_suivi(uuid,text,text,text,numeric,numeric)'::regprocedure) into s; if position('commande_payee' in s) = 0 then n := replace(s, '  if p_etape = ''telephone_confirme'' then', '  if p_etape <> ''telephone_confirme'' and not public.commande_payee(c.id) then raise exception ''Pas encore payé : le colis ne peut pas partir.''; end if;
  if p_etape = ''telephone_confirme'' then'); if n = s then raise exception 'ajouter_suivi'; end if; execute n; end if;
  -- Les agents ne disent plus « paiement à la livraison »
  for s in select pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('agent_annonceur','assistant_repond','assistance_secours') and prosrc ilike '%à la livraison%' loop
    n := replace(replace(replace(s, 'Paiement à la livraison ou avec le vendeur :', 'Vous payez le vendeur directement, avant l’envoi :'), 'Le paiement se fait à la livraison ou directement avec le vendeur.', 'Quand la commande est acceptée, vous payez le vendeur directement, puis il envoie le colis.'), 'Vous payez directement le vendeur, à la livraison ou par mobile money.', 'Quand il accepte, vous payez directement le vendeur, puis il envoie le colis.');
    if n = s then raise exception 'textes'; end if; execute n;
  end loop;
end $m$;
-- Commande acceptée mais jamais payée : un rappel après 24 h, annulée après 3 jours, le stock revient
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('encaisseur','Agent Paiements','Pas de livraison sans paiement','Rappelle au client de payer, annule une commande jamais payée après 3 jours et rend le produit au stock.',array['Annuler une commande payée','Toucher à l’argent'],1,'base','toutes les heures',47,'Finances') on conflict do nothing;
create or replace function public.agent_encaisseur() returns int language plpgsql security definer set search_path to 'public' as $f$
declare c record; r int := 0; a int := 0; begin
  for c in select o.*, (select max(quand) from suivi_colis s where s.commande_id = o.id and s.etape = 'acceptee') acceptee from commandes o where o.statut = 'acceptee' and not exists (select 1 from paiements p where p.commande_id = o.id and p.statut in ('declare','confirme')) loop
    if coalesce(c.acceptee, c.cree_le) < now() - interval '72 hours' and not exists (select 1 from paiements p where p.commande_id = c.id and p.repondu_le > now() - interval '72 hours') then update commandes set statut = 'annulee' where id = c.id; a := a + 1;
    elsif coalesce(c.acceptee, c.cree_le) < now() - interval '24 hours' and not exists (select 1 from notifications n where n.profil_id = c.client_id and n.type = 'argent' and n.titre like '%' || c.numero || '%') then
      perform notifier(c.client_id, 'argent', 'Commande ' || c.numero || ' à payer', 'Elle part seulement quand le vendeur a reçu l’argent. Sans paiement, elle est annulée après 3 jours.', '#portefeuille'); r := r + 1; end if; end loop;
  perform agent_passage('encaisseur', (select count(*) from commandes o where o.statut = 'acceptee' and not commande_payee(o.id)) || ' commande(s) à payer · ' || r || ' rappel(s) · ' || a || ' annulée(s)'); return r + a; end $f$;
revoke all on function public.commande_payee(uuid), public.paiement_exige(), public.rendre_stock(), public.agent_encaisseur() from public, anon, authenticated;
select cron.schedule('agent-encaisseur', '28 * * * *', 'select public.agent_encaisseur()'); select public.agent_encaisseur();
