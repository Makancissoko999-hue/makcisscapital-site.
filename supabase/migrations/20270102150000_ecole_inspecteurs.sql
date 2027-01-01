-- L'École se surveille seule. Une leçon neuve n'entre en classe qu'après deux contrôles faits par deux inspecteurs différents.
-- Inspecteur du métier : il ne connaît pas la classe annoncée, il doit la retrouver. Inspecteur de la vérité : il relit la leçon à côté de sa source et des leçons voisines.
-- S'ils ne sont pas d'accord, le chef de la famille tranche. Des leçons pièges, déjà jugées, vérifient les inspecteurs eux-mêmes.
alter table ecole_lecons add column if not exists en_controle boolean not null default false;
alter table ecole_lecons add column if not exists controle_le timestamptz;
create table if not exists ecole_inspecteurs (agent_id integer primary key references agents_ia(id), famille text not null, role text not null check (role in ('metier', 'verite', 'chef')), depuis timestamptz not null default now());
create table if not exists ecole_inspections (id bigserial primary key, lecon_id bigint not null references ecole_lecons(id), inspecteur integer not null references ecole_inspecteurs(agent_id), role text not null, piege boolean not null default false, attendu boolean, source_id uuid,
  pris_le timestamptz not null default now(), rendu_le timestamptz, avis boolean, raison text);
create index if not exists ecole_inspections_lecon on ecole_inspections (lecon_id, role);
create index if not exists ecole_inspections_inspecteur on ecole_inspections (inspecteur, pris_le desc);
alter table ecole_inspecteurs enable row level security; alter table ecole_inspections enable row level security;
revoke all on ecole_inspecteurs, ecole_inspections from public, anon, authenticated;

-- Le besoin se calcule : leçons des dernières 24 h et relecture de chaque leçon tous les 30 jours. Un inspecteur fait 150 contrôles par jour au plus ; un par famille au minimum
create or replace function ecole_besoin() returns table (famille text, role text, par_jour integer, besoin integer, en_poste integer) language sql stable security definer set search_path to 'public' as $f$
  with f as (select b.famille, count(l.id) filter (where l.cree_le > now() - interval '24 hours') + ceil(count(l.id) filter (where not l.hors_sujet and not l.a_remplacer) / 30.0) n from ecole_branches b left join ecole_lecons l on l.branche = b.id group by 1)
  select f.famille, r.role, k.t::int, least(3, greatest(1, ceil(k.t / 150.0)))::int, (select count(*) from ecole_inspecteurs i where i.famille = f.famille and i.role = r.role)::int
  from f cross join (values ('metier', 1.0), ('verite', 1.0), ('chef', 0.3)) r(role, part) cross join lateral (select ceil(f.n * r.part) t) k $f$;

-- Il manque un inspecteur : le meilleur élève libre de la famille prend le poste
create or replace function ecole_equipe_ajuster() returns integer language plpgsql security definer set search_path to 'public' as $f$
declare b record; a int; n int := 0; begin
  for b in select * from ecole_besoin() loop
    while b.en_poste < b.besoin loop
      select e.agent_id into a from ecole_eleves e join agents_ia g on g.id = e.agent_id join ecole_branches c on c.id = e.branche where c.famille = b.famille and not e.en_poste and g.statut = 'reserve' and g.cle = 'eleve:' || g.id
        and (select count(*) from ecole_eleves z where z.branche = e.branche and not z.en_poste) >= 6 order by e.note desc nulls last, e.examens desc, e.agent_id limit 1;
      exit when a is null;
      insert into ecole_inspecteurs (agent_id, famille, role) values (a, b.famille, b.role);
      update ecole_eleves set en_poste = true, pris_le = null where agent_id = a;
      update agents_ia set cle = 'ei:' || a, dept = 'innovation', statut = 'actif', nom = left(case b.role when 'metier' then 'Inspecteur du métier · ' when 'verite' then 'Inspecteur de la vérité · ' else 'Chef des inspecteurs · ' end || b.famille, 120), specialite = 'Contrôle de l’École', mission = 'Contrôler chaque leçon avant qu’elle entre en classe.', passage = now(), depuis = now() where id = a;
      b.en_poste := b.en_poste + 1; n := n + 1; a := null;
    end loop;
  end loop; return n; end $f$;

