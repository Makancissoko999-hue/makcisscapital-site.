-- « Leur travail » : ce que les agents ont vraiment produit, avec l'image quand il y en a une. Lecture seule, réservée au fondateur.
create or replace function travail_agents() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare v jsonb; s timestamptz := now() - interval '7 days'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select coalesce(jsonb_agg(x), '[]') into v from (select x from prive_config c, jsonb_array_elements(c.valeur::jsonb) x where c.cle = 'videos_ia' and (x->>'cree')::timestamptz > s) q;
  return jsonb_build_array(
    jsonb_build_object('genre', 'images', 'semaine', (select count(*) from studio_carrousels where cree_le > s), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Studio' agent, split_part(legende, E'\n', 1) titre, legende texte, to_jsonb(images) images, null::text lien, cree_le le from studio_carrousels order by cree_le desc limit 12) z)),
    jsonb_build_object('genre', 'videos', 'semaine', jsonb_array_length(v), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Studio vidéo' agent, x->>'titre' titre, x->>'legende' texte, jsonb_build_array(x->>'image') images, 'tv.html?v=' || (x->>'id') lien, x->>'cree' le from jsonb_array_elements(v) x order by x->>'cree' desc limit 12) z)),
    jsonb_build_object('genre', 'publications', 'semaine', (select count(*) from diffusions where publie_le > s), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Agent Diffuseur' agent, split_part(d.texte, E'\n', 1) titre, d.texte, jsonb_build_array(coalesce(d.image, p.image, case when d.video is not null then regexp_replace(d.video, '\.mp4$', '.jpg') end)) images, null::text lien, d.publie_le le, initcap(d.reseau) ou
      from diffusions d left join produits_partenaires p on p.id = d.partenaire_produit_id where d.publie_le is not null order by d.publie_le desc limit 12) z)),
    jsonb_build_object('genre', 'marches', 'semaine', (select count(*) from maisons_travaux where statut = 'bon' and maison <> 'fournisseurs' and fini_le > s), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Agent n° ' || t.agent agent, t.sortie->>'fr' titre, 'Qui peut répondre : ' || coalesce(t.sortie->>'pour_qui', '') texte, '[]'::jsonb images, t.entree->>'lien' lien, t.fini_le le, n.fr ou
      from maisons_travaux t left join pays_noms n on n.code = t.entree->>'pays' where t.statut = 'bon' and t.maison <> 'fournisseurs' and t.fini_le is not null order by t.fini_le desc limit 10) z)),
    jsonb_build_object('genre', 'fournisseurs', 'semaine', (select count(*) from maisons_travaux where statut = 'bon' and maison = 'fournisseurs' and fini_le > s), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Agent n° ' || t.agent agent, t.entree->>'entreprise' titre, (t.sortie->>'fr') || E'\nÀ qui elle peut vendre : ' || coalesce(t.sortie->>'pour_qui', '') texte, '[]'::jsonb images, t.entree->>'lien' lien, t.fini_le le, n.fr ou
      from maisons_travaux t left join pays_noms n on n.code = t.entree->>'pays' where t.statut = 'bon' and t.maison = 'fournisseurs' and t.fini_le is not null order by t.fini_le desc limit 10) z)),
    jsonb_build_object('genre', 'lecons', 'semaine', (select count(*) from ecole_lecons where cree_le > s and not hors_sujet and not a_remplacer), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select b.nom agent, l.titre, l.contenu || E'\nSource : ' || l.source texte, '[]'::jsonb images, null::text lien, l.cree_le le from ecole_lecons l join ecole_branches b on b.id = l.branche where not l.hors_sujet and not l.a_remplacer order by l.cree_le desc limit 10) z)),
    jsonb_build_object('genre', 'reparations', 'semaine', (select count(*) from reparations where reussi and le > s), 'liste', (select coalesce(jsonb_agg(z), '[]') from (
      select 'Réparateur' agent, 'A relancé : ' || replace(tache, '-', ' ') titre, 'Panne lue : ' || detail texte, '[]'::jsonb images, null::text lien, le from reparations where reussi order by le desc limit 8) z)));
end $f$;
revoke all on function travail_agents() from public, anon;
grant execute on function travail_agents() to authenticated;
