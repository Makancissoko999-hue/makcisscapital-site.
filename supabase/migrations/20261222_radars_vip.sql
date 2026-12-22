-- Radars VIP : un radar par secteur et par pays. Ils lisent les achats publics ouverts à la place des petites entreprises et les préviennent par email.
create table if not exists public.pays_noms (code text primary key, fr text not null, es text not null);
insert into public.pays_noms (code, fr, es) values ('DEU','Allemagne','Alemania'),('CAN','Canada','Canadá'),('POL','Pologne','Polonia'),('FRA','France','Francia'),('ESP','Espagne','España'),('CZE','Tchéquie','Chequia'),('ROU','Roumanie','Rumanía'),('ITA','Italie','Italia'),('BEL','Belgique','Bélgica'),('BGR','Bulgarie','Bulgaria'),('HRV','Croatie','Croacia'),('SWE','Suède','Suecia'),('NLD','Pays-Bas','Países Bajos'),('PRT','Portugal','Portugal'),('LTU','Lituanie','Lituania'),('NOR','Norvège','Noruega'),('GRC','Grèce','Grecia'),('HUN','Hongrie','Hungría'),('AUT','Autriche','Austria'),('FIN','Finlande','Finlandia'),('SVN','Slovénie','Eslovenia'),('CHE','Suisse','Suiza'),('DNK','Danemark','Dinamarca'),('EST','Estonie','Estonia'),('SVK','Slovaquie','Eslovaquia'),('LVA','Lettonie','Letonia'),('IRL','Irlande','Irlanda'),('MKD','Macédoine du Nord','Macedonia del Norte'),('ISL','Islande','Islandia'),('LUX','Luxembourg','Luxemburgo'),('CYP','Chypre','Chipre'),('MLT','Malte','Malta'),('MDA','Moldavie','Moldavia'),('UKR','Ukraine','Ucrania'),('GHA','Ghana','Ghana'),('ALB','Albanie','Albania'),('TUR','Turquie','Turquía'),('JOR','Jordanie','Jordania'),('SRB','Serbie','Serbia'),('MNE','Monténégro','Montenegro'),('BIH','Bosnie-Herzégovine','Bosnia y Herzegovina'),('GBR','Royaume-Uni','Reino Unido') on conflict do nothing;
create table if not exists public.radars_vip (secteur text not null, pays text not null references public.pays_noms(code), ouverts int not null default 0, nouveaux int not null default 0, prochaine date, fournisseurs int not null default 0, cree_le timestamptz not null default now(), dernier_passage timestamptz, primary key (secteur, pays));
create table if not exists public.radar_vip_abonnes (id uuid primary key default gen_random_uuid(), jeton uuid not null unique default gen_random_uuid(), email text, langue text not null default 'fr' check (langue in ('fr','es')), secteur text not null, pays text not null, canal text, confirme_le timestamptz, arrete_le timestamptz, vip_demande_le timestamptz, vip_jusqu_a timestamptz, dernier_envoi timestamptz, cree_le timestamptz not null default now());
create unique index if not exists radar_vip_abonnes_un on public.radar_vip_abonnes (email, secteur, pays) where arrete_le is null and email is not null;
create table if not exists public.radar_vip_vus (abonne_id uuid not null references public.radar_vip_abonnes(id), radar_id text not null, le timestamptz not null default now(), primary key (abonne_id, radar_id));
create table if not exists public.radar_vip_emails (id bigserial primary key, abonne_id uuid not null references public.radar_vip_abonnes(id), genre text not null, le timestamptz not null default now());
alter table public.pays_noms enable row level security; alter table public.radars_vip enable row level security; alter table public.radar_vip_abonnes enable row level security; alter table public.radar_vip_vus enable row level security; alter table public.radar_vip_emails enable row level security;
revoke all on public.pays_noms, public.radars_vip, public.radar_vip_abonnes, public.radar_vip_vus, public.radar_vip_emails from anon, authenticated;
insert into public.prive_config (cle, valeur) values ('vip_prix', '5') on conflict do nothing;
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
('chef_radars','Chef des Radars VIP','Commander un radar par secteur et par pays','Crée un radar pour chaque secteur et pays où des acheteurs publics cherchent, met chacun à jour et repère les secteurs les plus actifs.',array['Inventer un achat','Montrer un achat fermé'],1,'base','toutes les heures',42,'Recherche'),
('facteur','Facteur VIP','Prévenir les entreprises abonnées','Envoie à chaque entreprise inscrite les nouveaux achats de son secteur, sans jamais répéter le même.',array['Écrire à une personne non inscrite','Dépasser 60 emails par jour'],1,'base','toutes les heures en journée',43,'Ventes') on conflict do nothing;

