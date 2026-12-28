-- Réseaux d'IA : le fondateur lance un agent, crée un réseau d'agents, le met en pause. Un conducteur passe chaque minute et fait travailler les agents l'un après l'autre.
-- Vendeur de vidéos : choisit chaque jour de vrais commerces et prépare les messages. Rien ne part sans le fondateur, sauf s'il allume lui-même l'envoi automatique (éteint au départ).
create table if not exists public.reseaux_ia (id bigint generated always as identity primary key, nom text not null, objectif text not null, agents text[] not null, rythme text not null default 'jour' check (rythme in ('4heures', 'jour', 'semaine', 'main')), actif boolean not null default true, archive boolean not null default false, passage timestamptz, resultat text, cree_le timestamptz not null default now());
create unique index if not exists reseaux_ia_nom on public.reseaux_ia (lower(nom)) where not archive;
create table if not exists public.lancements_ia (id bigint generated always as identity primary key, code text not null, nom text not null, reseau bigint references public.reseaux_ia(id), rang int not null default 1, tour timestamptz not null default now(), demande_le timestamptz not null default now(), parti_le timestamptz, fini_le timestamptz, etat text not null default 'attente' check (etat in ('attente', 'parti', 'fini', 'echec', 'saute')), resultat text);
create index if not exists lancements_ia_ouverts on public.lancements_ia (reseau, rang) where fini_le is null;
create index if not exists lancements_ia_recents on public.lancements_ia (demande_le desc);
alter table public.reseaux_ia enable row level security; alter table public.lancements_ia enable row level security;
revoke all on public.reseaux_ia, public.lancements_ia from public, anon, authenticated;

-- Seule une tâche déjà prévue par le planificateur, sans argument, peut être lancée à la main
create or replace function public.lancement_commande(p_code text) returns text language sql stable security definer set search_path to 'public' as $f$
  select j.command from cron.job j where j.jobname = poste_tache(p_code) and j.active and p_code <> 'conducteur' and j.command ~ '^\s*select public\.[a-z_]+\(\)( from generate_series\(1, \d\))?;?\s*$' $f$;

create or replace function public.conduire_reseaux() returns int language plpgsql security definer set search_path to 'public' as $f$
declare r record; c text; n int := 0; bon boolean; dit text; g prive_agents; x reseaux_ia; begin
  if agents_arretes() then perform agent_passage('conducteur', 'Repos décidé par le fondateur'); return 0; end if;
  -- 1. Le résultat de ceux qui sont partis : un agent qui appelle un service extérieur répond quelques secondes plus tard
  for r in select * from lancements_ia where etat = 'parti' for update skip locked loop
    select * into g from prive_agents where nom = r.nom;
    if g.dernier_passage >= r.parti_le then update lancements_ia set etat = case when g.statut = 'ok' then 'fini' else 'echec' end, fini_le = now(), resultat = left(g.resultat, 300) where id = r.id;
    elsif r.parti_le < now() - interval '6 minutes' then update lancements_ia set etat = 'fini', fini_le = now(), resultat = 'Il est passé, sans rien de nouveau à dire' where id = r.id; else continue; end if;
    if r.reseau is not null then select l.nom into dit from lancements_ia l where l.reseau = r.reseau and l.tour = r.tour and l.rang > r.rang order by l.rang limit 1;
      if dit is not null then perform chaine_dire(r.nom, dit, (select resultat from lancements_ia where id = r.id)); end if; end if;
  end loop;
  -- 2. Les réseaux dont l'heure est venue
  for x in select * from reseaux_ia v where v.actif and not v.archive and v.rythme <> 'main' and (v.passage is null or v.passage < now() - case v.rythme when '4heures' then interval '4 hours' when 'semaine' then interval '7 days' else interval '1 day' end) and not exists (select 1 from lancements_ia l where l.reseau = v.id and l.fini_le is null) loop perform reseau_partir(x.id); end loop;
  -- 3. Trois départs par minute au plus, et dans un réseau chacun attend le précédent
  for r in select * from lancements_ia l where l.etat = 'attente' and not exists (select 1 from lancements_ia p where p.reseau = l.reseau and p.tour = l.tour and p.rang < l.rang and p.fini_le is null) order by l.id limit 3 for update skip locked loop
    c := lancement_commande(r.code);
    if c is null then update lancements_ia set etat = 'saute', fini_le = now(), resultat = 'Agent en pause : son tour est passé' where id = r.id; continue; end if;
    bon := true; dit := null; begin execute c; exception when others then bon := false; dit := left(sqlerrm, 200); end;
    update lancements_ia set parti_le = now(), etat = case when bon then 'parti' else 'echec' end, fini_le = case when bon then null else now() end, resultat = dit where id = r.id; n := n + 1;
  end loop;
  -- 4. Un tour complet donne le résultat du réseau
  update reseaux_ia v set resultat = left(t.dit, 600) from (select l.reseau, l.tour, string_agg(l.nom || ' : ' || coalesce(l.resultat, 'rien'), ' · ' order by l.rang) dit from lancements_ia l group by 1, 2 having bool_and(l.fini_le is not null)) t where t.reseau = v.id and t.tour = v.passage and v.resultat is null;
  perform agent_passage('conducteur', (select count(*) from reseaux_ia where actif and not archive) || ' réseau(x) en marche · ' || (select count(*) from lancements_ia where parti_le > now() - interval '24 hours') || ' agent(s) lancé(s) en 24 heures'); return n; end $f$;

