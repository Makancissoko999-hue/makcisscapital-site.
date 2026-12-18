-- ============ Migration 13 : la porte des partenariats ============
create table public.partenariats (
  id uuid primary key default gen_random_uuid(),
  organisation text not null check (char_length(organisation) between 2 and 120),
  contact_nom text not null check (char_length(contact_nom) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  telephone text check (char_length(telephone) <= 40),
  pays text not null default '' check (char_length(pays) <= 80),
  site text check (char_length(site) <= 200),
  type text not null check (type in ('plateforme', 'fournisseur', 'transport', 'paiement', 'marque', 'publicite', 'autre')),
  message text not null check (char_length(message) between 10 and 2000),
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'en_discussion', 'acceptee', 'refusee')),
  cree_le timestamptz not null default now()
);
create index on public.partenariats (statut, cree_le desc);
alter table public.partenariats enable row level security;
grant insert on public.partenariats to anon, authenticated;
grant select, update on public.partenariats to authenticated;
create policy "proposer un partenariat" on public.partenariats for insert to anon, authenticated with check (statut = 'nouvelle');
create policy "fondateur voit partenariats" on public.partenariats for select to authenticated using (public.est_fondateur());
create policy "fondateur traite partenariats" on public.partenariats for update to authenticated using (public.est_fondateur());

-- Frein anti-robots : 5 demandes par adresse email par jour, 60 en tout par heure.
create or replace function public.preparer_partenariat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.statut := 'nouvelle'; new.cree_le := now(); new.email := lower(trim(new.email));
  if (select count(*) from public.partenariats where email = new.email and cree_le > now() - interval '1 day') >= 5
     or (select count(*) from public.partenariats where cree_le > now() - interval '1 hour') >= 60 then
    raise exception 'Trop de demandes. Réessayez plus tard.' using errcode = 'P0429';
  end if;
  return new;
end $$;
create trigger preparer_partenariat before insert on public.partenariats for each row execute function public.preparer_partenariat();
create or replace function public.notif_partenariat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notifier_fondateurs('partenariat', '🤝 Proposition de partenariat : ' || new.organisation, new.type || coalesce(' · ' || nullif(new.pays, ''), '') || ' · ' || left(new.message, 120), '#prive');
  return new;
end $$;
create trigger notif_partenariat after insert on public.partenariats for each row execute function public.notif_partenariat();
revoke execute on function public.preparer_partenariat(), public.notif_partenariat() from public, anon, authenticated;
