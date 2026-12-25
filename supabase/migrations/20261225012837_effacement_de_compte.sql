-- Effacement réel d'un compte, après une demande du membre.
--
-- La ligne du profil ne peut pas disparaître : commandes, paiements et factures y sont attachés et la loi impose
-- de les garder. On vide donc les données personnelles, on retire les fichiers et on ferme l'accès pour toujours.
-- Ordre imposé : les fichiers d'abord (API de stockage, par le fondateur), puis effacer_compte, qui refuse
-- s'il reste un seul fichier. Tout le reste passe en une seule transaction.
-- Le registre inaltérable n'est pas touché : il garde les anciennes copies des commandes, paiements,
-- vérifications (sans les photos) et messages. La page Confidentialité le dit.

begin;

alter table public.demandes_suppression add column efface_le timestamptz;

create or replace function public.annuler_suppression_compte()
 returns void language sql security definer set search_path to 'public'
as $$ delete from demandes_suppression where profil_id = auth.uid() and efface_le is null $$;

create or replace function public.rappeler_suppressions()
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare n int; d date;
begin
  select count(*), min(prevue_le) into n, d from demandes_suppression where efface_le is null and prevue_le <= current_date + 10;
  if n > 0 then
    perform notifier_fondateurs('rappel', n || ' compte(s) à effacer', 'Première date limite : ' || to_char(d, 'DD/MM/YYYY') || '. Délai promis aux membres : 30 jours.', '#prive/effacements');
  end if;
end $function$;

create or replace function public.demander_suppression_compte()
 returns date language plpgsql security definer set search_path to 'public'
as $function$
declare p profils; d date;
begin
  select * into p from profils where id = auth.uid();
  if not found then raise exception 'Connectez-vous pour supprimer votre compte'; end if;
  if p.role = 'fondateur' then raise exception 'Le compte du fondateur ne se supprime pas ici'; end if;
  insert into demandes_suppression (profil_id) values (p.id) on conflict (profil_id) do nothing returning prevue_le into d;
  if d is null then return (select prevue_le from demandes_suppression where profil_id = p.id); end if;
  perform notifier_fondateurs('rappel', 'Suppression de compte demandée', 'À effacer avant le ' || to_char(d, 'DD/MM/YYYY') || ' : ' || p.nom, '#prive/effacements');
  return d;
end $function$;
-- Demande reçue par email : le fondateur l'enregistre, avec le même délai
create function public.enregistrer_suppression(p_profil uuid)
 returns date language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if not exists (select 1 from profils where id = p_profil and role <> 'fondateur') then raise exception 'Compte introuvable'; end if;
  insert into demandes_suppression (profil_id) values (p_profil) on conflict (profil_id) do nothing;
  return (select prevue_le from demandes_suppression where profil_id = p_profil);
end $function$;

-- Ce qui empêche d'effacer : une affaire d'argent ou une livraison en cours
create function public.obstacles_effacement(p_profil uuid)
 returns text[] language sql stable security definer set search_path to 'public'
as $function$
  select array_remove(array[
    case when exists (select 1 from commandes where p_profil in (client_id, vendeur_id, livreur_id) and statut in ('nouvelle', 'acceptee', 'en_livraison')) then 'Commande en cours' end,
    case when exists (select 1 from reservations where p_profil in (client_id, vendeur_id) and statut in ('nouvelle', 'acceptee', 'paiement_declare', 'payee', 'commandee')) then 'Réservation en cours' end,
    case when exists (select 1 from paiements where p_profil in (payeur_id, beneficiaire_id) and statut in ('declare', 'conteste')) then 'Paiement à régler' end,
    case when exists (select 1 from factures where vendeur_id = p_profil and statut in ('a_payer', 'declaree')) then 'Facture à régler' end], null)
$function$;

create function public.fichiers_du_compte(p_profil uuid)
 returns table(seau text, chemin text) language sql stable security definer set search_path to 'public'
as $function$
  select bucket_id, name from storage.objects
  where bucket_id in ('identites', 'avatars', 'produits', 'videos', 'publicites') and name like p_profil::text || '/%'
$function$;

create function public.suppressions_fondateur()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), p.nom), 'email', u.email, 'prevue_le', d.prevue_le,
      'obstacles', obstacles_effacement(p.id),
      'fichiers', (select coalesce(jsonb_agg(jsonb_build_object('seau', f.seau, 'chemin', f.chemin)), '[]') from fichiers_du_compte(p.id) f)) order by d.prevue_le), '[]')
    from demandes_suppression d join profils p on p.id = d.profil_id left join auth.users u on u.id = p.id where d.efface_le is null);
end $function$;

