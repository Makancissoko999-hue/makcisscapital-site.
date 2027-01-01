-- Décision du fondateur, 1er janvier 2027 : sur son compte TikTok 6makciss9 (« mg »), aucune vidéo. Seulement des affiches, des photos et des stories, qu'il publie lui-même avec la musique.
alter table public.tiktok_envois add column if not exists genre text not null default 'video' check (genre in ('video', 'photo'));
create or replace function public.mg_sans_video() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if new.compte = 'mg' and new.genre = 'video' then raise exception 'Compte 6makciss9 : pas de vidéo, seulement des photos' using errcode = 'P0001'; end if;
  return new;
end $f$;
revoke all on function public.mg_sans_video() from public, anon, authenticated;
drop trigger if exists mg_sans_video on public.tiktok_envois;
create trigger mg_sans_video before insert on public.tiktok_envois for each row execute function public.mg_sans_video();
-- Les agents ne préparent plus de vidéo pour ce compte
create or replace function public.mg_ouvert() returns boolean language sql stable security definer set search_path to 'public' as $f$ select false $f$;
