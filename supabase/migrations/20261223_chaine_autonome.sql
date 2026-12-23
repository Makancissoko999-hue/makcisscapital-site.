-- La chaîne autonome : Agent CJ (cherche) -> Agent Juge (contrôle, écrit) -> Agent Publieur (met en vente) -> Vitrines, Publicitaire, Brigade, Indexeur. L'Agent Chaîne passe le relais et relance ce qui bloque.
-- Demandé par le fondateur le 23/12/2026 : les agents cherchent et publient seuls. Aucun agent n'achète, ne paie, ni ne change un prix à perte.
alter table public.cj_produits add column if not exists verdict text check (verdict in ('oui','non')), add column if not exists juge jsonb, add column if not exists juge_le timestamptz, add column if not exists juge_essais int not null default 0,
  add column if not exists famille text, add column if not exists titre_es text, add column if not exists description_es text, add column if not exists publie_auto_le timestamptz;
create table if not exists public.chaine_journal (id bigint generated always as identity primary key, le timestamptz not null default now(), de text not null, vers text not null, fait text not null, produit_id uuid references public.produits(id) on delete set null);
alter table public.chaine_journal enable row level security;
revoke all on public.chaine_journal from anon, authenticated;
create index if not exists chaine_journal_le on public.chaine_journal (le desc);
create index if not exists chaine_journal_produit on public.chaine_journal (produit_id);
insert into public.prive_config (cle, valeur) values ('publication_auto', 'oui'), ('publication_par_jour', '4'), ('publication_max', '60') on conflict (cle) do nothing;

create or replace function public.chaine_dire(p_de text, p_vers text, p_fait text, p_produit uuid default null) returns void language sql security definer set search_path to 'public'
as $$ insert into chaine_journal (de, vers, fait, produit_id) values (p_de, p_vers, left(p_fait, 300), p_produit) $$;

create or replace function public.cj_a_juger(p_max int) returns jsonb language sql stable security definer set search_path to 'public'
as $$ select coalesce(jsonb_agg(x), '[]') from (select pid, vid, titre_original, variante, entrepot, photos from cj_produits where statut = 'propose' and verdict is null and cardinality(photos) > 0 and juge_essais < 4 and stock >= 20 and destination = 'ES' order by juge_essais, coalesce(listes, 0) desc, trouve_le limit least(p_max, 8)) x $$;

create or replace function public.cj_juger(p_pid text, p_avis jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare v text := p_avis->>'verdict'; c cj_produits; begin
  if v = 'oui' and (length(coalesce(p_avis->>'titre_fr', '')) < 8 or length(coalesce(p_avis->>'description_fr', '')) < 90 or length(coalesce(p_avis->>'titre_es', '')) < 8 or length(coalesce(p_avis->>'description_es', '')) < 90 or jsonb_array_length(coalesce(p_avis->'photos', '[]')) = 0) then v := 'attente'; end if;
  update cj_produits set juge_essais = juge_essais + 1, juge = p_avis, verdict = case when v in ('oui','non') then v end, juge_le = case when v in ('oui','non') then now() end,
      statut = case when v = 'non' then 'ecarte' else statut end, famille = case when v = 'oui' then p_avis->>'famille' else famille end,
      titre = case when v = 'oui' then left(p_avis->>'titre_fr', 140) else titre end, description = case when v = 'oui' then left(p_avis->>'description_fr', 1200) else description end,
      titre_es = case when v = 'oui' then left(p_avis->>'titre_es', 140) else titre_es end, description_es = case when v = 'oui' then left(p_avis->>'description_es', 1200) else description_es end,
      variante = case when v = 'oui' then coalesce(nullif(p_avis->>'modele_fr', ''), variante) else variante end,
      photos = case when v = 'oui' then array(select jsonb_array_elements_text(p_avis->'photos')) else photos end, photo = case when v = 'oui' then p_avis->'photos'->>0 else photo end
    where pid = p_pid and statut = 'propose' and verdict is null returning * into c;
  if c.pid is null then return 'déjà traité'; end if;
  if v in ('oui','non') then perform chaine_dire('Agent Juge', case v when 'oui' then 'Agent Publieur' else 'Agent CJ' end, case v when 'oui' then 'Accepté : ' || c.titre || '. Photos et textes contrôlés, à mettre en vente.' else 'Refusé : ' || left(c.titre_original, 70) || '. ' || coalesce(p_avis->>'raison', '') end); end if;
  perform agent_passage('juge', (select count(*) from cj_produits where verdict = 'oui') || ' accepté(s) · ' || (select count(*) from cj_produits where verdict = 'non') || ' refusé(s) · ' || (select count(*) from cj_produits where statut = 'propose' and verdict is null) || ' à juger');
  return v; end $$;

create or replace function public.lancer_juge() returns bigint language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if jsonb_array_length(cj_a_juger(1)) = 0 then perform agent_passage('juge', (select count(*) from cj_produits where verdict = 'oui') || ' accepté(s) · ' || (select count(*) from cj_produits where verdict = 'non') || ' refusé(s) · rien à juger'); return null; end if;
  return net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/cj', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{"juger":true}'::jsonb, timeout_milliseconds := 145000);
