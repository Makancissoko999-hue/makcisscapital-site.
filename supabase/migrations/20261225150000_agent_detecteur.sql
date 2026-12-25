-- Agent Détecteur : repère les contradictions (membres, entreprises contactées, agents) et apprend des décisions du fondateur.
-- Il constate des faits, il n'accuse personne : aucun blocage, aucune suppression de compte, aucun message envoyé.
create table if not exists public.fiabilite_regles (
  code text primary key, libelle text not null, poids int not null check (poids between 0 and 100),
  justes int not null default 0, fausses int not null default 0);
create table if not exists public.fiabilite_constats (
  id bigint generated always as identity primary key,
  cible_type text not null check (cible_type in ('membre','entreprise','agent')),
  cible text not null, nom text not null, regle text not null references public.fiabilite_regles(code),
  constat text not null, traces text[] not null default '{}',
  statut text not null default 'a_verifier' check (statut in ('a_verifier','mensonge','erreur')),
  vu_le timestamptz not null default now(), revu_le timestamptz not null default now(), decide_le timestamptz, prevenu_le timestamptz,
  unique (cible_type, cible, regle));
alter table public.fiabilite_regles enable row level security;
alter table public.fiabilite_constats enable row level security;
revoke all on public.fiabilite_regles, public.fiabilite_constats from public, anon, authenticated;

insert into public.fiabilite_regles (code, libelle, poids) values
  ('deja_menti', 'Même téléphone ou même email que quelqu’un qui a déjà menti', 60),
  ('siren_faux', 'Numéro d’entreprise impossible', 50),
  ('registre_partage', 'Même numéro d’entreprise sur plusieurs comptes', 50),
  ('nom_piece', 'Le nom de la pièce d’identité n’est pas celui du compte', 45),
  ('faux_avis', 'Un agent propose un faux avis', 50),
  ('sans_preuve', 'Un agent dit avoir publié, sans preuve', 50),
  ('coordonnees_partagees', 'Mêmes coordonnées pour deux entreprises différentes', 30),
  ('parole_non_tenue', 'A dit oui, puis plus rien depuis 14 jours', 30),
  ('chiffre_simule', 'Un agent propose une fausse réservation ou commande', 30),
  ('agent_muet', 'Un agent affiche « tout va bien » mais ne passe plus', 20)
on conflict (code) do nothing;

-- Poids appris, doucement (une seule réponse ne change presque rien) : une règle souvent juste compte davantage, une règle souvent fausse finit par se taire.
create or replace function public.fiabilite_poids(r public.fiabilite_regles) returns int
 language sql immutable set search_path to 'public' as $f$
  select least(100, round(r.poids * 2.0 * (r.justes + 3) / (r.justes + r.fausses + 6))::int) $f$;

-- Clé de contrôle officielle (Luhn) des numéros SIREN (9 chiffres) et SIRET (14 chiffres)
create or replace function public.siren_valide(p text) returns boolean
 language sql immutable set search_path to 'public' as $f$
  select length(p) in (9, 14) and p !~ '\D' and p !~ '^0+$' and (p like '356000000%' or (select sum(case when i % 2 = 0 then (case when d * 2 > 9 then d * 2 - 9 else d * 2 end) else d end) % 10 = 0
    from (select i, substr(reverse(p), i, 1)::int d from generate_series(1, length(p)) i) x)) $f$;

