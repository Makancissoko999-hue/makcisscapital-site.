-- Quand Facebook demande une vérification d'identité, on n'insiste pas : un seul essai toutes les trois heures, et les autres réseaux continuent. Une vidéo encore en préparation chez Instagram est reprise au passage suivant.
alter table public.diffusions add column conteneur text;
create or replace function public.reseau_ferme(p_reseau text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from diffusions d where d.reseau = p_reseau and d.statut = 'refusee' and d.erreur like '%[368]%' and d.cree_le > now() - interval '3 hours' and not exists (select 1 from diffusions z where z.reseau = p_reseau and z.statut = 'publiee' and z.publie_le > d.cree_le)) $f$;
create or replace function public.diffusions_prudence() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.statut = 'en_envoi' and reseau_ferme(new.reseau) then return null; end if; return new; end $f$;
create trigger diffusions_prudence before insert on public.diffusions for each row execute function public.diffusions_prudence();
do $m$ declare s text; d text; begin
  -- Le blocage d'un réseau ne compte plus dans les cinq refus qui arrêtent tout
  s := pg_get_functiondef('public.diffuseur_prendre'::regproc); d := replace(s, 'erreur is distinct from ''page du produit pas encore en ligne''', 'erreur is distinct from ''page du produit pas encore en ligne'' and coalesce(erreur, '''') not like ''%[368]%'''); if d = s then raise exception 'diffuseur_prendre'; end if; execute d;
  s := pg_get_functiondef('public.diffuseur_rendre'::regproc); d := regexp_replace(s, 'end \$function\$\s*$', E'\n  if d.statut = ''refusee'' and d.erreur like ''%[368]%'' and not exists (select 1 from notifications where titre = ''Facebook demande votre identité'' and cree_le > now() - interval ''24 hours'') then perform notifier_fondateurs(''produit'', ''Facebook demande votre identité'', ''Ouvrez l’application Facebook sur votre téléphone et suivez les instructions. Les publications reprennent ensuite toutes seules.'', ''#prive/reseaux''); end if; end $function$'); if d = s then raise exception 'diffuseur_rendre'; end if; execute d;
end $m$;
-- Les vidéos qu'Instagram prépare encore
create or replace function public.diffuseur_reprises() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select case when contexte_serveur() and not exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'conteneur', conteneur, 'vieux', cree_le < now() - interval '3 hours') order by cree_le), '[]') from diffusions where statut = 'en_envoi' and reseau = 'instagram' and conteneur is not null) else '[]' end $f$;
revoke all on function public.reseau_ferme(text), public.diffusions_prudence(), public.diffuseur_reprises() from public, anon, authenticated;
grant execute on function public.diffuseur_reprises() to service_role;
