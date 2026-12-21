-- Migration 56 : conserver le titre source et ajouter sa traduction française.
-- La traduction est calculée à la demande du fondateur, jamais à chaque affichage.

alter table public.prive_radar
  add column if not exists titre_fr text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.prive_radar'::regclass
      and conname = 'prive_radar_titre_fr_longueur'
  ) then
    alter table public.prive_radar
      add constraint prive_radar_titre_fr_longueur
      check (titre_fr is null or char_length(titre_fr) between 1 and 500);
  end if;
end
$$;

create index if not exists prive_radar_titre_fr_a_traduire_idx
  on public.prive_radar (releve_le desc)
  where secteur is not null and titre_fr is null;

-- Toute modification du titre original invalide l'ancienne traduction :
-- le prochain passage du traducteur pourra produire une version à jour.
create or replace function public.reinitialiser_titre_fr_radar()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.titre is distinct from old.titre then
    new.titre_fr := null;
  end if;
  return new;
end
$$;

drop trigger if exists prive_radar_reinitialiser_titre_fr on public.prive_radar;
create trigger prive_radar_reinitialiser_titre_fr
before update of titre on public.prive_radar
for each row
execute function public.reinitialiser_titre_fr_radar();

revoke execute on function public.reinitialiser_titre_fr_radar()
  from public, anon, authenticated;

-- L'action d'IA est exclusivement appelée depuis l'Edge Function avec le rôle service_role.
alter table public.ia_usages
  drop constraint if exists ia_usages_action_check;

alter table public.ia_usages
  add constraint ia_usages_action_check
  check (action in ('texte_pub', 'image_pub', 'message', 'fiche_produit', 'traduire_radar'));

comment on column public.prive_radar.titre_fr is
  'Traduction française du titre source ; le champ titre conserve toujours l’intitulé d’origine.';
