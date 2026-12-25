-- Agent Gardien des connexions : l'état réel de chaque connexion, et une seule alerte par coupure.
-- Il ne lit aucune clé, ne se connecte à la place de personne et ne supprime rien.
create table if not exists public.connexions_etat (
  code text primary key, nom text not null,
  etat text not null check (etat in ('ok','a_refaire','panne','attente')),
  detail text not null default '', lien text not null default '#prive',
  depuis timestamptz not null default now(), vu_le timestamptz not null default now(), prevenu_le timestamptz);
alter table public.connexions_etat enable row level security;
revoke all on public.connexions_etat from public, anon, authenticated;

create or replace function public.connexions_constats()
 returns table(code text, nom text, etat text, detail text, lien text)
 language sql stable security definer set search_path to 'public' as $f$
  with r as (select cle, nullif(valeur, '')::jsonb v from prive_config where cle in ('awin','buffer','buffer_mg','telegram','meta_page')),
  -- les trois derniers envois terminés de chaque réseau
  e as (select x.reseau, count(*) n, count(*) filter (where x.statut = 'refusee') refus, (array_agg(x.erreur order by x.cree_le desc))[1] erreur
    from (select d.*, row_number() over (partition by d.reseau order by d.cree_le desc) rang from diffusions d where d.reseau in ('facebook','instagram') and d.statut in ('publiee','refusee') and d.cree_le > coalesce((select updated_at from vault.secrets where name = 'meta_page'), '-infinity')) x where x.rang <= 3 group by 1)
  select 'awin', 'Awin', case when a.v is null then 'attente' when a.v->>'etat' <> 'echec' then 'ok' when a.v->>'erreur' ~* 'awin répond 40[0-9]' then 'a_refaire' else 'panne' end,
    case when a.v is null then 'L’adresse du catalogue n’a jamais été donnée.' when a.v->>'etat' <> 'echec' then 'Catalogue relié.' when a.v->>'erreur' ~* 'awin répond 40[0-9]' then 'Awin refuse l’adresse du catalogue : il faut la recopier.' else 'Le dernier passage a échoué. L’agent réessaie seul.' end, '#prive/r-centre-des-revenus-sans-stock'
    from (select (select v from r where cle = 'awin') v) a
  union all
  select n.c, n.nom, case when (select v from r where cle = 'meta_page') is null then 'attente' when coalesce(e.n, 0) < 3 or e.refus < e.n then 'ok' when e.erreur ~* 'permission|access token|session|expired|oauth' then 'a_refaire' else 'panne' end,
    case when (select v from r where cle = 'meta_page') is null then 'Aucune page reliée.' when coalesce(e.n, 0) < 3 or e.refus < e.n then 'Page reliée.' when e.erreur ~* 'permission|access token|session|expired|oauth' then 'Facebook demande une nouvelle autorisation.' else 'Les derniers envois sont refusés. L’agent réessaie seul.' end, '#prive/r-mes-reseaux-facebook-et-instagram'
    from (values ('facebook','Facebook'), ('instagram','Instagram')) n(c, nom) left join e on e.reseau = n.c
  union all
  select n.c, n.nom, case when s.v is null then 'attente' when s.v->>'etat' = 'ok' then 'ok' else 'a_refaire' end,
    case when s.v is null then 'Jamais relié.' when s.v->>'etat' = 'ok' then 'Compte relié.' else 'Le compte ne répond plus : il faut le relier encore une fois.' end, '#prive/r-mes-reseaux-facebook-et-instagram'
    from (values ('buffer','TikTok (compte du site)'), ('buffer_mg','TikTok (compte personnel)'), ('telegram','Telegram')) n(c, nom) left join r s on s.cle = n.c
  union all
  select 'cj', 'CJ Dropshipping', case when not c.cle then 'attente' when c.resultat ~* '1600001|clé refus' then 'a_refaire' when c.arret then 'panne' else 'ok' end,
    case when not c.cle then 'La clé CJ manque.' when c.resultat ~* '1600001|clé refus' then 'CJ refuse la clé : il faut la recopier.' when c.arret then 'La clé est là, mais aucun nouveau produit n’arrive. L’agent réessaie seul.' else 'Clé acceptée.' end, '#prive/cj'
    from (select exists (select 1 from vault.secrets where name = 'cj_cle') cle, coalesce((select resultat from prive_agents where nom = 'Agent CJ'), '') resultat, exists (select 1 from surveillance where tache = 'agent-cj') arret) c
$f$;

create or replace function public.agent_connexions()
 returns integer language plpgsql security definer set search_path to 'public' as $f$
declare r record; n int := 0; begin
  perform pg_advisory_xact_lock(778125);
  if agents_arretes() then perform agent_passage('connexions', 'Repos décidé par le fondateur'); return 0; end if;
  insert into connexions_etat as c (code, nom, etat, detail, lien) select x.code, x.nom, x.etat, x.detail, x.lien from connexions_constats() x
    on conflict (code) do update set nom = excluded.nom, detail = excluded.detail, lien = excluded.lien, vu_le = now(),
      depuis = case when c.etat = excluded.etat then c.depuis else now() end, etat = excluded.etat,
      -- l'alerte ne se réarme que si la connexion est vraiment revenue
      prevenu_le = case when excluded.etat = 'ok' then null else c.prevenu_le end;
  -- une seule notification par coupure ; deux réseaux du même endroit partent ensemble
  for r in select c.lien, string_agg(c.nom, ' et ' order by c.nom) noms, min(c.detail) detail from connexions_etat c where c.etat = 'a_refaire' and c.prevenu_le is null group by c.lien loop
    perform notifier_fondateurs('alerte', 'À reconnecter : ' || r.noms, r.detail || ' Touchez ici : une seule fois suffit.', r.lien);
    update connexions_etat set prevenu_le = now() where connexions_etat.lien = r.lien and etat = 'a_refaire' and prevenu_le is null; n := n + 1;
  end loop;
  perform agent_passage('connexions', (select count(*) filter (where etat = 'ok') || ' connexion(s) en marche sur ' || count(*)
    || coalesce(' · à refaire : ' || string_agg(nom, ', ' order by nom) filter (where etat = 'a_refaire'), '') || coalesce(' · panne, essai automatique : ' || string_agg(nom, ', ' order by nom) filter (where etat = 'panne'), '')
    || coalesce(' · jamais reliée : ' || string_agg(nom, ', ' order by nom) filter (where etat = 'attente'), '') from connexions_etat));
  return n; end $f$;

revoke all on function public.connexions_constats() from public, anon, authenticated;
revoke all on function public.agent_connexions() from public, anon, authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre, service) values
  ('connexions', 'Agent Gardien des connexions', 'Vérifier que chaque connexion tient', 'Contrôle Awin, Facebook, Instagram, TikTok, Telegram et CJ. Prévient une seule fois quand une connexion doit être refaite, et se tait quand tout marche.',
   array['Saisir un mot de passe','Changer une clé','Supprimer une connexion'], 1, 'base', 'toutes les 15 minutes', 69, 'Contrôle') on conflict (code) do nothing;
select cron.schedule('agent-connexions', '5,20,35,50 * * * *', 'select public.agent_connexions();');
