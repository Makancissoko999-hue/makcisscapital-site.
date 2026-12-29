-- Atelier : chaque jour l'agent du cloud dépose une création sur une branche « claude/atelier-AAAA-MM-JJ ».
-- Elle attend ici l'accord du fondateur. Rien ne part sur Facebook, Instagram ou le site sans son toucher.
create table if not exists public.creations_atelier (
  id bigint generated always as identity primary key,
  cle text not null unique check (cle ~ '^\d{4}-\d{2}-\d{2}(-\d)?$'),
  titre text not null, genre text not null check (genre in ('video','affiche','site')), commerce text, prix_conseille text,
  legende text not null, legende_en text, legende_es text, note text,
  fichier text not null, apercu text not null, url_publique text, apercu_public text,
  statut text not null default 'en_attente' check (statut in ('en_attente','approuvee','en_envoi','publiee','refusee','echec')),
  reseaux text[] not null default '{facebook,instagram}', resultats jsonb not null default '{}',
  cree_le timestamptz not null default now(), decide_le timestamptz, publie_le timestamptz);
alter table public.creations_atelier enable row level security;
revoke all on public.creations_atelier from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('atelier', 'atelier', false, 52428800, array['video/mp4','image/jpeg']) on conflict (id) do nothing;
create policy "fondateur voit les creations de l atelier" on storage.objects for select to authenticated using (bucket_id = 'atelier' and (select public.est_fondateur()));

create or replace function public.atelier_lancer() returns bigint language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if agents_arretes() then return null; end if;
  return net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/atelier', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 140000); end $$;

-- Arrivée d'une création : une seule fois par clé, puis on prévient le fondateur
create or replace function public.atelier_deposer(p jsonb) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare n bigint; begin
  insert into creations_atelier (cle, titre, genre, commerce, prix_conseille, legende, legende_en, legende_es, note, fichier, apercu)
  values (p->>'cle', left(p->>'titre', 120), p->>'genre', left(p->>'commerce', 80), left(p->>'prix_conseille', 60), left(p->>'legende', 2000), left(p->>'legende_en', 2000), left(p->>'legende_es', 2000), left(p->>'note', 600), p->>'fichier', p->>'apercu')
  on conflict (cle) do nothing returning id into n;
  if n is null then return false; end if;
  perform notifier_fondateurs('produit', 'Création du jour à valider', left(p->>'titre', 120) || '. Regardez-la, puis touchez Publier ou Refuser.', '#prive/reseaux'); return true; end $$;

-- L'accord du fondateur : la seule porte vers la publication
create or replace function public.atelier_decider(p_id bigint, p_oui boolean, p_legende text default null, p_reseaux text[] default '{facebook,instagram}') returns text language plpgsql security definer set search_path to 'public' as $$
declare c creations_atelier; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into c from creations_atelier where id = p_id for update; if c.id is null then raise exception 'Création introuvable'; end if;
  if c.statut not in ('en_attente', 'echec') then raise exception 'Cette création est déjà décidée.'; end if;
  if p_oui then
    if agents_arretes() then raise exception 'Les agents sont à l’arrêt. Relancez-les d’abord.'; end if;
    if p_reseaux is null or cardinality(p_reseaux) = 0 or not p_reseaux <@ array['facebook','instagram'] then raise exception 'Choisissez Facebook, Instagram ou les deux'; end if;
    if length(trim(coalesce(p_legende, c.legende))) < 10 or length(coalesce(p_legende, c.legende)) > 2000 then raise exception 'Le texte doit faire entre 10 et 2000 caractères'; end if;
  end if;
  update creations_atelier set statut = case when p_oui then 'approuvee' else 'refusee' end, legende = coalesce(nullif(trim(p_legende), ''), legende), reseaux = case when p_oui then p_reseaux else reseaux end, decide_le = now() where id = p_id;
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Création de l’atelier', c.titre, case when p_oui then 'publier : ' || array_to_string(p_reseaux, ', ') else 'refusée' end);
  if p_oui then perform atelier_lancer(); end if; return 'ok'; end $$;

create or replace function public.atelier_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select id, cle, titre, genre, commerce, prix_conseille, legende, legende_en, legende_es, note, fichier, apercu, statut, resultats, cree_le, publie_le from creations_atelier order by (statut = 'en_attente') desc, cree_le desc limit 12) y); end $$;

-- Visiteurs : seulement ce que le fondateur a publié
create or replace function public.atelier_publiques() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(to_jsonb(y)), '[]') from (select titre, genre, url_publique url, apercu_public apercu from creations_atelier where statut = 'publiee' and url_publique is not null order by publie_le desc limit 6) y $$;

-- Pour la fonction « atelier » seulement. Une réponse perdue n'est jamais republiée toute seule.
create or replace function public.atelier_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c creations_atelier; begin
  update creations_atelier set statut = 'echec', resultats = resultats || '{"erreur":"réponse jamais reçue : vérifiez la page"}' where statut = 'en_envoi' and decide_le < now() - interval '20 minutes';
  if agents_arretes() then return null; end if;
  update creations_atelier set statut = 'en_envoi' where id = (select id from creations_atelier where statut = 'approuvee' order by decide_le limit 1 for update skip locked) returning * into c;
  return case when c.id is null then null else to_jsonb(c) end; end $$;
create or replace function public.atelier_rendre(p_id bigint, p_resultats jsonb, p_url text, p_apercu text) returns void language plpgsql security definer set search_path to 'public' as $$
declare bon boolean := p_resultats @? '$.*.post'; t text; begin
  update creations_atelier set statut = case when bon then 'publiee' else 'echec' end, resultats = p_resultats, url_publique = p_url, apercu_public = p_apercu, publie_le = case when bon then now() end where id = p_id and statut = 'en_envoi' returning titre into t;
  if t is not null then perform notifier_fondateurs('produit', case when bon then 'Création publiée' else 'Publication refusée' end, t, '#prive/reseaux'); end if; end $$;
create or replace function public.atelier_connues() returns text[] language sql stable security definer set search_path to 'public' as $$ select coalesce(array_agg(cle), '{}') from creations_atelier $$;

revoke all on function public.atelier_lancer(), public.atelier_deposer(jsonb), public.atelier_decider(bigint,boolean,text,text[]), public.atelier_fondateur(), public.atelier_publiques(), public.atelier_prendre(), public.atelier_rendre(bigint,jsonb,text,text), public.atelier_connues() from public, anon, authenticated;
grant execute on function public.atelier_deposer(jsonb), public.atelier_prendre(), public.atelier_rendre(bigint,jsonb,text,text), public.atelier_connues() to service_role;
grant execute on function public.atelier_decider(bigint,boolean,text,text[]), public.atelier_fondateur() to authenticated;
grant execute on function public.atelier_publiques() to anon, authenticated;
select cron.schedule('agent-atelier', '4,34 * * * *', 'select public.atelier_lancer()');
