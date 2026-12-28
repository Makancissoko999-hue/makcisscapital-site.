-- « Mes sites » : tous les sites avec qui MAKCISS CAPITAL travaille, dans l'espace privé.
-- Aucun mot de passe n'est gardé ici : seulement un nom et une adresse. L'état vient de l'agent des connexions.
create table if not exists public.mes_sites (
  id bigint generated always as identity primary key,
  nom text not null check (length(btrim(nom)) between 1 and 40),
  adresse text not null unique check (length(adresse) <= 300 and adresse ~ '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:[0-9]+)?([/?#]\S*)?$'),
  cree_le timestamptz not null default now());
alter table public.mes_sites enable row level security;
revoke all on public.mes_sites from public, anon, authenticated;

create or replace function public.mes_sites_lire()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'sites', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'adresse', adresse) order by id) from mes_sites), '[]'::jsonb),
    'etats', coalesce((select jsonb_object_agg(code, jsonb_build_object('etat', etat, 'detail', detail, 'vu_le', vu_le)) from connexions_etat), '{}'::jsonb));
end $$;
revoke all on function public.mes_sites_lire() from public, anon;
grant execute on function public.mes_sites_lire() to authenticated;

create or replace function public.mes_sites_ajouter(p_nom text, p_adresse text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare a text := btrim(coalesce(p_adresse, '')); n text := left(btrim(regexp_replace(coalesce(p_nom, ''), '\s+', ' ', 'g')), 40); r bigint;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if a !~ '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:[0-9]+)?([/?#]\S*)?$' or length(a) > 300 then raise exception 'Cette adresse ne se lit pas. Exemple : https://www.awin.com'; end if;
  if n = '' then raise exception 'Écrivez le nom du site'; end if;
  if (select count(*) from mes_sites) >= 60 then raise exception 'Vous avez déjà 60 sites'; end if;
  insert into mes_sites(nom, adresse) values (n, a) on conflict (adresse) do update set nom = excluded.nom returning id into r;
  return r;
end $$;
revoke all on function public.mes_sites_ajouter(text, text) from public, anon;
grant execute on function public.mes_sites_ajouter(text, text) to authenticated;

create or replace function public.mes_sites_enlever(p_id bigint)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  delete from mes_sites where id = p_id;
end $$;
revoke all on function public.mes_sites_enlever(bigint) from public, anon;
grant execute on function public.mes_sites_enlever(bigint) to authenticated;
