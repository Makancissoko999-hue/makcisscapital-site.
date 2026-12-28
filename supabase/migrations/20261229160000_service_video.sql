-- Service vidéo payant : demande → devis → contrat accepté en ligne → paiement confirmé par le fondateur → livraison → une correction incluse.
-- Aucune décision d'argent automatique : le prix, « argent reçu » et la livraison sont toujours des gestes du fondateur.
create table if not exists public.commandes_video (
  id bigint generated always as identity primary key, jeton uuid not null unique default gen_random_uuid(),
  statut text not null default 'nouvelle' check (statut in ('nouvelle','devis','acceptee','payee','livree','terminee','refusee','annulee')),
  langue text not null default 'fr' check (langue in ('fr','es','en')), offre text not null check (offre in ('une','trois','cinq','montage')),
  modele text not null check (modele in ('produit','promo','lieu','service','autre')), langues_video text[] not null default '{}',
  nom text not null, commerce text not null, pays text not null, email text, telephone text, sujet text not null, lien text, exemple text, date_voulue date,
  prix numeric check (prix > 0 and prix <= 10000), jours int check (jours between 1 and 60), precisions text, contrat text,
  signataire text, accepte_le timestamptz, paye_dit_le timestamptz, paye_le timestamptz, livraison text, livre_le timestamptz, corrections int not null default 0, correction text, cree_le timestamptz not null default now(), maj_le timestamptz not null default now());
alter table public.commandes_video enable row level security;
revoke all on public.commandes_video from anon, authenticated;

