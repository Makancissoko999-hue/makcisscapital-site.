-- Suppression de compte : ce qui a été ajouté au site depuis (créations, sites, boutiques, rendez-vous, TV) est effacé aussi.
-- Une commande payée garde son contrat et son prix, pour la durée légale.
create or replace function public.obstacles_effacement(p_profil uuid) returns text[] language sql stable security definer set search_path to 'public' as $$
  select array_remove(array[
    case when exists (select 1 from commandes where p_profil in (client_id, vendeur_id, livreur_id) and statut in ('nouvelle', 'acceptee', 'en_livraison')) then 'Commande en cours' end,
    case when exists (select 1 from reservations where p_profil in (client_id, vendeur_id) and statut in ('nouvelle', 'acceptee', 'paiement_declare', 'payee', 'commandee')) then 'Réservation en cours' end,
    case when exists (select 1 from paiements where p_profil in (payeur_id, beneficiaire_id) and statut in ('declare', 'conteste')) then 'Paiement à régler' end,
    case when exists (select 1 from factures where vendeur_id = p_profil and statut in ('a_payer', 'declaree')) then 'Facture à régler' end,
    case when exists (select 1 from commandes_video where client_id = p_profil and (statut = 'payee' or statut = 'acceptee' and paye_dit_le is not null)) then 'Création en cours' end,
    case when exists (select 1 from rdv where profil_id = p_profil and statut = 'confirme' and fin > now()) then 'Rendez-vous à venir' end,
    case when exists (select 1 from boutiques_commandes c join boutiques b on b.id = c.boutique_id where b.client_id = p_profil and c.statut in ('nouvelle', 'acceptee', 'prete')) then 'Commande à terminer dans votre boutique' end,
    case when exists (select 1 from sites_demandes d join sites_clients k on k.id = d.site_id where k.client_id = p_profil and (d.statut = 'nouvelle' or d.statut = 'acceptee' and d.jour >= current_date)) then 'Demande à traiter sur votre site' end,
    case when exists (select 1 from signalements s where s.statut = 'ouvert' and (p_profil in (s.auteur_id, s.cible_profil) or s.cible_produit in (select id from produits where vendeur_id = p_profil))) then 'Signalement à traiter' end], null)
$$;

-- Le membre voit lui-même ce qui bloque
create or replace function public.mes_obstacles() returns text[] language sql stable security definer set search_path to 'public' as $$ select case when auth.uid() is null then '{}'::text[] else obstacles_effacement(auth.uid()) end $$;
revoke all on function public.mes_obstacles() from public, anon;
grant execute on function public.mes_obstacles() to authenticated;

-- Les photos envoyées pour une affiche, une vidéo ou un site partent avec le compte
create or replace function public.fichiers_du_compte(p_profil uuid) returns table(seau text, chemin text) language sql stable security definer set search_path to 'public' as $$
  select o.bucket_id, o.name from storage.objects o
  where case o.bucket_id
    -- <conversation>/<auteur>-<date>-<nom> ; le propriétaire du fichier fait foi, le nom sert s'il manque
    when 'messages' then coalesce(o.owner_id, substring(split_part(o.name, '/', 2) from 1 for 36)) = p_profil::text
    when 'preuves' then o.owner_id = p_profil::text and not exists (select 1 from paiements where preuve = o.name) and not exists (select 1 from commandes where preuve_livraison = o.name)
    when 'commandes-video' then split_part(o.name, '/', 1) in (select jeton::text from commandes_video where client_id = p_profil)
    else o.name like p_profil::text || '/%' end
$$;

create or replace function public.creations_apres_effacement() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare p uuid := new.profil_id; begin
  if new.efface_le is null or old.efface_le is not null then return new; end if;
  delete from sites_clients where client_id = p;
  delete from boutiques where client_id = p;
  update commandes_video set statut = 'annulee', nom = 'Compte supprimé', commerce = 'Compte supprimé', contrat = null, signataire = null where client_id = p and paye_le is null;
  update commandes_video set email = null, telephone = null, sujet = 'Effacé', lien = null, exemple = null, precisions = null, correction = null, mots = null, maj_le = now() where client_id = p;
  delete from tv_ia_commentaires where auteur_id = p; delete from tv_ia_jaime where profil_id = p; delete from tv_commentaires_jaime where profil_id = p;
  delete from tv_abonnements where p in (abonne_id, auteur_id); delete from tv_envois where p in (de, a); delete from tv_enregistrements where profil_id = p;
  delete from tv_republications where profil_id = p; delete from tv_collaborations where invite_id = p; delete from tv_pseudos where profil_id = p; delete from tv_reglages where profil_id = p;
  update sons set statut = 'retire', artiste = 'Compte supprimé' where auteur_id = p;
  delete from membres_appareils where profil_id = p; delete from membres_notes where profil_id = p; delete from membres_constats where profil_id = p;
  return new; end $$;
revoke all on function public.creations_apres_effacement() from public, anon, authenticated;
drop trigger if exists creations_apres_effacement on public.demandes_suppression;
create trigger creations_apres_effacement after update of efface_le on public.demandes_suppression for each row execute function public.creations_apres_effacement();

-- Une copie remise ne fait pas revenir le site ou la boutique d'une personne effacée
do $m$ declare d text := pg_get_functiondef('public.sauvegarde_remettre(uuid,text,text[],boolean)'::regprocedure); a text := 'c.confrelid = ''public.profils''::regclass'; begin
  if d like '%auth.users''::regclass)%' then return; end if;
  if position(a in d) = 0 then raise exception 'sauvegarde_remettre a changé'; end if;
  execute replace(d, a, 'c.confrelid in (''public.profils''::regclass, ''auth.users''::regclass)'); end $m$;
