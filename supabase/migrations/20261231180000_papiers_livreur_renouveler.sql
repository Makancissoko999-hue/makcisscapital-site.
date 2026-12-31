-- Un livreur déjà accepté renouvelle son véhicule, son permis et son assurance sans refaire son identité.
-- Son compte reste ouvert pendant le contrôle. Le nom et les photos d'identité sont repris du dernier dossier accepté : il ne peut pas les changer ici.
create or replace function public.preparer_verification() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare dossier text; v public.verifications; etat text;
begin
  if public.contexte_serveur() then return new; end if;
  new.profil_id := auth.uid();
  new.statut := 'en_attente'; new.motif := null; new.traite_le := null; new.traite_par := null; new.cree_le := now();
  select statut::text into etat from profils where id = auth.uid();
  if etat = 'actif' and metier(auth.uid()) = 'livreur' then
    select * into v from verifications where profil_id = auth.uid() and statut = 'validee' order by cree_le desc limit 1;
    if not found then raise exception 'Ce compte n''attend pas de vérification'; end if;
    new.pays := v.pays; new.type_document := v.type_document; new.nom_document := v.nom_document;
    new.recto := v.recto; new.verso := v.verso; new.selfie := v.selfie;
  elsif etat <> 'a_verifier' then
    raise exception 'Ce compte n''attend pas de vérification';
  end if;
  dossier := auth.uid()::text || '/';
  if left(new.recto, length(dossier)) <> dossier or left(new.selfie, length(dossier)) <> dossier
     or (new.verso is not null and left(new.verso, length(dossier)) <> dossier) then
    raise exception 'Fichiers invalides';
  end if;
  if exists (select 1 from public.verifications where profil_id = auth.uid() and statut = 'en_attente') then
    raise exception 'Une vérification est déjà en cours';
  end if;
  return new;
end $f$;

-- Refuser un renouvellement ne ferme pas le compte ; accepter des papiers ne rouvre jamais un compte suspendu.
create or replace function public.decider_verification(p_id uuid, p_valider boolean, p_motif text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare v public.verifications;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  select * into v from public.verifications where id = p_id and statut = 'en_attente';
  if not found then raise exception 'Vérification introuvable ou déjà traitée'; end if;
  if not p_valider and coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez le motif du refus'; end if;
  update public.verifications set statut = case when p_valider then 'validee' else 'refusee' end::public.statut_verification,
    motif = case when p_valider then null else trim(p_motif) end, traite_le = now(), traite_par = auth.uid()
    where id = p_id;
  if p_valider then update public.profils set statut = 'actif' where id = v.profil_id and statut = 'a_verifier'; end if;
end $f$;

-- Le message dit la bonne chose quand il s'agit d'un renouvellement.
create or replace function public.notif_verification() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare deja boolean := exists (select 1 from verifications where profil_id = new.profil_id and statut = 'validee' and id <> new.id);
begin
  if tg_op = 'INSERT' then
    perform public.notifier_fondateurs('identite', case when deja then 'Papiers d’un livreur à contrôler' else 'Pièce d’identité à contrôler' end, new.pays || ' · ' || new.nom_document, '#prive');
  elsif new.statut is distinct from old.statut and new.statut in ('validee', 'refusee') then
    perform public.notifier(new.profil_id, 'identite',
      case when deja then case when new.statut = 'validee' then 'Papiers acceptés' else 'Papiers refusés' end
        when new.statut = 'validee' then 'Identité validée : votre compte est ouvert' else 'Pièce refusée' end,
      case when new.statut = 'refusee' then coalesce(new.motif, '') || ' Vous pouvez recommencer.'
        when deja then 'Votre véhicule est à jour.' else 'Vous pouvez maintenant acheter, vendre ou livrer.' end, case when deja then '#piece' else '#catalogue' end);
  end if;
  return new;
end $f$;
