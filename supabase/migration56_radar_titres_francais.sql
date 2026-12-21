-- Migration 56 : titres français pour le radar des appels d'offres.
-- Le titre reçu de la source officielle n'est jamais écrasé.
alter table public.prive_radar
  add column if not exists titre_fr text,
  add column if not exists titre_fr_le timestamptz;

create or replace function public.enregistrer_traductions_radar(p_lignes jsonb)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare nb_attendu integer; nb_enregistre integer;
begin
  if auth.uid() is null or not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' then raise exception 'Liste de traductions invalide'; end if;
  nb_attendu := jsonb_array_length(p_lignes);
  if nb_attendu < 1 or nb_attendu > 8 then raise exception 'Le lot doit contenir de 1 à 8 traductions'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lignes) as x(id text, titre_fr text)
    where coalesce(btrim(x.id), '') = '' or char_length(x.id) > 200
       or char_length(coalesce(btrim(x.titre_fr), '')) < 2 or char_length(btrim(x.titre_fr)) > 220
  ) then raise exception 'Identifiant ou titre traduit invalide'; end if;
  if exists (
    select x.id from jsonb_to_recordset(p_lignes) as x(id text, titre_fr text)
    group by x.id having count(*) > 1
  ) then raise exception 'Identifiants en double'; end if;
  update public.prive_radar as r set titre_fr = btrim(x.titre_fr), titre_fr_le = now()
    from jsonb_to_recordset(p_lignes) as x(id text, titre_fr text) where r.id = x.id;
  get diagnostics nb_enregistre = row_count;
  if nb_enregistre <> nb_attendu then raise exception 'Un ou plusieurs appels d''offres sont introuvables'; end if;
  return nb_enregistre;
end
$function$;

revoke all on function public.enregistrer_traductions_radar(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.enregistrer_traductions_radar(jsonb) to authenticated;
comment on column public.prive_radar.titre is 'Titre original provenant de la source officielle ; ne jamais le remplacer par une traduction.';
comment on column public.prive_radar.titre_fr is 'Traduction française du titre original, ajoutée par le service de traduction et validée via le fondateur.';
