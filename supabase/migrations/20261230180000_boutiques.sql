-- La boutique en ligne d'un commerce. Le serveur décide des prix, du stock et du total ; le téléphone de l'acheteur ne décide de rien.
create table if not exists public.boutiques (id bigint generated always as identity primary key, slug text not null unique, client_id uuid not null references auth.users(id) on delete cascade, langue text not null default 'fr' check (langue in ('fr','es','en')), donnees jsonb not null, statut text not null default 'essai' check (statut in ('essai','actif','ferme')), fin timestamptz not null default now() + interval '7 days', commande_id bigint references commandes_video(id), numero int not null default 100, cree_le timestamptz not null default now(), maj_le timestamptz not null default now());
create table if not exists public.boutiques_produits (id bigint generated always as identity primary key, boutique_id bigint not null references boutiques(id) on delete cascade, rang int not null default 0, rayon text not null default '', n jsonb not null, u jsonb, d jsonb, ph text, x int not null default 50, y int not null default 50, options jsonb not null, sans_retour boolean not null default false, cree_le timestamptz not null default now());
create table if not exists public.boutiques_commandes (id bigint generated always as identity primary key, jeton uuid not null unique default gen_random_uuid(), boutique_id bigint not null references boutiques(id) on delete cascade, numero int not null, lignes jsonb not null, mode text not null check (mode in ('retrait','livraison')), jour date not null, sous_total int not null, frais int not null, total int not null, nom text, tel text, adresse text, mot text, langue text not null default 'fr', statut text not null default 'nouvelle' check (statut in ('nouvelle','acceptee','prete','remise','refusee','annulee')), cree_le timestamptz not null default now(), maj_le timestamptz not null default now(), unique (boutique_id, numero));
create index if not exists boutiques_client on public.boutiques (client_id);
create index if not exists boutiques_commande on public.boutiques (commande_id);
create index if not exists boutiques_produits_de on public.boutiques_produits (boutique_id, rang);
alter table public.boutiques enable row level security; alter table public.boutiques_produits enable row level security; alter table public.boutiques_commandes enable row level security;
revoke all on public.boutiques, public.boutiques_produits, public.boutiques_commandes from public, anon, authenticated;

