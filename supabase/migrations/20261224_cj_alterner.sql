-- L'heure paire contrôle les stocks, l'heure impaire cherche de nouveaux produits
do $d$ declare s text; begin s := pg_get_functiondef('cj_a_verifier'::regproc); execute replace(s, 'limit 12', 'limit (case when extract(hour from now())::int % 2 = 0 then 12 else 3 end)'); end $d$;
