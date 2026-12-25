-- ===== 1. Le verrou : fermer une porte ou arrêter les agents demande le mot de passe du fondateur =====
create table if not exists public.verrou_essais (id bigint generated always as identity primary key, profil_id uuid not null references public.profils(id) on delete cascade, le timestamptz not null default now());
alter table public.verrou_essais enable row level security;
revoke all on public.verrou_essais from public, anon, authenticated;

-- Répond « ok », « mot_de_passe » (à demander), « faux » ou « bloque » (5 erreurs en 15 minutes). Le mot de passe n'est jamais gardé.
create or replace function public.verrou_ouvrir(p_mdp text) returns text language plpgsql security definer set search_path to '' as $f$
declare moi uuid := auth.uid();
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if coalesce(p_mdp, '') = '' then return 'mot_de_passe'; end if;
  perform pg_advisory_xact_lock(hashtext('verrou' || moi::text));
  delete from public.verrou_essais where le < now() - interval '1 day';
  if (select count(*) from public.verrou_essais where profil_id = moi and le > now() - interval '15 minutes') >= 5 then return 'bloque'; end if;
  if exists (select 1 from auth.users u where u.id = moi and u.encrypted_password = extensions.crypt(p_mdp, u.encrypted_password)) then
    delete from public.verrou_essais where profil_id = moi; return 'ok';
  end if;
  insert into public.verrou_essais (profil_id) values (moi);
  return 'faux';
end $f$;
revoke all on function public.verrou_ouvrir(text) from public, anon, authenticated;

drop function if exists public.porte_regler(text, boolean);
create or replace function public.porte_regler(p_cle text, p_ouverte boolean, p_mdp text default null) returns text language plpgsql security definer set search_path to '' as $f$
declare x record; qui text; v text;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_ouverte is null or p_cle is null or (p_cle <> 'toutes' and not exists (select 1 from public.portes where cle = p_cle)) then raise exception 'Porte inconnue'; end if;
  if not p_ouverte then v := public.verrou_ouvrir(p_mdp); if v <> 'ok' then return v; end if; end if;
  select nom into qui from public.profils where id = auth.uid();
  for x in update public.portes set ouverte = p_ouverte, modifie_le = now() where (p_cle = 'toutes' or cle = p_cle) and ouverte <> p_ouverte returning cle loop
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
      values (auth.uid(), qui, case when p_ouverte then 'Porte ouverte' else 'Porte fermée' end, 'Inscriptions : ' || x.cle, case when p_ouverte then 'fermée' else 'ouverte' end, case when p_ouverte then 'ouverte' else 'fermée' end);
  end loop;
  return 'ok';
end $f$;
revoke all on function public.porte_regler(text, boolean, text) from public, anon;
grant execute on function public.porte_regler(text, boolean, text) to authenticated;

-- L'arrêt d'urgence garde son travail ; il n'est plus appelable qu'à travers le verrou.
revoke all on function public.arret_urgence(boolean) from public, anon, authenticated;
create or replace function public.agents_arreter(p_arret boolean, p_mdp text default null) returns text language plpgsql security definer set search_path to '' as $f$
declare v text;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_arret is null then raise exception 'Choix inconnu'; end if;
  if p_arret then v := public.verrou_ouvrir(p_mdp); if v <> 'ok' then return v; end if; end if;
  perform public.arret_urgence(p_arret);
  return 'ok';
end $f$;
revoke all on function public.agents_arreter(boolean, text) from public, anon;
grant execute on function public.agents_arreter(boolean, text) to authenticated;

-- ===== 2. La surveillance des membres =====
create table if not exists public.membres_appareils (profil_id uuid not null references public.profils(id) on delete cascade, genre text not null check (genre in ('android', 'iphone', 'ordinateur')), installee boolean not null default false,
  premiere_le timestamptz not null default now(), vu_le timestamptz not null default now(), primary key (profil_id, genre));
create table if not exists public.membres_constats (id bigint generated always as identity primary key, profil_id uuid not null references public.profils(id) on delete cascade, agent text not null, code text not null, texte text not null,
  points int not null check (points between 1 and 50), statut text not null default 'a_verifier' check (statut in ('a_verifier', 'confirme', 'ecarte')), vu_le timestamptz not null default now(), revu_le timestamptz not null default now(), decide_le timestamptz, unique (profil_id, code));
