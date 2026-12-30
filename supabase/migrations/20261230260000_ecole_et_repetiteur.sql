-- 1. L'école : plus d'examens. Depuis le 30/12 à 1 h, sept travaux sur dix étaient des leçons à écrire (7 minutes chacune) : les élèves n'étudiaient presque plus.
-- 2. Le Répétiteur ne conseille plus d'aller voir des commerces : tout passe par les réseaux (décision du fondateur).
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.ecole_prendre()'::regprocedure);
  if position('then 0.35 else 0.25 end' in d) = 0 then n := replace(d, 'then 0.7 else 0.4 end', 'then 0.35 else 0.25 end'); if n = d then raise exception 'ecole_prendre a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.agent_repetiteur()'::regprocedure);
  if position('code <> ''tournee''' in d) = 0 then n := replace(d, 'from recettes_revenu() where essais > 0 order by', 'from recettes_revenu() where essais > 0 and code <> ''tournee'' order by'); if n = d then raise exception 'agent_repetiteur a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.recettes_revenu()'::regprocedure);
  if position('Aller voir des commerces' in d) > 0 then execute replace(replace(d, '''Aller voir des commerces''', '''Commerces suivis, sans déplacement'''), 'from tournee_lieux, j where vu_le >= j.d), 3', 'from tournee_lieux, j where vu_le >= j.d), 0'); end if;
  perform agent_repetiteur();
end $m$;
