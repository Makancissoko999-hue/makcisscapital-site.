-- Vitrine des créateurs : un vendeur propose un produit, une commission et ses conditions ; un créateur filme, publie sur son compte,
-- et touche sa commission sur les ventes payées et livrées venues de son lien. MAKCISS et ses agents ne touchent jamais cet argent.
create table if not exists public.createurs_offres (
  id uuid primary key default gen_random_uuid(), auteur_id uuid not null references public.profils(id) on delete cascade,
  genre text not null default 'produit' check (genre in ('produit','vitrine')),
  produit_id uuid references public.produits(id) on delete cascade,
  titre text not null check (length(titre) between 3 and 160), lien text check (lien is null or (lien ~ '^https://[^\s<>"]+$' and length(lien) between 12 and 900)),
  prix numeric check (prix is null or prix > 0), devise text not null default 'EUR', stock integer,
  commission_pct numeric not null check (commission_pct > 0 and commission_pct <= 80),
  conditions text not null check (length(conditions) between 10 and 1500), langues text[] not null default '{fr,es}', hashtags text not null default '',
  exemplaire boolean not null default false, fin date,
  statut text not null default 'a_controler' check (statut in ('brouillon','a_controler','a_corriger','ouverte','en_pause','terminee','refusee')),
  controle jsonb not null default '{}', cree_le timestamptz not null default now(), maj_le timestamptz not null default now(),
  check ((genre = 'produit' and produit_id is not null) or (genre = 'vitrine' and lien is not null)));
create unique index if not exists createurs_offres_une on public.createurs_offres(produit_id) where genre = 'produit' and statut not in ('terminee','refusee');
create table if not exists public.createurs_participations (
  id uuid primary key default gen_random_uuid(), offre_id uuid not null references public.createurs_offres(id) on delete cascade,
  createur_id uuid not null references public.profils(id) on delete cascade, code text not null unique,
  commission_pct numeric not null, conditions text not null, accepte_le timestamptz not null default now(),
  video text, envoyee_le timestamptz, statut text not null default 'inscrit' check (statut in ('inscrit','envoyee','acceptee','a_corriger','refusee')),
  motif text, repondu_le timestamptz, clics integer not null default 0, unique (offre_id, createur_id));
create table if not exists public.createurs_ventes (
  id uuid primary key default gen_random_uuid(), participation_id uuid not null references public.createurs_participations(id) on delete restrict,
  payeur_id uuid not null, commande_id uuid unique references public.commandes(id), reservation_id uuid unique references public.reservations(id),
  base numeric not null, pct numeric not null, montant numeric not null, devise text not null,
  statut text not null default 'en_attente' check (statut in ('en_attente','livree','a_payer','payee','recue','annulee')),
  cree_le timestamptz not null default now(), livree_le timestamptz, payee_le timestamptz, reference text, recue_le timestamptz,
  check (num_nonnulls(commande_id, reservation_id) = 1));
alter table public.createurs_offres enable row level security; alter table public.createurs_participations enable row level security; alter table public.createurs_ventes enable row level security;
revoke all on public.createurs_offres, public.createurs_participations, public.createurs_ventes from anon, authenticated;

create or replace function public.createur_identifie(p uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from profils f where f.id = p and f.statut = 'actif' and (f.role in ('fondateur','vendeur','livreur') or exists (select 1 from verifications v where v.profil_id = p and v.statut = 'validee'))) $$;

