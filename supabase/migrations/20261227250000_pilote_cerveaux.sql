create table if not exists public.pilote_cerveaux (
  id bigint generated always as identity primary key,
  proprietaire_id uuid not null references public.profils(id) on delete cascade,
  fournisseur text not null check (fournisseur in ('gemini', 'groq', 'openrouter', 'mistral', 'cerebras')),
  modele text not null check (length(modele) between 2 and 120),
  modeles jsonb not null default '[]',
  cle text not null check (length(cle) between 10 and 400),
  actif boolean not null default true,
  erreur text, utilise_le timestamptz, cree_le timestamptz not null default now(),
  unique (proprietaire_id, fournisseur));
alter table public.pilote_cerveaux enable row level security;
revoke all on public.pilote_cerveaux from anon, authenticated;
comment on table public.pilote_cerveaux is 'Clés des IA branchées par le fondateur : lues seulement par la fonction cerveaux, jamais rendues à l''application';
create or replace function public.cerveaux_lister() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'fournisseur', fournisseur, 'modele', modele, 'modeles', modeles, 'actif', actif, 'erreur', erreur, 'utilise_le', utilise_le) order by cree_le), '[]') from pilote_cerveaux where proprietaire_id = auth.uid());
end $$;
create or replace function public.cerveau_regler(p_id bigint, p_action text, p_modele text default null) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_action = 'retirer' then delete from pilote_cerveaux where id = p_id and proprietaire_id = auth.uid();
  elsif p_action in ('marche', 'pause') then update pilote_cerveaux set actif = p_action = 'marche', erreur = null where id = p_id and proprietaire_id = auth.uid();
  elsif p_action = 'modele' then update pilote_cerveaux set modele = p_modele, erreur = null where id = p_id and proprietaire_id = auth.uid() and modeles ? p_modele;
  else raise exception 'action inconnue'; end if;
  return 'ok';
end $$;
revoke execute on function public.cerveaux_lister(), public.cerveau_regler(bigint, text, text) from public, anon;
grant execute on function public.cerveaux_lister(), public.cerveau_regler(bigint, text, text) to authenticated;
