-- Notre logo est sur les films depuis le 1er janvier 2027 à 14 h 51 UTC. La limite de 16 h 30 écartait des films déjà bons : elle passe à 15 h.
do $m$ declare f text; d text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('diffuseur_films', 'diffuseur_studio') loop
    d := pg_get_functiondef(f::regprocedure);
    if position('2027-01-01 16:30+00' in d) = 0 then raise exception 'limite introuvable dans %', f; end if;
    execute replace(d, '2027-01-01 16:30+00', '2027-01-01 15:00+00');
  end loop;
end $m$;
-- Trois conseils dont les photos ne vont pas avec le texte (tiroirs, clé sur une semelle, clé géante) : ils ne partent pas sur les réseaux.
update public.studio_films set statut = 'retire' where id ~ '^maison-studio-conseil-(telephones|chaussures|pizzeria)-0101-';