-- Un inspecteur qui se trompe sur les pièges ne décide plus seul : le chef relit derrière lui
create or replace function ecole_inspecteur_note(p_agent integer) returns integer language sql stable security definer set search_path to 'public' as $f$
  select case when count(*) >= 5 then round(100.0 * count(*) filter (where avis = attendu) / count(*))::int end from (select avis, attendu from ecole_inspections where inspecteur = p_agent and piege and rendu_le is not null order by rendu_le desc limit 20) z $f$;

-- Frein : si les inspecteurs refusent plus de la moitié des 40 dernières leçons, on ne touche plus aux anciennes et le fondateur est prévenu
create or replace function ecole_inspection_saine() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select count(*) < 40 or count(*) filter (where hors_sujet or a_remplacer) * 2 <= count(*) from (select hors_sujet, a_remplacer from ecole_lecons where controle_le is not null order by controle_le desc limit 40) z $f$;

create or replace function ecole_a_controler() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare l ecole_lecons; r text; i int; p boolean := false; att boolean; src uuid; x bigint; fam text; s prive_academie; begin
  if agents_arretes() or not exists (select 1 from ecole_inspecteurs) then return null; end if;
  perform pg_advisory_xact_lock(778133);
  delete from ecole_inspections where rendu_le is null and pris_le < now() - interval '30 minutes';
  select z.id, z.role into x, r from (select c.id, c.en_controle, c.controle_le, c.branche, case when not coalesce(v.m, false) then 'metier' when not coalesce(v.v, false) then 'verite' when v.rendus = 2 then 'chef' end role
      from ecole_lecons c left join lateral (select bool_or(k.role = 'metier') m, bool_or(k.role = 'verite') v, bool_or(k.role = 'chef') c, count(*) filter (where k.rendu_le is not null and k.role <> 'chef') rendus from ecole_inspections k where k.lecon_id = c.id and not k.piege and k.pris_le > coalesce(c.controle_le, '-infinity')) v on true
      where not c.hors_sujet and not c.a_remplacer and coalesce(c.source, '') not like 'Leçon MAKCISS%' and (c.en_controle or (ecole_inspection_saine() and (c.controle_le is null or c.controle_le < now() - interval '30 days'))) and not coalesce(v.c, false)) z
    where z.role is not null order by z.en_controle desc, (z.role = 'chef') desc, z.controle_le nulls first, z.id limit 1;
  if x is null then return null; end if;
  -- Une fois sur douze, une leçon piège déjà jugée prend la place : l'inspecteur n'en sait rien
  if r <> 'chef' and random() < 1.0 / 12 then
    p := true; att := r = 'metier' and random() < 0.5;
    if r = 'metier' then select c.id into x from ecole_lecons c where case when att then not c.hors_sujet and not c.a_remplacer and c.source like 'Leçon MAKCISS%' and c.branche > 100 else c.hors_sujet and exists (select 1 from ecole_controles k where k.lecon_id = c.id and k.detail like '%relue le 1er janvier%') end order by random() limit 1;
    else -- la source d'une autre leçon : il doit voir que les faits n'y sont pas
      select c.id into x from ecole_lecons c where c.controle_le is not null and not c.hors_sujet and not c.a_remplacer and c.academie_id is not null order by random() limit 1;
      select o.academie_id into src from ecole_lecons o join prive_academie a on a.id = o.academie_id where o.branche <> (select branche from ecole_lecons where id = x) and not o.hors_sujet and length(a.contenu) > 600 order by random() limit 1;
    end if;
    if x is null or (r = 'verite' and src is null) then return null; end if;
  end if;
  select * into l from ecole_lecons where id = x; select famille into fam from ecole_branches where id = l.branche;
  select n.agent_id into i from ecole_inspecteurs n where n.famille = fam and n.role = r order by (select max(k.pris_le) from ecole_inspections k where k.inspecteur = n.agent_id) nulls first limit 1;
  if i is null then return null; end if;
  src := coalesce(src, l.academie_id); select * into s from prive_academie where id = src;
  insert into ecole_inspections (lecon_id, inspecteur, role, piege, attendu, source_id, pris_le) values (l.id, i, r, p, case when p then att end, src, clock_timestamp()) returning id into x;
  return jsonb_build_object('genre', 'controle', 'id', x, 'role', r, 'inspecteur', i, 'titre', l.titre, 'contenu', l.contenu)
    || case when r = 'metier' then jsonb_build_object('classes', (select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'sujet', c.sujet) order by random()) from (select id, nom, sujet from ecole_branches where id = l.branche union all (select id, nom, sujet from ecole_branches where famille <> fam order by random() limit 4)) c))
       else jsonb_build_object('classe', (select nom || ' : ' || sujet from ecole_branches where id = l.branche), 'source', left(coalesce(s.contenu, ''), 4500), 'source_titre', s.titre,
         'voisines', (select coalesce(jsonb_agg(jsonb_build_object('titre', v.titre, 'contenu', left(v.contenu, 500))), '[]') from (select titre, contenu from ecole_lecons where branche = l.branche and id <> l.id and not hors_sujet and not a_remplacer and not en_controle order by extensions.similarity(titre || ' ' || contenu, l.titre || ' ' || l.contenu) desc limit 2) v)) end
    || case when r = 'chef' then jsonb_build_object('avis', (select jsonb_agg(jsonb_build_object('role', k.role, 'avis', k.avis, 'raison', k.raison)) from ecole_inspections k where k.lecon_id = l.id and not k.piege and k.role <> 'chef' and k.rendu_le is not null and k.pris_le > coalesce(l.controle_le, '-infinity'))) else '{}' end; end $f$;

