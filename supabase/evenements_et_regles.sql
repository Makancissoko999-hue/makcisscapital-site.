-- ===== Limites par métier : le fondateur règle, la base applique =====
create table if not exists public.regles_metiers (
  cle text primary key references public.portes(cle) on delete cascade,
  produits_max integer check (produits_max between 0 and 100000),
  videos_jour integer check (videos_jour between 0 and 10),
  messages_jour integer check (messages_jour between 0 and 5000),
  achats_jour integer check (achats_jour between 0 and 500),
  achat_max numeric check (achat_max between 0 and 1000000),
  ia_jour integer check (ia_jour between 0 and 200),
  modifie_le timestamptz not null default now());
alter table public.regles_metiers enable row level security;
revoke all on public.regles_metiers from anon, authenticated;
insert into public.regles_metiers (cle) select cle from public.portes on conflict do nothing;

create or replace function public.metier_de(p uuid) returns text language sql stable security definer set search_path to 'public' as $$
  select case when role::text in ('fondateur') then 'fondateur' when type_compte in ('fournisseur','usine','partenaire') then type_compte else role::text end from profils where id = p $$;
revoke all on function public.metier_de(uuid) from public, anon, authenticated;

create or replace function public.regle_appliquer() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare qui uuid := auth.uid(); m text; r regles_metiers; n integer; begin
  if qui is null or pg_trigger_depth() > 1 then return new; end if;
  m := metier_de(qui); if m is null or m = 'fondateur' then return new; end if;
  select * into r from regles_metiers where cle = m; if not found then return new; end if;
  if tg_table_name = 'produits' and r.produits_max is not null then
    select count(*) into n from produits where vendeur_id = qui and statut <> 'retire';
    if n >= r.produits_max then raise exception 'Limite de votre espace : % produit(s) en même temps', r.produits_max; end if;
  elsif tg_table_name = 'videos' and r.videos_jour is not null then
    select count(*) into n from videos where auteur_id = qui and cree_le > now() - interval '1 day';
    if n >= r.videos_jour then raise exception 'Limite de votre espace : % vidéo(s) par jour', r.videos_jour; end if;
  elsif tg_table_name = 'messages' and r.messages_jour is not null then
    select count(*) into n from messages where auteur_id = qui and envoye_le > now() - interval '1 day';
    if n >= r.messages_jour then raise exception 'Limite de votre espace : % message(s) par jour', r.messages_jour; end if;
  elsif tg_table_name = 'commandes' then
    if r.achats_jour is not null then select count(*) into n from commandes where client_id = qui and cree_le > now() - interval '1 day';
      if n >= r.achats_jour then raise exception 'Limite de votre espace : % achat(s) par jour', r.achats_jour; end if; end if;
    if r.achat_max is not null and new.quantite * new.prix_unitaire > r.achat_max then raise exception 'Limite de votre espace : % % au plus par achat', r.achat_max, new.devise; end if;
  elsif tg_table_name = 'ia_usages' and r.ia_jour is not null then
    select count(*) into n from ia_usages where profil_id = qui and quand > now() - interval '1 day' and rendu_le is null;
    if n >= r.ia_jour then raise exception 'Limite de votre espace : % création(s) avec l’IA par jour', r.ia_jour; end if;
  end if; return new; end $$;
revoke all on function public.regle_appliquer() from public, anon, authenticated;
drop trigger if exists zz_regle on public.produits; create trigger zz_regle before insert on public.produits for each row execute function public.regle_appliquer();
drop trigger if exists zz_regle on public.videos; create trigger zz_regle before insert on public.videos for each row execute function public.regle_appliquer();
drop trigger if exists zz_regle on public.messages; create trigger zz_regle before insert on public.messages for each row execute function public.regle_appliquer();
drop trigger if exists zz_regle on public.commandes; create trigger zz_regle before insert on public.commandes for each row execute function public.regle_appliquer();
drop trigger if exists zz_regle on public.ia_usages; create trigger zz_regle before insert on public.ia_usages for each row execute function public.regle_appliquer();

