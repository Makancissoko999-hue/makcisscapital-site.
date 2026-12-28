-- L'atelier « Créer » : images à partir d'une phrase, ou à partir de la photo du membre, avec un quota par jour.
-- « Mon IA » : les longues réponses (code complet) sont gardées en entier.
-- Rien n'est supprimé : on ajoute deux actions et on agrandit une limite.

alter table public.ia_usages drop constraint if exists ia_usages_action_check;
alter table public.ia_usages add constraint ia_usages_action_check
  check (action in ('texte_pub', 'image_pub', 'message', 'fiche_produit', 'description_video', 'image_produit', 'image_libre', 'image_modifiee'));

-- La seule liste des quotas : par membre et pour tout le site, chaque jour
create or replace function public.ia_quotas()
returns table (action text, quota int, plafond int)
language sql immutable set search_path to 'public' as $$
  values ('texte_pub', 5, 40), ('image_pub', 3, 40), ('message', 30, 40), ('fiche_produit', 10, 150),
         ('description_video', 10, 150), ('image_produit', 3, 30), ('image_libre', 5, 20), ('image_modifiee', 5, 20)
$$;
revoke all on function public.ia_quotas() from public, anon, authenticated;

create or replace function public.ia_reserver(p_action text, p_produit uuid default null::uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare moi public.profils; p public.produits; n int; mien int; v_quota int; v_plafond int; uid uuid := auth.uid(); id_usage bigint; fond boolean;
begin
  if uid is null then return jsonb_build_object('erreur', 'Connexion requise', 'code', 401); end if;
  select * into moi from public.profils where id = uid;
  if moi.id is null or (moi.statut::text <> 'actif' and moi.role::text <> 'fondateur') then
    return jsonb_build_object('erreur', 'Compte à vérifier d’abord', 'code', 403); end if;
  fond := moi.role::text = 'fondateur';
  select q.quota, q.plafond into v_quota, v_plafond from public.ia_quotas() q where q.action = p_action;
  if v_quota is null then return jsonb_build_object('erreur', 'Action inconnue', 'code', 400); end if;
  if p_action = 'message' and not public.est_fondateur() then
    return jsonb_build_object('erreur', 'Réservé au fondateur (double protection exigée)', 'code', 403); end if;
  if p_action in ('texte_pub', 'image_pub') then
    select * into p from public.produits where id = p_produit;
    if p.id is null or (p.vendeur_id <> uid and not fond) then
      return jsonb_build_object('erreur', 'Ce produit n’est pas à vous', 'code', 403); end if;
  end if;
  -- Deux demandes au même instant sont comptées l'une après l'autre
  perform pg_advisory_xact_lock(hashtext('ia_reserver' || p_action));
  select count(*), count(*) filter (where u.profil_id = uid) into n, mien from public.ia_usages u
    where u.rendu_le is null and u.action = p_action and u.quand > now() - interval '1 day';
  if n >= v_plafond then return jsonb_build_object('erreur', 'L’IA gratuite a atteint sa limite du jour. Réessayez demain.', 'code', 429); end if;
  if not fond and mien >= v_quota then return jsonb_build_object('erreur', 'Quota du jour atteint, réessayez demain', 'code', 429); end if;
  insert into public.ia_usages (profil_id, action) values (uid, p_action) returning id into id_usage;
  return jsonb_build_object('ok', true, 'usage', id_usage, 'uid', uid,
    'reste', case when fond then v_plafond - n - 1 else least(v_quota - mien, v_plafond - n) - 1 end,
    'produit', case when p.id is null then null else jsonb_build_object('id', p.id, 'titre', p.titre, 'description', left(coalesce(p.description, ''), 600),
      'prix', p.prix, 'prix_barre', p.prix_barre, 'devise', p.devise, 'unite', p.unite, 'categorie', p.categorie, 'pays_livraison', p.pays_livraison) end);
end $function$;

-- Ce qu'il me reste aujourd'hui dans l'atelier. Chacun ne voit que son propre compte.
create or replace function public.ia_reste()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(q.action, jsonb_build_object('quota', case when f.oui then q.plafond else q.quota end,
    'reste', greatest(0, case when f.oui then q.plafond - c.tous else least(q.quota - c.miens, q.plafond - c.tous) end))), '{}'::jsonb)
  from public.ia_quotas() q
  cross join (select exists (select 1 from public.profils where id = auth.uid() and role::text = 'fondateur') oui) f
  cross join lateral (select count(*)::int tous, (count(*) filter (where u.profil_id = auth.uid()))::int miens from public.ia_usages u
    where u.rendu_le is null and u.action = q.action and u.quand > now() - interval '1 day') c
  where auth.uid() is not null and q.action in ('image_libre', 'image_modifiee')
$$;
revoke all on function public.ia_reste() from public, anon;
grant execute on function public.ia_reste() to authenticated;

-- Mon IA : jusqu'à 30 000 caractères par message (4 000 avant)
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.pilote_messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%length(texte)%';
  if c is not null then execute format('alter table public.pilote_messages drop constraint %I', c); end if;
  alter table public.pilote_messages add constraint pilote_messages_texte_check check (length(texte) between 1 and 30000);
end $$;
