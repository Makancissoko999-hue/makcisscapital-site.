-- La boucle : les maisons expliquent les achats publics → leurs phrases remplissent les pages lues par Google → on compte ce que les visiteurs lisent
-- → les maisons utiles reçoivent plus de travail. Personne n'a besoin d'intervenir.
alter table public.pays_noms add column en text;
update public.pays_noms p set en = x.en from (values ('ALB','Albania'),('AUT','Austria'),('BEL','Belgium'),('BGR','Bulgaria'),('BIH','Bosnia and Herzegovina'),('CAN','Canada'),('CHE','Switzerland'),('CYP','Cyprus'),('CZE','Czechia'),('DEU','Germany'),('DNK','Denmark'),('ESP','Spain'),('EST','Estonia'),('FIN','Finland'),('FRA','France'),('GBR','United Kingdom'),('GHA','Ghana'),('GRC','Greece'),('HRV','Croatia'),('HUN','Hungary'),('IRL','Ireland'),('ISL','Iceland'),('ITA','Italy'),('JOR','Jordan'),('LTU','Lithuania'),('LUX','Luxembourg'),('LVA','Latvia'),('MDA','Moldova'),('MKD','North Macedonia'),('MLT','Malta'),('MNE','Montenegro'),('NLD','Netherlands'),('NOR','Norway'),('POL','Poland'),('PRT','Portugal'),('ROU','Romania'),('SRB','Serbia'),('SVK','Slovakia'),('SVN','Slovenia'),('SWE','Sweden'),('TUR','Turkey'),('UKR','Ukraine')) x(c, en) where x.c = p.code;
alter table public.radar_vip_abonnes drop constraint radar_vip_abonnes_langue_check; alter table public.radar_vip_abonnes add constraint radar_vip_abonnes_langue_check check (langue in ('fr','es','en'));

-- Des nombres par jour, par page et par origine. Aucun nom, aucune adresse, aucun cookie.
create table public.visites_pages (jour date not null default current_date, page text not null, origine text not null, nb int not null default 1, primary key (jour, page, origine));
create table public.marches_poids (secteur text not null, pays text not null, visites int not null default 0, inscrits int not null default 0, poids smallint not null default 0, maj_le timestamptz not null default now(), primary key (secteur, pays));
alter table public.visites_pages enable row level security; alter table public.marches_poids enable row level security;
revoke all on public.visites_pages, public.marches_poids from anon, authenticated;
alter table public.maisons_travaux add column bonus int not null default 0;

