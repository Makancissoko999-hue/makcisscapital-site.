-- ============ Migration 11 : sécurité renforcée ============

-- ---------- 1. Freins anti-abus (robots, spam, attaques) ----------
-- Arguments : colonne de l'auteur, colonne de date, maximum, durée.
create or replace function public.freiner() returns trigger
language plpgsql security definer set search_path = public as $$
declare qui uuid; n integer; maxi integer := tg_argv[2]::integer; duree interval := tg_argv[3]::interval;
begin
  if public.contexte_serveur() or pg_trigger_depth() > 1 then return new; end if;
  qui := auth.uid();
  if qui is null then return new; end if;
  execute format('select count(*) from %I.%I where %I = $1 and %I > now() - $2', tg_table_schema, tg_table_name, tg_argv[0], tg_argv[1])
    into n using qui, duree;
  if n >= maxi then
    raise exception 'Trop d’actions en peu de temps. Réessayez plus tard.' using errcode = 'P0429';
  end if;
  return new;
end $$;
revoke execute on function public.freiner() from public, anon, authenticated;
create trigger freiner before insert on public.messages for each row execute function public.freiner('auteur_id', 'envoye_le', '30', '1 minute');
create trigger freiner before insert on public.produits for each row execute function public.freiner('vendeur_id', 'cree_le', '30', '1 day');
create trigger freiner before insert on public.commandes for each row execute function public.freiner('client_id', 'cree_le', '20', '1 hour');
create trigger freiner before insert on public.signalements for each row execute function public.freiner('auteur_id', 'cree_le', '10', '1 day');
create trigger freiner before insert on public.verifications for each row execute function public.freiner('profil_id', 'cree_le', '5', '1 day');
create trigger freiner before insert on public.annonces for each row execute function public.freiner('vendeur_id', 'cree_le', '5', '1 day');
create trigger freiner before insert on public.push_abonnements for each row execute function public.freiner('profil_id', 'cree_le', '10', '1 day');

-- ---------- 2. Double protection du fondateur ----------
-- Dès que le fondateur a activé un code à 6 chiffres (application d'authentification),
-- ses pouvoirs ne marchent QUE si la session a été confirmée avec ce code (niveau aal2).
-- Un mot de passe volé ne suffit plus pour ouvrir l'espace privé.
create or replace function public.est_fondateur() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profils where id = auth.uid() and role = 'fondateur' and statut = 'actif')
     and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
          or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'));
$$;

