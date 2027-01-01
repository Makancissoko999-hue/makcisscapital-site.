-- 1. École : la réserve comptait des textes que plus personne ne lit (leur page a déjà été refusée deux fois). Le 01/01/2027 : 102 sur 102.
-- Le Bibliothécaire croyait avoir du stock, et l'école manquait de matière au milieu de chaque tournée. On compte seulement ce qui peut être lu.
create or replace function public.ecole_reserve() returns table(branche int, n bigint) language sql stable security definer set search_path to 'public' as $f$
  with refusees as (select split_part(f.source, '#', 1) page from prive_academie f join ecole_vues w on w.academie_id = f.id where f.theme = 'Bibliothèque' and f.source is not null group by 1 having count(*) filter (where w.utile is false) >= 2 and count(*) filter (where w.utile) = 0)
  select a.ecole_branche::int, count(*) from prive_academie a where a.theme = 'Bibliothèque' and length(a.contenu) >= 200 and not exists (select 1 from ecole_vues v where v.academie_id = a.id) and not exists (select 1 from refusees r where r.page = split_part(a.source, '#', 1)) group by 1 $f$;
revoke all on function public.ecole_reserve() from public, anon, authenticated;
do $m$ declare s text := pg_get_functiondef('public.ecole_a_lire'::regproc); d text; begin
  if strpos(s, 'ecole_reserve') > 0 then return; end if;
  d := replace(s, $a$(select count(*) from prive_academie a where a.theme = 'Bibliothèque' and not exists (select 1 from ecole_vues v where v.academie_id = a.id)) >= 200$a$, $b$(select coalesce(sum(r.n), 0) from ecole_reserve() r) >= 250$b$);
  d := replace(d, $a$(select count(*) from prive_academie a where a.ecole_branche = x.branche and not exists (select 1 from ecole_vues v where v.academie_id = a.id))$a$, $b$coalesce((select r.n from reserve r where r.branche = x.branche), 0)$b$);
  d := replace(d, '  select x.* into s from ecole_sources x', '  with reserve as materialized (select * from ecole_reserve()) select x.* into s from ecole_sources x');
  if (length(d) - length(replace(d, 'reserve', ''))) / 7 <> 4 then raise exception 'ecole_a_lire a changé'; end if; execute d; end $m$;

-- 2. Visites : seules les pages de marchés et de métiers étaient comptées. L'accueil, les services et les produits ne l'étaient pas : le compteur disait 0.
-- La page envoie un nombre, jamais une personne. Les anciens chiffres ne sont pas touchés.
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.visite_page(text,text,boolean)'::regprocedure);
  if strpos(s, '|[a-z][a-z0-9-]{1,39})$') = 0 then d := replace(s, $a$'^(marches|metiers)/[a-z0-9-]{1,90}$'$a$, $b$'^((marches|metiers)/[a-z0-9-]{1,90}|[a-z][a-z0-9-]{1,39}|p)$'$b$); if d = s then raise exception 'visite_page a changé'; end if; execute d; end if;
  s := pg_get_functiondef('public.mouvements_fondateur'::regproc);
  if strpos(s, 'visites_pages') = 0 then d := replace(s, $a$select 'visites', jour, sum(nb)::int from produits_vues where jour > auj - 15 group by 2$a$, $b$select 'visites', v.jour, sum(v.nb)::int from (select jour, nb from produits_vues union all select jour, nb from visites_pages) v where v.jour > auj - 15 group by 2$b$); if d = s then raise exception 'mouvements_fondateur a changé'; end if; execute d; end if;
  -- Même titre, même chiffre : « Visites en 7 jours » du tableau de bord compte aussi toutes les pages
  s := pg_get_functiondef('public.tableau_fondateur'::regproc);
  if strpos(s, 'visites_pages') = 0 then d := replace(s, $a$(select coalesce(sum(nb), 0) from public.produits_vues where jour > current_date - 7)$a$, $b$(select coalesce(sum(nb), 0) from (select jour, nb from public.produits_vues union all select jour, nb from public.visites_pages) v where jour > current_date - 7)$b$); if d = s then raise exception 'tableau_fondateur a changé'; end if; execute d; end if;
end $m$;