create or replace function public.regles_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select jsonb_agg(to_jsonb(r) || jsonb_build_object('membres', (select count(*) from profils p where metier_de(p.id) = r.cle))) from regles_metiers r); end $$;
create or replace function public.regle_ecrire(p_cle text, p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare avant jsonb; apres jsonb; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select to_jsonb(r) - 'modifie_le' into avant from regles_metiers r where cle = p_cle; if avant is null then raise exception 'Métier inconnu'; end if;
  update regles_metiers set produits_max = (p->>'produits_max')::integer, videos_jour = (p->>'videos_jour')::integer, messages_jour = (p->>'messages_jour')::integer,
    achats_jour = (p->>'achats_jour')::integer, achat_max = (p->>'achat_max')::numeric, ia_jour = (p->>'ia_jour')::integer, modifie_le = now() where cle = p_cle returning to_jsonb(regles_metiers) - 'modifie_le' into apres;
  insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (auth.uid(), 'Fondateur', 'Limites modifiées', 'Métier : ' || p_cle, avant::text, apres::text); return 'ok'; end $$;
create or replace function public.mes_regles() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select to_jsonb(r) - 'modifie_le' from regles_metiers r where r.cle = metier_de(auth.uid()) $$;
revoke all on function public.regles_fondateur(), public.regle_ecrire(text, jsonb), public.mes_regles() from public, anon;
grant execute on function public.regles_fondateur(), public.regle_ecrire(text, jsonb), public.mes_regles() to authenticated;

-- ===== Promos et défis =====
create table if not exists public.evenements (
  id uuid primary key default gen_random_uuid(), modele text, genre text not null check (genre in ('promo','defi')),
  titre jsonb not null, texte jsonb not null, mot text check (mot ~ '^[a-z0-9]{3,30}$'), baisse_min integer check (baisse_min between 5 and 70),
  debut timestamptz not null, fin timestamptz not null, statut text not null default 'prepare' check (statut in ('prepare','ouvert','fini','arrete')),
  gagnant uuid references public.videos(id) on delete set null, gagnant_profil uuid references public.profils(id) on delete set null, par_agent boolean not null default false, cree_le timestamptz not null default now(),
  check (fin > debut and fin <= debut + interval '31 days'), check ((genre = 'defi') = (mot is not null)), check ((genre = 'promo') = (baisse_min is not null)));
create table if not exists public.evenements_produits (
  evenement_id uuid not null references public.evenements(id) on delete cascade, produit_id uuid not null references public.produits(id) on delete cascade,
  profil_id uuid not null references public.profils(id) on delete cascade, le timestamptz not null default now(), primary key (evenement_id, produit_id));
alter table public.evenements enable row level security; alter table public.evenements_produits enable row level security;
revoke all on public.evenements, public.evenements_produits from anon, authenticated;

create or replace function public.evenement_videos(p_id uuid) returns table(video uuid, auteur uuid, nom text, titre text, jaime bigint) language sql stable security definer set search_path to 'public' as $$
  select v.id, v.auteur_id, v.auteur_affiche, v.titre, (select count(*) from videos_jaime j where j.video_id = v.id and j.profil_id <> v.auteur_id) n
  from evenements e join videos v on v.statut = 'publie' and v.cree_le between e.debut and e.fin and lower(v.titre || ' ' || coalesce(v.legende, '')) ~ ('#' || e.mot || '($|[^a-z0-9_])')
  join profils p on p.id = v.auteur_id and p.role <> 'fondateur' where e.id = p_id and e.genre = 'defi' order by n desc, v.cree_le limit 50 $$;
revoke all on function public.evenement_videos(uuid) from public, anon, authenticated;

-- Tout le monde peut voir un évènement ouvert, même sans compte
create or replace function public.evenements_lire(p_id uuid default null) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(x order by (x->>'statut') desc, x->>'fin'), '[]') from (select jsonb_build_object('id', e.id, 'genre', e.genre, 'titre', e.titre, 'texte', e.texte, 'mot', e.mot, 'baisse_min', e.baisse_min, 'debut', e.debut, 'fin', e.fin, 'statut', e.statut,
    'gagnant', e.gagnant, 'gagnant_nom', (select coalesce(nullif(entreprise, ''), nom) from profils where id = e.gagnant_profil),
    'videos', case when e.genre = 'defi' then (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from evenement_videos(e.id) v) else '[]' end,
    'produits', case when e.genre = 'promo' then (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'titre', p.titre, 'prix', p.prix, 'prix_barre', p.prix_barre, 'devise', p.devise, 'photo', p.photos[1], 'mien', p.vendeur_id is not distinct from auth.uid()) order by q.le), '[]') from evenements_produits q join produits p on p.id = q.produit_id where q.evenement_id = e.id and p.statut = 'publie' and p.prix_barre is not null) else '[]' end) x
    from evenements e where (e.statut = 'ouvert' and now() between e.debut and e.fin or e.statut = 'fini' and e.fin > now() - interval '14 days') and (p_id is null or e.id = p_id)) t $$;