-- Le contrôle et le calcul : les mêmes pour tout le monde
create or replace function public.createurs_controler(p_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare o createurs_offres; p produits; t text; pr numeric; st int; g numeric; r numeric; pb text[] := '{}'; note int; begin
  select * into o from createurs_offres where id = p_id; if not found then return null; end if;
  if o.genre = 'produit' then select * into p from produits where id = o.produit_id; pr := p.prix; st := p.stock_disponible;
    if p.statut <> 'publie' then pb := pb || 'Le produit n’est plus en ligne'::text; end if;
    if coalesce(array_length(p.photos, 1), 0) = 0 then pb := pb || 'Il manque une photo du produit'::text; end if;
    select c.reste_eur - round(pr * o.commission_pct / 100, 2) into r from cj_produits c where c.produit_id = p.id and p.devise = 'EUR' limit 1;
    if r < 2 then pb := pb || 'La commission est trop haute : il ne reste presque rien au vendeur'::text; end if;
  else pr := o.prix; st := o.stock; if pr is null then pb := pb || 'Il manque le prix'::text; end if; end if;
  t := lower(o.titre || ' ' || coalesce(p.titre || ' ' || coalesce(p.description, ''), '') || ' ' || o.conditions);
  if st = 0 then pb := pb || 'Le stock est à zéro'::text; end if;
  if t ~ '(maigrir|perte de poids|perder peso|adelgaz|guérit|guérir|cura el|médicament|medicamento|nad\+|cortisol|\mcbd\M|cannabis|nicotin|\mvape|cigarette|tabac|\marme\M|munition|casino|\mpari sportif|alcool|vodka|whisky|contrefa|réplique|réplica)' then pb := pb || 'Produit ou promesse interdits sur les réseaux (santé, tabac, alcool, armes, jeux, copies)'::text; end if;
  if o.fin < current_date then pb := pb || 'La date de fin est passée'::text; end if;
  g := round(coalesce(pr, 0) * o.commission_pct / 100, 2);
  if o.devise = 'EUR' and pr is not null and g < 1 then pb := pb || 'Le gain est trop petit : moins de 1 € par vente'::text; end if;
  -- Note sur 100 : le gain (50), le prix facile à acheter (25), le stock (15), l'exemplaire offert (10). Pas de ventes supposées.
  note := least(50, g * 5)::int + case when o.devise <> 'EUR' then 12 when pr between 15 and 60 then 25 when pr between 60 and 130 then 15 else 5 end + case when st is null then 8 when st >= 20 then 15 when st > 0 then 5 else 0 end + case when o.exemplaire then 10 else 0 end;
  return jsonb_build_object('ok', cardinality(pb) = 0, 'problemes', to_jsonb(pb), 'gain', g, 'prix', pr, 'stock', st, 'reste', r, 'note', case when cardinality(pb) = 0 then note else 0 end, 'le', now()); end $$;

create or replace function public.createurs_proposer(p jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare moi uuid := auth.uid(); f profils; pr produits; j uuid; k jsonb; pct numeric; g text := coalesce(p->>'genre', 'produit'); begin
  select * into f from profils where id = moi; if f.id is null or f.statut <> 'actif' then raise exception 'Vérifiez d’abord votre identité'; end if;
  if not createur_identifie(moi) then raise exception 'Vérifiez d’abord votre identité'; end if;
  if (p->>'accord')::boolean is not true then raise exception 'Cochez la case pour continuer'; end if;
  if (select count(*) from createurs_offres where auteur_id = moi and cree_le > now() - interval '1 day') >= 30 then raise exception 'Limite atteinte : 30 propositions par jour'; end if;
  if coalesce(p->>'commission_pct', '') !~ '^\d{1,2}([.]\d{1,2})?$' then raise exception 'Écrivez la commission en pourcentage'; end if; pct := (p->>'commission_pct')::numeric;
  if pct not between 1 and 80 then raise exception 'La commission doit être entre 1 et 80 %%'; end if;
  if length(trim(coalesce(p->>'conditions', ''))) < 10 then raise exception 'Écrivez vos conditions pour les vidéos'; end if;
  if g = 'produit' then select * into pr from produits where id = (p->>'produit_id')::uuid;
    if pr.id is null or pr.vendeur_id <> moi then raise exception 'Ce produit ne vous appartient pas'; end if;
    if exists (select 1 from createurs_offres where produit_id = pr.id and genre = 'produit' and statut not in ('terminee','refusee')) then raise exception 'Ce produit est déjà proposé aux créateurs'; end if;
  elsif coalesce(p->>'lien', '') !~ '^https://' then raise exception 'Collez le lien complet de votre vitrine ou de votre produit'; end if;
  insert into createurs_offres (auteur_id, genre, produit_id, titre, lien, prix, devise, commission_pct, conditions, langues, hashtags, exemplaire, fin)
  values (moi, g, pr.id, left(coalesce(pr.titre, trim(p->>'titre')), 160), case when g = 'vitrine' then trim(p->>'lien') end, case when g = 'vitrine' then nullif(p->>'prix', '')::numeric else pr.prix end, coalesce(pr.devise, 'EUR'),
    pct, left(trim(p->>'conditions'), 1500), coalesce((select array_agg(x) from jsonb_array_elements_text(p->'langues') x where x in ('fr','es','en')), '{fr,es}'), left(coalesce(p->>'hashtags', ''), 200), coalesce((p->>'exemplaire')::boolean, false), nullif(p->>'fin', '')::date) returning id into j;
  k := createurs_controler(j);
  update createurs_offres set controle = k, statut = case when not (k->>'ok')::boolean then 'a_corriger' when genre = 'produit' then 'ouverte' else 'a_controler' end where id = j;
  perform notifier_fondateurs('opportunite', case when g = 'vitrine' then 'Vitrine reçue : ' else 'Produit proposé aux créateurs : ' end || left(coalesce(pr.titre, p->>'titre'), 60), coalesce(nullif(f.entreprise, ''), f.nom) || ' · commission ' || pct || ' %', '#prive/createurs');
  return j; end $$;

create or replace function public.createurs_offre_action(p_id uuid, p_action text, p_pct numeric default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare o createurs_offres; k jsonb; begin
  select * into o from createurs_offres where id = p_id for update;
  if not found or not (o.auteur_id = auth.uid() or est_fondateur()) then raise exception 'Accès refusé'; end if;
  if p_action = 'ouvrir' and o.statut in ('brouillon','a_controler','a_corriger','en_pause') then
    if o.genre = 'vitrine' and not est_fondateur() then raise exception 'MAKCISS décide pour les vitrines'; end if;
    if p_pct is not null and p_pct <> o.commission_pct then
      if o.statut <> 'brouillon' and exists (select 1 from createurs_participations where offre_id = p_id) then raise exception 'Des créateurs ont déjà accepté cette commission'; end if;
      if p_pct not between 1 and 80 then raise exception 'La commission doit être entre 1 et 80 %%'; end if; update createurs_offres set commission_pct = p_pct where id = p_id; end if;
    k := createurs_controler(p_id); if not (k->>'ok')::boolean then raise exception '%', (select string_agg(x, ' · ') from jsonb_array_elements_text(k->'problemes') x); end if;
    update createurs_offres set statut = 'ouverte', controle = k, maj_le = now() where id = p_id;
    if o.auteur_id <> auth.uid() then perform notifier(o.auteur_id, 'opportunite', 'Votre proposition est acceptée', o.titre, '#createurs/miennes'); end if;
  elsif p_action = 'pause' and o.statut = 'ouverte' then update createurs_offres set statut = 'en_pause', controle = controle || '{"arret":"main"}', maj_le = now() where id = p_id;
  elsif p_action = 'terminer' then update createurs_offres set statut = 'terminee', maj_le = now() where id = p_id;
  elsif p_action = 'refuser' and est_fondateur() then update createurs_offres set statut = 'refusee', maj_le = now() where id = p_id;
    if o.auteur_id <> auth.uid() then perform notifier(o.auteur_id, 'opportunite', 'Votre proposition n’est pas retenue', o.titre, '#createurs/miennes'); end if;
  else raise exception 'Action impossible'; end if;
  return (select jsonb_build_object('statut', statut, 'controle', controle) from createurs_offres where id = p_id); end $$;

create or replace function public.createurs_catalogue() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select case when exists (select 1 from profils where id = auth.uid() and statut = 'actif') then coalesce((select jsonb_agg(x order by (x->>'note')::int desc, x->>'titre') from (
    select jsonb_build_object('id', o.id, 'genre', o.genre, 'produit_id', o.produit_id, 'titre', o.titre, 'photo', p.photos[1], 'lien', o.lien, 'prix', coalesce(p.prix, o.prix), 'devise', o.devise, 'pct', o.commission_pct,
      'gain', round(coalesce(p.prix, o.prix) * o.commission_pct / 100, 2), 'conditions', o.conditions, 'langues', o.langues, 'hashtags', o.hashtags, 'exemplaire', o.exemplaire, 'fin', o.fin, 'note', coalesce((o.controle->>'note')::int, 0),
      'vendeur', coalesce(nullif(f.entreprise, ''), split_part(f.nom, ' ', 1)), 'fondateur', f.role = 'fondateur', 'pays', p.pays_livraison, 'mien', o.auteur_id = auth.uid(), 'inscrit', exists (select 1 from createurs_participations c where c.offre_id = o.id and c.createur_id = auth.uid())) x
    from createurs_offres o join profils f on f.id = o.auteur_id left join produits p on p.id = o.produit_id where o.statut = 'ouverte' and o.genre = 'produit') s), '[]') end $$;

create or replace function public.createurs_participer(p_offre uuid, p_accord boolean) returns text language plpgsql security definer set search_path to 'public' as $$
declare o createurs_offres; c text; moi uuid := auth.uid(); begin
  if moi is null then raise exception 'Connexion requise'; end if;
  if not createur_identifie(moi) then raise exception 'Vérifiez d’abord votre identité'; end if;
  if p_accord is not true then raise exception 'Acceptez d’abord les conditions'; end if;
  select * into o from createurs_offres where id = p_offre and statut = 'ouverte' and genre = 'produit'; if not found then raise exception 'Cette proposition n’est plus ouverte'; end if;
  if o.auteur_id = moi then raise exception 'C’est votre propre produit'; end if;
  select code into c from createurs_participations where offre_id = p_offre and createur_id = moi; if c is not null then return c; end if;
  c := lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into createurs_participations (offre_id, createur_id, code, commission_pct, conditions) values (p_offre, moi, c, o.commission_pct, o.conditions);
  perform notifier(o.auteur_id, 'opportunite', 'Un créateur va filmer votre produit', o.titre, '#createurs/miennes'); return c; end $$;

create or replace function public.createurs_envoyer_video(p_id uuid, p_video text, p_accord boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare c createurs_participations; o createurs_offres; begin
  select * into c from createurs_participations where id = p_id and createur_id = auth.uid() for update; if not found then raise exception 'Accès refusé'; end if;
  if c.statut not in ('inscrit','a_corriger') then raise exception 'Votre vidéo est déjà envoyée'; end if;
  if p_accord is not true then raise exception 'Confirmez les règles avant d’envoyer'; end if;
  if coalesce(p_video, '') !~* '^https://([a-z0-9-]+\.)*(tiktok\.com|instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be)/[^\s<>"]+$' or length(p_video) > 400 then raise exception 'Collez le lien de votre vidéo TikTok, Instagram, Facebook ou YouTube'; end if;
  if exists (select 1 from createurs_participations where video = trim(p_video) and id <> p_id) then raise exception 'Cette vidéo est déjà enregistrée'; end if;
  update createurs_participations set video = trim(p_video), envoyee_le = now(), statut = 'envoyee', motif = null where id = p_id;
  select * into o from createurs_offres where id = c.offre_id; perform notifier(o.auteur_id, 'opportunite', 'Vidéo à regarder', o.titre, '#createurs/miennes'); end $$;

create or replace function public.createurs_juger_video(p_id uuid, p_decision text, p_motif text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c createurs_participations; o createurs_offres; begin
  select * into c from createurs_participations where id = p_id for update; select * into o from createurs_offres where id = c.offre_id;
  if o.id is null or not (o.auteur_id = auth.uid() or est_fondateur()) then raise exception 'Accès refusé'; end if;
  if c.statut <> 'envoyee' then raise exception 'Aucune vidéo à juger'; end if;
  if p_decision not in ('acceptee','a_corriger','refusee') then raise exception 'Action impossible'; end if;
  if p_decision <> 'acceptee' and length(trim(coalesce(p_motif, ''))) < 5 then raise exception 'Écrivez pourquoi'; end if;
  update createurs_participations set statut = p_decision, motif = left(trim(p_motif), 300), repondu_le = now() where id = p_id;
  perform notifier(c.createur_id, 'opportunite', case p_decision when 'acceptee' then 'Vidéo acceptée' when 'a_corriger' then 'Vidéo à corriger' else 'Vidéo refusée' end, o.titre || coalesce(' : ' || nullif(trim(p_motif), ''), ''), '#createurs/videos'); end $$;

create or replace function public.createur_clic(p_code text) returns void language sql security definer set search_path to 'public' as $$
  update createurs_participations set clics = clics + 1 where code = p_code and p_code ~ '^[0-9a-f]{10}$' and statut <> 'refusee' $$;

-- L'acheteur a commandé après avoir ouvert un lien de créateur
create or replace function public.createur_attribuer(p_code text, p_commande text default null, p_reservation uuid default null) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare c createurs_participations; o createurs_offres; k commandes; r reservations; b numeric; d text; v uuid; pid uuid; begin
  if auth.uid() is null or coalesce(p_code, '') !~ '^[0-9a-f]{10}$' then return false; end if;
  select * into c from createurs_participations where code = p_code and statut <> 'refusee'; if not found then return false; end if; select * into o from createurs_offres where id = c.offre_id;
  if c.createur_id = auth.uid() then return false; end if;
  if p_commande is not null then select * into k from commandes where numero = p_commande and client_id = auth.uid() and cree_le > now() - interval '1 hour'; pid := k.produit_id; b := k.prix_unitaire * k.quantite; d := k.devise; v := k.vendeur_id;
  else select * into r from reservations where jeton = p_reservation and client_id = auth.uid() and cree_le > now() - interval '1 hour'; pid := r.produit_id; b := r.prix_unitaire * r.quantite; d := r.devise; v := coalesce(r.vendeur_id, o.auteur_id); end if;
  if pid is null or pid is distinct from o.produit_id then return false; end if;
  insert into createurs_ventes (participation_id, payeur_id, commande_id, reservation_id, base, pct, montant, devise) values (c.id, v, k.id, r.id, b, c.commission_pct, round(b * c.commission_pct / 100, case when d in ('XOF','XAF','GNF') then 0 else 2 end), d) on conflict do nothing;
  return found; end $$;

create or replace function public.createurs_mien() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('identifie', createur_identifie(auth.uid()),
   'videos', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'titre', o.titre, 'produit_id', o.produit_id, 'photo', p.photos[1], 'code', c.code, 'pct', c.commission_pct, 'conditions', c.conditions, 'hashtags', o.hashtags, 'video', c.video, 'statut', c.statut, 'motif', c.motif, 'clics', c.clics, 'offre', o.statut,
      'ventes', (select count(*) from createurs_ventes v where v.participation_id = c.id and v.statut <> 'annulee')) order by c.accepte_le desc) from createurs_participations c join createurs_offres o on o.id = c.offre_id left join produits p on p.id = o.produit_id where c.createur_id = auth.uid()), '[]'),
   'gains', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'titre', o.titre, 'montant', v.montant, 'devise', v.devise, 'statut', v.statut, 'le', v.cree_le, 'reference', v.reference) order by v.cree_le desc) from createurs_ventes v join createurs_participations c on c.id = v.participation_id join createurs_offres o on o.id = c.offre_id where c.createur_id = auth.uid()), '[]'),
   'offres', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'genre', o.genre, 'titre', o.titre, 'pct', o.commission_pct, 'statut', o.statut, 'controle', o.controle,
      'videos', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'createur', split_part(f.nom, ' ', 1), 'video', c.video, 'statut', c.statut, 'motif', c.motif, 'clics', c.clics) order by c.accepte_le desc) from createurs_participations c join profils f on f.id = c.createur_id where c.offre_id = o.id), '[]')) order by o.cree_le desc) from createurs_offres o where o.auteur_id = auth.uid() and o.statut <> 'brouillon'), '[]'),
   'a_payer', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'titre', o.titre, 'createur', split_part(f.nom, ' ', 1), 'montant', v.montant, 'devise', v.devise, 'statut', v.statut, 'le', v.cree_le, 'reference', v.reference) order by v.cree_le desc) from createurs_ventes v join createurs_participations c on c.id = v.participation_id join createurs_offres o on o.id = c.offre_id join profils f on f.id = c.createur_id where v.payeur_id = auth.uid()), '[]')) $$;