create or replace function ecole_controle_rendre(p_id bigint, p_avis boolean, p_choix integer, p_raison text) returns text language plpgsql security definer set search_path to 'public' as $f$
declare k ecole_inspections; l ecole_lecons; m boolean; v boolean; c boolean; sur boolean; ok boolean; pourquoi text; begin
  select * into k from ecole_inspections where id = p_id and rendu_le is null for update; if k.id is null then return 'trop tard'; end if;
  select * into l from ecole_lecons where id = k.lecon_id for update;
  update ecole_inspections set rendu_le = now(), raison = left(p_raison, 300), avis = coalesce(p_avis, false) and (k.role <> 'metier' or p_choix is not distinct from l.branche::int) where id = p_id;
  update agents_ia set passage = now() where id = k.inspecteur;
  if k.piege then return 'rendu'; end if;
  select bool_or(avis) filter (where role = 'metier'), bool_or(avis) filter (where role = 'verite'), bool_or(avis) filter (where role = 'chef'), bool_and(coalesce(ecole_inspecteur_note(inspecteur), 100) >= 80) filter (where role <> 'chef'), string_agg(raison, ' · ') filter (where avis is false)
    into m, v, c, sur, pourquoi from ecole_inspections where lecon_id = l.id and not piege and rendu_le is not null and pris_le > coalesce(l.controle_le, '-infinity');
  if c is not null then ok := c; -- une ancienne leçon ne sort qu'avec trois refus : deux inspecteurs et leur chef
  elsif m is null or v is null or m <> v or (m and not sur) or (not m and not l.en_controle) then return 'rendu'; else ok := m; end if;
  update ecole_lecons set en_controle = false, controle_le = clock_timestamp(), hors_sujet = hors_sujet or (not ok and not m), a_remplacer = a_remplacer or (not ok and m) where id = l.id;
  if not ok then insert into ecole_controles (quoi, lecon_id, detail) values ('refusée par les inspecteurs', l.id, left(l.titre || ' : ' || coalesce(pourquoi, ''), 400)); end if;
  return case when ok then 'acceptée' else 'refusée' end; end $f$;

