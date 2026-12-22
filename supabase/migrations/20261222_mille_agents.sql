-- L'entreprise : 1000 agents inscrits, 10 de direction, 40 directeurs, 950 spécialistes en 12 départements.
-- Règle du fondateur : un agent n'est « actif » que si un vrai traitement l'exécute. Sinon il est en réserve, et la raison est écrite.
create table if not exists public.departements (code text primary key, nom text not null, ordre int not null, quota int not null, mission text not null, attend text not null);
create table if not exists public.agents_ia (id int primary key check (id between 1 and 1000), niveau int not null check (niveau in (1,2,3)), dept text references public.departements(code), chef int references public.agents_ia(id), nom text not null, specialite text not null, mission text not null, objectif_jour text not null, objectif_semaine text not null,
  autorisation text not null default 'Lire, calculer, préparer. Aucune dépense.', budget numeric not null default 0 check (budget = 0), outils text[] not null default '{}', indicateur text not null default '', cle text unique, statut text not null default 'reserve' check (statut in ('actif','alerte','reserve','suspendu')), resultat text, mesure numeric not null default 0, passage timestamptz, depuis timestamptz not null default now());
create table if not exists public.agents_historique (id bigint generated always as identity primary key, agent int not null, le timestamptz not null default now(), fait text not null, detail text);
create index if not exists agents_historique_agent on public.agents_historique (agent, le desc);
create table if not exists public.pages_testees (url text primary key, demande bigint, code int, vu_le timestamptz, lance_le timestamptz);
create table if not exists public.moteur_revenus (code text primary key, nom text not null, ordre int not null, concurrence int, lancement text, delai text, risque text, recurrence int, marge text, blocage text, demande int not null default 0, preuve text, ventes int not null default 0, encaisse numeric not null default 0, score int not null default 0, decision text not null default 'à prouver', maj_le timestamptz);
do $m$ declare t text; begin foreach t in array array['departements','agents_ia','agents_historique','pages_testees','moteur_revenus'] loop execute format('alter table public.%I enable row level security; revoke all on public.%I from anon, authenticated;', t, t); end loop; end $m$;
alter table public.brigade add column if not exists suspendu boolean not null default false;
insert into public.departements values
 ('marche','Intelligence économique et recherche de marché',1,100,'Surveiller les achats ouverts, secteur par secteur et pays par pays.','un nouveau marché à surveiller'),
 ('produits','Recherche de produits et fournisseurs',2,90,'Trouver des vendeurs et des fournisseurs joignables.','un nouveau secteur de fournisseurs'),
 ('technique','Développement logiciel et informatique',3,100,'Vérifier chaque page du site et signaler les pannes.','une nouvelle page à tester'),
 ('ecommerce','E-commerce et marketplaces',4,100,'Contrôler les fiches produits et les catalogues des plateformes.','un nouveau produit en vente'),
 ('marketing','Marketing et acquisition de clients',5,120,'Essayer des façons de vendre et garder ce qui amène des visites.','un nouveau produit à faire connaître'),
 ('vente','Vente et négociation commerciale',6,100,'Suivre chaque fournisseur et lui trouver le meilleur achat ouvert.','un nouveau fournisseur joignable'),
 ('contenu','Création de contenu et médias',7,80,'Tenir MAXIS TV, les traductions et les publicités.','un nouveau contenu à produire'),
 ('automatisation','Automatisation et intégrations',8,70,'Surveiller chaque tâche automatique, jour et nuit.','une nouvelle tâche automatique'),
 ('finance','Finance et analyse de rentabilité',9,50,'Calculer les marges, suivre les factures et l’argent reçu.','une nouvelle vente ou facture à suivre'),
 ('client','Service client et fidélisation',10,50,'Suivre chaque membre et chaque commande.','un nouveau client'),
 ('securite','Cybersécurité et contrôle qualité',11,40,'Vérifier que chaque donnée est protégée.','une nouvelle donnée à protéger'),
 ('innovation','Innovation et nouveaux business',12,50,'Noter chaque façon de gagner de l’argent d’après des preuves.','une nouvelle activité à étudier')
