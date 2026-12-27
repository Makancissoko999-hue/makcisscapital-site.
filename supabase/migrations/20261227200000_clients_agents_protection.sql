-- 1. Mes clients : chacun a ses fiches, personne ne lit celles des autres (le fondateur non plus)
create table if not exists public.clients_fiches (
  id uuid primary key default gen_random_uuid(),
  proprietaire_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  profil_id uuid references public.profils(id) on delete set null,
  nom text not null check (length(trim(nom)) between 1 and 80),
  genre text not null default 'client' check (genre in ('client', 'fournisseur', 'partenaire', 'livreur', 'autre')),
  suivi text not null default 'nouveau' check (suivi in ('nouveau', 'regulier', 'important', 'a_surveiller')),
  telephone text check (length(telephone) <= 30),
  email text check (length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  adresse text check (length(adresse) <= 200),
  ville text check (length(ville) <= 80),
  pays text check (length(pays) <= 60),
  source text not null default 'autre' check (source in ('makciss', 'whatsapp', 'telephone', 'boutique', 'reseaux', 'recommande', 'autre')),
  note text check (length(note) <= 2000),
  archive_le timestamptz,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create unique index if not exists clients_fiches_membre on public.clients_fiches (proprietaire_id, profil_id) where profil_id is not null;
create index if not exists clients_fiches_nom on public.clients_fiches (proprietaire_id, nom);
create index if not exists clients_fiches_profil on public.clients_fiches (profil_id) where profil_id is not null;
alter table public.clients_fiches enable row level security;
revoke all on public.clients_fiches from anon, public;
grant select, insert, update, delete on public.clients_fiches to authenticated;
-- Le compte du fondateur demande en plus la double protection
create policy clients_a_moi on public.clients_fiches for all to authenticated
  using (proprietaire_id = (select auth.uid()) and (select public.moi_libre()) and ((select public.mon_role())::text <> 'fondateur' or (select public.est_fondateur())))
  with check (proprietaire_id = (select auth.uid()) and (select public.moi_libre()) and ((select public.mon_role())::text <> 'fondateur' or (select public.est_fondateur())));

create or replace function public.clients_fiche_propre() returns trigger language plpgsql set search_path to 'public' as $f$ begin
  new.modifie_le := now(); new.nom := trim(new.nom); new.telephone := nullif(trim(new.telephone), ''); new.email := nullif(lower(trim(new.email)), '');
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.profil_id is not null and not est_fondateur() then new.profil_id := null; end if;
      if (select count(*) from clients_fiches where proprietaire_id = new.proprietaire_id) >= 5000 then raise exception 'Vous avez déjà 5000 fiches. Effacez les anciennes.'; end if;
    else new.proprietaire_id := old.proprietaire_id; new.profil_id := old.profil_id; new.cree_le := old.cree_le; end if;
  end if;
  return new; end $f$;
drop trigger if exists clients_fiche_propre on public.clients_fiches;
create trigger clients_fiche_propre before insert or update on public.clients_fiches for each row execute function public.clients_fiche_propre();

-- 2. Les comptes avec chaque client : « on me doit » (credit) existait déjà, « je dois » (dette) arrive
alter table public.carnet add column if not exists client_id uuid references public.clients_fiches(id) on delete set null;
create index if not exists carnet_client on public.carnet (client_id) where client_id is not null;
do $d$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.carnet'::regclass and pg_get_constraintdef(oid) like '%genre%' loop execute format('alter table public.carnet drop constraint %I', c); end loop;
  alter table public.carnet add constraint carnet_genre_check check (genre in ('vente', 'depense', 'credit', 'dette'));
end $d$;
create or replace function public.carnet_client_a_moi() returns trigger language plpgsql set search_path to 'public' as $f$ begin
  if new.client_id is not null and not exists (select 1 from clients_fiches f where f.id = new.client_id and f.proprietaire_id = new.profil_id) then raise exception 'Client introuvable'; end if;
  return new; end $f$;
drop trigger if exists carnet_client_a_moi on public.carnet;
create trigger carnet_client_a_moi before insert or update of client_id, profil_id on public.carnet for each row execute function public.carnet_client_a_moi();

create or replace function public.carnet_verser(p_id uuid, p_montant numeric) returns numeric language plpgsql security definer set search_path to 'public' as $f$
declare c carnet; v numeric := round(p_montant, 2); begin
  select * into c from carnet where id = p_id and profil_id = auth.uid() and genre in ('credit', 'dette') and regle_le is null for update; if not found then raise exception 'Dette introuvable'; end if;
  if v is null or v <= 0 or v > c.montant - c.verse then raise exception 'Écrivez un montant entre 1 et ce qui reste'; end if;
  if v = c.montant - c.verse then update carnet set regle_le = now() where id = c.id; return 0; end if;
  update carnet set verse = verse + v where id = c.id;
  insert into carnet (profil_id, genre, montant, devise, libelle, client_id) values (c.profil_id, case c.genre when 'credit' then 'vente' else 'depense' end, v, c.devise, left(case c.genre when 'credit' then 'Versement de ' else 'Versement à ' end || coalesce(c.libelle, 'client'), 120), c.client_id);
  return c.montant - c.verse - v; end $f$;

-- Les acheteurs du marché deviennent des fiches. Un vendeur ne reçoit que ceux dont il a accepté la commande.
create or replace function public.clients_importer() returns integer language plpgsql security definer set search_path to 'public' as $f$
declare n int; m int := 0; moi uuid := auth.uid(); begin
  if moi is null or not moi_libre() then raise exception 'Connectez-vous'; end if;
  if mon_role()::text = 'fondateur' and not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  insert into clients_fiches (proprietaire_id, profil_id, nom, telephone, adresse, ville, pays, source, suivi)
    select distinct on (c.client_id) moi, c.client_id, left(coalesce(nullif(trim(p.entreprise), ''), nullif(trim(p.nom), ''), 'Sans nom'), 80), left(c.telephone_livraison, 30), left(c.adresse_livraison, 200), left(p.ville, 80), left(p.pays, 60), 'makciss', 'nouveau'
    from commandes c join profils p on p.id = c.client_id where c.vendeur_id = moi and c.statut::text in ('acceptee', 'en_livraison', 'livree') order by c.client_id, c.cree_le desc
    on conflict (proprietaire_id, profil_id) where profil_id is not null do nothing;
  get diagnostics n = row_count;
  if est_fondateur() then
    insert into clients_fiches (proprietaire_id, nom, telephone, email, adresse, pays, source)
      select distinct on (coalesce(lower(r.email), r.telephone)) moi, left(trim(r.nom), 80), left(r.telephone, 30), case when r.email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then left(r.email, 120) end, left(r.adresse, 200), left(r.pays, 60), 'makciss'
      from reservations r where length(trim(coalesce(r.nom, ''))) > 0 and coalesce(r.email, r.telephone) is not null and (r.vendeur_id is null or r.vendeur_id = moi)
        and not exists (select 1 from clients_fiches f where f.proprietaire_id = moi and (f.email = lower(r.email) or (length(r.telephone) > 7 and f.telephone = left(trim(r.telephone), 30))))
      order by coalesce(lower(r.email), r.telephone), r.cree_le desc;
    get diagnostics m = row_count;
  end if;
  return n + m; end $f$;
revoke all on function public.clients_importer() from public, anon; grant execute on function public.clients_importer() to authenticated;

-- Un compte effacé emporte ses fiches, et son lien disparaît des fiches des autres
create or replace function public.clients_apres_effacement() returns trigger language plpgsql security definer set search_path to 'public' as $f$ begin
  if new.efface_le is not null and old.efface_le is null then
    delete from clients_fiches where proprietaire_id = new.profil_id;
    update clients_fiches set profil_id = null, nom = 'Compte supprimé', telephone = null, email = null, adresse = null, ville = null, note = null where profil_id = new.profil_id;
  end if; return new; end $f$;
revoke all on function public.clients_apres_effacement() from public, anon, authenticated;
drop trigger if exists clients_apres_effacement on public.demandes_suppression;
create trigger clients_apres_effacement after update of efface_le on public.demandes_suppression for each row execute function public.clients_apres_effacement();

-- 3. Le dossier complet d'un membre, pour le fondateur seul. Chaque ouverture est notée.
create or replace function public.membre_dossier(p_profil uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare f jsonb; x jsonb; begin
  f := personne_fiche(p_profil); -- refuse toute autre personne que le fondateur
  if not exists (select 1 from prive_journal where acteur = auth.uid() and action = 'Dossier ouvert' and cible like '%(' || p_profil || ')' and quand > now() - interval '1 hour') then
    insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Dossier ouvert', (f->>'nom') || ' (' || p_profil || ')'); end if;
  select jsonb_build_object('personne', p.nom, 'entreprise', p.entreprise, 'telephone', p.telephone, 'ville', p.ville, 'photo', p.photo, 'email_confirme', u.email_confirmed_at is not null, 'par', u.raw_app_meta_data->>'provider', 'derniere', u.last_sign_in_at,
    'invite_par', (select coalesce(nullif(q.entreprise, ''), q.nom) from profils q where q.id = p.invite_par), 'identite', (select v.statut from verifications v where v.profil_id = p.id order by v.cree_le desc limit 1),
    'doit', (select coalesce(jsonb_agg(jsonb_build_object('montant', s, 'devise', d)), '[]') from (select sum(montant) s, devise d from factures where vendeur_id = p.id and statut in ('a_payer', 'declaree') group by devise) z),
    'achete', (select coalesce(jsonb_agg(jsonb_build_object('montant', s, 'devise', d)), '[]') from (select sum(quantite * prix_unitaire) s, devise d from commandes where client_id = p.id and statut::text in ('acceptee', 'en_livraison', 'livree') group by devise) z),
    'vendu', (select coalesce(jsonb_agg(jsonb_build_object('montant', s, 'devise', d)), '[]') from (select sum(quantite * prix_unitaire) s, devise d from commandes where vendeur_id = p.id and statut::text in ('acceptee', 'en_livraison', 'livree') group by devise) z),
    'fiche', (select c.id from clients_fiches c where c.proprietaire_id = auth.uid() and c.profil_id = p.id)) into x
    from profils p left join auth.users u on u.id = p.id where p.id = p_profil;
  return f || x; end $f$;
revoke all on function public.membre_dossier(uuid) from public, anon; grant execute on function public.membre_dossier(uuid) to authenticated;

-- 4. Les agents : l'état réel de chacun, lu dans son dernier passage et dans l'horloge de la base
create or replace function public.agents_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (with r as (select d.jobid, max(d.start_time) filter (where d.status = 'succeeded') bon from cron.job_run_details d group by 1),
    b as (select a.nom, a.statut, a.resultat, a.dernier_passage p, q.mission, q.frequence f, q.lieu, i.id, i.niveau, i.statut etat_ia, i.cle, j.jobid, j.active, r.bon,
      case when q.frequence ~ 'minute|permanence' then interval '2 hours' when q.frequence ~ 'journée' then interval '16 hours' when q.frequence ~ '^toutes les heures|chaque heure|par heure' then interval '4 hours'
        when q.frequence ~ 'toutes les \d+ heures' then make_interval(hours => 2 * substring(q.frequence from '(\d+) heures')::int + 2) when q.frequence ~ 'semaine|lundi' then interval '9 days' else interval '50 hours' end marge
      from prive_agents a left join prive_postes q on q.nom = a.nom left join agents_ia i on i.cle = 'poste:' || q.code left join cron.job j on j.jobname = poste_tache(q.code) left join r on r.jobid = j.jobid)
    select jsonb_build_object('arret', agents_arretes(), 'le', now(), 'agents', coalesce(jsonb_agg(jsonb_build_object('nom', b.nom, 'mission', b.mission, 'resultat', b.resultat, 'passage', b.p, 'frequence', b.f, 'id', b.id,
      'pause', b.id is not null and b.niveau = 3 and b.jobid is not null and b.cle not in ('poste:sentinelle', 'poste:encaisseur', 'poste:organisation', 'poste:bouclier', 'poste:gardien', 'poste:surveillant'),
      'etat', case when b.active is false or b.etat_ia = 'suspendu' then 'arrete' when b.statut <> 'ok' then 'probleme' when greatest(b.p, b.bon) < now() - b.marge then case when agents_arretes() then 'arrete' else 'probleme' end
        when b.p > now() - interval '15 minutes' then 'travaille' when b.p > now() - interval '24 hours' then 'fini' else 'attend' end,
      'retard', b.statut = 'ok' and greatest(b.p, b.bon) < now() - b.marge) order by b.nom), '[]')) from b); end $f$;
revoke all on function public.agents_tableau() from public, anon; grant execute on function public.agents_tableau() to authenticated;

-- 5. Protection des données : ce qui est fermé, qui a regardé, et une sauvegarde sous mot de passe
create or replace function public.protection_tableau() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('controles', (bouclier_tableau()->'controles') || jsonb_build_array(
      jsonb_build_object('t', 'Sans compte, personne ne lit les clients, les commandes ni les messages', 'ok', not exists (select 1 from unnest(array['profils', 'commandes', 'reservations', 'messages', 'carnet', 'clients_fiches', 'verifications', 'factures', 'prive_contacts']) t where has_table_privilege('anon', 'public.' || t, 'select')), 'poids', 0),
      jsonb_build_object('t', 'Des pièges coupent ceux qui cherchent la liste des membres', 'ok', to_regprocedure('public.get_all_users()') is not null and to_regprocedure('public.exec_sql(text)') is not null, 'poids', 0)),
    'membres', (select count(*) from profils), 'doubles', (select count(distinct f.user_id) from auth.mfa_factors f where f.status = 'verified'),
    'tables', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity), 'attaques', personnes_connexions()->'attaques',
    'mes_connexions', (select count(*) from auth.sessions where user_id = auth.uid()),
    'acces', (select coalesce(jsonb_agg(jsonb_build_object('action', z.action, 'cible', regexp_replace(coalesce(z.cible, ''), ' \([0-9a-f-]{36}\)$', ''), 'le', z.quand) order by z.quand desc), '[]') from (select * from prive_journal where action in ('Dossier ouvert', 'Sauvegarde téléchargée', 'Personne déconnectée', 'Personne limitée', 'Personne bannie', 'Limite levée') order by quand desc limit 20) z)); end $f$;
revoke all on function public.protection_tableau() from public, anon; grant execute on function public.protection_tableau() to authenticated;

create or replace function public.sauvegarde_ouvrir(p_mdp text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v text; begin
  v := verrou_ouvrir(p_mdp); if v <> 'ok' then return jsonb_build_object('etat', v); end if;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Sauvegarde téléchargée', 'Toutes les données');
  return jsonb_build_object('etat', 'ok', 'donnees', sauvegarde_fondateur() || jsonb_build_object('mes_clients', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from clients_fiches c where c.proprietaire_id = auth.uid()), 'mon_carnet', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from carnet c where c.profil_id = auth.uid()))); end $f$;
revoke all on function public.sauvegarde_ouvrir(text) from public, anon; grant execute on function public.sauvegarde_ouvrir(text) to authenticated;
