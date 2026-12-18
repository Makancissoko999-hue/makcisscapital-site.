-- Migration 16 : MAXIS TV — vidéos courtes du marché (comme TikTok), publiées après contrôle du fondateur.
-- Corrige aussi les liens des notifications d'argent (format #vue).
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid not null references public.profils(id) on delete cascade,
  produit_id uuid references public.produits(id) on delete set null,
  titre text not null check (char_length(titre) between 3 and 90),
  legende text not null default '' check (char_length(legende) <= 300),
  chemin text not null,
  duree numeric(6,1),
  statut public.statut_produit not null default 'en_verification',
  auteur_affiche text not null default '',
  nb_jaime integer not null default 0,
  nb_vues integer not null default 0,
  cree_le timestamptz not null default now()
);
create index if not exists videos_flux on public.videos (statut, cree_le desc);
alter table public.videos enable row level security;
grant select on public.videos to anon;
grant select, insert, update, delete on public.videos to authenticated;
drop policy if exists videos_voir on public.videos;
create policy videos_voir on public.videos for select using (statut = 'publie' or auteur_id = auth.uid() or public.est_fondateur());
drop policy if exists videos_creer on public.videos;
create policy videos_creer on public.videos for insert to authenticated with check (
  auteur_id = auth.uid() and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));
drop policy if exists videos_modifier on public.videos;
create policy videos_modifier on public.videos for update to authenticated using (auteur_id = auth.uid() or public.est_fondateur());
drop policy if exists videos_supprimer on public.videos;
create policy videos_supprimer on public.videos for delete to authenticated using (auteur_id = auth.uid() or public.est_fondateur());

create or replace function public.proteger_video() returns trigger
language plpgsql security definer set search_path = public as $$
declare pr public.profils;
begin
  if tg_op = 'UPDATE' and current_setting('makciss.compteur', true) = '1' then return new; end if;
  if not public.contexte_serveur() and not public.est_fondateur() then
    if tg_op = 'INSERT' then
      new.statut := 'en_verification'; new.nb_jaime := 0; new.nb_vues := 0;
      if (select count(*) from public.videos where auteur_id = new.auteur_id and cree_le > now() - interval '1 day') >= 10 then
        raise exception 'Limite atteinte : 10 vidéos par jour';
      end if;
    else
      if new.statut = 'publie' and old.statut <> 'publie' then raise exception 'La publication est validée par le fondateur'; end if;
      if (new.titre, new.legende, new.chemin, new.produit_id) is distinct from (old.titre, old.legende, old.chemin, old.produit_id) then new.statut := 'en_verification'; end if;
      new.auteur_id := old.auteur_id; new.nb_jaime := old.nb_jaime; new.nb_vues := old.nb_vues;
    end if;
    if (storage.foldername(new.chemin))[1] is distinct from new.auteur_id::text then raise exception 'Fichier vidéo invalide'; end if;
  end if;
  if new.produit_id is not null and not exists (select 1 from public.produits where id = new.produit_id and vendeur_id = new.auteur_id) then
    raise exception 'Ce produit ne vous appartient pas';
  end if;
  select * into pr from public.profils where id = new.auteur_id;
  new.auteur_affiche := coalesce(nullif(pr.entreprise, ''), pr.nom, '');
  return new;
end $$;
drop trigger if exists proteger_video on public.videos;
create trigger proteger_video before insert or update on public.videos for each row execute function public.proteger_video();
revoke execute on function public.proteger_video() from public, anon, authenticated;

create or replace function public.notif_video() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public.notifier_fondateurs('validation', 'Vidéo MAXIS TV à valider', new.titre, '#prive');
  elsif new.statut is distinct from old.statut and new.statut = 'publie' then
    perform public.notifier(new.auteur_id, 'publicite', 'Votre vidéo est en ligne sur MAXIS TV', new.titre, '#tv');
  elsif new.statut is distinct from old.statut and new.statut = 'retire' then
    perform public.notifier(new.auteur_id, 'publicite', 'Vidéo non publiée', new.titre || ' : elle ne respecte pas les règles du marché.', '#tv');
  end if;
  return new;
end $$;
drop trigger if exists notif_video on public.videos;
create trigger notif_video after insert or update of statut on public.videos for each row execute function public.notif_video();

