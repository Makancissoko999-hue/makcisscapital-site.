-- Les maisons : une partie des élèves passe au travail, en équipes. Chaque maison a sa vision, ses agents et de vrais travaux.
-- Un agent n'est « au travail » que s'il a rendu un travail. Un travail n'est « bon » que si un autre agent l'a relu.
create table public.maisons (code text primary key, metier text not null check (metier in ('radar','fournisseur')), pays text[] not null default '{}', nom text not null, ico text not null, vision text not null, travail text not null, revenu text not null, ordre smallint not null);
create table public.maisons_agents (agent_id int primary key references public.ecole_eleves(agent_id), maison text not null references public.maisons(code), role text not null check (role in ('travail','controle')), rendus int not null default 0, bons int not null default 0, dernier_le timestamptz, depuis timestamptz not null default now());
create index maisons_agents_tour on public.maisons_agents (maison, role, dernier_le nulls first);
create table public.maisons_travaux (id bigint generated always as identity primary key, maison text not null references public.maisons(code), cle text not null unique, titre text not null, entree jsonb not null, statut text not null default 'libre' check (statut in ('libre','pris','a_relire','relu','bon','refuse')), agent int, relecteur int, sortie jsonb, motif text, essais smallint not null default 0, prio int not null default 0, pris_le timestamptz, fini_le timestamptz, cree_le timestamptz not null default now());
create index maisons_travaux_file on public.maisons_travaux (maison, statut, prio desc, id); create index maisons_travaux_fini on public.maisons_travaux (fini_le desc) where fini_le is not null;
alter table public.maisons enable row level security; alter table public.maisons_agents enable row level security; alter table public.maisons_travaux enable row level security;
revoke all on public.maisons, public.maisons_agents, public.maisons_travaux from anon, authenticated;
-- Seulement des travaux que cette IA fait bien, essayés en vrai le 30/12/2026. Refusés pour trop de fautes : textes de sites, fiches, idées de produits, conseils en vidéo, relecture des langues.
insert into public.maisons (code, metier, pays, nom, ico, vision, travail, revenu, ordre)
 select c, 'radar', p, n, 'globe', v, 'Lire chaque achat public ouvert et l’expliquer en une phrase simple, en français, espagnol et anglais.', 'Abonnement VIP des radars', o from (values
 ('espagne', array['ESP'], 'Marchés d’Espagne', 'Qu’une petite entreprise d’Espagne ne rate plus un achat public près de chez elle.', 1::smallint),
 ('france', array['FRA','BEL','LUX','CHE'], 'Marchés de France, Belgique et Suisse', 'Rendre lisible en dix secondes ce que l’administration écrit en dix pages.', 2::smallint),
 ('allemagne', array['DEU','AUT'], 'Marchés d’Allemagne et d’Autriche', 'Ouvrir le plus grand marché d’Europe à ceux qui ne lisent pas l’allemand.', 3::smallint),
 ('sud', array['ITA','PRT','GRC','HRV','SVN','MLT','CYP'], 'Marchés du Sud', 'Relier les entreprises de la Méditerranée entre elles.', 4::smallint),
 ('est', array['POL','CZE','SVK','HUN','ROU','BGR'], 'Marchés de l’Est', 'Trouver les achats que presque personne d’ici ne lit : moins de concurrents.', 5::smallint),
 ('nord', array['SWE','NOR','FIN','DNK','EST','LTU','LVA','NLD','ISL','IRL'], 'Marchés du Nord', 'Aller chercher les acheteurs qui paient bien et demandent de la qualité.', 6::smallint),
 ('monde', array[]::text[], 'Marchés du monde', 'Voir plus loin que l’Europe : Canada, Afrique et projets internationaux.', 7::smallint)) x(c, p, n, v, o);
insert into public.maisons (code, metier, nom, ico, vision, travail, revenu, ordre) values
 ('fournisseurs', 'fournisseur', 'Fournisseurs prouvés', 'usine', 'Présenter à chaque acheteur une entreprise qui a déjà vendu la même chose.', 'Lire les contrats publics gagnés et noter ce que chaque entreprise a vraiment vendu.', 'Commission sur les ventes conclues', 8);