create or replace function public.detecteur_constats()
 returns table(cible_type text, cible text, nom text, regle text, constat text, traces text[])
 language sql stable security definer set search_path to 'public' as $f$
  with e as (select p.id::text id, p.nom, regexp_replace(coalesce(p.telephone, ''), '\D', '', 'g') tel, lower(trim(coalesce(p.email, ''))) mail,
      lower(regexp_replace(regexp_replace(coalesce(p.site, ''), '^https?://(www\.)?', '', 'i'), '[/?#:].*$', '')) hote from prospects_partenaires p),
  m as (select p.id::text id, coalesce(nullif(p.entreprise, ''), p.nom, 'sans nom') nom, p.nom vrai, regexp_replace(coalesce(p.telephone, ''), '\D', '', 'g') tel, lower(coalesce(u.email, '')) mail
      from profils p left join auth.users u on u.id = p.id where p.role::text <> 'fondateur'),
  t as (select 'entreprise' typ, id, nom, array_remove(array[case when length(tel) >= 8 then md5(right(tel, 9)) end, case when mail <> '' then md5(mail) end], null) tr from e
      union all select 'membre', id, nom, array_remove(array[case when length(tel) >= 8 then md5(right(tel, 9)) end, case when mail <> '' then md5(mail) end], null) from m),
  c as (
   select t.typ, t.id, t.nom, 'deja_menti' r, 'Mêmes coordonnées que « ' || min(f.nom) || ' », déjà reconnu menteur.' k from t join fiabilite_constats f
      on f.statut = 'mensonge' and f.cible_type <> 'agent' and f.traces && t.tr and f.cible <> t.id group by 1, 2, 3
   -- deux agences du même site, ou deux magasins de la même enseigne, ne sont pas un mensonge
   union all select 'entreprise', a.id, a.nom, 'coordonnees_partagees', 'Même téléphone ou email que « ' || min(b.nom) || ' », qui a un autre site.' from e a join e b
      on a.id <> b.id and a.hote <> '' and b.hote <> '' and a.hote <> b.hote and regexp_replace(lower(a.nom), '\W', '', 'g') <> regexp_replace(lower(b.nom), '\W', '', 'g') and ((length(a.tel) >= 8 and a.tel = b.tel) or (a.mail <> '' and a.mail = b.mail)) group by a.id, a.nom
   union all select 'entreprise', nom, nom, 'siren_faux', 'Le numéro ' || siren || ' ne passe pas la clé de contrôle officielle.' from prive_contacts where siren is not null and not siren_valide(regexp_replace(siren, '\s', '', 'g'))
   union all select 'entreprise', a.id::text, coalesce(a.fournisseur_nom, a.titre, 'sans nom'), 'parole_non_tenue', 'A dit oui le ' || to_char(p.le, 'DD/MM') || ', rien signé depuis.' from affaires a
      join lateral (select x.resultat, x.le from appels x where x.affaire_id = a.id order by x.le desc limit 1) p on p.resultat = 'oui' and p.le < now() - interval '14 days'
      where not exists (select 1 from accords k where k.affaire_id = a.id and k.statut = 'signe') and a.etape not in ('refusee', 'declinee', 'expiree')
   union all select 'membre', m.id, m.nom, 'nom_piece', 'Aucun mot commun entre le nom du compte et celui de la pièce d’identité.' from m join verifications v on v.profil_id::text = m.id
      where v.statut::text <> 'refusee' and coalesce(trim(v.nom_document), '') <> '' and coalesce(trim(m.vrai), '') <> ''
      and not (regexp_split_to_array(translate(lower(trim(v.nom_document)), 'àâäéèêëîïíôöóùûüúçñ', 'aaaeeeeiiiooouuuucn'), '[^a-z]+') && array_remove(regexp_split_to_array(translate(lower(trim(m.vrai)), 'àâäéèêëîïíôöóùûüúçñ', 'aaaeeeeiiiooouuuucn'), '[^a-z]+'), '')) group by 1, 2, 3
   union all select 'membre', m.id, m.nom, 'siren_faux', 'Le numéro d’entreprise donné ne passe pas la clé de contrôle officielle.' from m join profils p on p.id::text = m.id join verifications_entreprise v on v.profil_id = p.id
      where p.pays in ('FR', 'France') and v.statut <> 'refusee' and coalesce(v.numero_registre, '') <> '' and not siren_valide(regexp_replace(v.numero_registre, '[\s.]', '', 'g')) group by 1, 2, 3
   union all select 'membre', m.id, m.nom, 'registre_partage', 'Un autre compte utilise le même numéro d’entreprise.' from m join verifications_entreprise v on v.profil_id::text = m.id
      where length(regexp_replace(coalesce(v.numero_registre, ''), '\W', '', 'g')) >= 6 and exists (select 1 from verifications_entreprise w where w.profil_id <> v.profil_id
        and lower(regexp_replace(w.numero_registre, '\W', '', 'g')) = lower(regexp_replace(v.numero_registre, '\W', '', 'g'))) group by 1, 2, 3
   union all select 'agent', 'idee-' || i.id, 'Grand Cerveau', case when i.cause ~* '\mavis\M' then 'faux_avis' else 'chiffre_simule' end, left(i.cause, 200) from prive_memoire i
      where i.source = 'idee' and i.resolu_le is null and i.cause ~* '\m(simul|fict|fausse?s?\M|faux\M|inventer)' and i.cause ~* '\m(avis|réservation|commande|vente|client)s?\M'
   union all select 'agent', 'diffusion-' || d.reseau, 'Agent Diffuseur', 'sans_preuve', count(*) || ' publication(s) annoncée(s) sur ' || d.reseau || ' sans numéro de publication.' from diffusions d
      where d.statut = 'publiee' and d.post is null and d.telegram_post is null group by d.reseau
   union all select 'agent', a.nom, a.nom, 'agent_muet', 'Dernier passage le ' || to_char(a.dernier_passage, 'DD/MM') || '.' from prive_agents a where a.statut = 'ok' and a.dernier_passage < now() - interval '8 days')
  select c.typ, c.id, c.nom, c.r, c.k, coalesce(t.tr, '{}') from c left join t on t.typ = c.typ and t.id = c.id $f$;

create or replace function public.agent_detecteur() returns int
 language plpgsql security definer set search_path to 'public' as $f$
