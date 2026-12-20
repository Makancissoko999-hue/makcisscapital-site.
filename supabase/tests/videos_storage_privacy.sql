-- Test de configuration de la confidentialité des vidéos MAXIS TV.
-- À exécuter après migration50_videos_privees.sql dans Supabase > SQL Editor.
-- Ce contrôle est en lecture seule.

do $$
declare
  est_public boolean;
  regle text;
begin
  select public into est_public
  from storage.buckets
  where id = 'videos';

  if est_public is distinct from false then
    raise exception 'ECHEC : le bucket videos doit être privé';
  end if;

  select qual into regle
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname = 'videos lecture autorisee';

  if regle is null
     or position('storage.object.sign' in regle) = 0
     or position('storage.object.delete_many' in regle) = 0 then
    raise exception 'ECHEC : politique de lecture/signature vidéo absente ou incomplète';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'video suppression autorisee'
      and cmd = 'DELETE'
      and position('est_fondateur' in qual) > 0
  ) then
    raise exception 'ECHEC : politique de suppression vidéo absente';
  end if;

  raise notice 'OK : bucket privé, accès signé et suppression propriétaire/fondateur configurés.';
end
$$;
