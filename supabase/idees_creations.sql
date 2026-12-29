-- Commande d'une idée du marché Créations : la photo devient facultative (celle de l'exemple est libre de droits).
create or replace function public.video_mots(p jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare k text; n int; v text; r jsonb := '{}'; begin
  for k, n in select * from (values ('nom', 40), ('atout1', 46), ('atout2', 46), ('prix', 14), ('appel', 40)) x loop
    v := nullif(trim(regexp_replace(coalesce(p->>k, ''), '[[:cntrl:]\s]+', ' ', 'g')), '');
    if v is null and k in ('nom','atout1','appel') then raise exception 'Remplissez le nom, l’atout et l’adresse pour acheter'; end if;
    if length(v) > n then raise exception 'Un texte est trop long'; end if;
    if v ~ '[^ ]{31,}' then raise exception 'Un mot est trop long pour l’image'; end if;
    r := r || jsonb_build_object(k, v);
  end loop;
  if p->>'idee' ~ '^[a-z]{3,20}-[0-9]{2,6}$' then 
    r := r || jsonb_build_object('idee', p->>'idee', 'niveau', case when p->>'niveau' in ('pro','max') then p->>'niveau' else 'simple' end);
    -- les textes par langue : phrase, service et liste de prix, bornés
    for k in select unnest(array['fr','es','en']) loop
      if jsonb_typeof(p->'textes'->k) = 'object' then r := jsonb_set(r, '{textes}', coalesce(r->'textes', '{}') || jsonb_build_object(k, jsonb_build_object('accroche', left(regexp_replace(coalesce(p->'textes'->k->>'accroche',''), '[[:cntrl:]\s]+', ' ', 'g'), 46), 'service', left(regexp_replace(coalesce(p->'textes'->k->>'service',''), '[[:cntrl:]\s]+', ' ', 'g'), 40), 'liste', left(coalesce(p->'textes'->k->>'liste',''), 330)))); end if;
    end loop;
  end if;
  return r; end $f$;
create or replace function public.video_photos_min(p_offre text, p_mots jsonb) returns int language sql immutable set search_path to 'public' as $f$ select case when p_mots ? 'idee' then 0 when p_offre = 'affiche' then 1 else 3 end $f$;
create or replace function public.video_garde_photos() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.statut = 'acceptee' and old.statut = 'devis' and new.mots is not null and video_photos_nombre(new.jeton) < video_photos_min(new.offre, new.mots) then raise exception 'Ajoutez vos photos avant d’accepter'; end if; return new; end $f$;
do $$ declare d text; begin
  d := pg_get_functiondef('public.video_lire(uuid)'::regprocedure);
  if position('video_photos_min' in d) = 0 then d := replace(d, 'case offre when ''affiche'' then 1 else 3 end', 'video_photos_min(offre, mots)'); execute d; end if;
  d := pg_get_functiondef('public.video_corriger(uuid,jsonb)'::regprocedure);
  if position('''idee''' in d) = 0 then d := replace(d, 'set mots = m,', 'set mots = m || case when c.mots ? ''idee'' then jsonb_build_object(''idee'', c.mots->>''idee'', ''niveau'', c.mots->>''niveau'', ''textes'', jsonb_set(coalesce(c.mots->''textes'', ''{}''), array[c.langues_video[1]], coalesce(c.mots->''textes''->c.langues_video[1], ''{}'') || jsonb_build_object(''accroche'', m->>''atout1'', ''service'', m->>''nom''))) else ''{}'' end,'); execute d; end if;
end $$;
revoke execute on function public.video_photos_min(text, jsonb) from public, anon, authenticated;
-- Ce que l'Agent Penseur apprend : ce que le fondateur retire, et ce que les gens touchent. Aucune donnée personnelle.
create table if not exists public.idees_retirees (cle text primary key check (cle ~ '^[a-z]{2,20}-[0-9]{2,6}$'), accroche text not null check (length(accroche) <= 60), raison text not null check (raison in ('phrase','photo','dessin','deja_vu','prix')), cree_le timestamptz not null default now());
create table if not exists public.idees_touchees (cle text not null check (cle ~ '^[a-z]{2,20}-[0-9]{2,6}$'), jour date not null default current_date, accroche text not null check (length(accroche) <= 60), fois int not null default 1, primary key (cle, jour));
alter table public.idees_retirees enable row level security; alter table public.idees_touchees enable row level security;
revoke all on public.idees_retirees, public.idees_touchees from anon, authenticated;
create or replace function public.idee_retirer(p_cle text, p_accroche text, p_raison text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  insert into idees_retirees (cle, accroche, raison) values (p_cle, left(p_accroche, 60), p_raison) on conflict (cle) do update set raison = excluded.raison; end $f$;
create or replace function public.idee_touchee(p_cle text, p_accroche text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if p_cle !~ '^[a-z]{2,20}-[0-9]{2,6}$' or (select count(*) from idees_touchees where jour = current_date) > 5000 then return; end if;
  insert into idees_touchees (cle, accroche) values (p_cle, left(p_accroche, 60)) on conflict (cle, jour) do update set fois = least(idees_touchees.fois + 1, 100000); end $f$;
create or replace function public.idees_lecons() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('retirees', coalesce((select jsonb_agg(jsonb_build_object('cle', cle, 'accroche', accroche, 'raison', case raison when 'phrase' then 'la phrase est faible' when 'photo' then 'la photo ne va pas' when 'dessin' then 'le dessin ne va pas' when 'prix' then 'le prix n’est pas juste' else 'déjà vu' end) order by cree_le desc) from (select * from idees_retirees order by cree_le desc limit 3000) r), '[]'),
    'aimees', coalesce((select jsonb_agg(accroche) from (select min(accroche) accroche from idees_touchees t where jour > current_date - 60 and not exists (select 1 from idees_retirees r where r.cle = t.cle) group by cle having sum(fois) >= 5 order by sum(fois) desc limit 8) a), '[]')) $f$;
revoke execute on function public.idee_retirer(text, text, text) from public, anon; grant execute on function public.idee_retirer(text, text, text) to authenticated;
revoke execute on function public.idee_touchee(text, text), public.idees_lecons() from public; grant execute on function public.idee_touchee(text, text), public.idees_lecons() to anon, authenticated;

-- Les trois niveaux et leurs prix. Le fondateur les change depuis « Créations ».
create table if not exists public.creations_prix (genre text check (genre in ('affiche','video','site')), niveau text check (niveau in ('simple','pro','max')), prix numeric not null check (prix between 1 and 5000), modifie_le timestamptz not null default now(), primary key (genre, niveau));
alter table public.creations_prix enable row level security; revoke all on public.creations_prix from anon, authenticated;
insert into public.creations_prix (genre, niveau, prix) values ('affiche','simple',15),('affiche','pro',39),('affiche','max',89),('video','simple',29),('video','pro',69),('video','max',149),('site','simple',149),('site','pro',349),('site','max',790) on conflict do nothing;
create or replace function public.creations_prix_fixer(p_genre text, p_niveau text, p_prix numeric) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  update creations_prix set prix = round(p_prix), modifie_le = now() where genre = p_genre and niveau = p_niveau; if not found then raise exception 'Prix inconnu'; end if; end $f$;
revoke execute on function public.creations_prix_fixer(text, text, numeric) from public, anon; grant execute on function public.creations_prix_fixer(text, text, numeric) to authenticated;
do $$ declare d text; begin
  d := pg_get_functiondef('public.idees_lecons()'::regprocedure);
  if position('creations_prix' in d) = 0 then d := replace(d, 'select jsonb_build_object(''retirees''', 'select jsonb_build_object(''prix'', (select jsonb_object_agg(genre, n) from (select genre, jsonb_object_agg(niveau, prix) n from creations_prix group by genre) x), ''retirees'''); execute d; end if;
  d := pg_get_functiondef('public.video_express(jsonb)'::regprocedure);
  if position('creations_prix' in d) = 0 then d := replace(d, 'c.prix := case o when ''affiche'' then 15 else 29 end;', 'c.mots := m; c.prix := coalesce((select x.prix from creations_prix x where x.genre = case o when ''affiche'' then ''affiche'' else ''video'' end and x.niveau = coalesce(m->>''niveau'', ''simple'')), case o when ''affiche'' then 15 else 29 end);'); execute d; end if;
end $$;
-- Le contrat dit exactement ce qui est livré
do $$ declare d text; begin
  if to_regprocedure('public.video_contrat_base(commandes_video)') is null then
    d := pg_get_functiondef('public.video_contrat_final(commandes_video)'::regprocedure); execute replace(d, 'public.video_contrat_final(', 'public.video_contrat_base('); end if; end $$;
create or replace function public.video_contrat_final(c commandes_video) returns text language sql stable set search_path to 'public' as $f$
  select case when c.mots ? 'idee' then regexp_replace(video_contrat_base(c), '1\. [^\n]*', '1. ' || case c.langue
    when 'es' then 'Trabajo. MAKCISS CAPITAL crea para ' || replace(c.commerce, '\', '') || ': ' || case c.offre when 'affiche' then case c.mots->>'niveau' when 'max' then 'una campaña de 5 piezas (cartel A4, story, lista de precios, tarjeta regalo, tarjeta de visita) en español, francés e inglés' when 'pro' then 'un cartel en 3 formatos (A4, publicación, story)' else 'un cartel A4' end else case c.mots->>'niveau' when 'max' then 'un vídeo vertical de unos 30 segundos en español, francés e inglés' when 'pro' then 'un vídeo vertical de unos 20 segundos' else 'un vídeo vertical de unos 15 segundos' end || ', con voz y música' end || '.'
    when 'en' then 'Work. MAKCISS CAPITAL creates for ' || replace(c.commerce, '\', '') || ': ' || case c.offre when 'affiche' then case c.mots->>'niveau' when 'max' then 'a 5-piece campaign (A4 poster, story, price list, gift card, business card) in English, Spanish and French' when 'pro' then 'a poster in 3 formats (A4, post, story)' else 'an A4 poster' end else case c.mots->>'niveau' when 'max' then 'a vertical video of about 30 seconds in English, Spanish and French' when 'pro' then 'a vertical video of about 20 seconds' else 'a vertical video of about 15 seconds' end || ', with voice and music' end || '.'
    else 'Travail. MAKCISS CAPITAL crée pour ' || replace(c.commerce, '\', '') || ' : ' || case c.offre when 'affiche' then case c.mots->>'niveau' when 'max' then 'une campagne de 5 pièces (affiche A4, story, liste de prix, carte cadeau, carte de visite) en français, espagnol et anglais' when 'pro' then 'une affiche en 3 formats (A4, publication, story)' else 'une affiche A4' end else case c.mots->>'niveau' when 'max' then 'une vidéo verticale d’environ 30 secondes en français, espagnol et anglais' when 'pro' then 'une vidéo verticale d’environ 20 secondes' else 'une vidéo verticale d’environ 15 secondes' end || ', avec voix et musique' end || '.' end)
    else video_contrat_base(c) end $f$;
revoke execute on function public.video_contrat_base(commandes_video), public.video_contrat_final(commandes_video) from public, anon, authenticated;
