-- Le poste « Studio » porte un lieu accepté par la base (« base » ou « ordinateur ») : sans cela, le premier carrousel était refusé.
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.studio_rendre(jsonb)'::regprocedure); d := replace(s, '2, ''github'', ''trois fois par jour''', '2, ''base'', ''trois fois par jour''');
  if d = s then raise exception 'studio_rendre'; end if; execute d;
end $m$;
