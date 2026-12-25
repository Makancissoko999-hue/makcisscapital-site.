-- Mes portes : le fondateur ouvre ou ferme les nouvelles inscriptions, métier par métier.
-- Une porte fermée ne touche jamais un compte déjà inscrit.
create table if not exists public.portes (
  cle text primary key check (cle in ('client', 'vendeur', 'fournisseur', 'usine', 'partenaire', 'livreur')),
  ouverte boolean not null default true,
  modifie_le timestamptz not null default now()
);
insert into public.portes (cle) values ('client'), ('vendeur'), ('fournisseur'), ('usine'), ('partenaire'), ('livreur') on conflict do nothing;
alter table public.portes enable row level security;
revoke all on public.portes from public, anon, authenticated;

-- La serrure : toute création de profil passe ici, même hors de l'application.
create or replace function public.porte_controle() returns trigger language plpgsql security definer set search_path to '' as $f$
declare c text := case when new.type_compte in ('fournisseur', 'usine', 'partenaire') then new.type_compte else new.role::text end;
begin
  if exists (select 1 from public.portes p where p.cle = c and not p.ouverte) then
    raise exception 'Les inscriptions sont fermées pour ce métier';
  end if;
  return new;
end $f$;
revoke all on function public.porte_controle() from public, anon, authenticated;
drop trigger if exists porte_controle on public.profils;
create trigger porte_controle before insert on public.profils for each row execute function public.porte_controle();

-- Ce que la page d'inscription a le droit de savoir : ouvert ou fermé, rien d'autre.
create or replace function public.portes_ouvertes() returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce(jsonb_object_agg(cle, ouverte), '{}'::jsonb) from public.portes $f$;
revoke all on function public.portes_ouvertes() from public;
grant execute on function public.portes_ouvertes() to anon, authenticated;

create or replace function public.portes_fondateur() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select jsonb_agg(jsonb_build_object('cle', p.cle, 'ouverte', p.ouverte, 'modifie_le', p.modifie_le, 'membres',
    (select count(*) from public.profils m where m.role::text <> 'fondateur' and (case when m.type_compte in ('fournisseur', 'usine', 'partenaire') then m.type_compte else m.role::text end) = p.cle))) from public.portes p);
end $f$;
revoke all on function public.portes_fondateur() from public, anon;
grant execute on function public.portes_fondateur() to authenticated;

-- p_cle : un métier, ou « toutes »
create or replace function public.porte_regler(p_cle text, p_ouverte boolean) returns void language plpgsql security definer set search_path to '' as $f$
declare x record; qui text;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_ouverte is null or p_cle is null or (p_cle <> 'toutes' and not exists (select 1 from public.portes where cle = p_cle)) then raise exception 'Porte inconnue'; end if;
  select nom into qui from public.profils where id = auth.uid();
  for x in update public.portes set ouverte = p_ouverte, modifie_le = now() where (p_cle = 'toutes' or cle = p_cle) and ouverte <> p_ouverte returning cle loop
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
      values (auth.uid(), qui, case when p_ouverte then 'Porte ouverte' else 'Porte fermée' end, 'Inscriptions : ' || x.cle, case when p_ouverte then 'fermée' else 'ouverte' end, case when p_ouverte then 'ouverte' else 'fermée' end);
  end loop;
end $f$;
revoke all on function public.porte_regler(text, boolean) from public, anon;
grant execute on function public.porte_regler(text, boolean) to authenticated;
