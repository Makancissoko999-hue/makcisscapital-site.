-- Cadence du Studio, demandée par le fondateur le 31/12/2026 : le plus possible, sans jamais répéter. Vidéos toutes les 2 h, carrousels toutes les 3 h, de 9 h à 22 h, sur chaque réseau.
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.diffuseur_films(int)'::regprocedure); d := replace(replace(s, 'p_h < 12', 'p_h < 9'), 'interval ''20 hours''', 'interval ''2 hours'''); if d not like '%p_h < 9 %' or d not like '%''2 hours''%' then raise exception 'diffuseur_films'; end if; execute d;
  s := pg_get_functiondef('public.diffuseur_studio(int)'::regprocedure); d := replace(s, 'interval ''5 hours''', 'interval ''3 hours'''); if d = s then raise exception 'diffuseur_studio'; end if; execute d;
end $m$;
update public.prive_postes set frequence = 'six fois par jour', mission = 'Réunit une photo, les vrais écrans et les vrais prix, dans un style qui change à chaque fois : carrousels et vidéos.' where code = 'studio';
