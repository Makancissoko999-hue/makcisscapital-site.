-- Effacement de compte : les espaces « messages » et « preuves » sont maintenant couverts.
--
-- messages : les photos, vocaux et documents envoyés par le membre sont retirés. Le texte des messages reste.
-- preuves  : un reçu ou une photo de livraison rattaché à un paiement ou à une commande est gardé (comptabilité, litige)
--            et compté dans l'écran du fondateur ; un fichier envoyé par le membre mais rattaché à rien est retiré.
-- Un signalement ouvert bloque l'effacement : il ne doit pas faire disparaître les preuves d'une fraude.

begin;

create or replace function public.fichiers_du_compte(p_profil uuid)
 returns table(seau text, chemin text) language sql stable security definer set search_path to 'public'
as $function$
  select o.bucket_id, o.name from storage.objects o
  where case o.bucket_id
    -- <conversation>/<auteur>-<date>-<nom> ; le propriétaire du fichier fait foi, le nom sert s'il manque
    when 'messages' then coalesce(o.owner_id, substring(split_part(o.name, '/', 2) from 1 for 36)) = p_profil::text
    when 'preuves' then o.owner_id = p_profil::text and not exists (select 1 from paiements where preuve = o.name) and not exists (select 1 from commandes where preuve_livraison = o.name)
    else o.name like p_profil::text || '/%' end
$function$;

create or replace function public.obstacles_effacement(p_profil uuid)
 returns text[] language sql stable security definer set search_path to 'public'
as $function$
  select array_remove(array[
    case when exists (select 1 from commandes where p_profil in (client_id, vendeur_id, livreur_id) and statut in ('nouvelle', 'acceptee', 'en_livraison')) then 'Commande en cours' end,
    case when exists (select 1 from reservations where p_profil in (client_id, vendeur_id) and statut in ('nouvelle', 'acceptee', 'paiement_declare', 'payee', 'commandee')) then 'Réservation en cours' end,
    case when exists (select 1 from paiements where p_profil in (payeur_id, beneficiaire_id) and statut in ('declare', 'conteste')) then 'Paiement à régler' end,
    case when exists (select 1 from factures where vendeur_id = p_profil and statut in ('a_payer', 'declaree')) then 'Facture à régler' end,
    case when exists (select 1 from signalements s where s.statut = 'ouvert' and (p_profil in (s.auteur_id, s.cible_profil) or s.cible_produit in (select id from produits where vendeur_id = p_profil))) then 'Signalement à traiter' end], null)
$function$;

create or replace function public.suppressions_fondateur()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nom', coalesce(nullif(p.entreprise, ''), p.nom), 'email', u.email, 'prevue_le', d.prevue_le,
      'obstacles', obstacles_effacement(p.id),
      'preuves_gardees', (select count(*) from paiements where payeur_id = p.id and preuve is not null) + (select count(*) from commandes where p.id in (client_id, livreur_id) and preuve_livraison is not null),
      'fichiers', (select coalesce(jsonb_agg(jsonb_build_object('seau', f.seau, 'chemin', f.chemin)), '[]') from fichiers_du_compte(p.id) f)) order by d.prevue_le), '[]')
    from demandes_suppression d join profils p on p.id = d.profil_id left join auth.users u on u.id = p.id where d.efface_le is null);
end $function$;

-- Une seule règle pour la liste et pour le droit de retirer un fichier
create function public.fichier_a_effacer(p_seau text, p_chemin text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select est_fondateur() and exists (select 1 from demandes_suppression d, lateral fichiers_du_compte(d.profil_id) f
    where d.efface_le is null and f.seau = p_seau and f.chemin = p_chemin)
$function$;
revoke all on function public.fichier_a_effacer(text, text) from public, anon;
grant execute on function public.fichier_a_effacer(text, text) to authenticated;

drop policy "fondateur retire les fichiers d un compte a effacer" on storage.objects;
create policy "fondateur retire les fichiers d un compte a effacer" on storage.objects for delete to authenticated
  using ((select public.est_fondateur()) and public.fichier_a_effacer(bucket_id, name));
-- Le stockage ne retire que ce que le demandeur peut voir. Droit limité aux fichiers d'un compte à effacer.
create policy "fondateur voit les fichiers d un compte a effacer" on storage.objects for select to authenticated
  using ((select public.est_fondateur()) and public.fichier_a_effacer(bucket_id, name));

-- Les messages dont le fichier est retiré disent « Fichier supprimé »
do $maj$
declare f text := pg_get_functiondef('public.effacer_compte(uuid)'::regprocedure); repere text := E'  delete from videos where auteur_id = p_profil;\n';
begin
  if length(f) - length(replace(f, repere, '')) <> length(repere) then raise exception 'effacer_compte a changé : à relire avant de continuer'; end if;
  execute replace(f, repere, $ajout$  update messages set type = 'texte', contenu = coalesce(nullif(contenu, ''), 'Fichier supprimé'), fichier = null, nom_fichier = null where auteur_id = p_profil and fichier is not null;
$ajout$ || repere);
end $maj$;

commit;