on conflict (code) do update set nom = excluded.nom, ordre = excluded.ordre, quota = excluded.quota, mission = excluded.mission, attend = excluded.attend;
insert into public.moteur_revenus (code, nom, ordre, concurrence, lancement, delai, risque, recurrence, marge, blocage) values
 ('commerce','Commerce en ligne et marketplace',1,4,'Déjà construit','Semaines','Peu de visiteurs au début',4,'1,5 à 5 % de commission','Trouver les premiers vendeurs'),
 ('affiliation','Marketing d’affiliation',2,5,'0 €','Semaines','Dépend des plateformes',3,'Quelques %','Ouvrir vous-même les comptes partenaires'),
 ('physique','Vente de produits sans stock',3,5,'Achat après paiement du client','Jours','Retours et délais',3,'Mesurée par produit','Remplir « Qui vend ? »'),
 ('numerique','Produits numériques',4,4,'0 €','Semaines','Faible',2,'Haute','Choisir un premier produit'),
 ('saas','Logiciel par abonnement (carnet, Pro)',5,3,'Déjà construit','Semaines','Convaincre les commerces',5,'Haute','Montrer le carnet à des commerces'),
 ('automatisation','Automatisation pour entreprises',6,3,'0 €','Semaines','Temps de service',4,'Haute','Un premier client'),
 ('services','Services assistés par IA',7,4,'0 €','Jours','Temps de service',2,'Haute','Un premier client'),
 ('contenu','Contenu monétisé',8,5,'0 €','Mois','Beaucoup d’audience à obtenir',3,'Variable','Publier sur les réseaux'),
 ('communautes','Communautés commerciales',9,3,'0 €','Mois','Animation régulière',4,'Haute','Des membres actifs'),
 ('prospects','Mise en relation à la commission',10,3,'0 €','Semaines','Lois sur les emails',3,'Selon l’accord','Une première réponse'),
 ('etudes','Radar des achats publics (VIP)',11,2,'Déjà construit','Semaines','Prix à prouver',5,'Haute','Un premier abonné'),
 ('boutiques','Création de boutiques en ligne',12,4,'0 €','Jours','Temps de service',2,'Haute','Un premier client'),
 ('b2b','Commerce en gros entre professionnels',13,3,'Déjà construit','Mois','Vérifier les entreprises',4,'1,5 à 5 % de commission','Un premier fournisseur inscrit'),
 ('pme','Outils pour petits commerces',14,3,'Déjà construit','Semaines','Adoption',5,'Haute','La tournée des commerces'),
 ('recherche','Nouvelles activités',15,3,'0 €','Mois','Incertain',1,'À mesurer','Des preuves de demande')
on conflict (code) do update set nom = excluded.nom, ordre = excluded.ordre, blocage = excluded.blocage;
-- Les 1000 postes
insert into public.agents_ia (id, niveau, nom, specialite, mission, objectif_jour, objectif_semaine, autorisation, indicateur, cle)
select o, 1, n, s, m, 'Un état exact de son domaine', 'Rapprocher l’entreprise de 1 020 € encaissés', 'Donner des ordres aux agents. Aucune dépense, aucun retrait.', i, 'poste:' || c from (values
 (1,'Directeur général','Direction de l’entreprise','Faire avancer tous les agents et signaler les retards.','Agents à l’heure','orchestrateur'),
 (2,'Directeur des opérations','Opérations','Fixer les missions du jour et relancer ceux qui sont en retard.','Missions tenues','missions'),
 (3,'Directeur financier','Finances','Compter l’argent réellement gagné et dépensé.','Euros encaissés','financier'),
 (4,'Directeur technique','Technologie','Garder le registre intact et chaque trace vérifiable.','Registre intact','traceur'),
 (5,'Directeur marketing','Marketing','Dire quel canal amène de vraies visites.','Visites réelles','mesureur'),
 (6,'Directeur des ventes','Ventes','Créer, arrêter et relancer les agents de vente.','Ventes payées','brigadier'),
 (7,'Directeur de l’intelligence','Recherche','Commander les radars dans tous les pays.','Achats ouverts suivis','chef_radars'),
 (8,'Directeur de la sécurité (Gouverneur)','Sécurité et lois du système','Faire respecter les règles que personne ne peut contourner.','Règles actives','gouverneur'),
 (9,'Directeur des produits','Produits','Contrôler ce qui est mis en vente.','Produits contrôlés','controleur'),
 (10,'Directeur de la stratégie','Croissance','Choisir chaque jour l’action la plus utile.','Cap du jour suivi','visionnaire')) v(o, n, s, m, i, c) on conflict (id) do nothing;