-- Le surveillant passe toutes les cinq minutes. Le fondateur n'est prévenu que s'il y a un vrai problème
create or replace function ecole_inspection_bilan() returns text language plpgsql security definer set search_path to 'public' as $f$
declare att int; vieux interval; pb text[] := '{}'; faibles int; pauvres int; renfort int; begin
  renfort := ecole_equipe_ajuster();
  select count(*), now() - min(cree_le) into att, vieux from ecole_lecons where en_controle and not hors_sujet and not a_remplacer;
  select count(*) into faibles from ecole_inspecteurs where ecole_inspecteur_note(agent_id) < 80;
  select count(*) into pauvres from ecole_branches b where (select count(*) from ecole_lecons l where l.branche = b.id and not l.hors_sujet and not l.a_remplacer and not l.en_controle) < 3;
  if vieux > interval '24 hours' then pb := pb || (att || ' leçon(s) attendent un contrôle, la plus ancienne depuis plus d’un jour'); end if;
  if faibles >= 4 then pb := pb || (faibles || ' inspecteurs se trompent trop souvent sur les leçons pièges'); end if;
  if att > 0 and not exists (select 1 from ecole_inspections where rendu_le > now() - interval '6 hours') then pb := pb || 'aucun contrôle depuis six heures'::text; end if;
  if not ecole_inspection_saine() then pb := pb || 'les inspecteurs refusent plus d’une leçon sur deux, les anciennes leçons ne bougent plus'::text; end if;
  if exists (select 1 from ecole_besoin() where en_poste < besoin) then pb := pb || 'il manque un inspecteur'::text; end if;
  if cardinality(pb) > 0 then insert into prive_alertes (agent, gravite, titre, detail, empreinte) values ('controleur-ecole', 'attention', 'L’École a besoin de vous', array_to_string(pb, ' · '), 'ecole-' || to_char(now(), 'YYYYMMDD')) on conflict (empreinte) do update set detail = excluded.detail where prive_alertes.statut = 'ouverte';
  else update prive_alertes set statut = 'traitee' where agent = 'controleur-ecole' and empreinte like 'ecole-%' and statut = 'ouverte'; end if;
  update agents_ia set passage = now() where cle like 'ei:%' and att = 0;
  return (select count(*) from ecole_inspecteurs) || ' inspecteurs · ' || att || ' en contrôle · ' || (select count(*) from ecole_inspections where rendu_le > now() - interval '24 hours') || ' contrôles en 24 h · ' || pauvres || ' classe(s) à enrichir'; end $f$;

create or replace function travail_ecole() returns table (cle text, dept text, prio numeric, nom text, specialite text, mission text, jour text, semaine text, outils text[], indicateur text, etat text, resultat text, mesure numeric, passage timestamptz) language sql stable security definer set search_path to 'public' as $f$
  select 'ei:' || i.agent_id, 'innovation', 80::numeric, a.nom, 'Contrôle de l’École', case i.role when 'metier' then 'Retrouver la classe d’une leçon sans la connaître. Une leçon étrangère au métier ne passe pas.' when 'verite' then 'Relire chaque leçon à côté de sa source. Un fait inventé ou contraire ne passe pas.' else 'Trancher quand deux inspecteurs ne sont pas d’accord.' end,
    'Aucune leçon en attente', 'Aucune fausse leçon en classe', array['Leçons', 'Sources'], 'Contrôles en 24 h', 'actif', k.n || ' contrôle(s) en 24 h · ' || k.non || ' refus' || coalesce(' · pièges réussis : ' || ecole_inspecteur_note(i.agent_id) || ' %', ''), k.n::numeric, a.passage
  from ecole_inspecteurs i join agents_ia a on a.id = i.agent_id cross join lateral (select count(*) n, count(*) filter (where avis is false and not piege) non from ecole_inspections z where z.inspecteur = i.agent_id and z.rendu_le > now() - interval '24 hours') k $f$;

