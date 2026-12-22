-- La part de MAKCISS sur chaque commande : commission de la formule, ou marge si c'est notre boutique
create or replace function public.part_makciss(p_commande uuid) returns numeric language sql stable security definer set search_path to 'public' as $f$
  select round(case when v.role = 'fondateur' then c.quantite * (c.prix_unitaire - coalesce((select cout_eur from cj_produits where produit_id = c.produit_id limit 1), 0))
    else c.quantite * c.prix_unitaire * coalesce((select f.commission_pct from formules f where f.code = coalesce((select formule from abonnements where vendeur_id = c.vendeur_id), 'gratuit')), 5) / 100 end, 2)
  from commandes c join profils v on v.id = c.vendeur_id where c.id = p_commande $f$;
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.notif_commande()'::regprocedure) into s;
  if position('part_makciss' in s) = 0 then
    n := replace(replace(s, 'if tg_op = ''INSERT'' then return new; end if;', 'if tg_op = ''INSERT'' then perform public.notifier_fondateurs(''commande'', ''Nouvel achat, à payer : '' || new.numero, new.quantite || '' × '' || t, ''#prive/caisse''); return new; end if;'),
      'perform public.notifier_fondateurs(''commande'', ''Commande payée '' || new.numero, new.quantite || '' × '' || t, ''#commandes'');', 'perform public.notifier_fondateurs(''argent'', ''Achat payé '' || new.numero || '' : votre part '' || public.part_makciss(new.id) || '' '' || new.devise, new.quantite || '' × '' || t, ''#prive/caisse'');');
    if n = s then raise exception 'notif'; end if; execute n; end if;
  select pg_get_functiondef('public.nouveau_profil()'::regprocedure) into s;
  if position('Nouvelle inscription' in s) = 0 then n := replace(s, '  if t <> ''particulier'' then', '  if t = ''particulier'' then
    perform public.notifier_fondateurs(''invitation'', ''Nouvelle inscription : '' || r, coalesce(nullif(new.raw_user_meta_data->>''entreprise'', ''''), new.raw_user_meta_data->>''nom'', ''''), ''#prive/caisse'');
  end if;
  if t <> ''particulier'' then'); if n = s then raise exception 'profil'; end if; execute n; end if;
end $m$;
-- La brigade : un agent par marché, par source de vendeurs, et par façon de vendre un produit. Il naît seul, apprend de ses résultats, s'arrête s'il échoue, laisse sa place, puis recommence.
create table if not exists public.brigade (id bigint generated always as identity primary key, metier text not null check (metier in ('intermediaire','recruteur','vendeur')), secteur text not null default '', pays text not null default '',
  produit_id uuid references public.produits(id) on delete cascade, canal text not null default '', angle text not null default '', etat text not null default 'travail' check (etat in ('travail','pause')), essais int not null default 0, signes int not null default 0, gagnes int not null default 0,
  score numeric not null default 0, matiere int not null default 0, resultat text, ne_le timestamptz not null default now(), passage timestamptz, pause_le timestamptz, unique nulls not distinct (metier, secteur, pays, produit_id, canal, angle));
alter table public.brigade enable row level security; revoke all on public.brigade from anon, authenticated;
alter table public.annonces_produits add column if not exists angle text;
create or replace function public.accroche(p_angle text, p_es boolean) returns text language sql immutable set search_path to 'public' as $f$
  select case p_angle when 'question' then case when p_es then '¿Buscaba algo así?' else 'Vous cherchiez quelque chose comme ça ?' end
    when 'prix' then case when p_es then 'Precio final, envío incluido.' else 'Prix final, livraison comprise.' end
    when 'confiance' then case when p_es then 'Reserve sin pagar nada ahora.' else 'Réservez sans rien payer maintenant.' end
    when 'cadeau' then case when p_es then 'Una idea de regalo.' else 'Une idée de cadeau.' end
    when 'neuf' then case when p_es then 'Nuevo, sin estrenar.' else 'Neuf, jamais utilisé.' end
    when 'avis' then case when p_es then '¿Qué le parece? Dígame su opinión.' else 'Qu’en pensez-vous ? Dites-moi votre avis.' end end $f$;
create or replace function public.agent_brigade() returns int language plpgsql security definer set search_path to 'public' as $f$
declare nes int := 0; x int; m record; begin
  -- Naissances
  insert into brigade (metier, secteur, pays) select 'intermediaire', secteur, pays from radars_vip where ouverts > 0 on conflict do nothing; get diagnostics nes = row_count;
  insert into brigade (metier, secteur, pays) select distinct 'recruteur', secteur, pays from prive_fournisseurs where email is not null and secteur is not null and pays is not null on conflict do nothing; get diagnostics x = row_count; nes := nes + x;
  insert into brigade (metier, produit_id, canal, angle) select 'vendeur', p.id, c, a from produits p join profils v on v.id = p.vendeur_id and v.role = 'fondateur', (select c, a from unnest(array['whatsapp','facebook','instagram','tiktok']) c, unnest(array['question','prix','confiance','cadeau','neuf','avis']) a union all select 'annonces', 'direct') k where p.statut = 'publie' on conflict do nothing; get diagnostics x = row_count; nes := nes + x;
  -- Ce que chacun a vraiment obtenu
  update brigade b set matiere = v.ouverts, essais = coalesce(l.envoyees, 0), signes = coalesce(l.reponses, 0), gagnes = g.n, passage = now(), etat = case when v.ouverts > 0 then 'travail' else 'pause' end,
      resultat = v.ouverts || ' achat(s) ouvert(s) · ' || g.f || ' vendeur(s) joignable(s) dans ce secteur · ' || coalesce(l.envoyees, 0) || ' invité(s) · ' || coalesce(l.reponses, 0) || ' réponse(s)'
    from radars_vip v left join prive_apprentissage l on l.secteur = v.secteur and l.pays = v.pays
      cross join lateral (select (select count(*) from affaires a join prive_radar r on r.id = a.radar_id where r.secteur = v.secteur and r.pays = v.pays and a.etape = 'gagnee') n, (select count(distinct nom) from prive_fournisseurs f where f.secteur = v.secteur and f.email is not null) f) g
    where b.metier = 'intermediaire' and b.secteur = v.secteur and b.pays = v.pays;
  update brigade b set matiere = s.joignables, essais = s.contactes, signes = s.interet, gagnes = s.gagnes, passage = now(), etat = case when s.joignables > s.contactes then 'travail' else 'pause' end, resultat = s.joignables || ' vendeur(s) joignable(s) · ' || s.contactes || ' contacté(s) · ' || s.interet || ' intéressé(s)'
    from (select f.secteur, f.pays, count(distinct f.nom) joignables, count(distinct f.nom) filter (where a.id is not null and a.etape not like 'brouillon%') contactes, count(distinct f.nom) filter (where a.etape in ('discussion','reponse_recue','conclue','gagnee')) interet, count(distinct f.nom) filter (where a.etape = 'gagnee') gagnes
      from prive_fournisseurs f left join affaires a on a.fournisseur_nom = f.nom where f.email is not null and f.secteur is not null and f.pays is not null group by 1, 2) s where b.metier = 'recruteur' and b.secteur = s.secteur and b.pays = s.pays;
  update brigade b set essais = s.essais, signes = s.visites, gagnes = s.ventes, passage = now(), resultat = s.essais || ' partage(s) · ' || s.visites || ' visite(s) · ' || s.ventes || ' vente(s)'
    from (select b2.id, (select count(*) from annonces_produits a where a.produit_id = b2.produit_id and a.canal = b2.canal and a.angle = b2.angle and a.etat = 'partagee') essais,
        (select coalesce(sum(vc.nb), 0) from visites_canal vc where vc.produit_id = b2.produit_id and vc.canal = b2.canal and b2.angle = (select a.angle from annonces_produits a where a.produit_id = b2.produit_id and a.canal = b2.canal and a.etat = 'partagee' and a.partagee_le::date <= vc.jour and a.partagee_le::date > vc.jour - 4 order by a.partagee_le desc limit 1)) visites,
        (select count(*) from reservations r where r.produit_id = b2.produit_id and r.canal = b2.canal and r.statut in ('payee','commandee','livree') and b2.angle = (select a.angle from annonces_produits a where a.produit_id = b2.produit_id and a.canal = b2.canal and a.etat = 'partagee' and a.partagee_le <= r.cree_le order by a.partagee_le desc limit 1)) ventes
      from brigade b2 where b2.metier = 'vendeur') s where b.id = s.id;
  -- Leçon : après 4 partages sans une visite, l'agent s'arrête 14 jours et laisse sa place ; puis il recommence
  update brigade set etat = 'pause', pause_le = now() where metier = 'vendeur' and etat = 'travail' and essais >= 4 and signes = 0 and (pause_le is null or pause_le < now() - interval '28 days');
  update brigade set etat = 'travail' where metier = 'vendeur' and etat = 'pause' and pause_le < now() - interval '14 days';
  update brigade set score = round(case metier when 'vendeur' then (gagnes * 50 + signes + 1.0) / (essais + 1) else (gagnes * 50 + signes * 5 + 1.0) / (essais + 10) * ln((matiere + 2)::numeric) end, 3) where id > 0;
  select count(*) t, count(*) filter (where etat = 'travail') a, count(*) filter (where etat = 'pause') p into m from brigade;
  perform agent_passage('brigadier', m.t || ' agents de vente · ' || m.a || ' au travail · ' || m.p || ' en pause · ' || nes || ' né(s) à ce passage'); return nes; end $f$;
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('brigadier','Chef de brigade','Créer les agents de vente et les faire apprendre','Crée un agent par marché, par source de vendeurs et par façon de vendre un produit. Compte leurs vrais résultats, arrête ce qui échoue, donne la place à ce qui marche.',array['Inventer un résultat','Envoyer plus d’emails que la limite'],2,'base','toutes les heures',3,'Direction') on conflict do nothing;
-- L'Agent Publicitaire choisit la façon de dire qui a le mieux marché, et en essaie une nouvelle une fois sur trois
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.agent_publicitaire()'::regprocedure) into s;
  if position('accroche(' in s) = 0 then
    n := replace(s, 'exit when p.id is null; insert into annonces_produits (produit_id, canal, texte) values (p.id, c, coalesce(', 'exit when p.id is null;
    select b.angle into ang from brigade b where b.metier = ''vendeur'' and b.produit_id = p.id and b.canal = c and b.etat = ''travail'' and not exists (select 1 from annonces_produits a where a.produit_id = p.id and a.canal = c and a.angle = b.angle and a.etat = ''prete'')
      order by case when (i + n) % 3 = 0 then b.essais else 0 end, b.score desc, random() limit 1;
    insert into annonces_produits (produit_id, canal, angle, texte) values (p.id, c, ang, coalesce(accroche(ang, p.pays = ''Espagne'' and exists (select 1 from produits_langue l where l.produit_id = p.id and l.langue = ''es'')) || E''\n\n'', '''') || coalesce(');
    n := replace(n, 'meilleur text;', 'meilleur text; ang text;');
    if n = s or position('ang text' in n) = 0 then raise exception 'publicitaire'; end if; execute n; end if;
end $m$;
create or replace function public.ventes_semaine(p_lundi date) returns int language sql stable security definer set search_path to 'public' as $f$
  select ((select count(distinct commande_id) from paiements where statut = 'confirme' and (repondu_le at time zone 'Europe/Madrid')::date between p_lundi and p_lundi + 6) + (select count(*) from reservations where statut in ('payee','commandee','livree') and (cree_le at time zone 'Europe/Madrid')::date between p_lundi and p_lundi + 6))::int $f$;
create or replace function public.mission_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare l date := date_trunc('week', now() at time zone 'Europe/Madrid')::date; v int; vis int; t numeric; mesure boolean; ventes int; palier int; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  v := ventes_semaine(l); select coalesce(sum(nb), 0) into vis from visites_canal where jour >= l;
  select coalesce(sum(nb), 0) into t from visites_canal; select count(*) into ventes from reservations where statut in ('payee','commandee','livree') and canal <> 'site'; mesure := t >= 200 and ventes > 0; t := case when mesure then ventes / t else 0.02 end;
  select min(x) into palier from unnest(array[1,10,50,100,250,500,1000]) x where x > v; palier := coalesce(palier, 1000);
  return jsonb_build_object('ventes', v, 'but', 1000, 'palier', palier, 'visites', vis, 'visites_palier', ceil(palier / t), 'visites_but', ceil(1000 / t), 'taux', round(t * 100, 2), 'mesure', mesure,
    'semaines', (select jsonb_agg(jsonb_build_object('le', d, 'n', ventes_semaine(d)) order by d) from (select l - 7 * g d from generate_series(0, 5) g) z),
    'produits', (select count(*) from produits where statut = 'publie'), 'vendeurs', (select count(*) from profils where role = 'vendeur' and statut = 'actif'), 'acheteurs', (select count(*) from profils where metier(id) = 'acheteur' and statut = 'actif'), 'a_partager', (select count(*) from annonces_produits where etat = 'prete'),
    'brigade', (select jsonb_object_agg(metier, jsonb_build_object('n', n, 'travail', w, 'essais', e, 'signes', s, 'gagnes', g)) from (select metier, count(*) n, count(*) filter (where etat = 'travail') w, sum(essais) e, sum(signes) s, sum(gagnes) g from brigade group by 1) z),
    'meilleurs', (select jsonb_agg(x) from (select b.metier, b.secteur, coalesce(p.fr, b.pays) pays, q.titre, b.canal, b.angle, b.resultat, b.etat, row_number() over (partition by b.metier order by b.gagnes desc, b.score desc, b.matiere desc) r from brigade b left join pays_noms p on p.code = b.pays left join produits q on q.id = b.produit_id) x where x.r <= 4)); end $f$;
create or replace function public.caisse_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('prevue', (select coalesce(sum(part_makciss(c.id)), 0) from commandes c join profils v on v.id = c.vendeur_id where c.devise = 'EUR' and commande_payee(c.id) and c.statut in ('acceptee','en_livraison')),
    'a_recevoir', (select coalesce(sum(montant), 0) from factures where devise = 'EUR' and statut in ('a_payer','declaree')), 'recue', (select coalesce(sum(montant), 0) from gains_entreprise()),
    'fil', (select coalesce(jsonb_agg(x order by x.le desc), '[]') from (select * from (
      select c.cree_le le, 'achat' genre, coalesce(nullif(a.entreprise, ''), a.nom) || ' achète à ' || coalesce(nullif(v.entreprise, ''), v.nom) titre, p.titre detail, c.quantite * c.prix_unitaire montant, c.devise, part_makciss(c.id) part, case when c.statut in ('annulee','refusee') then 'annulé' when commande_payee(c.id) then 'payé' else 'à payer' end etat from commandes c join profils a on a.id = c.client_id join profils v on v.id = c.vendeur_id left join produits p on p.id = c.produit_id
      union all select r.cree_le, 'reservation', 'Réservation sans compte', r.titre, r.quantite * r.prix_unitaire, r.devise, round(r.quantite * (r.prix_unitaire - coalesce((select cout_eur from cj_produits where produit_id = r.produit_id limit 1), 0)), 2), case when r.statut in ('payee','commandee','livree') then 'payé' when r.statut in ('annulee','refusee') then 'annulé' else 'à payer' end from reservations r
      union all select f.cree_le, 'facture', coalesce(nullif(v.entreprise, ''), v.nom) || ' vous doit', f.libelle, f.montant, f.devise, f.montant, case f.statut when 'payee' then 'reçu' when 'declaree' then 'à vérifier' when 'annulee' then 'annulé' else 'à payer' end from factures f join profils v on v.id = f.vendeur_id
      union all select u.cree_le, 'inscription', coalesce(nullif(u.entreprise, ''), nullif(u.nom, ''), 'Nouveau membre'), 'Nouveau : ' || metier(u.id), null, null, null, case u.statut when 'actif' then 'vérifié' when 'suspendu' then 'suspendu' else 'à vérifier' end from profils u where u.role <> 'fondateur') y order by y.le desc limit 60) x)); end $f$;
revoke all on function public.part_makciss(uuid), public.accroche(text,boolean), public.agent_brigade(), public.ventes_semaine(date), public.mission_fondateur(), public.caisse_fondateur() from public, anon, authenticated;
grant execute on function public.mission_fondateur(), public.caisse_fondateur() to authenticated;
select cron.schedule('agent-brigade', '17 * * * *', 'select public.agent_brigade()'); select public.agent_brigade();
