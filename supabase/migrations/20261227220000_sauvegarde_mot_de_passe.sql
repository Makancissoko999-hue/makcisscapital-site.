-- Une sauvegarde demande toujours le mot de passe : on passe seulement par sauvegarde_ouvrir()
revoke execute on function public.sauvegarde_fondateur() from public, anon, authenticated;

-- Demande du fondateur (27/12) : publier les vidéos qui existent. TikTok 3 par jour, Facebook et Instagram 6 par jour.
create or replace function public.cadence(r text) returns table(quota integer, ecart interval, videos integer, maximum integer, repos_jours integer) language sql stable security definer set search_path to 'public' as $function$
  select q, case when q > 16 then interval '24 hours' else interval '15 hours' end / q - interval '3 minutes', n, m, j from (
    select l.maximum m, l.repos_jours j, c.n::int n, least(l.maximum, greatest(case r when 'tiktok' then 3 else 1 end, ceil(c.n / l.repos_jours::numeric)))::int q from plafonds_reseaux l,
      lateral (select count(distinct w.produit_id) n from videos_produits w join produits p on p.id = w.produit_id where p.statut = 'publie' and coalesce(p.stock_disponible, 1) > 0 and w.centimes = round(p.prix * 100)) c where l.reseau = r) x $function$;
update public.prive_config set valeur = '6' where cle = 'partenaires_par_jour';