declare r record; n int := 0; begin
  perform pg_advisory_xact_lock(778126);
  if agents_arretes() then perform agent_passage('detecteur', 'Repos décidé par le fondateur'); return 0; end if;
  insert into fiabilite_constats as f (cible_type, cible, nom, regle, constat, traces) select distinct on (x.cible_type, x.cible, x.regle) x.cible_type, x.cible, x.nom, x.regle, x.constat, x.traces from detecteur_constats() x
    on conflict (cible_type, cible, regle) do update set nom = excluded.nom, constat = excluded.constat, traces = excluded.traces, revu_le = now();
  -- ce qui n'est plus vrai et n'a pas été jugé disparaît ; un mensonge confirmé est gardé un an, puis oublié
  delete from fiabilite_constats where (statut = 'a_verifier' and revu_le < now() - interval '2 days') or (statut <> 'a_verifier' and decide_le < now() - interval '1 year');
  for r in select f.cible_type, f.cible, max(f.nom) nom, sum(fiabilite_poids(g)) poids, string_agg(g.libelle, ' · ' order by g.poids desc) pourquoi
      from fiabilite_constats f join fiabilite_regles g on g.code = f.regle where f.statut = 'a_verifier'
      group by 1, 2 having sum(fiabilite_poids(g)) >= 40 and bool_or(f.prevenu_le is null) loop
    n := n + 1;
    if n <= 5 then
      perform alerter('detecteur', 'attention', 'À vérifier : ' || r.nom, r.pourquoi || '. C’est un doute, pas une preuve.', null, null, 'detecteur-' || md5(r.cible_type || r.cible || r.pourquoi));
      update fiabilite_constats set prevenu_le = now() where cible_type = r.cible_type and cible = r.cible; end if;
  end loop;
  if n > 0 then perform notifier_fondateurs('detecteur', n || ' information(s) douteuse(s) à vérifier', 'Le Détecteur a trouvé des contradictions. Rien n’est bloqué.', '#prive'); end if;
  perform agent_passage('detecteur', (select count(*) filter (where statut = 'a_verifier') || ' doute(s) à vérifier · ' || count(*) filter (where statut = 'mensonge') || ' mensonge(s) confirmé(s) en mémoire' from fiabilite_constats));
  return n; end $f$;

-- Le fondateur juge ; l'agent apprend de sa réponse.
create or replace function public.detecteur_decider(p_id bigint, p_mensonge boolean) returns void
 language plpgsql security definer set search_path to 'public' as $f$
declare c fiabilite_constats; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  select * into c from fiabilite_constats where id = p_id for update;
  if c.id is null or p_mensonge is null then raise exception 'Constat introuvable'; end if;
  if c.statut <> 'a_verifier' then update fiabilite_regles set justes = justes - (c.statut = 'mensonge')::int, fausses = fausses - (c.statut = 'erreur')::int where code = c.regle; end if;
  update fiabilite_constats set statut = case when p_mensonge then 'mensonge' else 'erreur' end, decide_le = now() where id = p_id;
  update fiabilite_regles set justes = justes + p_mensonge::int, fausses = fausses + (not p_mensonge)::int where code = c.regle;
end $f$;

create or replace function public.detecteur_tableau() returns jsonb
 language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  return jsonb_build_object(
    'constats', (select coalesce(jsonb_agg(to_jsonb(x) order by x.statut, x.poids desc), '[]') from (select f.id, f.cible_type, f.nom, g.libelle, f.constat, f.statut, fiabilite_poids(g) poids, f.vu_le
      from fiabilite_constats f join fiabilite_regles g on g.code = f.regle order by (f.statut = 'a_verifier') desc, fiabilite_poids(g) desc limit 100) x),
    'regles', (select jsonb_agg(jsonb_build_object('libelle', g.libelle, 'poids', fiabilite_poids(g), 'depart', g.poids, 'justes', g.justes, 'fausses', g.fausses) order by fiabilite_poids(g) desc) from fiabilite_regles g));
end $f$;

revoke all on function public.fiabilite_poids(public.fiabilite_regles), public.siren_valide(text), public.detecteur_constats(), public.agent_detecteur() from public, anon, authenticated;
revoke all on function public.detecteur_decider(bigint, boolean), public.detecteur_tableau() from public, anon;
grant execute on function public.detecteur_decider(bigint, boolean), public.detecteur_tableau() to authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('detecteur', 'Agent Détecteur', 'Repérer les mensonges et les fausses informations', 'Compare ce que disent les membres, les entreprises et les agents avec les faits. Garde en mémoire les mensonges confirmés et apprend de vos réponses.',
   array['Bloquer un compte','Accuser quelqu’un','Écrire à une personne'], 1, 'base', 'toutes les heures', 70, 'Contrôle') on conflict (code) do nothing;
select cron.schedule('agent-detecteur', '27 * * * *', 'select public.agent_detecteur();');
