-- « Mon IA » modifie le site sans attendre Claude : elle propose, le fondateur approuve, le robot essaie et publie
create table if not exists public.pilote_modifs (
  id bigint generated always as identity primary key,
  proprietaire_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  titre text not null check (length(titre) between 3 and 120),
  changements jsonb not null check (jsonb_typeof(changements) = 'array' and jsonb_array_length(changements) between 1 and 5 and length(changements::text) <= 40000),
  statut text not null default 'propose' check (statut in ('propose', 'approuve', 'annule')),
  cree_le timestamptz not null default now(), approuve_le timestamptz);
alter table public.pilote_modifs enable row level security;
revoke all on public.pilote_modifs from anon, authenticated;
grant select on public.pilote_modifs to authenticated;
grant insert (titre, changements) on public.pilote_modifs to authenticated;
grant update (statut, approuve_le) on public.pilote_modifs to authenticated;
create policy pilote_modifs_lire on public.pilote_modifs for select to authenticated using (proprietaire_id = (select auth.uid()) and (select public.est_fondateur()));
create policy pilote_modifs_proposer on public.pilote_modifs for insert to authenticated with check (proprietaire_id = (select auth.uid()) and statut = 'propose' and (select public.est_fondateur()));
create policy pilote_modifs_decider on public.pilote_modifs for update to authenticated using (proprietaire_id = (select auth.uid()) and statut = 'propose' and (select public.est_fondateur())) with check (proprietaire_id = (select auth.uid()) and statut in ('approuve', 'annule'));
-- Lu par le robot de publication : seulement ce que le fondateur a approuvé et qui va devenir public
create or replace function public.modifs_a_publier() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titre', titre, 'changements', changements) order by id), '[]') from (select * from pilote_modifs where statut = 'approuve' and approuve_le > now() - interval '2 days' order by id limit 20) x $$;
revoke execute on function public.modifs_a_publier() from public;
grant execute on function public.modifs_a_publier() to anon, authenticated;

-- Publier maintenant : l'ordre du fondateur passe avant le rythme automatique
create table if not exists public.pilote_ordres (
  id bigint generated always as identity primary key, reseau text not null check (reseau in ('tiktok', 'facebook', 'instagram')),
  produit uuid not null references public.produits_partenaires(id) on delete cascade, cree_le timestamptz not null default now(), pris_le timestamptz);
