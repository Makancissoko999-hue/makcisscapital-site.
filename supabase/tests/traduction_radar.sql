-- Test SQL en lecture seule : à exécuter après migration56 en préproduction.
do $$
declare
  def text;
  trigger_active boolean;
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'prive_radar'
      and column_name = 'titre_fr'
      and data_type = 'text'
  ) then
    raise exception 'Colonne prive_radar.titre_fr absente';
  end if;

  if to_regclass('public.prive_radar_titre_fr_a_traduire_idx') is null then
    raise exception 'Index des titres à traduire absent';
  end if;

  select pg_get_constraintdef(oid) into def
  from pg_constraint
  where conrelid = 'public.ia_usages'::regclass
    and conname = 'ia_usages_action_check';

  if def is null or position('traduire_radar' in def) = 0 then
    raise exception 'Action traduire_radar absente du contrôle ia_usages';
  end if;

  select (not t.tgisinternal and t.tgenabled <> 'D') into trigger_active
  from pg_trigger t
  where t.tgrelid = 'public.prive_radar'::regclass
    and t.tgname = 'prive_radar_reinitialiser_titre_fr';

  if coalesce(trigger_active, false) = false then
    raise exception 'Déclencheur de réinitialisation titre_fr absent ou désactivé';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'reinitialiser_titre_fr_radar'
      and pg_get_functiondef(p.oid) like '%new.titre_fr := null%'
  ) then
    raise exception 'Le déclencheur ne réinitialise pas la traduction lorsque le titre source change';
  end if;
end
$$;
