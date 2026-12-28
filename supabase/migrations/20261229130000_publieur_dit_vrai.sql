-- L'Agent Publieur annonçait « en vente » des produits que la règle du fondateur du 24/12 (z_vrai_proprietaire) retirait aussitôt.
-- Tant que cette règle est active, il ne publie plus rien, n'annonce plus rien, et dit pourquoi. La règle elle-même ne change pas.
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.agent_publieur()'::regprocedure);
  if position('z_vrai_proprietaire' in d) = 0 then
    n := replace(d, 'select count(*) into total from cj_produits where statut = ''publie'';', 'select count(*) into total from cj_produits x join produits p on p.id = x.produit_id where p.statut = ''publie'';');
    if n = d then raise exception 'agent_publieur a changé (compte) : à revoir'; end if; d := n;
    n := replace(d, '  if jour >= maxj or total >= maxt', '  if exists (select 1 from pg_trigger where tgname = ''z_vrai_proprietaire'' and tgenabled <> ''D'') then perform agent_passage(''publieur'', total || '' produit(s) CJ en vente · '' || att || '' prêt(s), non mis en vente : votre règle du 24/12 interdit de vendre sans vrai propriétaire ou commission prouvée''); return 0; end if;' || E'\n' || '  if jour >= maxj or total >= maxt');
    if n = d then raise exception 'agent_publieur a changé (règle) : à revoir'; end if;
    execute n;
  end if;
end $$;
