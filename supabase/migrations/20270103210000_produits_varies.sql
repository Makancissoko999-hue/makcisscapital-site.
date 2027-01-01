-- Des produits de plusieurs sortes, pas seulement des classeurs : l'outil « Créateur de sites » et ses guides. Et un contrat juste pour chaque produit.
update storage.buckets set allowed_mime_types = array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/html', 'text/plain'] where id = 'numeriques';
update prive_postes set interdits = array_replace(interdits, 'Laisser plus de trois produits en attente', 'Laisser plus de douze produits en attente') where code = 'stratege_produits';
-- Le contrat disait « coût des ingrédients » pour tous les produits. Chaque produit a maintenant ses vraies limites ; sans contrat à lui, il ne se vend pas sur notre site.
create or replace function public.numerique_contrat_de(p_cle text, l text, nom text, px numeric) returns text language sql immutable set search_path to 'public' as $f$
  select case p_cle when 'cuisine' then numerique_contrat(l, nom, px) when 'stock' then regexp_replace(numerique_contrat(l, nom, px), E'\n6\\. [^\n]*', case l
    when 'es' then E'\n6. Límites. Calcula con las entradas, las salidas y los recuentos que tú escribes. No está conectado a tu caja y no sustituye a tu gestor ni un inventario real.'
    when 'en' then E'\n6. Limits. It works from the deliveries, sales and counts you type. It is not connected to your till, and does not replace your accountant or a real stock count.'
    else E'\n6. Limites. Il calcule avec les entrées, les sorties et les comptages que vous écrivez. Il n’est pas relié à votre caisse, et ne remplace ni votre comptable ni un vrai inventaire.' end) end $f$;
revoke all on function public.numerique_contrat_de(text, text, text, numeric) from public, anon, authenticated;
do $m$ declare r record; d text; begin
  for r in select * from (values
    ('equipes_rendre', 'Laisser plus de trois produits en attente', 'Laisser plus de douze produits en attente'),
    ('numerique_commander', 'contrat = numerique_contrat(g, n.noms->>g, n.prix)', 'contrat = numerique_contrat_de(n.cle, g, n.noms->>g, n.prix)'),
    ('numerique_regler', 'if p_action = ''vendre'' then', E'if p_action = ''vendre'' then\n    if numerique_contrat_de(p_cle, ''fr'', ''x'', 1) is null then raise exception ''Ce produit n’a pas encore son contrat pour notre site. Il peut se vendre sur Gumroad.''; end if;')) v(f, a, b) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'Texte attendu introuvable dans %', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $m$;
