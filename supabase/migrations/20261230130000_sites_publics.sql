-- Le plan des sites de clients pour Google : seulement les sites payés et ouverts, jamais un essai, et rien d'autre que l'adresse et la date.
create function public.sites_publics() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('slug', z.slug, 'le', z.maj_le) order by z.maj_le desc), '[]') from (select k.slug, k.maj_le from sites_clients k where k.statut = 'actif' and site_ouvert(k) order by k.maj_le desc limit 5000) z $f$;
revoke all on function public.sites_publics() from public; grant execute on function public.sites_publics() to anon, authenticated;
