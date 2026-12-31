-- Le Réviseur : il relit la base et les résultats, écrit la preuve et la solution. Le fondateur valide, il corrige, puis il vérifie que le défaut a vraiment disparu.
create table public.revisions (cle text primary key check (cle ~ '^[a-z_]{3,40}$'), domaine text not null, defaut boolean not null, titre text not null, preuve text not null, solution text, remede text check (remede in ('index','menage','relance')), lien text, statut text not null default 'ouvert' check (statut in ('ouvert','refuse','corrige','echec')), depuis timestamptz not null default now(), vu_le timestamptz not null default now(), decide_le timestamptz, resultat text);
alter table public.revisions enable row level security; revoke all on public.revisions from anon, authenticated;

create or replace function public.reviseur_liens() returns table (tab regclass, cols text, n int) language sql stable security definer set search_path to 'public' as $f$
  select c.conrelid::regclass, (select string_agg(quote_ident(a.attname), ',' order by k.o) from unnest(c.conkey) with ordinality k(num, o) join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.num), (count(*) over ())::int from pg_constraint c join pg_class t on t.oid = c.conrelid
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace and t.reltuples < 200000 and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indisvalid and i.indpred is null and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] @> c.conkey) $f$;

create or replace function public.reviseur_noter(p_cle text, p_domaine text, p_defaut boolean, p_titre text, p_preuve text, p_solution text default null, p_remede text default null, p_lien text default null) returns void language plpgsql security definer set search_path to 'public' as $f$ begin
  insert into revisions as r (cle, domaine, defaut, titre, preuve, solution, remede, lien) values (p_cle, p_domaine, p_defaut, p_titre, p_preuve, p_solution, p_remede, p_lien)
  on conflict (cle) do update set domaine = excluded.domaine, titre = excluded.titre, preuve = excluded.preuve, solution = excluded.solution, remede = excluded.remede, lien = excluded.lien, vu_le = now(), defaut = excluded.defaut, depuis = case when r.defaut <> excluded.defaut then now() else r.depuis end,
    -- un défaut qui revient se montre de nouveau ; un refus tient tant que le défaut n'a pas disparu
    statut = case when r.defaut <> excluded.defaut and excluded.defaut then 'ouvert' when r.defaut and not excluded.defaut and r.statut in ('ouvert','echec') then 'corrige' else r.statut end; end $f$;

