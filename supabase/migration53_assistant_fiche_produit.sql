-- Assistant de rédaction des fiches produit.
-- Les quotas sont réservés dans la même transaction que l'appel RPC afin d'éviter
-- que plusieurs requêtes concurrentes dépassent les limites journalières.

begin;

alter table public.ia_usages
  drop constraint if exists ia_usages_action_check;

alter table public.ia_usages
  add constraint ia_usages_action_check
  check (action = any (array['texte_pub'::text, 'image_pub'::text, 'message'::text, 'fiche_produit'::text]));

create or replace function public.ia_reserver(p_action text, p_produit uuid default null::uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  moi public.profils;
  p public.produits;
  n int;
  quota int;
  plafond int;
  uid uuid := auth.uid();
  id_usage bigint;
begin
  if uid is null then
    return jsonb_build_object('erreur', 'Connexion requise', 'code', 401);
  end if;

  select * into moi from public.profils where id = uid;
  if moi.id is null or (moi.statut::text <> 'actif' and moi.role::text <> 'fondateur') then
    return jsonb_build_object('erreur', 'Compte à vérifier d’abord', 'code', 403);
  end if;

  quota := case p_action
    when 'texte_pub' then 5
    when 'image_pub' then 3
    when 'message' then 30
    when 'fiche_produit' then 5
  end;
  plafond := case p_action
    when 'texte_pub' then 40
    when 'image_pub' then 40
    when 'message' then 40
    when 'fiche_produit' then 40
  end;

  if quota is null then
    return jsonb_build_object('erreur', 'Action inconnue', 'code', 400);
  end if;

  if p_action = 'message' and not public.est_fondateur() then
    return jsonb_build_object('erreur', 'Réservé au fondateur (double protection exigée)', 'code', 403);
  end if;

  if p_action = 'fiche_produit' and (moi.role::text <> 'vendeur' or moi.statut::text <> 'actif') then
    return jsonb_build_object('erreur', 'Réservé aux vendeurs dont le compte est actif', 'code', 403);
  end if;

  if p_action in ('texte_pub', 'image_pub') then
    select * into p from public.produits where id = p_produit;
    if p.id is null or (p.vendeur_id <> uid and moi.role::text <> 'fondateur') then
      return jsonb_build_object('erreur', 'Ce produit n’est pas à vous', 'code', 403);
    end if;
  end if;

  -- Verrous transactionnels : un seul calcul de quota à la fois par action et par membre.
  perform pg_advisory_xact_lock(hashtextextended('ia:site:' || p_action, 0));
  perform pg_advisory_xact_lock(hashtextextended('ia:membre:' || uid::text || ':' || p_action, 0));

  select count(*) into n
  from public.ia_usages
  where action = p_action and quand > now() - interval '1 day';

  if n >= plafond then
    return jsonb_build_object('erreur', 'L’IA gratuite a atteint sa limite du jour. Réessayez demain.', 'code', 429);
  end if;

  if moi.role::text <> 'fondateur' then
    select count(*) into n
    from public.ia_usages
    where profil_id = uid and action = p_action and quand > now() - interval '1 day';

    if n >= quota then
      return jsonb_build_object('erreur', 'Quota du jour atteint, réessayez demain', 'code', 429);
    end if;
  end if;

  insert into public.ia_usages (profil_id, action)
  values (uid, p_action)
  returning id into id_usage;

  return jsonb_build_object(
    'ok', true,
    'usage', id_usage,
    'uid', uid,
    'produit', case
      when p.id is null then null
      else jsonb_build_object(
        'id', p.id,
        'titre', p.titre,
        'description', left(coalesce(p.description, ''), 600),
        'prix', p.prix,
        'prix_barre', p.prix_barre,
        'devise', p.devise,
        'unite', p.unite,
        'categorie', p.categorie,
        'pays_livraison', p.pays_livraison
      )
    end
  );
end
$function$;

commit;