-- Le nom d'une page, calculé comme dans scripts/pages_marches.py
create or replace function public.cle_page(t text) returns text language sql immutable set search_path to 'public' as $f$ select trim(both '-' from regexp_replace(translate(lower(t), 'àâäáãéèêëíîïìóôöòõúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z0-9]+', '-', 'g')) $f$;
create or replace function public.visite_page(p_page text, p_canal text default '') returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if coalesce(p_page, '') !~ '^(marches|metiers)/[a-z0-9-]{1,90}$' then return; end if;
  if (select count(*) from visites_pages where jour = current_date) >= 3000 and not exists (select 1 from visites_pages where jour = current_date and page = p_page and origine = canal_connu(p_canal)) then return; end if;
  insert into visites_pages (page, origine) values (p_page, canal_connu(p_canal)) on conflict (jour, page, origine) do update set nb = least(visites_pages.nb + 1, 100000); end $f$;

-- Chaque heure : ce qui attire du monde reçoit plus de travail, et une page encore pauvre en explications passe d'abord
create or replace function public.agent_boussole() returns int language plpgsql security definer set search_path to 'public' as $f$ declare v int; a int; b record; begin
  if agents_arretes() then return 0; end if;
  insert into marches_poids as m (secteur, pays, visites, inscrits, poids, maj_le)
    select r.secteur, r.pays, coalesce(x.n, 0), coalesce(i.n, 0), least(100, coalesce(x.n, 0) + 25 * coalesce(i.n, 0)), now() from radars_vip r join pays_noms p on p.code = r.pays
      left join (select regexp_replace(page, '-(es|en)$', '') g, sum(nb)::int n from visites_pages where jour > current_date - 28 and page like 'marches/%' group by 1) x on x.g = 'marches/' || cle_page(r.secteur) || '-' || cle_page(p.fr)
      left join (select secteur, pays, count(*)::int n from radar_vip_abonnes where confirme_le is not null and arrete_le is null group by 1, 2) i on i.secteur = r.secteur and i.pays = r.pays
    on conflict (secteur, pays) do update set visites = excluded.visites, inscrits = excluded.inscrits, poids = excluded.poids, maj_le = now();
  update maisons_travaux t set bonus = z.b from (select f.id, coalesce(m.poids, 0) * 10 + case when r.ouverts >= 5 and coalesce(g.n, 0) < 6 then 500 else 0 end b from maisons_travaux f
      left join marches_poids m on m.secteur = f.entree->>'secteur' and m.pays = f.entree->>'pays' left join radars_vip r on r.secteur = f.entree->>'secteur' and r.pays = f.entree->>'pays'
      left join (select entree->>'secteur' s, entree->>'pays' p, count(*) n from maisons_travaux where statut = 'bon' and cle like 'radar:%' and (entree->>'date_limite')::date >= current_date + 3 group by 1, 2) g on g.s = f.entree->>'secteur' and g.p = f.entree->>'pays'
    where f.statut = 'libre' and f.cle like 'radar:%') z where z.id = t.id and t.bonus <> z.b;
  delete from visites_pages where jour < current_date - 400;
  select coalesce(sum(nb), 0) into v from visites_pages where jour > current_date - 7; select count(*) into a from radar_vip_abonnes where confirme_le is not null and arrete_le is null;
  select m.secteur, n.fr into b from marches_poids m join pays_noms n on n.code = m.pays where m.poids > 0 order by m.poids desc, m.visites desc limit 1;
  insert into prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('boussole', 'Agent Boussole', 'Apprendre des visiteurs', 'Compte ce que les visiteurs lisent et donne plus de travail aux maisons dont les pages attirent du monde.', array['Inventer une visite', 'Garder un nom ou une adresse'], 2, 'base', 'chaque heure', 88, 'Direction') on conflict (code) do nothing;
  perform agent_passage('boussole', v || ' visite(s) de pages en 7 jours · ' || a || ' abonné(s)' || case when b.secteur is null then ' · pas encore assez de visites pour choisir' else ' · priorité : ' || b.secteur || ', ' || b.fr end);
  -- Une fois par semaine, la leçon part à l'école, seulement avec des chiffres réels
  if v >= 20 and not exists (select 1 from prive_academie where auteur = 'Agent Boussole' and cree_le > now() - interval '7 days') then
    insert into prive_academie (theme, titre, contenu, source, auteur) select 'Ce que les agents apprennent', 'Ce que les visiteurs lisent, semaine du ' || to_char(now(), 'DD/MM/YYYY'), 'Visites réelles comptées en 28 jours, par marché : ' || string_agg(x.s || ' (' || x.fr || ') : ' || x.visites || ' visite(s), ' || x.inscrits || ' abonné(s)', ' ; ') || '. Les maisons travaillent d’abord sur les marchés que les visiteurs lisent, sans abandonner les autres.', 'visites comptées par MAKCISS', 'Agent Boussole'
      from (select m.secteur s, n.fr, m.visites, m.inscrits from marches_poids m join pays_noms n on n.code = m.pays where m.poids > 0 order by m.poids desc limit 8) x having count(*) > 0; end if;
  return v; end $f$;

-- Les travaux à faire : au plus huit par marché d'abord, pour que toutes les pages aient des explications
create or replace function public.maisons_remplir() returns int language plpgsql security definer set search_path to 'public' as $f$ declare n int; begin
  delete from maisons_travaux where statut = 'libre' and essais = 0 and cle like 'radar:%' and (entree->>'date_limite')::date < current_date + 3;
  insert into maisons_travaux (maison, cle, titre, entree, prio) select z.maison, z.cle, z.titre, z.entree, z.prio from (select y.*, row_number() over (partition by y.maison order by (y.rang > 8), y.publie desc, y.cle) k from (select coalesce(m.code, 'monde') maison, 'radar:' || r.id cle, left(r.titre, 140) titre, jsonb_build_object('titre', left(r.titre, 500), 'acheteur', left(coalesce(r.acheteur, ''), 160), 'pays', r.pays, 'secteur', r.secteur, 'date_limite', r.date_limite, 'lien', r.lien) entree, (r.publie - date '2026-01-01') prio, r.publie,
      row_number() over (partition by r.secteur, r.pays order by r.publie desc, r.id) rang from prive_radar r left join maisons m on r.pays = any(m.pays) where r.secteur is not null and r.date_limite >= current_date + 7 and not exists (select 1 from maisons_travaux t where t.cle = 'radar:' || r.id)) y) z
    where z.k <= greatest(0, 300 - (select count(*) from maisons_travaux f where f.maison = z.maison and f.statut = 'libre')) on conflict do nothing; get diagnostics n = row_count;
  insert into maisons_travaux (maison, cle, titre, entree, prio) select 'fournisseurs', 'fournisseur:' || f.id, left(f.nom || ' · ' || f.contrat, 140), jsonb_build_object('entreprise', left(f.nom, 120), 'contrat', left(f.contrat, 400), 'secteur', f.secteur, 'pays', f.pays, 'lien', f.lien), (f.email is not null)::int * 2 + (f.site_web is not null)::int
    from prive_fournisseurs f where length(coalesce(f.contrat, '')) >= 20 and f.publie > current_date - 365 and not exists (select 1 from maisons_travaux t where t.cle = 'fournisseur:' || f.id) order by (f.email is not null) desc, (f.site_web is not null) desc, f.publie desc limit greatest(0, 300 - (select count(*) from maisons_travaux where maison = 'fournisseurs' and statut = 'libre')) on conflict do nothing;
  delete from maisons_travaux where fini_le < now() - interval '180 days'; perform agent_boussole(); return n; end $f$;

-- Les pages publiques : les achats déjà expliqués et relus passent d'abord
create or replace function public.radar_pages() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('s', v.secteur, 'p', v.pays, 'fr', n.fr, 'es', n.es, 'en', n.en, 'n', v.ouverts, 'ex', (select coalesce(jsonb_agg(x), '[]') from (select r.titre, r.date_limite, left(r.acheteur, 160) acheteur, r.lien, jsonb_build_object('fr', t.sortie->'fr', 'es', t.sortie->'es', 'en', t.sortie->'en') simple from prive_radar r left join maisons_travaux t on t.cle = 'radar:' || r.id and t.statut = 'bon'
    where r.secteur = v.secteur and r.pays = v.pays and coalesce(r.date_limite, r.publie + 30) >= current_date + 3 order by (t.id is null), r.publie desc, r.id desc limit 8) x)) order by v.ouverts desc), '[]') from radars_vip v join pays_noms n on n.code = v.pays where v.ouverts >= 5 $f$;

