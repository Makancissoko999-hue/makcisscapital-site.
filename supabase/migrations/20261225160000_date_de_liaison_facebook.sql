-- La page « Aujourd'hui » ne demande plus de reconnecter Facebook à cause de refus plus anciens que la dernière liaison.
create or replace function public.diffuseur_fondateur() returns jsonb
 language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('cle', diffuseur_secret('meta_app') is not null, 'page', (select nullif(valeur, '')::jsonb from prive_config where cle = 'meta_page'), 'auto', coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') = 'oui',
    'relie_le', (select updated_at from vault.secrets where name = 'meta_page'),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'nom', x->>'nom', 'ig_nom', x->>'ig_nom')), '[]') from jsonb_array_elements(coalesce(diffuseur_secret('meta_pages')::jsonb, '[]')) x),
    'telegram', (select nullif(valeur, '')::jsonb from prive_config where cle = 'telegram'), 'agent', (select jsonb_build_object('statut', statut, 'resultat', resultat, 'quand', dernier_passage) from prive_agents where nom = 'Agent Diffuseur'),
    'dernieres', (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select d.id, d.reseau, d.genre, d.statut, d.erreur, d.post, coalesce(d.publie_le, d.cree_le) le, p.titre from diffusions d left join produits p on p.id = d.produit_id order by d.cree_le desc limit 10) y)); end $f$;
