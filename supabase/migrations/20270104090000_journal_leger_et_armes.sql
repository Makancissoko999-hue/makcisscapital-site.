-- 1. Le journal des tâches gardait 90 000 lignes : les pages du fondateur s'arrêtaient parfois avant de répondre.
--    On garde le compte de chaque jour pour toujours, et le détail 3 jours (7 jours pour les échecs).
--    Les 5 derniers passages de chaque tâche et son dernier succès restent toujours : les contrôles s'en servent.
create table if not exists public.passages_jour (jour date primary key, nb integer not null);
alter table public.passages_jour enable row level security;
revoke all on public.passages_jour from public, anon, authenticated;

create or replace function public.journal_ranger() returns integer language plpgsql security definer set search_path = public as $f$
declare n integer; auj date := (now() at time zone 'Europe/Paris')::date; begin
  insert into passages_jour (jour, nb) select (start_time at time zone 'Europe/Paris')::date, count(*) from cron.job_run_details
    where status = 'succeeded' and (start_time at time zone 'Europe/Paris')::date < auj group by 1 on conflict do nothing;
  with rang as (select runid, start_time, status, row_number() over (partition by jobid order by runid desc) k,
      row_number() over (partition by jobid, status order by runid desc) s from cron.job_run_details)
  delete from cron.job_run_details d using rang r where r.runid = d.runid and r.k > 5 and not (r.status = 'succeeded' and r.s = 1)
    and r.start_time < now() - case when r.status = 'succeeded' then interval '3 days' else interval '7 days' end;
  get diagnostics n = row_count; return n;
end $f$;
revoke all on function public.journal_ranger() from public, anon, authenticated;

-- La page « Mouvements » lit le compte par jour, et le détail seulement pour hier et aujourd'hui.
do $m$
declare d text := pg_get_functiondef('public.mouvements_fondateur()'::regprocedure);
  a text := $a$from cron.job_run_details where status = 'succeeded' and start_time > now() - interval '15 days' group by 1)$a$;
  b text := $b$from cron.job_run_details where status = 'succeeded' and start_time >= j0 - interval '1 day' group by 1
      union all select jour, nb, 0 from passages_jour where jour > auj - 15 and jour < auj - 1)$b$;
begin
  if position('passages_jour' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'mouvements_fondateur a changé : à relire'; end if;
  execute replace(d, a, b);
end $m$;
select public.journal_ranger();
select cron.schedule('journal-ranger', '23 2 * * *', 'select public.journal_ranger()');

-- L'école cherche l'examen ouvert d'un élève des milliers de fois par jour.
create index if not exists ecole_examens_ouverts on public.ecole_examens (eleve) where rendu_le is null;

-- 2. Armes : le tri du 1er janvier lisait seulement le type officiel, et seulement les avis européens.
--    Une huile pour armes était rangée en « Agroalimentaire », des cibles de tir en « Machines ». On lit maintenant tout le titre, de tous les pays.
create or replace function public.achat_arme(p_titre text) returns boolean language sql immutable set search_path = public as $f$
  select coalesce(p_titre, '') ~* '(\mweapons? (oil|clean|part|system|spare)|\mfirearms?\M|\mammunition|\mrifles?\M|howitzer|bocas de fuego|armes? à feu|\mmunitions?\M|cibles? de tir|tir direct|véhicules? (de combat|militaires?|[^–]{0,30}blindés?)|(combat|armou?red) vehicles?)' $f$;
revoke all on function public.achat_arme(text) from public, anon, authenticated;
create or replace function public.radar_bon_rayon() returns trigger language plpgsql set search_path = public as $f$
begin
  if new.id like 'ted-%' then new.secteur := radar_secteur(coalesce(new.titre_original, new.titre), new.secteur); new.categorie := coalesce(new.secteur, 'Réservé'); end if;
  if achat_arme(new.titre) or achat_arme(new.titre_original) then new.secteur := null; new.categorie := 'Réservé'; end if;
  return new;
end $f$;
revoke all on function public.radar_bon_rayon() from public, anon, authenticated;

-- Mauvais rayons vus le 1er janvier : chèques-repas en « Électronique », pipettes en « Matériaux de construction ».
do $m$
declare d text := pg_get_functiondef('public.radar_secteur(text,text)'::regprocedure);
  a text := $a$    when l ~* '(ferroviaire|$a$;
begin
  if position('chèques-repas' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'radar_secteur a changé : à relire'; end if;
  execute replace(d, a, $b$    when l ~* '^(chèques-repas|chèques-cadeaux)' then null
    when l ~* '^(pipettes|accélérateurs linéaires)' then 'Machines et équipements'
$b$ || a);
end $m$;
update public.prive_radar set secteur = secteur where secteur is not null and (achat_arme(titre) or achat_arme(titre_original)
  or (id like 'ted-%' and secteur is distinct from radar_secteur(coalesce(titre_original, titre), secteur)));
select public.agent_radars_vip();

-- MAKCISS TV : l'annonce de pièces d'armes du 26 décembre part, et le nom officiel « boissons, tabac » devient « boissons » (ce sont des repas d'écoles).
delete from public.tv_actus where id = '0e3af7d9-d78e-404b-ad4f-fc203d16433b' and titre like '%armes à feu%';
do $m$
declare d text := pg_get_functiondef('public.agent_journaliste()'::regprocedure); a text := $a$    else quoi := coalesce(r.pays, '');
    end if;$a$;
begin
  if position('boissons, tabac' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'agent_journaliste a changé : à relire'; end if;
  execute replace(d, a, $b$    else quoi := coalesce((select fr from pays_noms where code = r.pays), r.pays, '');
      -- Hors d'Europe, le titre est souvent en anglais : on prend la phrase française déjà contrôlée par nos équipes
      objet := coalesce((select rtrim(m.sortie->>'fr', '. ') from maisons_travaux m where m.cle = 'radar:' || r.id and m.statut = 'bon' limit 1), r.titre);
    end if;
    objet := replace(objet, ', boissons, tabac et produits connexes', ' et boissons');$b$);
end $m$;
update public.tv_actus set titre = replace(titre, ', boissons, tabac et produits connexes', ' et boissons') where titre like '%, boissons, tabac et produits connexes%';
