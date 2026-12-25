-- L'agent Diffuseur ne publie plus l'ancienne annonce qui mélange français et espagnol.
-- Les annonces de marque partent maintenant par la fonction « annonces », une langue par publication.
-- Le reste de diffuseur_prendre ne change pas. Si le texte attendu n'est pas trouvé, rien n'est modifié.
do $m$
declare d text := pg_get_functiondef('public.diffuseur_prendre()'::regprocedure); a int; b int;
begin
  a := strpos(d, E'  if h >= 12 then\n    foreach r in array');
  b := strpos(d, E'  foreach r in array array[''facebook'',''instagram''] loop\n    continue when r = ''instagram'' and pg->>''ig_nom'' is null;\n    continue when (select count(*)');
  if a = 0 or b <= a or b - a > 1500 or strpos(substr(d, a, b - a), 'prive_campagne') = 0 then
    raise exception 'diffuseur_prendre a changé : relire avant de modifier';
  end if;
  execute left(d, a - 1) || substr(d, b);
end $m$;
