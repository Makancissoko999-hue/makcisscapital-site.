-- Atelier clients : une commande simple (une vidéo ou une affiche) se fait toute seule, du devis à la livraison.
-- Rien n'est fabriqué sans argent prouvé : par Stripe, ou confirmé par le fondateur (Bizum, virement). La parole du client ne suffit jamais.
-- Tant que le réglage « atelier_clients » n'est pas « oui », rien ne change pour personne.
alter table public.commandes_video add column if not exists mots jsonb, add column if not exists prise_le timestamptz, add column if not exists essais int not null default 0, add column if not exists faute text, add column if not exists fichiers_effaces_le timestamptz;
alter table public.commandes_video drop constraint commandes_video_offre_check, add constraint commandes_video_offre_check check (offre in ('une','trois','cinq','montage','mois','affiche'));
insert into public.prive_config (cle, valeur) values ('atelier_clients', 'non') on conflict (cle) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('commandes-video', 'commandes-video', false, 50331648, array['image/jpeg','video/mp4']) on conflict (id) do nothing;

create or replace function public.atelier_clients_ouvert() returns boolean language sql stable security definer set search_path to 'public' as $f$ select coalesce((select valeur from prive_config where cle = 'atelier_clients'), 'non') = 'oui' and not agents_arretes() $f$;

create or replace function public.video_photos_nombre(p_jeton uuid) returns int language sql stable security definer set search_path to 'public' as $f$ select count(*)::int from storage.objects where bucket_id = 'commandes-video' and name ~ ('^' || p_jeton || '/[1-6]\.jpg$') $f$;

-- Le client dépose seulement 1.jpg à 6.jpg, dans le dossier de SA commande, avant d'avoir accepté le devis. Il ne peut rien lire ni remplacer.
create or replace function public.video_photo_permise(p_nom text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select p_nom ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-6]\.jpg$' and exists (select 1 from commandes_video where jeton::text = split_part(p_nom, '/', 1) and mots is not null and statut = 'devis' and cree_le > now() - interval '14 days') $f$;
drop policy if exists "client depose les photos de sa commande" on storage.objects;
create policy "client depose les photos de sa commande" on storage.objects for insert to anon, authenticated with check (bucket_id = 'commandes-video' and public.video_photo_permise(name));