insert into public.agents_ia (id, niveau, dept, chef, nom, specialite, mission, objectif_jour, objectif_semaine, autorisation, indicateur, cle)
select 10 + row_number() over (order by k, d.ordre), 2, d.code, case d.code when 'marche' then 7 when 'produits' then 9 when 'technique' then 4 when 'ecommerce' then 9 when 'marketing' then 5 when 'vente' then 6 when 'contenu' then 5 when 'automatisation' then 2 when 'finance' then 3 when 'client' then 2 when 'securite' then 8 else 10 end,
  case k when 1 then 'Directeur · ' when 2 then 'Responsable des résultats · ' when 3 then 'Responsable des blocages · ' else 'Responsable de l’apprentissage · ' end || d.nom, case k when 1 then 'Direction du département' when 2 then 'Contrôle des résultats' when 3 then 'Détection des problèmes' else 'Ce qui marche, ce qui échoue' end,
  case k when 1 then d.mission when 2 then 'Comparer les agents et montrer les meilleurs.' when 3 then 'Trouver les agents en alerte et ce qui les bloque.' else 'Repérer les agents dont les essais n’ont rien donné.' end, 'Un rapport chiffré', 'Un problème réglé', 'Coordonner son département. Aucune dépense.', 'Agents actifs', 'directeur:' || d.code || ':' || k
from public.departements d, generate_series(1, 4) k where k <= 3 or d.code in ('marche','produits','marketing','vente') on conflict (id) do nothing;
insert into public.agents_ia (id, niveau, dept, chef, nom, specialite, mission, objectif_jour, objectif_semaine)
select 50 + row_number() over (order by d.ordre, g), 3, d.code, (select a.id from public.agents_ia a where a.cle = 'directeur:' || d.code || ':1'), 'Agent en réserve · ' || d.nom, 'À affecter', 'Attend ' || d.attend || '.', 'Être prêt', 'Être affecté dès qu’il y a du travail'
from public.departements d, generate_series(1, d.quota) g on conflict (id) do nothing;
create or replace function public.slug(t text) returns text language sql stable set search_path to 'public', 'extensions' as $f$ select trim(both '-' from regexp_replace(lower(unaccent(t)), '[^a-z0-9]+', '-', 'g')) $f$;
-- Testeurs : ouvrent vraiment les pages du site
create or replace function public.agent_testeur() returns int language plpgsql security definer set search_path to 'public' as $f$
declare p record; n int; begin
  insert into pages_testees (url) select 'https://makcisscapital.com/' || x from unnest(array['index.html','app.html','catalogue.html','acheter.html','vendre.html','livrer.html','partenaires.html','comment-faire.html','contact.html','a-propos.html','materiel.html','je-cherche.html','radar-vip.html','outils.html','petit-commerce.html','tv.html','produit.html','boutique.html','reservation.html','accord.html','confidentialite.html','mentions-legales.html','sitemap.xml','data/videos-ia.json','data/devises.json']) x
    union select 'https://makcisscapital.com/marches/' || slug(v.secteur) || '-' || slug(n2.fr) || '.html' from radars_vip v join pays_noms n2 on n2.code = v.pays where v.ouverts >= 5
    union select 'https://makcisscapital.com/p/' || id || '.html' from produits where statut = 'publie' and vendeur_type = 'proprietaire' on conflict do nothing;
  update pages_testees t set code = coalesce(r.status_code, 0), vu_le = now(), demande = null from net._http_response r where r.id = t.demande;
  update pages_testees set demande = null, code = 0, vu_le = now() where demande is not null and lance_le < now() - interval '30 minutes';
  for p in select url from pages_testees where demande is null order by lance_le nulls first limit 25 loop update pages_testees set demande = net.http_get(p.url, '{}'::jsonb, '{"User-Agent":"MAKCISS-testeur"}'::jsonb, 15000), lance_le = now() where url = p.url; end loop;
  select count(*) into n from pages_testees where code is not null and code <> 200;
  return n; end $f$;
