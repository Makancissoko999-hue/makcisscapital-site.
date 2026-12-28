-- Quatorze portes de revenus réguliers : une formule vidéo par mois, son renouvellement, et l'argent vraiment reçu porte par porte.
-- Rien n'est estimé, rien n'est prélevé tout seul : le client accepte et paie chaque mois.

-- 1. La formule « 4 vidéos par mois »
alter table public.commandes_video drop constraint if exists commandes_video_offre_check;
alter table public.commandes_video add constraint commandes_video_offre_check check (offre in ('une','trois','cinq','montage','mois'));
alter table public.commandes_video add column if not exists suite_de bigint references public.commandes_video(id);
create unique index if not exists commandes_video_suite_unique on public.commandes_video (suite_de) where statut not in ('annulee','refusee');

do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.video_demander(jsonb)'::regprocedure);
  if d not like '%''montage'',''mois''%' then
    n := replace(d, 'in (''une'',''trois'',''cinq'',''montage'')', 'in (''une'',''trois'',''cinq'',''montage'',''mois'')');
    if n = d then raise exception 'video_demander a changé : à relire'; end if; execute n; end if;
  d := pg_get_functiondef('public.video_contrat(public.commandes_video)'::regprocedure);
  if d not like '%when ''mois''%' then
    n := replace(d, 'when ''cinq'' then array[', 'when ''mois'' then array[''quatre vidéos verticales de 15 à 20 secondes, pour un mois, sans renouvellement automatique'',''cuatro vídeos verticales de 15 a 20 segundos, para un mes, sin renovación automática'',''four 15 to 20 second vertical videos, for one month, with no automatic renewal''] when ''cinq'' then array[');
    if n = d then raise exception 'video_contrat a changé : à relire'; end if; execute n; end if;
end $m$;