create function public.effacer_compte(p_profil uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare mail text; bloque text[]; nom_efface text;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  perform 1 from demandes_suppression where profil_id = p_profil and efface_le is null for update;
  if not found then raise exception 'Aucune demande de suppression en attente pour ce compte'; end if;
  if exists (select 1 from profils where id = p_profil and role = 'fondateur') then raise exception 'Le compte du fondateur ne se supprime pas ici'; end if;
  bloque := obstacles_effacement(p_profil);
  if cardinality(bloque) > 0 then raise exception 'À terminer avant d’effacer : %', array_to_string(bloque, ', '); end if;
  if exists (select 1 from fichiers_du_compte(p_profil)) then raise exception 'Il reste des fichiers à retirer avant d’effacer le compte'; end if;
  select lower(email) into mail from auth.users where id = p_profil;

  -- Les notifications des autres recopient son nom : on le remplace, mot entier seulement
  for nom_efface in select regexp_replace(x, '([^[:alnum:][:space:]])', '\\\1', 'g') from profils p, unnest(array[p.entreprise, p.nom]) x where p.id = p_profil and length(trim(x)) > 2 loop
    update notifications set titre = regexp_replace(titre, '(^|[^[:alnum:]])' || nom_efface || '($|[^[:alnum:]])', '\1Compte supprimé\2', 'g'), corps = regexp_replace(corps, '(^|[^[:alnum:]])' || nom_efface || '($|[^[:alnum:]])', '\1Compte supprimé\2', 'g')
      where titre || ' ' || corps ~ nom_efface;
  end loop;
  delete from notifications where type = 'validation' and corps in (select titre from annonces where vendeur_id = p_profil union select titre from videos where auteur_id = p_profil);
  -- Le profil d'abord : les produits et publicités recopient son nom
  update profils set nom = 'Compte supprimé', telephone = null, pays = null, ville = null, entreprise = null, photo = null, bio = null, statut = 'suspendu' where id = p_profil;
  update produits set statut = 'retire', photos = '{}', description = '' where vendeur_id = p_profil;
  update createurs_offres set statut = 'terminee' where auteur_id = p_profil;

  -- Pièces d'identité et preuves d'entreprise ; le journal et les notifications du fondateur recopient le nom
  update prive_journal set cible = 'Effacé' where action = 'Identité : décision' and cible in (select nom_document || ', ' || pays from verifications where profil_id = p_profil);
  delete from notifications where type = 'identite' and corps in (select pays || ' · ' || nom_document from verifications where profil_id = p_profil);
  update verifications set nom_document = 'Effacé', recto = '', verso = null, selfie = '',
    statut = case when statut = 'en_attente' then 'refusee' else statut end where profil_id = p_profil;
  delete from verifications_entreprise where profil_id = p_profil;
  delete from naissances where profil_id = p_profil;
  update paiement_vendeur set moyens = '{}', instructions = '' where vendeur_id = p_profil;
  update mandats set actif = false, retire_le = coalesce(retire_le, now()) where vendeur_id = p_profil;

  -- Adresses et coordonnées des commandes terminées
  update commandes set adresse_livraison = 'Effacée', telephone_livraison = null, note = null, gps_lat = null, gps_lng = null where client_id = p_profil;
  update reservations set nom = null, telephone = null, email = null, adresse = null, note = null
    where statut in ('livree', 'refusee', 'annulee') and (client_id = p_profil or lower(email) = mail);
  update avis set commentaire = '' where client_id = p_profil and commentaire <> '';
  update demandes set details = '', statut = 'fermee' where client_id = p_profil;

  delete from videos where auteur_id = p_profil;
  delete from annonces where vendeur_id = p_profil;
  delete from commentaires where auteur_id = p_profil;
  delete from carnet where profil_id = p_profil;
  delete from assistance_messages where profil_id = p_profil;
  delete from assistance_conversations where profil_id = p_profil;
  delete from assistance_memoire where profil_id = p_profil;
  delete from alertes_opportunites where profil_id = p_profil;
  delete from demandes_aide where profil_id = p_profil;
  delete from favoris where profil_id = p_profil;
  delete from panier where profil_id = p_profil;
  delete from produits_jaime where profil_id = p_profil;
  delete from videos_jaime where profil_id = p_profil;
  delete from ia_usages where profil_id = p_profil;
  delete from push_abonnements where profil_id = p_profil;
  delete from blocages_membres where bloqueur_id = p_profil;
  delete from prive_alertes where cible_id = p_profil;
  delete from envois where lower(email) = mail;
  update besoins set nom = 'Effacé', email = null, telephone = null, details = null where lower(email) = mail;
  update materiel_vente set statut = 'retire', nom = null, email = null, telephone = null, maj_le = now() where lower(email) = mail;
  update radar_vip_abonnes set email = null, arrete_le = coalesce(arrete_le, now()) where lower(email) = mail;
  update prive_journal set cible = 'Compte supprimé (' || p_profil || ')' where cible like '%(' || p_profil || ')';
  update prive_journal set acteur_nom = 'Compte supprimé' where acteur = p_profil;
  delete from notifications where profil_id = p_profil;

  -- L'accès : plus d'email, plus de mot de passe, plus de session, compte fermé pour toujours
  delete from auth.sessions where user_id = p_profil;
  delete from auth.identities where user_id = p_profil;
  delete from auth.mfa_factors where user_id = p_profil;
  delete from auth.one_time_tokens where user_id = p_profil;
  delete from auth.audit_log_entries where payload ->> 'actor_id' = p_profil::text or lower(payload ->> 'actor_username') = mail;
  update auth.users set email = 'efface-' || p_profil || '@compte.invalid', encrypted_password = '', phone = null, raw_user_meta_data = '{}',
    email_change = '', phone_change = '', banned_until = '2999-01-01', updated_at = now() where id = p_profil;

  update demandes_suppression set efface_le = now() where profil_id = p_profil;
end $function$;

revoke all on function public.obstacles_effacement(uuid), public.fichiers_du_compte(uuid) from public, anon, authenticated;
revoke all on function public.enregistrer_suppression(uuid), public.suppressions_fondateur(), public.effacer_compte(uuid) from public, anon;
grant execute on function public.enregistrer_suppression(uuid), public.suppressions_fondateur(), public.effacer_compte(uuid) to authenticated;

-- Le fondateur peut retirer les fichiers d'un compte, seulement quand une suppression est demandée
create policy "fondateur retire les fichiers d un compte a effacer" on storage.objects for delete to authenticated
  using (bucket_id in ('identites', 'avatars', 'produits', 'videos', 'publicites') and (select public.est_fondateur())
    and exists (select 1 from public.demandes_suppression d where d.profil_id::text = (storage.foldername(name))[1] and d.efface_le is null));

commit;
