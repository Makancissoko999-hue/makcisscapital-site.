-- Distance entre le vendeur et l'acheteur public : ne plus proposer du pain à 700 km.
-- Les régions viennent des avis officiels (TED, © Union européenne), lues par la base, sans IA et sans frais.

create table if not exists public.prive_regions (
  avis text primary key,
  lieux text[] not null default '{}',      -- où il faut livrer (sinon, région de l'acheteur)
  vendeurs jsonb not null default '{}',    -- nom du vendeur → région
  lu_le timestamptz not null default now()
);
create table if not exists public.prive_regions_demandes (
  demande bigint primary key,
  avis text[] not null,
  le timestamptz not null default now()
);
alter table public.prive_regions enable row level security;
alter table public.prive_regions_demandes enable row level security;
revoke all on public.prive_regions, public.prive_regions_demandes from anon, authenticated;

-- Garde les vrais codes de région, au niveau de la grande région (outre-mer : une île = une région)
create or replace function public.region_codes(p jsonb) returns text[] language sql immutable set search_path to 'public' as $f$
  select coalesce(array_agg(distinct case when c like 'FRY%' then left(c, 4) else left(c, 3) end), '{}')
  from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]' end) c
  where c ~ '^[A-Z]{2}[A-Z0-9]{2,3}$' and c !~ 'Z{2,}$' $f$;

create or replace function public.region_nom(c text) returns text language sql immutable set search_path to 'public' as $f$
  select case c when 'FR1' then 'Île-de-France' when 'FRB' then 'Centre-Val de Loire' when 'FRC' then 'Bourgogne-Franche-Comté' when 'FRD' then 'Normandie'
    when 'FRE' then 'Hauts-de-France' when 'FRF' then 'Grand Est' when 'FRG' then 'Pays de la Loire' when 'FRH' then 'Bretagne' when 'FRI' then 'Nouvelle-Aquitaine'
    when 'FRJ' then 'Occitanie' when 'FRK' then 'Auvergne-Rhône-Alpes' when 'FRL' then 'Provence-Alpes-Côte d’Azur' when 'FRM' then 'Corse'
    when 'FRY1' then 'Guadeloupe' when 'FRY2' then 'Martinique' when 'FRY3' then 'Guyane' when 'FRY4' then 'La Réunion' when 'FRY5' then 'Mayotte' end $f$;

-- meme, voisine, loin ou inconnu. « loin » n'est dit qu'en France, où nous connaissons les régions voisines.
create or replace function public.region_distance(a text[], b text[]) returns text language sql immutable set search_path to 'public' as $f$
  select case when coalesce(cardinality(a), 0) = 0 or coalesce(cardinality(b), 0) = 0 then 'inconnu'
    when a && b then 'meme'
    when exists (select 1 from unnest(a) x, unnest(b) y where least(x, y) || greatest(x, y) = any ('{FR1FRB,FR1FRC,FR1FRD,FR1FRE,FR1FRF,FRBFRC,FRBFRD,FRBFRG,FRBFRI,FRBFRK,FRCFRF,FRCFRK,FRDFRE,FRDFRG,FRDFRH,FREFRF,FRGFRH,FRGFRI,FRIFRJ,FRIFRK,FRJFRK,FRJFRL,FRKFRL}'::text[])) then 'voisine'
    when not exists (select 1 from unnest(a || b) x where x not like 'FR%') then 'loin'
    else 'inconnu' end $f$;

-- proche : frais, ou livré souvent. partout : s'envoie facilement. demander : tout le reste.
create or replace function public.livraison_famille(p_titre text) returns text language sql immutable set search_path to 'public' as $f$
  select case
    when p ~* '(chèques-repas|cartes pour l.achat|coupons|logiciel|papier|enveloppes|étiquettes|fournitures de bureau|fournitures scolaires|information et de promotion|cadeaux|vêtements|gants|chemises|chaussures|livres|fournitures informatiques|matériel informatique)' then 'partout'
    when p ~* '(\mpains?\M|panification|\mrepas\M|\mplats\M|alimentaire|viande|élevage|poisson|légume|\mfruits?\M|\mlait|laitier|\mœufs?\M|surgelé|\mplantes?\M|horticole|gasoil|gazole|huile diesel|\mcarburants?\M|combustible)' then 'proche'
    else 'demander' end from (select public.produit_du_titre(p_titre) p) t $f$;