-- Le vendeur dit qu'il a payé ; seul le créateur peut dire qu'il a reçu
create or replace function public.createurs_paiement(p_id uuid, p_action text, p_reference text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare v createurs_ventes; c uuid; begin select * into v from createurs_ventes where id = p_id for update; select createur_id into c from createurs_participations where id = v.participation_id;
  if p_action = 'payee' and v.payeur_id = auth.uid() and v.statut = 'a_payer' then
    if length(trim(coalesce(p_reference, ''))) < 3 then raise exception 'Écrivez comment vous avez payé (virement, numéro, date)'; end if;
    update createurs_ventes set statut = 'payee', payee_le = now(), reference = left(trim(p_reference), 120) where id = p_id;
    perform notifier(c, 'argent', 'Le vendeur dit vous avoir payé', v.montant || ' ' || v.devise || '. Confirmez seulement si l’argent est arrivé.', '#createurs/gains');
  elsif p_action = 'recue' and c = auth.uid() and v.statut = 'payee' then update createurs_ventes set statut = 'recue', recue_le = now() where id = p_id;
    perform notifier(v.payeur_id, 'argent', 'Le créateur a confirmé avoir reçu', v.montant || ' ' || v.devise, '#createurs/miennes');
  elsif p_action = 'pas_recue' and c = auth.uid() and v.statut = 'payee' then update createurs_ventes set statut = 'a_payer', payee_le = null where id = p_id;
    perform notifier(v.payeur_id, 'argent', 'Le créateur n’a pas reçu l’argent', v.montant || ' ' || v.devise, '#createurs/miennes'); perform notifier_fondateurs('argent', 'Commission non reçue par un créateur', v.montant || ' ' || v.devise, '#prive/createurs');
  else raise exception 'Action impossible'; end if; end $$;

create or replace function public.createurs_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$ begin
  if not est_fondateur() then raise exception 'Accès refusé'; end if;
  return jsonb_build_object('offres', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'genre', o.genre, 'produit_id', o.produit_id, 'titre', o.titre, 'lien', o.lien, 'photo', p.photos[1], 'prix', coalesce(p.prix, o.prix), 'devise', o.devise, 'pct', o.commission_pct, 'conditions', o.conditions, 'statut', o.statut, 'controle', o.controle,
     'auteur', coalesce(nullif(f.entreprise, ''), f.nom), 'mien', f.role = 'fondateur', 'createurs', (select count(*) from createurs_participations c where c.offre_id = o.id), 'videos', (select count(*) from createurs_participations c where c.offre_id = o.id and c.video is not null)) order by coalesce((o.controle->>'note')::int, 0) desc, o.titre) from createurs_offres o join profils f on f.id = o.auteur_id left join produits p on p.id = o.produit_id where o.statut not in ('terminee','refusee')), '[]'),
   'createurs', (select count(distinct createur_id) from createurs_participations), 'videos', (select count(*) from createurs_participations where video is not null), 'clics', (select coalesce(sum(clics), 0) from createurs_participations),
   'ventes', (select count(*) from createurs_ventes where statut <> 'annulee'), 'livrees', (select count(*) from createurs_ventes where statut in ('livree','a_payer','payee','recue')), 'agent', (select resultat from prive_agents where nom = 'Agent Créateurs')); end $$;