do $m$ declare s text; d text; begin
  -- Les maisons utiles travaillent jusqu'à trois fois plus ; aucune ne s'arrête
  s := pg_get_functiondef('public.maisons_prendre'::regproc);
  d := replace(s, 'select m.code, (select count(*) from maisons_travaux f where f.maison = m.code and f.fini_le', 'select m.code, ((select count(*) from maisons_travaux f where f.maison = m.code and f.fini_le');
  d := replace(d, 'f.statut in (''pris'',''relu'')) n from maisons m', 'f.statut in (''pris'',''relu''))) / (1 + least(2, (select coalesce(sum(p.poids), 0) from marches_poids p where p.pays = any(m.pays)) / 50.0)) n from maisons m');
  d := replace(d, 'order by f.prio desc, f.id limit 1', 'order by f.prio + f.bonus desc, f.id limit 1');
  if d not like '%select m.code, ((select%' or d not like '%/ (1 + least(2%' or d not like '%f.prio + f.bonus desc%' then raise exception 'maisons_prendre'; end if; execute d;
  s := pg_get_functiondef('public.radar_abonner'::regproc); d := replace(s, 'case when p->>''langue'' = ''es'' then ''es'' else ''fr'' end', 'case when p->>''langue'' in (''es'',''en'') then p->>''langue'' else ''fr'' end'); if d = s then raise exception 'radar_abonner'; end if; execute d;
  -- L'alerte par email porte aussi la phrase simple, dans la langue de l'abonné
  s := pg_get_functiondef('public.radar_courrier'::regproc); d := replace(replace(s, 'case t.langue when ''es'' then p.es else p.fr end', 'case t.langue when ''es'' then p.es when ''en'' then p.en else p.fr end'), 'select r.id, r.titre, r.acheteur, r.date_limite, r.lien from prive_radar r', 'select r.id, r.titre, r.acheteur, r.date_limite, r.lien, (select w.sortie->>t.langue from maisons_travaux w where w.cle = ''radar:'' || r.id and w.statut = ''bon'') simple from prive_radar r'); if d not like '%p.en%' or d not like '%w.sortie%' then raise exception 'radar_courrier'; end if; execute d;
  s := pg_get_functiondef('public.radar_public'::regproc); d := replace(s, '''es'', n.es,', '''es'', n.es, ''en'', n.en,'); if d = s then raise exception 'radar_public'; end if; execute d;
  s := pg_get_functiondef('public.radar_abonnement'::regproc); d := replace(s, 'jsonb_build_object(''fr'', fr, ''es'', es)', 'jsonb_build_object(''fr'', fr, ''es'', es, ''en'', en)'); if d = s then raise exception 'radar_abonnement'; end if; execute d;
  s := pg_get_functiondef('public.maisons_fondateur'::regproc); d := replace(s, 'return jsonb_build_object(''ecole'',', 'return jsonb_build_object(''lecture'', jsonb_build_object(''visites'', (select coalesce(sum(nb), 0) from visites_pages where jour > current_date - 7), ''abonnes'', (select count(*) from radar_vip_abonnes where confirme_le is not null and arrete_le is null), ''expliques'', (select count(*) from maisons_travaux where statut = ''bon'' and cle like ''radar:%''), ''origines'', (select coalesce(jsonb_agg(x), ''[]'') from (select origine, sum(nb) nb from visites_pages where jour > current_date - 7 group by 1 order by 2 desc limit 5) x), ''marches'', (select coalesce(jsonb_agg(x), ''[]'') from (select m.secteur, n.fr pays, m.visites, m.inscrits from marches_poids m join pays_noms n on n.code = m.pays where m.poids > 0 order by m.poids desc, m.visites desc limit 5) x)), ''ecole'','); if d = s then raise exception 'maisons_fondateur'; end if; execute d;
end $m$;
-- Deux fautes passées entre les mailles, trouvées en relisant : ces travaux sont refaits avant d'être publiés
update public.maisons_travaux set statut = 'libre', sortie = null, essais = 1, prio = 0, fini_le = null, motif = case when entree->>'lien' like '%908121-2026' then 'Ce sont des véhicules de route, pas des bateaux' else 'En espagnol, papier hygiénique se dit « papel higiénico »' end where statut = 'bon' and (entree->>'lien' like '%/908121-2026' or entree->>'lien' like '%/907959-2026');
delete from public.maisons_travaux where statut = 'libre' and essais = 0; select public.maisons_remplir();
revoke all on function public.cle_page(text), public.visite_page(text, text), public.agent_boussole() from public, anon, authenticated;
grant execute on function public.visite_page(text, text) to anon, authenticated;
select cron.schedule('agent-boussole', '24 * * * *', 'select public.agent_boussole()');