create table if not exists public.membres_notes (profil_id uuid not null references public.profils(id) on delete cascade, jour date not null default current_date, note smallint not null, potentiel smallint not null, primary key (profil_id, jour));
alter table public.membres_appareils enable row level security; alter table public.membres_constats enable row level security; alter table public.membres_notes enable row level security;
revoke all on public.membres_appareils, public.membres_constats, public.membres_notes from public, anon, authenticated;

create or replace function public.appareil_signaler(p_genre text, p_installee boolean) returns void language plpgsql security definer set search_path to '' as $f$
begin
  if auth.uid() is null or p_genre not in ('android', 'iphone', 'ordinateur') then return; end if;
  insert into public.membres_appareils as a (profil_id, genre, installee) select p.id, p_genre, coalesce(p_installee, false) from public.profils p where p.id = auth.uid()
    on conflict (profil_id, genre) do update set vu_le = now(), installee = a.installee or excluded.installee;
end $f$;
revoke all on function public.appareil_signaler(text, boolean) from public, anon;
grant execute on function public.appareil_signaler(text, boolean) to authenticated;

-- Six contrôleurs, chacun son domaine. Des faits et des comptages seulement : aucun message privé n'est lu.
create or replace function public.membres_controles() returns table (profil_id uuid, agent text, code text, texte text, points int) language sql stable security definer set search_path to 'public' as $f$
  with m as (select p.id, p.role::text r, p.telephone, regexp_replace(coalesce(p.telephone, ''), '\D', '', 'g') tel from profils p where p.role::text <> 'fondateur')
  select m.id, 'ctrl-identite', 'meme_telephone', 'Même téléphone que ' || count(*) || ' autre(s) compte(s).', 15 from m join m b on b.id <> m.id and length(m.tel) >= 8 and right(b.tel, 9) = right(m.tel, 9) group by m.id
  union all select m.id, 'ctrl-identite', 'piece_refusee', 'Sa pièce d’identité a été refusée.', 20 from m where (select v.statut::text from verifications v where v.profil_id = m.id order by v.cree_le desc limit 1) = 'refusee'
  union all select c.vendeur_id, 'ctrl-ventes', 'colis_en_retard', count(*) || ' commande(s) acceptée(s) sans envoi depuis plus de 5 jours.', 10 from commandes c join m on m.id = c.vendeur_id where c.statut = 'acceptee' and c.modifie_le < now() - interval '5 days' group by c.vendeur_id
  union all select c.vendeur_id, 'ctrl-ventes', 'trop_de_refus', count(*) filter (where c.statut in ('refusee', 'annulee')) || ' commande(s) sur ' || count(*) || ' refusée(s) ou annulée(s) en 60 jours.', 10 from commandes c join m on m.id = c.vendeur_id where c.cree_le > now() - interval '60 days' group by c.vendeur_id
      having count(*) >= 5 and count(*) filter (where c.statut in ('refusee', 'annulee')) * 2 > count(*)
  union all select c.client_id, 'ctrl-ventes', 'commandes_abandonnees', count(*) || ' commande(s) annulée(s) en 60 jours.', 5 from commandes c join m on m.id = c.client_id where c.statut = 'annulee' and c.cree_le > now() - interval '60 days' group by c.client_id having count(*) >= 5
  union all select m.id, 'ctrl-signalements', 'signale', 'Signalé par ' || count(distinct s.auteur_id) || ' personne(s).', least(30, 10 * count(distinct s.auteur_id))::int from m join signalements s on (s.cible_profil = m.id or s.cible_produit in (select x.id from produits x where x.vendeur_id = m.id)) and s.auteur_id <> m.id and s.statut = 'ouvert' group by m.id
  union all select m.id, 'ctrl-messages', 'envois_en_masse', 'Même texte envoyé dans ' || x.n || ' conversations en 24 heures.', 15 from m join lateral (select count(distinct g.conversation_id) n from messages g where g.auteur_id = m.id and g.type = 'texte' and g.envoye_le > now() - interval '24 hours' and length(g.contenu) > 15 group by md5(lower(g.contenu)) order by 1 desc limit 1) x on x.n >= 6
  union all select a.vendeur_id, 'ctrl-avis', 'mauvais_avis', 'Note moyenne ' || replace(round(avg(a.note), 1)::text, '.', ',') || ' sur 5, d’après ' || count(*) || ' avis.', 10 from avis a join m on m.id = a.vendeur_id group by a.vendeur_id having count(*) >= 3 and avg(a.note) < 2.5
  union all select a.vendeur_id, 'ctrl-avis', 'avis_du_meme_telephone', 'Avis donné par un compte qui a le même téléphone.', 20 from avis a join m v on v.id = a.vendeur_id join m c on c.id = a.client_id and c.id <> v.id and length(c.tel) >= 8 and right(c.tel, 9) = right(v.tel, 9) group by a.vendeur_id
  union all select p.vendeur_id, 'ctrl-produits', 'fiches_en_double', 'Le même produit publié ' || max(p.n) || ' fois.', 5 from (select x.vendeur_id, lower(trim(x.titre)) t, count(*) n from produits x join m on m.id = x.vendeur_id where x.statut::text in ('publie', 'en_verification') group by 1, 2 having count(*) >= 3) p group by p.vendeur_id
  union all select p.vendeur_id, 'ctrl-produits', 'sans_photo', count(*) || ' produit(s) en ligne sans photo.', 5 from produits p join m on m.id = p.vendeur_id where p.statut::text = 'publie' and coalesce(cardinality(p.photos), 0) = 0 group by p.vendeur_id $f$;
