-- Le moteur qui réfléchit : il cherche de vrais problèmes sur internet, propose une solution à vendre,
-- la fait attaquer par une deuxième lecture, et retient ce que le fondateur a essayé et ce que ça a donné.
-- Il ne dépense rien, n'écrit à personne et ne publie rien : le fondateur décide et note le résultat.
create table if not exists public.moteur_passages (
  id bigint generated always as identity primary key,
  sujet text check (length(sujet) <= 300), angle text,
  etat text not null default 'cherche' check (etat in ('cherche','lu','reflechit','fini','echec')),
  questions jsonb not null default '[]', sources jsonb not null default '[]', bilan text, auto boolean not null default false,
  cree_le timestamptz not null default now(), maj_le timestamptz not null default now());
create table if not exists public.moteur_idees (
  id bigint generated always as identity primary key,
  passage_id bigint references public.moteur_passages(id) on delete set null,
  titre text not null check (length(titre) between 4 and 140),
  probleme text not null, qui_souffre text not null, qui_paie text not null, solution text not null,
  prix text not null, premier_pas text not null, message text not null, preuve_a_obtenir text not null, contre text not null,
  preuves jsonb not null check (jsonb_typeof(preuves) = 'array' and jsonb_array_length(preuves) >= 2),
  notes jsonb not null, score int not null check (score between 0 and 100),
  etat text not null default 'nouvelle' check (etat in ('nouvelle','essai','gagne','rate','non')),
  essais int not null default 0 check (essais >= 0), interesses int not null default 0 check (interesses >= 0),
  encaisse numeric not null default 0 check (encaisse >= 0), lecon text check (length(lecon) <= 400),
  cree_le timestamptz not null default now(), decide_le timestamptz, fini_le timestamptz);
create index if not exists moteur_idees_etat on public.moteur_idees (etat, score desc);
create index if not exists moteur_idees_passage on public.moteur_idees (passage_id);
alter table public.moteur_passages enable row level security; alter table public.moteur_idees enable row level security;
revoke all on public.moteur_passages, public.moteur_idees from public, anon, authenticated;
grant select, insert, update on public.moteur_passages, public.moteur_idees to service_role;

create or replace function public.moteur_lire() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'idees', coalesce((select jsonb_agg(to_jsonb(i) order by array_position(array['essai','nouvelle','gagne','rate','non'], i.etat), i.score desc, i.id desc) from (select * from moteur_idees order by (etat in ('essai','nouvelle','gagne')) desc, id desc limit 60) i), '[]'::jsonb),
    'passage', (select jsonb_build_object('id', id, 'sujet', sujet, 'angle', angle, 'etat', etat, 'bilan', bilan, 'lus', jsonb_array_length(sources), 'maj_le', maj_le) from moteur_passages order by id desc limit 1),
    'compte', (select jsonb_build_object('pages_lues', (select coalesce(sum(jsonb_array_length(sources)), 0) from moteur_passages), 'idees', count(*), 'essais', count(*) filter (where etat in ('essai','gagne','rate')), 'encaisse', coalesce(sum(encaisse), 0)) from moteur_idees));
end $$;

-- Le fondateur décide, puis note ce qui s'est vraiment passé. « gagne » demande de l'argent reçu
create or replace function public.moteur_noter(p_id bigint, p_etat text, p_essais int default null, p_interesses int default null, p_encaisse numeric default null, p_lecon text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_etat not in ('essai','gagne','rate','non') then raise exception 'Choix inconnu'; end if;
  if p_etat = 'gagne' and coalesce(p_encaisse, 0) <= 0 then raise exception 'Écrivez la somme vraiment reçue'; end if;
  if p_essais < 0 or p_interesses < 0 or p_encaisse < 0 then raise exception 'Un nombre ne peut pas être négatif'; end if;
  update moteur_idees set etat = p_etat, essais = coalesce(p_essais, essais), interesses = coalesce(p_interesses, interesses), encaisse = coalesce(p_encaisse, encaisse), lecon = coalesce(nullif(left(btrim(p_lecon), 400), ''), lecon),
    decide_le = coalesce(decide_le, now()), fini_le = case when p_etat in ('gagne','rate','non') then now() end where id = p_id;
  if not found then raise exception 'Idée introuvable'; end if;
end $$;

-- Ce que le moteur doit savoir : les vrais résultats, sans aucun nom de client, de membre ni d'entreprise
create or replace function public.moteur_matiere() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'deja_construit', jsonb_build_array('site marchand en français, espagnol et anglais', 'vidéos', 'carnet de ventes et de dettes', 'reçus', 'convertisseur de monnaies', 'création d’images et de vidéos', 'radar des achats publics européens', 'pages produits de partenaires'),
    'vrais_resultats', jsonb_build_object('emails_envoyes_aux_entreprises', (select count(*) from envois where etat = 'parti'), 'propositions_accord', (select count(*) from accords), 'accords_signes', (select count(*) from accords where statut = 'signe'), 'appels_passes', (select count(*) from appels), 'membres', (select count(*) from profils), 'produits_partenaires', (select count(*) from produits_partenaires where statut = 'publie'), 'clics_vers_partenaires', (select count(*) from clics_partenaires)),
    'demande_achats_publics', (select coalesce(jsonb_agg(jsonb_build_object('secteur', secteur, 'pays', pays, 'achats_ouverts', n)), '[]') from (select secteur, pays, count(*) n from prive_radar where secteur is not null and coalesce(date_limite, publie + 30) >= current_date group by 1, 2 order by 3 desc limit 12) x),
    'idees_deja_vues', (select coalesce(jsonb_agg(jsonb_build_object('titre', titre, 'etat', etat, 'personnes_contactees', essais, 'interessees', interesses, 'encaisse', encaisse, 'lecon', lecon)), '[]') from (select * from moteur_idees order by id desc limit 40) y)) $$;