create or replace function public.vente_regions(p_radar text, p_vendeur text) returns table (lieux text[], vendeur text[]) language sql stable security definer set search_path to 'public' as $f$
  select (select g.lieux from prive_regions g where g.avis = substring(p_radar from '^ted-(\d+-\d{4})')),
    (select region_codes(jsonb_agg(g.vendeurs->>f.nom)) from prive_fournisseurs f join prive_regions g on g.avis = substring(f.id from '^ted-(\d+-\d{4})') where f.nom = p_vendeur and g.vendeurs ? f.nom) $f$;
create or replace function public.vente_distance(p_radar text, p_vendeur text) returns text language sql stable security definer set search_path to 'public' as $f$
  select region_distance(v.lieux, v.vendeur) from vente_regions(p_radar, p_vendeur) v $f$;
-- La seule règle qui écarte : produit frais ou livré souvent, et vendeur ni dans la région ni à côté
create or replace function public.trop_loin(p_radar text, p_titre text, p_vendeur text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select case when livraison_famille(p_titre) = 'proche' then vente_distance(p_radar, p_vendeur) = 'loin' else false end $f$;

-- Range une réponse du journal officiel
create or replace function public.regions_ranger(p jsonb) returns int language plpgsql security definer set search_path to 'public' as $f$
declare n jsonb; noms jsonb; regs jsonb; k int := 0; begin
  for n in select value from jsonb_array_elements(case when jsonb_typeof(p->'notices') = 'array' then p->'notices' else '[]' end) loop
    continue when n->>'publication-number' is null;
    noms := n->'organisation-name-tenderer'; regs := n->'organisation-country-sub-tenderer';
    if jsonb_typeof(noms) = 'object' then noms := coalesce(noms->'fra', noms->'eng', noms->'spa', (select value from jsonb_each(noms) limit 1)); end if;
    insert into prive_regions (avis, lieux, vendeurs) values (n->>'publication-number',
      case when cardinality(region_codes(n->'place-of-performance')) > 0 then region_codes(n->'place-of-performance') else region_codes(n->'buyer-country-sub') end,
      -- Deux listes de même longueur, sinon on ne devine pas
      case when jsonb_typeof(noms) = 'array' and jsonb_typeof(regs) = 'array' and jsonb_array_length(noms) = jsonb_array_length(regs) then
        coalesce((select jsonb_object_agg(left(trim(x.nom), 160), regs->>(x.i - 1)::int) from jsonb_array_elements_text(noms) with ordinality x(nom, i) where trim(x.nom) <> '' and regs->>(x.i - 1)::int is not null), '{}') else '{}' end)
    on conflict (avis) do update set lieux = excluded.lieux, vendeurs = excluded.vendeurs, lu_le = now();
    k := k + 1;
  end loop; return k; end $f$;

-- Remet au Chasseur de vendeurs les dossiers pas encore proposés dont le vendeur est trop loin
create or replace function public.distance_ranger() returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int; begin
  update equipe_dossiers e set etape = 'vendeur_a_trouver', vendeur = null, vendeur_contrat = null, score = null, mode = null, maj_le = now()
    from prive_radar r where r.id = e.radar_id and e.etape in ('a_controler', 'a_decider', 'a_proposer') and e.vendeur is not null and trop_loin(r.id, r.titre, e.vendeur);
  get diagnostics n = row_count;
  -- Message pas encore parti : il est bloqué, jamais effacé
  update affaires a set analyse_ia = analyser_invitation(a) from prive_radar r
    where r.id = a.radar_id and a.etape = 'brouillon_fournisseur' and a.analyse_ia->>'decision' is distinct from 'bloquee' and trop_loin(r.id, r.titre, a.fournisseur_nom);
  return n; end $f$;

-- Toutes les 10 minutes : range les réponses, puis demande 100 avis au plus (la France d'abord)
create or replace function public.lire_regions() returns int language plpgsql security definer set search_path to 'public' as $f$
declare x record; l text[]; k int := 0; begin
  if agents_arretes() then return 0; end if;
  for x in select d.demande, d.avis, r.status_code, r.content from prive_regions_demandes d join net._http_response r on r.id = d.demande loop
    if x.status_code = 200 then
      begin
        k := k + regions_ranger(x.content::jsonb);
        -- Un avis demandé mais absent de la réponse est noté vide : on ne le redemande pas sans fin
        insert into prive_regions (avis) select unnest(x.avis) on conflict do nothing;
      exception when others then raise warning 'regions : %', sqlerrm; end;
    end if;
    delete from prive_regions_demandes where demande = x.demande;
  end loop;
  delete from prive_regions_demandes where le < now() - interval '30 minutes';
  if k > 0 then perform distance_ranger(); end if;
  if not exists (select 1 from prive_regions_demandes) then
    select array_agg(avis) into l from (
      select z.avis from (
        select substring(id from '^ted-(\d+-\d{4})') avis, pays = 'FRA' fr, 1 rang from prive_radar where id like 'ted-%' and date_limite >= current_date
        union all select substring(id from '^ted-(\d+-\d{4})'), 'FRA' in (pays, pays_acheteur), 2 from prive_fournisseurs) z
      where z.avis is not null and not exists (select 1 from prive_regions g where g.avis = z.avis)
      group by z.avis order by bool_or(z.fr) desc nulls last, min(z.rang), z.avis desc limit 100) q;
    if l is not null then
      insert into prive_regions_demandes (demande, avis) values (net.http_post(url := 'https://api.ted.europa.eu/v3/notices/search',
        body := jsonb_build_object('query', 'publication-number IN (' || array_to_string(l, ' ') || ')', 'limit', 100, 'fields',
          jsonb_build_array('publication-number', 'place-of-performance', 'buyer-country-sub', 'organisation-name-tenderer', 'organisation-country-sub-tenderer')),
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 45000), l);
      if (select max(lu_le) from prive_regions) < now() - interval '24 hours' then
        perform alerter('orchestrateur', 'attention', 'Régions non lues depuis un jour', 'Le journal officiel ne donne plus les régions. Les appels restent possibles : demandez toujours si l’entreprise livre là-bas.', null, null, 'regions-' || to_char(now(), 'YYYYMMDD'));
      end if;
    end if;
  end if;
  return k; end $f$;

-- Le Chasseur ne propose plus un vendeur trop loin pour un produit frais
create or replace function public.vendeurs_pour(p_radar text) returns table (nom text, contrat text, score real) language sql stable security definer set search_path to 'public' as $function$
  with x as materialized (
    select f.nom, f.contrat, extensions.similarity(lower(produit_du_titre(f.contrat)), lower(produit_du_titre(r.titre)))
      + 0.4 * extensions.word_similarity(lower(split_part(f.contrat, ' – ', 3)), lower(r.titre)) + case when f.email is not null then 0.15 else 0 end s, extensions.word_similarity(lower(split_part(f.contrat, ' – ', 3)), lower(r.titre)) ws, produit_du_titre(r.titre) produit,
      extensions.similarity(lower(produit_du_titre(f.contrat)), lower(produit_du_titre(r.titre))) base, r.titre
    from prive_radar r join prive_fournisseurs f on f.contrat is not null and (f.pays_acheteur = r.pays or f.pays = r.pays) where r.id = p_radar and not exists (select 1 from prive_fiches pf where pf.nom = f.nom and pf.radar_id = r.id and pf.verdict = 'non')),
  y as materialized (
    select distinct on (x.nom) x.nom, x.contrat, x.s::real s, x.titre from x
    where x.base >= 0.6 and (x.ws >= 0.4 or x.produit !~* '^(matériel et fournitures informatiques|véhicules à moteur|matériels? électriques?|mobilier|équipements? .*divers|produits alimentaires divers|machines|fournitures de bureau|systèmes? )') order by x.nom, x.s desc)
  select y.nom, y.contrat, y.s from y where not trop_loin(p_radar, y.titre, y.nom) $function$;

-- L'analyse avant envoi connaît aussi la distance (une seule ligne ajoutée à la fonction en place)
do $m$ declare d text; repere text := '  if not public.pays_email_auto(public.pays_fournisseur(a.fournisseur_nom)) then'; begin
  d := pg_get_functiondef('public.analyser_invitation(public.affaires)'::regprocedure);
  if d not like '%trop_loin(%' then
    if strpos(d, repere) = 0 then raise exception 'analyser_invitation a changé : à relire avant de continuer'; end if;
    execute replace(d, repere, '  if public.trop_loin(r.id, r.titre, a.fournisseur_nom) then bloquant := true; contre := contre || ''Trop loin pour un produit frais ou livré souvent''::text; end if;' || chr(10) || repere);
  end if; end $m$;

-- La liste des appels : sans les trop loin, avec ce qu'il faut demander
drop function if exists public.appels_liste();
create function public.appels_liste()
 returns table (affaire_id uuid, accord_id uuid, entreprise text, langue text, telephone text, numero_source text, ouvert_le timestamptz, avis text, raison text, marche text, acheteur text, pays text, date_limite date, lien text, pct numeric, a_rappeler boolean,
   distance text, region_vendeur text, region_livraison text, demander_livraison boolean, meme_titre boolean)
 language sql stable security definer set search_path to 'public' as $function$
  select u.affaire_id, u.accord_id, u.entreprise, u.langue, u.telephone, u.numero_source, u.ouvert_le, u.avis, u.raison, u.marche, u.acheteur, u.pays, u.date_limite, u.lien, u.pct, u.a_rappeler,
    u.distance, (select string_agg(region_nom(c), ', ') from unnest(u.rv) c), (select string_agg(region_nom(c), ', ') from unnest(u.rl) c), u.distance in ('loin', 'inconnu') and u.famille <> 'partout', u.meme_titre
  from (
    select distinct on (lower(k.entreprise)) a.id affaire_id, k.id accord_id, k.entreprise, k.langue,
      case when faux.oui then null else coalesce(f.telephone, case when c.sur is distinct from 'douteux' then c.telephone end) end telephone,
      case when faux.oui then null when f.telephone is not null then f.source_url when c.sur is distinct from 'douteux' then c.site end numero_source,
      k.vu_le ouvert_le, f.avis, f.raison, produit_langue(r.titre, k.langue) marche, r.acheteur, r.pays, r.date_limite, r.lien, k.commission_pct pct,
      exists (select 1 from appels p where p.affaire_id = a.id and p.resultat = 'rappeler') a_rappeler,
      region_distance(g.lieux, g.vendeur) distance, g.vendeur rv, g.lieux rl, livraison_famille(r.titre) famille,
      exists (select 1 from prive_fournisseurs p where p.nom = k.entreprise and p.contrat = r.titre and p.acheteur = r.acheteur) meme_titre
    from accords k join affaires a on a.id = k.affaire_id join prive_radar r on r.id = a.radar_id
      left join prive_fiches_appel f on f.accord_id = k.id
      left join prive_contacts c on c.nom = a.fournisseur_nom
      cross join lateral vente_regions(r.id, k.entreprise) g
      -- « Mauvais numéro » écarte ce numéro, pas l'entreprise ; un numéro corrigé ensuite est repris.
      cross join lateral (select exists (select 1 from appels p where p.affaire_id = a.id and p.resultat = 'mauvais' and p.le > coalesce(f.cherche_le, '-infinity')) oui) faux
    where k.statut = 'propose' and r.date_limite >= current_date + 5
      and a.etape not in ('refusee', 'declinee', 'expiree', 'gagnee', 'conclue', 'discussion', 'reponse_recue')
      and f.avis is distinct from 'ne_correspond_pas'
      and not (livraison_famille(r.titre) = 'proche' and region_distance(g.lieux, g.vendeur) = 'loin')
      -- Une entreprise qui a répondu oui ou non n'est plus rappelée, même pour un autre achat.
      and not exists (select 1 from appels p join affaires b on b.id = p.affaire_id where lower(b.fournisseur_nom) = lower(a.fournisseur_nom)
        and (p.resultat in ('oui', 'non') or (p.resultat = 'rappeler' and p.le > now() - interval '20 hours')))
      and not exists (select 1 from affaires b where lower(b.fournisseur_nom) = lower(a.fournisseur_nom) and b.etape in ('refusee', 'declinee'))
    order by lower(k.entreprise), (f.avis = 'correspond') desc nulls last, (k.vu_le is not null) desc, r.date_limite
  ) u
  order by u.a_rappeler desc, (u.ouvert_le is not null) desc, (u.avis = 'correspond') desc nulls last, (u.telephone is not null) desc, (u.distance in ('meme', 'voisine')) desc, (u.langue in ('fr', 'es')) desc, u.date_limite $function$;

revoke all on function public.region_codes(jsonb), public.region_nom(text), public.region_distance(text[], text[]), public.livraison_famille(text), public.vente_regions(text, text), public.vente_distance(text, text),
  public.trop_loin(text, text, text), public.regions_ranger(jsonb), public.distance_ranger(), public.lire_regions(), public.vendeurs_pour(text), public.appels_liste() from public, anon, authenticated;
grant execute on function public.region_codes(jsonb), public.region_nom(text), public.region_distance(text[], text[]), public.livraison_famille(text), public.vente_regions(text, text), public.vente_distance(text, text),
  public.trop_loin(text, text, text), public.regions_ranger(jsonb), public.distance_ranger(), public.lire_regions(), public.vendeurs_pour(text), public.appels_liste() to service_role;

select cron.schedule('lire-regions', '4-59/10 * * * *', 'select public.lire_regions()');