revoke all on function public.membres_controles() from public, anon, authenticated;

-- Note = confiance prouvée moins les fautes que LE FONDATEUR a confirmées. Un doute ne retire jamais de points.
create or replace function public.membre_note(p uuid) returns int language sql stable security definer set search_path to 'public' as $f$
  select greatest(0, coalesce((confiance_calcul(p)->>'score')::int, 0) - coalesce((select sum(points)::int from membres_constats c where c.profil_id = p and c.statut = 'confirme' and c.decide_le > now() - interval '1 year'), 0)) $f$;
create or replace function public.membre_potentiel(p uuid) returns int language sql stable security definer set search_path to 'public' as $f$
  select least(100, 10 * least(3, (select count(*) from produits x where x.vendeur_id = p and x.statut::text = 'publie')) + 15 * least(2, (select count(*) from commandes c where (c.vendeur_id = p or c.client_id = p or c.livreur_id = p) and c.statut = 'livree'))
    + 10 * least(2, (select count(*) from profils i where i.invite_par = p)) + case when exists (select 1 from verifications v where v.profil_id = p and v.statut::text = 'validee') then 10 else 0 end
    + case when (select u.last_sign_in_at from auth.users u where u.id = p) > now() - interval '7 days' then 10 else 0 end)::int $f$;
