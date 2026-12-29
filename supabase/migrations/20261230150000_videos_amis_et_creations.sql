-- Vidéos : « Mes amis » et « Moi seul » ; marché des créations.
-- Une vidéo privée ou réservée aux amis n'a jamais le statut « publie » : tout ce qui lit les vidéos publiques l'ignore déjà.
alter type public.statut_produit add value if not exists 'amis';

-- Amis : les deux se suivent, et aucun n'a bloqué l'autre
create or replace function public.tv_amis(p_auteur uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null and exists (select 1 from tv_abonnements a join tv_abonnements b on b.abonne_id = a.auteur_id and b.auteur_id = a.abonne_id where a.abonne_id = auth.uid() and a.auteur_id = p_auteur)
    and exists (select 1 from profils where id = auth.uid() and statut = 'actif') and not tv_bloques(auth.uid(), p_auteur) $$;
revoke all on function public.tv_amis(uuid) from public, anon; grant execute on function public.tv_amis(uuid) to authenticated;
create or replace function public.tv_amis_pret() returns boolean language sql immutable set search_path to '' as $$ select true $$;
revoke all on function public.tv_amis_pret() from public, anon; grant execute on function public.tv_amis_pret() to authenticated;

create policy videos_voir_amis on public.videos for select to authenticated using (statut::text = 'amis' and tv_auteur_actif(auteur_id) and tv_amis(auteur_id));

create or replace function public.tv_pour_amis(p_video uuid) returns void language plpgsql security definer set search_path to 'public' as $$ begin
  if auth.uid() is null or not tv_auteur_actif(auth.uid()) then raise exception 'Votre compte doit être actif'; end if;
  update videos set statut = 'amis' where id = p_video and auteur_id = auth.uid() and statut::text in ('brouillon', 'en_verification', 'publie');
  if not found then raise exception 'Vidéo indisponible'; end if; end $$;
revoke all on function public.tv_pour_amis(uuid) from public, anon; grant execute on function public.tv_pour_amis(uuid) to authenticated;

-- « Moi seul » dès l'envoi : le fondateur ne reçoit pas de vidéo privée à valider
do $m$ declare d text := pg_get_functiondef('public.proteger_video()'::regprocedure); n text; begin
  n := replace(d, 'new.statut := ''en_verification''; new.nb_jaime := 0;', 'new.statut := case when new.statut = ''brouillon'' then new.statut else ''en_verification'' end; new.nb_jaime := 0;');
  if n = d then raise exception 'proteger_video a changé : à revoir'; end if; execute n;
  -- Cacher sa propre vidéo n'est pas une faute : ce message part seulement si quelqu'un d'autre la retire
  d := pg_get_functiondef('public.notif_video()'::regprocedure);
  n := replace(d, 'new.statut = ''retire'' then', 'new.statut = ''retire'' and auth.uid() is distinct from new.auteur_id then');
  if n = d then raise exception 'notif_video a changé : à revoir'; end if; execute n; end $m$;

-- Marché des créations : seulement ce que le fondateur a publié, sans nom de client
create or replace function public.creations_publiques() returns table (genre text, titre text, fichier text, apercu text) language sql stable security definer set search_path to 'public' as $$
  select c.genre::text, c.titre::text, c.url_publique::text, c.apercu_public::text from creations_atelier c where c.statut::text = 'publiee' and c.genre::text in ('video', 'affiche') and c.url_publique is not null order by c.id desc limit 60 $$;
revoke all on function public.creations_publiques() from public; grant execute on function public.creations_publiques() to anon, authenticated;
