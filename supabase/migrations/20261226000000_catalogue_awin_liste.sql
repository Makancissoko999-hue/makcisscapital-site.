-- Awin : une seule adresse (la liste officielle des catalogues) suffit pour toutes les marques, présentes et à venir. L'ancienne forme reste acceptée.
create or replace function public.affiliation_relier(p_url text)
 returns text language plpgsql security definer set search_path to 'public'
as $function$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; p_url := regexp_replace(coalesce(p_url, ''), '\s', '', 'g');
  if length(p_url) > 3000 or (p_url !~ '^https://productdata\.awin\.com/datafeed/download/apikey/[A-Za-z0-9]{16,64}/' and p_url !~ '^https://ui\.awin\.com/productdata-darwin-download/publisher/[0-9]{3,12}/[A-Za-z0-9]{16,64}/[0-9]+/feedList$') then raise exception 'Ce n’est pas l’adresse du catalogue Awin. Elle commence par https://ui.awin.com/productdata-darwin-download/ et finit par feedList.'; end if;
  if p_url !~ '/feedList$' and p_url !~ '/format/csv/' then raise exception 'Choisissez le format CSV dans Awin, puis copiez l’adresse.'; end if;
  perform coffre_ecrire('awin_flux', p_url);
  insert into prive_config (cle, valeur) values ('awin', '{"etat":"essai","auto":true}') on conflict (cle) do update set valeur = excluded.valeur;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Catalogue Awin relié', 'Agent Affiliation'); return 'ok'; end $function$;
