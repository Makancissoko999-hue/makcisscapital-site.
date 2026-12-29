-- L'agent Surveillant relisait tout le journal des tâches une fois par agent, chaque minute.
-- Le journal est maintenant lu une seule fois. Le résultat est le même. (Appliquée le 29/12/2026.)
do $m$
declare d text := pg_get_functiondef('public.surveillance_constats()'::regprocedure); n text;
begin
  if d like '%with dernier as materialized%' then return; end if;
  n := replace(d, $a$  select 'agent-juge', 'Agent Juge'$a$, $b$  with dernier as materialized (select distinct on (r.jobid) r.jobid, r.status, r.return_message from cron.job_run_details r where r.start_time > now() - interval '26 hours' and r.status in ('succeeded','failed') order by r.jobid, r.runid desc)
  select 'agent-juge', 'Agent Juge'$b$);
  if n = d then raise exception 'début introuvable'; end if;
  d := n;
  n := replace(d, $a$join lateral (select status, return_message from cron.job_run_details r where r.jobid = j.jobid and r.start_time > now() - interval '26 hours' and r.status in ('succeeded','failed') order by runid desc limit 1) d on true$a$, $b$join dernier d on d.jobid = j.jobid$b$);
  if n = d then raise exception 'jointure introuvable'; end if;
  execute n;
end $m$;
