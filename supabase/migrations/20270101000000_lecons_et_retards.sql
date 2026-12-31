-- 1. L'école donne d'abord les leçons tirées de notre vrai travail, puis le reste.
-- 2. Un agent qui passe une fois par jour a 30 heures avant d'être dit en retard, avec une seule alerte par jour.
--    Le Contrôleur de l'Atelier ne travaille que s'il y a un fichier nouveau : son collègue Atelier numérique, dans le même programme, signe chaque jour pour les deux.
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.ecole_prendre()'::regprocedure);
  n := replace(d, 'order by (select w.rang from ecole_menu w where w.branche = e.branche and w.lecon_id = c.id), random() limit 1', 'order by (c.source like ''Leçon MAKCISS%'') desc nulls last, (select w.rang from ecole_menu w where w.branche = e.branche and w.lecon_id = c.id), random() limit 1');
  if n = d then raise exception 'ecole_prendre a changé'; end if; execute n;
  d := pg_get_functiondef('public.agent_orchestrateur()'::regprocedure);
  if position('else interval ''1 day'' end;' in d) = 0 or position('''Agent '' || r.nom' in d) = 0 or position('r.code || ''-'' || to_char(now(), ''YYYYMMDDHH24'')' in d) = 0 or position('not in (''orchestrateur'', ''gouverneur'')' in d) = 0 then raise exception 'agent_orchestrateur a changé'; end if;
  n := replace(d, 'else interval ''1 day'' end;', 'else interval ''30 hours'' end;');
  n := replace(n, '''Agent '' || r.nom', 'case when r.nom like ''Agent %'' then '''' else ''Agent '' end || r.nom');
  n := replace(n, 'r.code || ''-'' || to_char(now(), ''YYYYMMDDHH24'')', 'r.code || ''-'' || to_char(now(), ''YYYYMMDD'')');
  n := replace(n, 'not in (''orchestrateur'', ''gouverneur'')', 'not in (''orchestrateur'', ''gouverneur'', ''controleur_atelier'')');
  execute n;
end $m$;