create or replace function public.agent_radars_vip() returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int; t int; m record; begin
  insert into radars_vip as v (secteur, pays, ouverts, nouveaux, prochaine, fournisseurs, dernier_passage)
    select r.secteur, r.pays, count(*), count(*) filter (where r.publie >= current_date - 2), min(r.date_limite) filter (where r.date_limite >= current_date + 3), 0, now()
    from prive_radar r join pays_noms p on p.code = r.pays where r.secteur is not null and coalesce(r.date_limite, r.publie + 30) >= current_date group by 1, 2
    on conflict (secteur, pays) do update set ouverts = excluded.ouverts, nouveaux = excluded.nouveaux, prochaine = excluded.prochaine, dernier_passage = now();
  update radars_vip v set ouverts = 0, nouveaux = 0, prochaine = null, dernier_passage = now() where v.dernier_passage < now();
  select count(*), coalesce(sum(ouverts), 0) into n, t from radars_vip where ouverts > 0;
  -- Une inscription jamais confirmée est effacée après 7 jours
  update radar_vip_abonnes set email = null, arrete_le = now() where confirme_le is null and arrete_le is null and cree_le < now() - interval '7 days';
  for m in select id, email from radar_vip_abonnes where vip_jusqu_a between now() + interval '47 hours' and now() + interval '48 hours' loop
    perform notifier_fondateurs('rappel', 'Un abonnement VIP finit dans 2 jours', m.email, '#prive/radars'); end loop;
  perform agent_passage('chef_radars', n || ' radars au travail · ' || t || ' achats ouverts suivis'); return n; end $f$;

create or replace function public.lancer_facteur() returns bigint language sql security definer set search_path to 'public', 'extensions' as $f$ select net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/facteur', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 60000) $f$;

-- Page publique : ce que voit un visiteur (jamais le nom de l'acheteur ni le lien : ils sont dans l'email)
create or replace function public.radar_public(p_secteur text default null, p_pays text default null) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('radars', (select count(*) from radars_vip where ouverts > 0), 'achats', (select coalesce(sum(ouverts), 0) from radars_vip),
    'liste', (select coalesce(jsonb_agg(jsonb_build_object('s', v.secteur, 'p', v.pays, 'fr', n.fr, 'es', n.es, 'n', v.ouverts) order by v.ouverts desc), '[]') from radars_vip v join pays_noms n on n.code = v.pays where v.ouverts > 0),
    'exemples', case when p_secteur is null or p_pays is null then '[]'::jsonb else (select coalesce(jsonb_agg(x), '[]') from (select r.titre, r.publie, r.date_limite from prive_radar r join pays_noms p on p.code = r.pays where r.secteur = p_secteur and r.pays = p_pays and coalesce(r.date_limite, r.publie + 30) >= current_date + 3 order by r.publie desc, r.id desc limit 3) x) end,
    'vip', jsonb_build_object('ouvert', vendeur_identite() is not null and exists (select 1 from moyens_makciss where actif), 'prix', (select valeur::numeric from prive_config where cle = 'vip_prix'))) $f$;

