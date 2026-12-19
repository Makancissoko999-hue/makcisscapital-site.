-- Migration 23 : le Radar trouve aussi les VENDEURS (entreprises qui gagnent des contrats publics),
-- l'agent Chercheur relie chaque acheteur à ces fournisseurs et à nos vendeurs,
-- l'agent Journaliste publie des actualités du marché sur MAXIS TV (jamais vide).

-- 1. Fournisseurs réels : entreprises qui ont remporté un contrat public de marchandises (TED, avis d'attribution)
create table if not exists public.prive_fournisseurs (
  id text primary key,                -- numéro de l'avis + nom
  nom text not null,
  pays text,
  secteur text not null,
  contrat text,
  acheteur text,
  pays_acheteur text,
  publie date,
  lien text,
  releve_le timestamptz not null default now()
);
create index if not exists prive_fournisseurs_secteur on public.prive_fournisseurs (secteur, publie desc);
alter table public.prive_fournisseurs enable row level security;
drop policy if exists "fondateur fournisseurs" on public.prive_fournisseurs;
create policy "fondateur fournisseurs" on public.prive_fournisseurs for select to authenticated using (public.est_fondateur());
revoke all on public.prive_fournisseurs from anon;
grant select on public.prive_fournisseurs to authenticated;

-- 2. Dossiers du Chercheur : pour chaque acheteur, combien de fournisseurs et de vendeurs MAKCISS peuvent répondre
create table if not exists public.prive_dossiers (
  radar_id text primary key references public.prive_radar (id) on delete cascade,
  nb_fournisseurs integer not null default 0,
  nb_vendeurs integer not null default 0,
  cree_le timestamptz not null default now()
);
alter table public.prive_dossiers enable row level security;
drop policy if exists "fondateur dossiers" on public.prive_dossiers;
create policy "fondateur dossiers" on public.prive_dossiers for select to authenticated using (public.est_fondateur());
revoke all on public.prive_dossiers from anon;
grant select on public.prive_dossiers to authenticated;

-- Le dossier complet d'une opportunité (fondateur seulement)
create or replace function public.dossier_opportunite(p_radar text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o record;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  select * into o from public.prive_radar where id = p_radar;
  if not found then return null; end if;
  return jsonb_build_object(
    'opportunite', to_jsonb(o),
    'fournisseurs', coalesce((
      select jsonb_agg(f order by f.meme_pays desc, f.contrats desc, f.dernier desc) from (
        select nom, max(pays) pays, count(*) contrats, max(publie) dernier,
               (array_agg(lien order by publie desc))[1] lien, (array_agg(contrat order by publie desc))[1] contrat,
               bool_or(pays_acheteur = o.pays) meme_pays
        from public.prive_fournisseurs where secteur = o.secteur
        group by nom order by bool_or(pays_acheteur = o.pays) desc, count(*) desc limit 12) f), '[]'::jsonb),
    'vendeurs', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'nom', coalesce(v.entreprise, v.nom), 'pays', v.pays, 'produits', v.n))
      from (select f.id, f.entreprise, f.nom, f.pays, count(*) n from public.produits p join public.profils f on f.id = p.vendeur_id
            where p.statut = 'publie' and p.categorie = o.secteur and f.statut = 'actif' group by f.id) v), '[]'::jsonb));
