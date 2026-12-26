-- Les vidéos des robots de MAKCISS TV ont de vrais j'aime, commentaires et vues, comme celles des membres.
-- Elles n'ont pas de ligne dans « videos » : leur identifiant est un texte (data/videos-ia.json).
create table if not exists public.tv_ia_vues (
  video_id text primary key check (video_id ~ '^(journal|produit|affilie|maison|guide|pro)-[a-z0-9-]{2,120}$'),
  nb integer not null default 0
);
create table if not exists public.tv_ia_jaime (
  video_id text not null check (video_id ~ '^(journal|produit|affilie|maison|guide|pro)-[a-z0-9-]{2,120}$'),
  profil_id uuid not null references public.profils(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (video_id, profil_id)
);
create table if not exists public.tv_ia_commentaires (
  id uuid primary key default gen_random_uuid(),
  video_id text not null check (video_id ~ '^(journal|produit|affilie|maison|guide|pro)-[a-z0-9-]{2,120}$'),
  auteur_id uuid not null references public.profils(id) on delete cascade,
  texte text not null check (char_length(btrim(texte)) between 1 and 500),
  auteur_affiche text,
  cree_le timestamptz not null default now()
);
create index if not exists tv_ia_jaime_profil on public.tv_ia_jaime (profil_id);
create index if not exists tv_ia_commentaires_video on public.tv_ia_commentaires (video_id, cree_le desc);
create index if not exists tv_ia_commentaires_auteur on public.tv_ia_commentaires (auteur_id, cree_le desc);

alter table public.tv_ia_vues enable row level security;
alter table public.tv_ia_jaime enable row level security;
alter table public.tv_ia_commentaires enable row level security;
revoke all on public.tv_ia_vues, public.tv_ia_jaime, public.tv_ia_commentaires from anon, authenticated;
grant select, insert, delete on public.tv_ia_jaime, public.tv_ia_commentaires to authenticated;

create policy tv_ia_jaime_voir on public.tv_ia_jaime for select to authenticated using (profil_id = (select auth.uid()));
create policy tv_ia_jaime_ajouter on public.tv_ia_jaime for insert to authenticated with check (profil_id = (select auth.uid()));
create policy tv_ia_jaime_retirer on public.tv_ia_jaime for delete to authenticated using (profil_id = (select auth.uid()));
create policy tv_ia_comm_voir on public.tv_ia_commentaires for select to authenticated using (true);
create policy tv_ia_comm_ecrire on public.tv_ia_commentaires for insert to authenticated
  with check (auteur_id = (select auth.uid()) and public.tv_auteur_actif(auteur_id));
create policy tv_ia_comm_effacer on public.tv_ia_commentaires for delete to authenticated
  using (auteur_id = (select auth.uid()) or public.est_fondateur());

-- Mêmes règles que les autres commentaires : 40 par jour, le nom vient du compte, le fondateur est prévenu
create or replace function public.tv_ia_commentaire_controle() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare pr public.profils; maison uuid; begin
  if (select count(*) from public.tv_ia_commentaires where auteur_id = new.auteur_id and cree_le > now() - interval '1 day') >= 40 then
    raise exception 'Limite atteinte : 40 commentaires par jour'; end if;
  new.texte := btrim(new.texte); new.cree_le := now();
  select * into pr from public.profils where id = new.auteur_id;
  new.auteur_affiche := coalesce(nullif(pr.entreprise, ''), split_part(coalesce(pr.nom, 'Membre'), ' ', 1));
  select profil_id into maison from public.tv_pseudos where pseudo = 'makcisscapital';
  if maison is not null and maison <> new.auteur_id then
    perform public.notifier(maison, 'message', 'Nouveau commentaire', new.auteur_affiche || ' sur une vidéo MAKCISS TV : ' || left(new.texte, 80), '#tv');
  end if;
  return new;
end $$;
revoke all on function public.tv_ia_commentaire_controle() from public, anon, authenticated;
create trigger a_limite before insert on public.tv_ia_commentaires for each row execute function public.limite_garder('tv', 'auteur_id');
create trigger b_controle before insert on public.tv_ia_commentaires for each row execute function public.tv_ia_commentaire_controle();

create or replace function public.tv_ia_vue(p_id text) returns void
language sql security definer set search_path to 'public' as $$
  insert into public.tv_ia_vues (video_id, nb) values (p_id, 1)
  on conflict (video_id) do update set nb = public.tv_ia_vues.nb + 1;
$$;
revoke all on function public.tv_ia_vue(text) from public, anon;
grant execute on function public.tv_ia_vue(text) to authenticated;

-- Les compteurs de plusieurs vidéos, et si la personne connectée aime déjà chacune
create or replace function public.tv_ia_infos(p_ids text[]) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(i.id, jsonb_build_object(
    'vues', coalesce((select nb from public.tv_ia_vues where video_id = i.id), 0),
    'jaime', (select count(*) from public.tv_ia_jaime where video_id = i.id),
    'commentaires', (select count(*) from public.tv_ia_commentaires where video_id = i.id),
    'moi', exists (select 1 from public.tv_ia_jaime where video_id = i.id and profil_id = auth.uid()))), '{}'::jsonb)
  from (select distinct unnest(p_ids[1:500]) as id) i where i.id is not null;
$$;
revoke all on function public.tv_ia_infos(text[]) from public, anon;
grant execute on function public.tv_ia_infos(text[]) to authenticated;