-- Le mois suivant : un nouveau devis que le client relit et accepte. Jamais deux renouvellements pour le même mois.
create or replace function public.video_renouveler(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c commandes_video; s commandes_video; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into c from commandes_video where id = p_id for update; if not found then raise exception 'Commande introuvable'; end if;
  if c.offre <> 'mois' or c.paye_le is null then raise exception 'Seul un mois déjà payé se renouvelle'; end if;
  if exists (select 1 from commandes_video where suite_de = p_id and statut not in ('annulee','refusee')) then raise exception 'Le mois suivant est déjà préparé'; end if;
  insert into commandes_video (statut, langue, offre, modele, langues_video, nom, commerce, pays, email, telephone, sujet, lien, prix, jours, precisions, suite_de)
    values ('devis', c.langue, 'mois', c.modele, c.langues_video, c.nom, c.commerce, c.pays, c.email, c.telephone, c.sujet, c.lien, c.prix, c.jours, c.precisions, c.id) returning * into s;
  update commandes_video set contrat = video_contrat(s) where id = s.id;
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Commande vidéo : mois suivant', c.commerce, c.prix || ' €');
  return jsonb_build_object('id', s.id, 'jeton', s.jeton); end $$;

-- 2. L'argent reçu d'un programme, noté par le fondateur, sur la bonne porte
alter table public.livre_entreprise add column if not exists porte text;
create or replace function public.porte_encaisser(p_porte text, p_montant numeric, p_libelle text default null, p_le date default current_date) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  -- Les autres portes se comptent seules, avec leurs commandes et leurs factures : les noter ici les compterait deux fois
  if coalesce(p_porte, '') not in ('materiel','lr','marques','temu','voyages','shopify','systeme-io','getresponse') then raise exception 'Cette porte se compte toute seule'; end if;
  i := livre_ajouter('gain', coalesce(nullif(trim(p_libelle), ''), 'Commission reçue : ' || p_porte), p_montant, p_le, 'autre');
  update livre_entreprise set porte = p_porte where id = i; return i; end $$;

do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.radar_vip_paye(uuid,integer)'::regprocedure);
  if d not like '%porte%' then
    n := replace(d, 'insert into livre_entreprise (type, libelle, montant) values (''gain'', ''Radar VIP, '' || p_mois || '' mois'', px * p_mois)',
      'insert into livre_entreprise (type, libelle, montant, porte) values (''gain'', ''Radar VIP, '' || p_mois || '' mois'', px * p_mois, case when exists (select 1 from auth.users u join profils f on f.id = u.id where lower(u.email) = lower(a.email) and f.role = ''fondateur'') then null else ''radar_vip'' end)');
    if n = d then raise exception 'radar_vip_paye a changé : à relire'; end if; execute n; end if;
end $m$;

-- 3. Les quatorze portes, avec leur vrai état
create or replace function public.portes_regulieres() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare paie bool := exists (select 1 from moyens_makciss where actif); begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (with
    recu as (
      select case when offre = 'mois' then 'videos_mois' else 'videos' end c, 'EUR' d, prix m, paye_le le from commandes_video where paye_le is not null
      union all select case type when 'abonnement' then 'pro' when 'commission' then 'marche' else 'apport' end, devise, montant, coalesce(payee_le, cree_le) from factures where statut = 'payee'
      union all select porte, 'EUR', montant, livre_entreprise.le::timestamptz from livre_entreprise where type = 'gain' and annule_le is null and porte is not null
      union all select case when p.nom ilike 'LR %' then 'lr' when p.nom ilike 'temu%' then 'temu' when p.nom ilike 'travelpayouts%' then 'voyages' when p.nom ilike 'shopify%' then 'shopify' else 'marques' end, v.devise, v.commission, v.paye_le from ventes_partenaires v join partenaires_vente p on p.id = v.partenaire_id where v.paye_le is not null),
    offerts as (select r.code, count(p.id) n from plateformes_revenus r left join produits_partenaires p on p.partenaire_id = r.partenaire_id and p.statut = 'publie' where r.statut = 'inscrit' group by 1),
    x(ordre, code, nombre, etat) as (
      select 1, 'videos_mois', (select count(*) from commandes_video where offre = 'mois' and paye_le > now() - interval '31 days'), case when paie then 'ouverte' else 'a_remplir' end
      union all select 2, 'videos', (select count(*) from commandes_video where offre <> 'mois' and paye_le is not null), case when paie then 'ouverte' else 'a_remplir' end
      union all select 3, 'pro', (select count(*) from abonnements where formule <> 'gratuit'), 'ouverte'
      union all select 4, 'radar_vip', (select count(*) from radar_vip_abonnes r where r.vip_jusqu_a > now() and r.arrete_le is null and not exists (select 1 from auth.users u join profils f on f.id = u.id where lower(u.email) = lower(r.email) and f.role = 'fondateur')), 'ouverte'
      union all select 5, 'marche', (select count(*) from produits where statut = 'publie'), 'ouverte'
      union all select 6, 'apport', (select count(*) from affaires where gagne_montant is not null), 'ouverte'
      union all select 7, 'materiel', (select count(*) from materiel_vente where statut = 'actif'), 'ouverte'
      union all select 8, 'lr', n, case when n > 0 then 'ouverte' else 'a_remplir' end from (select count(*) n from produits_partenaires where statut = 'publie' and partenaire_nom ilike 'LR %') l
      union all select 9, 'marques', n, case when n > 0 then 'ouverte' when exists (select 1 from offerts where code = 'awin') then 'a_remplir' else 'a_ouvrir' end from (select count(*) n from produits_partenaires where statut = 'publie' and lien ~ '^https://www\.awin1\.com/') l
      union all select z.o, z.c, coalesce(f.n, 0), case when f.n > 0 then 'ouverte' when f.code is not null then 'a_remplir' else 'a_ouvrir' end
        from (values (10,'temu','temu'),(11,'voyages','travelpayouts'),(12,'shopify','shopify'),(13,'systeme-io','systeme-io'),(14,'getresponse','getresponse')) z(o, c, p) left join offerts f on f.code = z.p)
    select jsonb_build_object('portes', (select jsonb_agg(jsonb_build_object('code', x.code, 'nombre', x.nombre,
        'etat', case when exists (select 1 from recu where recu.c = x.code) then 'gagne' else x.etat end,
        'mois', (select coalesce(jsonb_object_agg(d, t), '{}') from (select d, sum(m) t from recu where c = x.code and le > now() - interval '30 days' group by 1) a),
        'total', (select coalesce(jsonb_object_agg(d, t), '{}') from (select d, sum(m) t from recu where c = x.code group by 1) b)) order by x.ordre) from x),
      'mois', (select coalesce(jsonb_object_agg(d, t), '{}') from (select d, sum(m) t from recu where le > now() - interval '30 days' group by 1) a),
      'total', (select coalesce(jsonb_object_agg(d, t), '{}') from (select d, sum(m) t from recu group by 1) b),
      'a_renouveler', (select count(*) from commandes_video c where c.offre = 'mois' and c.paye_le < now() - interval '25 days' and c.paye_le > now() - interval '90 days' and not exists (select 1 from commandes_video s where s.suite_de = c.id)))); end $$;

revoke all on function public.video_renouveler(bigint), public.porte_encaisser(text, numeric, text, date), public.portes_regulieres() from public, anon;
grant execute on function public.video_renouveler(bigint), public.porte_encaisser(text, numeric, text, date), public.portes_regulieres() to authenticated;
