-- Le compteur des agents dit la vérité.
-- Avant : « Travaux des agents » comptait les changements d'état notés au journal. Un journal plus calme ressemblait à des agents qui baissent.
-- Maintenant : les vrais passages réussis, et à part les travaux finis et validés par le relecteur.
do $$
declare d text := pg_get_functiondef('public.mouvements_fondateur()'::regprocedure); n text;
begin
  if d ~ 'maisons_travaux' then return; end if;
  n := replace(d, $a$select 'passages', le from agents_historique where le > now() - interval '15 days')$a$,
    $b$select 'travaux', fini_le from maisons_travaux where statut = 'bon' and fini_le > now() - interval '15 days'),
    -- Les passages sont très nombreux : ils sont comptés une seule fois, par jour
    passe as (select (start_time at time zone 'Europe/Paris')::date j, count(*)::int nb, count(*) filter (where start_time >= j0 - interval '1 day' and start_time < now() - interval '1 day') tot
      from cron.job_run_details where status = 'succeeded' and start_time > now() - interval '15 days' group by 1)$b$);
  if n = d then raise exception 'Le texte à remplacer a changé (source)'; end if;
  d := n; n := replace(d, $a$from produits_vues where jour > auj - 15 group by 2)$a$, $b$from produits_vues where jour > auj - 15 group by 2 union all select 'passages', j, nb from passe)$b$);
  if n = d then raise exception 'Le texte à remplacer a changé (jours)'; end if;
  d := n; n := replace(d, $a$'hier', case when c.heure$a$, $b$'hier', case when c.cle = 'passages' then (select coalesce(sum(tot), 0) from passe) when c.heure$b$);
  if n = d then raise exception 'Le texte à remplacer a changé (hier)'; end if;
  d := n; n := replace(d, $a$('passages', 13, true))$a$, $b$('travaux', 13, true), ('passages', 14, true))$b$);
  if n = d then raise exception 'Le texte à remplacer a changé (ordre)'; end if;
  execute n;
end $$;

-- L'Agent Fabricant passe sur GitHub, qui saute des passages : le délai annoncé devient celui qui est tenu. Au-delà, l'alerte reste.
update prive_postes set frequence = 'toutes les 4 heures' where nom = 'Agent Fabricant' and frequence = 'toutes les 15 minutes';