-- Le moteur de revenus : demande mesurée dans la base, ventes réelles ; le reste est une estimation, dite comme telle
create or replace function public.agent_moteur_revenus() returns int language plpgsql security definer set search_path to 'public' as $f$ begin
  update moteur_revenus m set demande = x.d, preuve = x.p, ventes = x.v, encaisse = x.e, maj_le = now() from (
    select 'commerce' c, (select count(*) from produits where statut = 'publie')::int d, (select count(*) from profils where role = 'vendeur' and statut = 'actif') || ' vendeur(s) actif(s)' p, (select count(*) from factures where type = 'commission' and statut = 'payee')::int v, (select coalesce(sum(montant), 0) from factures where type = 'commission' and statut = 'payee' and devise = 'EUR') e
    union all select 'physique', (select coalesce(sum(nb), 0) from visites_canal)::int, (select count(*) from produits where statut = 'publie' and vendeur_type = 'proprietaire') || ' produit(s) en vente', (select count(*) from reservations where statut in ('payee','commandee','livree'))::int, (select coalesce(sum(quantite * prix_unitaire), 0) from reservations where statut in ('payee','commandee','livree') and devise = 'EUR')
    union all select 'saas', (select count(*) from carnet)::int, (select count(distinct profil_id) from carnet) || ' carnet(s) utilisé(s)', (select count(*) from factures where type = 'abonnement' and statut = 'payee')::int, (select coalesce(sum(montant), 0) from factures where type = 'abonnement' and statut = 'payee' and devise = 'EUR')
    union all select 'pme', (select count(*) from tournee_lieux)::int, (select count(*) from tournee_lieux where vu_le is not null) || ' commerce(s) visité(s) sur ' || (select count(*) from tournee_lieux), 0, 0
    union all select 'prospects', (select coalesce(sum(ouverts), 0) from radars_vip)::int, (select count(*) from affaires where etape not like 'brouillon%') || ' invitation(s), ' || (select count(*) from affaires where etape in ('discussion','reponse_recue','conclue','gagnee')) || ' réponse(s)', (select count(*) from affaires where etape = 'gagnee')::int, 0
    union all select 'etudes', (select count(*) from radar_vip_abonnes where confirme_le is not null)::int, (select count(*) from radar_vip_abonnes where confirme_le is not null) || ' abonné(s) confirmé(s)', 0, 0
    union all select 'b2b', (select count(*) from profils where type_compte in ('fournisseur','usine'))::int, (select count(*) from profils where type_compte in ('fournisseur','usine')) || ' fournisseur(s) ou usine(s) inscrit(s)', 0, 0
    union all select 'affiliation', (select count(*) from produits_partenaires)::int, (select count(*) from produits_partenaires) || ' produit(s) partenaire(s)', (select count(*) from ventes_partenaires where paye_le is not null)::int, (select coalesce(sum(commission), 0) from ventes_partenaires where paye_le is not null and devise = 'EUR')) x where x.c = m.code;
  update moteur_revenus set preuve = coalesce(preuve, 'Aucune preuve de demande pour l’instant'), score = least(100, round(least(40, ventes * 20) + least(20, 6 * ln((demande + 1)::numeric)) + 4 * coalesce(recurrence, 0) + 3 * (5 - coalesce(concurrence, 5)) + case when lancement like 'Déjà%' then 8 else 0 end))::int, maj_le = now() where ordre > 0;
  update moteur_revenus set decision = case when ventes >= 3 then 'à développer' when ventes > 0 then 'preuve trouvée' when lancement like 'Déjà%' or code in ('physique','prospects') then 'en essai' else 'à prouver' end where ordre > 0;
  return (select count(*) from moteur_revenus where ventes > 0); end $f$;