alter table public.pilote_ordres enable row level security;
revoke all on public.pilote_ordres from anon, authenticated;
create or replace function public.pilote_publier(p_reseau text, p_mot text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare r text; l text[]; a produits_partenaires; dit text := ''; vid text := coalesce((select valeur from prive_config where cle = 'videos_ia'), ''); m text := nullif(trim(p_mot), ''); begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then raise exception 'Les agents sont à l’arrêt. Relancez-les d’abord.'; end if;
  l := case p_reseau when 'partout' then array['tiktok', 'facebook', 'instagram'] when 'tiktok' then array['tiktok'] when 'facebook' then array['facebook'] when 'instagram' then array['instagram'] else null end;
  if l is null then raise exception 'Réseau inconnu'; end if;
  foreach r in array l loop
    if r = 'tiktok' and not coalesce((select nullif(valeur, '')::jsonb from prive_config where cle = 'buffer') @> '{"etat":"ok"}', false) then dit := dit || 'TikTok n’est pas relié. '; continue; end if;
    if r <> 'tiktok' and coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui' then dit := dit || r || ' est en pause : remettez-le en marche. '; continue; end if;
    if (select count(*) from pilote_ordres where reseau = r and cree_le > now() - interval '24 hours') >= 10 then dit := dit || r || ' : 10 ordres déjà donnés en 24 h, on évite un blocage. '; continue; end if;
    select p.* into a from produits_partenaires p where p.statut = 'publie' and p.partenaire_nom = 'LR Health & Beauty' and p.devise = 'EUR' and p.prix > 0 and p.image ~* '^https://.*(\.jpe?g($|\?)|format=jpg)' and p.lien ~ '^https://wa\.me/'
      and (m is null or p.titre ilike '%' || m || '%' or p.titre_fr ilike '%' || m || '%' or p.titre_es ilike '%' || m || '%' or p.titre_en ilike '%' || m || '%') and position('affilie-' || p.id || '-' || round(p.prix * 100)::text || '-' in vid) > 0
      and not exists (select 1 from diffusions d where r <> 'tiktok' and d.partenaire_produit_id = p.id and d.reseau = r and d.statut <> 'refusee' and d.cree_le > now() - interval '3 days')
      and not exists (select 1 from tiktok_envois e where r = 'tiktok' and e.partenaire_produit_id = p.id and e.statut <> 'refusee' and e.cree_le > now() - interval '14 days')
      order by (select max(d.cree_le) from diffusions d where d.partenaire_produit_id = p.id) nulls first, random() limit 1;
    if a.id is null then dit := dit || r || ' : aucune vidéo prête' || coalesce(' pour « ' || m || ' »', '') || ', ou déjà publiée il y a peu. '; continue; end if;
    insert into pilote_ordres (reseau, produit) values (r, a.id); dit := dit || r || ' : ' || coalesce(a.titre_fr, a.titre) || '. ';
    if r = 'tiktok' then perform tiktok_appeler('{}'); end if;
  end loop;
  if exists (select 1 from pilote_ordres where reseau <> 'tiktok' and pris_le is null and cree_le > now() - interval '1 minute') then perform lancer_diffuseur(); end if;
  return trim(dit);
end $$;
revoke execute on function public.pilote_publier(text, text) from public, anon;
grant execute on function public.pilote_publier(text, text) to authenticated;
do $do$ declare d text; n text; begin
  d := pg_get_functiondef('public.diffuseur_partenaires(integer)'::regprocedure);
  n := replace(d, E'begin\n  if p_h < 12', E'begin\n  -- Les ordres du fondateur (« Mon IA ») d''abord\n  for ordre in update pilote_ordres set pris_le = now() where reseau <> ''tiktok'' and pris_le is null and cree_le > now() - interval ''12 hours'' returning reseau, produit loop\n    select * into a from produits_partenaires where id = ordre.produit and statut = ''publie''; continue when not found;\n    select o.l into g from unnest(array[''fr'',''en'',''es'']) with ordinality o(l, n) order by (select max(z.cree_le) from diffusions z where z.reseau = ordre.reseau and z.genre = ''partenaire'' and z.langue = o.l and z.statut <> ''refusee'') nulls first, o.n limit 1;\n    t := texte_partenaire(a, ordre.reseau, g); continue when t is null;\n    insert into diffusions (reseau, genre, partenaire_produit_id, lien, image, texte, langue) values (ordre.reseau, ''partenaire'', a.id, null, a.image, t, g) returning id into i; pris := pris || i;\n  end loop;\n  if p_h < 12');
  n := replace(n, 'r text; g text; a produits_partenaires;', 'ordre record; r text; g text; a produits_partenaires;');
  if n = d or n not like '%ordre record%' then raise exception 'diffuseur_partenaires : rien remplacé'; end if; execute n;
  d := pg_get_functiondef('public.tiktok_partenaire_suivant()'::regprocedure);
  n := replace(d, 'where tiktok_ouvert() and pp.partenaire_nom', 'where (select case when o.produit is not null then pp.id = o.produit else tiktok_ouvert() end from (select 1) u left join lateral (select x.produit from pilote_ordres x where x.reseau = ''tiktok'' and x.cree_le > now() - interval ''1 hour'' and not exists (select 1 from tiktok_envois e where e.partenaire_produit_id = x.produit and e.cree_le >= x.cree_le) order by x.id limit 1) o on true) and pp.partenaire_nom');
  if n = d then raise exception 'tiktok : rien remplacé'; end if; execute n;
end $do$;
