-- Suppression de compte demandée depuis l'application (exigée par Google Play et l'App Store).
-- La demande est enregistrée tout de suite ; l'effacement est fait par le fondateur sous 30 jours,
-- comme l'annonce la page Confidentialité. Le membre peut annuler avant.

begin;

create table public.demandes_suppression (
  profil_id uuid primary key references public.profils(id) on delete cascade,
  demande_le timestamptz not null default now(),
  prevue_le date not null default current_date + 30
);
alter table public.demandes_suppression enable row level security;
revoke all on public.demandes_suppression from public, anon, authenticated;
grant select on public.demandes_suppression to authenticated;
create policy "ma demande de suppression" on public.demandes_suppression for select to authenticated
  using (profil_id = (select auth.uid()) or (select public.est_fondateur()));

create function public.demander_suppression_compte()
 returns date language plpgsql security definer set search_path to 'public'
as $function$
declare p profils; d date;
begin
  select * into p from profils where id = auth.uid();
  if not found then raise exception 'Connectez-vous pour supprimer votre compte'; end if;
  if p.role = 'fondateur' then raise exception 'Le compte du fondateur ne se supprime pas ici'; end if;
  insert into demandes_suppression (profil_id) values (p.id) on conflict (profil_id) do nothing returning prevue_le into d;
  if d is null then return (select prevue_le from demandes_suppression where profil_id = p.id); end if;
  perform notifier_fondateurs('rappel', 'Suppression de compte demandée', 'À effacer avant le ' || to_char(d, 'DD/MM/YYYY') || ' : ' || p.nom, '#prive');
  return d;
end $function$;

create function public.annuler_suppression_compte()
 returns void language sql security definer set search_path to 'public'
as $$ delete from demandes_suppression where profil_id = auth.uid() $$;

create function public.rappeler_suppressions()
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare n int; d date;
begin
  select count(*), min(prevue_le) into n, d from demandes_suppression where prevue_le <= current_date + 10;
  if n > 0 then
    perform notifier_fondateurs('rappel', n || ' compte(s) à effacer', 'Première date limite : ' || to_char(d, 'DD/MM/YYYY') || '. Délai promis aux membres : 30 jours.', '#prive');
  end if;
end $function$;

revoke all on function public.demander_suppression_compte(), public.annuler_suppression_compte() from public, anon;
revoke all on function public.rappeler_suppressions() from public, anon, authenticated;
grant execute on function public.demander_suppression_compte(), public.annuler_suppression_compte() to authenticated;

select cron.schedule('rappel-suppressions', '5 8 * * *', 'select public.rappeler_suppressions()');

commit;