-- ---------- 3. Journal des actions sensibles ----------
-- Personne ne peut le modifier ni l'effacer depuis l'application (aucun droit d'écriture, même pour le fondateur).
create table public.prive_journal (
  id bigint generated always as identity primary key,
  quand timestamptz not null default now(),
  acteur uuid,
  acteur_nom text,
  action text not null,
  cible text not null,
  avant text,
  apres text
);
create index on public.prive_journal (quand desc);
alter table public.prive_journal enable row level security;
revoke all on public.prive_journal from anon, authenticated;
grant select on public.prive_journal to authenticated;
create policy "fondateur lit journal" on public.prive_journal for select to authenticated using (public.est_fondateur());

create or replace function public.journaliser() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid := auth.uid(); qui_nom text; ac text; ci text; av text; ap text;
begin
  select coalesce(nullif(p.entreprise, ''), p.nom) into qui_nom from public.profils p where p.id = a;
  if a is null then qui_nom := 'Système'; end if;
  case tg_table_name
    when 'profils' then
      if (new.role, new.statut) is not distinct from (old.role, old.statut) then return new; end if;
      ac := 'Compte modifié'; ci := coalesce(nullif(new.entreprise, ''), new.nom) || ' (' || new.id || ')';
      av := old.role || ' / ' || old.statut; ap := new.role || ' / ' || new.statut;
    when 'produits' then
      if new.statut is not distinct from old.statut then return new; end if;
      ac := 'Produit : changement d’état'; ci := new.titre; av := old.statut::text; ap := new.statut::text;
    when 'annonces' then
      if new.statut is not distinct from old.statut then return new; end if;
      ac := 'Publicité : changement d’état'; ci := new.titre; av := old.statut::text; ap := new.statut::text;
    when 'verifications' then
      if new.statut is not distinct from old.statut then return new; end if;
      ac := 'Identité : décision'; ci := new.nom_document || ', ' || new.pays; av := old.statut::text; ap := new.statut::text || coalesce(' — ' || new.motif, '');
    when 'commandes' then
      if new.livreur_id is not distinct from old.livreur_id then return new; end if;
      ac := 'Commande : livreur attribué'; ci := new.numero; av := coalesce(old.livreur_id::text, 'aucun'); ap := new.livreur_id::text;
    when 'prive_cles_agents' then
      if tg_op = 'INSERT' then ac := 'Clé agent créée'; ci := new.nom; ap := 'active';
      elsif new.revoquee and not old.revoquee then ac := 'Clé agent révoquée'; ci := new.nom; av := 'active'; ap := 'révoquée';
      else return new; end if;
    when 'signalements' then
      if new.statut is not distinct from old.statut then return new; end if;
      ac := 'Signalement traité'; ci := new.motif; av := old.statut; ap := new.statut;
    else return new;
  end case;
  insert into public.prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (a, qui_nom, ac, ci, av, ap);
  return new;
end $$;
revoke execute on function public.journaliser() from public, anon, authenticated;
create trigger journal after update on public.profils for each row execute function public.journaliser();
create trigger journal after update of statut on public.produits for each row execute function public.journaliser();
create trigger journal after update of statut on public.annonces for each row execute function public.journaliser();
create trigger journal after update of statut on public.verifications for each row execute function public.journaliser();
create trigger journal after update of livreur_id on public.commandes for each row execute function public.journaliser();
create trigger journal after insert or update on public.prive_cles_agents for each row execute function public.journaliser();
create trigger journal after update of statut on public.signalements for each row execute function public.journaliser();

-- ---------- 4. Orchestrateur et Gouverneur ----------
insert into public.prive_postes (code, nom, poste, mission, interdits, lieu, frequence, ordre) values
('orchestrateur', 'Orchestrateur', 'Commandement des agents',
 'Vérifie toutes les 15 minutes que chaque agent a bien fait sa mission à l’heure, et donne l’alerte si un agent est en panne ou en retard.',
 array['Donner des ordres hors de sa liste', 'Modifier un agent', 'Agir à la place d’un agent'], 'base', 'toutes les 15 minutes', 0),
('gouverneur', 'Gouverneur', 'Lois du système',
 'Les règles écrites dans la base ont toujours le dernier mot, avant toute IA : qui voit quoi, qui peut faire quoi, freins anti-abus, journal. L’Orchestrateur compte ici les règles actives.',
 array['Être modifié par une IA', 'Être contourné par un agent'], 'base', 'en permanence', 0);

create or replace function public.agent_orchestrateur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; regles integer; attendu interval;
begin
  for r in select p.code, p.nom, a.dernier_passage from public.prive_postes p left join public.prive_agents a on a.nom = p.nom
           where p.lieu = 'base' and p.code not in ('orchestrateur', 'gouverneur') loop
    attendu := case r.code when 'controleur' then interval '1 hour' when 'sentinelle' then interval '2 hours' when 'suivi' then interval '2 hours'
                            when 'annonceur' then interval '4 hours' when 'analyste' then interval '8 days' else interval '1 day' end;
    if r.dernier_passage is null or r.dernier_passage < now() - attendu then
      n := n + public.alerter('orchestrateur', 'urgent', 'Agent ' || r.nom || ' en retard',
        'Dernier passage : ' || coalesce(to_char(r.dernier_passage at time zone 'Europe/Madrid', 'DD/MM HH24:MI'), 'jamais') || '. Il aurait dû passer depuis.',
        null, null, 'retard-' || r.code || '-' || to_char(now(), 'YYYYMMDDHH24'));
    end if;
  end loop;
  for r in select j.jobname, count(*) nb from cron.job_run_details d join cron.job j on j.jobid = d.jobid
           where d.status = 'failed' and d.start_time > now() - interval '1 hour' group by j.jobname loop
    n := n + public.alerter('orchestrateur', 'urgent', 'Échec de ' || r.jobname, r.nb || ' échec(s) dans la dernière heure.', null, null,
      'echec-' || r.jobname || '-' || to_char(now(), 'YYYYMMDDHH24'));
  end loop;
  select (select count(*) from pg_policies where schemaname in ('public', 'storage'))
       + (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace s on s.oid = c.relnamespace
          where s.nspname = 'public' and not t.tgisinternal) into regles;
  perform public.agent_passage('gouverneur', regles || ' règles actives (accès, contrôles, freins, journal)');
  perform public.agent_passage('orchestrateur', case when n = 0 then 'Tous les agents sont à l’heure' else n || ' problème(s) signalé(s)' end);
  return n;
end $$;
revoke execute on function public.agent_orchestrateur() from public, anon, authenticated;
select cron.schedule('agent-orchestrateur', '*/15 * * * *', 'select public.agent_orchestrateur()');

-- pg_net déplacé dans le schéma extensions (recommandation Supabase)
drop extension if exists pg_net;
create extension pg_net with schema extensions;
