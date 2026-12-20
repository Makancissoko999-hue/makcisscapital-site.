-- Diagnostic en lecture seule : vérifier les déclencheurs réels des agents.
-- À exécuter dans Supabase SQL Editor avec un rôle autorisé à lire cron.job.
-- Aucun secret, aucune donnée membre et aucune modification ne sont nécessaires.

-- 1) Jobs déclarés actuellement dans pg_cron.
select
  jobid,
  jobname,
  schedule,
  active,
  command
from cron.job
where jobname in (
  'radars',
  'agent-apporteur',
  'agent-journaliste'
)
order by jobname;

-- 2) Dernières exécutions : état, durée et message du moteur.
select
  j.jobname,
  r.runid,
  r.status,
  r.start_time,
  r.end_time,
  r.return_message
from cron.job_run_details r
join cron.job j on j.jobid = r.jobid
where j.jobname in (
  'radars',
  'agent-apporteur',
  'agent-journaliste'
)
order by r.start_time desc
limit 60;

-- 3) Détecter d'éventuels doublons de jobs associés aux fonctions Radar/Veille.
select
  jobid,
  jobname,
  schedule,
  active,
  command
from cron.job
where command ilike '%lancer_radars%'
   or command ilike '%agent_apporteur%'
   or command ilike '%agent_journaliste%'
order by jobname;
