do $m$ declare x text[]; f oid; d text; begin
  foreach x slice 1 in array array[
    ['prouver_paiement','quantite * prix_unitaire, devise from reservations','quantite * prix_unitaire + frais, devise from reservations'],
    ['caisse_fondateur','r.titre, r.quantite * r.prix_unitaire, r.devise, part_reservation(r)','r.titre, r.quantite * r.prix_unitaire + r.frais, r.devise, part_reservation(r)'],
    ['encaissements','r.titre, r.quantite * r.prix_unitaire, r.quantite','r.titre, r.quantite * r.prix_unitaire + r.frais, r.quantite'],
    ['ventes_reelles','p.le, r.quantite * r.prix_unitaire, part_reservation(r)','p.le, r.quantite * r.prix_unitaire + r.frais, part_reservation(r)'],
    ['agent_moteur_revenus','coalesce(sum(quantite * prix_unitaire), 0) from reservations','coalesce(sum(quantite * prix_unitaire + frais), 0) from reservations']] loop
    select oid into strict f from pg_proc where pronamespace = 'public'::regnamespace and proname = x[1]; d := pg_get_functiondef(f);
    if position(x[3] in d) = 0 then if position(x[2] in d) = 0 then raise exception 'ancre %', x[1]; end if; execute replace(d, x[2], x[3]); end if;
  end loop; end $m$;
