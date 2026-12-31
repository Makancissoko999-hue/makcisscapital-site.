-- Les vidéos du Studio partent aussi sur Facebook, Instagram et Telegram : une par réseau et par jour. Et rien ne part avec un prix qui n'est plus le vrai.
create table public.studio_films (id text primary key check (id ~ '^maison-studio-[a-z0-9-]{4,90}-(fr|es|en)$'), sujet text not null, langue text not null check (langue in ('fr','es','en')), titre text not null, video text not null check (video ~ '^tv/ia/maison-studio-[a-z0-9-]+\.mp4$'), legende text not null check (length(legende) between 60 and 1900), statut text not null default 'pret' check (statut in ('pret','retire')), cree_le timestamptz not null default now());
alter table public.studio_films enable row level security; revoke all on public.studio_films from anon, authenticated;
alter table public.diffusions add column film text references public.studio_films(id) on delete set null, add column video text;
alter table public.diffusions drop constraint diffusions_genre_check; alter table public.diffusions add constraint diffusions_genre_check check (genre in ('produit','vendeurs','acheteurs','annonce','partenaire','revendeur_lr','carrousel','film'));

-- Un texte qui parle de nos versions doit montrer les prix d'aujourd'hui, tous
create or replace function public.studio_prix_vrai(p_histoire text, p_legende text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select case when p_histoire = 'conseil' then true else coalesce(bool_and(p_legende ~ ('(^|[^0-9,.])(' || trim_scale(prix) || '[[:space:]]?€|€' || trim_scale(prix) || '([^0-9]|$))')), false) end from creations_prix where (p_histoire = 'site' and genre = 'site') or (p_histoire = 'affiche' and genre = 'affiche' and niveau = 'simple') $f$;

create or replace function public.studio_films_noter(p jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$ declare n int; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  insert into studio_films (id, sujet, langue, titre, video, legende, cree_le)
    select x->>'id', left(x->>'id', -3), x->>'langue', left(x->>'titre', 200), x->>'video', x->>'legende', (x->>'cree')::timestamptz from jsonb_array_elements(p) x
    where x->>'id' ~ '^maison-studio-[a-z0-9-]{4,90}-(fr|es|en)$' and x->>'video' ~ '^tv/ia/maison-studio-[a-z0-9-]+\.mp4$' and length(x->>'legende') between 60 and 1900 and x->>'legende' ~ 'makcisscapital\.com' and x->>'legende' !~* '(milagro|miracle|garantizado|garanti à vie|gana dinero|gagnez de l.argent|sans risque|sin riesgo|dernière chance|solo hoy)'
    limit 40 on conflict (id) do nothing;
  get diagnostics n = row_count; return n; end $f$;

create or replace function public.diffuseur_films(p_h int) returns uuid[] language plpgsql security definer set search_path to 'public' as $f$ declare r text; f studio_films; i uuid; k int; pris uuid[] := '{}'; begin
  if p_h < 12 or p_h > 21 then return pris; end if;
  foreach r in array array['facebook','instagram'] loop
    continue when r = 'instagram' and (select nullif(valeur, '')::jsonb->>'ig_nom' from prive_config where cle = 'meta_page') is null;
    continue when exists (select 1 from diffusions where reseau = r and statut <> 'refusee' and cree_le > now() - interval '9 minutes');
    continue when exists (select 1 from diffusions where reseau = r and genre = 'film' and statut <> 'refusee' and cree_le > now() - interval '20 hours');
    -- La langue change à chaque fois ; un sujet ne passe qu'une fois par réseau
    select count(*) into k from diffusions where reseau = r and genre = 'film' and statut <> 'refusee';
    select s.* into f from studio_films s where s.statut = 'pret' and s.cree_le > now() - interval '10 days' and studio_prix_vrai(split_part(s.id, '-', 3), s.legende)
      and not exists (select 1 from diffusions d join studio_films z on z.id = d.film where z.sujet = s.sujet and d.reseau = r and (d.statut <> 'refusee' or d.cree_le > now() - interval '3 hours')) and (select count(*) from diffusions d where d.film = s.id and d.reseau = r) < 3
      order by s.cree_le, (s.langue = (array['es','fr','es','en'])[k % 4 + 1]) desc, s.langue limit 1;
    continue when f.id is null;
    insert into diffusions (reseau, genre, film, video, texte, langue) values (r, 'film', f.id, f.video, replace(f.legende, 's=tv', 's=' || r), f.langue) returning id into i; pris := pris || i;
  end loop; return pris; end $f$;

do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.diffuseur_prendre'::regproc); d := replace(replace(s, 'pris := pris || diffuseur_studio(h);', E'pris := pris || diffuseur_films(h);\n  pris := pris || diffuseur_studio(h);'), '''images'', df.images,', '''images'', df.images, ''video'', df.video,'); if d not like '%diffuseur_films(h)%' or d not like '%df.video%' then raise exception 'diffuseur_prendre'; end if; execute d;
  -- Un carrousel qui attend avec un ancien prix est retiré, il ne part jamais
  s := pg_get_functiondef('public.diffuseur_studio(int)'::regprocedure); d := replace(s, E'  foreach r in array array[''facebook'',''instagram''] loop', E'  update studio_carrousels z set statut = ''retire'' where z.statut = ''pret'' and not studio_prix_vrai(z.histoire, z.legende);\n  foreach r in array array[''facebook'',''instagram''] loop'); if d = s then raise exception 'diffuseur_studio'; end if; execute d;
  s := pg_get_functiondef('public.studio_fondateur()'::regprocedure); d := replace(s, '''liste'', (select', '''films'', (select coalesce(jsonb_object_agg(f.id, jsonb_build_object(''statut'', f.statut, ''vrai'', studio_prix_vrai(split_part(f.id, ''-'', 3), f.legende), ''envois'', (select jsonb_agg(jsonb_build_object(''r'', d.reseau, ''s'', d.statut, ''le'', d.publie_le, ''l'', d.langue)) from diffusions d join studio_films z on z.id = d.film where z.sujet = f.sujet))), ''{}'') from studio_films f where f.cree_le > now() - interval ''21 days''), ''liste'', (select'); if d = s then raise exception 'studio_fondateur'; end if; execute d;
end $m$;

-- Le fondateur peut garder une vidéo sur la TV sans l'envoyer aux réseaux
create or replace function public.studio_film_retirer(p_id text) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  update studio_films set statut = 'retire' where sujet = left(p_id, -3); end $f$;
revoke all on function public.studio_prix_vrai(text, text), public.studio_films_noter(jsonb), public.diffuseur_films(int), public.studio_film_retirer(text) from public, anon, authenticated;
grant execute on function public.studio_films_noter(jsonb) to service_role; grant execute on function public.studio_film_retirer(text) to authenticated;
