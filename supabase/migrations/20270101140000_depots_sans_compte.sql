-- Dépôts sans compte (« Je cherche », « Trouver un acheteur ») : langue du client gardée, téléphone utilisable sur WhatsApp,
-- produits déjà chez nous montrés tout de suite, erreurs claires, même compte d'acheteurs dans les trois langues
alter table public.besoins add column if not exists langue text not null default 'fr' check (langue in ('fr','es','en'));
alter table public.materiel_vente add column if not exists langue text not null default 'fr' check (langue in ('fr','es','en'));

-- +34…, 0034… : un numéro complet. Sans l'indicatif, le lien WhatsApp du fondateur n'ouvrirait personne.
create or replace function public.tel_international(p text) returns text language sql immutable set search_path to 'public' as $f$
  select case when t ~ '^\+[1-9]\d{7,14}$' then t end from (select regexp_replace(regexp_replace(coalesce(p, ''), '[^\d+]', '', 'g'), '^00', '+') t) x $f$;
revoke all on function public.tel_international(text) from public, anon, authenticated;

drop function if exists public.deposer_besoin(jsonb);
create function public.deposer_besoin(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare e text := lower(nullif(trim(p->>'email'), '')); brut text := nullif(trim(p->>'telephone'), ''); t text := tel_international(p->>'telephone'); m text := trim(coalesce(p->>'mot', ''));
  lg text := case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end; l jsonb; n int;
begin
  if coalesce(p->>'site', '') <> '' then return jsonb_build_object('ok', true, 'produits', '[]'::jsonb); end if;
  if (p->>'accord')::boolean is not true then raise exception 'Cochez la case pour que nous puissions vous répondre'; end if;
  if length(m) not between 3 and 80 then raise exception 'Écrivez ce que vous cherchez en quelques mots'; end if;
  if produit_refuse(m || ' ' || coalesce(p->>'details', '')) then raise exception 'Nous ne cherchons pas ce type de produit'; end if;
  if length(trim(coalesce(p->>'nom', ''))) not between 2 and 80 or length(trim(coalesce(p->>'pays', ''))) not between 2 and 60 then raise exception 'Écrivez votre nom et votre pays'; end if;
  if e is null and brut is null then raise exception 'Laissez un téléphone ou un email.'; end if;
  if e is not null and (e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 160) then raise exception 'Écrivez une adresse email valide'; end if;
  if brut is not null and t is null then raise exception 'Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33'; end if;
  if (select count(*) from besoins where cree_le > now() - interval '1 hour') >= 40 or (select count(*) from besoins where cree_le > now() - interval '1 day' and (email = e or telephone = t)) >= 5 then raise exception 'Trop de demandes. Réessayez plus tard.'; end if;
  insert into besoins (mot, details, pays, budget, nom, email, telephone, langue) values (m, nullif(left(trim(p->>'details'), 300), ''), trim(p->>'pays'), nullif(left(trim(p->>'budget'), 40), ''), trim(p->>'nom'), e, t, lg);
  l := coalesce(chercher_produits(m, lg, false, 5), '[]'::jsonb); n := jsonb_array_length(l);
  perform notifier_fondateurs('affaire', 'Quelqu’un cherche : ' || left(m, 60), trim(p->>'pays') || case when n > 0 then ' · ' || n || ' produit(s) déjà chez nous' else ' · les agents cherchent un vendeur' end, '#prive/besoins');
  return jsonb_build_object('ok', true, 'produits', l);
end $f$;
revoke all on function public.deposer_besoin(jsonb) from public;
grant execute on function public.deposer_besoin(jsonb) to anon, authenticated;

do $m$ declare d text; a text; begin
  -- Le fondateur répond avec le titre du produit dans la langue du client
  a := pg_get_functiondef('public.besoins_fondateur()'::regprocedure);
  d := replace(a, 'b.statut, b.cree_le, produits_pour_besoin(b.mot) produits', 'b.statut, b.cree_le, b.langue, chercher_produits(b.mot, b.langue, false, 5) produits');
  if d = a and a not like '%b.langue%' then raise exception 'besoins_fondateur a changé'; end if; execute d;

  a := pg_get_functiondef('public.deposer_materiel(jsonb)'::regprocedure);
  if a not like '%tel_international%' then
    d := replace(a, 'if length(regexp_replace(coalesce(p->>''telephone'', ''''), ''\D'', '''', ''g'')) not between 8 and 15 then raise exception ''Écrivez un téléphone valide avec l’indicatif du pays''; end if;',
      'if public.tel_international(p->>''telephone'') is null then raise exception ''Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33''; end if;
  if coalesce(nullif(p->>''commission'', '''')::numeric, 7) not between 1 and 40 then raise exception ''La commission va de 1 à 40 %%''; end if;
  if nullif(p->>''prix'', '''')::numeric <= 0 then raise exception ''Écrivez un prix plus grand que zéro, ou laissez la case vide''; end if;');
    d := replace(d, 'commission_pct, nom, email, telephone)', 'commission_pct, nom, email, telephone, langue)');
    d := replace(d, 'e, left(trim(p->>''telephone''), 30)) returning', 'e, public.tel_international(p->>''telephone''), case when p->>''langue'' in (''es'',''en'') then p->>''langue'' else ''fr'' end) returning');
    if not (d ~ 'La commission va de' and d ~ 'telephone, langue\)' and d ~ 'else ''fr'' end\) returning') then raise exception 'deposer_materiel a changé'; end if; execute d; end if;

  -- « muebles de oficina » et « office furniture » comptaient tout le mobilier (196) ; « mobilier de bureau » comptait juste (49)
  a := pg_get_functiondef('public.acheteurs_question(text)'::regprocedure);
  if a not like '%office furniture%' then
    d := replace(a, E'begin\n  q := plainto_tsquery', E'begin\n  t := regexp_replace(t, ''\\m(muebles? de oficina|mobiliario de oficina|office furniture)\\M'', ''mobilier de bureau'', ''g'');\n  q := plainto_tsquery');
    if d = a then raise exception 'acheteurs_question a changé'; end if; execute d; end if;
end $m$;
