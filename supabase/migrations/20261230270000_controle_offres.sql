-- Le fondateur contrôle ses offres : le prix, le nom en trois langues, et si elle est en vente ou non. Les clients voient le changement tout de suite.
alter table public.creations_prix add column if not exists noms jsonb not null default '{}'::jsonb, add column if not exists ouvert boolean not null default true;

create or replace function public.creations_offres() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  return (select jsonb_agg(jsonb_build_object('genre', genre, 'niveau', niveau, 'prix', prix, 'noms', noms, 'ouvert', ouvert, 'modifie_le', modifie_le)) from creations_prix where genre in ('affiche','video','site')); end $f$;

create or replace function public.creations_offre_regler(p_genre text, p_niveau text, p_prix numeric, p_noms jsonb, p_ouvert boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare l text; v text; propres jsonb := '{}'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  if p_prix is null or round(p_prix) not between 1 and 5000 then raise exception 'Le prix va de 1 à 5000 €'; end if;
  foreach l in array array['fr','es','en'] loop v := trim(regexp_replace(coalesce(p_noms->>l, ''), '\s+', ' ', 'g'));
    if v = '' then continue; end if; if length(v) > 24 or v ~ '[<>]' then raise exception 'Un nom a 24 lettres au plus'; end if; propres := propres || jsonb_build_object(l, v); end loop;
  perform 1 from creations_prix where genre = p_genre for update;
  if not coalesce(p_ouvert, true) and not exists (select 1 from creations_prix where genre = p_genre and niveau <> p_niveau and ouvert) then raise exception 'Gardez au moins une offre en vente'; end if;
  update creations_prix set prix = round(p_prix), noms = propres, ouvert = coalesce(p_ouvert, true), modifie_le = now() where genre = p_genre and niveau = p_niveau; if not found then raise exception 'Offre inconnue'; end if; end $f$;
revoke all on function public.creations_offres(), public.creations_offre_regler(text, text, numeric, jsonb, boolean) from public, anon;
grant execute on function public.creations_offres(), public.creations_offre_regler(text, text, numeric, jsonb, boolean) to authenticated;

-- Une offre retirée de la vente ne se commande plus, même avec un ancien lien. Les sites déjà vendus ou à l'essai continuent.
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.idees_lecons()'::regprocedure);
  if position('''fermes''' in d) = 0 then n := replace(d, 'select jsonb_build_object(''prix'',', 'select jsonb_build_object(''noms'', (select coalesce(jsonb_object_agg(genre, n), ''{}'') from (select genre, jsonb_object_agg(niveau, noms) n from creations_prix group by genre) x), ''fermes'', (select coalesce(jsonb_object_agg(genre, n), ''{}'') from (select genre, jsonb_agg(niveau) n from creations_prix where not ouvert group by genre) x), ''prix'','); if n = d then raise exception 'idees_lecons a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.site_gerer(bigint)'::regprocedure);
  if position('''fermes''' in d) = 0 then n := replace(d, '''prix'', (select jsonb_object_agg(niveau, prix) from creations_prix where genre = ''site''),', '''prix'', (select jsonb_object_agg(niveau, prix) from creations_prix where genre = ''site''), ''noms'', (select jsonb_object_agg(niveau, noms) from creations_prix where genre = ''site''), ''fermes'', (select coalesce(jsonb_agg(niveau), ''[]'') from creations_prix where genre = ''site'' and not ouvert),'); if n = d then raise exception 'site_gerer a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.site_garder(bigint,jsonb)'::regprocedure);
  if position('plus en vente' in d) = 0 then n := replace(d, 'select prix into px from creations_prix where genre = ''site'' and niveau = n;', 'select prix into px from creations_prix where genre = ''site'' and niveau = n and (ouvert or n = k.niveau); if px is null then raise exception ''Cette offre n’est plus en vente''; end if;'); if n = d then raise exception 'site_garder a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.video_express(jsonb)'::regprocedure);
  if position('plus en vente' in d) = 0 then n := replace(d, 'r := video_demander(', 'if exists (select 1 from creations_prix x where x.genre = case o when ''affiche'' then ''affiche'' else ''video'' end and x.niveau = coalesce(m->>''niveau'', ''simple'') and not x.ouvert) then raise exception ''Cette offre n’est plus en vente. Choisissez-en une autre.''; end if; r := video_demander('); if n = d then raise exception 'video_express a changé : à relire'; end if; execute n; end if;
  -- « Dès » : le plus petit prix parmi les offres en vente
  d := pg_get_functiondef('public.texte_creation(jsonb,text,text)'::regprocedure);
  if position('where ouvert' in d) = 0 then n := replace(replace(d, 'max(prix) filter', 'min(prix) filter'), 'from creations_prix where niveau = ''simple''', 'from creations_prix where ouvert'); if n = d then raise exception 'texte_creation a changé : à relire'; end if; execute n; end if;
end $m$;