revoke all on function public.membre_note(uuid), public.membre_potentiel(uuid) from public, anon, authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('ctrl-identite', 'Contrôleur d’identité', 'Vérifier qui est qui', 'Compare les téléphones et les pièces d’identité des comptes.', array['Suspendre un compte', 'Retirer des points', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 71, 'Contrôle'),
  ('ctrl-ventes', 'Contrôleur des ventes', 'Suivre les commandes de chacun', 'Repère les colis en retard et les annulations répétées.', array['Suspendre un compte', 'Retirer des points', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 72, 'Contrôle'),
  ('ctrl-signalements', 'Contrôleur des signalements', 'Compter les plaintes', 'Rassemble les signalements des membres, sans compter deux fois la même personne.', array['Suspendre un compte', 'Retirer des points', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 73, 'Contrôle'),
  ('ctrl-messages', 'Contrôleur des envois', 'Repérer les envois en masse', 'Compte les textes identiques envoyés à beaucoup de gens. Ne montre jamais un message.', array['Suspendre un compte', 'Montrer un message privé', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 74, 'Contrôle'),
  ('ctrl-avis', 'Contrôleur des avis', 'Vérifier les avis', 'Repère les mauvaises notes et les avis donnés par le vendeur lui-même.', array['Suspendre un compte', 'Effacer un avis', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 75, 'Contrôle'),
  ('ctrl-produits', 'Contrôleur des fiches', 'Vérifier les produits de chacun', 'Repère les fiches en double et les produits sans photo.', array['Suspendre un compte', 'Retirer un produit', 'Écrire à une personne'], 1, 'base', 'toutes les 15 minutes', 76, 'Contrôle')
  on conflict (code) do nothing;

create or replace function public.agent_membres() returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int; c record; nb_m int;
begin
  perform pg_advisory_xact_lock(778130);
  if agents_arretes() then return 0; end if;
  with v as (insert into membres_constats as k (profil_id, agent, code, texte, points) select x.profil_id, x.agent, x.code, x.texte, x.points from membres_controles() x
    on conflict (profil_id, code) do update set texte = excluded.texte, revu_le = now(), points = case when k.statut = 'a_verifier' then excluded.points else k.points end returning (xmax = 0) nouveau)
  select count(*) filter (where nouveau) into n from v;
  delete from membres_constats where (statut = 'a_verifier' and revu_le < now() - interval '1 hour') or (statut <> 'a_verifier' and decide_le < now() - interval '1 year');
  insert into membres_notes (profil_id, note, potentiel) select p.id, membre_note(p.id), membre_potentiel(p.id) from profils p where p.role::text <> 'fondateur'
    on conflict (profil_id, jour) do update set note = excluded.note, potentiel = excluded.potentiel;
  delete from membres_notes where jour < current_date - 365;
  if n > 0 then perform notifier_fondateurs('detecteur', n || ' point(s) à vérifier chez vos membres', 'Les contrôleurs ont trouvé quelque chose. Rien n’est bloqué : vous décidez.', '#prive/r-surveillance-des-membres'); end if;
  select count(*) into nb_m from profils where role::text <> 'fondateur';
  for c in select p.code, count(k.id) filter (where k.statut = 'a_verifier') q from prive_postes p left join membres_constats k on k.agent = p.code where p.code like 'ctrl-%' group by p.code loop
    perform agent_passage(c.code, nb_m || ' membre(s) contrôlé(s) · ' || c.q || ' à vérifier'); end loop;
  return n;
end $f$;
revoke all on function public.agent_membres() from public, anon, authenticated;

create or replace function public.membres_surveillance() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'installes', (select count(distinct a.profil_id) from membres_appareils a join profils p on p.id = a.profil_id and p.role::text <> 'fondateur' where a.installee),
    'appareils', (select coalesce(jsonb_object_agg(genre, n), '{}') from (select a.genre, count(*) n from membres_appareils a join profils p on p.id = a.profil_id and p.role::text <> 'fondateur' where a.installee group by 1) z),
    'agents', (select coalesce(jsonb_agg(jsonb_build_object('nom', q.nom, 'mission', q.mission, 'resultat', a.resultat, 'passage', a.dernier_passage) order by q.ordre), '[]') from prive_postes q left join prive_agents a on a.nom = q.nom where q.code like 'ctrl-%'),
    'membres', (select coalesce(jsonb_agg(x order by (x->>'doutes')::int desc, (x->>'note')::int), '[]') from (select jsonb_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), nullif(p.nom, ''), 'Sans nom'), 'metier', case when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte else p.role::text end,
      'pays', p.pays, 'statut', p.statut, 'inscrit', p.cree_le, 'vu', greatest((select u.last_sign_in_at from auth.users u where u.id = p.id), (select max(a.vu_le) from membres_appareils a where a.profil_id = p.id)), 'installee', (select bool_or(a.installee) from membres_appareils a where a.profil_id = p.id),
      'note', membre_note(p.id), 'avant', (select h.note from membres_notes h where h.profil_id = p.id and h.jour < current_date order by h.jour desc limit 1), 'potentiel', membre_potentiel(p.id), 'raisons', confiance_calcul(p.id) - 'score' - 'niveau',
      'produits', (select count(*) from produits z where z.vendeur_id = p.id and z.statut::text = 'publie'), 'commandes', (select count(*) from commandes z where p.id in (z.vendeur_id, z.client_id, z.livreur_id)),
      'doutes', (select count(*) from membres_constats k where k.profil_id = p.id and k.statut = 'a_verifier'),
      'constats', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'agent', q.nom, 'texte', k.texte, 'points', k.points, 'statut', k.statut, 'le', k.vu_le) order by k.vu_le desc), '[]') from membres_constats k join prive_postes q on q.code = k.agent where k.profil_id = p.id and k.statut <> 'ecarte')) x
      from profils p where p.role::text <> 'fondateur') t));
