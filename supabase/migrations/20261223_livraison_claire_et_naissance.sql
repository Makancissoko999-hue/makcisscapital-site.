alter table public.produits add column if not exists livraison_mode text not null default 'domicile' check (livraison_mode in ('domicile','relais','retrait')), add column if not exists livraison_prix numeric not null default 0 check (livraison_prix >= 0 and livraison_prix < 100000000), add column if not exists delai_min smallint check (delai_min between 0 and 90), add column if not exists delai_max smallint check (delai_max between 0 and 120);
alter table public.reservations add column if not exists frais numeric not null default 0;
create or replace function public.livraison_produit(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('mode', p.livraison_mode, 'prix', p.livraison_prix, 'devise', p.devise, 'min', coalesce(p.delai_min, substring(c.delai from '^(\d+)')::int), 'max', coalesce(p.delai_max, substring(c.delai from '(\d+)$')::int), 'pays', p.pays_livraison, 'suivi', c.pid is not null, 'depuis', case when c.pid is not null then 'Europe' else p.vendeur_pays end)
  from produits p left join lateral (select pid, delai from cj_produits where produit_id = p.id limit 1) c on true where p.id = p_id and p.statut = 'publie' $$;
create or replace function public.reservation_vendeur() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin select case when v.role <> 'fondateur' then p.vendeur_id end, case when v.role <> 'fondateur' then p.livraison_prix else 0 end into new.vendeur_id, new.frais from produits p join profils v on v.id = p.vendeur_id where p.id = new.produit_id; new.frais := coalesce(new.frais, 0); return new; end $$;
do $m$ declare d text; n text; begin
  foreach n in array array['public.lire_reservation(uuid)','public.mes_reservations()'] loop d := pg_get_functiondef(n::regprocedure); if position('r.frais' in d) = 0 then if position('''total'', r.quantite * r.prix_unitaire,' in d) = 0 then raise exception 'ancre %', n; end if; execute replace(d, '''total'', r.quantite * r.prix_unitaire,', '''total'', r.quantite * r.prix_unitaire + r.frais, ''frais'', r.frais,'); end if; end loop;
  d := pg_get_functiondef('public.ventes_fondateur()'::regprocedure); if position('r.frais' in d) = 0 then if position('r.quantite * r.prix_unitaire total' in d) = 0 then raise exception 'ancre ventes'; end if; execute replace(d, 'r.quantite * r.prix_unitaire total', 'r.quantite * r.prix_unitaire + r.frais total'); end if;
end $m$;

create table if not exists public.naissances (profil_id uuid primary key references public.profils(id) on delete cascade, le date not null, donne_le timestamptz not null default now());
alter table public.naissances enable row level security; revoke all on public.naissances from anon, authenticated;
create or replace function public.ma_naissance() returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from naissances where profil_id = auth.uid()) or exists (select 1 from profils where id = auth.uid() and role = 'fondateur') $$;
create or replace function public.donner_naissance(p_le date) returns void language plpgsql security definer set search_path to 'public' as $$
begin if auth.uid() is null then raise exception 'Connectez-vous'; end if; if p_le is null or p_le < current_date - interval '110 years' or p_le > current_date then raise exception 'Vérifiez la date de naissance'; end if;
  if p_le > current_date - interval '18 years' then raise exception 'Il faut avoir 18 ans pour acheter ou vendre sur MAKCISS CAPITAL'; end if;
  if exists (select 1 from profils where id = auth.uid() and statut = 'actif') and exists (select 1 from naissances where profil_id = auth.uid()) then raise exception 'Cette date est déjà enregistrée. Écrivez à l’assistance pour la corriger.'; end if;
  insert into naissances (profil_id, le) values (auth.uid(), p_le) on conflict (profil_id) do update set le = excluded.le, donne_le = now(); end $$;
create or replace function public.naissance_exigee() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin if not exists (select 1 from naissances where profil_id = new.profil_id and le <= current_date - interval '18 years') then raise exception 'Donnez d’abord votre date de naissance'; end if; return new; end $$;
create or replace trigger naissance_exigee before insert on public.verifications for each row execute function public.naissance_exigee();
create or replace function public.naissances_a_controler() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if; return (select coalesce(jsonb_object_agg(n.profil_id, n.le), '{}') from naissances n join verifications v on v.profil_id = n.profil_id and v.statut = 'en_attente'); end $$;
revoke all on function public.livraison_produit(uuid), public.ma_naissance(), public.donner_naissance(date), public.naissance_exigee(), public.naissances_a_controler() from public, anon, authenticated;
grant execute on function public.livraison_produit(uuid) to anon, authenticated; grant execute on function public.ma_naissance(), public.donner_naissance(date), public.naissances_a_controler() to authenticated;
