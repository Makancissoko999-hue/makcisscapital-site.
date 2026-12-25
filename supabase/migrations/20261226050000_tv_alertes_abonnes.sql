-- Prévenir l'auteur : nouvel abonné (une fois par personne et par 30 jours), j'aime (une fois par vidéo et par jour)
create or replace function public.tv_prevenir_suivi() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare nom text; a uuid; t text; l text;
begin
  if tg_table_name = 'tv_abonnements' then
    a := new.auteur_id; if a = new.abonne_id then return new; end if;
    select coalesce(nullif(p.entreprise, ''), nullif(split_part(coalesce(p.nom, ''), ' ', 1), ''), 'Un membre') into nom from public.profils p where p.id = new.abonne_id;
    t := left(coalesce(nom, 'Un membre'), 60) || ' s’est abonné à vous'; l := '#tv/' || new.abonne_id;
    if exists (select 1 from public.notifications where profil_id = a and type = 'video' and lien = l and titre like '%s’est abonné à vous' and cree_le > now() - interval '30 days') then return new; end if;
    perform public.notifier(a, 'video', t, 'Voir son profil', l);
  else
    select v.auteur_id, v.titre into a, t from public.videos v where v.id = new.video_id;
    if a is null or a = new.profil_id then return new; end if;
    l := '#tv/' || a || '/' || new.video_id;
    if exists (select 1 from public.notifications where profil_id = a and type = 'video' and lien = l and titre = 'Votre vidéo plaît' and cree_le > now() - interval '1 day') then return new; end if;
    perform public.notifier(a, 'video', 'Votre vidéo plaît', t, l);
  end if;
  return new;
end $f$;
revoke all on function public.tv_prevenir_suivi() from public, anon, authenticated;
drop trigger if exists tv_prevenir_suivi on public.tv_abonnements;
create trigger tv_prevenir_suivi after insert on public.tv_abonnements for each row execute function public.tv_prevenir_suivi();
drop trigger if exists tv_prevenir_jaime on public.videos_jaime;
create trigger tv_prevenir_jaime after insert on public.videos_jaime for each row execute function public.tv_prevenir_suivi();