end $$;

-- L'Agent Publieur : un produit à la fois, entre 8 h et 21 h, avec toutes les sécurités
create or replace function public.agent_publieur() returns integer language plpgsql security definer set search_path to 'public' as $$
declare c cj_produits; i uuid; vend uuid; jour int; total int; maxj int; maxt int; h int := extract(hour from now() at time zone 'Europe/Madrid'); att int; dit text; begin
  perform pg_advisory_xact_lock(778104);
  select count(*) into att from cj_produits where statut = 'propose' and verdict = 'oui';
  select count(*) into jour from cj_produits where publie_auto_le >= ((now() at time zone 'Europe/Madrid')::date::timestamp at time zone 'Europe/Madrid');
  select count(*) into total from cj_produits where statut = 'publie';
  select coalesce((select valeur::int from prive_config where cle = 'publication_par_jour' and valeur ~ '^\d{1,2}$'), 4), coalesce((select valeur::int from prive_config where cle = 'publication_max' and valeur ~ '^\d{1,3}$'), 60) into maxj, maxt;
  dit := total || ' produit(s) en vente · ' || jour || ' publié(s) aujourd’hui sur ' || maxj || ' · ' || att || ' en attente';
  if coalesce((select valeur from prive_config where cle = 'publication_auto'), 'non') <> 'oui' then perform agent_passage('publieur', dit || ' · en pause (votre réglage)'); return 0; end if;
  if jour >= maxj or total >= maxt or h < 8 or h >= 21 or att = 0 then perform agent_passage('publieur', dit); return 0; end if;
  select id into vend from profils where role = 'fondateur' and statut = 'actif' order by cree_le limit 1;
  select * into c from cj_produits x where statut = 'propose' and verdict = 'oui' and produit_id is null and verifie_le > now() - interval '12 hours' and stock >= 20 and destination = 'ES' and pays_payable(array['Espagne'])
      and prix_conseille between 9.9 and 79 and prix_conseille > cout_eur * 1.21 + 3 and reste_eur >= 3 and port_usd <= prix_usd * 1.2 and cardinality(photos) > 0 and titre_es is not null and description_es is not null
      and not exists (select 1 from produits p where p.statut = 'publie' and p.vendeur_id = vend and extensions.similarity(lower(p.titre), lower(x.titre)) > 0.55)
      and (select count(*) from cj_produits y where y.statut = 'publie' and y.famille = x.famille) < 10
    order by (select count(*) from cj_produits y where y.statut = 'publie' and y.famille = x.famille), port_usd / nullif(prix_usd, 0), coalesce(listes, 0) desc limit 1 for update skip locked;
  if c.pid is null or vend is null then perform agent_passage('publieur', dit || ' · aucun ne remplit toutes les conditions'); return 0; end if;
  insert into produits (vendeur_id, titre, description, categorie, prix, devise, unite, stock_disponible, pays_livraison, photos, statut)
    values (vend, c.titre, c.description || E'\n\n' || coalesce('Modèle : ' || c.variante || '. ', '') || 'Livraison comprise vers : Espagne' || coalesce('. Délai annoncé par le transporteur : ' || c.delai || ' jours', '') || '. Expédié par notre fournisseur depuis un entrepôt en Europe. Vous avez 14 jours après réception pour changer d’avis.', coalesce(c.categorie, 'Maison et mobilier'), round(c.prix_conseille, 2), 'EUR', 'pièce', least(c.stock, 50), array['Espagne'], c.photos, 'publie') returning id into i;
  insert into produits_langue (produit_id, langue, titre, description) values (i, 'es', c.titre_es, c.description_es) on conflict (produit_id, langue) do update set titre = excluded.titre, description = excluded.description;
  update cj_produits set statut = 'publie', produit_id = i, publie_auto_le = now() where pid = c.pid;
  perform chaine_dire('Agent Publieur', 'Agent Vitrines, Publicitaire et Indexeur', 'En vente : ' || c.titre || ', ' || replace(c.prix_conseille::text, '.', ',') || ' €. Reste estimé avant publicité et retours : ' || replace(c.reste_eur::text, '.', ',') || ' €.', i);
  perform notifier_fondateurs('produit', 'Nouveau produit en vente', c.titre || ' · ' || replace(c.prix_conseille::text, '.', ',') || ' €. Il ne vous plaît pas ? Touchez « Retirer ».', '#prive/revenus');
  perform agent_passage('publieur', (total + 1) || ' produit(s) en vente · ' || (jour + 1) || ' publié(s) aujourd’hui sur ' || maxj || ' · ' || (att - 1) || ' en attente');
  return 1; end $$;