-- Brancher l'équipe sur ce qui existe. Chaque morceau doit être trouvé, sinon tout s'annule
do $do$ declare d text; n text; c record; begin
  for c in select * from (values
    ('ecole_servir(smallint)', 'not l.hors_sujet and not l.a_remplacer', 'not l.hors_sujet and not l.a_remplacer and not l.en_controle'),
    ('ecole_menu_refaire()', 'where not l.hors_sujet and not l.a_remplacer', 'where not l.hors_sujet and not l.a_remplacer and not l.en_controle'),
    ('travail_reel()', 'union all select * from travail_tiktok()', 'union all select * from travail_tiktok() union all select * from travail_ecole()'),
    ('ecole_controleur()', 'perform agent_passage(''controleur-ecole'', txt)', 'txt := txt || '' · '' || ecole_inspection_bilan(); perform agent_passage(''controleur-ecole'', txt)'),
    ('ecole_rendre_lecon(uuid,boolean,integer[],text,text,jsonb)', 'insert into ecole_lecons (branche, titre, contenu, source, academie_id) values (b, left(p_titre, 160), c, left(coalesce(nullif(a.source, ''''), a.auteur, ''Académie MAKCISS''), 200), p_id)', 'insert into ecole_lecons (branche, titre, contenu, source, academie_id, en_controle) values (b, left(p_titre, 160), c, left(coalesce(nullif(a.source, ''''), a.auteur, ''Académie MAKCISS''), 200), p_id, coalesce(a.source, '''') not like ''Leçon MAKCISS%'')'),
    ('ecole_branche(integer)', 'where branche = p_id and not a_remplacer and not hors_sujet', 'where branche = p_id and not a_remplacer and not hors_sujet and not en_controle'),
    ('ecole_tableau()', '''lecons'', (select count(*) from ecole_lecons where not a_remplacer and not hors_sujet)', '''lecons'', (select count(*) from ecole_lecons where not a_remplacer and not hors_sujet and not en_controle)'),
    ('ecole_tableau()', '(select count(*) from ecole_lecons l where l.branche = b.id and not l.a_remplacer and not l.hors_sujet)', '(select count(*) from ecole_lecons l where l.branche = b.id and not l.a_remplacer and not l.hors_sujet and not l.en_controle)'),
    ('ecole_tableau()', 'and not l.a_remplacer and not l.hors_sujet)) order by d)', 'and not l.a_remplacer and not l.hors_sujet and not l.en_controle)) order by d)'),
    ('ecole_tableau()', '''attente'', ', '''inspection'', ecole_inspection_tableau(), ''attente'', ')) v(f, a, b) loop
    d := pg_get_functiondef(('public.' || c.f)::regprocedure); n := replace(d, c.a, c.b); if n = d then raise exception 'Morceau introuvable dans %', c.f; end if; execute n;
  end loop; end $do$;

create or replace function ecole_inspection_tableau() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('equipe', (select coalesce(jsonb_agg(jsonb_build_object('id', i.agent_id, 'famille', i.famille, 'role', i.role, 'jour', (select count(*) from ecole_inspections k where k.inspecteur = i.agent_id and k.rendu_le > now() - interval '24 hours'), 'note', ecole_inspecteur_note(i.agent_id)) order by i.famille, i.role), '[]') from ecole_inspecteurs i),
    'besoin', (select sum(besoin) from ecole_besoin()), 'attendent', (select count(*) from ecole_lecons where en_controle and not hors_sujet and not a_remplacer),
    'reste', (select count(*) from ecole_lecons where not en_controle and controle_le is null and not hors_sujet and not a_remplacer and coalesce(source, '') not like 'Leçon MAKCISS%'),
    'acceptees', (select count(*) from ecole_lecons where controle_le > now() - interval '24 hours' and not hors_sujet and not a_remplacer), 'refusees', (select count(*) from ecole_controles where quoi = 'refusée par les inspecteurs' and le > now() - interval '24 hours'),
    'derniers_refus', (select coalesce(jsonb_agg(z), '[]') from (select detail, le from ecole_controles where quoi = 'refusée par les inspecteurs' order by le desc limit 5) z),
    'pieges', (select jsonb_build_object('n', count(*), 'justes', count(*) filter (where avis = attendu)) from ecole_inspections where piege and rendu_le > now() - interval '7 days')) $f$;
revoke all on function ecole_besoin(), ecole_equipe_ajuster(), ecole_inspecteur_note(integer), ecole_a_controler(), ecole_controle_rendre(bigint, boolean, integer, text), ecole_inspection_bilan(), ecole_inspection_saine(), travail_ecole(), ecole_inspection_tableau() from public, anon, authenticated;
grant execute on function ecole_a_controler(), ecole_controle_rendre(bigint, boolean, integer, text) to service_role;
update prive_postes set mission = mission || ' Il dirige aussi les inspecteurs : aucune leçon neuve n’entre en classe sans leur accord.' where code = 'controleur-ecole' and mission not like '%inspecteurs%';
select ecole_equipe_ajuster();
