-- Traçabilité : tout ce que les agents ont publié sur les réseaux, avec la date exacte. Lecture seule, réservée au fondateur.
create or replace function public.trace_reseaux() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (
    select d.reseau, d.genre, d.statut, d.publie_le as le, coalesce(p.titre, q.titre) as titre
    from diffusions d left join produits p on p.id = d.produit_id left join produits_partenaires q on q.id = d.partenaire_produit_id
    where d.statut = 'publiee' and d.publie_le is not null order by d.publie_le desc limit 1000) y);
end $$;
revoke all on function public.trace_reseaux() from public, anon;
grant execute on function public.trace_reseaux() to authenticated;
