-- Chasseur de marques : dans la liste officielle Awin, il repère les entreprises qui paient à la commission et que nous n'avons pas encore rejointes.
-- Il ne s'inscrit jamais seul : rejoindre une marque, c'est accepter ses règles. Le fondateur décide.
create table if not exists public.marques_awin (
  id bigint primary key, nom text not null, pays text, langue text, secteur text, produits int not null default 0, note int not null default 0,
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'demandee', 'acceptee', 'ecartee', 'partie')),
  -- Ce que montre Awin sur la marque : ventes acceptées (%), feu de paiement, niveau de retard (1 à 5), délai de paiement en jours. Vide = pas encore vérifié
  validation numeric(5, 2), feu text check (feu in ('vert', 'orange', 'rouge')), exposition int, delai int, verifiee_le timestamptz, source text not null default 'liste' check (source in ('liste', 'annuaire')),
  trouvee_le timestamptz not null default now(), vue_le timestamptz not null default now(), decidee_le timestamptz);
alter table public.marques_awin enable row level security;
revoke all on public.marques_awin from anon, authenticated;

-- L'avis de l'agent avant tout message : les points forts, les points faibles, et la confiance sur 100. Sans preuve de paiement, jamais « sûre ».
create or replace function public.marque_avis(m public.marques_awin) returns jsonb language plpgsql immutable set search_path to '' as $f$
declare n int := 50; pour text[] := '{}'; contre text[] := '{}'; begin
  if m.pays in ('FR', 'ES') then n := n + 5; pour := pour || 'Vend en France ou en Espagne'::text; else contre := contre || 'Livraison en France et en Espagne à vérifier'::text; n := n - 5; end if;
  if m.langue in ('French', 'Spanish') then n := n + 5; else contre := contre || 'Fiches dans une autre langue'::text; end if;
  if m.produits >= 100 then n := n + 5; pour := pour || (m.produits || ' produits')::text; elsif m.produits > 0 then contre := contre || ('Seulement ' || m.produits || ' produits')::text; end if;
  if m.feu = 'vert' then n := n + 15; pour := pour || 'Paie Awin à l’heure'::text;
  elsif m.feu = 'orange' then n := n - case when m.exposition >= 4 then 25 when m.exposition >= 2 then 12 else 5 end; contre := contre || case when m.exposition >= 4 then 'A dépassé sa limite de crédit chez Awin : paiement incertain' else 'Paiement à surveiller chez Awin' end::text;
  elsif m.feu = 'rouge' then n := n - 60; contre := contre || 'Ne paie pas Awin'::text;
  else n := n - 10; contre := contre || 'Paiement pas encore vérifié'::text; end if;
  if m.validation >= 85 then n := n + 20; pour := pour || ('Accepte ' || round(m.validation) || ' % des ventes')::text;
  elsif m.validation >= 60 then n := n + 5; pour := pour || ('Accepte ' || round(m.validation) || ' % des ventes')::text;
  elsif m.validation is not null then n := n - 25; contre := contre || ('Refuse beaucoup de ventes : ' || round(m.validation) || ' % acceptées')::text;
  else contre := contre || 'Pas encore de ventes mesurées'::text; end if;
  if m.delai > 100 then n := n - 10; contre := contre || ('Paie en ' || m.delai || ' jours')::text; elsif m.delai is not null then pour := pour || ('Paie en ' || m.delai || ' jours')::text; end if;
  if m.nom ~* '(sinocare|medic|health|pharma|farma|glucos|biotech)' then n := n - 15; contre := contre || 'Produits de santé : règles spéciales'::text; end if;
  if m.feu is null or m.validation is null then n := least(n, 60); end if; n := greatest(0, least(100, n));
  return jsonb_build_object('confiance', n, 'verdict', case when n >= 75 then 'sure' when n >= 45 then 'a_verifier' else 'risquee' end, 'pour', to_jsonb(pour), 'contre', to_jsonb(contre)); end $f$;
revoke all on function public.marque_avis(public.marques_awin) from public, anon, authenticated;

