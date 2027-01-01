-- Le choix du produit partenaire du jour cherchait encore les vidéos du modèle 12 : les nouvelles n'étaient pas reconnues.
-- Désormais, seul un produit dont les trois vidéos sont au modèle 14 (professionnel, sans mention « IA ») peut partir.
do $m$
declare f text; d text; a text := 'and (c.en_cours or c.trio_pro or (simples.n < 7 and p_reseau <> ''mg''))'; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('publication_suivante', 'mg_partenaire_suivant') loop
    d := pg_get_functiondef(f::regprocedure); if position('-m14.mp4' in d) > 0 then continue; end if;
    if position('-m12.mp4' in d) = 0 then raise exception '% a changé', f; end if;
    d := replace(d, '-m12.mp4', '-m14.mp4');
    if f like 'publication_suivante%' then if position(a in d) = 0 then raise exception 'choix a changé'; end if; d := replace(d, a, 'and c.trio_pro'); end if;
    execute d;
  end loop;
end $m$;
