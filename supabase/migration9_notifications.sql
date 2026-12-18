-- ============ Migration 9 : notifications réelles ============
-- Chaque événement important crée une notification pour la bonne personne.
-- Elle apparaît dans la cloche de l'application (temps réel) ET part sur le téléphone (Web Push),
-- même application fermée, si la personne a accepté les notifications.

create extension if not exists pg_net;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid not null references public.profils(id) on delete cascade,
  type text not null,
  titre text not null,
  corps text not null default '',
  lien text not null default '',
  lu boolean not null default false,
  cree_le timestamptz not null default now()
);
create index on public.notifications (profil_id, lu, cree_le desc);
alter table public.notifications enable row level security;
grant select, update on public.notifications to authenticated;
create policy "mes notifications" on public.notifications for select to authenticated using (profil_id = auth.uid());
create policy "marquer lue" on public.notifications for update to authenticated using (profil_id = auth.uid()) with check (profil_id = auth.uid());
alter publication supabase_realtime add table public.notifications;

-- Abonnements des appareils (téléphone, ordinateur) aux notifications.
create table public.push_abonnements (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid not null references public.profils(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  appareil text,
  cree_le timestamptz not null default now()
);
alter table public.push_abonnements enable row level security;
grant select, insert, delete on public.push_abonnements to authenticated;
create policy "mes appareils" on public.push_abonnements for select to authenticated using (profil_id = auth.uid());
create policy "ajouter appareil" on public.push_abonnements for insert to authenticated with check (profil_id = auth.uid());
create policy "retirer appareil" on public.push_abonnements for delete to authenticated using (profil_id = auth.uid());

-- Réglages secrets du serveur : aucune politique, aucun droit → illisible depuis l'application.
create table public.prive_config (cle text primary key, valeur text not null);
alter table public.prive_config enable row level security;
revoke all on public.prive_config from anon, authenticated;

-- ---------- Créer une notification ----------
create or replace function public.notifier(p_profil uuid, p_type text, p_titre text, p_corps text, p_lien text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (profil_id, type, titre, corps, lien)
  select p_profil, p_type, left(p_titre, 120), left(coalesce(p_corps, ''), 240), coalesce(p_lien, '')
  where p_profil is not null;
$$;
create or replace function public.notifier_fondateurs(p_type text, p_titre text, p_corps text, p_lien text)
returns void language sql security definer set search_path = public as $$
  select public.notifier(id, p_type, p_titre, p_corps, p_lien) from public.profils where role = 'fondateur' and statut = 'actif';
$$;

-- ---------- Envoi sur les appareils ----------
create or replace function public.pousser_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  select valeur into s from public.prive_config where cle = 'push_secret';
  if s is not null and exists (select 1 from public.push_abonnements where profil_id = new.profil_id) then
    perform net.http_post(
      url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/envoyer-push',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', s),
      timeout_milliseconds := 10000);
  end if;
  return new;
end $$;
create trigger pousser after insert on public.notifications for each row execute function public.pousser_notification();

-- ---------- Événements ----------
create or replace function public.notif_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare qui text; apercu text; r record;
begin
  select coalesce(nullif(entreprise, ''), nom, 'Quelqu’un') into qui from public.profils where id = new.auteur_id;
  if new.auteur_id is null then qui := 'Assistant MAKCISS'; end if;
  apercu := case new.type when 'photo' then '📷 Photo' when 'document' then '📄 Document' when 'vocal' then '🎤 Message vocal'
                          when 'appel' then '📞 ' || new.contenu else left(new.contenu, 120) end;
  for r in select profil_id from public.participants where conversation_id = new.conversation_id and profil_id is distinct from new.auteur_id loop
    perform public.notifier(r.profil_id, 'message', 'Message de ' || qui, apercu, '#conversation/' || new.conversation_id);
  end loop;
  return new;
end $$;
create trigger notif_message after insert on public.messages for each row execute function public.notif_message();

create or replace function public.notif_commande() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  select titre into t from public.produits where id = new.produit_id;
  if tg_op = 'INSERT' then
    perform public.notifier(new.vendeur_id, 'commande', 'Nouvelle commande ' || new.numero, new.quantite || ' × ' || t, '#commandes');
    perform public.notifier_fondateurs('commande', 'Commande ' || new.numero, new.quantite || ' × ' || t, '#commandes');
    return new;
  end if;
  if new.statut is distinct from old.statut then
    perform public.notifier(new.client_id, 'commande', 'Commande ' || new.numero || ' : ' ||
      case new.statut when 'acceptee' then 'acceptée par le vendeur' when 'refusee' then 'refusée' when 'en_livraison' then 'en route'
                      when 'livree' then 'livrée' when 'annulee' then 'annulée' else new.statut::text end, t, '#commandes');
    if new.statut = 'annulee' then perform public.notifier(new.vendeur_id, 'commande', 'Commande ' || new.numero || ' annulée par le client', t, '#commandes'); end if;
    if new.statut = 'livree' then perform public.notifier(new.vendeur_id, 'commande', 'Commande ' || new.numero || ' livrée', t, '#commandes'); end if;
  end if;
  if new.livreur_id is distinct from old.livreur_id and new.livreur_id is not null then
    perform public.notifier(new.livreur_id, 'livraison', 'Nouvelle livraison ' || new.numero, t || ' · ' || left(new.adresse_livraison, 80), '#commandes');
  end if;
  return new;
end $$;
create trigger notif_commande after insert or update on public.commandes for each row execute function public.notif_commande();

create or replace function public.notif_produit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or (new.statut = 'en_verification' and old.statut is distinct from 'en_verification') then
    perform public.notifier_fondateurs('validation', 'Produit à valider', new.titre || ' · ' || new.vendeur_affiche, '#prive');
  end if;
  if tg_op = 'UPDATE' and new.statut is distinct from old.statut and new.statut in ('publie', 'retire') then
    perform public.notifier(new.vendeur_id, 'produit', case new.statut when 'publie' then 'Votre produit est publié' else 'Votre produit a été retiré' end, new.titre, '#vendre');
  end if;
  return new;
end $$;
create trigger notif_produit after insert or update of statut on public.produits for each row execute function public.notif_produit();

create or replace function public.notif_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notifier_fondateurs('identite', 'Pièce d’identité à contrôler', new.pays || ' · ' || new.nom_document, '#prive');
  elsif new.statut is distinct from old.statut and new.statut in ('validee', 'refusee') then
    perform public.notifier(new.profil_id, 'identite', case when new.statut = 'validee' then 'Identité validée : votre compte est ouvert' else 'Pièce refusée' end,
      case when new.statut = 'validee' then 'Vous pouvez maintenant acheter, vendre ou livrer.' else coalesce(new.motif, '') || ' Vous pouvez recommencer.' end, '#catalogue');
  end if;
  return new;
end $$;
create trigger notif_verification after insert or update on public.verifications for each row execute function public.notif_verification();

create or replace function public.notif_annonce() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public.notifier_fondateurs('validation', 'Publicité à valider', new.titre, '#prive');
  elsif new.statut is distinct from old.statut and new.statut = 'publie' then
    perform public.notifier(new.vendeur_id, 'publicite', 'Votre publicité est en ligne pour 30 jours', new.titre, '#vendre');
  end if;
  return new;
end $$;
create trigger notif_annonce after insert or update of statut on public.annonces for each row execute function public.notif_annonce();

create or replace function public.notif_signalement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notifier_fondateurs('signalement', '⚠ Signalement : ' || new.motif, left(new.details, 160), '#prive');
  return new;
end $$;
create trigger notif_signalement after insert on public.signalements for each row execute function public.notif_signalement();

create or replace function public.notif_alerte() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.gravite in ('urgent', 'attention') then
    perform public.notifier_fondateurs('alerte', (case when new.gravite = 'urgent' then '🚨 ' else '⚠ ' end) || new.titre, left(new.detail, 160), '#prive');
  end if;
  return new;
end $$;
create trigger notif_alerte after insert on public.prive_alertes for each row execute function public.notif_alerte();

-- Nettoyage : les notifications lues de plus de 60 jours sont effacées.
select cron.schedule('nettoyer-notifications', '17 3 * * *', $$delete from public.notifications where lu and cree_le < now() - interval '60 days'$$);

revoke execute on function public.notifier(uuid, text, text, text, text), public.notifier_fondateurs(text, text, text, text),
  public.pousser_notification(), public.notif_message(), public.notif_commande(), public.notif_produit(), public.notif_verification(),
  public.notif_annonce(), public.notif_signalement(), public.notif_alerte() from public, anon, authenticated;
