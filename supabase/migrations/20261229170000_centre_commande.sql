-- Centre de commande du fondateur : lecture seule. Les échanges réels entre agents, les passages des tâches et les achats publics ouverts par pays.
create or replace function public.centre_commande() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('le', now(),
    'liens', (select coalesce(jsonb_agg(to_jsonb(x) order by x.nb desc), '[]') from (select de, vers, count(*) nb, count(*) filter (where le > now() - interval '24 hours') jour, max(le) dernier from chaine_journal where le > now() - interval '7 days' group by 1, 2) x),
    'fil', (select coalesce(jsonb_agg(to_jsonb(x) order by x.le desc), '[]') from (select le, de, vers, fait from chaine_journal order by le desc limit 12) x),
    'heures', (select jsonb_agg(jsonb_build_object('h', g.h, 'nb', coalesce(r.nb, 0), 'rate', coalesce(r.rate, 0)) order by g.h) from generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') g(h)
      left join (select date_trunc('hour', start_time) h, count(*) nb, count(*) filter (where status = 'failed') rate from cron.job_run_details where start_time > now() - interval '25 hours' group by 1) r on r.h = g.h),
    'pays', (select coalesce(jsonb_agg(to_jsonb(x) order by x.nb desc), '[]') from (select pays, count(*) nb from prive_radar where secteur is not null and coalesce(date_limite, publie + 30, current_date) >= current_date group by 1) x),
    'publications', (select count(*) from diffusions where statut = 'publiee' and publie_le > now() - interval '24 hours') + (select count(*) from tiktok_envois where statut = 'publiee' and publie_le > now() - interval '24 hours'));
end $f$;
revoke all on function public.centre_commande() from public, anon;
grant execute on function public.centre_commande() to authenticated;
