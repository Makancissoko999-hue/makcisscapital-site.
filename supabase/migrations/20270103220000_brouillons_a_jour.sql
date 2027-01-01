-- Un produit amélioré remplace son ancien fichier : la fiche suit, et un brouillon ou un produit retiré se refait seul. Un produit en vente ne change jamais sans le fondateur.
do $m$ declare r record; d text; begin
  for r in select * from (values
    ('equipes_rendre', 'fiche = coalesce(numeriques.fiche, excluded.fiche)', 'fiche = case when exists (select 1 from vitrines v where v.numerique = numeriques.cle and v.statut in (''en_vente'',''a_vendre'')) then coalesce(numeriques.fiche, excluded.fiche) else coalesce(excluded.fiche, numeriques.fiche) end'),
    ('gumroad_surveiller', 'get diagnostics prets = row_count;', E'get diagnostics prets = row_count;\n  update vitrines v set statut = ''a_preparer'', empreinte = n.propose->>''empreinte'', essais = 0, erreur = null, decide_le = now() from numeriques n\n    where n.cle = v.numerique and v.statut in (''brouillon'',''retire'') and n.propose->>''empreinte'' <> v.empreinte and n.propose#>>''{controle,fautes}'' = ''0'';\n  if found then prets := prets + 1; end if;')) v(f, a, b) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'Texte attendu introuvable dans %', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $m$;
