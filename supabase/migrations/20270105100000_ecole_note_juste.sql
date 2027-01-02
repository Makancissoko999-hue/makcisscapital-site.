-- La note d'un inspecteur de la vérité ne compte que les pièges passés depuis la correction du 1er janvier 2027 à 18 h UTC : avant, la consigne était fausse, pas l'inspecteur
create or replace function ecole_inspecteur_note(p_agent integer) returns integer language sql stable security definer set search_path to 'public' as $f$
  select case when count(*) >= 5 then round(100.0 * count(*) filter (where avis = attendu) / count(*))::int end from (select avis, attendu from ecole_inspections where inspecteur = p_agent and piege and rendu_le is not null and (role <> 'verite' or rendu_le > '2027-01-01 18:00+00') order by rendu_le desc limit 20) z $f$;
-- Le travail de l'École, ce sont les examens et les contrôles de leçons : le tableau de bord reçoit les deux
do $d$ declare f text := pg_get_functiondef('public.controle_general()'::regprocedure); a text := 'jsonb_build_object(''lecons'', (select count(*) from ecole_lecons where not coalesce(a_remplacer,false))'; begin
  if position('''controles''' in f) > 0 then return; end if;
  if position(a in f) = 0 then raise exception 'controle_general a changé'; end if;
  execute replace(f, a, 'jsonb_build_object(''controles'', (select count(*) from ecole_inspections where rendu_le > j), ''controles_hier'', (select count(*) from ecole_inspections where rendu_le > k and rendu_le <= j), ''lecons'', (select count(*) from ecole_lecons where not coalesce(a_remplacer,false))'); end $d$;