create or replace function public.radar_abonner(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $f$
declare e text := lower(trim(coalesce(p->>'email', ''))); a radar_vip_abonnes; l text := case when p->>'langue' = 'es' then 'es' else 'fr' end; begin
  if coalesce(p->>'site', '') <> '' then return 'ok'; end if;
  if e !~ '^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,20}$' then raise exception 'Écrivez un email correct'; end if;
  if (p->>'accord') is distinct from 'true' then raise exception 'Cochez la case pour recevoir les alertes'; end if;
  if not exists (select 1 from radars_vip where secteur = p->>'secteur' and pays = p->>'pays') then raise exception 'Choisissez un secteur et un pays'; end if;
  perform pg_advisory_xact_lock(778120);
  if (select count(*) from radar_vip_abonnes where cree_le > now() - interval '1 day' and confirme_le is null) >= 40 then raise exception 'Trop d’inscriptions aujourd’hui. Réessayez demain'; end if;
  select * into a from radar_vip_abonnes where email = e and secteur = p->>'secteur' and pays = p->>'pays' and arrete_le is null;
  if found then return 'ok'; end if;
  if (select count(*) from radar_vip_abonnes where email = e and arrete_le is null) >= 5 or (select count(*) from radar_vip_abonnes where email = e and cree_le > now() - interval '1 day') >= 3 then return 'ok'; end if;
  insert into radar_vip_abonnes (email, langue, secteur, pays, canal) values (e, l, p->>'secteur', p->>'pays', case when p->>'canal' in ('whatsapp','facebook','instagram','tiktok','annonces','google','pinterest','site') then p->>'canal' else 'site' end);
  perform lancer_facteur(); return 'ok'; end $f$;

create or replace function public.radar_abonnement(p_jeton uuid, p_action text default 'lire') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a radar_vip_abonnes; begin
  select * into a from radar_vip_abonnes where jeton = p_jeton for update; if not found then raise exception 'Lien inconnu'; end if;
  if p_action = 'confirmer' and a.arrete_le is null and a.confirme_le is null then
    update radar_vip_abonnes set confirme_le = now() where id = a.id returning * into a; perform tracer('Entreprise', 'radar VIP confirmé', a.secteur || ' · ' || a.pays, a.canal);
    perform notifier_fondateurs('rappel', 'Nouvelle entreprise inscrite aux radars', a.secteur || ' · ' || a.pays, '#prive/radars'); perform lancer_facteur();
  elsif p_action = 'arreter' and a.arrete_le is null then update radar_vip_abonnes set arrete_le = now(), email = null where id = a.id returning * into a; perform tracer('Entreprise', 'radar VIP arrêté', a.secteur || ' · ' || a.pays, null);
  elsif p_action = 'vip' and a.arrete_le is null and a.confirme_le is not null and a.vip_demande_le is null then
    if not (radar_public()->'vip'->>'ouvert')::boolean then raise exception 'Le VIP n’est pas encore ouvert'; end if;
    update radar_vip_abonnes set vip_demande_le = now() where id = a.id returning * into a; perform tracer('Entreprise', 'VIP demandé', a.secteur || ' · ' || a.pays, null); perform notifier_fondateurs('rappel', 'Une entreprise demande le VIP', a.email, '#prive/radars');
  end if;
  return jsonb_build_object('secteur', a.secteur, 'pays', (select jsonb_build_object('fr', fr, 'es', es) from pays_noms where code = a.pays), 'confirme', a.confirme_le is not null, 'arrete', a.arrete_le is not null, 'vip_demande', a.vip_demande_le is not null, 'vip', coalesce(a.vip_jusqu_a > now(), false), 'vip_fin', a.vip_jusqu_a, 'offre', radar_public()->'vip'); end $f$;

-- Pour le Facteur (serveur seulement). 60 emails par 24 h au plus, pour laisser de la place aux autres envois.
create or replace function public.radar_courrier(p_max int default 15) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with place as (select greatest(0, least(p_max, 60 - (select count(*) from radar_vip_emails where le > now() - interval '1 day'))) n),
  conf as (select a.*, 0 rang from radar_vip_abonnes a where a.confirme_le is null and a.arrete_le is null and a.email is not null and not exists (select 1 from radar_vip_emails m where m.abonne_id = a.id)),
  al as (select a.*, case when a.vip_jusqu_a > now() then 1 else 2 end rang from radar_vip_abonnes a where a.confirme_le is not null and a.arrete_le is null and a.email is not null and (a.dernier_envoi is null or a.dernier_envoi < now() - case when a.vip_jusqu_a > now() then interval '20 hours' else interval '7 days' end)),
  x as (select t.rang, t.cree_le, jsonb_build_object('id', t.id, 'jeton', t.jeton, 'email', t.email, 'langue', t.langue, 'genre', case when t.rang = 0 then 'confirmation' else 'alerte' end, 'vip', t.rang = 1, 'secteur', t.secteur, 'pays', case t.langue when 'es' then p.es else p.fr end, 'offre', radar_public()->'vip',
      'achats', case when t.rang = 0 then '[]'::jsonb else (select coalesce(jsonb_agg(z), '[]') from (select r.id, r.titre, r.acheteur, r.date_limite, r.lien from prive_radar r where r.secteur = t.secteur and r.pays = t.pays and coalesce(r.date_limite, r.publie + 30) >= current_date + 3 and not exists (select 1 from radar_vip_vus v where v.abonne_id = t.id and v.radar_id = r.id) order by r.publie desc, r.id desc limit case when t.rang = 1 then 15 else 3 end) z) end) j
    from (select * from conf union all select * from al) t join pays_noms p on p.code = t.pays)
  select coalesce(jsonb_agg(j), '[]') from (select j from x where rang = 0 or jsonb_array_length(j->'achats') > 0 order by rang, cree_le limit (select n from place)) y $f$;
create or replace function public.radar_courrier_parti(p_id uuid, p_genre text, p_ids text[]) returns void language plpgsql security definer set search_path to 'public' as $f$
begin insert into radar_vip_emails (abonne_id, genre) values (p_id, p_genre);
  if p_genre = 'alerte' then update radar_vip_abonnes set dernier_envoi = now() where id = p_id; insert into radar_vip_vus (abonne_id, radar_id) select p_id, unnest(p_ids) on conflict do nothing; end if; end $f$;
create or replace function public.radar_facteur_bilan(p_partis int, p_erreur text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
begin perform agent_passage('facteur', (select count(*) from radar_vip_abonnes where confirme_le is not null and arrete_le is null) || ' entreprise(s) abonnée(s) · ' || p_partis || ' email(s) envoyé(s)');
  if p_erreur is not null then update prive_agents set statut = 'echec', resultat = left('Envoi refusé : ' || p_erreur, 200) where nom = 'Facteur VIP'; end if; end $f$;

create or replace function public.radars_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('radars', (select count(*) from radars_vip where ouverts > 0), 'achats', (select coalesce(sum(ouverts), 0) from radars_vip), 'nouveaux', (select coalesce(sum(nouveaux), 0) from radars_vip), 'passage', (select max(dernier_passage) from radars_vip),
    'abonnes', (select count(*) from radar_vip_abonnes where confirme_le is not null and arrete_le is null), 'vip', (select count(*) from radar_vip_abonnes where vip_jusqu_a > now() and arrete_le is null), 'offre', radar_public()->'vip',
    'liste', (select coalesce(jsonb_agg(jsonb_build_object('s', v.secteur, 'p', v.pays, 'fr', n.fr, 'es', n.es, 'n', v.ouverts, 'nv', v.nouveaux, 'fin', v.prochaine) order by v.ouverts desc), '[]') from radars_vip v join pays_noms n on n.code = v.pays where v.ouverts > 0),
    'gens', (select coalesce(jsonb_agg(x), '[]') from (select a.id, a.email, a.secteur, n.fr pays, a.confirme_le, a.vip_demande_le, a.vip_jusqu_a, a.cree_le from radar_vip_abonnes a join pays_noms n on n.code = a.pays where a.arrete_le is null and a.confirme_le is not null order by (a.vip_demande_le is not null and coalesce(a.vip_jusqu_a, '-infinity') < now()) desc, a.confirme_le desc limit 100) x)); end $f$;
create or replace function public.radar_vip_paye(p_id uuid, p_mois int) returns void language plpgsql security definer set search_path to 'public' as $f$
declare a radar_vip_abonnes; px numeric := (select valeur::numeric from prive_config where cle = 'vip_prix'); begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_mois is null or p_mois not between 1 and 12 then raise exception 'Entre 1 et 12 mois'; end if;
  update radar_vip_abonnes set vip_jusqu_a = greatest(coalesce(vip_jusqu_a, now()), now()) + make_interval(months => p_mois), vip_demande_le = coalesce(vip_demande_le, now()), dernier_envoi = null where id = p_id and arrete_le is null and confirme_le is not null returning * into a; if not found then raise exception 'Abonné introuvable'; end if;
  insert into livre_entreprise (type, libelle, montant) values ('gain', 'Radar VIP, ' || p_mois || ' mois', px * p_mois); perform tracer('Fondateur', 'VIP payé', a.secteur || ' · ' || a.pays, (px * p_mois) || ' EUR'); perform agent_financier(); end $f$;
create or replace function public.radar_vip_prix(p_prix numeric) returns void language plpgsql security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; if p_prix is null or p_prix < 1 or p_prix > 500 then raise exception 'Entre 1 et 500 €'; end if;
  update prive_config set valeur = round(p_prix, 2)::text where cle = 'vip_prix'; perform tracer('Fondateur', 'prix du VIP', round(p_prix, 2) || ' EUR par mois', null); end $f$;

-- Agent Marchés : une page publique par radar assez actif (5 achats ouverts ou plus)
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('marches','Agent Marchés','Ouvrir une page pour chaque marché','Prépare une page publique pour chaque secteur et pays actif, pour que Google et les entreprises trouvent nos radars.',array['Copier un avis entier','Garder une page vide'],1,'base','deux fois par jour',44,'Publicité') on conflict do nothing;
create or replace function public.radar_pages() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('s', v.secteur, 'p', v.pays, 'fr', n.fr, 'es', n.es, 'n', v.ouverts, 'ex', (select coalesce(jsonb_agg(x), '[]') from (select r.titre, r.date_limite from prive_radar r where r.secteur = v.secteur and r.pays = v.pays and coalesce(r.date_limite, r.publie + 30) >= current_date + 3 order by r.publie desc, r.id desc limit 5) x)) order by v.ouverts desc), '[]') from radars_vip v join pays_noms n on n.code = v.pays where v.ouverts >= 5 $f$;
create or replace function public.agent_marches() returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int := (select count(*) from radars_vip where ouverts >= 5); begin perform agent_passage('marches', n || ' marchés assez actifs pour avoir leur page'); return n; end $f$;