create or replace function public.reseau_partir(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $f$ declare t timestamptz := clock_timestamp(); begin
  update reseaux_ia set passage = t, resultat = null where id = p_id;
  insert into lancements_ia (code, nom, reseau, rang, tour) select p.code, p.nom, p_id, a.rang, t from reseaux_ia v, unnest(v.agents) with ordinality a(code, rang) join prive_postes p on p.code = a.code where v.id = p_id; end $f$;

create or replace function public.reseaux_lire() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('arret', agents_arretes(), 'messages', (select count(*) from prospects_partenaires where offre = 'video' and statut = 'brouillon'),
    'agents', (select coalesce(jsonb_agg(jsonb_build_object('code', p.code, 'nom', p.nom) order by p.nom), '[]') from prive_postes p where lancement_commande(p.code) is not null),
    'reseaux', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('etapes', (select coalesce(jsonb_agg(jsonb_build_object('nom', p.nom, 'etat', l.etat, 'resultat', l.resultat) order by a.rang), '[]') from unnest(v.agents) with ordinality a(code, rang) join prive_postes p on p.code = a.code left join lancements_ia l on l.reseau = v.id and l.tour = v.passage and l.rang = a.rang)) order by v.id), '[]') from reseaux_ia v where not v.archive),
    'lancements', (select coalesce(jsonb_agg(to_jsonb(z)), '[]') from (select l.nom, l.etat, l.resultat, l.demande_le from lancements_ia l where l.reseau is null and l.demande_le > now() - interval '24 hours' order by l.id desc limit 40) z)); end $f$;

create or replace function public.agent_lancer(p_nom text) returns text language plpgsql security definer set search_path to 'public' as $f$ declare k text; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if agents_arretes() then raise exception 'Les agents sont à l’arrêt : remettez-les d’abord au travail'; end if;
  select code into k from prive_postes where nom = p_nom; if k is null or lancement_commande(k) is null then raise exception 'Cet agent ne se lance pas à la main'; end if;
  perform pg_advisory_xact_lock(hashtext('lancer-' || k));
  if exists (select 1 from lancements_ia where code = k and (fini_le is null or parti_le > now() - interval '2 minutes')) then raise exception 'Il vient de partir : attendez deux minutes'; end if;
  insert into lancements_ia (code, nom) values (k, p_nom); perform tracer('Fondateur', 'agent lancé', p_nom, null); return 'ok'; end $f$;

