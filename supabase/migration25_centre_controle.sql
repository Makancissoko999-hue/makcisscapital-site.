-- Migration 25 : Centre de contrôle du fondateur (une seule fonction, réservée au fondateur avec double protection).
-- Membres (clients, vendeurs, livreurs), demandes « Je cherche », commandes, opportunités du Radar, fournisseurs.

create or replace function public.centre_controle(p_onglet text, p_q text default '', p_filtre text default '') returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare q text := '%' || coalesce(nullif(trim(p_q), ''), '') || '%'; res jsonb;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if length(coalesce(p_q, '')) > 80 then raise exception 'Recherche trop longue'; end if;

  if p_onglet = 'compteurs' then
    return jsonb_build_object(
      'membres', (select count(*) from public.profils),
      'clients', (select count(*) from public.profils where role = 'client'),
      'vendeurs', (select count(*) from public.profils where role = 'vendeur'),
      'livreurs', (select count(*) from public.profils where role = 'livreur'),
      'a_verifier', (select count(*) from public.profils where statut = 'a_verifier'),
      'suspendus', (select count(*) from public.profils where statut = 'suspendu'),
      'demandes', (select count(*) from public.demandes where statut = 'ouverte'),
      'commandes', (select count(*) from public.commandes where statut in ('nouvelle', 'acceptee', 'en_livraison')),
      'opportunites', (select count(*) from public.prive_radar where secteur is not null and coalesce(date_limite, publie + 30, current_date) >= current_date),
      'fournisseurs', (select count(distinct nom) from public.prive_fournisseurs));

  elsif p_onglet = 'membres' then
    select coalesce(jsonb_agg(m order by m.cree_le desc), '[]') into res from (
      select p.id, p.nom, p.entreprise, p.role, p.statut, p.pays, p.ville, p.telephone, p.cree_le, u.email, u.last_sign_in_at derniere_connexion,
             (select count(*) from public.produits x where x.vendeur_id = p.id and x.statut = 'publie') produits,
             (select count(*) from public.commandes c where c.client_id = p.id) achats,
             (select count(*) from public.commandes c where c.vendeur_id = p.id) ventes,
             (select count(*) from public.profils i where i.invite_par = p.id) invites
      from public.profils p left join auth.users u on u.id = p.id
      where (p_filtre = '' or p.role::text = p_filtre or p.statut::text = p_filtre)
        and (p.nom ilike q or coalesce(p.entreprise, '') ilike q or coalesce(u.email, '') ilike q or coalesce(p.pays, '') ilike q or coalesce(p.telephone, '') ilike q)
      order by p.cree_le desc limit 200) m;

  elsif p_onglet = 'demandes' then
    select coalesce(jsonb_agg(d order by d.cree_le desc), '[]') into res from (
      select d.id, d.titre, d.details, d.categorie, d.quantite, d.budget, d.devise, d.pays, d.statut, d.cree_le,
             coalesce(nullif(p.entreprise, ''), p.nom) client, p.telephone,
             (select count(*) from public.correspondances c where c.demande_id = d.id) correspondances
      from public.demandes d left join public.profils p on p.id = d.client_id
      where (p_filtre = '' or d.statut::text = p_filtre) and (d.titre ilike q or coalesce(d.details, '') ilike q or coalesce(d.pays, '') ilike q or coalesce(p.nom, '') ilike q)
      order by d.cree_le desc limit 200) d;

  elsif p_onglet = 'commandes' then
    select coalesce(jsonb_agg(c order by c.cree_le desc), '[]') into res from (
      select c.id, c.numero, c.statut, c.quantite, c.prix_unitaire, c.devise, round(c.quantite * c.prix_unitaire, 2) montant, c.cree_le,
             pr.titre produit, coalesce(nullif(cl.entreprise, ''), cl.nom) client, coalesce(nullif(ve.entreprise, ''), ve.nom) vendeur, li.nom livreur
      from public.commandes c left join public.produits pr on pr.id = c.produit_id
        left join public.profils cl on cl.id = c.client_id left join public.profils ve on ve.id = c.vendeur_id left join public.profils li on li.id = c.livreur_id
      where (p_filtre = '' or c.statut::text = p_filtre)
        and (c.numero::text ilike q or coalesce(pr.titre, '') ilike q or coalesce(cl.nom, '') ilike q or coalesce(ve.nom, '') ilike q)
      order by c.cree_le desc limit 200) c;

  elsif p_onglet = 'opportunites' then
    select coalesce(jsonb_agg(o order by o.date_limite nulls last), '[]') into res from (
      select r.id, r.titre, r.acheteur, r.pays, r.zone, r.secteur, r.publie, r.date_limite, r.lien,
             coalesce(d.nb_fournisseurs, 0) fournisseurs, coalesce(d.nb_vendeurs, 0) vendeurs
      from public.prive_radar r left join public.prive_dossiers d on d.radar_id = r.id
      where r.secteur is not null and coalesce(r.date_limite, r.publie + 30, current_date) >= current_date
        and (p_filtre = '' or r.secteur = p_filtre) and (r.titre ilike q or coalesce(r.acheteur, '') ilike q or coalesce(r.pays, '') ilike q)
      order by r.date_limite nulls last limit 200) o;

  elsif p_onglet = 'fournisseurs' then
    select coalesce(jsonb_agg(f order by f.contrats desc), '[]') into res from (
      select nom, max(pays) pays, count(*) contrats, array_agg(distinct secteur) secteurs, max(publie) dernier,
             (array_agg(lien order by publie desc nulls last))[1] lien, (array_agg(contrat order by publie desc nulls last))[1] contrat
      from public.prive_fournisseurs
      where (p_filtre = '' or secteur = p_filtre) and (nom ilike q or coalesce(contrat, '') ilike q or coalesce(pays, '') ilike q)
      group by nom order by count(*) desc limit 200) f;
  else
    raise exception 'Onglet inconnu';
  end if;
  return res;
end $$;
revoke execute on function public.centre_controle(text, text, text) from public, anon;
grant execute on function public.centre_controle(text, text, text) to authenticated;

-- Suspendre ou réactiver un membre : jamais un compte fondateur, et chaque geste est inscrit au journal (déclencheur existant).
create or replace function public.changer_statut_membre(p_id uuid, p_statut text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  if p_statut not in ('actif', 'suspendu') then raise exception 'Statut refusé'; end if;
  if exists (select 1 from public.profils where id = p_id and role = 'fondateur') then raise exception 'Un compte fondateur ne peut pas être suspendu'; end if;
  update public.profils set statut = p_statut::public.statut_compte where id = p_id;
  if not found then raise exception 'Membre introuvable'; end if;
  if p_statut = 'suspendu' then update public.produits set statut = 'retire' where vendeur_id = p_id and statut = 'publie'; end if;
  perform public.notifier(p_id, 'compte', case when p_statut = 'suspendu' then 'Votre compte est suspendu' else 'Votre compte est réactivé' end,
    case when p_statut = 'suspendu' then 'Contactez MAKCISS CAPITAL pour en savoir plus.' else 'Bienvenue à nouveau sur le marché.' end, '#profil');
end $$;
revoke execute on function public.changer_statut_membre(uuid, text) from public, anon;
grant execute on function public.changer_statut_membre(uuid, text) to authenticated;
