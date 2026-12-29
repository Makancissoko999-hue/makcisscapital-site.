-- L'école n'avançait plus : la réserve de textes était trop petite et 32 classes n'avaient aucune leçon.
do $do$ declare d text; n text; begin
  d := pg_get_functiondef('public.ecole_a_lire()'::regprocedure); n := replace(replace(d, '>= 20 then return null', '>= 200 then return null'), $a$'rang', s.rang)$a$, $a$'rang', s.rang, 'branche', s.branche)$a$); if n = d then raise exception 'ecole_a_lire a changé'; end if; execute n;
  -- Tant qu'une classe a moins de 20 leçons, on prépare plus de leçons qu'on ne repasse d'examens
  d := pg_get_functiondef('public.ecole_prendre()'::regprocedure); n := replace(d, 'random() < 0.4 then', 'random() < (case when exists (select 1 from ecole_branches b where (select count(*) from ecole_lecons c where c.branche = b.id and not c.a_remplacer) < 20) then 0.7 else 0.4 end) then'); if n = d then raise exception 'ecole_prendre a changé'; end if; execute n;
end $do$;
-- 500 nouveaux élèves en réserve, d'abord dans les classes les moins remplies
with places as (select b.id branche, b.nom, b.sujet, b.guide, k, row_number() over (order by (select count(*) from ecole_eleves e where e.branche = b.id) + k, b.id) r from ecole_branches b, generate_series(1, 30) k), choisis as (select *, (select max(id) from agents_ia) + r nid from places where r <= 500),
  nouveaux as (insert into agents_ia (id, niveau, chef, nom, specialite, mission, objectif_jour, objectif_semaine, indicateur, cle, statut) select nid, 3, guide, nom || ' · réserve ' || k, nom, 'Devenir un vrai professionnel de : ' || sujet || '. Étudier de vraies sources et aider à développer MAKCISS CAPITAL.', 'Étudier et réussir ses examens', 'Monter de niveau dans sa branche', 'Examens réussis', 'eleve:' || nid, 'reserve' from choisis where not exists (select 1 from agents_ia where cle = 'eleve:2025') returning id)
insert into ecole_eleves (agent_id, branche) select c.nid, c.branche from choisis c join nouveaux n on n.id = c.nid;