create or replace function public.lancer_moteur() returns bigint language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if agents_arretes() then return null; end if;
  return net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/moteur', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := '{}'::jsonb, timeout_milliseconds := 145000);
end $$;
revoke all on function public.moteur_lire(), public.moteur_noter(bigint, text, int, int, numeric, text), public.moteur_matiere(), public.lancer_moteur() from public, anon, authenticated;
grant execute on function public.moteur_lire(), public.moteur_noter(bigint, text, int, int, numeric, text) to authenticated;
grant execute on function public.moteur_matiere() to service_role;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service)
values ('moteur', 'Moteur de revenus', 'Vrais problèmes, solutions à vendre', 'Cherche chaque nuit sur internet des problèmes réels que des gens paieraient pour résoudre, propose une solution, un prix et un premier pas, puis la critique avant de la montrer.', array['Inventer une preuve', 'Dépenser', 'Écrire à quelqu’un', 'Promettre un gain'], 1, 'base', 'chaque jour', 41, 'Direction')
on conflict (code) do nothing;
-- Deux temps : chercher et lire, puis réfléchir. Le troisième rattrape une panne passagère
select cron.schedule('agent-moteur', '12,18,24 4 * * *', 'select public.lancer_moteur()');

-- Fausse alerte : une tâche ratée puis refaite avec succès n'est plus annoncée « bloquée »
alter table public.surveillance add column if not exists relance_ok boolean;
-- Vrai seulement si la relance a réussi et que la tâche n'a pas raté de nouveau depuis
create or replace function public.surveillance_reparee(p_tache text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select s.relance_ok and s.probleme like 'dernière tâche en échec%' and not exists (select 1 from cron.job_run_details d join cron.job j using (jobid) where j.jobname = s.tache and d.status = 'failed' and d.start_time > s.relance_le) from surveillance s where s.tache = p_tache), false) $$;
revoke all on function public.surveillance_reparee(text) from public, anon, authenticated;
create or replace function public.agent_surveillant() returns integer language plpgsql security definer set search_path to 'public' as $function$
declare r record; s surveillance; n int := 0; bon boolean; txt text := ''; begin
  if agents_arretes() then perform agent_passage('surveillant', 'Repos décidé par le fondateur'); return 0; end if;
  for r in select * from surveillance_constats() loop
    insert into surveillance (tache, probleme) values (r.tache, r.probleme) on conflict (tache) do update set probleme = excluded.probleme returning * into s;
    -- une relance toutes les 15 minutes au plus, seulement pour une tâche connue du planificateur
    if r.commande ~ '^\s*select public\.[a-z_]+\(\);?\s*$' and not surveillance_reparee(r.tache) and coalesce(s.relance_le, '-infinity') < now() - interval '15 minutes' and s.relances < 8 then
      bon := true; begin execute r.commande; exception when others then bon := false; end;
      update surveillance set relances = relances + 1, relance_le = now(), relance_ok = bon where tache = r.tache returning * into s; end if;
    continue when surveillance_reparee(r.tache);
    n := n + 1; txt := txt || case when n > 1 then ' · ' else '' end || r.qui || ' : ' || r.probleme;
    if s.depuis < now() - interval '10 minutes' then perform alerter('orchestrateur', 'urgent', r.qui || ' est bloqué', r.probleme, null, null, 'surveillance-' || r.tache || '-' || to_char(now(), 'YYYYMMDD')); end if;
  end loop;
  delete from surveillance x where not exists (select 1 from surveillance_constats() c where c.tache = x.tache);
  update prive_alertes a set statut = 'traitee' where a.statut = 'ouverte' and a.empreinte like 'surveillance-%' and not exists (select 1 from surveillance x where a.empreinte like 'surveillance-' || x.tache || '-%' and not surveillance_reparee(x.tache));
  perform agent_passage('surveillant', case when n = 0 then (select count(*) from cron.job where active) || ' tâches surveillées · toutes produisent' else n || ' à l’arrêt · ' || left(txt, 220) end); return n; end $function$;
