-- Visites : 359 lignes du premier jour étaient surtout des robots (311 pages de marché lues une seule fois chacune).
-- On compte seulement les personnes, et l'ancien compte est rangé à part, sans rien perdre.
create table if not exists public.visites_pages_robots (like public.visites_pages including all);
alter table public.visites_pages_robots enable row level security;
revoke all on public.visites_pages_robots from anon, authenticated;
with x as (delete from public.visites_pages returning *) insert into public.visites_pages_robots select * from x on conflict do nothing;
update public.marches_poids set visites = 0, poids = least(100, 25 * inscrits), maj_le = now() where visites > 0;

drop function if exists public.visite_page(text, text);
create or replace function public.visite_page(p_page text, p_canal text default '', p_humain boolean default false) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if p_humain is not true or coalesce(p_page, '') !~ '^(marches|metiers)/[a-z0-9-]{1,90}$' then return; end if;
  if (select count(*) from visites_pages where jour = current_date) >= 3000 and not exists (select 1 from visites_pages where jour = current_date and page = p_page and origine = canal_connu(p_canal)) then return; end if;
  insert into visites_pages (page, origine) values (p_page, canal_connu(p_canal)) on conflict (jour, page, origine) do update set nb = least(visites_pages.nb + 1, 100000); end $f$;
revoke all on function public.visite_page(text, text, boolean) from public;
grant execute on function public.visite_page(text, text, boolean) to anon, authenticated;

-- Chef testeur : il surveille aussi les pages récentes et les pages métiers, et il dit combien de marchés attendent leur page
do $m$ declare d text := pg_get_functiondef('public.agent_testeur()'::regprocedure); begin
  if d like '%cuisine-rentable.html%' then return; end if;
  d := replace(d, '''mentions-legales.html'',''sitemap.xml''', '''mentions-legales.html'',''services.html'',''mon-site.html'',''modele-site.html'',''ma-boutique.html'',''rendez-vous.html'',''cuisine-rentable.html'',''supprimer-compte.html'',''conditions.html'',''vu-en-video.html'',''vu-sur-tiktok.html'',''video-pro.html'',''sitemap.xml''');
  d := replace(d, '    union select ''https://makcisscapital.com/p/''', '    union select url from pages_annoncees where url like ''https://makcisscapital.com/metiers/%''
    union select ''https://makcisscapital.com/p/''');
  d := replace(d, 'declare p record; n int; begin', 'declare p record; n int; k int; begin');
  d := replace(d, '  delete from pages_testees where url like ''%/marches/%'' and code = 404 and demande is null;', '  -- Un marché nouveau attend sa page quelques heures : il est compté à part, ce n''est pas une panne
  with x as (delete from pages_testees where url like ''%/marches/%'' and code = 404 and demande is null returning 1) select count(*) into k from x;');
  d := replace(d, ' || n || '' en panne'')', ' || n || '' en panne'' || case when k > 0 then '' · '' || k || '' marché(s) attendent leur page'' else '''' end)');
  if not (d ~ 'cuisine-rentable' and d ~ '/metiers/' and d ~ 'k int; begin' and d ~ 'into k from x' and d ~ 'attendent leur page') then raise exception 'agent_testeur a changé'; end if;
  execute d; end $m$;
