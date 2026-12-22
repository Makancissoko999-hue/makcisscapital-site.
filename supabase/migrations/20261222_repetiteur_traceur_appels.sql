-- 1. Registre : chaque événement qui touche un revenu, enchaîné par empreinte (rien ne peut être modifié ou effacé sans que cela se voie)
create table if not exists public.trace_revenus (id bigserial primary key, le timestamptz not null default clock_timestamp(), acteur text not null, action text not null, cible text, detail text, precedent text not null, empreinte text not null);
alter table public.trace_revenus enable row level security; revoke all on public.trace_revenus from anon, authenticated;
create or replace function public.trace_figee() returns trigger language plpgsql set search_path to 'public' as $f$ begin raise exception 'Le registre ne se modifie pas'; end $f$;
create or replace trigger trace_figee before update or delete on public.trace_revenus for each row execute function public.trace_figee();
create or replace trigger trace_figee_tout before truncate on public.trace_revenus for each statement execute function public.trace_figee();
create or replace function public.trace_empreinte(p text, l timestamptz, a text, ac text, c text, d text) returns text language sql immutable set search_path to 'public', 'extensions' as $f$ select encode(digest(convert_to(p || '|' || extract(epoch from l)::text || '|' || a || '|' || ac || '|' || coalesce(c, '') || '|' || coalesce(d, ''), 'UTF8'), 'sha256'), 'hex') $f$;
create or replace function public.tracer(p_acteur text, p_action text, p_cible text, p_detail text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare p text; l timestamptz; begin
  perform pg_advisory_xact_lock(778102); l := clock_timestamp(); select empreinte into p from trace_revenus order by id desc limit 1; p := coalesce(p, 'debut');
  insert into trace_revenus (le, acteur, action, cible, detail, precedent, empreinte) values (l, p_acteur, p_action, left(p_cible, 160), left(p_detail, 240), p, trace_empreinte(p, l, p_acteur, p_action, left(p_cible, 160), left(p_detail, 240))); end $f$;
create or replace function public.verifier_trace() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with t as (select *, lag(empreinte, 1, 'debut') over (order by id) attendu from trace_revenus) select jsonb_build_object('lignes', count(*), 'anomalies', count(*) filter (where precedent <> attendu or empreinte <> trace_empreinte(precedent, le, acteur, action, cible, detail))) from t $f$;
create or replace function public.trace_evenement() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if tg_table_name = 'affaires' then
    if new.etape is distinct from old.etape and new.etape in ('invitation_envoyee','relance_envoyee','reponse_recue','refusee','declinee','conclue','gagnee') then
      perform tracer(case when new.envoye_auto_le is distinct from old.envoye_auto_le then 'Envoyeur' when auth.uid() is not null then 'Membre ou fondateur' else 'Système' end, 'affaire : ' || new.etape, coalesce(new.fournisseur_nom, new.titre), 'commission ' || new.commission_pct || ' %'); end if;
  elsif tg_table_name = 'accords' then
    if tg_op = 'UPDATE' and (new.statut is distinct from old.statut and new.statut in ('signe','refuse') or new.resultat is distinct from old.resultat) then
      perform tracer('Entreprise', 'accord n° ' || new.numero || ' : ' || case when new.resultat is distinct from old.resultat then new.resultat else new.statut end, new.entreprise, coalesce(new.signataire || ' · ', '') || new.commission_pct || ' %' || coalesce(' · ' || new.montant || ' ' || new.devise, '')); end if;
    if tg_op = 'UPDATE' and new.vu_le is not null and old.vu_le is null then perform tracer('Entreprise', 'page d’accord ouverte', new.entreprise, null); end if;
  elsif tg_table_name = 'besoins' then perform tracer('Visiteur', 'demande reçue', new.mot, new.pays);
  elsif tg_table_name = 'cj_produits' then if new.statut is distinct from old.statut and new.statut in ('publie','epuise') then perform tracer(case when new.statut = 'publie' then 'Fondateur' else 'Agent CJ' end, 'produit ' || new.statut, new.titre, new.cout_eur || ' € de coût'); end if;
  elsif tg_table_name = 'moyens_makciss' then perform tracer('Fondateur', 'compte de réception ' || case tg_op when 'INSERT' then 'ajouté' when 'DELETE' then 'retiré' else 'modifié' end, case when tg_op = 'DELETE' then old.nom else new.nom end, null);
  end if; return null; end $f$;
create or replace trigger trace_affaires after update on public.affaires for each row execute function public.trace_evenement();
create or replace trigger trace_accords after update on public.accords for each row execute function public.trace_evenement();
create or replace trigger trace_besoins after insert on public.besoins for each row execute function public.trace_evenement();
create or replace trigger trace_cj after update on public.cj_produits for each row execute function public.trace_evenement();
create or replace trigger trace_moyens after insert or update or delete on public.moyens_makciss for each row execute function public.trace_evenement();

-- 2. Résultat de chaque appel : c'est ce qui apprend aux agents
create table if not exists public.appels (id uuid primary key default gen_random_uuid(), affaire_id uuid not null references public.affaires(id) on delete cascade, resultat text not null check (resultat in ('oui','rappeler','non','mauvais')), note text, le timestamptz not null default now());
alter table public.appels enable row level security; revoke all on public.appels from anon, authenticated;
create or replace function public.noter_appel(p_affaire uuid, p_resultat text, p_note text default null) returns text language plpgsql security definer set search_path to 'public' as $f$
declare a affaires; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into a from affaires where id = p_affaire for update; if not found then raise exception 'Affaire introuvable'; end if;
  insert into appels (affaire_id, resultat, note) values (a.id, p_resultat, nullif(left(trim(p_note), 300), ''));
  perform tracer('Fondateur', 'appel : ' || p_resultat, a.fournisseur_nom, p_note);
  if p_resultat = 'oui' then
    update affaire_messages set statut = 'refuse' where affaire_id = a.id and statut in ('brouillon','valide'); update affaires set etape = 'discussion', maj_le = now() where id = a.id and etape not in ('conclue','gagnee');
    perform accord_auto(a.id); update accords set auto = false where affaire_id = a.id and statut = 'propose';
    perform equipe_dire(a.radar_id, 'Fondateur', 'Suivi des accords', left(a.fournisseur_nom, 80) || ' a dit oui au téléphone. Lien d’accord à envoyer.');
  elsif p_resultat = 'non' then
    update affaire_messages set statut = 'refuse' where affaire_id = a.id and statut in ('brouillon','valide'); update affaires set etape = 'refusee', maj_le = now() where id = a.id and etape not in ('conclue','gagnee');
    perform equipe_dire(a.radar_id, 'Fondateur', 'Répétiteur', left(a.fournisseur_nom, 80) || ' a dit non' || coalesce(' : ' || left(nullif(trim(p_note), ''), 150), '') || '. On en tient compte.');
  elsif p_resultat = 'mauvais' then
    update prive_contacts set sur = 'douteux' where nom = a.fournisseur_nom;
    perform equipe_dire(a.radar_id, 'Fondateur', 'Chercheur de contacts', left(a.fournisseur_nom, 80) || ' : mauvais numéro, appel bloqué.');
  end if; return 'ok'; end $f$;

-- 3. Répétiteur : mesure chaque façon de gagner, dit quoi répéter
create or replace function public.recettes_revenu() returns table (code text, nom text, essais bigint, signes bigint, gagnes bigint, aujourdhui bigint, objectif int) language sql stable security definer set search_path to 'public' as $f$
  with j as (select (date_trunc('day', now() at time zone 'Europe/Madrid')) at time zone 'Europe/Madrid' d)
  select 'appels', 'Appeler des vendeurs', (select count(*) from appels), (select count(*) from appels where resultat = 'oui'), (select count(*) from affaires a where a.etape = 'gagnee' and exists (select 1 from appels p where p.affaire_id = a.id)), (select count(*) from appels, j where le >= j.d), 3
  union all select 'annonces', 'Partager des annonces', (select count(*) from equipe_taches where partagee_le is not null), (select coalesce(sum(depots), 0) from equipe_taches), 0, (select count(*) from equipe_taches, j where partagee_le >= j.d), 2
  union all select 'invitations', 'Emails aux vendeurs', (select count(*) from affaires where envoye_auto_le is not null), (select count(*) from accords k join affaires a on a.id = k.affaire_id where a.envoye_auto_le is not null and (k.vu_le is not null or k.statut = 'signe')), (select count(*) from affaires where etape = 'gagnee' and envoye_auto_le is not null), (select count(*) from affaires, j where envoye_auto_le >= j.d), 0
  union all select 'demandes', 'Demandes de clients', (select count(*) from besoins), (select count(*) from besoins where statut in ('propose','termine')), 0, (select count(*) from besoins, j where cree_le >= j.d), 1
  union all select 'boutique', 'Produits sans stock', (select count(*) from cj_produits where produit_id is not null) + (select count(*) from produits_partenaires where statut = 'publie'), (select count(*) from clics_partenaires), (select count(*) from ventes_partenaires) + (select count(*) from commandes c join cj_produits p on p.produit_id = c.produit_id where c.statut = 'livree'), (select count(*) from produits p, j where p.cree_le >= j.d and exists (select 1 from cj_produits c where c.produit_id = p.id)), 1 $f$;
create or replace function public.plan_du_jour() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object('recettes', (select jsonb_agg(to_jsonb(r)) from recettes_revenu() r), 'a_appeler', (select count(*) from affaires a join prive_contacts c on c.nom = a.fournisseur_nom where a.etape in ('brouillon_fournisseur','invitation_envoyee') and c.telephone is not null and c.sur is distinct from 'douteux' and not exists (select 1 from appels p where p.affaire_id = a.id and (p.resultat <> 'rappeler' or p.le > now() - interval '20 hours'))),
    'a_partager', (select count(*) from equipe_taches where etape = 'a_partager'), 'ouverts', (select count(*) from accords where statut = 'propose' and vu_le is not null), 'cle_cj', exists (select 1 from vault.secrets where name = 'cj_cle'),
    'trace', verifier_trace(), 'journal', (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (select id, le, acteur, action, cible, detail from trace_revenus order by id desc limit 40) x),
    'lecons', (select coalesce(jsonb_agg(x), '[]') from (select titre, contenu, source from prive_academie where theme = 'Gagner des revenus' order by cree_le desc limit 5) x)); end $f$;
create or replace function public.agent_repetiteur() returns int language plpgsql security definer set search_path to 'public' as $f$
declare m record; n int; begin
  select * into m from recettes_revenu() where essais > 0 order by gagnes desc, signes::numeric / essais desc, essais desc limit 1;
  -- Dès qu'il y a du nouveau, les priorités des agents sont recalculées tout de suite (sans attendre demain)
  if exists (select 1 from trace_revenus where le > now() - interval '65 minutes') then perform agent_apprendre(); end if;
  select count(*) into n from affaires a where a.etape in ('brouillon_fournisseur','invitation_envoyee','discussion') and (select p.resultat = 'rappeler' and p.le < now() - interval '20 hours' from appels p where p.affaire_id = a.id order by p.le desc limit 1);
  if n > 0 and not exists (select 1 from notifications where type = 'rappel' and cree_le > now() - interval '20 hours') then perform notifier_fondateurs('rappel', n || ' entreprise(s) à rappeler', 'Elles n’avaient pas répondu la dernière fois.', '#prive/negociateur'); end if;
  perform agent_passage('repetiteur', case when m.essais is null then 'Pas encore assez d’essais pour comparer' when m.gagnes > 0 then 'À répéter : ' || m.nom || ' (' || m.gagnes || ' gagné(s))' when m.signes > 0 then 'Ce qui avance le mieux : ' || m.nom || ' (' || m.signes || ' signe(s) positif(s) sur ' || m.essais || ')' else (select sum(essais) from recettes_revenu()) || ' essai(s), aucun signe positif encore : varier les vendeurs et appeler' end); return n; end $f$;
create or replace function public.agent_traceur() returns int language plpgsql security definer set search_path to 'public' as $f$
declare v jsonb := verifier_trace(); r record; n int := 0; begin
  if (v->>'anomalies')::int > 0 then perform alerter('traceur', 'urgent', 'Registre modifié', (v->>'anomalies') || ' ligne(s) ne correspondent plus.', null, null, 'trace-' || to_char(now(), 'YYYYMMDDHH24')); end if;
  -- Fiabilité : une tâche qui échoue 3 fois de suite est relancée une fois tout de suite, puis signalée
  for r in select j.jobname, j.command from cron.job j where j.command ~ '^select public\.agent_[a-z_]+\(\)$' and j.jobname <> 'agent-traceur' and (select count(*) = 3 and bool_and(status = 'failed') from (select status from cron.job_run_details d where d.jobid = j.jobid order by start_time desc limit 3) x) loop
    begin execute r.command; n := n + 1; exception when others then perform alerter('traceur', 'urgent', 'Agent en panne : ' || r.jobname, left(sqlerrm, 180), null, null, 'panne-' || r.jobname || '-' || to_char(now(), 'YYYYMMDD')); end;
  end loop;
  perform agent_passage('traceur', (v->>'lignes') || ' événement(s) enregistré(s) · ' || case when (v->>'anomalies')::int = 0 then 'registre intact' else (v->>'anomalies') || ' anomalie(s)' end || case when n > 0 then ' · ' || n || ' agent(s) relancé(s)' else '' end); return n; end $f$;
do $$ declare s text; n text; begin select pg_get_functiondef('public.agent_apprendre()'::regprocedure) into s;
  n := replace(s, 'where m.affaire_id = a.id and m.de <> ''makciss'')),', 'where m.affaire_id = a.id and m.de <> ''makciss'') or exists (select 1 from public.accords k where k.affaire_id = a.id and (k.vu_le is not null or k.statut = ''signe'')) or exists (select 1 from public.appels ap where ap.affaire_id = a.id and ap.resultat = ''oui'')),');
  if n = s then raise exception 'a'; end if; execute n; end $$;
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
('repetiteur','Répétiteur','Répéter ce qui rapporte','Mesure chaque façon de gagner, donne plus de place à ce qui avance, rappelle ce qu’il faut refaire.',array['Inventer un résultat','Dépasser les limites d’envoi'],1,'base','toutes les heures',33),
('traceur','Traceur','Traçabilité et fiabilité','Enregistre chaque événement lié à un revenu dans un registre où toute modification se voit, vérifie ce registre et relance les agents en panne.',array['Modifier le registre'],1,'base','toutes les 30 minutes',34),
('professeur','Professeur de revenus','Académie : nouvelles façons de gagner','Lit chaque jour des sources sérieuses et garde les idées de vente, de commission et de statut utiles.',array['Promettre un gain','Copier un article'],1,'base','deux fois par jour',35) on conflict do nothing;
create or replace function public.lancer_professeur() returns bigint language sql security definer set search_path to 'public', 'extensions' as $f$ select net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/professeur', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 90000) $f$;
revoke all on function public.trace_figee(), public.trace_empreinte(text,timestamptz,text,text,text,text), public.tracer(text,text,text,text), public.verifier_trace(), public.trace_evenement(), public.noter_appel(uuid,text,text), public.recettes_revenu(), public.plan_du_jour(), public.agent_repetiteur(), public.agent_traceur(), public.lancer_professeur() from public, anon, authenticated;
grant execute on function public.noter_appel(uuid,text,text), public.plan_du_jour() to authenticated;
select public.tracer('Traceur', 'registre ouvert', 'MAKCISS CAPITAL', null);
select cron.schedule('agent-repetiteur', '51 * * * *', 'select public.agent_repetiteur()'); select cron.schedule('agent-traceur', '14,44 * * * *', 'select public.agent_traceur()'); select cron.schedule('agent-professeur', '22 6,16 * * *', 'select public.lancer_professeur()');
select public.agent_repetiteur(); select public.agent_traceur();
