-- P0.2 : registre des envois. Un email est réservé AVANT de partir ; la même réservation ne peut pas être prise deux fois.
create table if not exists public.envois (cle text primary key, genre text not null, email text not null, etat text not null default 'reserve' check (etat in ('reserve','parti','echec')), premier_le timestamptz not null default now(), reserve_le timestamptz not null default now(), parti_le timestamptz, essais int not null default 1, erreur text);
create index if not exists envois_email on public.envois (email, premier_le desc);
alter table public.envois enable row level security; revoke all on public.envois from anon, authenticated;
insert into public.envois (cle, genre, email, etat, premier_le, parti_le) select 'inv-' || id, 'invitation', lower(email_envoye), 'parti', envoye_auto_le, envoye_auto_le from affaires where envoye_auto_le is not null and email_envoye is not null on conflict do nothing;
insert into public.envois (cle, genre, email, etat, premier_le, parti_le) select 'par-' || id, 'partenaire', lower(email), 'parti', envoye_le, envoye_le from prospects_partenaires where canal = 'email' and envoye_le is not null and email is not null on conflict do nothing;
create or replace function public.agents_arretes() returns boolean language sql stable security definer set search_path to 'public' as $f$ select coalesce((select valeur from prive_config where cle = 'arret_urgence'), 'non') = 'oui' $f$;
create or replace function public.agents_autorises() returns boolean language sql stable security definer set search_path to 'public' as $f$ select not agents_arretes() $f$;
create or replace function public.envoi_libre(p_cle text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select not exists (select 1 from envois e where e.cle = p_cle and (e.etat = 'parti' or e.essais >= 5 or (e.etat = 'reserve' and (e.reserve_le > now() - interval '10 minutes' or e.premier_le < now() - interval '23 hours')))) $f$;
create or replace function public.reserver_envoi(p_cle text, p_genre text, p_email text) returns text language plpgsql security definer set search_path to 'public' as $f$
declare e envois; m text := lower(trim(p_email)); begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  perform pg_advisory_xact_lock(778102);
  if agents_arretes() then return 'arret'; end if;
  select * into e from envois where cle = p_cle for update;
  if e.cle is not null then
    if not envoi_libre(p_cle) then return 'pris'; end if;
    update envois set etat = 'reserve', reserve_le = now(), essais = essais + 1, premier_le = case when e.etat = 'echec' then now() else premier_le end where cle = p_cle; return 'ok'; end if;
  if p_genre in ('invitation','partenaire') and exists (select 1 from envois x where x.email = m and x.genre in ('invitation','partenaire') and x.etat <> 'echec' and x.premier_le > now() - interval '30 days') then
    insert into envois (cle, genre, email, etat, essais, erreur) values (p_cle, p_genre, m, 'echec', 5, 'Adresse déjà contactée depuis moins de 30 jours'); return 'doublon'; end if;
  if p_genre <> 'resume' and emails_place() - (select count(*) from envois where etat = 'reserve' and reserve_le > now() - interval '24 hours') <= 0 then return 'plafond'; end if;
  insert into envois (cle, genre, email) values (p_cle, p_genre, m); return 'ok'; end $f$;
-- L'email parti et le dossier sont notés ensemble, ou pas du tout
create or replace function public.envoi_parti(p_cle text, p_ids text[] default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare e envois; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  update envois set etat = 'parti', parti_le = now(), erreur = null where cle = p_cle and etat = 'reserve' returning * into e; if e.cle is null then return; end if;
  case e.genre when 'invitation' then perform marquer_invitation_envoyee(substr(p_cle, 5)::uuid, e.email); when 'relance' then perform marquer_relance_envoyee(substr(p_cle, 5)::uuid); when 'partenaire' then perform marquer_prospect_envoye(substr(p_cle, 5)::uuid);
    when 'confirmation' then perform radar_courrier_parti(substr(p_cle, 5, 36)::uuid, 'confirmation', p_ids); when 'alerte' then perform radar_courrier_parti(substr(p_cle, 5, 36)::uuid, 'alerte', p_ids); else null; end case; end $f$;
-- Refus certain : on pourra réessayer. Panne du service (p_compte = false) : la réservation est rendue. Réponse inconnue : ne rien appeler, l'email reste bloqué.
create or replace function public.envoi_rate(p_cle text, p_erreur text, p_compte boolean default true) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if p_compte then update envois set etat = 'echec', erreur = left(p_erreur, 200) where cle = p_cle and etat = 'reserve'; else delete from envois where cle = p_cle and etat = 'reserve'; end if; end $f$;
do $m$ declare s text; n text; r record; begin
  for r in select * from (values ('invitations_pretes','where a.etape = ''brouillon_fournisseur'' and','inv-','a.id'),('relances_pretes','where a.etape = ''relance_prete'' and','rel-','a.id'),('prospects_a_envoyer','where statut = ''valide'' and','par-','p.id')) v(f, a, k, i) loop
    select pg_get_functiondef(p.oid) into s from pg_proc p where p.proname = r.f and p.pronamespace = 'public'::regnamespace;
    if position('envoi_libre' in s) = 0 then n := replace(s, r.a, r.a || ' public.envoi_libre(''' || r.k || ''' || ' || r.i || ') and'); if n = s then raise exception 'ancre %', r.f; end if; execute n; end if; end loop;
  select pg_get_functiondef('public.regler_envoi_auto(boolean,integer)'::regprocedure) into s;
  if position('agents_arretes' in s) = 0 then n := replace(s, '  if p_quota < 1', '  if p_actif and public.agents_arretes() then raise exception ''Arrêt d’urgence actif : remettez d’abord les agents au travail''; end if;
  if p_quota < 1'); if n = s then raise exception 'ancre envoi_auto'; end if; execute n; end if;
  select pg_get_functiondef('public.agent_commander(integer,text)'::regprocedure) into s;
  if position('agents_arretes' in s) = 0 then n := replace(s, '  if a.niveau < 3 then', '  if agents_arretes() then raise exception ''Arrêt d’urgence actif : remettez d’abord les agents au travail''; end if;
  if a.niveau < 3 then'); if n = s then raise exception 'ancre commander'; end if; execute n; end if;
  -- P0.4 : chiffre d'affaires et marge séparés
  select pg_get_functiondef('public.finances_fondateur()'::regprocedure) into s;
  if position('ventes_marge' in s) = 0 then n := replace(s, '''panier'', pm,', '''marge_semaine'', (select coalesce(sum(montant - cout), 0) from encaissements() e where e.le >= l), ''ventes_marge'', case when mm > 0 then ceil(1020 / mm) end, ''a_verifier'', (select coalesce(sum(p.montant), 0) from paiements p join profils v on v.id = p.beneficiaire_id and v.role = ''fondateur'' where p.statut = ''declare'' and p.devise = ''EUR''), ''panier'', pm,'); if n = s then raise exception 'ancre finances'; end if; execute n; end if;
end $m$;
-- P0.1 : arrêt global. Tout s'arrête, sauf ce qui protège l'argent, les données et le site.
create or replace function public.arret_urgence(p_arret boolean) returns text language plpgsql security definer set search_path to 'public' as $f$
declare j record; garde text[] := array['agent-sentinelle','agent-auditeur','agent-traceur','agent-encaisseur','agent-testeur','finir-promos','nettoyer-notifications']; l jsonb; n int := 0; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  perform pg_advisory_xact_lock(778103);
  if p_arret = agents_arretes() then return 'déjà fait'; end if;
  if p_arret then
    select coalesce(jsonb_agg(jobname), '[]') into l from cron.job where active and jobname <> all (garde);
    insert into prive_config (cle, valeur) values ('arret_taches', l::text), ('envoi_auto_avant', coalesce((select valeur from prive_config where cle = 'envoi_auto'), 'non')) on conflict (cle) do update set valeur = excluded.valeur;
    for j in select jobid from cron.job where active and jobname <> all (garde) loop perform cron.alter_job(j.jobid, active := false); n := n + 1; end loop;
  else
    l := coalesce((select valeur::jsonb from prive_config where cle = 'arret_taches'), '[]');
    for j in select jobid from cron.job where not active and l ? jobname loop perform cron.alter_job(j.jobid, active := true); n := n + 1; end loop;
  end if;
  insert into prive_config (cle, valeur) values ('envoi_auto', case when p_arret then 'non' else coalesce((select valeur from prive_config where cle = 'envoi_auto_avant'), 'non') end), ('arret_urgence', case when p_arret then 'oui' else 'non' end) on conflict (cle) do update set valeur = excluded.valeur;
  insert into prive_journal (acteur, acteur_nom, action, cible, avant, apres) values (auth.uid(), 'Fondateur', 'Arrêt d’urgence', 'Agents', null, n || case when p_arret then ' tâches arrêtées' else ' tâches remises au travail' end); return n::text; end $f$;
-- P0.3 : une clé = des missions précises, une limite par jour, une date de fin
alter table public.prive_cles_agents add column if not exists missions text[] not null default '{}' check (missions <@ array['radar','actualites','academie']), add column if not exists expire_le timestamptz not null default now() + interval '90 days', add column if not exists lignes_max int not null default 3000 check (lignes_max between 1 and 5000), add column if not exists jour date, add column if not exists lignes_jour int not null default 0;
drop policy if exists "fondateur revoque cle" on public.prive_cles_agents;
create policy "fondateur revoque cle" on public.prive_cles_agents for update using (est_fondateur()) with check (est_fondateur() and revoquee);
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.agent_deposer(text,text,jsonb)'::regprocedure) into s;
  if position('lignes_max' in s) = 0 then
    n := replace(s, 'declare k uuid; n integer;', 'declare k uuid; n integer; c public.prive_cles_agents; noms text[]; total int;');
    n := replace(n, 'select id into k from public.prive_cles_agents', 'select * into c from public.prive_cles_agents'); n := replace(n, 'and not revoquee;', 'and not revoquee and expire_le > now() for update; k := c.id;');
    n := replace(n, '  update public.prive_cles_agents set derniere_utilisation = now() where id = k;', '  if public.agents_arretes() then raise exception ''Arrêt d’urgence actif''; end if;
  noms := (case when ''radar'' = any(c.missions) then array[''Radar Europe'',''Radar Monde''] else array[]::text[] end) || (case when ''actualites'' = any(c.missions) then array[''Veille''] else array[]::text[] end);
  if not ((p_table = ''prive_radar'' and ''radar'' = any(c.missions)) or (p_table = ''prive_actualites'' and ''actualites'' = any(c.missions)) or (p_table = ''prive_academie'' and ''academie'' = any(c.missions)) or (p_table = ''prive_agents'' and cardinality(noms) > 0)) then raise exception ''Cette clé n’a pas ce droit''; end if;
  total := (case when c.jour = current_date then c.lignes_jour else 0 end) + jsonb_array_length(p_lignes);
  if total > c.lignes_max then raise exception ''Limite du jour atteinte pour cette clé''; end if;
  update public.prive_cles_agents set derniere_utilisation = now(), jour = current_date, lignes_jour = total where id = k;');
    n := replace(n, 'where r.nom is not null and r.statut is not null', 'where r.nom = any(noms) and r.statut is not null');
    if position('c public.prive_cles_agents' in n) = 0 or position('k := c.id' in n) = 0 or position('noms := (case' in n) = 0 or position('any(noms) and' in n) = 0 then raise exception 'ancre deposer'; end if; execute n; end if; end $m$;
-- Droits
do $m$ declare f text; begin
  foreach f in array array['agents_arretes()','envoi_libre(text)','reserver_envoi(text,text,text)','envoi_parti(text,text[])','envoi_rate(text,text,boolean)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop;
  revoke all on function public.agents_autorises() from public; grant execute on function public.agents_autorises() to anon, authenticated, service_role;
  foreach f in array array['commentaire_controle()','panier_controle()','type_compte_protege()','verifier_quantite_min()'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop; end $m$;
