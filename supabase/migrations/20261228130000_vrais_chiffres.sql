-- De vrais chiffres : les robots et le fondateur ne comptent plus comme des clients.
-- Rien n'est supprimé. Les 7 ouvertures faites par des robots sont gardées dans accords_corrections.

-- 1. La page d'un accord ouverte juste après l'envoi de l'email, c'est l'antivirus du destinataire, pas une personne.
--    Mesuré : 7 ouvertures sur 10 entre 17 et 30 secondes après l'envoi. La vraie visite, plus tard, compte toujours.
create or replace function public.accord_ouvert_par_robot(p_affaire uuid, p_quand timestamptz) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from affaires a join envois e on lower(e.email) = lower(coalesce(a.email_envoye, a.analyse_ia->>'email'))
    where a.id = p_affaire and e.parti_le <= p_quand and e.parti_le > p_quand - interval '3 minutes') $$;
revoke all on function public.accord_ouvert_par_robot(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.accord_vu(p_jeton uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare c accords; a affaires; begin
  update accords set vu_le = now() where jeton = p_jeton and vu_le is null and statut = 'propose' and not accord_ouvert_par_robot(affaire_id, now()) returning * into c; if c.id is null then return; end if;
  select * into a from affaires where id = c.affaire_id;
  perform equipe_dire(a.radar_id, 'Suivi des accords', 'Fondateur', left(c.entreprise, 80) || ' : la page de l’accord a été ouverte.');
  perform notifier_fondateurs('affaire', 'Page d’accord ouverte : ' || left(c.entreprise, 60), 'Quelqu’un a ouvert votre proposition. C’est le bon moment pour appeler.', '#prive/negociateur');
end $$;

create table if not exists public.accords_corrections (
  id bigint generated always as identity primary key,
  accord_id uuid not null references public.accords(id),
  ancien_vu_le timestamptz not null,
  raison text not null,
  le timestamptz not null default now()
);
alter table public.accords_corrections enable row level security;
revoke all on public.accords_corrections from anon, authenticated;
grant select on public.accords_corrections to authenticated;
drop policy if exists "corrections des accords : fondateur" on public.accords_corrections;
create policy "corrections des accords : fondateur" on public.accords_corrections for select to authenticated using (public.est_fondateur());

with faux as (select id, vu_le from public.accords where vu_le is not null and statut = 'propose' and public.accord_ouvert_par_robot(affaire_id, vu_le)),
     garde as (insert into public.accords_corrections (accord_id, ancien_vu_le, raison)
               select id, vu_le, 'Ouverte par un robot moins de 3 minutes après l’envoi' from faux returning accord_id)
update public.accords set vu_le = null where id in (select accord_id from garde);

-- 2. Les clics du fondateur ne sont plus notés, et le même membre ne compte qu'une fois en 10 minutes.
create or replace function public.clic_a_compter(p_produit uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is null or (not exists (select 1 from profils where id = auth.uid() and role = 'fondateur')
    and not exists (select 1 from clics_partenaires where produit_id = p_produit and profil_id = auth.uid() and quand > now() - interval '10 minutes')) $$;
revoke all on function public.clic_a_compter(uuid) from public, anon, authenticated;

create or replace function public.clic_partenaire(p_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin if not exists (select 1 from produits_partenaires where id = p_id and statut = 'publie') or not clic_a_compter(p_id) then return; end if;
 if (select count(*) from clics_partenaires where produit_id = p_id and quand > now() - interval '1 hour') >= 100 or (select count(*) from clics_partenaires where quand > now() - interval '1 hour') >= 3000 then return; end if;
 insert into clics_partenaires (produit_id, profil_id) values (p_id, auth.uid()); end $$;

create or replace function public.ouvrir_produit_partenaire(p_id uuid) returns text
language plpgsql security definer set search_path to 'public' as $$
declare l text; code text;
begin
  select pp.lien, case when pv.accord_preuve like 'Programme officiel%' then null else pv.code_suivi end into l, code from public.produits_partenaires pp join public.partenaires_vente pv on pv.id = pp.partenaire_id
   where pp.id = p_id and pp.statut = 'publie' and pv.statut = 'actif';
  if l is null then raise exception 'Produit indisponible'; end if;
  perform clic_partenaire(p_id);
  if code is null then return l; end if;
  return l || case when position('?' in l) > 0 then '&' else '?' end || 'ref=' || code || '&utm_source=makciss&utm_medium=marketplace';
end $$;

-- 3. Les anciens clics du fondateur restent dans le registre, mais sortent du tableau des recettes.
create or replace function public.recettes_revenu()
 returns table(code text, nom text, essais bigint, signes bigint, gagnes bigint, aujourdhui bigint, objectif integer)
 language sql stable security definer set search_path to 'public' as $$
  with j as (select (date_trunc('day', now() at time zone 'Europe/Madrid')) at time zone 'Europe/Madrid' d)
  select 'appels', 'Appeler des vendeurs', (select count(*) from appels), (select count(*) from appels where resultat = 'oui'), (select count(*) from affaires a where a.etape = 'gagnee' and exists (select 1 from appels p where p.affaire_id = a.id)), (select count(*) from appels, j where le >= j.d), 3
  union all select 'annonces', 'Partager des annonces', (select count(*) from equipe_taches where partagee_le is not null) + (select count(*) from annonces_produits where etat = 'partagee'), (select coalesce(sum(depots), 0) from equipe_taches), 0, (select count(*) from equipe_taches, j where partagee_le >= j.d) + (select count(*) from annonces_produits, j where partagee_le >= j.d), 2
  union all select 'tournee', 'Aller voir des commerces', (select count(*) from tournee_lieux where vu_le is not null), (select count(*) from tournee_lieux where statut in ('interesse','inscrit')), (select count(*) from tournee_lieux where statut = 'inscrit'), (select count(*) from tournee_lieux, j where vu_le >= j.d), 3
  union all select 'invitations', 'Emails aux vendeurs', (select count(*) from affaires where envoye_auto_le is not null), (select count(*) from accords k join affaires a on a.id = k.affaire_id where a.envoye_auto_le is not null and (k.vu_le is not null or k.statut = 'signe')), (select count(*) from affaires where etape = 'gagnee' and envoye_auto_le is not null), (select count(*) from affaires, j where envoye_auto_le >= j.d), 0
  union all select 'demandes', 'Demandes de clients', (select count(*) from besoins), (select count(*) from besoins where statut in ('propose','termine')), 0, (select count(*) from besoins, j where cree_le >= j.d), 1
  union all select 'boutique', 'Produits sans stock', (select count(*) from cj_produits where produit_id is not null) + (select count(*) from produits_partenaires where statut = 'publie'), (select count(*) from clics_partenaires c where not exists (select 1 from profils f where f.id = c.profil_id and f.role = 'fondateur')) + (select count(*) from reservations), (select count(*) from ventes_partenaires) + (select count(*) from reservations where statut in ('payee','commandee','livree')) + (select count(*) from commandes c join cj_produits p on p.produit_id = c.produit_id where c.statut = 'livree'), (select count(*) from produits p, j where p.cree_le >= j.d and exists (select 1 from cj_produits c where c.produit_id = p.id)), 1 $$;

-- 4. Un membre ne peut plus créer de fausses vidéos dans les compteurs de MAKCISS TV.
create or replace function public.tv_ia_vue(p_id text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce(p_id, '') !~ '^[a-z]+-[a-zA-Z0-9-]{6,70}$' then return; end if;
  update tv_ia_vues set nb = nb + 1 where video_id = p_id;
  if found or (select count(*) from tv_ia_vues) >= 5000 then return; end if;
  insert into tv_ia_vues (video_id, nb) values (p_id, 1) on conflict (video_id) do update set nb = tv_ia_vues.nb + 1;
end $$;

-- 5. Les « j'aime » : chacun ne lit que les siens. Le total reste public, par compteurs_produits.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'produits_jaime' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.produits_jaime', r.policyname); end loop; end $$;
create policy "mes j'aime" on public.produits_jaime for select to authenticated using (profil_id = auth.uid());
revoke select on public.produits_jaime from anon;
