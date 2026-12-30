-- Les erreurs que les agents rencontraient avec la base sans rien dire. Le Surveillant prévient à partir de trois de suite.
create table if not exists public.pannes_agents (
  agent text not null, quoi text not null, message text, n int not null default 1,
  premier_le timestamptz not null default now(), dernier_le timestamptz not null default now(), primary key (agent, quoi));
alter table public.pannes_agents enable row level security;
revoke all on public.pannes_agents from public, anon, authenticated;
create or replace function public.panne_noter(p_agent text, p_quoi text, p_message text) returns void language sql security definer set search_path to 'public' as $f$
  insert into pannes_agents as p (agent, quoi, message) values (left(p_agent, 60), left(p_quoi, 80), left(p_message, 200))
  on conflict (agent, quoi) do update set message = excluded.message, dernier_le = now(),
    n = case when p.dernier_le < now() - interval '26 hours' then 1 else p.n + 1 end, premier_le = case when p.dernier_le < now() - interval '26 hours' then now() else p.premier_le end $f$;
revoke all on function public.panne_noter(text, text, text) from public, anon, authenticated;
grant execute on function public.panne_noter(text, text, text) to service_role;
do $m$ declare d text := pg_get_functiondef('public.surveillance_constats()'::regprocedure); n text; begin
  if position('pannes_agents' in d) > 0 then return; end if;
  -- La panne s'efface seule quand elle ne revient plus : on attend deux fois son rythme habituel, au moins une heure
  n := replace(d, '  union all select ''base-chargee''', '  union all select ''cache-'' || x.agent || ''-'' || x.quoi, x.agent, ''la base refuse sa demande « '' || x.quoi || '' » : '' || x.n || '' fois depuis '' || to_char(x.premier_le at time zone ''Europe/Madrid'', ''DD/MM HH24:MI'') || '' : '' || left(coalesce(x.message, ''''), 100), null::text from pannes_agents x where x.n >= 3 and x.dernier_le > now() - greatest(interval ''1 hour'', 2 * (x.dernier_le - x.premier_le) / (x.n - 1))' || E'\n' || '  union all select ''base-chargee''');
  if n = d then raise exception 'surveillance_constats a changé : relire avant'; end if; execute n; end $m$;