end $f$;
create or replace function public.membre_decider(p_id bigint, p_faute boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare k membres_constats; qui text;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_faute is null then raise exception 'Choix inconnu'; end if;
  update membres_constats set statut = case when p_faute then 'confirme' else 'ecarte' end, decide_le = now() where id = p_id returning * into k;
  if k.id is null then raise exception 'Constat introuvable'; end if;
  select coalesce(nullif(entreprise, ''), nom) into qui from profils where id = k.profil_id;
  insert into membres_notes (profil_id, note, potentiel) values (k.profil_id, membre_note(k.profil_id), membre_potentiel(k.profil_id)) on conflict (profil_id, jour) do update set note = excluded.note;
  insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (auth.uid(), 'Fondateur', case when p_faute then 'Faute confirmée' else 'Doute écarté' end, qui, k.texte, case when p_faute then '−' || k.points || ' points' else 'aucun point retiré' end);
end $f$;
revoke all on function public.membres_surveillance(), public.membre_decider(bigint, boolean) from public, anon;
grant execute on function public.membres_surveillance(), public.membre_decider(bigint, boolean) to authenticated;
select cron.schedule('agent-membres', '12,27,42,57 * * * *', 'select public.agent_membres()');

-- ===== 3. L'école des agents : 200 élèves, 10 branches, 10 guides =====
create table if not exists public.ecole_branches (id smallint primary key, nom text not null, sujet text not null, guide int not null references public.agents_ia(id));
create table if not exists public.ecole_eleves (agent_id int primary key references public.agents_ia(id), branche smallint not null references public.ecole_branches(id), note smallint, serie smallint not null default 0, examens int not null default 0, lecons int not null default 0, pret_le timestamptz, pris_le timestamptz, dernier_le timestamptz);
create table if not exists public.ecole_lecons (id bigint generated always as identity primary key, branche smallint not null references public.ecole_branches(id), titre text not null, contenu text not null, source text not null, academie_id uuid, cree_le timestamptz not null default now(), unique (academie_id, branche));
create table if not exists public.ecole_vues (academie_id uuid primary key, pris_le timestamptz not null default now(), utile boolean);
create table if not exists public.ecole_questions (id bigint generated always as identity primary key, lecon_id bigint not null references public.ecole_lecons(id) on delete cascade, enonce text not null, reponse boolean not null, pourquoi text);
create table if not exists public.ecole_memoire (eleve int not null references public.ecole_eleves(agent_id), lecon_id bigint not null references public.ecole_lecons(id) on delete cascade, note text not null, cree_le timestamptz not null default now(), primary key (eleve, lecon_id));
create table if not exists public.ecole_examens (id bigint generated always as identity primary key, eleve int not null references public.ecole_eleves(agent_id), questions bigint[] not null, bonnes smallint, total smallint not null, cree_le timestamptz not null default now(), rendu_le timestamptz);
do $x$ declare t text; begin foreach t in array array['ecole_branches','ecole_eleves','ecole_lecons','ecole_vues','ecole_questions','ecole_memoire','ecole_examens'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t); end loop; end $x$;
create index if not exists ecole_examens_eleve on public.ecole_examens (eleve, id desc);
create index if not exists ecole_questions_lecon on public.ecole_questions (lecon_id);

insert into public.ecole_branches (id, nom, sujet, guide) values
  (1, 'Service client', 'répondre aux clients, délais, retours, réclamations', 20), (2, 'Finances', 'marge, prix, commission, coûts, rentabilité', 19),
  (3, 'Textes et vidéos', 'écrire une annonce, une vidéo courte, une légende', 17), (4, 'Fiches produits', 'titre, photo, description et prix d’un produit', 14),
  (5, 'Fournisseurs', 'trouver, vérifier et contacter un fournisseur', 48), (6, 'Vendre sur les marketplaces', 'règles et méthodes des places de marché', 26),
  (7, 'Problèmes et solutions', 'comprendre un problème réel du commerce et sa solution', 46), (8, 'Trouver des acheteurs', 'repérer une demande et y répondre', 15),
  (9, 'Réseaux sociaux', 'publier utile, régulier et permis sur les réseaux', 49), (10, 'Occasions de revenus', 'transformer une occasion en valeur réelle', 27) on conflict do nothing;
insert into public.ecole_eleves (agent_id, branche)
  select id, ((rn - 1) / 20 + 1)::smallint from (select id, row_number() over (order by array_position(array['client', 'finance', 'contenu', 'ecommerce', 'marketing'], dept), id) rn from public.agents_ia where statut = 'reserve' and niveau = 3) z where rn <= 200
  on conflict do nothing;

create or replace function public.ecole_niveau(e public.ecole_eleves) returns text language sql immutable set search_path to '' as $f$
  select case when e.pret_le is not null then 'Prêt' when e.serie >= 1 then 'Confirmé' when e.examens > 0 then 'Élève' else 'Recrue' end $f$;

-- Le programme de l'école demande du travail : une leçon à préparer, sinon un élève à faire travailler
create or replace function public.ecole_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a prive_academie; e ecole_eleves; l ecole_lecons; q bigint[]; x bigint;
begin
  if agents_arretes() then return jsonb_build_object('genre', 'repos'); end if;
  perform pg_advisory_xact_lock(778131);
  delete from ecole_vues where utile is null and pris_le < now() - interval '3 hours';
  select s.* into a from prive_academie s where not exists (select 1 from ecole_vues v where v.academie_id = s.id) and length(s.contenu) >= 200 and s.theme not in ('Rapport du marché', 'Faiblesses et erreurs')
    order by array_position(array['Méthode des plateformes', 'Problèmes réels et solutions', 'Ce que les agents apprennent', 'Gagner des revenus'], s.theme) nulls last, s.cree_le desc limit 1;
  if a.id is not null and (select count(*) from ecole_vues where pris_le > now() - interval '20 hours') < 30 then
    insert into ecole_vues (academie_id) values (a.id);
    return jsonb_build_object('genre', 'lecon', 'id', a.id, 'titre', a.titre, 'contenu', left(a.contenu, 5000), 'source', coalesce(a.source, a.auteur), 'branches', (select jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'sujet', sujet) order by id) from ecole_branches));
  end if;
  select s.* into e from ecole_eleves s where (s.dernier_le is null or s.dernier_le < now() - interval '20 hours') and (s.pris_le is null or s.pris_le < now() - interval '1 hour')
    and exists (select 1 from ecole_lecons c join ecole_questions k on k.lecon_id = c.id where c.branche = s.branche) order by s.dernier_le nulls first, s.agent_id limit 1 for update skip locked;
  if e.agent_id is null then return jsonb_build_object('genre', 'fini'); end if;
  update ecole_eleves set pris_le = now() where agent_id = e.agent_id;
  select c.* into l from ecole_lecons c where c.branche = e.branche and exists (select 1 from ecole_questions k where k.lecon_id = c.id) and not exists (select 1 from ecole_memoire m where m.eleve = e.agent_id and m.lecon_id = c.id) order by random() limit 1;
  select array_agg(z.id) into q from (select k.id from ecole_questions k join ecole_lecons c on c.id = k.lecon_id where c.branche = e.branche order by random() limit 10) z;
  update ecole_examens set rendu_le = now(), bonnes = null where eleve = e.agent_id and rendu_le is null;
  insert into ecole_examens (eleve, questions, total) values (e.agent_id, q, cardinality(q)) returning id into x;
  return jsonb_build_object('genre', 'eleve', 'eleve', e.agent_id, 'examen', x, 'branche', (select nom from ecole_branches where id = e.branche),
    'lecon', case when l.id is not null then jsonb_build_object('id', l.id, 'titre', l.titre, 'contenu', l.contenu) end,
    'memoire', (select coalesce(jsonb_agg(m.note order by m.cree_le desc), '[]') from (select note, cree_le from ecole_memoire where eleve = e.agent_id order by cree_le desc limit 25) m),
    'questions', (select jsonb_agg(jsonb_build_object('id', k.id, 'enonce', k.enonce) order by array_position(q, k.id)) from ecole_questions k where k.id = any (q)));
