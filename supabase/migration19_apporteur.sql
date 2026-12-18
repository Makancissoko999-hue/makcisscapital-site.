-- Migration 19 : le radar devient un chasseur de clients.
-- Chaque achat public de marchandises est classé dans un secteur du marché, puis l'agent Apporteur d'affaires
-- prévient les vendeurs MAKCISS qui vendent ce produit. Il ne répond à aucun appel d'offres et ne contacte aucun acheteur.
alter table public.prive_radar add column if not exists secteur text;
create index if not exists prive_radar_secteur on public.prive_radar (secteur, date_limite);

-- Les anciennes lignes hors marché (travaux, conseil, sans secteur) et l'actualité générale sont retirées
delete from public.prive_radar where secteur is null;
delete from public.prive_actualites where source like 'ONU Info%';

create table if not exists public.radar_envois (
  radar_id text not null references public.prive_radar(id) on delete cascade,
  vendeur_id uuid not null references public.profils(id) on delete cascade,
  envoye_le timestamptz not null default now(),
  primary key (radar_id, vendeur_id)
);
alter table public.radar_envois enable row level security;
drop policy if exists envois_fondateur on public.radar_envois;
create policy envois_fondateur on public.radar_envois for select to authenticated using (public.est_fondateur());
grant select on public.radar_envois to authenticated;

-- Opportunités ouvertes dans les secteurs où le vendeur a des produits publiés
create or replace function public.opportunites_pour_moi() returns table (id text, zone text, titre text, acheteur text, pays text, secteur text, publie date, date_limite date, lien text)
language sql stable security definer set search_path = public as $$
  select r.id, r.zone, r.titre, r.acheteur, r.pays, r.secteur, r.publie, r.date_limite, r.lien
  from public.prive_radar r
  where r.secteur in (select distinct categorie from public.produits where vendeur_id = auth.uid() and statut = 'publie')
    and coalesce(r.date_limite, r.publie + 30, current_date) >= current_date
    and exists (select 1 from public.profils where id = auth.uid() and role = 'vendeur' and statut = 'actif')
  order by r.date_limite nulls last, r.publie desc limit 60;
$$;
revoke execute on function public.opportunites_pour_moi() from public, anon;
grant execute on function public.opportunites_pour_moi() to authenticated;

-- Fondateur : combien de vendeurs peuvent répondre à chaque opportunité
create or replace function public.vendeurs_par_secteur() returns table (secteur text, vendeurs bigint)
language sql stable security definer set search_path = public as $$
  select categorie, count(distinct vendeur_id) from public.produits where statut = 'publie' and public.est_fondateur() group by categorie;
$$;
revoke execute on function public.vendeurs_par_secteur() from public, anon;
grant execute on function public.vendeurs_par_secteur() to authenticated;

insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('apporteur', 'Apporteur d’affaires', 'Trouver des clients pour nos vendeurs',
   'Prend chaque achat public de marchandises trouvé par les radars (riz, tissus, matériaux, machines, véhicules…) et prévient les vendeurs MAKCISS qui vendent ce produit, avec le pays, l’acheteur et la date limite. 3 opportunités par vendeur et par jour au maximum.',
   array['Répondre à un appel d’offres', 'Contacter un acheteur', 'Promettre un prix ou un délai', 'Toucher à l’argent'], 1, 'base', 'toutes les 3 heures', 10)
on conflict (code) do update set mission = excluded.mission, interdits = excluded.interdits, frequence = excluded.frequence;
update public.prive_postes set mission = 'Lit les achats publics de marchandises de l’Union européenne (journal officiel TED) et ne garde que ceux de nos secteurs : nourriture, agriculture, tissus, électronique, matériaux, machines, véhicules, mobilier, beauté.' where code = 'radar_europe';
update public.prive_postes set mission = 'Lit les achats de marchandises des projets financés par la Banque mondiale dans le monde (dont l’Afrique) et ne garde que ceux de nos secteurs.' where code = 'radar_monde';
update public.prive_postes set mission = 'Relève les nouvelles du commerce mondial (Organisation mondiale du commerce), sans actualité de guerre ou de faits divers.' where code = 'veille';

create or replace function public.agent_apporteur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; opp integer := 0;
begin
  for r in
    select o.id, o.titre, o.pays, o.zone, o.secteur, o.date_limite, v.vendeur_id
    from public.prive_radar o
    join (select distinct p.vendeur_id, p.categorie from public.produits p join public.profils f on f.id = p.vendeur_id
          where p.statut = 'publie' and f.statut = 'actif') v on v.categorie = o.secteur
    where o.secteur is not null and o.releve_le > now() - interval '3 days'
      and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 3
      and not exists (select 1 from public.radar_envois e where e.radar_id = o.id and e.vendeur_id = v.vendeur_id)
    order by o.date_limite nulls last
  loop
    if (select count(*) from public.radar_envois where vendeur_id = r.vendeur_id and envoye_le > now() - interval '1 day') >= 3 then continue; end if;
    insert into public.radar_envois (radar_id, vendeur_id) values (r.id, r.vendeur_id);
    perform public.notifier(r.vendeur_id, 'opportunite', 'Un acheteur cherche : ' || left(r.titre, 80),
      coalesce(r.pays, r.zone) || ' · ' || r.secteur || coalesce(' · date limite ' || to_char(r.date_limite, 'DD/MM/YYYY'), '') || '. Voir dans Mes produits > Opportunités.', '#vendre');
    n := n + 1;
  end loop;
  select count(*) into opp from public.prive_radar where secteur is not null and coalesce(date_limite, publie + 30, current_date) >= current_date;
  perform public.agent_passage('apporteur', opp || ' opportunité(s) ouvertes dans nos secteurs, ' || n || ' vendeur(s) prévenu(s)');
  return n;
end $$;
revoke execute on function public.agent_apporteur() from public, anon, authenticated;
select cron.unschedule('agent-apporteur') where exists (select 1 from cron.job where jobname = 'agent-apporteur');
select cron.schedule('agent-apporteur', '47 */3 * * *', 'select public.agent_apporteur()');