-- ---------- Petits outils ----------
-- Un texte simple (« 38 ») ou en trois langues
create or replace function public.boutique_mots(j jsonb, m int) returns jsonb language sql immutable set search_path to 'public' as $f$
  select case jsonb_typeof(j) when 'string' then to_jsonb(site_ligne(j #>> '{}', m)) when 'object' then (select coalesce(jsonb_object_agg(k, site_ligne(j->>k, m)), '{}') from unnest(array['fr','es','en']) k where site_ligne(j->>k, m) <> '') else '""'::jsonb end $f$;
create or replace function public.boutique_entier(t text, a int, b int) returns int language sql immutable set search_path to 'public' as $f$ select case when t ~ '^\d{1,8}$' and t::int between a and b then t::int end $f$;
create or replace function public.boutique_en_regle(k boutiques) returns boolean language sql immutable set search_path to 'public' as $f$ select coalesce(k.donnees->>'titulaire', '') <> '' and coalesce(k.donnees->>'nif', '') <> '' and coalesce(k.donnees->>'adresse', '') <> '' and coalesce(k.donnees->>'courriel', '') <> '' $f$;
create or replace function public.boutique_ouverte(k boutiques) returns boolean language sql stable set search_path to 'public' as $f$ select k.statut in ('essai','actif') and k.fin > now() $f$;
create or replace function public.boutique_a_moi(p_id bigint) returns boutiques language plpgsql stable security definer set search_path to 'public' as $f$ declare k boutiques; begin select * into k from boutiques where id = p_id and (client_id = auth.uid() or est_fondateur()); if k.id is null then raise exception 'Cette boutique n’est pas dans votre compte'; end if; return k; end $f$;
create or replace function public.boutique_propre(p jsonb, u uuid) returns jsonb language plpgsql stable set search_path to 'public' as $f$
declare r jsonb; v jsonb := coalesce(p->'livraison', '{}'); a jsonb := '[]'; x jsonb; begin
  r := site_propre(p || '{"services":[{"n":{"fr":"x"}}]}', u) - array['services','galerie','annonce','pas','places'];
  if jsonb_typeof(p->'rayons') = 'array' then for x in select * from jsonb_array_elements(p->'rayons') limit 20 loop if x->>'id' ~ '^[a-z0-9-]{1,30}$' and boutique_mots(x->'n', 30) not in ('{}', '""') then a := a || jsonb_build_object('id', x->>'id', 'n', boutique_mots(x->'n', 30)); end if; end loop; end if;
  if not coalesce((v->>'retrait')::boolean, false) and not coalesce((v->>'domicile')::boolean, false) then raise exception 'Choisissez le retrait, la livraison, ou les deux'; end if;
  return r || jsonb_build_object('rayons', a, 'livraison', jsonb_build_object('retrait', coalesce((v->>'retrait')::boolean, false), 'domicile', coalesce((v->>'domicile')::boolean, false), 'frais', coalesce(boutique_entier(v->>'frais', 0, 10000), 0), 'offert', coalesce(boutique_entier(v->>'offert', 0, 1000000), 0), 'min', coalesce(boutique_entier(v->>'min', 0, 100000), 0), 'zone', boutique_mots(v->'zone', 90)),
    'theme', (select coalesce(jsonb_object_agg(c, lower(p->'theme'->>c)), '{}') from unnest(array['fond','encre','accent','sur']) c where p->'theme'->>c ~ '^#[0-9a-fA-F]{6}$')); end $f$;
-- Un produit nettoyé. Chaque taille garde son numéro : changer l'ordre ne mélange jamais les commandes. Sans « stock » dans l'envoi, le stock en cours ne bouge pas.
create or replace function public.boutique_options(p jsonb, avant jsonb) returns jsonb language plpgsql volatile set search_path to 'public' as $f$
declare x jsonb; o jsonb; s jsonb; i text; r jsonb := '[]'; c int; vus text[] := '{}'; begin
  for x in select * from jsonb_array_elements(case jsonb_typeof(p) when 'array' then p else '[]' end) limit 40 loop
    c := boutique_entier(x->>'c', 1, 2000000); if c is null then raise exception 'Écrivez un prix'; end if;
    o := null; select z into o from jsonb_array_elements(coalesce(avant, '[]')) z where z->>'i' = x->>'i'; i := case when o is not null and not (x->>'i' = any(vus)) then x->>'i' else substr(md5(gen_random_uuid()::text), 1, 8) end; vus := vus || i;
    s := case when x ? 'stock' then to_jsonb(boutique_entier(x->>'stock', 0, 99999)) else o->'stock' end;
    r := r || jsonb_build_object('i', i, 'n', boutique_mots(x->'n', 30), 'c', c, 'stock', coalesce(s, 'null')); end loop;
  if jsonb_array_length(r) = 0 then raise exception 'Écrivez un prix'; end if; return r; end $f$;
create or replace function public.boutique_vue(k boutiques, entier boolean) returns jsonb language sql stable set search_path to 'public' as $f$
  select (k.donnees - 'email') || jsonb_build_object('slug', k.slug, 'langue', k.langue, 'commande', boutique_en_regle(k), 'produits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id::text, 'r', p.rayon, 'n', p.n, 'u', p.u, 'd', p.d, 'ph', p.ph, 'x', p.x, 'y', p.y, 'sr', p.sans_retour, 'options', case when entier then p.options else (select jsonb_agg(case when (o->>'stock')::int > 20 then jsonb_set(o, '{stock}', '20') else o end order by r) from jsonb_array_elements(p.options) with ordinality w(o, r)) end) order by p.rang, p.id), '[]') from boutiques_produits p where p.boutique_id = k.id)) $f$;
-- Remet en rayon ce qu'une commande refusée ou annulée avait pris
create or replace function public.boutique_rendre(c boutiques_commandes) returns void language sql set search_path to 'public' as $f$
  update boutiques_produits p set options = (select jsonb_agg(case when jsonb_typeof(o->'stock') = 'number' then jsonb_set(o, '{stock}', to_jsonb((o->>'stock')::int + coalesce((select sum((l->>'q')::int) from jsonb_array_elements(c.lignes) l where l->>'id' = p.id::text and l->>'o' = o->>'i'), 0)::int)) else o end order by r) from jsonb_array_elements(p.options) with ordinality w(o, r))
  where p.boutique_id = c.boutique_id and exists (select 1 from jsonb_array_elements(c.lignes) l where l->>'id' = p.id::text) $f$;

-- ---------- L'acheteur ----------
create or replace function public.boutique_lire(p_slug text) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select case when boutique_ouverte(k) then jsonb_build_object('ouvert', true, 'essai', k.statut = 'essai', 'K', boutique_vue(k, false)) else jsonb_build_object('ouvert', false, 'nom', k.donnees->>'nom') end from boutiques k where k.slug = lower(p_slug) $f$;
create or replace function public.boutique_commander(p_slug text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare k boutiques; v jsonb; n text := site_ligne(p->>'nom', 60); t text := regexp_replace(coalesce(p->>'tel', ''), '[^\d+]', '', 'g'); ad text := site_ligne(p->>'adresse', 140); m text := p->>'mode'; j date; x record; pr boutiques_produits; o jsonb; lig jsonb := '[]'; st int := 0; fr int := 0; loc timestamp; r boutiques_commandes; begin
  if coalesce(p->>'piege', '') <> '' then return jsonb_build_object('jeton', gen_random_uuid(), 'numero', 100, 'total', 0); end if;
  -- Une commande à la fois par boutique : le dernier article ne se vend pas deux fois
  select * into k from boutiques where slug = lower(p_slug) for update; if k.id is null or not boutique_ouverte(k) then raise exception 'Cette boutique est fermée'; end if;
  if not boutique_en_regle(k) then raise exception 'Cette boutique ne prend pas encore de commandes'; end if; v := k.donnees->'livraison'; loc := now() at time zone (k.donnees->>'fuseau');
  if length(n) < 2 then raise exception 'Écrivez votre nom'; end if; if t !~ '^\+?\d{6,15}$' then raise exception 'Téléphone non valable'; end if;
  if m is null or m not in ('retrait','livraison') or not (v->>(case m when 'retrait' then 'retrait' else 'domicile' end))::boolean then raise exception 'Choisissez le retrait ou la livraison'; end if;
  if m = 'livraison' and length(ad) < 6 then raise exception 'Écrivez l’adresse de livraison'; end if;
  begin j := (p->>'jour')::date; exception when others then j := null; end;
  if j is null or j < loc::date or j > loc::date + 14 or not exists (select 1 from jsonb_array_elements(k.donnees->'horaires'->(extract(isodow from j)::int - 1)) h where j > loc::date or (h->>1)::time > loc::time) then raise exception 'Choisissez un autre jour : la boutique est fermée ce jour-là'; end if;
  if (select count(*) from boutiques_commandes where boutique_id = k.id and cree_le > now() - interval '1 hour') >= 60 or (select count(*) from boutiques_commandes where boutique_id = k.id and cree_le > now() - interval '1 day' and tel = t) >= 6 then raise exception 'Trop de demandes. Appelez le commerce.'; end if;
  if jsonb_typeof(p->'lignes') is distinct from 'array' or jsonb_array_length(p->'lignes') not between 1 and 60 then raise exception 'Votre panier est vide'; end if;
  for x in select l->>'id' id, l->>'o' o, sum(boutique_entier(l->>'q', 1, 99))::int q, bool_or(boutique_entier(l->>'q', 1, 99) is null) faux from jsonb_array_elements(p->'lignes') l group by 1, 2 order by 1, 2 loop
    pr := null; o := null; select * into pr from boutiques_produits where boutique_id = k.id and id::text = x.id; select z into o from jsonb_array_elements(pr.options) z where z->>'i' = x.o;
    if o is null or x.faux then raise exception 'Un produit de votre panier n’est plus proposé. Rechargez la page.'; end if;
    if jsonb_typeof(o->'stock') = 'number' and (o->>'stock')::int < x.q then raise exception '%', 'Il ne reste plus assez de : ' || coalesce(pr.n->>(case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end), pr.n->>k.langue, pr.n #>> '{}'); end if;
    st := st + (o->>'c')::int * x.q; lig := lig || jsonb_build_object('id', x.id, 'o', x.o, 'n', pr.n, 't', o->'n', 'c', (o->>'c')::int, 'q', x.q, 'sr', pr.sans_retour);
    if jsonb_typeof(o->'stock') = 'number' then update boutiques_produits set options = (select jsonb_agg(case when z->>'i' = x.o then jsonb_set(z, '{stock}', to_jsonb((z->>'stock')::int - x.q)) else z end order by w) from jsonb_array_elements(options) with ordinality a(z, w)) where id = pr.id; end if; end loop;
  if m = 'livraison' then if st < (v->>'min')::int then raise exception 'La commande est trop petite pour la livraison'; end if; fr := case when (v->>'offert')::int > 0 and st >= (v->>'offert')::int then 0 else (v->>'frais')::int end; end if;
  -- L'acheteur paie ce qu'il a vu, ou rien
  if boutique_entier(p->>'total', 0, 99999999) is distinct from st + fr then raise exception 'Un prix a changé. Rechargez la page pour voir le bon total.'; end if;
  update boutiques set numero = numero + 1 where id = k.id returning * into k;
  insert into boutiques_commandes (boutique_id, numero, lignes, mode, jour, sous_total, frais, total, nom, tel, adresse, mot, langue) values (k.id, k.numero, lig, m, j, st, fr, st + fr, n, t, case when m = 'livraison' then ad end, nullif(site_ligne(p->>'mot', 200), ''), case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end) returning * into r;
  perform notifier(k.client_id, 'affaire', case k.langue when 'es' then 'Nuevo pedido n.º ' when 'en' then 'New order no. ' else 'Nouvelle commande n° ' end || r.numero, concat_ws(' · ', n, replace(to_char(r.total / 100.0, 'FM999990.00'), '.', ',') || ' €', to_char(j, 'DD/MM')), '#ma-boutique/' || k.id);
  return jsonb_build_object('jeton', r.jeton, 'numero', r.numero::text, 'total', r.total); end $f$;
create or replace function public.boutique_suivre(p_jeton uuid, p_annuler boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c boutiques_commandes; k boutiques; begin select b.* into k from boutiques b join boutiques_commandes z on z.boutique_id = b.id where z.jeton = p_jeton for update of b; if k.id is null then return null; end if;
  if p_annuler then update boutiques_commandes set statut = 'annulee', maj_le = now() where jeton = p_jeton and statut = 'nouvelle' returning * into c; if c.id is not null then perform boutique_rendre(c); perform notifier(k.client_id, 'affaire', case k.langue when 'es' then 'Pedido anulado n.º ' when 'en' then 'Order cancelled no. ' else 'Commande annulée n° ' end || c.numero, c.nom, '#ma-boutique/' || k.id); end if; end if;
  select * into c from boutiques_commandes where jeton = p_jeton; return jsonb_build_object('numero', c.numero, 'statut', c.statut, 'lignes', c.lignes, 'mode', c.mode, 'jour', c.jour, 'frais', c.frais, 'total', c.total, 'boutique', k.donnees->>'nom', 'tel', k.donnees->>'tel', 'slug', k.slug, 'langue', c.langue); end $f$;

-- Pour Google : seulement les boutiques gardées, jamais les essais
create or replace function public.boutiques_publiques() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('slug', z.slug, 'le', z.maj_le)), '[]') from (select k.slug, k.maj_le from boutiques k where k.statut = 'actif' and boutique_ouverte(k) order by k.maj_le desc limit 5000) z $f$;

-- ---------- Le commerçant ----------
create or replace function public.boutique_gerer(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ declare k boutiques := boutique_a_moi(p_id); begin
  return jsonb_build_object('id', k.id, 'slug', k.slug, 'url', 'https://makcisscapital.com/b/' || k.slug, 'statut', case when boutique_ouverte(k) then k.statut when k.statut = 'ferme' then 'ferme' else 'fini' end, 'fin', k.fin, 'K', boutique_vue(k, true) || jsonb_build_object('email', k.donnees->>'email'),
    'commandes', (select coalesce(jsonb_agg(to_jsonb(c) - 'jeton' - 'boutique_id' order by c.id desc), '[]') from (select * from boutiques_commandes where boutique_id = k.id order by id desc limit 200) c)); end $f$;
create or replace function public.boutique_mes() returns jsonb language sql stable security definer set search_path to 'public' as $f$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', donnees->>'nom', 'fin', fin, 'statut', statut) order by id desc), '[]') from boutiques where client_id = auth.uid() $f$;
create or replace function public.boutique_enregistrer(p_id bigint, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$ declare k boutiques := boutique_a_moi(p_id); begin if not boutique_ouverte(k) and not est_fondateur() then raise exception 'L’essai est fini. Gardez votre boutique pour continuer.'; end if;
  update boutiques set donnees = boutique_propre(p, k.client_id), langue = case when p->>'langue' in ('fr','es','en') then p->>'langue' else langue end, maj_le = now() where id = k.id; return boutique_gerer(p_id); end $f$;
create or replace function public.boutique_produit(p_id bigint, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare k boutiques := boutique_a_moi(p_id); a boutiques_produits; nn jsonb := boutique_mots(p->'n', 50); im text := p->>'ph'; begin if not boutique_ouverte(k) and not est_fondateur() then raise exception 'L’essai est fini. Gardez votre boutique pour continuer.'; end if;
  perform 1 from boutiques where id = k.id for update; if p ? 'id' then select * into a from boutiques_produits where id::text = p->>'id' and boutique_id = k.id; if a.id is null then raise exception 'Ce produit n’existe plus'; end if; end if;
  if coalesce((p->>'retirer')::boolean, false) then delete from boutiques_produits where id = a.id; return boutique_gerer(p_id); end if;
  if nn in ('{}', '""') then raise exception 'Écrivez le nom du produit'; end if;
  if im is not null and im !~ ('^(modeles/[a-z0-9-]+\.webp|https://enwpmycfpbuavyvihiov\.supabase\.co/storage/v1/object/public/publicites/' || k.client_id || '/[A-Za-z0-9._-]+)$') then im := a.ph; end if;
  -- Les mêmes sujets interdits que sur les sites
  perform site_propre(jsonb_build_object('nom', 'Produit', 'services', jsonb_build_array(jsonb_build_object('n', case jsonb_typeof(nn) when 'string' then jsonb_build_object('fr', nn #>> '{}') else nn end, 'd', case jsonb_typeof(p->'d') when 'object' then p->'d' else jsonb_build_object('fr', p->>'d') end))), k.client_id);
  if a.id is null then if (select count(*) from boutiques_produits where boutique_id = k.id) >= 300 then raise exception 'Une boutique a 300 produits au plus'; end if;
    insert into boutiques_produits (boutique_id, rang, rayon, n, u, d, ph, x, y, options, sans_retour) values (k.id, (select coalesce(max(rang), 0) + 1 from boutiques_produits where boutique_id = k.id), site_ligne(p->>'r', 30), nn, boutique_mots(p->'u', 40), boutique_mots(p->'d', 220), im, site_nombre(p->>'x', 0, 100, 50), site_nombre(p->>'y', 0, 100, 50), boutique_options(p->'options', null), coalesce((p->>'sr')::boolean, false));
  else update boutiques_produits set rayon = site_ligne(p->>'r', 30), n = nn, u = boutique_mots(p->'u', 40), d = boutique_mots(p->'d', 220), ph = im, x = site_nombre(p->>'x', 0, 100, 50), y = site_nombre(p->>'y', 0, 100, 50), options = boutique_options(p->'options', a.options), sans_retour = coalesce((p->>'sr')::boolean, false) where id = a.id; end if;
  update boutiques set maj_le = now() where id = k.id; return boutique_gerer(p_id); end $f$;
create or replace function public.boutique_decider(p_id bigint, p_commande bigint, p_action text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$ declare k boutiques := boutique_a_moi(p_id); c boutiques_commandes; begin perform 1 from boutiques where id = k.id for update;
  update boutiques_commandes set statut = case p_action when 'accepter' then 'acceptee' when 'preparer' then 'prete' when 'remettre' then 'remise' when 'refuser' then 'refusee' end, maj_le = now() where id = p_commande and boutique_id = k.id and case p_action when 'accepter' then statut = 'nouvelle' when 'preparer' then statut = 'acceptee' when 'remettre' then statut = 'prete' when 'refuser' then statut in ('nouvelle','acceptee','prete') else false end returning * into c;
  if c.id is null then raise exception 'Cette commande a déjà changé. Rechargez la page.'; end if; if p_action = 'refuser' then perform boutique_rendre(c); end if; return boutique_gerer(p_id); end $f$;
-- Sept jours gratuits. Tant qu'aucun prix de boutique n'est fixé, seul le fondateur peut en ouvrir une.
create or replace function public.boutique_essayer(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare u uuid := auth.uid(); d jsonb; b text; s text; n int := 1; k boutiques; em text[]; begin
  if u is null or not exists (select 1 from profils where id = u and statut::text = 'actif') then raise exception 'Connectez-vous pour essayer'; end if;
  if not est_fondateur() and not exists (select 1 from creations_prix where genre = 'boutique') then raise exception 'La boutique en ligne n’est pas encore ouverte'; end if; d := boutique_propre(p, u);
  if not est_fondateur() then em := site_empreintes((select email from auth.users where id = u), d->>'tel') || site_empreintes(null, d->>'whatsapp');
    if exists (select 1 from boutiques where client_id = u) or exists (select 1 from sites_essais where empreinte = any(em)) then raise exception 'Vous avez déjà eu votre essai gratuit. Écrivez-nous.'; end if; insert into sites_essais (empreinte) select distinct unnest(em) on conflict do nothing; end if;
  if (select count(*) from boutiques where cree_le > now() - interval '1 hour') >= 40 then raise exception 'Trop de demandes. Réessayez plus tard.'; end if;
  b := trim(both '-' from left(regexp_replace(translate(lower(d->>'nom'), 'àáâäãåçèéêëìíîïñòóôöõùúûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'), '[^a-z0-9]+', '-', 'g'), 32)); if length(b) < 2 then b := 'boutique'; end if; s := b; while exists (select 1 from boutiques where slug = s) loop n := n + 1; s := b || '-' || n; end loop;
  insert into boutiques (slug, client_id, langue, donnees) values (s, u, case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end, d) returning * into k; perform notifier_fondateurs('affaire', 'Un client essaie une boutique : ' || left(d->>'nom', 60), 'Sept jours gratuits · rien à faire', 'https://makcisscapital.com/b/' || s); return jsonb_build_object('id', k.id, 'slug', s); end $f$;

-- Après 12 mois, le nom, le téléphone et l'adresse des acheteurs disparaissent ; les montants restent pour les comptes du commerce
create or replace function public.boutiques_effacer() returns integer language sql security definer set search_path to 'public' as $f$
  with x as (update boutiques_commandes set nom = null, tel = null, adresse = null, mot = null where cree_le < now() - interval '12 months' and tel is not null returning 1) select count(*)::int from x $f$;
do $m$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and (p.proname ~ '^boutique_(mots|entier|en_regle|ouverte|a_moi|propre|options|vue|rendre|lire|commander|suivre|gerer|mes|enregistrer|produit|decider|essayer)$' or p.proname in ('boutiques_effacer','boutiques_publiques')) loop execute format('revoke all on function %s from public, anon, authenticated', f); end loop; end $m$;
grant execute on function public.boutiques_publiques(), public.boutique_lire(text), public.boutique_commander(text, jsonb), public.boutique_suivre(uuid, boolean) to anon, authenticated;
grant execute on function public.boutique_gerer(bigint), public.boutique_mes(), public.boutique_enregistrer(bigint, jsonb), public.boutique_produit(bigint, jsonb), public.boutique_decider(bigint, bigint, text), public.boutique_essayer(jsonb) to authenticated;
select cron.schedule('boutiques-effacer', '41 3 * * *', 'select public.boutiques_effacer()');