-- Les mots du client, vérifiés. Rien n'est inventé ni ajouté.
create or replace function public.video_mots(p jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare k text; n int; v text; r jsonb := '{}'; begin
  for k, n in select * from (values ('nom', 40), ('atout1', 46), ('atout2', 46), ('prix', 14), ('appel', 40)) x loop
    v := nullif(trim(regexp_replace(coalesce(p->>k, ''), '[[:cntrl:]\s]+', ' ', 'g')), '');
    if v is null and k in ('nom','atout1','appel') then raise exception 'Remplissez le nom, l’atout et l’adresse pour acheter'; end if;
    if length(v) > n then raise exception 'Un texte est trop long'; end if;
    if v ~ '[^ ]{31,}' then raise exception 'Un mot est trop long pour l’image'; end if;
    r := r || jsonb_build_object(k, v);
  end loop; return r; end $f$;

-- Le contrat connaît aussi l'affiche (un seul fichier à imprimer).
do $do$ declare d text := pg_get_functiondef('public.video_contrat(public.commandes_video)'::regprocedure); begin
  if position('''affiche''' in d) = 0 then
    d := replace(d, 'when ''cinq'' then array[', 'when ''affiche'' then array[''une affiche A4 verticale, prête à imprimer'',''un cartel A4 vertical, listo para imprimir'',''one portrait A4 poster, ready to print''] when ''cinq'' then array['); execute d;
  end if; end $do$;
-- « charme » et « alarme » ne sont pas des armes : le filtre lit maintenant des mots entiers.
do $do$ begin execute replace(pg_get_functiondef('public.video_demander(jsonb)'::regprocedure), '''(arme|munition', '''\m(armes?\M|munition'); end $do$;
create or replace function public.video_contrat_final(c commandes_video) returns text language sql immutable set search_path to 'public' as $f$
  select case when c.offre = 'affiche' then regexp_replace(video_contrat(c), '7\. [^\n]*', case c.langue when 'es' then '7. Tu cartel. Después del pago puedes imprimirlo y publicarlo donde quieras, sin límite de tiempo.' when 'en' then '7. Your poster. After payment you can print and publish it anywhere, with no time limit.' else '7. Votre affiche. Après le paiement, vous pouvez l’imprimer et la publier partout, sans limite de temps.' end) else video_contrat(c) end $f$;
revoke all on function public.video_contrat_final(commandes_video) from public, anon, authenticated;

create or replace function public.video_express(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m jsonb; r jsonb; c commandes_video; o text := case when p->>'offre' = 'affiche' then 'affiche' else 'une' end; g text := case when p->>'langue_video' in ('fr','es','en') then p->>'langue_video' else 'fr' end; begin
  if not atelier_clients_ouvert() then raise exception 'La commande automatique est fermée. Utilisez le formulaire de devis.'; end if;
  if coalesce(p->>'site', '') <> '' then return jsonb_build_object('jeton', gen_random_uuid()); end if;
  if nullif(trim(p->>'email'), '') is null then raise exception 'Écrivez votre email : nous y envoyons le fichier'; end if;
  m := video_mots(p->'mots');
  r := video_demander((p - 'mots' - 'lien' - 'exemple' - 'date_voulue') || jsonb_build_object('offre', 'une', 'langues_video', jsonb_build_array(g), 'sujet', concat_ws(' · ', m->>'nom', m->>'atout1', m->>'atout2', m->>'prix', m->>'appel')));
  select * into c from commandes_video where jeton = (r->>'jeton')::uuid for update;
  c.offre := o; c.prix := case o when 'affiche' then 15 else 29 end; c.jours := 2;
  update commandes_video set offre = o, mots = m, prix = c.prix, jours = c.jours, contrat = video_contrat_final(c), statut = 'devis' where id = c.id;
  update notifications set titre = 'Commande automatique : ' || left(c.commerce, 60), corps = c.prix || ' € · l’atelier s’en occupe, rien à faire' where type = 'affaire' and cree_le = now() and lien = '#prive/ventes-video';
  return r; end $f$;

create or replace function public.video_garde_photos() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.statut = 'acceptee' and old.statut = 'devis' and new.mots is not null and video_photos_nombre(new.jeton) < (case new.offre when 'affiche' then 1 else 3 end) then raise exception 'Ajoutez vos photos avant d’accepter'; end if; return new; end $f$;
drop trigger if exists video_garde_photos on public.commandes_video;
create trigger video_garde_photos before update of statut on public.commandes_video for each row execute function public.video_garde_photos();

-- La correction comprise : le client change ses mots lui-même, l'atelier refait le fichier.
create or replace function public.video_corriger(p_jeton uuid, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; m jsonb := video_mots(p); begin
  select * into c from commandes_video where jeton = p_jeton for update;
  if c.id is null or c.mots is null or c.statut <> 'livree' or c.corrections >= 1 or c.livre_le < now() - interval '7 days' then raise exception 'La correction comprise est déjà utilisée ou le délai est passé'; end if;
  if m::text ~* '\m(armes?\M|munition|drogue|cannabis|cocaïne|faux papiers|contrefaçon|explosif|casino|pari sportif)' then raise exception 'Nous ne faisons pas de vidéo sur ce sujet'; end if;
  update commandes_video set mots = m, statut = 'payee', corrections = 1, correction = 'mots', prise_le = null, essais = 0, faute = null, maj_le = now() where id = c.id; return video_lire(p_jeton); end $f$;

create or replace function public.video_lire(p_jeton uuid) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('numero', id, 'statut', statut, 'commerce', commerce, 'offre', offre, 'sujet', sujet, 'prix', prix, 'jours', jours, 'contrat', contrat, 'signataire', signataire, 'accepte_le', accepte_le, 'paye_dit', paye_dit_le is not null, 'livraison', case when statut in ('livree','terminee') then livraison end, 'correction_possible', statut = 'livree' and corrections < 1 and livre_le > now() - interval '7 days',
    'mots', mots, 'photos', case when mots is not null then video_photos_nombre(jeton) end, 'photos_min', case when mots is not null then case offre when 'affiche' then 1 else 3 end end, 'carte', statut = 'acceptee' and paye_dit_le is null and carte_ouverte(),
    'payer', case when statut = 'acceptee' then (select jsonb_agg(jsonb_build_object('nom', nom, 'instructions', instructions) order by cree_le) from moyens_makciss where actif) end) from commandes_video where jeton = p_jeton $f$;

-- ===== Le côté de l'atelier : réservé au serveur (fonction « atelier-clients », identité GitHub vérifiée) =====
create or replace function public.atelier_clients_prendre() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if not atelier_clients_ouvert() then return null; end if;
  select * into c from commandes_video where statut = 'payee' and paye_le is not null and mots is not null and (correction is null or correction = 'mots') and essais < 3 and (prise_le is null or prise_le < now() - interval '1 hour') order by paye_le limit 1 for update skip locked;
  perform agent_passage('fabricant', (select count(*) from commandes_video where mots is not null and statut = 'payee') || ' à fabriquer · ' || (select count(*) from commandes_video where mots is not null and livre_le is not null) || ' livrée(s)');
  if c.id is null then return null; end if;
  update commandes_video set prise_le = now(), essais = essais + 1 where id = c.id;
  return jsonb_build_object('id', c.id, 'jeton', c.jeton, 'offre', c.offre, 'modele', c.modele, 'langue', c.langues_video[1], 'commerce', c.commerce, 'mots', c.mots, 'version', c.corrections); end $f$;

create or replace function public.atelier_clients_livrer(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update commandes_video set statut = 'livree', livraison = 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/atelier-clients?fichier=' || jeton, livre_le = now(), faute = null, maj_le = now()
    where id = p_id and statut = 'payee' and mots is not null and prise_le is not null and exists (select 1 from storage.objects where bucket_id = 'commandes-video' and name = jeton || '/livraison-' || corrections || case offre when 'affiche' then '.jpg' else '.mp4' end) returning * into c;
  if c.id is null then return null; end if;
  perform notifier_fondateurs('affaire', 'Livré tout seul : ' || left(c.commerce, 60), c.prix || ' € · fabriqué, contrôlé et livré', '#prive/ventes-video');
  return jsonb_build_object('id', c.id, 'jeton', c.jeton, 'email', c.email, 'langue', c.langue, 'offre', c.offre, 'version', c.corrections); end $f$;

create or replace function public.atelier_clients_rate(p_id bigint, p_faute text, p_fin boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update commandes_video set faute = left(p_faute, 200), prise_le = null, essais = case when p_fin then 3 else essais end where id = p_id and statut = 'payee' returning * into c;
  if c.essais >= 3 then perform notifier_fondateurs('alerte', 'Commande payée à finir : ' || left(c.commerce, 60), 'L’atelier n’a pas réussi : ' || left(p_faute, 80), '#prive/ventes-video'); end if; end $f$;

-- Les fichiers ne restent pas pour toujours : commande jamais payée après 14 jours, commande livrée après 90 jours.
create or replace function public.atelier_clients_a_effacer() returns jsonb language plpgsql security definer set search_path to 'public' as $f$ begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  return (select coalesce(jsonb_agg(jeton), '[]') from (select jeton from commandes_video where mots is not null and fichiers_effaces_le is null and ((statut in ('devis','acceptee') and paye_dit_le is null and maj_le < now() - interval '14 days') or (statut in ('annulee','refusee') and maj_le < now() - interval '2 days') or (statut in ('livree','terminee') and livre_le < now() - interval '90 days')) limit 20) x); end $f$;

-- ===== Carte (Stripe) : la même preuve que pour les réservations =====
create or replace function public.stripe_a_payer(p_jeton uuid, p_essai uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r reservations; c commandes_video; begin if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if p_essai is not null then if exists (select 1 from stripe_essais where id = p_essai and reussi_le is null and cree_le > now() - interval '1 hour') then return jsonb_build_object('mode', 'essai', 'ref', 'essai:' || p_essai, 'titre', 'Essai MAKCISS CAPITAL', 'centimes', 100, 'devise', 'EUR'); end if; return null; end if;
  select * into c from commandes_video where jeton = p_jeton;
  if found then if not carte_ouverte() or c.statut <> 'acceptee' or c.paye_dit_le is not null or c.prix is null then return null; end if;
    return jsonb_build_object('mode', 'reel', 'ref', 'v:' || c.id, 'titre', 'MAKCISS CAPITAL · n° ' || c.id, 'centimes', round(c.prix * 100)::int, 'devise', 'EUR', 'email', c.email, 'numero', c.id, 'page', 'video-pro.html'); end if;
  select * into r from reservations where jeton = p_jeton; if not found or not carte_ouverte() or r.statut <> 'acceptee' or r.vendeur_id is not null or r.devise <> 'EUR' or r.acceptee_le < now() - interval '3 days' then return null; end if;
  return jsonb_build_object('mode', 'reel', 'ref', 'r:' || r.id, 'titre', r.quantite || ' × ' || r.titre, 'centimes', round((r.quantite * r.prix_unitaire + r.frais) * 100)::int, 'devise', 'EUR', 'email', r.email, 'numero', r.numero); end $f$;

create or replace function public.prouver_paiement(p_ref text, p_prestataire text, p_transaction text, p_montant numeric, p_devise text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare du numeric; dv text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if length(coalesce(p_transaction, '')) < 6 or length(coalesce(p_prestataire, '')) < 3 then raise exception 'Preuve incomplète'; end if;
  select x.m, x.d into du, dv from (select 'c:' || id r, quantite * prix_unitaire m, devise d from commandes union all select 'r:' || id, quantite * prix_unitaire + frais, devise from reservations union all select 'v:' || id, prix, 'EUR' from commandes_video) x where x.r = p_ref;
  if du is null then raise exception 'Commande introuvable'; end if;
  if du is distinct from p_montant or dv is distinct from p_devise then raise exception 'Le montant prouvé ne correspond pas à la commande'; end if;
  insert into preuves_paiement (ref, prestataire, transaction, montant, devise) values (p_ref, p_prestataire, p_transaction, p_montant, p_devise);
  perform tracer('Prestataire de paiement', 'paiement prouvé', p_ref, p_montant || ' ' || p_devise); end $f$;

create or replace function public.stripe_confirmer(p_evenement text, p_transaction text, p_ref text, p_centimes integer, p_devise text, p_reel boolean) returns text language plpgsql security definer set search_path to 'public' as $f$
declare res text; r reservations; c commandes_video; e uuid; begin if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  insert into stripe_evenements (id, reel, ref, montant, devise, resultat) values (p_evenement, p_reel, p_ref, p_centimes, upper(p_devise), 'recu') on conflict (id) do nothing; if not found then return 'deja'; end if;
  if p_ref ~ '^essai:[0-9a-f-]{36}$' and not p_reel then e := substr(p_ref, 7)::uuid;
    update stripe_essais set reussi_le = now(), transaction = p_transaction where id = e and reussi_le is null and p_centimes = 100 and upper(p_devise) = 'EUR'; res := case when found then 'essai' else 'essai refuse' end;
    if res = 'essai' then perform tracer('Stripe (test)', 'essai de paiement réussi', 'aucun argent réel', p_transaction); end if;
  elsif p_ref ~ '^r:[0-9a-f-]{36}$' and p_reel then
    begin select * into r from reservations where id = substr(p_ref, 3)::uuid for update;
      if r.id is null then raise exception 'réservation introuvable'; end if; if r.statut not in ('acceptee','paiement_declare') then raise exception 'réservation déjà %', r.statut; end if;
      perform prouver_paiement(p_ref, 'Stripe', p_transaction, p_centimes / 100.0, upper(p_devise));
      update reservations set statut = 'payee', paiement = 'Carte (Stripe)', maj_le = now() where id = r.id; res := 'vente';
      perform notifier_fondateurs('commande', 'Paiement reçu, réservation n° ' || r.numero, (p_centimes / 100.0)::numeric(12,2) || ' ' || upper(p_devise) || ' par carte, prouvé par Stripe.', '#prive/ventes');
    exception when others then res := 'a verifier : ' || left(sqlerrm, 150); perform notifier_fondateurs('alerte', 'Un paiement par carte est à vérifier', left(sqlerrm, 120) || '. Rien n’a été compté. Regardez dans Stripe.', '#prive/carte'); end;
  elsif p_ref ~ '^v:\d{1,18}$' and p_reel then
    begin select * into c from commandes_video where id = substr(p_ref, 3)::bigint for update;
      if c.id is null then raise exception 'commande introuvable'; end if; if c.statut <> 'acceptee' then raise exception 'commande déjà %', c.statut; end if;
      perform prouver_paiement(p_ref, 'Stripe', p_transaction, p_centimes / 100.0, upper(p_devise));
      update commandes_video set statut = 'payee', paye_le = now(), maj_le = now() where id = c.id; res := 'vente';
      perform notifier_fondateurs('commande', 'Paiement reçu : ' || left(c.commerce, 60), (p_centimes / 100.0)::numeric(12,2) || ' € par carte, prouvé par Stripe.', '#prive/ventes-video');
    exception when others then res := 'a verifier : ' || left(sqlerrm, 150); perform notifier_fondateurs('alerte', 'Un paiement par carte est à vérifier', left(sqlerrm, 120) || '. Rien n’a été compté. Regardez dans Stripe.', '#prive/carte'); end;
  else res := 'ignore'; end if;
  update stripe_evenements set resultat = res where id = p_evenement; return res; end $f$;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('fabricant', 'Agent Fabricant', 'Fabriquer et livrer les commandes payées', 'Prend chaque vidéo ou affiche payée, la fabrique avec les photos et les mots du client, la contrôle et la livre par email.', array['Fabriquer sans argent prouvé','Inventer un prix, un avis ou une promesse','Montrer les photos d’un client à un autre'], 2, 'base', 'toutes les 15 minutes', 48, 'Ventes') on conflict do nothing;

revoke all on function public.atelier_clients_prendre(), public.atelier_clients_livrer(bigint), public.atelier_clients_rate(bigint, text, boolean), public.atelier_clients_a_effacer(), public.video_garde_photos(), public.video_photos_nombre(uuid), public.video_mots(jsonb) from public, anon, authenticated;
grant execute on function public.atelier_clients_prendre(), public.atelier_clients_livrer(bigint), public.atelier_clients_rate(bigint, text, boolean), public.atelier_clients_a_effacer() to service_role;
revoke all on function public.atelier_clients_ouvert(), public.video_photo_permise(text), public.video_express(jsonb), public.video_corriger(uuid, jsonb) from public;
grant execute on function public.atelier_clients_ouvert(), public.video_photo_permise(text), public.video_express(jsonb), public.video_corriger(uuid, jsonb) to anon, authenticated, service_role;
