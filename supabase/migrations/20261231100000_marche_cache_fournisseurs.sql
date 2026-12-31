-- Un fournisseur est montré seulement s'il a déjà vendu le bon produit : on lit l'objet officiel de son contrat, pas son grand secteur
create or replace function public.marche_cache_motif(p_metier text) returns text language sql immutable set search_path to 'public' as $f$ select case p_metier
  when 'Nettoyage' then '^(produits de nettoyage|détergents|papier hygiénique|machines.*nettoy|balais|vêtements (professionnels|de travail)|gants)'
  when 'Entretien de bâtiments' then '^(produits de nettoyage|quincaillerie|outil|peintures|matériaux de (construction|bâtiment))'
  when 'Construction' then '^(matériaux|structures et matériaux|béton|ciment|quincaillerie|outil|bois de|acier|vêtements (professionnels|de travail)|.*produits auxiliaires pour la construction)'
  when 'Toiture et finitions' then '^(peintures|matériaux|isol|menuiserie|structures d.échafaudage|revêtements|vêtements (professionnels|de travail))'
  when 'Routes et réseaux' then '^(bitume|asphalt|enrob|granul|gravier|pipelines|tuya|sel de déneig|panneaux de signal|matériaux)'
  when 'Électricité' then '^(machines, appareils, équipements et consommables électriques|câble|fils|luminaires|matériel d.éclairage|lampes|équipement électrique|outil)'
  when 'Plomberie et chauffage' then '^(chaudières|installations de chaudières|pompes|tuya|robinet|pipelines|radiateurs|matériel de chauffage)'
  when 'Déchets' then '^(bennes|conteneurs|poubelles|sacs|véhicules.*ordures|pneus|pièces|vêtements (professionnels|de travail))'
  when 'Restauration' then '^(produits alimentaires|produits laitiers|viande|légumes|fruits|pain|poisson|boissons|matériel de cuisine|équipement de cuisine)'
  when 'Espaces verts' then '^(plantes|arbres|matériel de jardinage|tondeuses|semences|engrais|produits de l.agriculture|machines agricoles|tracteurs|vêtements (professionnels|de travail))'
  when 'Réparation de véhicules' then '^(pièces|pneus|lubrifiants|huiles|accessoires pour véhicules)' when 'Transport' then '^(pièces|pneus|carburant|gazole|lubrifiants|autobus|huiles)'
  when 'Sécurité' then '^(uniformes|vêtements|équipements? de (surveillance|vidéo)|caméras|radio|matériel de radio)' else '^$' end $f$;
revoke all on function public.marche_cache_motif(text) from public, anon, authenticated;
create or replace function public.marche_cache_lire(p_garde boolean default false, p_pays text default null, p_metier text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('total', (select count(*) from marche_cache where statut = 'nouveau'), 'gardes', (select count(*) from marche_cache where statut = 'garde'), 'agent', (select to_jsonb(a) from prive_agents a where nom = 'Agent Marché caché'),
    'pays', (select coalesce(jsonb_agg(jsonb_build_array(pays, n) order by n desc), '[]') from (select pays, count(*) n from marche_cache where pays is not null group by 1) z), 'metiers', (select coalesce(jsonb_agg(metier order by metier), '[]') from (select distinct metier from marche_cache) z),
    'liste', (select coalesce(jsonb_agg(to_jsonb(q) - 'secteurs' order by q.rang desc, q.publie desc), '[]') from (select m.*, f.fournisseurs, f.nb, (case when f.nb > 0 then 2 else 0 end + case when m.sous_traite then 1 else 0 end) rang from marche_cache m
        cross join lateral (select count(*)::int nb, (array_agg(jsonb_build_object('nom', nom, 'secteur', produit, 'lien', lien) order by publie desc))[1:3] fournisseurs from (select distinct on (lower(nom)) nom, produit, lien, publie from (select *, split_part(contrat, ' – ', 2) produit from prive_fournisseurs) p where p.pays = m.pays and p.produit ~* marche_cache_motif(m.metier) and lower(p.nom) <> lower(m.entreprise) order by lower(nom), publie desc) y) f
        where m.statut = case when p_garde then 'garde' else 'nouveau' end and (p_pays is null or m.pays = p_pays) and (p_metier is null or m.metier = p_metier) order by rang desc, m.publie desc limit 40) q)); end $f$;