create or replace function public.agent_reviseur() returns integer language plpgsql security definer set search_path to 'public' as $f$ declare n int; m int; x text; y text; begin
  -- Base de données
  select count(*), string_agg(relname, ', ') into n, x from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity;
  perform reviseur_noter('protection', 'Base', n > 0, case when n > 0 then 'Des tables n’ont pas leur verrou' else 'Chaque table est protégée' end, case when n = 0 then 'Toutes les tables ont leur verrou.' else n || ' table(s) sans verrou : ' || x end, 'Fermer ces tables avant toute autre chose. Demandez-le à Claude.');
  select coalesce(max(l.n), 0) into n from reviseur_liens() l;
  perform reviseur_noter('liens_lents', 'Base', n > 0, case when n > 0 then 'Des recherches vont ralentir quand le site grandira' else 'Les recherches entre tables sont rapides' end, n || ' lien(s) entre tables sans raccourci.', 'Ajouter les raccourcis. Aucune donnée ne change.', 'index');
  select count(*) into n from cron.job_run_details where start_time < now() - interval '7 days'; m := round(pg_database_size(current_database()) / 1e6);
  perform reviseur_noter('historique', 'Base', n > 2000, case when n > 2000 then 'De vieux relevés prennent de la place' else 'La place est bien tenue' end, 'La base fait ' || m || ' Mo sur 500. ' || n || ' ancien(s) relevé(s) de plus de 7 jours.', 'Effacer seulement les relevés de passage des tâches de plus de 7 jours. Rien d’autre n’est touché.', 'menage');
  -- Agents : une tâche dont le dernier passage a échoué
  select count(*), string_agg(jobname, ', ') into n, x from (select distinct on (j.jobid) j.jobname, d.status from cron.job j join cron.job_run_details d using (jobid) where j.active and d.start_time > now() - interval '26 hours' and d.status in ('failed','succeeded') order by j.jobid, d.start_time desc) z where status = 'failed';
  perform reviseur_noter('taches', 'Agents', n > 0, case when n > 0 then 'Des tâches s’arrêtent en erreur' else 'Toutes les tâches de la base passent' end, case when n = 0 then 'Aucun dernier passage en erreur.' else n || ' tâche(s) : ' || left(x, 200) end, 'Les relancer une fois, maintenant, et dire si elles passent.', 'relance');
  select count(*), string_agg(nom || ' : ' || left(coalesce(resultat, ''), 70), ' · ') into n, x from prive_agents where statut <> 'ok';
  perform reviseur_noter('agents', 'Agents', n > 0, case when n > 0 then 'Des agents sont en panne' else 'Aucun agent en panne' end, case when n = 0 then (select count(*) from prive_agents) || ' agents ont rendu leur travail sans erreur.' else left(x, 300) end, 'L’Agent Réparateur s’en occupe. S’il échoue, il vous prévient.');
  -- Réseaux
  for x, y in select * from (values ('facebook', 'Facebook'), ('instagram', 'Instagram'), ('telegram', 'Telegram')) v loop
    select count(*) filter (where statut = 'refusee' and cree_le > coalesce(b.le, '-infinity')), max(b.le)::text into n from diffusions d, (select max(publie_le) le from diffusions where reseau = x and statut = 'publiee') b where d.reseau = x and d.cree_le > now() - interval '7 days';
    continue when not exists (select 1 from diffusions where reseau = x and cree_le > now() - interval '7 days');
    perform reviseur_noter('reseau_' || x, 'Réseaux', n >= 3, case when n >= 3 then y || ' refuse nos publications' else y || ' accepte nos publications' end,
      case when n >= 3 then n || ' refus de suite. ' || left(coalesce((select erreur from diffusions where reseau = x and statut = 'refusee' order by cree_le desc limit 1), ''), 200) else (select count(*) from diffusions where reseau = x and statut = 'publiee' and publie_le > now() - interval '24 hours') || ' publication(s) en 24 heures.' end,
      case when x = 'facebook' then 'Ouvrez l’application Facebook et confirmez votre identité. Vous seul pouvez le faire.' else 'Vérifiez ce compte dans Privé, Mes réseaux.' end, null, case when x = 'facebook' then 'https://www.facebook.com/support' end); end loop;
  -- Clients : on publie, mais est-ce que les gens viennent ?
  select string_agg(l->>'nom' || ' : ' || (l->>'publications') || ' publications, ' || (l->>'visites') || ' visite(s)', ' · '), count(*) into x, n from equipes_etat e, jsonb_array_elements(e.valeur) l where e.cle = 'lieux' and (l->>'publications')::int >= 15 and (l->>'visites')::int * 10 < (l->>'publications')::int;
  perform reviseur_noter('publicite', 'Clients', n > 0, case when n > 0 then 'On publie beaucoup, mais peu de gens viennent' else 'Les publications amènent des visites' end, coalesce(x, 'Aucun réseau actif sans visite.'), 'Changer la première image et la première phrase, et donner un conseil utile avant de vendre. Le Studio l’apprend déjà.');
  select count(*) into n from commandes_video where paye_le is not null; select coalesce(sum(nb), 0) into m from visites_pages where jour > current_date - 7;
  perform reviseur_noter('ventes', 'Clients', n = 0, case when n = 0 then 'Aucune création vendue pour l’instant' else n || ' création(s) vendue(s)' end, m || ' page(s) lue(s) sur le site en 7 jours.', 'La priorité est d’amener des clients, pas de fabriquer plus. Relier Gumroad et rouvrir Facebook sont les deux premiers pas.');
  perform reviseur_noter('gumroad', 'Clients', coalesce((select valeur from prive_config where cle = 'gumroad'), '') not like '%"ok"%', case when coalesce((select valeur from prive_config where cle = 'gumroad'), '') like '%"ok"%' then 'Gumroad est relié' else 'Gumroad n’est pas encore relié' end, 'Produits numériques prêts : ' || (select count(*) from numeriques) || '.', 'Collez votre clé dans Privé, Équipes, « Votre vitrine Gumroad ».', null, '#prive/equipes');
  select count(*) into n from revisions where defaut and statut in ('ouvert','echec');
  perform agent_passage('reviseur', (select count(*) from revisions) || ' points relus · ' || n || ' défaut(s) à voir'); return n; end $f$;

