-- ============ Migration 12 : le Courtier (demandes d'achat et mises en relation) ============
-- Un client écrit ce qu'il cherche. L'agent Courtier compare avec les produits publiés (catégorie, mots, pays)
-- et prévient le client ET les vendeurs. Les vendeurs voient les demandes ouvertes SANS l'identité du client ;
-- ils proposent par une conversation. MAKCISS garde la relation : personne ne voit les coordonnées de l'autre.

create table public.demandes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profils(id) on delete cascade,
  titre text not null check (char_length(titre) between 3 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  categorie text not null,
  quantite text not null default '' check (char_length(quantite) <= 60),
  budget numeric(12,2) check (budget >= 0),
  devise text not null default 'EUR',
  pays text not null default '' check (char_length(pays) <= 80),
  statut text not null default 'ouverte' check (statut in ('ouverte', 'trouvee', 'fermee')),
  cree_le timestamptz not null default now()
);
create index on public.demandes (statut, categorie);
alter table public.demandes enable row level security;
grant select, insert, update, delete on public.demandes to authenticated;
create policy "mes demandes" on public.demandes for select to authenticated using (client_id = auth.uid() or public.est_fondateur());
create policy "creer demande" on public.demandes for insert to authenticated with check (
  client_id = auth.uid() and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif'));
create policy "modifier demande" on public.demandes for update to authenticated using (client_id = auth.uid() or public.est_fondateur());
create policy "supprimer demande" on public.demandes for delete to authenticated using (client_id = auth.uid() or public.est_fondateur());
create trigger freiner before insert on public.demandes for each row execute function public.freiner('client_id', 'cree_le', '10', '1 day');

create or replace function public.preparer_demande() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.client_id := auth.uid(); new.statut := 'ouverte'; new.cree_le := now();
  elsif not public.est_fondateur() then new.client_id := old.client_id; new.cree_le := old.cree_le; end if;
  return new;
end $$;
create trigger preparer_demande before insert or update on public.demandes for each row execute function public.preparer_demande();

-- Correspondances trouvées par le Courtier.
create table public.correspondances (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references public.demandes(id) on delete cascade,
  produit_id uuid not null references public.produits(id) on delete cascade,
  score smallint not null,
  cree_le timestamptz not null default now(),
  unique (demande_id, produit_id)
);
alter table public.correspondances enable row level security;
grant select on public.correspondances to authenticated;
create policy "voir correspondances" on public.correspondances for select to authenticated using (
  exists (select 1 from public.demandes d where d.id = demande_id and d.client_id = auth.uid())
  or exists (select 1 from public.produits p where p.id = produit_id and p.vendeur_id = auth.uid())
  or public.est_fondateur());

-- Les vendeurs vérifiés voient les demandes ouvertes, sans savoir qui les a faites.
create or replace function public.demandes_ouvertes()
returns table (id uuid, titre text, details text, categorie text, quantite text, budget numeric, devise text, pays text, cree_le timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, d.titre, d.details, d.categorie, d.quantite, d.budget, d.devise, d.pays, d.cree_le
  from public.demandes d
  where d.statut = 'ouverte' and d.client_id <> auth.uid()
    and exists (select 1 from public.profils where id = auth.uid() and statut = 'actif' and role in ('vendeur', 'fondateur'))
  order by d.cree_le desc limit 100;
$$;
revoke execute on function public.demandes_ouvertes() from public, anon;
grant execute on function public.demandes_ouvertes() to authenticated;

-- Un vendeur propose : une conversation s'ouvre entre lui et le client (sans échange de coordonnées).
alter table public.conversations add column demande_id uuid references public.demandes(id) on delete set null;
create or replace function public.proposer_a_demande(p_demande uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.demandes; c uuid; moi uuid := auth.uid();
begin
  if not exists (select 1 from public.profils where id = moi and statut = 'actif' and role in ('vendeur', 'fondateur')) then
    raise exception 'Réservé aux vendeurs vérifiés';
  end if;
  select * into d from public.demandes where id = p_demande and statut = 'ouverte';
  if not found then raise exception 'Cette demande n’est plus ouverte'; end if;
  if d.client_id = moi then raise exception 'C’est votre propre demande'; end if;
  select cv.id into c from public.conversations cv
    join public.participants a on a.conversation_id = cv.id and a.profil_id = moi
    where cv.demande_id = p_demande limit 1;
  if c is null then
    insert into public.conversations (demande_id) values (p_demande) returning id into c;
    insert into public.participants (conversation_id, profil_id) values (c, moi), (c, d.client_id) on conflict do nothing;
    perform public.notifier(d.client_id, 'demande', 'Un vendeur répond à votre recherche', d.titre, '#conversation/' || c);
  end if;
  return c;
end $$;
revoke execute on function public.proposer_a_demande(uuid) from public, anon;
grant execute on function public.proposer_a_demande(uuid) to authenticated;

-- ---------- Agent Courtier ----------
create or replace function public.mots_cles(t text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(distinct m), '{}') from unnest(regexp_split_to_array(lower(coalesce(t, '')), '[^[:alnum:]]+')) m
  where char_length(m) >= 3 and m not in ('les', 'des', 'une', 'pour', 'avec', 'sans', 'dans', 'sur', 'par', 'est', 'qui', 'que', 'pas', 'plus', 'cherche', 'besoin', 'veux', 'voudrais', 'acheter', 'bon', 'bonne', 'prix', 'qualité', 'qualite', 'the', 'and');
$$;

create or replace function public.agent_courtier() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; m integer;
begin
  for r in
    select d.id as demande_id, d.client_id, d.titre as dt, p.id as produit_id, p.vendeur_id, p.titre as pt,
           (case when p.categorie = d.categorie then 2 else 0 end)
         + (select count(*) from unnest(public.mots_cles(d.titre || ' ' || d.details)) x where x = any (public.mots_cles(p.titre || ' ' || p.description)))::int * 2
         + (case when d.pays = '' or cardinality(p.pays_livraison) = 0 or exists (select 1 from unnest(p.pays_livraison) l where lower(l) = lower(d.pays)) then 1 else 0 end)
         + (case when d.budget is null or (p.devise = d.devise and p.prix <= d.budget) then 1 else 0 end) as score
    from public.demandes d join public.produits p on p.statut = 'publie' and p.vendeur_id <> d.client_id
    where d.statut = 'ouverte'
      and not exists (select 1 from public.correspondances c where c.demande_id = d.id and c.produit_id = p.id)
  loop
    -- Il faut au moins un mot en commun : la catégorie seule ne suffit pas.
    if r.score >= 4 and exists (select 1 from unnest(public.mots_cles(r.dt)) x
                                where x = any (public.mots_cles(r.pt || ' ' || (select description from public.produits where id = r.produit_id)))) then
      insert into public.correspondances (demande_id, produit_id, score) values (r.demande_id, r.produit_id, r.score) on conflict do nothing;
      get diagnostics m = row_count;
      if m > 0 then
        n := n + 1;
        perform public.notifier(r.client_id, 'demande', 'Trouvé pour vous : ' || r.pt, 'Correspond à votre recherche « ' || r.dt || ' ».', '#produit/' || r.produit_id);
        perform public.notifier(r.vendeur_id, 'demande', 'Un acheteur cherche ce que vous vendez', 'Recherche : « ' || r.dt || ' ». Votre produit : ' || r.pt || '.', '#vendre');
      end if;
    end if;
  end loop;
  perform public.agent_passage('courtier', (select count(*) from public.correspondances) || ' mise(s) en relation au total, ' ||
    (select count(*) from public.demandes where statut = 'ouverte') || ' demande(s) ouverte(s)');
  return n;
end $$;
revoke execute on function public.agent_courtier() from public, anon, authenticated;

-- Le Courtier réagit tout de suite à une nouvelle demande ou à un produit publié, et repasse toutes les 30 minutes.
create or replace function public.declencher_courtier() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'demandes' and tg_op = 'INSERT' then
    perform public.notifier_fondateurs('demande', 'Nouvelle recherche d’acheteur', new.titre || coalesce(' · ' || nullif(new.pays, ''), ''), '#prive');
  end if;
  perform public.agent_courtier();
  return null;
end $$;
revoke execute on function public.declencher_courtier() from public, anon, authenticated;
create trigger courtier after insert on public.demandes for each row execute function public.declencher_courtier();
create trigger courtier after update of statut on public.produits for each row when (new.statut = 'publie') execute function public.declencher_courtier();

insert into public.prive_postes (code, nom, poste, mission, interdits, lieu, frequence, ordre) values
('courtier', 'Courtier', 'Mise en relation acheteurs ↔ vendeurs',
 'Compare chaque recherche d’acheteur avec les produits publiés (catégorie, mots, pays de livraison, budget) et prévient l’acheteur et le vendeur. Les coordonnées restent cachées : tout passe par MAKCISS.',
 array['Donner les coordonnées d’un membre', 'Négocier un prix', 'Passer une commande à la place du client'], 'base', 'à chaque nouvelle demande et toutes les 30 minutes', 1);
select cron.schedule('agent-courtier', '*/30 * * * *', 'select public.agent_courtier()');

-- L'Orchestrateur surveille aussi le Courtier.
create or replace function public.agent_orchestrateur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; regles integer; attendu interval;
begin
  for r in select p.code, p.nom, a.dernier_passage from public.prive_postes p left join public.prive_agents a on a.nom = p.nom
           where p.lieu = 'base' and p.code not in ('orchestrateur', 'gouverneur') loop
    attendu := case r.code when 'controleur' then interval '1 hour' when 'courtier' then interval '1 hour' when 'sentinelle' then interval '2 hours'
                            when 'suivi' then interval '2 hours' when 'annonceur' then interval '4 hours' when 'analyste' then interval '8 days' else interval '1 day' end;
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
