CREATE OR REPLACE FUNCTION public.agent_negociateur()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_four text; x record; a public.affaires; n_new int := 0; n_suite int := 0; n_four int := 0; n_exp int := 0; brouillons int;
begin
  -- 1. Acheteurs de la plateforme (trouvés par le Courtier)
  for x in
    select c.demande_id, c.produit_id, d.client_id, d.titre, p.vendeur_id
    from public.correspondances c
    join public.demandes d on d.id = c.demande_id and d.statut = 'ouverte'
    join public.produits p on p.id = c.produit_id and p.statut = 'publie'
    join public.profils pa on pa.id = d.client_id and pa.statut = 'actif'
    join public.profils pv on pv.id = p.vendeur_id and pv.statut = 'actif'
    where p.vendeur_id <> d.client_id
      and not exists (select 1 from public.affaires f where f.demande_id = c.demande_id and f.vendeur_id = p.vendeur_id)
    order by c.score desc, c.cree_le limit 30
  loop
    insert into public.affaires (genre, demande_id, produit_id, acheteur_id, vendeur_id, etape, titre)
    values ('demande', x.demande_id, x.produit_id, x.client_id, x.vendeur_id, 'brouillon_acheteur', x.titre)
    on conflict do nothing returning * into a;
    if a.id is null then continue; end if;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'acheteur',
      'Bonjour ' || public.prenom(x.client_id) || ', ici MAKCISS CAPITAL. Pour votre recherche « ' || x.titre || ' », nous avons trouvé un vendeur vérifié. '
      || 'Pour lui transmettre une demande précise, pouvez-vous nous dire : 1) la quantité exacte ; 2) pour quelle date ; 3) le lieu de livraison ; 4) votre budget ? '
      || 'Répondez simplement ici. Vous ne payez rien à MAKCISS.', 'brouillon');
    n_new := n_new + 1; a := null;
  end loop;
  -- 2. Acheteurs publics du Radar → vendeurs MAKCISS du secteur (2 par vendeur et par jour au plus)
  for x in
    select o.id radar_id, o.titre, v.vendeur_id
    from public.prive_radar o
    join (select distinct p.vendeur_id, p.categorie from public.produits p join public.profils f on f.id = p.vendeur_id
          where p.statut = 'publie' and f.statut = 'actif' and f.role = 'vendeur') v on v.categorie = o.secteur
    where o.secteur is not null and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 5
      and not exists (select 1 from public.affaires f where f.radar_id = o.id and f.vendeur_id = v.vendeur_id)
    order by o.date_limite nulls last limit 60
  loop
    if (select count(*) from public.affaires where vendeur_id = x.vendeur_id and genre = 'radar' and cree_le > now() - interval '1 day') >= 2 then continue; end if;
    insert into public.affaires (genre, radar_id, vendeur_id, etape, titre)
    values ('radar', x.radar_id, x.vendeur_id, 'brouillon_vendeur', x.titre) on conflict do nothing returning * into a;
    if a.id is null then continue; end if;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'vendeur', public.rediger_vendeur(a), 'brouillon');
    n_new := n_new + 1; a := null;
  end loop;
  -- 3. Acheteurs publics sans vendeur MAKCISS : le meilleur fournisseur réel connu (déjà gagnant dans ce secteur, de préférence dans ce pays)
  if (select count(*) from public.affaires where etape = 'brouillon_fournisseur') < 25 then
    for x in
      select o.id radar_id, o.titre, o.secteur, o.pays
      from public.prive_radar o
      where o.secteur is not null and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 10
        and not exists (select 1 from public.produits p join public.profils pv on pv.id = p.vendeur_id where p.statut = 'publie' and pv.statut = 'actif' and p.categorie = o.secteur)
        and not exists (select 1 from public.affaires af where af.radar_id = o.id)
      order by coalesce((select pr.score from public.prive_priorites pr where pr.secteur = o.secteur and pr.pays = o.pays), 0) desc, o.date_limite nulls last limit 40
    loop
      exit when n_four >= 5;
      -- Choisi achat par achat : le meilleur fournisseur réel de ce secteur qui n'a pas été invité depuis 30 jours
      select pf.nom into v_four from public.prive_fournisseurs pf
       where pf.secteur = x.secteur
         and not exists (select 1 from public.affaires dj where dj.fournisseur_nom = pf.nom and dj.cree_le > now() - interval '30 days')
       group by pf.nom
       order by bool_or(pf.email is not null) desc, bool_or(pf.pays_acheteur = x.pays) desc, count(*) desc limit 1;
      if v_four is null then continue; end if;
      insert into public.affaires (genre, radar_id, fournisseur_nom, etape, titre)
      values ('radar', x.radar_id, v_four, 'brouillon_fournisseur', x.titre) on conflict do nothing returning * into a;
      if a.id is not null and (select count(*) from public.affaires dj where dj.fournisseur_nom = v_four and dj.cree_le > now() - interval '30 days') > 1 then
        delete from public.affaires where id = a.id; a := null;
      end if;
      if a.id is null then continue; end if;
      insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'fondateur', public.rediger_fournisseur(a), 'brouillon');
      n_four := n_four + 1; a := null;
    end loop;
  end if;
  -- 4. L'acheteur a répondu : on prépare la proposition au vendeur
  for a in
    select f.* from public.affaires f
    where f.etape = 'attente_acheteur' and exists (select 1 from public.affaire_messages m where m.affaire_id = f.id and m.de = 'acheteur')
  loop
    update public.affaires set etape = 'brouillon_vendeur', maj_le = now() where id = a.id;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'vendeur', public.rediger_vendeur(a), 'brouillon');
    n_suite := n_suite + 1;
  end loop;
  perform public.analyser_invitations();
  update public.affaires set etape = 'expiree', maj_le = now() where etape in ('attente_acheteur', 'attente_vendeur') and maj_le < now() - interval '7 days';
  get diagnostics n_exp = row_count;
  select count(*) into brouillons from public.affaire_messages where statut = 'brouillon';
  if n_new + n_suite + n_four > 0 then
    perform public.notifier_fondateurs('affaire', brouillons || ' message(s) du Négociateur à valider',
      n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s), ' || n_four || ' fournisseur(s) à inviter. Rien ne part sans vous : Privé > Affaires.', '#prive');
  end if;
  perform public.agent_passage('negociateur', n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s), ' || n_four || ' invitation(s) de fournisseurs préparée(s), ' || n_exp || ' classée(s) · ' || brouillons || ' message(s) attendent votre validation');
  return n_new + n_suite + n_four;
end $function$