create or replace function public.marques_awin_ranger(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare neuves int; begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) = 0 then return '{}'; end if;
  with x as (select distinct on ((m->>'id')::bigint) (m->>'id')::bigint id, left(trim(m->>'nom'), 80) nom, left(m->>'pays', 2) pays, left(m->>'langue', 20) langue, left(m->>'secteur', 40) secteur,
      least(greatest(coalesce((m->>'produits')::int, 0), 0), 10000000) produits, least(greatest(coalesce((m->>'note')::int, 0), 0), 100) note, coalesce((m->>'active')::boolean, false) active
    from jsonb_array_elements(p) m where m->>'id' ~ '^\d{1,9}$' and m->>'produits' ~ '^\d{1,8}$' and m->>'note' ~ '^\d{1,3}$' and length(trim(coalesce(m->>'nom', ''))) > 1 limit 2000)
  insert into marques_awin as t (id, nom, pays, langue, secteur, produits, note, statut) select id, nom, pays, langue, secteur, produits, note, case when active then 'acceptee' else 'nouvelle' end from x
  on conflict (id) do update set nom = excluded.nom, pays = excluded.pays, langue = excluded.langue, secteur = excluded.secteur, produits = excluded.produits, note = excluded.note, vue_le = now(), source = 'liste',
    -- Une décision du fondateur n'est jamais effacée ; seule la réponse de la marque la fait avancer
    statut = case when excluded.statut = 'acceptee' then 'acceptee' when t.statut in ('acceptee', 'partie') then 'nouvelle' else t.statut end;
  update marques_awin set statut = 'partie' where statut in ('nouvelle', 'acceptee') and source = 'liste' and vue_le < now() - interval '3 days';
  select count(*) into neuves from marques_awin where trouvee_le = now() and statut = 'nouvelle';
  perform agent_passage('chasseur-marques', neuves || ' nouvelle(s) marque(s) · ' || (select count(*) filter (where statut = 'nouvelle' and marque_avis(m)->>'verdict' = 'sure') || ' sûre(s) sur ' || count(*) filter (where statut = 'nouvelle') || ' étudiée(s) · ' || count(*) filter (where statut = 'demandee') || ' en attente de réponse · ' || count(*) filter (where statut = 'acceptee') || ' acceptée(s)' from marques_awin m));
  return jsonb_build_object('neuves', neuves); end $f$;
revoke all on function public.marques_awin_ranger(jsonb) from public, anon, authenticated;

create or replace function public.marques_awin_liste() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('compte', (select coalesce(jsonb_object_agg(statut, n), '{}') from (select statut, count(*) n from marques_awin group by 1) z), 'le', (select max(vue_le) from marques_awin),
    'marques', (select coalesce(jsonb_agg(to_jsonb(y) order by (y.avis->>'confiance')::int desc, y.produits desc), '[]') from (select id, nom, pays, langue, produits, statut, marque_avis(m) avis from marques_awin m where statut in ('nouvelle', 'demandee') order by (marque_avis(m)->>'confiance')::int desc, produits desc limit 200) y)); end $f$;
create or replace function public.marques_awin_decider(p_id bigint, p_statut text) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_statut is null or p_statut not in ('nouvelle', 'demandee', 'ecartee') then raise exception 'Action inconnue'; end if;
  update marques_awin set statut = p_statut, decidee_le = now() where id = p_id and statut <> 'acceptee'; if not found then raise exception 'Marque introuvable ou déjà acceptée'; end if; end $f$;
revoke all on function public.marques_awin_liste(), public.marques_awin_decider(bigint, text) from public, anon;
grant execute on function public.marques_awin_liste(), public.marques_awin_decider(bigint, text) to authenticated;