create or replace function public.reseau_creer(p_nom text, p_objectif text, p_agents text[], p_rythme text) returns bigint language plpgsql security definer set search_path to 'public' as $f$ declare i bigint; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if length(trim(coalesce(p_nom, ''))) not between 3 and 40 then raise exception 'Donnez un nom de 3 à 40 lettres'; end if;
  if length(trim(coalesce(p_objectif, ''))) not between 5 and 200 then raise exception 'Dites en une phrase ce que le réseau doit faire'; end if;
  if p_rythme is null or p_rythme not in ('4heures', 'jour', 'semaine', 'main') then raise exception 'Rythme inconnu'; end if;
  if coalesce(cardinality(p_agents), 0) not between 2 and 8 then raise exception 'Choisissez entre 2 et 8 agents'; end if;
  if (select count(distinct a) from unnest(p_agents) a) <> cardinality(p_agents) then raise exception 'Le même agent est choisi deux fois'; end if;
  if exists (select 1 from unnest(p_agents) a where lancement_commande(a) is null) then raise exception 'Un des agents ne se lance pas à la main'; end if;
  perform pg_advisory_xact_lock(hashtext('reseaux_ia'));
  if (select count(*) from reseaux_ia where not archive) >= 12 then raise exception 'Douze réseaux au plus : retirez-en un d’abord'; end if;
  if exists (select 1 from reseaux_ia where not archive and lower(nom) = lower(trim(p_nom))) then raise exception 'Un réseau porte déjà ce nom'; end if;
  insert into reseaux_ia (nom, objectif, agents, rythme) values (trim(p_nom), trim(p_objectif), p_agents, p_rythme) returning id into i;
  if not agents_arretes() then perform reseau_partir(i); end if; perform tracer('Fondateur', 'réseau d’agents créé', trim(p_nom), trim(p_objectif)); return i; end $f$;

create or replace function public.reseau_commander(p_id bigint, p_action text) returns text language plpgsql security definer set search_path to 'public' as $f$ declare v reseaux_ia; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into v from reseaux_ia where id = p_id and not archive for update; if v.id is null then raise exception 'Réseau introuvable'; end if;
  if p_action = 'lancer' then if agents_arretes() then raise exception 'Les agents sont à l’arrêt : remettez-les d’abord au travail'; end if;
    if exists (select 1 from lancements_ia where reseau = p_id and fini_le is null) then raise exception 'Ce réseau travaille déjà'; end if; perform reseau_partir(p_id);
  elsif p_action in ('pause', 'activer') then update reseaux_ia set actif = p_action = 'activer' where id = p_id;
  elsif p_action = 'retirer' then update reseaux_ia set archive = true, actif = false where id = p_id; else raise exception 'Action inconnue'; end if;
  if p_action in ('pause', 'retirer') then update lancements_ia set etat = 'saute', fini_le = now(), resultat = 'Arrêté par le fondateur' where reseau = p_id and etat = 'attente'; end if;
  perform tracer('Fondateur', 'réseau d’agents : ' || p_action, v.nom, null); return 'ok'; end $f$;

-- Le Vendeur de vidéos. L'ancien texte d'un commerce est gardé dans brouillon_avant : rien n'est perdu.
alter table public.prospects_partenaires add column if not exists offre text not null default 'partenaire' check (offre in ('partenaire', 'video')), add column if not exists brouillon_avant jsonb;

