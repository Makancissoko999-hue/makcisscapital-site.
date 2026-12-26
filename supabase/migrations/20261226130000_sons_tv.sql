-- MAKCISS TV — les sons (comme TikTok, version sûre côté droits).
-- Trois familles de sons :
--   • bibliotheque : musiques libres fournies par la maison (ajoutées par le fondateur) ;
--   • original     : le son d'une vidéo, qui devient réutilisable par les autres ;
--   • artiste      : une musique déposée par un membre qui atteste « j'ai le droit », vérifiée avant publication.
-- Chaque vidéo peut porter un son ; un son a sa page (toutes les vidéos qui l'utilisent).
-- MAKCISS ne touche jamais aux droits : aucune chanson sous licence n'est hébergée ici.

-- 1) Fichiers audio : un bucket public (un son doit pouvoir s'écouter pour tous)
insert into storage.buckets (id, name, public) values ('sons', 'sons', true) on conflict (id) do nothing;

-- 2) La table des sons
create table if not exists public.sons (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (length(trim(titre)) between 1 and 120),
  artiste text not null default '' check (length(artiste) <= 120),
  genre text not null default 'original' check (genre in ('bibliotheque','original','artiste')),
  chemin text,
  video_origine_id uuid references public.videos(id) on delete cascade,
  licence text not null default '' check (length(licence) <= 300),
  duree numeric,
  auteur_id uuid references public.profils(id) on delete set null,
  public boolean not null default true,
  statut statut_produit not null default 'en_verification',
  nb_videos integer not null default 0,
  cree_le timestamptz not null default now(),
  check (genre <> 'original' or video_origine_id is not null),
  check (genre = 'original' or chemin is not null)
);
create index if not exists sons_a_choisir on public.sons (genre, nb_videos desc) where statut = 'publie' and public;
create index if not exists sons_auteur on public.sons (auteur_id);
create index if not exists sons_video_origine on public.sons (video_origine_id);

-- 3) Lien vidéo -> son
alter table public.videos add column if not exists son_id uuid references public.sons(id) on delete set null;
alter table public.videos add column if not exists son_debut numeric not null default 0;

-- 4) Sécurité (RLS)
alter table public.sons enable row level security;
revoke all on public.sons from anon, authenticated;
grant select on public.sons to anon, authenticated;
grant insert, update, delete on public.sons to authenticated;

drop policy if exists sons_voir on public.sons;
create policy sons_voir on public.sons for select to public
  using ((statut = 'publie' and public) or auteur_id = auth.uid() or est_fondateur());

drop policy if exists sons_creer on public.sons;
create policy sons_creer on public.sons for insert to authenticated
  with check (
    est_fondateur()
    or (
      auteur_id = auth.uid()
      and exists (select 1 from profils where id = auth.uid() and statut = 'actif')
      and (
        (genre = 'original' and statut in ('en_verification','publie')
          and exists (select 1 from videos v where v.id = video_origine_id and v.auteur_id = auth.uid()))
        or (genre = 'artiste' and statut = 'en_verification')
      )
    )
  );

drop policy if exists sons_modifier on public.sons;
create policy sons_modifier on public.sons for update to authenticated
  using (auteur_id = auth.uid() or est_fondateur())
  with check (auteur_id = auth.uid() or est_fondateur());

drop policy if exists sons_supprimer on public.sons;
create policy sons_supprimer on public.sons for delete to authenticated
  using (auteur_id = auth.uid() or est_fondateur());

-- Fichiers audio du bucket 'sons' : lecture publique ; dépôt/suppression par le propriétaire de son dossier
drop policy if exists "sons lisibles" on storage.objects;
create policy "sons lisibles" on storage.objects for select
  using (bucket_id = 'sons');

drop policy if exists "membre depose son" on storage.objects;
create policy "membre depose son" on storage.objects for insert to authenticated
  with check (bucket_id = 'sons' and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from profils where id = auth.uid() and statut = 'actif'));

drop policy if exists "membre supprime son" on storage.objects;
create policy "membre supprime son" on storage.objects for delete to authenticated
  using (bucket_id = 'sons' and (storage.foldername(name))[1] = auth.uid()::text);

-- 5) Compteur : combien de vidéos publiées utilisent chaque son
create or replace function public.son_compter() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare s uuid;
begin
  for s in select unnest(array_remove(array[
      case when tg_op <> 'INSERT' then old.son_id end,
      case when tg_op <> 'DELETE' then new.son_id end], null)) loop
    update sons set nb_videos = (select count(*) from videos where son_id = s and statut = 'publie') where id = s;
  end loop;
  return null;
end $f$;
drop trigger if exists videos_son_compter on public.videos;
create trigger videos_son_compter after insert or delete or update of son_id, statut on public.videos
  for each row execute function public.son_compter();
-- Le compteur ne sert qu'au déclencheur : personne ne doit pouvoir l'appeler directement.
revoke execute on function public.son_compter() from anon, authenticated, public;

-- 6) La page d'un son : le son + les vidéos publiées qui l'utilisent
-- Page d'un son : lecture seule, soumise aux règles du visiteur (sécurité « invoker »).
create or replace function public.son_page(p_id uuid) returns jsonb language sql stable security invoker set search_path to 'public' as $f$
  select jsonb_build_object(
    'son', (select to_jsonb(s) from (select id, titre, artiste, genre, chemin, video_origine_id, licence, duree, nb_videos, cree_le from sons where id = p_id and ((statut = 'publie' and public) or auteur_id = auth.uid() or est_fondateur())) s),
    'videos', (select coalesce(jsonb_agg(v order by v.cree_le desc), '[]')
      from (select id, titre, auteur_id, auteur_affiche, chemin, nb_jaime, nb_vues, cree_le from videos
            where son_id = p_id and statut = 'publie' and tv_auteur_actif(auteur_id)) v));
$f$;