-- La porte de l'Agent Affiliation accepte aussi la liste des marques (même identité signée, rien d'autre ne change)
do $d$ declare s text := pg_get_functiondef('public.affiliation_ranger(jsonb)'::regprocedure); begin
  if position('marques_awin_ranger' in s) = 0 then
    if position('begin' || chr(10) || '  if p ? ''erreur''' in s) = 0 then raise exception 'affiliation_ranger a changé : à relire'; end if;
    execute replace(s, 'begin' || chr(10) || '  if p ? ''erreur''', 'begin' || chr(10) || '  if p ? ''marques'' then return marques_awin_ranger(p->''marques''); end if;' || chr(10) || '  if p ? ''erreur'''); end if; end $d$;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('chasseur-marques', 'Chasseur de marques', 'Trouver de nouvelles entreprises qui paient à la commission',
   'Lit la liste officielle Awin, garde les marques de France et d’Espagne dont le catalogue est à jour, calcule leurs points forts, leurs points faibles et la confiance avant tout message, puis surveille leurs réponses.',
   array['Dépenser', 'S’inscrire chez une marque sans le fondateur', 'Écrire aux marques'], 1, 'ordinateur', 'toutes les 3 heures', 72, 'Recherche') on conflict (code) do nothing;

-- Les demandes déjà envoyées le 24 et le 25 décembre 2026, lues dans Awin (« En attente »)
insert into public.marques_awin (id, nom, pays, langue, statut, decidee_le) select id, nom, 'ES', 'Spanish', 'demandee', now() from (values
  (10548, 'Lampara'), (28527, 'Honor'), (17092, 'Aosom'), (119763, 'Globber'), (10699, 'Kiko'), (128973, 'Shelly'), (131249, 'Levoit'), (129593, 'ieGeek'), (36180, 'BAUHAUS'), (23677, 'Xiaomi'), (25199, 'Back Market'),
  (11125, 'Conforama'), (11640, 'AliExpress'), (105405, 'Decathlon'), (20598, 'Leroy Merlin'), (21197, 'Emma'), (25837, 'Lámpara y Luz'), (20982, 'PcComponentes')) v(id, nom) on conflict (id) do nothing;

-- Lu dans l'annuaire Awin le 25 décembre 2026 (ventes acceptées, feu de paiement, retard, délai)
insert into public.marques_awin as t (id, nom, pays, langue, validation, feu, exposition, delai, verifiee_le, source) select id, nom, 'ES', 'Spanish', validation, feu, exposition, delai, now(), 'annuaire' from (values
  (21707, 'Samsung ES', 79.17, 'vert', null::int, 59), (10595, 'Clarins ES', 93.33, 'vert', null, 48), (19470, 'Pandora ES', 87.82, 'vert', null, 50), (10499, 'neumaticos-online.es', 60.27, 'vert', null, 72), (69488, 'Brico Depôt ES', 86.46, 'vert', null, 120),
  (51549, 'KitchenAid ES', 91.80, 'vert', null, 59), (38230, 'Perricone MD ES', 100, 'vert', null, 53), (128235, 'Miele ES', null, 'vert', null, null), (25464, 'Primor ES', 74.97, 'vert', null, 62), (25372, 'What the Sleep! (Pikolin)', 47.59, 'vert', null, 43),
  (24562, 'Padel Market', 64.38, 'vert', null, 57), (19238, 'Online Cosméticos ES', 98.43, 'vert', null, 50), (25103, 'Lefties ES', 87.36, 'vert', null, 93), (117653, 'Waterdrop Filter ES', 98.71, 'vert', null, 51), (19598, 'Deporte Outlet ES', 86.09, 'vert', null, 53),
  (63006, 'La Drogueria de Percon', 80.54, 'orange', 1, 59), (127695, 'Omara Jewelry (ES)', null, 'orange', 2, null), (131372, 'Grozavu', null, 'orange', 4, null), (112314, 'Nasopia ES', 95.24, 'orange', 4, 42), (58623, 'HOMO NATURALS', 100, 'orange', 1, 84),
  (114180, 'Sinocare', 62.91, 'orange', 4, 51), (59763, 'isinwheel.ES', 75, 'orange', 2, 83), (131154, 'Aloe Vera Luxury', null, 'orange', 4, null), (131533, 'Mibro', null, 'orange', 4, null)) v(id, nom, validation, feu, exposition, delai)
  on conflict (id) do update set validation = excluded.validation, feu = excluded.feu, exposition = excluded.exposition, delai = excluded.delai, verifiee_le = now();
