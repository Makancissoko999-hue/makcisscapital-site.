-- Livreurs : le véhicule, et pour une moto ou une voiture le permis et l'assurance, avec leurs dates de fin.
-- Les photos vont dans le même coffre privé que la pièce d'identité (identites) : le membre et le fondateur seulement.
alter table public.verifications
  add column if not exists vehicule text check (vehicule in ('pied', 'velo', 'moto', 'voiture')),
  add column if not exists permis_photo text, add column if not exists permis_fin date,
  add column if not exists assurance_photo text, add column if not exists assurance_fin date;

create or replace function public.preparer_vehicule() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare dossier text := auth.uid()::text || '/';
begin
  if auth.uid() is null then return new; end if;
  if metier(auth.uid()) <> 'livreur' then
    new.vehicule := null; new.permis_photo := null; new.permis_fin := null; new.assurance_photo := null; new.assurance_fin := null; return new;
  end if;
  if new.vehicule is null then raise exception 'Choisissez votre véhicule'; end if;
  if new.vehicule in ('pied', 'velo') then
    new.permis_photo := null; new.permis_fin := null; new.assurance_photo := null; new.assurance_fin := null; return new;
  end if;
  if coalesce(new.permis_photo, '') = '' or new.permis_fin is null then raise exception 'Ajoutez la photo de votre permis et sa date de fin'; end if;
  if coalesce(new.assurance_photo, '') = '' or new.assurance_fin is null then raise exception 'Ajoutez la photo de votre assurance et sa date de fin'; end if;
  if left(new.permis_photo, length(dossier)) <> dossier or left(new.assurance_photo, length(dossier)) <> dossier then raise exception 'Fichiers invalides'; end if;
  if new.permis_fin < current_date then raise exception 'Votre permis n’est plus valable'; end if;
  if new.assurance_fin < current_date then raise exception 'Votre assurance n’est plus valable'; end if;
  return new;
end $f$;
drop trigger if exists b_vehicule on public.verifications;
create trigger b_vehicule before insert on public.verifications for each row execute function public.preparer_vehicule();
revoke all on function public.preparer_vehicule() from public, anon, authenticated;

-- Une livraison n'est jamais confiée à un livreur dont le permis ou l'assurance est fini.
create or replace function public.livreur_en_regle() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare v public.verifications;
begin
  if new.livreur_id is null or new.livreur_id is not distinct from old.livreur_id then return new; end if;
  select * into v from verifications where profil_id = new.livreur_id and statut = 'validee' order by cree_le desc limit 1;
  if v.vehicule in ('moto', 'voiture') and least(v.permis_fin, v.assurance_fin) < current_date then
    raise exception 'Le permis ou l’assurance de ce livreur n’est plus valable'; end if;
  return new;
end $f$;
drop trigger if exists a_livreur_en_regle on public.commandes;
create trigger a_livreur_en_regle before update of livreur_id on public.commandes for each row execute function public.livreur_en_regle();
revoke all on function public.livreur_en_regle() from public, anon, authenticated;

-- La salle d'essai contrôle aussi cette règle : une moto sans permis est refusée, puis le dossier complet passe.
do $m$
declare d text := pg_get_functiondef('public.salle_essai_executer()'::regprocedure); a text; b text;
begin
  if d like '%Moto sans permis%' then return; end if;
  a := 'insert into verifications (profil_id, pays, type_document, nom_document, recto, selfie) values (x.i, ''Espagne'', ''passeport'', ''ESSAI'', x.i || ''/r.jpg'', x.i || ''/s.jpg'');';
  b := 'if x.i = L then
        e := null; begin insert into verifications (profil_id, pays, type_document, nom_document, recto, selfie, vehicule) values (x.i, ''Espagne'', ''passeport'', ''ESSAI'', x.i || ''/r.jpg'', x.i || ''/s.jpg'', ''moto''); exception when others then e := sqlerrm; end;
        r := r || jsonb_build_object(''g'', ''Comptes'', ''l'', ''Moto sans permis ni assurance : le dossier du livreur est refusé.'', ''ok'', e is not null, ''d'', e);
        insert into verifications (profil_id, pays, type_document, nom_document, recto, selfie, vehicule, permis_photo, permis_fin, assurance_photo, assurance_fin) values (x.i, ''Espagne'', ''passeport'', ''ESSAI'', x.i || ''/r.jpg'', x.i || ''/s.jpg'', ''moto'', x.i || ''/p.jpg'', current_date + 300, x.i || ''/a.jpg'', current_date + 300);
      else ' || a || ' end if;';
  if position(a in d) = 0 then raise exception 'Salle d’essai : ligne introuvable'; end if;
  execute replace(d, a, b);
end $m$;

-- L'effacement d'un compte vide aussi le véhicule, le permis et l'assurance.
do $m$
declare d text := pg_get_functiondef('public.effacer_compte(uuid)'::regprocedure); a text := 'recto = '''', verso = null, selfie = '''',';
begin
  if d like '%permis_photo = null%' then return; end if;
  if position(a in d) = 0 then raise exception 'Effacement : ligne introuvable'; end if;
  execute replace(d, a, a || ' vehicule = null, permis_photo = null, permis_fin = null, assurance_photo = null, assurance_fin = null,');
end $m$;
