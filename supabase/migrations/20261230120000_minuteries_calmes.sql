-- Moins de passages à vide. Aucun agent n'est arrêté ni effacé : ceux qui n'ont rien à faire passent moins souvent. L'ancien rythme est gardé pour revenir en arrière.
create table public.minuteries_avant (tache text primary key, rythme text not null, le timestamptz not null default now()); alter table public.minuteries_avant enable row level security; revoke all on public.minuteries_avant from anon, authenticated;
do $m$ declare r record; j cron.job; begin
  for r in select * from (values
    ('agent-surveillant','*/5 * * * *','surveillant','toutes les 5 minutes'), ('equipe-tourner','2-59/5 * * * *','chasseur_vendeurs','toutes les 5 minutes'), ('agent-conducteur','*/2 * * * *','conducteur','toutes les 2 minutes'),
    ('agent-contacts','7-59/15 * * * *','chercheur_contacts','toutes les 15 minutes'), ('agent-analyste','12-59/20 * * * *','comprendre','toutes les 20 minutes'), ('agent-chaine','10,30,50 * * * *','chaine','toutes les 20 minutes'),
    ('agent-selectionneur','1 * * * *','selectionneur','toutes les heures'), ('agent-redacteur','4 * * * *','redacteur','toutes les heures'), ('agent-verificateur','9 * * * *','verificateur','toutes les heures'), ('agent-chef-equipe','13 * * * *','chef_equipe','toutes les heures'),
    ('agent-comite','59 * * * *','comite','toutes les heures'), ('agent-besoins','15,45 * * * *','besoins','toutes les 30 minutes'), ('agent-tournee','6,36 * * * *','besoins-locaux','toutes les 30 minutes'), ('agent-controle-mille','30 * * * *','','' ),
    ('agent-acheteurs','19 * * * *','acheteurs','toutes les heures'), ('agent-guetteur','38 * * * *','guetteur','toutes les heures'), ('agent-createurs','45 * * * *','createurs','toutes les heures'), ('agent-vitrine-tiktok','52 * * * *','vitrine_tiktok','toutes les heures'), ('agent-vitrines','37 * * * *','vitrines','toutes les heures'),
    ('agent-fiches-appel','6 * * * *','',''), ('agent-publieur','26 * * * *','',''), ('agent-orchestrateur','0,30 * * * *','orchestrateur','toutes les 30 minutes'), ('agent-organisation','21 * * * *','organisation','toutes les heures'), ('agent-traceur','44 * * * *','traceur','toutes les heures'),
    ('agent-connexions','5,35 * * * *','connexions','toutes les 30 minutes'), ('agent-testeur','9,39 * * * *','testeur','toutes les 30 minutes')) t(tache, rythme, poste, frequence) loop
    select * into j from cron.job where jobname = r.tache; if j.jobid is null then raise exception 'tâche absente : %', r.tache; end if;
    insert into minuteries_avant (tache, rythme) values (r.tache, j.schedule); perform cron.alter_job(j.jobid, schedule := r.rythme);
    if r.poste <> '' then update prive_postes set frequence = r.frequence where code = r.poste; end if; end loop;
  update prive_postes set frequence = 'toutes les 5 minutes' where code = 'stratege'; end $m$;
-- Le Surveillant regarde aussi les agents qui passent mais échouent (Radar Europe est resté en échec 8 heures sans être signalé)
do $m$ declare d text := pg_get_functiondef('public.surveillance_constats()'::regprocedure); n text; begin
  n := replace(d, '  union all select ''base-chargee''', '  union all select ''poste-'' || g.nom, g.nom, ''échoue depuis '' || coalesce(to_char(g.dernier_succes at time zone ''Europe/Madrid'', ''DD/MM HH24:MI''), ''toujours'') || '' : '' || left(coalesce(g.resultat, ''''), 120), null::text from prive_agents g where g.statut = ''echec'' and g.dernier_passage > now() - interval ''26 hours'' and coalesce(g.dernier_succes, ''-infinity'') < now() - interval ''3 hours''' || E'\n' || '  union all select ''base-chargee''');
  if n = d then raise exception 'surveillance_constats a changé : relire avant'; end if; execute n; end $m$;
