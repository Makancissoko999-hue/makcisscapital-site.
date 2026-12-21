-- Test de sécurité en lecture seule : à lancer après migration55 en préproduction.
do $$
begin
 if not exists(select 1 from pg_tables where schemaname='public' and tablename='notifications') then raise exception 'Table notifications absente'; end if;
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='notifications' and c.relrowsecurity) then raise exception 'RLS désactivée sur notifications'; end if;
 if not exists(select 1 from information_schema.column_privileges where table_schema='public' and table_name='notifications' and grantee='authenticated' and column_name='lu' and privilege_type='UPDATE') then raise exception 'Droit lu absent'; end if;
 if exists(select 1 from information_schema.column_privileges where table_schema='public' and table_name='notifications' and grantee='authenticated' and privilege_type='UPDATE' and column_name<>'lu') then raise exception 'Droits UPDATE sur d’autres colonnes'; end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='marquer lue' and cmd='UPDATE' and roles @> array['authenticated']::name[]) then raise exception 'Politique RLS absente'; end if;
end
$$;