-- J'aime : un par membre et par vidéo
create table if not exists public.videos_jaime (
  video_id uuid not null references public.videos(id) on delete cascade,
  profil_id uuid not null references public.profils(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (video_id, profil_id)
);
alter table public.videos_jaime enable row level security;
grant select, insert, delete on public.videos_jaime to authenticated;
drop policy if exists jaime_soi on public.videos_jaime;
create policy jaime_soi on public.videos_jaime for all to authenticated using (profil_id = auth.uid()) with check (profil_id = auth.uid());

create or replace function public.compter_jaime() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.videos set nb_jaime = (select count(*) from public.videos_jaime where video_id = coalesce(new.video_id, old.video_id))
    where id = coalesce(new.video_id, old.video_id);
  return null;
end $$;
drop trigger if exists compter_jaime on public.videos_jaime;
create trigger compter_jaime after insert or delete on public.videos_jaime for each row execute function public.compter_jaime();

-- Vues : comptées par la base (anonyme possible), une vidéo publiée seulement
create or replace function public.video_vue(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.videos set nb_vues = nb_vues + 1 where id = p_id and statut = 'publie';
$$;
grant execute on function public.video_vue(uuid) to anon, authenticated;

-- Fichiers : 60 Mo maximum, formats vidéo des téléphones
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 62914560, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "videos lisibles" on storage.objects;
create policy "videos lisibles" on storage.objects for select using (bucket_id = 'videos');
drop policy if exists "membre depose video" on storage.objects;
create policy "membre depose video" on storage.objects for insert to authenticated with check (
  bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));
drop policy if exists "membre supprime video" on storage.objects;
create policy "membre supprime video" on storage.objects for delete to authenticated using (
  bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Journal des décisions
create or replace function public.journal_video() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.statut is distinct from old.statut then
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
    values (auth.uid(), case when auth.uid() is null then 'Système' else 'Fondateur' end, 'Vidéo : changement d’état', new.titre, old.statut::text, new.statut::text);
  end if;
  return new;
end $$;
drop trigger if exists journal_video on public.videos;
create trigger journal_video after update of statut on public.videos for each row when (public.est_fondateur()) execute function public.journal_video();

-- Liens des notifications d'argent (corrige la migration 14)
update public.notifications set lien = '#argent' where lien = 'argent';
update public.notifications set lien = '#prive' where lien = 'prive/argent';

-- Fonctions d'argent recréées avec les bons liens
create or replace function public.facturer_commission() returns trigger
language plpgsql security definer set search_path = public as $$
declare t numeric; b numeric;
begin
  if new.statut = 'livree' and old.statut is distinct from 'livree' then
    select f.commission_pct into t from public.formules f
      where f.code = coalesce((select formule from public.abonnements where vendeur_id = new.vendeur_id), 'gratuit');
    b := new.prix_unitaire * new.quantite;
    insert into public.factures (vendeur_id, type, libelle, commande_id, base, taux, montant, devise)
    values (new.vendeur_id, 'commission', 'Commission sur la vente ' || new.numero, new.id, b, coalesce(t, 5),
            round(b * coalesce(t, 5) / 100, case when new.devise in ('XOF', 'XAF', 'GNF') then 0 else 2 end), new.devise)
    on conflict (commande_id) do nothing;
    perform public.notifier(new.vendeur_id, 'argent', 'Vente livrée : bravo !',
      'Commission MAKCISS : ' || round(b * coalesce(t, 5) / 100, 2) || ' ' || new.devise || '. Vous la réglez depuis « Mon argent ».', '#argent');
  end if;
  return new;
end $$;

create or replace function public.facturer_abonnement(p_vendeur uuid, p_mois date) returns integer
language plpgsql security definer set search_path = public as $$
declare f record; pays text; xof boolean; n integer;
begin
  select fo.* into f from public.abonnements a join public.formules fo on fo.code = a.formule where a.vendeur_id = p_vendeur;
  if f is null or (f.prix_eur = 0 and f.prix_xof = 0) then return 0; end if;
  select p.pays into pays from public.profils p where p.id = p_vendeur;
  xof := coalesce(pays, '') in ('Mali', 'Sénégal', 'Côte d’Ivoire', 'Côte d''Ivoire', 'Burkina Faso', 'Niger', 'Bénin', 'Togo', 'Guinée-Bissau');
  insert into public.factures (vendeur_id, type, libelle, periode, montant, devise)
  values (p_vendeur, 'abonnement', 'Abonnement ' || f.nom || ' — ' || to_char(p_mois, 'MM/YYYY'), date_trunc('month', p_mois)::date,
          case when xof then f.prix_xof else f.prix_eur end, case when xof then 'XOF' else 'EUR' end)
  on conflict (vendeur_id, type, periode) do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.notifier(p_vendeur, 'argent', 'Abonnement ' || f.nom, 'Votre facture du mois est prête dans « Mon argent ».', '#argent'); end if;
  return n;
end $$;

create or replace function public.declarer_paiement(p_ids uuid[], p_reference text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; total text;
begin
  if length(coalesce(trim(p_reference), '')) < 3 then raise exception 'Indiquez la référence du paiement (numéro de transaction ou du reçu)'; end if;
  update public.factures set statut = 'declaree', reference_paiement = left(trim(p_reference), 120), declaree_le = now()
    where id = any(p_ids) and vendeur_id = auth.uid() and statut = 'a_payer';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Aucune facture à déclarer'; end if;
  select string_agg(s || ' ' || devise, ' + ') into total from (select sum(montant) s, devise from public.factures where id = any(p_ids) group by devise) x;
  perform public.notifier_fondateurs('argent', 'Paiement déclaré : ' || total, n || ' facture(s), référence ' || left(trim(p_reference), 60) || '. Vérifiez la réception puis confirmez.', '#prive');
  return n;
end $$;

create or replace function public.confirmer_paiement(p_ids uuid[], p_recu boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  for r in update public.factures set statut = case when p_recu then 'payee' else 'a_payer' end,
             payee_le = case when p_recu then now() end, declaree_le = case when p_recu then declaree_le end
           where id = any(p_ids) and statut = 'declaree' returning vendeur_id, numero loop
    n := n + 1;
    perform public.notifier(r.vendeur_id, 'argent', case when p_recu then 'Paiement reçu, merci' else 'Paiement introuvable' end,
      'Facture ' || r.numero || case when p_recu then ' réglée.' else ' : nous n’avons pas reçu l’argent. Vérifiez la référence.' end, '#argent');
    insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres)
      values (auth.uid(), 'Fondateur', 'Paiement ' || case when p_recu then 'confirmé' else 'rejeté' end, r.numero, 'declaree', case when p_recu then 'payee' else 'a_payer' end);
  end loop;
  return n;
end $$;

create or replace function public.agent_tresorier() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; relances integer := 0; ab integer := 0;
begin
  for r in select vendeur_id from public.abonnements a join public.formules f on f.code = a.formule where f.prix_eur > 0 or f.prix_xof > 0 loop
    ab := ab + public.facturer_abonnement(r.vendeur_id, current_date);
  end loop;
  for r in select f.id, f.vendeur_id, f.numero, f.montant, f.devise from public.factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '7 days'
             and (f.relance_le is null or f.relance_le < now() - interval '7 days') loop
    perform public.notifier(r.vendeur_id, 'argent', 'Facture ' || r.numero || ' en attente',
      'Montant : ' || r.montant || ' ' || r.devise || '. Réglez-la depuis « Mon argent » pour garder votre boutique active.', '#argent');
    update public.factures set relance_le = now() where id = r.id;
    relances := relances + 1;
  end loop;
  for r in select f.vendeur_id, count(*) nb, string_agg(f.montant || ' ' || f.devise, ' + ') du from public.factures f
           where f.statut = 'a_payer' and f.cree_le < now() - interval '30 days' group by f.vendeur_id loop
    n := n + public.alerter('tresorier', 'attention', 'Vendeur en retard de paiement',
      r.nb || ' facture(s) de plus de 30 jours : ' || r.du || '. À toi de décider (rappel, geste, suspension).',
      'profil', r.vendeur_id, 'retard-' || r.vendeur_id || '-' || to_char(now(), 'IYYY-IW'));
  end loop;
  for r in select count(*) nb from public.factures where statut = 'declaree' and declaree_le < now() - interval '48 hours' having count(*) > 0 loop
    n := n + public.alerter('tresorier', 'attention', r.nb || ' paiement(s) déclaré(s) à vérifier',
      'Des vendeurs disent avoir payé il y a plus de 48 h. Confirme ou rejette dans Privé > Argent.', null, null, 'declares-' || to_char(now(), 'YYYYMMDD'));
  end loop;
  perform public.agent_passage('tresorier', ab || ' abonnement(s) facturé(s), ' || relances || ' relance(s), ' || n || ' alerte(s)');
  return n;
end $$;

-- Correctif (trouvé par le test 31) : la protection bloquait aussi le vrai compteur.
-- Les compteurs passent par un drapeau posé seulement par les fonctions de la base.
create or replace function public.compter_jaime() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('makciss.compteur', '1', true);
  update public.videos set nb_jaime = (select count(*) from public.videos_jaime where video_id = coalesce(new.video_id, old.video_id))
    where id = coalesce(new.video_id, old.video_id);
  perform set_config('makciss.compteur', '', true);
  return null;
end $$;
create or replace function public.video_vue(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('makciss.compteur', '1', true);
  update public.videos set nb_vues = nb_vues + 1 where id = p_id and statut = 'publie';
  perform set_config('makciss.compteur', '', true);
end $$;
grant execute on function public.video_vue(uuid) to anon, authenticated;