-- L'agent : contrôle, calcule, met en pause, remet en ligne, suit les ventes. Il ne paie jamais et n'écrit à personne hors du site.
create or replace function public.agent_createurs() returns void language plpgsql security definer set search_path to 'public' as $$
declare o createurs_offres; k jsonb; pausees int := 0; remises int := 0; neuves int := 0; ok int; begin
  if agents_arretes() then return; end if;
  insert into createurs_offres (auteur_id, produit_id, titre, prix, devise, commission_pct, conditions, statut)
   select p.vendeur_id, p.id, left(p.titre, 160), p.prix, p.devise, greatest(1, trim_scale(round(c.reste_eur * 0.30 / p.prix * 200) / 2)), 'Montrez le vrai produit et dites son vrai prix. Écrivez « Publicité » dans la vidéo ou le texte. Pas de fausse promesse, pas de musique sans droit. Mettez votre lien MAKCISS dans votre profil ou sous la vidéo.', 'brouillon'
   from produits p join profils f on f.id = p.vendeur_id and f.role = 'fondateur' join cj_produits c on c.produit_id = p.id
   where p.statut = 'publie' and p.devise = 'EUR' and c.reste_eur > 5 and not exists (select 1 from createurs_offres x where x.produit_id = p.id); get diagnostics neuves = row_count;
  for o in select * from createurs_offres where statut in ('brouillon','ouverte','en_pause','a_controler') loop
    k := createurs_controler(o.id);
    if o.statut = 'ouverte' and not (k->>'ok')::boolean then update createurs_offres set statut = case when fin < current_date then 'terminee' else 'en_pause' end, controle = k || '{"arret":"agent"}', maj_le = now() where id = o.id; pausees := pausees + 1;
      perform notifier(o.auteur_id, 'opportunite', 'Proposition en pause : ' || left(o.titre, 60), (select string_agg(x, ' · ') from jsonb_array_elements_text(k->'problemes') x), '#createurs/miennes');
    elsif o.statut = 'en_pause' and o.controle->>'arret' = 'agent' and (k->>'ok')::boolean then update createurs_offres set statut = 'ouverte', controle = k, maj_le = now() where id = o.id; remises := remises + 1;
    else update createurs_offres set controle = k || case when o.controle ? 'arret' then jsonb_build_object('arret', o.controle->>'arret') else '{}' end where id = o.id; end if; end loop;
  update createurs_participations set statut = 'acceptee', repondu_le = now(), motif = 'Sans réponse du vendeur pendant 7 jours' where statut = 'envoyee' and envoyee_le < now() - interval '7 days';
  -- Une vente compte seulement si le paiement est confirmé et le colis livré ; la commission est due 14 jours après la livraison
  update createurs_ventes v set statut = 'annulee' where v.statut in ('en_attente','livree','a_payer') and (exists (select 1 from commandes c where c.id = v.commande_id and c.statut in ('refusee','annulee')) or exists (select 1 from reservations r where r.id = v.reservation_id and r.statut in ('refusee','annulee')));
  update createurs_ventes v set statut = 'livree', livree_le = now() where v.statut = 'en_attente' and (exists (select 1 from commandes c where c.id = v.commande_id and c.statut = 'livree' and commande_payee(c.id)) or exists (select 1 from reservations r where r.id = v.reservation_id and r.statut = 'livree' and r.payee_le is not null));
  with d as (update createurs_ventes set statut = 'a_payer' where statut = 'livree' and livree_le < now() - interval '14 days' returning *) select count(notifier(d.payeur_id, 'argent', 'Commission à payer à un créateur', d.montant || ' ' || d.devise, '#createurs/miennes')::text) into ok from d;
  select count(*) into ok from createurs_offres where statut = 'ouverte';
  perform agent_passage('createurs', ok || ' produit(s) ouvert(s) aux créateurs · ' || (select count(*) from createurs_offres where statut = 'brouillon') || ' calculé(s), à ouvrir par le fondateur' || case when neuves > 0 then ' · ' || neuves || ' nouveau(x)' else '' end || case when pausees > 0 then ' · ' || pausees || ' mis en pause' else '' end || case when remises > 0 then ' · ' || remises || ' remis en ligne' else '' end); end $$;

