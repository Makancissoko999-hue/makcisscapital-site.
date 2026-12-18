-- Migration 15 : les radars et la veille tournent sur le serveur (fonction « radars »), plus besoin de l'ordinateur.
create or replace function public.alerter_serveur(p_titre text, p_detail text, p_empreinte text) returns integer
language sql security definer set search_path = public as $$
  select public.alerter('orchestrateur', 'attention', p_titre, p_detail, null, null, p_empreinte);
$$;
revoke execute on function public.alerter_serveur(text, text, text) from public, anon, authenticated;
grant execute on function public.alerter_serveur(text, text, text) to service_role;

create or replace function public.lancer_radars() returns bigint
language sql security definer set search_path = public, extensions as $$
  select net.http_post(
    url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/radars',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from public.prive_config where cle = 'push_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$;
revoke execute on function public.lancer_radars() from public, anon, authenticated;

update public.prive_postes set lieu = 'base', frequence = 'toutes les 3 heures' where code in ('radar_europe', 'radar_monde', 'veille');

select cron.unschedule('radars') where exists (select 1 from cron.job where jobname = 'radars');
select cron.schedule('radars', '27 */3 * * *', 'select public.lancer_radars()');
select public.lancer_radars();
