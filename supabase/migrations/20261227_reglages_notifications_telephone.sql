-- Le membre choisit ce qui sonne sur son téléphone (Paramètres > Notifications). Appliquée le 27/12/2026.
alter table public.tv_reglages
  add column if not exists push_muet text[] not null default '{}',
  add column if not exists nuit_calme boolean not null default false,
  add column if not exists fuseau text;
alter table public.tv_reglages drop constraint if exists tv_reglages_push_muet_check;
alter table public.tv_reglages add constraint tv_reglages_push_muet_check check (cardinality(push_muet) <= 40);
alter table public.tv_reglages drop constraint if exists tv_reglages_fuseau_check;
alter table public.tv_reglages add constraint tv_reglages_fuseau_check check (fuseau is null or length(fuseau) <= 64);

create or replace function public.pousser_notification() returns trigger
language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare s text; r record; h int;
begin
  -- La sécurité du compte sonne toujours
  if new.type not in ('compte', 'identite', 'verification', 'signalement', 'alerte') then
    select push_muet, nuit_calme, fuseau into r from public.tv_reglages where profil_id = new.profil_id;
    if found then
      if new.type = any(r.push_muet) then return new; end if;
      if r.nuit_calme then
        begin h := extract(hour from now() at time zone coalesce(r.fuseau, 'Europe/Madrid'));
        exception when others then h := 12; end;
        if h >= 22 or h < 8 then return new; end if;
      end if;
    end if;
  end if;
  select valeur into s from public.prive_config where cle = 'push_secret';
  if s is not null and exists (select 1 from public.push_abonnements where profil_id = new.profil_id) then
    perform net.http_post(
      url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/envoyer-push',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', s),
      timeout_milliseconds := 10000);
  end if;
  return new;
end $function$;
