-- L'Agent des Ventes lisait un ancien compteur (les produits seulement) et annonçait « 0 visite ».
-- Il lit maintenant aussi le vrai compteur des visites venues des réseaux et dit où les gens s'arrêtent.
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.agent_ventes()'::regprocedure);
  n := replace(d, 'select coalesce(sum(nb), 0) into visites from visites_canal where jour > current_date - 7;',
    'select coalesce(sum(nb), 0) + (select coalesce(sum(nb), 0) from parcours where etape = ''visite'' and jour > current_date - 7) into visites from visites_canal where jour > current_date - 7;');
  if n = d then raise exception 'agent_ventes a changé (compteur)'; end if; d := n;
  n := replace(d, '(visites || '' visite(s) en 7 jours, 0 réservation : trop peu de visiteurs''',
    '(visites || '' visite(s) venues des réseaux en 7 jours, '' || (select coalesce(sum(nb), 0) from parcours where etape = ''idee'' and jour > current_date - 7) || '' modèle(s) regardé(s), '' || (select coalesce(sum(nb), 0) from parcours where etape = ''essai'' and jour > current_date - 7) || '' essai(s) de site, 0 réservation''');
  if n = d then raise exception 'agent_ventes a changé (phrase)'; end if;
  execute n;
end $m$;
