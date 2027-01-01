-- L'Agent Gumroad surveille les ventes : il prévient à chaque vente, garde un relevé par jour, réessaie après une panne passagère,
-- prépare seul le brouillon d'un nouveau produit contrôlé, et dit pourquoi un produit ne se vend pas. Il ne met jamais en vente et ne change aucun prix.
alter table public.vitrines add column en_vente_le timestamptz, add column conseil_le timestamptz, add column conseil text;
update public.vitrines set en_vente_le = coalesce(maj_le, now()) where statut = 'en_vente';
create table public.vitrines_jours (numerique text not null references public.numeriques(cle) on delete cascade, jour date not null default current_date, ventes int not null, primary key (numerique, jour));
alter table public.vitrines_jours enable row level security; revoke all on public.vitrines_jours from anon, authenticated;

create or replace function public.vitrine_suivre() returns trigger language plpgsql security definer set search_path to 'public' as $f$ declare nom text; n int; begin
  if new.statut = 'en_vente' and old.statut is distinct from 'en_vente' then new.en_vente_le := now(); new.conseil := null; new.conseil_le := null; end if;
  if new.ventes is not null then
    insert into vitrines_jours (numerique, ventes) values (new.numerique, new.ventes) on conflict (numerique, jour) do update set ventes = excluded.ventes;
    n := new.ventes - coalesce(old.ventes, 0);
    if n > 0 then
      select noms->>'fr' into nom from numeriques where cle = new.numerique; new.conseil := null;
      perform notifier_fondateurs('produit', case when coalesce(old.ventes, 0) = 0 then 'Première vente sur Gumroad' else 'Nouvelle vente sur Gumroad' end, '« ' || nom || ' » : ' || n || ' vente(s) de plus, ' || new.ventes || ' en tout. Gumroad a envoyé les fichiers au client.', '#prive/equipes');
    end if;
  end if; return new; end $f$;
create trigger vitrine_suivre before update on public.vitrines for each row execute function public.vitrine_suivre();

create or replace function public.gumroad_surveiller() returns text language plpgsql security definer set search_path to 'public' as $f$ declare r record; prets int := 0; repris int; conseils int := 0; vus int; mesure boolean; c text; begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if agents_arretes() or coalesce((select valeur from prive_config where cle = 'gumroad'), '') not like '%"ok"%' then return 'en attente'; end if;
  -- Un produit contrôlé, sans faute, avec sa fiche : le brouillon se prépare seul. La vente attend le fondateur.
  insert into vitrines (numerique, prix, empreinte)
    select n.cle, coalesce(n.prix, n.prix_conseille), coalesce(n.propose->>'empreinte', n.empreinte) from numeriques n
    where n.fiche is not null and coalesce(n.propose->'fichiers', n.fichiers) is not null and coalesce(n.propose->'controle', n.controle)->>'fautes' = '0'
      and coalesce(n.prix, n.prix_conseille) between 1 and 500 and not exists (select 1 from vitrines v where v.numerique = n.cle);
  get diagnostics prets = row_count;
  -- Une panne passagère mérite un nouvel essai le lendemain. Un refus de Gumroad attend le fondateur.
  update vitrines set essais = 0, erreur = null where statut in ('a_preparer','a_vendre','a_retirer') and essais >= 4 and erreur ~* 'pas de réponse|timed? ?out|envoi refusé|network|connexion' and coalesce(maj_le, decide_le) < now() - interval '20 hours';
  get diagnostics repris = row_count;
  -- En vente depuis sept jours sans vente : regarder les visites avant de toucher au prix
  select exists (select 1 from visites_pages where jour >= current_date - 7) into mesure;
  for r in select v.*, n.noms->>'fr' nom, replace(lower(n.noms->>'fr'), ' ', '-') page from vitrines v join numeriques n on n.cle = v.numerique
    where v.statut = 'en_vente' and v.en_vente_le < now() - interval '7 days' and (v.conseil_le is null or v.conseil_le < now() - interval '14 days')
      and coalesce(v.ventes, 0) - coalesce((select j.ventes from vitrines_jours j where j.numerique = v.numerique and j.jour <= current_date - 7 order by j.jour desc limit 1), 0) = 0 for update of v loop
    select coalesce(sum(nb), 0) into vus from visites_pages where jour >= current_date - 7 and page ilike '%' || r.page || '%';
    c := case when not mesure then 'Aucune vente en sept jours. Les visites ne sont pas encore mesurées : je ne peux pas dire pourquoi.'
      when vus < 30 then 'Aucune vente en sept jours, et ' || vus || ' visite(s) de sa page sur notre site. Trop peu de gens l’ont vu : il faut le montrer, pas baisser son prix.'
      else 'Aucune vente en sept jours, avec ' || vus || ' visite(s) de sa page sur notre site. Les gens regardent sans acheter : il faut revoir la première image, les mots et le prix, une seule chose à la fois.' end;
    update vitrines set conseil = c, conseil_le = now() where numerique = r.numerique;
    perform notifier_fondateurs('produit', '« ' || r.nom || ' » ne se vend pas encore', c, '#prive/equipes'); conseils := conseils + 1;
  end loop;
  if prets + repris > 0 then perform lancer_gumroad(); end if;
  return prets || ' brouillon(s) préparé(s), ' || repris || ' reprise(s), ' || conseils || ' conseil(s)'; end $f$;
revoke all on function public.vitrine_suivre(), public.gumroad_surveiller() from public, anon, authenticated;
update public.prive_postes set mission = 'Prépare seul le brouillon des produits contrôlés, compte les ventes chaque heure, prévient à chaque vente, réessaie après une panne et dit pourquoi un produit ne se vend pas. Met en vente seulement après votre accord.' where code = 'gumroad';
select cron.schedule('agent-gumroad-surveille', '12 6 * * *', 'select public.gumroad_surveiller()');