end $$;
revoke execute on function public.dossier_opportunite(text) from public, anon;
grant execute on function public.dossier_opportunite(text) to authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('radar_fournisseurs', 'Radar Fournisseurs', 'Trouver des vendeurs réels',
   'Lit les contrats publics de marchandises déjà attribués (journal officiel de l’UE, TED) et note les entreprises qui les ont gagnés : elles vendent vraiment, dans nos secteurs. Ce sont des fournisseurs et des vendeurs à inviter sur MAKCISS.',
   array['Contacter une entreprise', 'Publier leurs informations', 'Toucher à l’argent'], 2, 'base', 'toutes les 3 heures', 4),
  ('chercheur', 'Chercheur', 'Préparer un dossier pour chaque acheteur',
   'Pour chaque acheteur trouvé par les radars, cherche les fournisseurs qui ont déjà vendu ce produit (de préférence dans le même pays) et les vendeurs MAKCISS du secteur. Prépare le dossier et prévient le fondateur des meilleurs (3 par passage au maximum).',
   array['Contacter un acheteur ou un fournisseur', 'Répondre à un appel d’offres', 'Promettre un prix', 'Toucher à l’argent'], 2, 'base', 'toutes les 3 heures', 11),
  ('journaliste', 'Journaliste MAXIS TV', 'Informer le marché sur MAXIS TV',
   'Publie automatiquement sur MAXIS TV des actualités vérifiables : nouvelles du commerce mondial (avec la source), nombre d’achats publics par secteur cette semaine, nouveaux produits du marché. Jamais de nom d’acheteur ni de détail secret du Radar.',
   array['Inventer une nouvelle', 'Publier un secret du Radar', 'Parler de guerre ou de faits divers', 'Toucher à l’argent'], 1, 'base', 'toutes les 2 heures', 12)
on conflict (code) do update set nom = excluded.nom, poste = excluded.poste, mission = excluded.mission, interdits = excluded.interdits, frequence = excluded.frequence;

create or replace function public.agent_chercheur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; nf integer; nv integer; prevenus integer := 0; faits integer := 0;
begin
  for r in
    select o.* from public.prive_radar o
    where o.secteur is not null and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 3
      and not exists (select 1 from public.prive_dossiers d where d.radar_id = o.id)
    order by o.releve_le desc limit 300
  loop
    select count(distinct nom) into nf from public.prive_fournisseurs where secteur = r.secteur;
    select count(distinct p.vendeur_id) into nv from public.produits p join public.profils f on f.id = p.vendeur_id
      where p.statut = 'publie' and p.categorie = r.secteur and f.statut = 'actif';
    insert into public.prive_dossiers (radar_id, nb_fournisseurs, nb_vendeurs) values (r.id, nf, nv);
    faits := faits + 1;
    if prevenus < 3 and (nv > 0 or exists (select 1 from public.prive_fournisseurs where secteur = r.secteur and pays_acheteur = r.pays)) then
      perform public.notifier_fondateurs('radar', 'Dossier prêt : ' || left(r.titre, 70),
        coalesce(r.pays, r.zone) || ' · ' || r.secteur || ' · ' || nf || ' fournisseur(s) connu(s), ' || nv || ' vendeur(s) MAKCISS. Ouvrez Privé > Radar.', '#prive');
      prevenus := prevenus + 1;
    end if;
  end loop;
  perform public.agent_passage('chercheur', faits || ' dossier(s) préparé(s), ' || prevenus || ' signalé(s) au fondateur · '
    || (select count(distinct nom) from public.prive_fournisseurs) || ' fournisseurs connus');
  return faits;
end $$;
revoke execute on function public.agent_chercheur() from public, anon, authenticated;

-- 3. MAXIS TV : actualités publiées par l'agent Journaliste (lisibles par tous)
create table if not exists public.tv_actus (
  id uuid primary key default gen_random_uuid(),
  empreinte text unique not null,
  type text not null check (type in ('commerce', 'opportunites', 'produit')),
  titre text not null,
  texte text,
  photo text,
  lien text,
  source text,
  cree_le timestamptz not null default now()
);
create index if not exists tv_actus_date on public.tv_actus (cree_le desc);
alter table public.tv_actus enable row level security;
drop policy if exists "tv actus publiques" on public.tv_actus;
create policy "tv actus publiques" on public.tv_actus for select to anon, authenticated using (true);
drop policy if exists "fondateur retire actu" on public.tv_actus;
create policy "fondateur retire actu" on public.tv_actus for delete to authenticated using (public.est_fondateur());
grant select on public.tv_actus to anon, authenticated;
grant delete on public.tv_actus to authenticated;

