-- Tournée : proposer une vidéo. Table à part, car un commerce peut dire oui au carnet et non à la vidéo. Les noms des commerces restent dans la base, jamais dans le dépôt public.
create table if not exists public.video_pistes (id bigint generated always as identity primary key, nom text not null unique, genre text not null, adresse text not null, telephone text, idee text not null, info text, source text not null, ordre int not null default 100, statut text not null default 'nouveau' check (statut in ('nouveau','interesse','repasser','non','ferme')), revenir_le date, note text, vu_le timestamptz, cree_le timestamptz not null default now());
alter table public.video_pistes enable row level security; revoke all on public.video_pistes from public, anon, authenticated;
create or replace function public.video_pistes_liste() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('pistes', (select coalesce(jsonb_agg(to_jsonb(v) - 'cree_le' order by v.ordre, v.id), '[]') from video_pistes v),
    'vus', (select count(*) from video_pistes where vu_le is not null), 'interesses', (select count(*) from video_pistes where statut = 'interesse'),
    'reste', (select count(*) from video_pistes where statut = 'nouveau' or (statut = 'repasser' and revenir_le <= (now() at time zone 'Europe/Madrid')::date))); end $f$;
create or replace function public.video_piste_noter(p_id bigint, p_resultat text, p_note text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare l video_pistes; begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_resultat is null or p_resultat not in ('nouveau','interesse','repasser','non','ferme') then raise exception 'Réponse inconnue'; end if;
  update video_pistes set statut = p_resultat, revenir_le = case when p_resultat = 'repasser' then (now() at time zone 'Europe/Madrid')::date + 3 end, note = coalesce(nullif(left(trim(p_note), 300), ''), note), vu_le = case when p_resultat = 'nouveau' then null else now() end where id = p_id returning * into l; if not found then raise exception 'Commerce introuvable'; end if;
  perform tracer('Fondateur', 'visite vidéo : ' || p_resultat, l.nom, l.genre); end $f$;
revoke all on function public.video_pistes_liste(), public.video_piste_noter(bigint, text, text) from public, anon, authenticated;
grant execute on function public.video_pistes_liste(), public.video_piste_noter(bigint, text, text) to authenticated;
