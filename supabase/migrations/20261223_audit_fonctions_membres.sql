-- Contrôle une par une des fonctions et tables ouvertes aux membres (23/12/2026)
-- 1. Panne : trois outils IA du vendeur étaient refusés par la base
alter table public.ia_usages drop constraint ia_usages_action_check;
alter table public.ia_usages add constraint ia_usages_action_check check (action in ('texte_pub','image_pub','message','fiche_produit','description_video','image_produit'));

-- 2. Compteur IA : un essai raté est rendu, 3 fois par jour au plus, et la trace reste
alter table public.ia_usages add column if not exists rendu_le timestamptz;
create or replace function public.ia_rendre(p_usage bigint) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('ia_rendre' || auth.uid()::text));
  if (select count(*) from ia_usages where profil_id = auth.uid() and rendu_le > now() - interval '1 day') >= 3 then return; end if;
  update ia_usages set rendu_le = now() where id = p_usage and profil_id = auth.uid() and rendu_le is null and quand > now() - interval '10 minutes';
end $f$;

do $m$
declare d text; n text;
begin
  -- compteur IA : ne pas compter les essais rendus
  d := pg_get_functiondef('public.ia_reserver(text,uuid)'::regprocedure);
  n := replace(d, 'where action = p_action and quand >', 'where rendu_le is null and action = p_action and quand >');
  n := replace(n, 'where profil_id = uid and action = p_action and quand >', 'where rendu_le is null and profil_id = uid and action = p_action and quand >');
  if n = d or position('rendu_le is null and profil_id' in n) = 0 or position('rendu_le is null and action' in n) = 0 then raise exception 'ancre ia_reserver'; end if; execute n;

  -- 3. Commande : date, numéro et preuves écrits par le serveur seulement
  d := pg_get_functiondef('public.preparer_commande()'::regprocedure);
  n := replace(d, 'new.statut := ''nouvelle''; new.livreur_id := null;', 'new.statut := ''nouvelle''; new.livreur_id := null; new.telephone_confirme_le := null; new.preuve_livraison := null; new.cree_le := now(); new.modifie_le := now();
  new.numero := ''MK-'' || to_char(now(), ''YYMMDD'') || ''-'' || upper(substr(md5(gen_random_uuid()::text), 1, 5));');
  if n = d then raise exception 'ancre preparer_commande'; end if; execute n;
  d := pg_get_functiondef('public.avancer_commande()'::regprocedure);
  n := replace(d, '  if new.livreur_id is distinct from old.livreur_id then', '  if new.preuve_livraison is distinct from old.preuve_livraison and moi is distinct from old.livreur_id then raise exception ''La photo de livraison est ajoutée par le livreur''; end if;
  if (new.adresse_livraison, new.telephone_livraison) is distinct from (old.adresse_livraison, old.telephone_livraison) and not (moi = old.client_id and old.statut in (''nouvelle'', ''acceptee'')) then
    raise exception ''Seul le client peut changer l’adresse, avant le départ du colis''; end if;
  if new.livreur_id is distinct from old.livreur_id then');
  if n = d then raise exception 'ancre avancer_commande'; end if; execute n;

  -- 4. Produit : vraie date ; devise, unité et catégorie repassent en vérification
  d := pg_get_functiondef('public.proteger_produit()'::regprocedure);
  n := replace(d, 'new.statut := ''en_verification''; new.prix_barre := null; new.promo_fin := null;', 'new.statut := ''en_verification''; new.prix_barre := null; new.promo_fin := null; new.cree_le := now();');
  n := replace(n, 'new.prix_barre := old.prix_barre; new.promo_fin := old.promo_fin;', 'new.prix_barre := old.prix_barre; new.promo_fin := old.promo_fin; new.cree_le := old.cree_le;');
  n := replace(n, 'and (new.titre, new.description, new.prix, new.photos) is distinct from (old.titre, old.description, old.prix, old.photos) then', 'and (new.titre, new.description, new.prix, new.photos, new.devise, new.unite, new.categorie) is distinct from (old.titre, old.description, old.prix, old.photos, old.devise, old.unite, old.categorie) then');
  if position('new.cree_le := now()' in n) = 0 or position('new.cree_le := old.cree_le' in n) = 0 or position('old.photos, old.devise' in n) = 0 then raise exception 'ancre proteger_produit'; end if; execute n;

  -- 5. Vidéo et annonce : vraie date (la limite par jour ne se contourne plus)
  d := pg_get_functiondef('public.proteger_video()'::regprocedure);
  n := replace(d, 'new.statut := ''en_verification''; new.nb_jaime := 0; new.nb_vues := 0;', 'new.statut := ''en_verification''; new.nb_jaime := 0; new.nb_vues := 0; new.cree_le := now();');
  n := replace(n, 'new.auteur_id := old.auteur_id; new.nb_jaime', 'new.cree_le := old.cree_le; new.auteur_id := old.auteur_id; new.nb_jaime');
  if position('new.cree_le := now()' in n) = 0 or position('new.cree_le := old.cree_le' in n) = 0 then raise exception 'ancre proteger_video'; end if; execute n;
  d := pg_get_functiondef('public.proteger_annonce()'::regprocedure);
  n := replace(d, 'new.statut := ''en_verification''; new.fin_le := null;', 'new.statut := ''en_verification''; new.fin_le := null; new.cree_le := now();');
  n := replace(n, 'new.fin_le := old.fin_le; new.vendeur_id', 'new.cree_le := old.cree_le; new.fin_le := old.fin_le; new.vendeur_id');
  if position('new.cree_le := now()' in n) = 0 or position('new.cree_le := old.cree_le' in n) = 0 then raise exception 'ancre proteger_annonce'; end if; execute n;

  -- 6. Profil : l'ancienneté ne s'invente pas ; un compte vérifié qui change de nom est signalé
  d := pg_get_functiondef('public.proteger_profil()'::regprocedure);
  n := replace(d, 'new.invite_par := old.invite_par; end if;', 'new.invite_par := old.invite_par; new.cree_le := old.cree_le; end if;
  if not public.contexte_serveur() and not public.est_fondateur() and old.statut = ''actif'' and old.role <> ''fondateur'' and (new.nom, new.entreprise) is distinct from (old.nom, old.entreprise) then
    perform public.signaler_nom_change(old.id, coalesce(nullif(old.entreprise, ''''), old.nom), coalesce(nullif(new.entreprise, ''''), new.nom));
  end if;');
  if n = d then raise exception 'ancre proteger_profil'; end if;
  execute $s$create function public.signaler_nom_change(p_id uuid, p_avant text, p_apres text) returns void language plpgsql security definer set search_path to 'public' as $b$
  begin
    if auth.uid() is distinct from p_id or pg_trigger_depth() = 0 then return; end if;
    insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (p_id, left(p_avant, 120), 'Nom changé après vérification', left(p_apres, 120), left(p_avant, 120), left(p_apres, 120));
    perform notifier_fondateurs('alerte', 'Un compte vérifié a changé de nom', left(p_avant, 60) || ' devient ' || left(p_apres, 60) || '. Vérifiez que c’est la même personne.', '#prive');
  end $b$$s$;
  revoke all on function public.signaler_nom_change(uuid, text, text) from public, anon; grant execute on function public.signaler_nom_change(uuid, text, text) to authenticated;
  execute n;

  -- 7. Promotion : prix et durée obligatoires
  d := pg_get_functiondef('public.lancer_promo(uuid,numeric,integer)'::regprocedure);
  n := replace(d, 'if p_jours not between 1 and 30 then', 'if p_nouveau_prix is null or p_nouveau_prix <= 0 then raise exception ''Écrivez le nouveau prix''; end if;
  if p_jours is null or p_jours not between 1 and 30 then');
  if n = d then raise exception 'ancre lancer_promo'; end if; execute n;
end $m$;

-- 8. Appareils : seulement les vrais services de notification
alter table public.push_abonnements add constraint push_service_connu check (endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/');

-- 9. Dossier public des photos : des images, rien d'autre
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif'] where id = 'produits';

-- 10. Droits réduits à ce que l'application utilise
revoke update on public.participants, public.notifications from authenticated;
grant update (lu_le) on public.participants to authenticated;
grant update (lu) on public.notifications to authenticated;
revoke insert, update, delete on public.conversations from authenticated;
revoke update, delete on public.messages from authenticated;
revoke delete on public.commandes, public.profils from authenticated;
revoke insert on public.profils from authenticated;
revoke insert, delete on public.participants from authenticated;