create or replace function public.photo_secteur(p text) returns text language sql immutable as $$
  select 'https://images.unsplash.com/' || case p
    when 'Agroalimentaire' then 'photo-1644377949116-c4a6b529241c'
    when 'Agriculture et matières premières' then 'photo-1757281096712-d0c9fb17d608'
    when 'Textile et mode' then 'photo-1756752945253-d82a638c2d51'
    when 'Électronique' then 'photo-1730094737470-585776d7f790'
    when 'Matériaux de construction' then 'photo-1732636838539-0c4153a450ad'
    when 'Machines et équipements' then 'photo-1509391366360-2e959784a276'
    when 'Automobile et pièces' then 'photo-1756364694508-cb2f52a80e27'
    when 'Maison et mobilier' then 'photo-1771888703723-01d85da1dae1'
    when 'Cosmétiques et beauté' then 'photo-1772191530787-b9546da02fbc'
    else 'photo-1509391366360-2e959784a276' end || '?w=900&q=70&fm=jpg&fit=crop&auto=format'
$$;

create or replace function public.agent_journaliste() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; k integer; semaine text := to_char(now(), 'IYYY-IW');
begin
  -- Achats publics de la semaine, par secteur : des chiffres, jamais le nom de l'acheteur
  for r in
    select secteur, count(*) nb, count(distinct pays) nb_pays from public.prive_radar
    where secteur is not null and releve_le > now() - interval '7 days'
      and coalesce(date_limite, publie + 30, current_date) >= current_date
    group by secteur having count(*) >= 3 order by count(*) desc
  loop
    insert into public.tv_actus (empreinte, type, titre, texte, photo, source)
    values ('opp-' || r.secteur || '-' || semaine || '-' || (r.nb / 10), 'opportunites',
      r.nb || ' achats publics en ' || lower(r.secteur) || ' cette semaine',
      'Des administrations et des projets dans ' || r.nb_pays || ' pays achètent en ce moment. Vous vendez ce produit ? Inscrivez-vous comme vendeur : MAKCISS vous prévient des opportunités.',
      public.photo_secteur(r.secteur), 'Radar MAKCISS (journaux officiels)')
    on conflict (empreinte) do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  -- Nouvelles du commerce mondial (source officielle, titre d'origine, lien)
  for r in select * from public.prive_actualites where releve_le > now() - interval '3 days' order by publie desc nulls last limit 6 loop
    insert into public.tv_actus (empreinte, type, titre, texte, lien, source, cree_le)
    values ('com-' || md5(r.lien), 'commerce', r.titre, 'Nouvelle du commerce mondial. Touchez pour lire la source.', r.lien, r.source, coalesce(least(r.publie, now()), now()))
    on conflict (empreinte) do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  -- Nouveaux produits publiés sur le marché
  for r in select p.id, p.titre, p.prix, p.devise, p.unite, p.photos, p.categorie, p.vendeur_affiche, p.vendeur_pays
           from public.produits p where p.statut = 'publie' and p.cree_le > now() - interval '2 days' order by p.cree_le desc limit 10 loop
    insert into public.tv_actus (empreinte, type, titre, texte, photo, lien, source)
    values ('prod-' || r.id, 'produit', 'Nouveau au marché : ' || r.titre,
      trim(to_char(r.prix, 'FM999G999G999D99'), '.,') || ' ' || r.devise || ' / ' || r.unite || coalesce(' · ' || r.vendeur_affiche, '') || coalesce(', ' || r.vendeur_pays, ''),
      case when r.photos is not null and array_length(r.photos, 1) > 0 then 'produits:' || r.photos[1] else public.photo_secteur(r.categorie) end,
      'produit.html?id=' || r.id, 'Marché MAKCISS')
    on conflict (empreinte) do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  delete from public.tv_actus where cree_le < now() - interval '30 days';
  perform public.agent_passage('journaliste', n || ' actualité(s) publiée(s) sur MAXIS TV · ' || (select count(*) from public.tv_actus) || ' en ligne');
  return n;
end $$;
revoke execute on function public.agent_journaliste() from public, anon, authenticated;

select cron.unschedule(j) from unnest(array['agent-chercheur', 'agent-journaliste']) j where exists (select 1 from cron.job where jobname = j);
select cron.schedule('agent-chercheur', '57 */3 * * *', 'select public.agent_chercheur()');
select cron.schedule('agent-journaliste', '9 */2 * * *', 'select public.agent_journaliste()');
