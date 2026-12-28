-- Un prospect n'est « contacté » qu'avec une preuve ; les corrections gardent leur historique (accord du fondateur, 28/12/2026)
create table public.prospects_preuves (
  id bigint generated always as identity primary key, prospect_id uuid not null references public.prospects_partenaires(id),
  moyen text not null check (moyen in ('email', 'appel', 'whatsapp', 'formulaire', 'visite')),
  destinataire text not null check (length(trim(destinataire)) between 3 and 200),
  resultat text not null check (resultat in ('envoye', 'parle', 'message_laisse', 'pas_de_reponse')),
  note text check (length(note) <= 500), par uuid default auth.uid(), le timestamptz not null default now());
create index on public.prospects_preuves (prospect_id);
create table public.prospects_corrections (
  id bigint generated always as identity primary key, lot text not null, prospect_id uuid not null references public.prospects_partenaires(id),
  ancien_statut text not null, ancien_envoye_le timestamptz, nouveau_statut text not null, raison text not null, le timestamptz not null default now(), unique (lot, prospect_id));
create index on public.prospects_corrections (prospect_id);
alter table public.prospects_preuves enable row level security; alter table public.prospects_corrections enable row level security;
revoke all on public.prospects_preuves, public.prospects_corrections from anon, authenticated;
grant select on public.prospects_preuves, public.prospects_corrections to authenticated;
create policy preuves_lire on public.prospects_preuves for select to authenticated using ((select public.est_fondateur()));
create policy corrections_lire on public.prospects_corrections for select to authenticated using ((select public.est_fondateur()));
create trigger preuves_fixes before update or delete on public.prospects_preuves for each row execute function public.registre_interdit();
create trigger corrections_fixes before update or delete on public.prospects_corrections for each row execute function public.registre_interdit();

-- Le numéro de confirmation du service d'email, noté par l'envoyeur
alter table public.envois add column identifiant text check (length(identifiant) <= 200);
create or replace function public.envoi_identifiant(p_cle text, p_identifiant text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update envois set identifiant = left(p_identifiant, 200) where cle = p_cle and etat = 'reserve';
end $$;
revoke execute on function public.envoi_identifiant(text, text) from public, anon, authenticated; grant execute on function public.envoi_identifiant(text, text) to service_role;

-- Un contact à la main : un par un, avec le moyen, la personne et le résultat
create or replace function public.prospect_contacter(p_id uuid, p_moyen text, p_destinataire text, p_resultat text, p_note text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare p prospects_partenaires; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  perform pg_advisory_xact_lock(hashtext('prospect_contacter'));
  select * into p from prospects_partenaires where id = p_id for update; if not found then raise exception 'Prospect inconnu'; end if;
  if p.canal <> 'manuel' or p.statut <> 'brouillon' then raise exception 'Ce prospect n’est pas à contacter à la main'; end if;
  if exists (select 1 from prospects_preuves where par = auth.uid() and le > clock_timestamp() - interval '5 seconds') then raise exception 'Un contact à la fois : attendez quelques secondes'; end if;
  insert into prospects_preuves (prospect_id, moyen, destinataire, resultat, note, le) values (p_id, p_moyen, trim(p_destinataire), p_resultat, nullif(trim(p_note), ''), clock_timestamp());
  if p_resultat = 'pas_de_reponse' then return 'a_rappeler'; end if;
  update prospects_partenaires set statut = 'envoye' where id = p_id; return 'ok'; end $$;
revoke execute on function public.prospect_contacter(uuid, text, text, text, text) from public, anon; grant execute on function public.prospect_contacter(uuid, text, text, text, text) to authenticated;

-- Ce que la base sait d'un contact
create or replace function public.prospect_historique(p_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(x order by x.le desc), '[]') from (
    select le, moyen, destinataire, resultat, note, null::text identifiant from prospects_preuves where prospect_id = p_id
    union all select parti_le, 'email', email, 'envoye', null, identifiant from envois where cle = 'par-' || p_id and etat = 'parti'
    union all select le, 'correction', null, nouveau_statut, raison, null from prospects_corrections where prospect_id = p_id) x);
end $$;
revoke execute on function public.prospect_historique(uuid) from public, anon; grant execute on function public.prospect_historique(uuid) to authenticated;

do $do$ declare d text; n text; begin
  d := pg_get_functiondef('public.prospect_controle()'::regprocedure);
  n := replace(d, E'  if tg_op = ''UPDATE'' then\n    if new.statut = ''envoye''', E'  if tg_op = ''INSERT'' and new.statut = ''envoye'' then raise exception ''Il manque la preuve du contact''; end if;\n  if tg_op = ''UPDATE'' then\n    -- Jamais « contacté » sans preuve : un contact noté un par un, ou un email vraiment parti avec son numéro\n    if new.statut = ''envoye'' and old.statut in (''brouillon'', ''valide'', ''ecarte'') and not (new.canal = ''manuel'' and exists (select 1 from public.prospects_preuves v where v.prospect_id = new.id and v.resultat <> ''pas_de_reponse''))\n      and not (new.canal = ''email'' and exists (select 1 from public.envois e where e.cle = ''par-'' || new.id and e.etat = ''parti'' and e.identifiant is not null)) then raise exception ''Il manque la preuve du contact''; end if;\n    if new.statut = ''envoye''');
  if n = d then raise exception 'prospect_controle : rien remplacé'; end if; execute n; end $do$;

-- Les 224 contacts marqués en quatre rafales, sans preuve, reviennent à contacter
with m as (select id, statut, envoye_le, count(*) over (partition by date_trunc('minute', envoye_le)) n from public.prospects_partenaires where canal = 'manuel' and envoye_le < '2026-12-28')
insert into public.prospects_corrections (lot, prospect_id, ancien_statut, ancien_envoye_le, nouveau_statut, raison)
  select 'rafales-2026-12', id, statut, envoye_le, 'brouillon', 'Marqué contacté en rafale, sans preuve' from m where n > 5 and statut = 'envoye';
update public.prospects_partenaires p set statut = 'brouillon', envoye_le = null from public.prospects_corrections c where c.prospect_id = p.id and c.lot = 'rafales-2026-12';
do $$ begin if (select count(*) from public.prospects_corrections) <> 224 or (select count(*) from public.prospects_partenaires) <> 575 then raise exception 'Le compte n’est pas bon : tout est annulé'; end if; end $$;
