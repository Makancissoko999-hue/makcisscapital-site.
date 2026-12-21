-- Test de contrôle en lecture seule : à lancer après migration54 en préproduction.
do $$
declare
  f_boutique regprocedure := 'public.boutique_publique(uuid)'::regprocedure;
  f_avis regprocedure := 'public.avis_boutique_publics(uuid,integer)'::regprocedure;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profils' and column_name = 'photo'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profils' and column_name = 'bio'
  ) then
    raise exception 'Champs photo/bio manquants';
  end if;

  if not has_function_privilege('anon', f_boutique, 'EXECUTE')
     or not has_function_privilege('authenticated', f_boutique, 'EXECUTE')
     or not has_function_privilege('anon', f_avis, 'EXECUTE')
     or not has_function_privilege('authenticated', f_avis, 'EXECUTE') then
    raise exception 'Droits RPC publics manquants';
  end if;

  if has_table_privilege('anon', 'public.profils', 'SELECT')
     or has_table_privilege('anon', 'public.avis', 'SELECT') then
    raise exception 'Accès direct anon détecté sur profils ou avis';
  end if;

  if exists (
    select 1
    from pg_proc p,
         lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.oid in (f_boutique, f_avis)
      and a.grantee = 0
      and a.privilege_type = 'EXECUTE'
  ) then
    raise exception 'EXECUTE accordé à PUBLIC';
  end if;
end
$$;