create or replace function public.video_demander(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare e text := lower(nullif(trim(p->>'email'), '')); t text := nullif(regexp_replace(coalesce(p->>'telephone', ''), '[^\d+]', '', 'g'), ''); s text := trim(coalesce(p->>'sujet', '')); g text := case when p->>'langue' in ('es','en') then p->>'langue' else 'fr' end; j uuid; d date; begin
  if coalesce(p->>'site', '') <> '' then return jsonb_build_object('jeton', gen_random_uuid()); end if;
  if (p->>'accord')::boolean is not true then raise exception 'Cochez la case pour continuer'; end if;
  if length(s) not between 10 and 1500 then raise exception 'Dites en quelques mots ce que la vidéo doit montrer'; end if;
  if length(trim(coalesce(p->>'nom', ''))) not between 2 and 80 or length(trim(coalesce(p->>'commerce', ''))) not between 2 and 120 or length(trim(coalesce(p->>'pays', ''))) not between 2 and 60 then raise exception 'Écrivez votre nom, votre commerce et votre pays'; end if;
  if e is null and t is null then raise exception 'Laissez un email ou un téléphone'; end if;
  if e is not null and (e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 160) then raise exception 'Email non valable'; end if; if t is not null and t !~ '^\+?\d{8,15}$' then raise exception 'Téléphone non valable'; end if;
  if coalesce(nullif(trim(p->>'lien'), ''), 'https://') !~ '^https://' or length(p->>'lien') > 500 or coalesce(nullif(trim(p->>'exemple'), ''), 'https://') !~ '^https://' or length(p->>'exemple') > 500 then raise exception 'Un lien commence par https://'; end if;
  if s ~* '(arme|munition|drogue|cannabis|cocaïne|faux papiers|contrefaçon|explosif|casino|pari sportif)' then raise exception 'Nous ne faisons pas de vidéo sur ce sujet'; end if;
  if (select count(*) from commandes_video where cree_le > now() - interval '1 hour') >= 30 or (select count(*) from commandes_video where cree_le > now() - interval '1 day' and (email = e or telephone = t)) >= 3 then raise exception 'Trop de demandes. Réessayez plus tard.'; end if;
  begin d := nullif(p->>'date_voulue', '')::date; exception when others then d := null; end;
  insert into commandes_video (langue, offre, modele, langues_video, nom, commerce, pays, email, telephone, sujet, lien, exemple, date_voulue)
    values (g, case when p->>'offre' in ('une','trois','cinq','montage') then p->>'offre' else 'une' end, case when p->>'modele' in ('produit','promo','lieu','service') then p->>'modele' else 'autre' end,
      array(select x from jsonb_array_elements_text(case jsonb_typeof(p->'langues_video') when 'array' then p->'langues_video' else '[]' end) x where x in ('fr','es','en')), trim(p->>'nom'), trim(p->>'commerce'), trim(p->>'pays'), e, t, s, nullif(trim(p->>'lien'), ''), nullif(trim(p->>'exemple'), ''), case when d >= current_date then d end) returning jeton into j;
  perform notifier_fondateurs('affaire', 'Commande de vidéo : ' || left(trim(p->>'commerce'), 60), trim(p->>'pays') || ' · faites votre devis', '#prive/ventes-video'); return jsonb_build_object('jeton', j);
end $f$;

create or replace function public.video_contrat(c public.commandes_video) returns text language sql immutable set search_path to 'public' as $f$
  select case c.langue
  when 'es' then format(E'1. Trabajo. MAKCISS CAPITAL crea para %s: %s%s\n2. Precio. %s € en total. No hay ningún otro gasto.\n3. Pago. Pagas después de aceptar. El trabajo empieza cuando se recibe el pago.\n4. Plazo. %s día(s) desde el pago y desde que tengamos tus fotos y datos.\n5. Corrección. Una corrección incluida, si la pides en los 7 días después de la entrega.\n6. Tus imágenes. Confirmas que tienes derecho a usar las fotos, vídeos, marcas y textos que envías, y que lo que dicen es verdad.\n7. Tu vídeo. Después del pago puedes usarlo donde quieras, sin límite de tiempo. La voz se crea con IA. Si la música pide citar al autor, el crédito queda en el vídeo.\n8. Si no entregamos a tiempo, puedes anular y te devolvemos todo el dinero.\n9. No prometemos visitas ni ventas.', c.commerce, w.o, coalesce('. ' || c.precisions, '.'), w.px, c.jours)
  when 'en' then format(E'1. Work. MAKCISS CAPITAL creates for %s: %s%s\n2. Price. €%s in total. There is no other cost.\n3. Payment. You pay after accepting. Work starts once the payment is received.\n4. Time. %s day(s) from payment and from the moment we have your photos and details.\n5. Changes. One round of changes included, if you ask within 7 days of delivery.\n6. Your images. You confirm you have the right to use the photos, videos, brands and texts you send, and that what they say is true.\n7. Your video. After payment you can use it anywhere, with no time limit. The voice is made with AI. If the music requires a credit, it stays in the video.\n8. If we do not deliver on time, you can cancel and we refund everything.\n9. We do not promise views or sales.', c.commerce, w.o, coalesce('. ' || c.precisions, '.'), replace(w.px, ',', '.'), c.jours)
  else format(E'1. Travail. MAKCISS CAPITAL crée pour %s : %s%s\n2. Prix. %s € au total. Il n’y a aucun autre frais.\n3. Paiement. Vous payez après avoir accepté. Le travail commence quand le paiement est reçu.\n4. Délai. %s jour(s) à partir du paiement et de la réception de vos photos et informations.\n5. Correction. Une correction est comprise, si vous la demandez dans les 7 jours après la livraison.\n6. Vos images. Vous confirmez avoir le droit d’utiliser les photos, vidéos, marques et textes envoyés, et que ce qu’ils disent est vrai.\n7. Votre vidéo. Après le paiement, vous pouvez l’utiliser partout, sans limite de temps. La voix est créée par IA. Si la musique demande de citer son auteur, la mention reste dans la vidéo.\n8. Si nous ne livrons pas à temps, vous pouvez annuler et nous remboursons tout.\n9. Nous ne promettons ni vues ni ventes.', c.commerce, w.o, coalesce('. ' || c.precisions, '.'), w.px, c.jours) end
  from (select replace(to_char(c.prix, 'FM99990.00'), '.', ',') px, (case c.offre when 'une' then array['une vidéo verticale de 15 à 20 secondes, avec voix et musique','un vídeo vertical de 15 a 20 segundos, con voz y música','one 15 to 20 second vertical video, with voice and music'] when 'trois' then array['la même vidéo en français, en espagnol et en anglais','el mismo vídeo en francés, español e inglés','the same video in French, Spanish and English'] when 'cinq' then array['cinq vidéos verticales de 15 à 20 secondes','cinco vídeos verticales de 15 a 20 segundos','five 15 to 20 second vertical videos'] else array['le montage de vos images','el montaje de tus imágenes','the editing of your footage'] end)[case c.langue when 'fr' then 1 when 'es' then 2 else 3 end] o) w $f$;

create or replace function public.video_lire(p_jeton uuid) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('numero', id, 'statut', statut, 'commerce', commerce, 'offre', offre, 'sujet', sujet, 'prix', prix, 'jours', jours, 'contrat', contrat, 'signataire', signataire, 'accepte_le', accepte_le, 'paye_dit', paye_dit_le is not null, 'livraison', case when statut in ('livree','terminee') then livraison end, 'correction_possible', statut = 'livree' and corrections < 1 and livre_le > now() - interval '7 days',
    'payer', case when statut = 'acceptee' then (select jsonb_agg(jsonb_build_object('nom', nom, 'instructions', instructions) order by cree_le) from moyens_makciss where actif) end) from commandes_video where jeton = p_jeton $f$;

create or replace function public.video_repondre(p_jeton uuid, p_action text, p_texte text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; x text := nullif(trim(coalesce(p_texte, '')), ''); begin
  select * into c from commandes_video where jeton = p_jeton for update; if not found then raise exception 'Commande introuvable'; end if;
  if p_action = 'accepter' and c.statut = 'devis' then if length(coalesce(x, '')) not between 2 and 80 then raise exception 'Écrivez votre nom pour accepter'; end if;
    update commandes_video set statut = 'acceptee', signataire = x, accepte_le = now(), maj_le = now() where id = c.id; perform notifier_fondateurs('affaire', 'Devis accepté : ' || left(c.commerce, 60), c.prix || ' € · attendez le paiement avant de commencer', '#prive/ventes-video');
  elsif p_action = 'annuler' and c.statut in ('nouvelle','devis','acceptee') then update commandes_video set statut = 'annulee', maj_le = now() where id = c.id; perform notifier_fondateurs('affaire', 'Commande annulée : ' || left(c.commerce, 60), 'Le client a annulé', '#prive/ventes-video');
  elsif p_action = 'paye' and c.statut = 'acceptee' then if c.paye_dit_le is null then update commandes_video set paye_dit_le = now(), maj_le = now() where id = c.id; perform notifier_fondateurs('affaire', 'Le client dit avoir payé', left(c.commerce, 60) || ' · ' || c.prix || ' € · vérifiez votre compte', '#prive/ventes-video'); end if;
  elsif p_action = 'correction' and c.statut = 'livree' then if c.corrections >= 1 or c.livre_le < now() - interval '7 days' then raise exception 'La correction comprise est déjà utilisée ou le délai est passé'; end if; if length(coalesce(x, '')) not between 5 and 1000 then raise exception 'Dites ce qu’il faut corriger'; end if;
    update commandes_video set statut = 'payee', corrections = corrections + 1, correction = x, maj_le = now() where id = c.id; perform notifier_fondateurs('affaire', 'Correction demandée : ' || left(c.commerce, 60), left(x, 120), '#prive/ventes-video');
  elsif p_action = 'valider' and c.statut = 'livree' then update commandes_video set statut = 'terminee', maj_le = now() where id = c.id; perform notifier_fondateurs('affaire', 'Vidéo validée : ' || left(c.commerce, 60), 'Le client est d’accord', '#prive/ventes-video');
  else raise exception 'Cette action n’est pas possible maintenant'; end if;
  return video_lire(p_jeton); end $f$;

create or replace function public.video_liste() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('encaisse', (select coalesce(sum(prix), 0) from commandes_video where paye_le is not null), 'attendu', (select coalesce(sum(prix), 0) from commandes_video where statut = 'acceptee'), 'paiement_pret', exists (select 1 from moyens_makciss where actif),
    'commandes', (select coalesce(jsonb_agg(to_jsonb(c) order by (c.statut in ('terminee','refusee','annulee')), c.maj_le desc), '[]') from (select * from commandes_video order by maj_le desc limit 200) c)); end $f$;

create or replace function public.video_decider(p_id bigint, p_action text, p jsonb default '{}') returns text language plpgsql security definer set search_path to 'public' as $f$
declare c commandes_video; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into c from commandes_video where id = p_id for update; if not found then raise exception 'Commande introuvable'; end if;
  if p_action = 'devis' and c.statut in ('nouvelle','devis') then
    if coalesce((p->>'prix')::numeric, 0) <= 0 or coalesce((p->>'jours')::int, 0) not between 1 and 60 then raise exception 'Écrivez un prix et un délai de 1 à 60 jours'; end if;
    c.prix := round((p->>'prix')::numeric, 2); c.jours := (p->>'jours')::int; c.precisions := nullif(left(trim(coalesce(p->>'precisions', '')), 600), '');
    update commandes_video set prix = c.prix, jours = c.jours, precisions = c.precisions, contrat = video_contrat(c), statut = 'devis', maj_le = now() where id = p_id;
  elsif p_action = 'recu' and c.statut = 'acceptee' then update commandes_video set statut = 'payee', paye_le = now(), maj_le = now() where id = p_id;
  elsif p_action = 'livrer' and c.statut in ('payee','livree') then if coalesce(p->>'lien', '') !~ '^https://' then raise exception 'Mettez le lien de la vidéo (https://…)'; end if; update commandes_video set statut = 'livree', livraison = left(trim(p->>'lien'), 500), livre_le = now(), maj_le = now() where id = p_id;
  elsif p_action = 'refuser' and c.statut in ('nouvelle','devis') then update commandes_video set statut = 'refusee', maj_le = now() where id = p_id;
  else raise exception 'Cette action n’est pas possible maintenant'; end if;
  insert into prive_journal (acteur, acteur_nom, action, cible, apres) values (auth.uid(), 'Fondateur', 'Commande vidéo : ' || p_action, c.commerce, case when p_action = 'devis' then c.prix || ' €' end); return 'ok'; end $f$;

revoke all on function public.video_demander(jsonb), public.video_contrat(public.commandes_video), public.video_lire(uuid), public.video_repondre(uuid, text, text), public.video_liste(), public.video_decider(bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.video_demander(jsonb), public.video_lire(uuid), public.video_repondre(uuid, text, text) to anon, authenticated;
grant execute on function public.video_liste(), public.video_decider(bigint, text, jsonb) to authenticated;