grant execute on function public.evenements_lire(uuid) to anon, authenticated;

create or replace function public.evenement_rejoindre(p_id uuid, p_produit uuid, p_prix numeric) returns text language plpgsql security definer set search_path to 'public' as $$
declare e evenements; p produits; base numeric; begin
  if auth.uid() is null then raise exception 'Connectez-vous d’abord'; end if;
  select * into e from evenements where id = p_id and genre = 'promo' and statut = 'ouvert' and now() between debut and fin; if not found then raise exception 'Cette promotion est terminée'; end if;
  select * into p from produits where id = p_produit and vendeur_id = auth.uid(); if not found then raise exception 'Ce produit ne vous appartient pas'; end if;
  base := coalesce(p.prix_barre, p.prix); if p_prix is null or p_prix > round(base * (1 - e.baisse_min / 100.0), 2) then raise exception 'Le prix doit baisser d’au moins % %%', e.baisse_min; end if;
  perform lancer_promo(p_produit, p_prix, least(30, greatest(1, ceil(extract(epoch from e.fin - now()) / 86400)::integer)));
  insert into evenements_produits (evenement_id, produit_id, profil_id) values (p_id, p_produit, auth.uid()) on conflict do nothing; return 'ok'; end $$;
create or replace function public.evenement_quitter(p_id uuid, p_produit uuid) returns text language plpgsql security definer set search_path to 'public' as $$ begin
  delete from evenements_produits where evenement_id = p_id and produit_id = p_produit and profil_id = auth.uid(); if not found then raise exception 'Ce produit ne participe pas'; end if;
  perform arreter_promo(p_produit); return 'ok'; end $$;

create or replace function public.evenement_ouvrir(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare e evenements; d interval; begin
  select * into e from evenements where id = p_id and statut = 'prepare'; if not found then raise exception 'Déjà ouvert ou terminé'; end if;
  if exists (select 1 from evenements where genre = e.genre and statut = 'ouvert') then raise exception 'Un évènement de ce genre est déjà ouvert'; end if; d := e.fin - e.debut;
  update evenements set statut = 'ouvert', debut = now(), fin = now() + d where id = p_id;
  insert into notifications (profil_id, type, titre, corps, lien) select id, 'evenement', left(e.titre->>'fr', 120), left(e.texte->>'fr', 240), '#evenements/' || e.id from profils
    where role <> 'fondateur' and statut = 'actif' and (e.genre = 'defi' or metier_de(id) in ('vendeur','fournisseur','usine')); end $$;
revoke all on function public.evenement_ouvrir(uuid) from public, anon, authenticated;

create or replace function public.evenements_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('auto', coalesce((select valeur = 'oui' from prive_config where cle = 'evenements_auto'), false), 'liste', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object(
    'participants', case when e.genre = 'defi' then (select count(distinct auteur) from evenement_videos(e.id)) else (select count(distinct profil_id) from evenements_produits where evenement_id = e.id) end) order by e.cree_le desc), '[]') from (select * from evenements order by cree_le desc limit 40) e)); end $$;
