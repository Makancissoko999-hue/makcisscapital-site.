-- Acheter depuis une vidéo, et lire les vrais avis sur chaque produit.
alter table public.videos add column if not exists partenaire_produit_id uuid references public.produits_partenaires(id) on delete set null;
create index if not exists videos_partenaire on public.videos (partenaire_produit_id) where partenaire_produit_id is not null;

create or replace function public.proteger_video() returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare pr public.profils;
begin
  if tg_op = 'UPDATE' and current_setting('makciss.compteur', true) = '1' then return new; end if;
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then
      new.statut := 'en_verification'; new.nb_jaime := 0; new.nb_vues := 0; new.cree_le := now();
      if (select count(*) from public.videos where auteur_id = new.auteur_id and cree_le > now() - interval '1 day') >= 10 then
        raise exception 'Limite atteinte : 10 vidéos par jour';
      end if;
    else
      if new.statut = 'publie' and old.statut <> 'publie' then raise exception 'La publication est validée par le fondateur'; end if;
      if (new.titre, new.legende, new.chemin, new.produit_id) is distinct from (old.titre, old.legende, old.chemin, old.produit_id) then new.statut := 'en_verification'; end if;
      new.cree_le := old.cree_le; new.auteur_id := old.auteur_id; new.nb_jaime := old.nb_jaime; new.nb_vues := old.nb_vues;
    end if;
    if (storage.foldername(new.chemin))[1] is distinct from new.auteur_id::text then raise exception 'Fichier vidéo invalide'; end if;
    -- Un lien qui rapporte une commission à la plateforme : le fondateur seul le pose
    if new.partenaire_produit_id is not null and (tg_op = 'INSERT' or new.partenaire_produit_id is distinct from old.partenaire_produit_id) then raise exception 'Ce produit partenaire est réservé au fondateur'; end if;
  end if;
  -- Son propre produit, ou un produit reçu : l'acheteur peut donner son avis en vidéo
  if new.produit_id is not null and not exists (select 1 from public.produits where id = new.produit_id and vendeur_id = new.auteur_id)
     and not exists (select 1 from public.commandes where produit_id = new.produit_id and client_id = new.auteur_id and statut = 'livree') then
    raise exception 'Vous pouvez présenter vos produits, ou un produit que vous avez reçu';
  end if;
  select * into pr from public.profils where id = new.auteur_id;
  new.auteur_affiche := coalesce(nullif(pr.entreprise, ''), pr.nom, '');
  return new;
end $function$;

-- Les avis d'un produit viennent seulement de commandes livrées. On montre le prénom, rien d'autre.
create or replace function public.produit_avis(p_id uuid) returns json language sql stable security definer set search_path to 'public'
as $$ select json_build_object('note', (select round(avg(a.note)::numeric, 1) from public.avis a join public.commandes c on c.id = a.commande_id where c.produit_id = p_id),
    'nb', (select count(*) from public.avis a join public.commandes c on c.id = a.commande_id where c.produit_id = p_id),
    'avis', (select coalesce(json_agg(y order by y.cree_le desc), '[]') from (select a.note, a.commentaire, a.cree_le, split_part(coalesce(pr.nom, 'Client'), ' ', 1) client
      from public.avis a join public.commandes c on c.id = a.commande_id left join public.profils pr on pr.id = a.client_id where c.produit_id = p_id order by a.cree_le desc limit 20) y))
  where exists (select 1 from public.produits p where p.id = p_id and (p.statut = 'publie' or p.vendeur_id = auth.uid() or public.est_fondateur())) $$;
revoke all on function public.produit_avis(uuid) from public, anon; grant execute on function public.produit_avis(uuid) to authenticated;

-- Réglages de la télé : qui peut commenter, et être prévenu ou non. Chacun ne voit que les siens.
create table if not exists public.tv_reglages (
  profil_id uuid primary key references public.profils(id) on delete cascade,
  commentaires text not null default 'tous' check (commentaires in ('tous', 'abonnes', 'personne')),
  prevenir boolean not null default true);
