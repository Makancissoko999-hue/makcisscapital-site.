-- Déjà installée le 30/12/2026 avec l'accord du fondateur.
-- Le menu des classes : même résultat, 4 secondes -> 0,1 seconde. Le nombre de leçons par famille est compté une fois par classe, et seules les lignes qui changent sont écrites.
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.ecole_menu_refaire()'::regprocedure);
  if position('b.petite' in d) = 0 then
    n := replace(d, 'from ecole_branches b join bon x on true', 'from (select b.*, (select count(*) from bon y where y.famille = b.famille) < 120 as petite from ecole_branches b offset 0) b join bon x on true');
    n := replace(n, 'or (select count(*) from bon y where y.famille = b.famille) < 120;', 'or b.petite;');
    n := replace(n, 'insert into ecole_menu select * from neuf on conflict', 'insert into ecole_menu (branche, lecon_id, rang) select z.branche, z.lecon_id, z.rang from neuf z left join ecole_menu m on m.branche = z.branche and m.lecon_id = z.lecon_id where m.rang is distinct from z.rang on conflict');
    if position('or b.petite;' in n) = 0 or position('is distinct from z.rang' in n) = 0 then raise exception 'ecole_menu_refaire a changé : à relire'; end if; execute n; end if;
end $m$;