-- L'Agent Chaîne : regarde chaque étape, donne le travail à l'agent suivant, relance ce qui dort
create or replace function public.agent_chaine() returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; bloque text; r record; begin
  if exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then return 0; end if;
  if jsonb_array_length(cj_a_juger(1)) > 0 and coalesce((select dernier_passage from prive_agents where nom = 'Agent Juge'), '-infinity') < now() - interval '40 minutes' and coalesce((select max(le) from chaine_journal where de = 'Agent Chaîne' and vers = 'Agent Juge'), '-infinity') < now() - interval '40 minutes' then
    perform chaine_dire('Agent Chaîne', 'Agent Juge', 'Des produits attendent ton contrôle.'); perform lancer_juge(); n := n + 1; end if;
  for r in select p.id, p.titre from produits p join profils v on v.id = p.vendeur_id and v.role = 'fondateur' where p.statut = 'publie' and not exists (select 1 from brigade b where b.produit_id = p.id) limit 10 loop
    perform chaine_dire('Agent Chaîne', 'Chef de brigade', 'Nouveau produit : ' || r.titre || '. Donne-lui ses agents de vente.', r.id); n := n + 1; end loop;
  if n > 0 and exists (select 1 from produits p join profils v on v.id = p.vendeur_id and v.role = 'fondateur' where p.statut = 'publie' and not exists (select 1 from brigade b where b.produit_id = p.id)) then
    perform agent_vitrines(); perform agent_brigade(); perform agent_publicitaire(); perform agent_organisation(); end if;
  if (select count(*) from annonces_produits where etat = 'prete') < 3 then perform agent_publicitaire(); n := n + 1; end if;
  select case when (select count(*) from cj_produits where statut = 'propose') = 0 then 'chercher des produits'
    when not exists (select 1 from annonces_produits where etat = 'partagee' and partagee_le > now() - interval '3 days') and (select coalesce(sum(nb), 0) from visites_canal where jour > current_date - 3) = 0 then 'faire venir des clients'
    when not exists (select 1 from reservations where cree_le > now() - interval '7 days') then 'obtenir une première réservation' else 'aucun' end into bloque;
  perform agent_passage('chaine', n || ' relais passé(s) · étape à débloquer : ' || bloque); return n; end $$;