alter table public.ecole_eleves add column en_poste boolean not null default false;
-- Il reste au moins six élèves par classe. Les meilleurs de chaque classe partent travailler, répartis pour que chaque maison ait toutes les spécialités.
do $m$ declare q int; begin
  with r as (select e.agent_id, e.branche, row_number() over (partition by e.branche order by e.note, e.examens, e.agent_id) rang from ecole_eleves e),
  t as (select agent_id, (array['espagne','france','allemagne','sud','est','nord','monde','fournisseurs'])[1 + (row_number() over (order by branche, agent_id))::int % 8] m from r where rang > 6),
  u as (select agent_id, m, row_number() over (partition by m order by agent_id) k from t)
  insert into maisons_agents (agent_id, maison, role) select agent_id, m, case when k % 6 = 0 then 'controle' else 'travail' end from u; get diagnostics q = row_count;
  update ecole_eleves e set en_poste = true, pris_le = null from maisons_agents a where a.agent_id = e.agent_id;
  if (select count(*) from ecole_eleves where not en_poste) < 600 then raise exception 'L’école doit garder 600 agents : il en reste %', (select count(*) from ecole_eleves where not en_poste); end if;
end $m$;

-- Le travail des marchés vient de la base, chaque jour. Les fournisseurs joignables passent d'abord.
create or replace function public.maisons_remplir() returns int language plpgsql security definer set search_path to 'public' as $f$ declare n int; begin
  delete from maisons_travaux where statut = 'libre' and essais = 0 and cle like 'radar:%' and (entree->>'date_limite')::date < current_date + 3;
  insert into maisons_travaux (maison, cle, titre, entree, prio) select z.maison, z.cle, z.titre, z.entree, z.prio from (select coalesce(m.code, 'monde') maison, 'radar:' || r.id cle, left(r.titre, 140) titre, jsonb_build_object('titre', left(r.titre, 500), 'acheteur', left(coalesce(r.acheteur, ''), 160), 'pays', r.pays, 'secteur', r.secteur, 'date_limite', r.date_limite, 'lien', r.lien) entree, (r.publie - date '2026-01-01') prio,
      row_number() over (partition by coalesce(m.code, 'monde') order by r.publie desc, r.id) k from prive_radar r left join maisons m on r.pays = any(m.pays) where r.secteur is not null and r.date_limite >= current_date + 7 and not exists (select 1 from maisons_travaux t where t.cle = 'radar:' || r.id)) z
    where z.k <= greatest(0, 300 - (select count(*) from maisons_travaux f where f.maison = z.maison and f.statut = 'libre')) on conflict do nothing; get diagnostics n = row_count;
  insert into maisons_travaux (maison, cle, titre, entree, prio) select 'fournisseurs', 'fournisseur:' || f.id, left(f.nom || ' · ' || f.contrat, 140), jsonb_build_object('entreprise', left(f.nom, 120), 'contrat', left(f.contrat, 400), 'secteur', f.secteur, 'pays', f.pays, 'lien', f.lien), (f.email is not null)::int * 2 + (f.site_web is not null)::int
    from prive_fournisseurs f where length(coalesce(f.contrat, '')) >= 20 and f.publie > current_date - 365 and not exists (select 1 from maisons_travaux t where t.cle = 'fournisseur:' || f.id) order by (f.email is not null) desc, (f.site_web is not null) desc, f.publie desc limit greatest(0, 300 - (select count(*) from maisons_travaux where maison = 'fournisseurs' and statut = 'libre')) on conflict do nothing;
  delete from maisons_travaux where fini_le < now() - interval '180 days'; return n; end $f$;
create or replace function public.maisons_semer() returns int language plpgsql security definer set search_path to 'public' as $f$ begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if; if agents_arretes() then return 0; end if; return maisons_remplir(); end $f$;

create or replace function public.maisons_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $f$ declare t maisons_travaux; a maisons_agents; relire boolean; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if; if agents_arretes() then return jsonb_build_object('genre', 'repos'); end if;
  perform pg_advisory_xact_lock(778132);
  update maisons_travaux set statut = case statut when 'pris' then 'libre' else 'a_relire' end, pris_le = null where statut in ('pris','relu') and pris_le < now() - interval '20 minutes';
  -- Relire passe avant écrire. Sinon, la maison qui a le moins travaillé aujourd'hui passe d'abord.
  select w.* into t from maisons_travaux w where w.statut = 'a_relire' order by w.id limit 1 for update skip locked; relire := t.id is not null;
  if t.id is null then select w.* into t from (select m.code, (select count(*) from maisons_travaux f where f.maison = m.code and f.fini_le > now() - interval '24 hours') + (select count(*) from maisons_travaux f where f.maison = m.code and f.statut in ('pris','relu')) n from maisons m where exists (select 1 from maisons_travaux f where f.maison = m.code and f.statut = 'libre') order by 2, m.ordre limit 1) z
    cross join lateral (select * from maisons_travaux f where f.maison = z.code and f.statut = 'libre' order by f.prio desc, f.id limit 1) w; end if;
  if t.id is null then return jsonb_build_object('genre', 'fini'); end if;
  select g.* into a from maisons_agents g where g.maison = t.maison and g.role = case when relire then 'controle' else 'travail' end order by g.dernier_le nulls first, g.agent_id limit 1; update maisons_agents set dernier_le = now() where agent_id = a.agent_id;
  update maisons_travaux set statut = case when relire then 'relu' else 'pris' end, pris_le = now(), agent = case when relire then agent else a.agent_id end, relecteur = case when relire then a.agent_id end where id = t.id;
  return jsonb_build_object('genre', case when relire then 'relire' else 'faire' end, 'id', t.id, 'maison', t.maison, 'metier', (select m.metier from maisons m where m.code = t.maison), 'agent', a.agent_id, 'titre', t.titre, 'entree', t.entree, 'sortie', case when relire then t.sortie end, 'motif', case when t.essais > 0 then t.motif end, 'specialite', (select b.nom from ecole_eleves e join ecole_branches b on b.id = e.branche where e.agent_id = a.agent_id)); end $f$;

