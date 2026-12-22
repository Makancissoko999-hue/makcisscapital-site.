-- Le service d'email gratuit s'arrête à 100 emails par jour. Publicité et alertes s'arrêtent à 85 : 15 places restent toujours pour les comptes (inscription, mot de passe).
create or replace function public.emails_place() returns int language sql stable security definer set search_path to 'public' as $f$
  select greatest(0, 85 - (select count(*) from affaires where envoye_auto_le > now() - interval '24 hours') - (select count(*) from prospects_partenaires where canal = 'email' and envoye_le > now() - interval '24 hours')
    - (select count(*) from radar_vip_emails where le > now() - interval '24 hours') - (select count(*) from compte_emails where le > now() - interval '24 hours'))::int $f$;
revoke all on function public.emails_place() from public, anon, authenticated; grant execute on function public.emails_place() to service_role;
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.radar_courrier(int)'::regprocedure) into s; if position('emails_place' in s) = 0 then n := replace(s, 'least(p_max, 60 -', 'least(p_max, emails_place(), 60 -'); if n = s then raise exception 'radar'; end if; execute n; end if;
  select pg_get_functiondef('public.prospects_a_envoyer(int)'::regprocedure) into s; if position('emails_place' in s) = 0 then n := replace(s, 'least(p_max, (public.quota_envoi()', 'least(p_max, public.emails_place(), (public.quota_envoi()'); if n = s then raise exception 'prospects'; end if; execute n; end if;
  select pg_get_functiondef('public.invitations_pretes()'::regprocedure) into s; if position('emails_place' in s) = 0 then n := replace(s, 'limit (quota - deja)', 'limit least(quota - deja, public.emails_place())'); if n = s then raise exception 'invitations'; end if; execute n; end if; end $m$;
-- Chemin de recherche fixe pour 4 fonctions, et 2 fonctions du fondateur fermées aux visiteurs
do $m$ declare r record; begin
  for r in select p.oid::regprocedure f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('equipe_note','nom_simple','pays_langue','produit_du_titre') loop execute format('alter function %s set search_path to public, extensions', r.f); end loop; end $m$;
revoke execute on function public.quota_envoi_fondateur(), public.envoi_reprendre() from public, anon; grant execute on function public.quota_envoi_fondateur(), public.envoi_reprendre() to authenticated;
