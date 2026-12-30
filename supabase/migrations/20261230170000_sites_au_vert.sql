-- Les sites clients méritent leur prix : page légale, prix calculés par le serveur, informations effacées après 12 mois.
-- 1. Le prix d'un service vient de la fiche du commerce, jamais du téléphone de l'acheteur. Null : ce service n'existe pas.
create or replace function public.site_service(k sites_clients, n text) returns jsonb language sql stable set search_path to 'public' as $f$
  select s from jsonb_array_elements(k.donnees->'services') s where n <> '' and exists (select 1 from jsonb_each_text(s->'n') x where x.value = n) limit 1 $f$;
create or replace function public.site_prix(t text) returns numeric language sql immutable set search_path to 'public' as $f$
  select case when t ~ '^\s*\d{1,6}([.,]\d{1,2})?\s*€?\s*$' then replace(regexp_replace(t, '[^0-9.,]', '', 'g'), ',', '.')::numeric end $f$;
revoke all on function public.site_service(sites_clients, text), public.site_prix(text) from public, anon, authenticated;
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.site_demander(text, jsonb)'::regprocedure);
  if position('site_service(' in d) = 0 then
    n := replace(d, 'if site_ligne(x->>''n'', 50) <> '''' then c := c || jsonb_build_object(''n'', site_ligne(x->>''n'', 50), ''p'', site_ligne(x->>''p'', 14), ''q'', site_nombre(x->>''q'', 1, 99, 1)); end if; end loop; end if;',
      'if site_ligne(x->>''n'', 50) <> '''' then v := site_service(k, site_ligne(x->>''n'', 50)); if v is null and g = ''commande'' then raise exception ''Ce produit n’est plus proposé. Rechargez la page.''; end if; c := c || jsonb_build_object(''n'', site_ligne(x->>''n'', 50), ''p'', coalesce(v->>''p'', ''''), ''q'', site_nombre(x->>''q'', 1, 99, 1)); end if; end loop; end if;
  if g = ''commande'' and jsonb_array_length(c) > 0 and not exists (select 1 from jsonb_array_elements(c) y where site_prix(y->>''p'') is null) then tot := (select sum(site_prix(y->>''p'') * (y->>''q'')::int) from jsonb_array_elements(c) y); end if;');
    n := replace(n, 'x jsonb; r sites_demandes; begin', 'x jsonb; v jsonb; tot numeric; r sites_demandes; begin');
    n := replace(n, 'case when g = ''cadeau'' then site_nombre(p->>''montant'', 5, 1000, 5) end,', 'case when g = ''cadeau'' then site_nombre(p->>''montant'', 5, 1000, 5) else tot end,');
    if n = d or position('tot numeric' in n) = 0 or position('else tot end' in n) = 0 or position('site_service(k' in n) = 0 then raise exception 'site_demander a changé : relire avant'; end if; execute n; end if;
  -- 2. La page légale : qui vend
  d := pg_get_functiondef('public.site_propre(jsonb, uuid)'::regprocedure);
  if position('titulaire' in d) = 0 then
    n := replace(d, 'if length(r->>''nom'') < 2 then', 'r := r || jsonb_build_object(''titulaire'', site_ligne(p->>''titulaire'', 80), ''nif'', case when site_ligne(p->>''nif'', 30) ~ ''^[A-Za-z0-9 ./-]{4,30}$'' then upper(site_ligne(p->>''nif'', 30)) else '''' end, ''courriel'', case when p->>''courriel'' ~ ''^[^@\s]+@[^@\s]+\.[^@\s]+$'' then left(lower(p->>''courriel''), 160) else '''' end);
  if length(r->>''nom'') < 2 then'); if n = d then raise exception 'site_propre a changé : relire avant'; end if; execute n; end if;
  d := pg_get_functiondef('public.site_garder(bigint, jsonb)'::regprocedure);
  if position('titulaire' in d) = 0 then
    n := replace(d, '  select prix into px from creations_prix', '  if jsonb_typeof(p->''legal'') = ''object'' then update sites_clients set donnees = site_propre(donnees || jsonb_build_object(''titulaire'', p->''legal''->>''titulaire'', ''nif'', p->''legal''->>''nif'', ''adresse'', p->''legal''->>''adresse'', ''courriel'', p->''legal''->>''courriel''), client_id) where id = k.id returning * into k; end if;
  if coalesce(k.donnees->>''titulaire'', '''') = '''' or coalesce(k.donnees->>''nif'', '''') = '''' or coalesce(k.donnees->>''adresse'', '''') = '''' or coalesce(k.donnees->>''courriel'', '''') = '''' then raise exception ''Remplissez la page légale : nom, numéro fiscal, adresse et email''; end if;
  select prix into px from creations_prix'); if n = d then raise exception 'site_garder a changé : relire avant'; end if; execute n; end if;
end $m$;
-- 3. Les noms et téléphones des clients sont effacés 12 mois après la demande, comme la page légale le dit
create or replace function public.sites_effacer() returns integer language sql security definer set search_path to 'public' as $f$
  with x as (delete from sites_demandes where cree_le < now() - interval '12 months' returning 1) select count(*)::int from x $f$;
revoke all on function public.sites_effacer() from public, anon, authenticated;
select cron.schedule('sites-effacer', '37 3 * * *', 'select public.sites_effacer()');