create or replace function public.maisons_rendre(p_id bigint, p_agent int, p_sortie jsonb, p_faute text default null) returns text language plpgsql security definer set search_path to 'public' as $f$ declare t maisons_travaux; s text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  select * into t from maisons_travaux where id = p_id for update; if t.id is null or t.statut <> 'pris' or t.agent <> p_agent then return 'trop tard'; end if;
  if p_faute is null and (jsonb_typeof(p_sortie) <> 'object' or length(p_sortie::text) > 6000) then p_faute := 'Travail illisible'; end if;
  update maisons_agents set rendus = rendus + 1 where agent_id = p_agent;
  s := case when p_faute is null then 'a_relire' when t.essais >= 1 then 'refuse' else 'libre' end;
  update maisons_travaux set statut = s, sortie = case when p_faute is null then p_sortie end, motif = left(p_faute, 200), essais = essais + (p_faute is not null)::int, fini_le = case when s = 'refuse' then now() end, prio = case when s = 'libre' then 0 else prio end where id = p_id;
  return s; end $f$;
create or replace function public.maisons_relire(p_id bigint, p_agent int, p_bon boolean, p_motif text) returns text language plpgsql security definer set search_path to 'public' as $f$ declare t maisons_travaux; s text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  select * into t from maisons_travaux where id = p_id for update; if t.id is null or t.statut <> 'relu' or t.relecteur <> p_agent then return 'trop tard'; end if;
  s := case when p_bon then 'bon' when t.essais >= 1 then 'refuse' else 'libre' end;
  update maisons_agents set rendus = rendus + 1, bons = bons + 1 where agent_id = p_agent; if p_bon then update maisons_agents set bons = bons + 1 where agent_id = t.agent; end if;
  update maisons_travaux set statut = s, motif = left(p_motif, 200), essais = essais + (not p_bon)::int, fini_le = case when s <> 'libre' then now() end, prio = case when s = 'libre' then 0 else prio end where id = p_id;
  insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('chef_maisons', 'Chef des maisons', 'Donner le travail aux maisons', 'Donne chaque travail à un agent, le fait relire par un autre et compte seulement ce qui est bon.', array['Compter un travail non relu'], 2, 'base', 'chaque jour', 87, 'Direction') on conflict (code) do nothing;
  perform agent_passage('chef_maisons', (select count(*) filter (where statut = 'bon') || ' bons travaux en 24 heures · ' || count(*) filter (where statut = 'refuse') || ' refusés' from maisons_travaux where fini_le > now() - interval '24 hours')); return s; end $f$;

create or replace function public.maisons_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ declare j timestamptz := now() - interval '24 hours'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('ecole', (select count(*) from ecole_eleves where not en_poste), 'maisons', (select jsonb_agg(to_jsonb(m) || jsonb_build_object('agents', a.n, 'relecteurs', a.c, 'jour', a.j, 'bons', coalesce(t.b, 0), 'bons_jour', coalesce(t.bj, 0), 'refuses', coalesce(t.r, 0), 'reste', coalesce(t.l, 0), 'dernier', a.d) order by m.ordre)
      from maisons m join (select maison, count(*) n, count(*) filter (where role = 'controle') c, count(*) filter (where dernier_le > j and rendus > 0) j, max(dernier_le) filter (where rendus > 0) d from maisons_agents group by 1) a on a.maison = m.code
      left join (select maison, count(*) filter (where statut = 'bon') b, count(*) filter (where statut = 'bon' and fini_le > j) bj, count(*) filter (where statut = 'refuse' and fini_le is not null) r, count(*) filter (where statut in ('libre','pris','a_relire','relu')) l from maisons_travaux group by 1) t on t.maison = m.code),
    'services', (select jsonb_agg(x order by x->>'service') from (select jsonb_build_object('service', p.sv, 'agents', count(*), 'jour', count(*) filter (where g.dernier_passage > j), 'noms', jsonb_agg(g.nom order by g.nom)) x from prive_agents g join lateral (select coalesce(p.service, case g.nom when 'Résumé du matin' then 'Direction' when 'Contrôleur des 1000' then 'Contrôle' when 'Agent Retraits' then 'Contrôle' when 'Académie' then 'Académie' when 'Agent Panier' then 'Ventes' when 'Agent des Ventes' then 'Ventes' when 'Agent Fiches d’appel' then 'Ventes' when 'Agent Atelier' then 'Atelier' else 'Autres' end) sv from (select 1) u left join prive_postes p on p.nom = g.nom) p on true group by p.sv) z)); end $f$;
