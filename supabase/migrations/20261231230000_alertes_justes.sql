-- Deux fausses alertes « urgentes » en moins :
-- 1. L'Agent Juge : les quasi-doublons ne sont jamais jugés, exprès. On compte seulement ce qu'il peut vraiment juger, et depuis plus de 5 heures.
-- 2. L'Agent Diffuseur : une pause Facebook décidée n'est pas une panne.
do $m$
declare d text := pg_get_functiondef('public.surveillance_constats()'::regprocedure); n text; debut int; fin int;
begin
  debut := position('  select ''agent-juge''' in d); fin := position('  union all select ''agent-cj''' in d);
  if debut = 0 or fin <= debut then raise exception 'surveillance_constats a changé : agent-juge introuvable'; end if;
  n := left(d, debut - 1) || $j$  select 'agent-juge', 'Agent Juge', z.n || ' produit(s) attendent un contrôle depuis plus de 5 heures', null::text
    from (select count(*) n from jsonb_array_elements(public.cj_a_juger(8)) x join cj_produits c on c.pid = x->>'pid' where c.trouve_le < now() - interval '5 hours') z
    where z.n > 0 and coalesce((select max(juge_le) from cj_produits), '-infinity') < now() - interval '5 hours'
$j$ || substring(d from fin);
  d := replace(n, $a$where coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') = 'oui' and not exists$a$, $a$where coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') = 'oui' and coalesce((select valeur from prive_config where cle = 'pause_facebook'), 'non') <> 'oui' and not exists$a$);
  if d = n then raise exception 'surveillance_constats a changé : agent-diffuseur introuvable'; end if;
  execute d;
end $m$;