alter table public.tv_reglages enable row level security;
revoke all on public.tv_reglages from anon, authenticated; grant select, insert, update on public.tv_reglages to authenticated;
drop policy if exists tv_reglages_miens on public.tv_reglages;
create policy tv_reglages_miens on public.tv_reglages for all to authenticated using (profil_id = (select auth.uid())) with check (profil_id = (select auth.uid()));

create or replace function public.tv_commentaire_permis() returns trigger language plpgsql security definer set search_path to 'public'
as $$ declare a uuid; r text; begin
  if new.video_id is null then return new; end if;
  select v.auteur_id, g.commentaires into a, r from public.videos v left join public.tv_reglages g on g.profil_id = v.auteur_id where v.id = new.video_id;
  if a is distinct from new.auteur_id and (r = 'personne' or (r = 'abonnes' and not exists (select 1 from public.tv_abonnements where abonne_id = new.auteur_id and auteur_id = a))) then
    raise exception '%', case r when 'personne' then 'Ce membre a fermé les commentaires' else 'Abonnez-vous à ce membre pour commenter' end; end if;
  return new; end $$;
revoke all on function public.tv_commentaire_permis() from public, anon, authenticated;
drop trigger if exists a_tv_permis on public.commentaires;
create trigger a_tv_permis before insert on public.commentaires for each row execute function public.tv_commentaire_permis();

create or replace function public.tv_prevenir_abonnes() returns trigger language plpgsql security definer set search_path to 'public'
as $$ begin
  if new.statut = 'publie' and (tg_op = 'INSERT' or old.statut <> 'publie')
     and not exists (select 1 from public.notifications where type = 'video' and lien = '#tv/' || new.auteur_id and titre = left(new.auteur_affiche || ' : nouvelle vidéo', 120) and corps = left(new.titre, 240)) then
    insert into public.notifications (profil_id, type, titre, corps, lien)
    select a.abonne_id, 'video', left(new.auteur_affiche || ' : nouvelle vidéo', 120), left(new.titre, 240), '#tv/' || new.auteur_id from public.tv_abonnements a
      left join public.tv_reglages g on g.profil_id = a.abonne_id where a.auteur_id = new.auteur_id and coalesce(g.prevenir, true);
  end if; return new;
end $$;
revoke all on function public.tv_prevenir_abonnes() from public, anon, authenticated;

-- Correction : « titre » était à la fois une variable et une colonne, tous les commentaires échouaient.
create or replace function public.commentaire_controle() returns trigger language plpgsql security definer set search_path to 'public'
as $$ declare pr public.profils; cible uuid; sujet text; lien text; begin
  if (select count(*) from public.commentaires where auteur_id = new.auteur_id and cree_le > now() - interval '1 day') >= 40 then raise exception 'Limite atteinte : 40 commentaires par jour'; end if;
  if new.produit_id is not null and not exists (select 1 from public.produits where id = new.produit_id and statut = 'publie') then raise exception 'Produit indisponible'; end if;
  if new.video_id is not null and not exists (select 1 from public.videos where id = new.video_id and statut = 'publie') then raise exception 'Vidéo indisponible'; end if;
  new.texte := btrim(new.texte); new.cree_le := now();
  select * into pr from public.profils where id = new.auteur_id;
  new.auteur_affiche := coalesce(nullif(pr.entreprise, ''), split_part(coalesce(pr.nom, 'Membre'), ' ', 1));
  if new.produit_id is not null then select p.vendeur_id, p.titre into cible, sujet from public.produits p where p.id = new.produit_id; lien := '#produit/' || new.produit_id;
  else select v.auteur_id, v.titre into cible, sujet from public.videos v where v.id = new.video_id; lien := '#tv/' || cible || '/' || new.video_id; end if;
  if cible is not null and cible <> new.auteur_id then
    perform public.notifier(cible, 'message', 'Nouveau commentaire', new.auteur_affiche || ' sur « ' || left(sujet, 60) || ' » : ' || left(new.texte, 80), lien);
  end if;
  return new;
end $$;