create or replace function public.evenement_ecrire(p jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid; j integer := (p->>'jours')::integer; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if length(trim(coalesce(p->'titre'->>'fr', ''))) < 4 or length(trim(coalesce(p->'texte'->>'fr', ''))) < 10 then raise exception 'Écrivez un titre et une phrase claire'; end if;
  if j is null or j not between 1 and 30 then raise exception 'La durée va de 1 à 30 jours'; end if;
  insert into evenements (genre, titre, texte, mot, baisse_min, debut, fin) values (p->>'genre', p->'titre', p->'texte', nullif(regexp_replace(lower(coalesce(p->>'mot', '')), '[^a-z0-9]', '', 'g'), ''), (p->>'baisse_min')::integer, now(), now() + make_interval(days => j)) returning id into i; return i; end $$;
create or replace function public.evenement_decider(p_id uuid, p_action text) returns text language plpgsql security definer set search_path to 'public' as $$
declare r record; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action = 'ouvrir' then perform evenement_ouvrir(p_id);
  elsif p_action = 'arreter' then update evenements set statut = 'arrete' where id = p_id and statut in ('prepare','ouvert'); if not found then raise exception 'Déjà terminé'; end if;
    perform set_config('makciss.promo', '1', true);
    update produits set prix = prix_barre, prix_barre = null, promo_fin = null where prix_barre is not null and id in (select produit_id from evenements_produits where evenement_id = p_id);
    perform set_config('makciss.promo', '', true);
  elsif p_action in ('auto_oui','auto_non') then insert into prive_config (cle, valeur) values ('evenements_auto', case when p_action = 'auto_oui' then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur; else raise exception 'Choix inconnu'; end if; return 'ok'; end $$;

revoke all on function public.evenement_rejoindre(uuid, uuid, numeric), public.evenement_quitter(uuid, uuid), public.evenements_fondateur(), public.evenement_ecrire(jsonb), public.evenement_decider(uuid, text) from public, anon;
grant execute on function public.evenement_rejoindre(uuid, uuid, numeric), public.evenement_quitter(uuid, uuid), public.evenements_fondateur(), public.evenement_ecrire(jsonb), public.evenement_decider(uuid, text) to authenticated;

-- ===== L'agent des évènements : il ferme, désigne le gagnant, prépare le suivant sans jamais répéter le dernier =====
insert into public.prive_config (cle, valeur) values ('evenements_auto', 'non') on conflict do nothing;
create or replace function public.agent_evenements() returns text language plpgsql security definer set search_path to 'public' as $$
declare e record; g_v uuid; g_a uuid; g_t text; m record; auto boolean; n integer := 0; k text; i uuid; begin
  for e in select * from evenements where statut = 'ouvert' and fin <= now() loop
    g_v := null; g_a := null; if e.genre = 'defi' then select video, auteur, titre into g_v, g_a, g_t from evenement_videos(e.id) where jaime > 0 limit 1; end if;
    update evenements set statut = 'fini', gagnant = g_v, gagnant_profil = g_a where id = e.id; n := n + 1;
    if g_a is not null then perform notifier(g_a, 'evenement', 'Vous avez gagné le défi', 'Votre vidéo « ' || g_t || ' » est la plus aimée. Elle passe en premier sur MAKCISS TV.', '#evenements/' || e.id); end if;
  end loop;
  select valeur = 'oui' into auto from prive_config where cle = 'evenements_auto';
  foreach k in array array['defi','promo'] loop
    if not exists (select 1 from evenements where genre = k and statut in ('prepare','ouvert')) then
      select t.* into m from (values ('atelier','defi','monatelier',null::integer,14,'{"fr": "Montrez votre atelier", "es": "Muestra tu taller", "en": "Show your workshop"}'::jsonb,'{"fr": "Filmez l’endroit où vous travaillez, 15 à 60 secondes. Ajoutez #monatelier. La vidéo la plus aimée passe en premier sur MAKCISS TV.", "es": "Graba el lugar donde trabajas, de 15 a 60 segundos. Añade #monatelier. El vídeo con más me gusta sale primero en MAKCISS TV.", "en": "Film the place where you work, 15 to 60 seconds. Add #monatelier. The most liked video goes first on MAKCISS TV."}'::jsonb),
  ('bonnes','promo',null::text,10,7,'{"fr": "Semaine des bons prix", "es": "Semana de buenos precios", "en": "Good price week"}'::jsonb,'{"fr": "Baissez un produit d’au moins 10 %. Il est montré à tous dans la promotion. Votre prix revient tout seul à la fin.", "es": "Baja un producto al menos un 10 %. Se muestra a todos en la promoción. Tu precio vuelve solo al final.", "en": "Lower one product by at least 10%. Everyone sees it in the promotion. Your price returns by itself at the end."}'::jsonb),
  ('conseil','defi','monconseil',null::integer,14,'{"fr": "Un conseil de votre métier", "es": "Un consejo de tu oficio", "en": "One tip from your trade"}'::jsonb,'{"fr": "Donnez un conseil utile en vidéo, celui que vous donnez à vos clients. Ajoutez #monconseil. La plus aimée passe en premier sur MAKCISS TV.", "es": "Da un consejo útil en vídeo, el que das a tus clientes. Añade #monconseil. El que más guste sale primero en MAKCISS TV.", "en": "Share one useful tip on video, the one you give your customers. Add #monconseil. The most liked one goes first on MAKCISS TV."}'::jsonb),
  ('stock','promo',null::text,20,5,'{"fr": "On vide le stock", "es": "Liquidamos el stock", "en": "Stock clearance"}'::jsonb,'{"fr": "Baissez d’au moins 20 % ce qui dort dans votre stock. Votre prix revient tout seul à la fin.", "es": "Baja al menos un 20 % lo que duerme en tu almacén. Tu precio vuelve solo al final.", "en": "Lower by at least 20% what is sitting in your stock. Your price returns by itself at the end."}'::jsonb),
  ('avant','defi','avantapres',null::integer,14,'{"fr": "Avant et après", "es": "Antes y después", "en": "Before and after"}'::jsonb,'{"fr": "Montrez un travail avant, puis après. Ajoutez #avantapres. La vidéo la plus aimée passe en premier sur MAKCISS TV.", "es": "Muestra un trabajo antes y después. Añade #avantapres. El vídeo con más me gusta sale primero en MAKCISS TV.", "en": "Show a job before, then after. Add #avantapres. The most liked video goes first on MAKCISS TV."}'::jsonb),
  ('nouveau','promo',null::text,5,7,'{"fr": "Première commande", "es": "Primer pedido", "en": "First order"}'::jsonb,'{"fr": "Une petite baisse d’au moins 5 % pour donner envie d’essayer votre boutique. Votre prix revient tout seul à la fin.", "es": "Una pequeña bajada de al menos un 5 % para animar a probar tu tienda. Tu precio vuelve solo al final.", "en": "A small cut of at least 5% to invite people to try your shop. Your price returns by itself at the end."}'::jsonb)) t(code, genre, mot, baisse, jours, titre, texte) where t.genre = k
        order by (select max(cree_le) from evenements x where x.modele = t.code) nulls first, t.code limit 1;
      insert into evenements (modele, genre, titre, texte, mot, baisse_min, debut, fin, par_agent) values (m.code, m.genre, m.titre, m.texte, m.mot, m.baisse, now(), now() + make_interval(days => m.jours), true) returning id into i; n := n + 1;
      if not coalesce(auto, false) then perform notifier(p.id, 'evenement', case when k = 'defi' then 'Un défi est prêt' else 'Une promotion est prête' end, (m.titre->>'fr') || '. Regardez, puis ouvrez à tous.', '#prive/evenements') from profils p where role = 'fondateur'; end if;
    end if;
    if coalesce(auto, false) and not exists (select 1 from evenements where genre = k and statut = 'ouvert') then
      select id into i from evenements where genre = k and statut = 'prepare' order by cree_le limit 1; if i is not null then perform evenement_ouvrir(i); end if; end if;
  end loop; return n || ' changement(s)'; end $$;
revoke all on function public.agent_evenements() from public, anon, authenticated;
select cron.schedule('agent-evenements', '37 * * * *', 'select public.agent_evenements()');

-- ===== L'Agent Créateur de sites relit ce qui existe déjà, pour ne pas refaire la même chose =====
create or replace function public.atelier_deja() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('commerce', commerce, 'refuse', statut like 'refus%') order by cree_le desc), '[]') from creations_atelier where genre = 'site' and cree_le > now() - interval '90 days' $$;
grant execute on function public.atelier_deja() to anon, authenticated;

-- À la fin d'une promotion, le prix normal revient tout de suite
create or replace function public.evenement_fini() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin
  perform set_config('makciss.promo', '1', true);
  update produits set prix = prix_barre, prix_barre = null, promo_fin = null where prix_barre is not null and id in (select produit_id from evenements_produits where evenement_id = new.id);
  perform set_config('makciss.promo', '', true); return null; end $$;
revoke all on function public.evenement_fini() from public, anon, authenticated;
create trigger evenement_fini after update of statut on public.evenements for each row when (new.genre = 'promo' and old.statut = 'ouvert' and new.statut = 'fini') execute function public.evenement_fini();