revoke all on function public.radar_pages(), public.agent_marches(), public.agent_radars_vip(), public.lancer_facteur(), public.radar_public(text,text), public.radar_abonner(jsonb), public.radar_abonnement(uuid,text), public.radar_courrier(int), public.radar_courrier_parti(uuid,text,text[]), public.radar_facteur_bilan(int,text), public.radars_fondateur(), public.radar_vip_paye(uuid,int), public.radar_vip_prix(numeric) from public, anon, authenticated;
grant execute on function public.radar_pages(), public.radar_public(text,text), public.radar_abonner(jsonb), public.radar_abonnement(uuid,text) to anon, authenticated;
grant execute on function public.radar_courrier(int), public.radar_courrier_parti(uuid,text,text[]), public.radar_facteur_bilan(int,text) to service_role;
grant execute on function public.radars_fondateur(), public.radar_vip_paye(uuid,int), public.radar_vip_prix(numeric) to authenticated;
select cron.schedule('agent-radars-vip', '33 * * * *', 'select public.agent_radars_vip()'); select cron.schedule('agent-facteur', '42 7-19 * * *', 'select public.lancer_facteur()');
select cron.schedule('agent-marches', '36 5,15 * * *', 'select public.agent_marches()');
select public.agent_radars_vip(); select public.agent_marches();
