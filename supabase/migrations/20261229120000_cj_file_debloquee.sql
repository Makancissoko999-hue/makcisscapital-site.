-- Agent CJ : la file de contrôle ne se bloque plus.
-- Mesuré le 28/12 : 11 produits retirés par CJ étaient redemandés sans fin. Un avis vide (null) les plaçait avant les produits en vente,
-- qui n'étaient plus contrôlés et sortaient de la vente au bout de 2 jours.
alter table public.cj_produits add column if not exists essaye_le timestamptz;

-- 1. En vente d'abord, puis acceptés, puis acceptés sortis de la vente faute de contrôle, puis le reste. Un essai raté passe derrière les autres.
create or replace function public.cj_a_verifier() returns jsonb
language plpgsql volatile security definer set search_path to 'public' as $$
declare r jsonb; begin
  with choix as (
    select pid, titre_original, titre, categorie, entrepot, destination, image, listes, (photos is null or description is null) incomplet,
      case when statut = 'publie' then 1 when statut = 'propose' and verdict = 'oui' then 2 when statut = 'epuise' then 3 else 4 end rang, greatest(verifie_le, essaye_le) vu
    from cj_produits
    where verifie_le < now() - interval '5 hours' and coalesce(essaye_le, '-infinity') < now() - interval '5 hours'
      and (statut in ('publie', 'propose') or (statut = 'epuise' and verdict = 'oui' and coalesce(essaye_le, '-infinity') < now() - interval '20 hours'))
    order by rang, vu limit 8),
  note as (update cj_produits p set essaye_le = now() from choix c where p.pid = c.pid)
  select coalesce(jsonb_agg(to_jsonb(c) - 'rang' - 'vu' order by c.rang, c.vu), '[]') into r from choix c;
  return r;
end $$;
revoke all on function public.cj_a_verifier() from public, anon, authenticated;
grant execute on function public.cj_a_verifier() to service_role;

-- 2. CJ dit « retiré » : le produit quitte la file, et la vente s'il y était. La ligne reste dans l'historique.
create or replace function public.cj_disparu(p_pids text[]) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare c record; n int := 0; begin
  for c in select pid, titre, produit_id from cj_produits where pid = any(p_pids) and statut <> 'ecarte' for update loop
    update cj_produits set statut = 'ecarte', essaye_le = now() where pid = c.pid; n := n + 1;
    update produits set statut = 'retire' where id = c.produit_id and statut = 'publie';
    if found then perform notifier_fondateurs('produit', 'Produit CJ retiré : ' || left(c.titre, 70), 'Le fournisseur ne le propose plus.', '#prive/revenus'); end if;
  end loop; return n;
end $$;
revoke all on function public.cj_disparu(text[]) from public, anon, authenticated;
grant execute on function public.cj_disparu(text[]) to service_role;

-- 3. Un produit accepté dont le stock est revenu peut être remis en vente : il se détache de son ancienne fiche, déjà retirée (sauf si elle a une commande).
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.cj_deposer(jsonb)'::regprocedure);
  if position('Fiche détachée' in d) = 0 then
    n := replace(d, 'verifie_le = now(),', 'verifie_le = now(), /* Fiche détachée */ produit_id = case when cj_produits.statut = ''epuise'' and excluded.stock >= 5 and not exists (select 1 from commandes o where o.produit_id = cj_produits.produit_id) and not exists (select 1 from produits f where f.id = cj_produits.produit_id and f.statut = ''publie'') then null else cj_produits.produit_id end,');
    if n = d then raise exception 'cj_deposer a changé : à revoir'; end if;
    execute n;
  end if;
end $$;
