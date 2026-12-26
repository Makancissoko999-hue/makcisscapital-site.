-- Contrôle de MAKCISS TV : les vidéos faites par les robots que le fondateur a cachées.
-- Tout le monde peut lire la liste (la TV en a besoin) ; seul le fondateur, avec la double protection, la change.
create table if not exists public.tv_ia_cachees (
  video text primary key check (length(video) between 3 and 200),
  le timestamptz not null default now()
);
alter table public.tv_ia_cachees enable row level security;
revoke all on public.tv_ia_cachees from anon, authenticated;
grant select on public.tv_ia_cachees to anon, authenticated;
grant insert, delete on public.tv_ia_cachees to authenticated;
create policy tv_ia_cachees_voir on public.tv_ia_cachees for select using (true);
create policy tv_ia_cachees_cacher on public.tv_ia_cachees for insert to authenticated with check (est_fondateur());
create policy tv_ia_cachees_remettre on public.tv_ia_cachees for delete to authenticated using (est_fondateur());