create or replace function public.video_idee(p text) returns text language sql immutable set search_path to 'public' as $f$ select case
  when p in ('bar', 'café', 'thé') then 'la salle, puis cinq choses de la carte' when p = 'beaute' or p in ('beauté', 'cosmétiques') then 'le salon, avant et après, avec vos photos' when p in ('mode', 'mode et vêtements', 'chaussures') then 'cinq nouveautés, portées ou en vitrine'
  when p in ('fromages', 'chocolat', 'épicerie fine', 'alimentation', 'produits de la ferme') then 'cinq produits de la maison et la vitrine' when p in ('bijoux', 'artisanat', 'mercerie', 'tissus', 'montres') then 'cinq pièces et le travail fait à la main' when p in ('reparation', 'vélos', 'motos') then 'une réparation, avant et après'
  when p in ('instruments de musique', 'hi-fi') then 'l’atelier et cinq instruments' when p in ('jouets', 'cadeaux', 'décoration', 'maison', 'meubles', 'luminaires', 'seconde main', 'papeterie', 'cuisine') then 'cinq idées à voir dans votre magasin' else 'le magasin et cinq articles' end $f$;

create or replace function public.agent_vendeur_videos() returns int language plpgsql security definer set search_path to 'public' as $f$
declare p record; v int := 0; m int := 0; e int := 0; i int; auto boolean := coalesce((select valeur from prive_config where cle = 'video_envoi_auto'), 'non') = 'oui'; begin
  if agents_arretes() then perform agent_passage('vendeur_videos', 'Repos décidé par le fondateur'); return 0; end if;
  -- Les visites : trois vrais commerces de Jerez par jour, avec une adresse, jamais deux fois le même, et pas plus de 30 en attente
  i := least(3, 30 - (select count(*) from video_pistes where statut = 'nouveau'));
  for p in select * from tournee_lieux t where t.statut in ('nouveau', 'interesse') and t.adresse is not null and length(t.nom) > 3 and i > 0
      and not exists (select 1 from video_pistes x where nom_simple(x.nom) like '%' || nom_simple(t.nom) || '%' or nom_simple(t.nom) like '%' || nom_simple(x.nom) || '%')
      order by array_position(array['beaute', 'mode', 'alimentation', 'bar', 'autre', 'reparation'], t.genre), t.trouve_le, t.osm limit greatest(i, 0) loop
    insert into video_pistes (nom, genre, adresse, idee, info, source, ordre) values (p.nom, case p.genre when 'beaute' then 'Coiffure et beauté' when 'bar' then 'Bar ou café' when 'alimentation' then 'Alimentation' when 'mode' then 'Habits et mode' when 'reparation' then 'Réparation et matériel' else 'Commerce' end, p.adresse,
      case p.genre when 'beaute' then 'Le salon, avant et après, avec ses photos' when 'bar' then 'La salle, puis cinq choses de la carte' when 'alimentation' then 'Cinq produits de la maison et la vitrine' when 'mode' then 'Cinq nouveautés, portées ou en vitrine' when 'reparation' then 'Une réparation, avant et après' else 'Le magasin et cinq articles' end,
      'Trouvé sur la carte de la ville par l’agent. Vérifiez qu’il est ouvert', 'openstreetmap.org', 200) on conflict (nom) do nothing; if found then v := v + 1; end if;
  end loop;
  -- Les messages : seulement là où un premier email à une entreprise est permis, à une adresse publiée, jamais à quelqu'un déjà contacté ou qui a dit non
  i := least(5, 10 - (select count(*) from prospects_partenaires where offre = 'video' and statut = 'brouillon'));
  for p in select * from prospects_partenaires q where q.type = 'commerce' and q.canal = 'email' and q.offre = 'partenaire' and q.statut = 'brouillon' and q.envoye_le is null and (q.pays in ('FR', 'LU') or (q.pays = 'BE' and q.ville = 'Bruxelles')) and coalesce((q.diagnostic->>'score')::int, 0) >= 60 and i > 0
      and q.secteur in ('beauté', 'cosmétiques', 'mode et vêtements', 'chaussures', 'fromages', 'chocolat', 'épicerie fine', 'thé', 'café', 'produits de la ferme', 'bijoux', 'artisanat', 'mercerie', 'tissus', 'instruments de musique', 'jouets', 'cadeaux', 'décoration', 'maison', 'meubles', 'luminaires', 'seconde main', 'papeterie', 'cuisine', 'vélos', 'animalerie')
      and not exists (select 1 from prospects_partenaires o where o.id <> q.id and (lower(o.nom) = lower(q.nom) or (o.email = q.email and o.statut <> 'brouillon'))) and not exists (select 1 from prive_desinscriptions d where d.email = lower(q.email))
      order by (q.diagnostic->>'score')::int desc, q.trouve_le limit greatest(i, 0) loop
    update prospects_partenaires set offre = 'video', brouillon_avant = jsonb_build_object('objet', brouillon_objet, 'texte', brouillon_texte), brouillon_objet = 'Une vidéo pour votre commerce avec vos photos, 29 €',
      brouillon_texte = E'Bonjour,\n\nJe m’appelle Makan Cissoko. Je fais des vidéos courtes pour les commerces, avec leurs propres photos, de la musique et une voix créée par IA.\n\nPour ' || p.nom || ', je pense à ceci : ' || video_idee(p.secteur) || E'.\n\nVous envoyez cinq ou six photos. Vous recevez un devis avant de payer. Une vidéo coûte 29 €, avec une correction comprise.\n\nVoir un exemple et demander un devis : https://makcisscapital.com/video-pro.html\n\nVous pouvez aussi répondre à ce message.\n\nMakan Cissoko\nMAKCISS CAPITAL' where id = p.id; m := m + 1;
  end loop;
  -- L'envoi automatique : éteint tant que le fondateur ne l'a pas allumé. L'Envoyeur garde ses horaires et ses limites.
  if auto then for p in select id from prospects_partenaires where offre = 'video' and statut = 'brouillon' order by maj_le limit greatest(0, 3 - (select count(*) from prospects_partenaires where offre = 'video' and valide_le > now() - interval '20 hours')) loop
    begin update prospects_partenaires set statut = 'valide' where id = p.id; e := e + 1; exception when others then null; end; end loop; end if;
  if v > 0 then perform chaine_dire('Vendeur de vidéos', 'Agent Tournée', v || ' commerce(s) de plus à visiter pour une vidéo'); end if;
  if e > 0 then perform chaine_dire('Vendeur de vidéos', 'Envoyeur d’invitations', e || ' message(s) vidéo à envoyer'); end if;
  perform agent_passage('vendeur_videos', v || ' commerce(s) ajouté(s) à visiter · ' || m || ' message(s) écrit(s) · ' || case when auto then e || ' donné(s) à l’Envoyeur' else (select count(*) from prospects_partenaires where offre = 'video' and statut = 'brouillon') || ' attendent votre accord' end); return v + m + e; end $f$;