create or replace function public.maison_voir(p_code text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('travaux', (select coalesce(jsonb_agg(x), '[]') from (select id, titre, statut, agent, relecteur, sortie, motif, fini_le, entree->>'lien' lien from maisons_travaux where maison = p_code and fini_le is not null and statut = 'bon' order by fini_le desc limit 20) x), 'refus', (select coalesce(jsonb_agg(x), '[]') from (select titre, motif, agent, fini_le from maisons_travaux where maison = p_code and statut = 'refuse' and fini_le is not null order by fini_le desc limit 5) x),
    'agents', (select coalesce(jsonb_agg(x), '[]') from (select g.agent_id id, g.role, g.rendus, g.bons, g.dernier_le, b.nom specialite, e.note from maisons_agents g join ecole_eleves e on e.agent_id = g.agent_id join ecole_branches b on b.id = e.branche where g.maison = p_code order by g.bons desc, g.rendus desc, g.agent_id limit 12) x)); end $f$;

-- L'école ne donne plus d'examen à ceux qui travaillent, et ne les compte plus comme élèves
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.ecole_prendre'::regproc); d := replace(s, 'from ecole_eleves s where ', 'from ecole_eleves s where not s.en_poste and '); if d = s then raise exception 'ecole_prendre'; end if; execute d;
  s := pg_get_functiondef('public.ecole_controleur'::regproc); d := replace(s, 'from ecole_eleves s where s.dernier_le', 'from ecole_eleves s where not s.en_poste and s.dernier_le'); if d = s then raise exception 'ecole_controleur'; end if; execute d;
  s := pg_get_functiondef('public.ecole_tableau'::regproc); d := replace(replace(replace(replace(s, '(select count(*) from ecole_eleves)', '(select count(*) from ecole_eleves where not en_poste)'), 'from ecole_eleves where note is not null', 'from ecole_eleves where note is not null and not en_poste'), 'from ecole_eleves e group by 1', 'from ecole_eleves e where not e.en_poste group by 1'), 'from ecole_eleves e where e.branche = b.id', 'from ecole_eleves e where not e.en_poste and e.branche = b.id'); if d = s then raise exception 'ecole_tableau'; end if; execute d;
  -- L'explication simple, relue, arrive sur la page publique des radars
  s := pg_get_functiondef('public.radar_public'::regproc); d := replace(s, 'select r.titre, r.publie, r.date_limite from prive_radar r', 'select r.titre, r.publie, r.date_limite, (select t.sortie from maisons_travaux t where t.cle = ''radar:'' || r.id and t.statut = ''bon'') simple from prive_radar r'); if d = s then raise exception 'radar_public'; end if; execute d;
  s := pg_get_functiondef('public.organisation_fondateur'::regproc); d := replace(s, '(select count(*) from ecole_eleves)', '(select count(*) from ecole_eleves where not en_poste)'); if d = s then raise exception 'organisation_fondateur'; end if; execute d;
  s := pg_get_functiondef('public.controle_general'::regproc); d := replace(s, '(select count(*) from ecole_eleves)', '(select count(*) from ecole_eleves where not en_poste)'); if d = s then raise exception 'controle_general'; end if; execute d;
end $m$;
revoke all on function public.maisons_remplir(), public.maisons_semer(), public.maisons_prendre(), public.maisons_rendre(bigint, int, jsonb, text), public.maisons_relire(bigint, int, boolean, text), public.maisons_fondateur(), public.maison_voir(text) from public, anon, authenticated;
grant execute on function public.maisons_semer(), public.maisons_prendre(), public.maisons_rendre(bigint, int, jsonb, text), public.maisons_relire(bigint, int, boolean, text) to service_role;
grant execute on function public.maisons_fondateur(), public.maison_voir(text) to authenticated;
