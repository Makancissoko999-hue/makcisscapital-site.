-- Test de sécurité en lecture seule : à lancer après migration56 en préproduction.
do $$
declare f regprocedure := 'public.enregistrer_traductions_radar(jsonb)'::regprocedure; definition text;
begin
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='prive_radar' and column_name='titre_fr')
     or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='prive_radar' and column_name='titre_fr_le') then
    raise exception 'Colonnes de traduction absentes';
  end if;
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='prive_radar' and c.relrowsecurity) then
    raise exception 'RLS désactivée sur prive_radar';
  end if;
  if has_table_privilege('authenticated','public.prive_radar','UPDATE') then raise exception 'UPDATE direct du radar autorisé'; end if;
  if not has_function_privilege('authenticated',f,'EXECUTE') or has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('service_role',f,'EXECUTE') then
    raise exception 'Droits RPC non conformes';
  end if;
  select pg_get_functiondef(f) into definition;
  if position('est_fondateur' in definition)=0 or position('jsonb_array_length' in definition)=0 or position('titre_fr' in definition)=0 then
    raise exception 'Garde-fous de la RPC incomplets';
  end if;
end
$$;