end $f$;

create or replace function public.ecole_rendre_lecon(p_id uuid, p_utile boolean, p_branches int[], p_titre text, p_contenu text, p_questions jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$
declare a prive_academie; b int; l bigint; n int := 0; v int; f int;
begin
  select * into a from prive_academie where id = p_id; if a.id is null or not exists (select 1 from ecole_vues where academie_id = p_id and utile is null) then raise exception 'Leçon non attendue'; end if;
  select count(*) filter (where (k->>'reponse')::boolean), count(*) filter (where not (k->>'reponse')::boolean) into v, f from jsonb_array_elements(coalesce(p_questions, '[]')) k;
  if not coalesce(p_utile, false) or v < 1 or f < 1 or v + f < 3 or v + f > 8 or length(coalesce(p_contenu, '')) not between 80 and 1500 then update ecole_vues set utile = false where academie_id = p_id; return 0; end if;
  foreach b in array p_branches[1:2] loop
    if not exists (select 1 from ecole_branches where id = b) then continue; end if;
    insert into ecole_lecons (branche, titre, contenu, source, academie_id) values (b, left(p_titre, 160), p_contenu, left(coalesce(nullif(a.source, ''), a.auteur, 'Académie MAKCISS'), 200), p_id) on conflict do nothing returning id into l;
    if l is null then continue; end if; n := n + 1;
    insert into ecole_questions (lecon_id, enonce, reponse, pourquoi) select l, left(k->>'enonce', 300), (k->>'reponse')::boolean, left(k->>'pourquoi', 300) from jsonb_array_elements(p_questions) k where length(k->>'enonce') >= 12;
  end loop;
  update ecole_vues set utile = n > 0 where academie_id = p_id; return n;
end $f$;

-- La note est calculée ici, jamais par l'élève
create or replace function public.ecole_rendre_eleve(p_examen bigint, p_lecon bigint, p_note text, p_reponses jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare x ecole_examens; e ecole_eleves; ok int; pc int; apprise boolean := false;
begin
  select * into x from ecole_examens where id = p_examen and rendu_le is null for update; if x.id is null then raise exception 'Examen non attendu'; end if;
  select count(*) into ok from ecole_questions k where k.id = any (x.questions) and p_reponses->>(k.id::text) = case when k.reponse then 'vrai' else 'faux' end;
  pc := round(100.0 * ok / x.total);
  update ecole_examens set bonnes = ok, rendu_le = now() where id = x.id;
  if p_lecon is not null and length(coalesce(trim(p_note), '')) >= 20 then
    insert into ecole_memoire (eleve, lecon_id, note) select x.eleve, c.id, left(trim(p_note), 500) from ecole_lecons c join ecole_eleves s on s.agent_id = x.eleve and s.branche = c.branche where c.id = p_lecon on conflict do nothing; apprise := found; end if;
  update ecole_eleves set note = pc, examens = examens + 1, lecons = lecons + apprise::int, serie = case when pc >= 80 and x.total >= 10 then serie + 1 else 0 end, dernier_le = now(), pris_le = null,
    pret_le = case when pc >= 80 and x.total >= 10 and serie >= 2 then coalesce(pret_le, now()) when pc < 60 then null else pret_le end where agent_id = x.eleve returning * into e;
  if e.pret_le = now() then perform notifier_fondateurs('agents', 'Un élève est prêt', 'L’élève n° ' || e.agent_id || ' a réussi trois examens de suite. Il attend votre décision.', '#prive/r-ecole-des-agents'); end if;
  return jsonb_build_object('note', pc, 'niveau', ecole_niveau(e));
end $f$;
revoke all on function public.ecole_niveau(public.ecole_eleves), public.ecole_prendre(), public.ecole_rendre_lecon(uuid, boolean, int[], text, text, jsonb), public.ecole_rendre_eleve(bigint, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.ecole_prendre(), public.ecole_rendre_lecon(uuid, boolean, int[], text, text, jsonb), public.ecole_rendre_eleve(bigint, bigint, text, jsonb) to service_role;

create or replace function public.ecole_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('eleves', (select count(*) from ecole_eleves), 'reserve', (select count(*) from agents_ia a where a.statut = 'reserve' and not exists (select 1 from ecole_eleves e where e.agent_id = a.id)),
    'moyenne', (select round(avg(note)) from ecole_eleves where note is not null), 'lecons', (select count(*) from ecole_lecons), 'examens', (select count(*) from ecole_examens where bonnes is not null),
    'jour', (select count(*) from ecole_examens where bonnes is not null and rendu_le > now() - interval '24 hours'), 'dernier', (select max(rendu_le) from ecole_examens where bonnes is not null),
    'niveaux', (select coalesce(jsonb_object_agg(n, c), '{}') from (select ecole_niveau(e) n, count(*) c from ecole_eleves e group by 1) z),
    'progres', (select coalesce(jsonb_agg(jsonb_build_object('jour', j, 'note', m) order by j), '[]') from (select rendu_le::date j, round(avg(100.0 * bonnes / total)) m from ecole_examens where bonnes is not null and rendu_le > now() - interval '30 days' group by 1) z),
    'branches', (select jsonb_agg(jsonb_build_object('id', b.id, 'nom', b.nom, 'sujet', b.sujet, 'guide', split_part(g.nom, ' · ', 1) || ' · n° ' || g.id, 'lecons', (select count(*) from ecole_lecons l where l.branche = b.id), 'eleves', (select count(*) from ecole_eleves e where e.branche = b.id),
      'prets', (select count(*) from ecole_eleves e where e.branche = b.id and e.pret_le is not null), 'note', (select round(avg(e.note)) from ecole_eleves e where e.branche = b.id)) order by b.id) from ecole_branches b join agents_ia g on g.id = b.guide));
end $f$;
create or replace function public.ecole_branche(p_id int) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('eleves', (select coalesce(jsonb_agg(jsonb_build_object('id', e.agent_id, 'niveau', ecole_niveau(e), 'note', e.note, 'examens', e.examens, 'lecons', e.lecons, 'dernier', e.dernier_le,
      'memoire', (select m.note from ecole_memoire m where m.eleve = e.agent_id order by m.cree_le desc limit 1)) order by e.note desc nulls last, e.agent_id), '[]') from ecole_eleves e where e.branche = p_id),
    'lecons', (select coalesce(jsonb_agg(jsonb_build_object('titre', l.titre, 'contenu', l.contenu, 'source', l.source, 'questions', (select jsonb_agg(jsonb_build_object('enonce', q.enonce, 'reponse', q.reponse, 'pourquoi', q.pourquoi)) from ecole_questions q where q.lecon_id = l.id)) order by l.id desc), '[]') from (select * from ecole_lecons where branche = p_id order by id desc limit 20) l));
end $f$;
revoke all on function public.ecole_tableau(), public.ecole_branche(int) from public, anon;
grant execute on function public.ecole_tableau(), public.ecole_branche(int) to authenticated;

-- ===== 4. Les règles : chacun les accepte avant d'entrer ; on garde la version et la date =====
create table if not exists public.regles_acceptees (profil_id uuid not null references public.profils(id) on delete cascade, version text not null, metier text not null, accepte_le timestamptz not null default now(), primary key (profil_id, version));
alter table public.regles_acceptees enable row level security;
revoke all on public.regles_acceptees from public, anon, authenticated;
create or replace function public.regles_version() returns text language sql immutable set search_path to '' as $f$ select '2026-12-25'::text $f$;
create or replace function public.mes_regles() returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('version', public.regles_version(), 'accepte_le', (select r.accepte_le from public.regles_acceptees r where r.profil_id = auth.uid() and r.version = public.regles_version())) $f$;
create or replace function public.regles_accepter(p_version text, p_lu boolean) returns timestamptz language plpgsql security definer set search_path to '' as $f$
declare d timestamptz;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_version is distinct from public.regles_version() then raise exception 'Les règles ont changé, rechargez la page'; end if;
  if p_lu is not true then raise exception 'Cochez la case pour accepter les règles'; end if;
  insert into public.regles_acceptees (profil_id, version, metier) select p.id, p_version, case when p.type_compte in ('fournisseur', 'usine', 'partenaire') then p.type_compte else p.role::text end from public.profils p where p.id = auth.uid() on conflict do nothing;
  select accepte_le into d from public.regles_acceptees where profil_id = auth.uid() and version = p_version; return d;
end $f$;
revoke all on function public.regles_version(), public.mes_regles(), public.regles_accepter(text, boolean) from public, anon;
grant execute on function public.mes_regles(), public.regles_accepter(text, boolean) to authenticated;