create or replace function public.chaine_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare j timestamptz := now() - interval '24 hours'; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('auto', coalesce((select valeur from prive_config where cle = 'publication_auto'), 'non') = 'oui', 'par_jour', (select valeur from prive_config where cle = 'publication_par_jour'),
    'vente', (select jsonb_agg(jsonb_build_object('nom', x.nom, 'agent', x.agent, 'fait', x.fait, 'attente', x.attente, 'vous', x.vous, 'quand', (select dernier_passage from prive_agents where nom = x.agent)) order by x.o) from (values
      (1, 'Chercher des produits', 'Agent CJ', (select count(*) from cj_produits) + (select count(*) from cj_refuses), 0::bigint, false),
      (2, 'Contrôler et écrire', 'Agent Juge', (select count(*) from cj_produits where verdict is not null), (select count(*) from cj_produits where statut = 'propose' and verdict is null), false),
      (3, 'Mettre en vente', 'Agent Publieur', (select count(*) from cj_produits where statut = 'publie'), (select count(*) from cj_produits where statut = 'propose' and verdict = 'oui'), false),
      (4, 'Annoncer aux moteurs de recherche', 'Agent Indexeur', (select count(*) from pages_annoncees where url like '%/p/%' and annonce_le is not null), 0, false),
      (5, 'Écrire les publicités', 'Agent Publicitaire', (select count(*) from annonces_produits), 0, false),
      (6, 'Partager les publicités', 'Vous', (select count(*) from annonces_produits where etat = 'partagee'), (select count(*) from annonces_produits where etat = 'prete'), true),
      (7, 'Visites venues des publicités', 'Agent Mesureur', (select coalesce(sum(nb), 0)::bigint from visites_canal), 0, false),
      (8, 'Réservations', 'Agent Caissier', (select count(*) from reservations), (select count(*) from reservations where statut = 'nouvelle'), true),
      (9, 'Ventes payées et prouvées', 'Directeur financier', (select count(*) from reservations r where r.statut in ('payee','commandee','livree') and est_prouvee('r:' || r.id) and not est_essai('r:' || r.id)), 0, false)) x(o, nom, agent, fait, attente, vous)),
    'commission', (select jsonb_agg(jsonb_build_object('nom', x.nom, 'agent', x.agent, 'fait', x.fait, 'attente', x.attente, 'vous', x.vous, 'quand', (select dernier_passage from prive_agents where nom = x.agent)) order by x.o) from (values
      (1, 'Trouver des acheteurs', 'Radar Europe', (select count(*) from prive_radar where secteur is not null and date_limite >= current_date), 0::bigint, false),
      (2, 'Trouver des vendeurs', 'Chasseur de vendeurs', (select count(*) from equipe_dossiers where vendeur is not null), (select count(*) from equipe_dossiers where etape = 'vendeur_a_trouver'), false),
      (3, 'Écrire et contrôler', 'Négociateur', (select count(*) from affaires where genre = 'radar'), (select count(*) from affaires where etape = 'brouillon_fournisseur'), false),
      (4, 'Envoyer les emails permis', 'Envoyeur d’invitations', (select count(*) from affaires where envoye_auto_le is not null), 0, false),
      (5, 'Réponses notées', 'Suivi des accords', (select count(*) from affaires where etape in ('discussion','reponse_recue','conclue','gagnee')), (select count(*) from accords where statut = 'propose'), true),
      (6, 'Accords signés', 'Suivi des accords', (select count(*) from accords where signe_le is not null), 0, false)) x(o, nom, agent, fait, attente, vous)),
    'journal', (select coalesce(jsonb_agg(to_jsonb(y) order by y.le desc), '[]') from (select le, de, vers, fait from chaine_journal order by le desc limit 12) y),
    'jour', jsonb_build_object('juges', (select count(*) from cj_produits where juge_le > j), 'publies', (select count(*) from cj_produits where publie_auto_le > j), 'trouves', (select count(*) from cj_produits where trouve_le > j))); end $$;