create or replace function public.video_messages_liste() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('auto', coalesce((select valeur from prive_config where cle = 'video_envoi_auto'), 'non') = 'oui', 'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'ville', ville, 'pays', pays, 'secteur', secteur, 'site', site, 'objet', brouillon_objet, 'texte', brouillon_texte, 'statut', statut, 'envoye_le', envoye_le, 'avis', reponse_avis) order by array_position(array['repondu', 'brouillon', 'valide', 'envoye'], statut), maj_le desc), '[]') from prospects_partenaires where offre = 'video')); end $f$;
create or replace function public.video_message_decider(p_id uuid, p_action text) returns text language plpgsql security definer set search_path to 'public' as $f$ declare n text; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action is null or p_action not in ('envoyer', 'ecarter', 'attendre') then raise exception 'Action inconnue'; end if;
  update prospects_partenaires set statut = case p_action when 'envoyer' then 'valide' when 'ecarter' then 'ecarte' else 'brouillon' end where id = p_id and offre = 'video' and envoye_le is null and statut in ('brouillon', 'valide', 'ecarte') returning nom into n;
  if n is null then raise exception 'Ce message est déjà parti'; end if; perform tracer('Fondateur', 'message vidéo : ' || p_action, n, null); return 'ok'; end $f$;
create or replace function public.video_envoi_regler(p_oui boolean) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; if p_oui is null then raise exception 'Choix inconnu'; end if;
  insert into prive_config (cle, valeur) values ('video_envoi_auto', case when p_oui then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur;
  perform tracer('Fondateur', 'envoi automatique des messages vidéo : ' || case when p_oui then 'allumé' else 'éteint' end, null, null); end $f$;

-- L'Envoyeur prend aussi les messages vidéo validés, avec les mêmes jours, heures, pays, limites et désinscriptions
create or replace function public.prospects_a_envoyer(p_max integer) returns jsonb language sql security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(x), '[]') from (
    select id, jeton, email, brouillon_objet as objet, brouillon_texte as texte from public.prospects_partenaires p
    where statut = 'valide' and type = 'commerce' and (catalogue_public or offre = 'video')
      and now() >= timestamptz '2026-12-28 09:00:00+01'
      and extract(isodow from now() at time zone 'Europe/Madrid') <= 5
      and extract(hour from now() at time zone 'Europe/Madrid') between 9 and 17
      and (offre = 'video' or brouillon_objet in ('Vous amener des clients, commission seulement sur les ventes', 'Bringing you customers: commission on sales only'))
      and public.envoi_libre('par-' || p.id) and email is not null and public.pays_email_auto(p.pays) and not exists (select 1 from public.prive_desinscriptions d where d.email = p.email)
    order by offre = 'video' desc, valide_le
    limit greatest(0, least(p_max, public.emails_place(), (public.quota_envoi()->>'partenaires')::int - (select count(*) from public.prospects_partenaires where canal = 'email' and envoye_le > now() - interval '24 hours'))::int)) x $f$;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('vendeur_videos', 'Vendeur de vidéos', 'Trouver des clients pour les vidéos', 'Choisit chaque jour de vrais commerces à visiter et écrit les messages pour vendre une vidéo.', array['Inventer un commerce', 'Écrire deux fois à la même personne', 'Envoyer sans l’accord du fondateur'], 1, 'base', 'chaque jour', 47, 'Ventes'),
  ('conducteur', 'Conducteur des réseaux', 'Faire travailler les réseaux d’agents', 'Lance les agents que vous demandez et fait avancer vos réseaux, un agent après l’autre.', array['Lancer un agent en pause', 'Passer l’arrêt d’urgence'], 1, 'base', 'chaque minute', 48, 'Direction') on conflict (code) do nothing;
create or replace function public.poste_tache(p text) returns text language sql stable security definer set search_path to 'public' as $f$ select j.jobname from cron.job j where j.jobname = case p when 'envoyeur' then 'envoyeur' when 'chercheur_contacts' then 'agent-contacts' when 'comprendre' then 'agent-analyste' when 'chef_radars' then 'agent-radars-vip' when 'brigadier' then 'agent-brigade' when 'apprentissage' then 'agent-apprendre' when 'chef_equipe' then 'agent-chef-equipe' when 'vendeur_videos' then 'agent-vendeur-videos' else 'agent-' || p end and p <> 'analyste' $f$;
insert into public.prive_config (cle, valeur) values ('video_envoi_auto', 'non') on conflict (cle) do nothing;
select cron.schedule('agent-vendeur-videos', '24 6 * * *', 'select public.agent_vendeur_videos()');
select cron.schedule('agent-conducteur', '* * * * *', 'select public.conduire_reseaux()');

revoke all on function public.lancement_commande(text), public.conduire_reseaux(), public.reseau_partir(bigint), public.agent_vendeur_videos(), public.video_idee(text), public.reseaux_lire(), public.agent_lancer(text), public.reseau_creer(text, text, text[], text), public.reseau_commander(bigint, text), public.video_messages_liste(), public.video_message_decider(uuid, text), public.video_envoi_regler(boolean) from public, anon, authenticated;
grant execute on function public.reseaux_lire(), public.agent_lancer(text), public.reseau_creer(text, text, text[], text), public.reseau_commander(bigint, text), public.video_messages_liste(), public.video_message_decider(uuid, text), public.video_envoi_regler(boolean) to authenticated;
