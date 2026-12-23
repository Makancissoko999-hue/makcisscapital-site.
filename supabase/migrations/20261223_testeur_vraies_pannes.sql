-- Une page de marché pas encore écrite n'est pas une panne ; une vraie panne prend toujours un agent.
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.agent_testeur()'::regprocedure) into s;
  if position('code = 404' in s) = 0 then n := replace(s, '  select count(*) into n from pages_testees', '  delete from pages_testees where url like ''%/marches/%'' and code = 404 and demande is null;
  select count(*) into n from pages_testees'); if n = s then raise exception 'ancre testeur'; end if; execute n; end if;
  select pg_get_functiondef('public.travail_reel()'::regprocedure) into s;
  if position('code <> 200 then 1e6' in s) = 0 then n := replace(s, 'case when url like ''%/marches/%'' then 1 else 5 end', 'case when code <> 200 then 1e6 when url like ''%/marches/%'' then 1 else 5 end'); if n = s then raise exception 'ancre travail'; end if; execute n; end if; end $m$;