create or replace function public.regler_publication_auto(p_oui boolean) returns text language plpgsql security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  insert into prive_config (cle, valeur) values ('publication_auto', case when p_oui then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur;
  insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (auth.uid(), 'Fondateur', 'Publication automatique', 'Agent Publieur', null, case when p_oui then 'en marche' else 'en pause' end); return 'ok'; end $$;

revoke all on function public.chaine_dire(text,text,text,uuid), public.cj_a_juger(int), public.cj_juger(text,jsonb), public.lancer_juge(), public.agent_publieur(), public.agent_chaine() from public, anon, authenticated;
grant execute on function public.cj_a_juger(int), public.cj_juger(text,jsonb) to service_role;
revoke all on function public.chaine_fondateur(), public.regler_publication_auto(boolean) from public, anon;
grant execute on function public.chaine_fondateur(), public.regler_publication_auto(boolean) to authenticated;

insert into public.prive_postes (code, nom, poste, mission, service, frequence, interdits, niveau, lieu, ordre) values
  ('juge', 'Agent Juge', 'Contrôler les produits et écrire leur fiche', 'Regarde les photos, refuse ce qui est dangereux ou de marque, écrit la fiche en français et en espagnol. Un chiffre absent chez le fournisseur est refusé.', 'Ventes', 'toutes les heures', array['Inventer un chiffre ou une qualité','Accepter un produit électrique, pour enfant, de santé ou de marque'], 1, 'base', 61),
  ('publieur', 'Agent Publieur', 'Mettre en vente les produits acceptés', 'Met en vente un produit à la fois, avec stock, prix et marge vérifiés. Il prévient le fondateur, qui peut le retirer.', 'Ventes', 'toutes les heures', array['Vendre à perte','Acheter ou payer','Dépasser la limite du jour'], 1, 'base', 62),
  ('chaine', 'Agent Chaîne', 'Passer le travail d’un agent à l’autre', 'Regarde chaque étape, de la recherche à la vente, donne le travail à l’agent suivant et relance ce qui dort.', 'Direction', 'toutes les 10 minutes', array['Annoncer une vente non prouvée','Cacher un blocage'], 1, 'base', 63) on conflict (code) do nothing;
update public.prive_postes set interdits = array_replace(interdits, 'Publier sans le fondateur', 'Publier lui-même : il passe au Juge') where code = 'cj' and pg_typeof(interdits)::text = 'text[]';

do $m$ declare d text; a text; begin
  d := pg_get_functiondef('public.poste_departement(text)'::regprocedure); a := '''prospecteur'',''cj''';
  if position(a in d) = 0 then raise exception 'ancre departement'; end if; execute replace(replace(d, a, a || ',''juge'''), '(''vitrines'',''courtier'',''marches'')', '(''vitrines'',''courtier'',''marches'',''publieur'')');
  d := pg_get_functiondef('public.notif_produit()'::regprocedure); a := 'if tg_op = ''INSERT'' or (new.statut = ''en_verification'' and';
  if position(a in d) = 0 then raise exception 'ancre notif'; end if; execute replace(d, a, 'if (tg_op = ''INSERT'' and new.statut = ''en_verification'') or (tg_op = ''UPDATE'' and new.statut = ''en_verification'' and');
  d := pg_get_functiondef('public.travail_reel()'::regprocedure); a := '  union all select ''g:'' || p.id, ''finance''';
  if position(a in d) = 0 then raise exception 'ancre travail'; end if;
  execute replace(d, a, '  union all select ''k:'' || p.id, ''automatisation'', 15, ''Gardien du stock · '' || p.titre, ''Stock fournisseur'', ''Vérifier le stock et le prix chez le fournisseur, retirer le produit s’il manque ou coûte trop.'', ''Stock vérifié'', ''Jamais vendu sans stock'', array[''Fournisseur CJ''], ''Pièces en stock'', case when c.verifie_le > now() - interval ''26 hours'' then ''actif'' else ''alerte'' end, c.stock || '' en stock chez le fournisseur, vérifié le '' || to_char(c.verifie_le at time zone ''Europe/Madrid'', ''DD/MM à HH24:MI''), c.stock, c.verifie_le from cj_produits c join produits p on p.id = c.produit_id where p.statut = ''publie''
' || a);
end $m$;
select cron.schedule('agent-juge', '40 * * * *', 'select public.lancer_juge()'), cron.schedule('agent-publieur', '56 * * * *', 'select public.agent_publieur()'), cron.schedule('agent-chaine', '*/10 * * * *', 'select public.agent_chaine()');