create or replace function public.reviseur_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select jsonb_build_object('le', max(vu_le), 'points', coalesce(jsonb_agg(to_jsonb(r) order by r.defaut desc, r.remede nulls last, r.domaine, r.cle), '[]')) from revisions r); end $f$;

create or replace function public.reviseur_decider(p_cle text, p_accord boolean) returns text language plpgsql security definer set search_path to 'public' as $f$ declare r revisions; x record; n int := 0; ko int := 0; t text; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into r from revisions where cle = p_cle for update; if r.cle is null or not r.defaut then raise exception 'Ce défaut n’existe plus'; end if;
  if not p_accord then update revisions set statut = 'refuse', decide_le = now() where cle = p_cle; t := 'Laissé comme il est';
  else
    if r.remede is null then raise exception 'Ce défaut ne se corrige pas avec un bouton. Suivez la solution écrite.'; end if;
    -- Trois gestes connus, et rien d'autre
    if r.remede = 'index' then set local lock_timeout = '4s';
      for x in select * from reviseur_liens() loop begin execute format('create index if not exists %I on %s (%s)', 'lien_' || left(md5(x.tab::text || x.cols), 16), x.tab, x.cols); n := n + 1; exception when others then ko := ko + 1; end; end loop; t := n || ' raccourci(s) ajouté(s)' || case when ko > 0 then ', ' || ko || ' à refaire' else '' end;
    elsif r.remede = 'menage' then delete from cron.job_run_details where start_time < now() - interval '7 days'; get diagnostics n = row_count; t := n || ' ancien(s) relevé(s) effacé(s)';
    elsif r.remede = 'relance' then
      for x in select * from (select distinct on (j.jobid) j.jobname, j.command, d.status from cron.job j join cron.job_run_details d using (jobid) where j.active and d.start_time > now() - interval '26 hours' and d.status in ('failed','succeeded') order by j.jobid, d.start_time desc) z where status = 'failed' and command ~ '^\s*select public\.[a-z_]+\(\);?\s*$' limit 6 loop
        begin execute x.command; n := n + 1; exception when others then ko := ko + 1; end; end loop; t := n || ' tâche(s) relancée(s)' || case when ko > 0 then ', ' || ko || ' encore en erreur' else '' end; end if;
    update revisions set decide_le = now(), resultat = t, statut = case when ko > 0 then 'echec' else 'ouvert' end where cle = p_cle;
    -- La preuve : il relit après avoir corrigé. Une relance se vérifie au prochain passage de la tâche
    perform agent_reviseur(); if exists (select 1 from revisions where cle = p_cle and defaut) and r.remede <> 'relance' then t := t || '. Le défaut est encore là'; end if;
  end if;
  insert into prive_journal (acteur, acteur_nom, action, cible) values (auth.uid(), 'Fondateur', 'Réviseur : ' || t, r.titre); return t; end $f$;
revoke all on function public.reviseur_liens(), public.reviseur_noter(text, text, boolean, text, text, text, text, text), public.agent_reviseur(), public.reviseur_fondateur(), public.reviseur_decider(text, boolean) from public, anon, authenticated;
grant execute on function public.reviseur_fondateur(), public.reviseur_decider(text, boolean) to authenticated;
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values ('reviseur', 'Agent Réviseur', 'Relire et proposer la correction', 'Relit la base, les agents, les réseaux et les résultats. Écrit la preuve et la solution. Corrige seulement après votre accord, puis vérifie.', array['Corriger sans accord', 'Dire réparé sans avoir vérifié'], 1, 'base', 'quatre fois par jour', 91, 'Contrôle');
select cron.schedule('agent-reviseur', '26 1,7,13,19 * * *', 'select public.agent_reviseur()');
select public.agent_reviseur();