revoke all on function public.createur_identifie(uuid), public.createurs_controler(uuid), public.agent_createurs() from public, anon, authenticated;
revoke all on function public.createurs_proposer(jsonb), public.createurs_offre_action(uuid, text, numeric), public.createurs_catalogue(), public.createurs_participer(uuid, boolean), public.createurs_envoyer_video(uuid, text, boolean), public.createurs_juger_video(uuid, text, text), public.createur_attribuer(text, text, uuid), public.createurs_mien(), public.createurs_paiement(uuid, text, text), public.createurs_tableau() from public, anon;
insert into public.prive_postes (code, nom, poste, mission, service, frequence, interdits, lieu, ordre, niveau) values ('createurs', 'Agent Créateurs', 'Contrôler les produits confiés aux créateurs de vidéos',
 'Toutes les 30 minutes, il vérifie chaque produit (en ligne, stock, photo, promesse interdite), calcule le gain du créateur et ce qui reste au vendeur, met en pause ce qui ne va pas, remet en ligne ce qui est réparé et suit les ventes jusqu’à la commission.', 'Ventes', 'toutes les 30 minutes', array['Payer','Promettre une commission à la place du vendeur','Compter une vente non payée','Écrire à des personnes hors du site'], 'base', 73, 1) on conflict do nothing;
insert into public.prive_academie (theme, titre, contenu, source, auteur) values ('Méthode des plateformes', 'Choisir et retirer des produits de vitrine',
E'GARDER : en stock, disponible, vraie photo, gain d’au moins 1 € par vente, utile et facile à montrer en vidéo, prix entre 15 et 130 €.\nRETIRER : épuisé, indisponible, sans commission, gain de quelques centimes, promesse de santé ou de perte de poids, tabac, alcool, armes, jeux, copies de marques.\nCALCUL : gain = prix × commission. Reste au vendeur = marge − gain. S’il reste moins de 2 €, la commission est trop haute.\nVIDÉO : le créateur montre le vrai produit, dit son vrai prix, écrit « Publicité » et respecte les conditions du vendeur.\nNe jamais supposer des ventes : on compte seulement ce qui est payé et livré.', 'Règle du fondateur et tri de la vitrine TikTok, 23/12/2026', 'Fondateur et Claude');
select cron.schedule('agent-createurs', '15,45 * * * *', 'select public.agent_createurs()');
select public.agent_createurs();
