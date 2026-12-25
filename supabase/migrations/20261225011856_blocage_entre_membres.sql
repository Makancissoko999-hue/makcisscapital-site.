-- Un membre peut en bloquer un autre (exigé par l'App Store pour toute messagerie).
-- Différent de public.blocages, qui est la suspension décidée par MAKCISS.
-- Tant que le blocage dure, ni message ni appel ne passe entre les deux. Le fondateur reste toujours joignable.

begin;

create table public.blocages_membres (
  bloqueur_id uuid not null references public.profils(id) on delete cascade,
  bloque_id uuid not null references public.profils(id) on delete cascade,
  le timestamptz not null default now(),
  primary key (bloqueur_id, bloque_id),
  check (bloqueur_id <> bloque_id)
);
create index blocages_membres_bloque on public.blocages_membres (bloque_id);
alter table public.blocages_membres enable row level security;
revoke all on public.blocages_membres from public, anon, authenticated;
grant select, delete on public.blocages_membres to authenticated;
-- Seul celui qui bloque voit son blocage : l'autre n'est pas prévenu
create policy "voir mes blocages" on public.blocages_membres for select to authenticated using (bloqueur_id = (select auth.uid()));
create policy "lever mes blocages" on public.blocages_membres for delete to authenticated using (bloqueur_id = (select auth.uid()));

create function public.bloquer_membre(p_profil uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  if auth.uid() is null then raise exception 'Connectez-vous pour bloquer un membre'; end if;
  if exists (select 1 from profils where id = p_profil and role = 'fondateur') then raise exception 'L’assistance MAKCISS ne peut pas être bloquée'; end if;
  insert into blocages_membres (bloqueur_id, bloque_id) values (auth.uid(), p_profil) on conflict do nothing;
end $function$;

create function public.membres_bloques(a uuid, b uuid)
 returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from blocages_membres where (bloqueur_id = a and bloque_id = b) or (bloqueur_id = b and bloque_id = a)) $$;

create function public.refuser_si_bloque()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  if tg_table_name = 'appels_membres' then
    if membres_bloques(new.de, new.pour) then raise exception 'Vous ne pouvez plus échanger avec ce membre'; end if;
  elsif (select count(*) from participants where conversation_id = new.conversation_id) = 2
    and exists (select 1 from participants p where p.conversation_id = new.conversation_id and p.profil_id <> new.auteur_id and membres_bloques(new.auteur_id, p.profil_id)) then
    raise exception 'Vous ne pouvez plus échanger avec ce membre';
  end if;
  return new;
end $function$;

create trigger refuser_si_bloque before insert on public.messages for each row execute function public.refuser_si_bloque();
create trigger refuser_si_bloque before insert on public.appels_membres for each row execute function public.refuser_si_bloque();

revoke all on function public.membres_bloques(uuid, uuid), public.refuser_si_bloque() from public, anon, authenticated;
revoke all on function public.bloquer_membre(uuid) from public, anon;
grant execute on function public.bloquer_membre(uuid) to authenticated;

commit;
