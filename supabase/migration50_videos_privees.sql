-- Migration 50 : protéger les fichiers vidéo MAXIS TV non publiés.
-- Les métadonnées public.videos ont déjà leur RLS; le bucket était public et
-- contournait donc le contrôle d'accès lors d'un téléchargement par URL publique.
-- Les clients créent désormais des URL signées uniquement pour les vidéos publiées,
-- leurs propres fichiers ou les fichiers gérés par le fondateur.
-- Le propriétaire ou le fondateur peut supprimer le fichier même après suppression de la ligne vidéo.

begin;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'videos') then
    raise exception 'Bucket videos absent : migration interrompue sans modification';
  end if;
  update storage.buckets set public = false where id = 'videos';
end
$$;

drop policy if exists "videos lisibles" on storage.objects;
drop policy if exists "videos lecture autorisee" on storage.objects;

create policy "videos lecture autorisee"
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'videos'
  and (
    (
      storage.allow_any_operation(array[
        'storage.object.sign',
        'storage.object.sign_many'
      ])
      and exists (
        select 1
        from public.videos v
        where v.chemin = storage.objects.name
          and (
            v.statut = 'publie'
            or v.auteur_id = auth.uid()
            or public.est_fondateur()
          )
      )
    )
    or (
      storage.allow_only_operation('storage.object.delete_many')
      and (
        (storage.foldername(name))[1] = auth.uid()::text
        or public.est_fondateur()
      )
    )
  )
);

drop policy if exists "membre supprime video" on storage.objects;
drop policy if exists "video suppression autorisee" on storage.objects;
create policy "video suppression autorisee"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'videos'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.est_fondateur()
  )
);

commit;
