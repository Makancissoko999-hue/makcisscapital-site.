-- Mes appels : une seule liste, une seule offre (aide sur les appels d'offres), un seul compteur.
-- Les agents avaient déjà trouvé des numéros (prive_fiches_appel), mais aucun écran ne les montrait.
-- Rien n'est supprimé. Aucun email, aucun appel automatique : une personne appelle.

-- 1. Les entreprises à appeler : une ligne par entreprise, date la plus proche.
create or replace function public.appels_liste()
returns table(affaire_id uuid, accord_id uuid, entreprise text, langue text, telephone text, numero_source text, ouvert_le timestamptz, avis text, raison text,
  marche text, acheteur text, pays text, date_limite date, lien text, pct numeric, a_rappeler boolean)
language sql stable security definer set search_path to 'public' as $$
  select u.affaire_id, u.accord_id, u.entreprise, u.langue, u.telephone, u.numero_source, u.ouvert_le, u.avis, u.raison, u.marche, u.acheteur, u.pays, u.date_limite, u.lien, u.pct, u.a_rappeler
  from (
    select distinct on (lower(k.entreprise)) a.id affaire_id, k.id accord_id, k.entreprise, k.langue,
      case when faux.oui then null else coalesce(f.telephone, case when c.sur is distinct from 'douteux' then c.telephone end) end telephone,
      case when faux.oui then null when f.telephone is not null then f.source_url when c.sur is distinct from 'douteux' then c.site end numero_source,
      k.vu_le ouvert_le, f.avis, f.raison, produit_langue(r.titre, k.langue) marche, r.acheteur, r.pays, r.date_limite, r.lien, k.commission_pct pct,
      exists (select 1 from appels p where p.affaire_id = a.id and p.resultat = 'rappeler') a_rappeler
    from accords k join affaires a on a.id = k.affaire_id join prive_radar r on r.id = a.radar_id
      left join prive_fiches_appel f on f.accord_id = k.id
      left join prive_contacts c on c.nom = a.fournisseur_nom
      -- « Mauvais numéro » écarte ce numéro, pas l'entreprise ; un numéro corrigé ensuite est repris.
      cross join lateral (select exists (select 1 from appels p where p.affaire_id = a.id and p.resultat = 'mauvais' and p.le > coalesce(f.cherche_le, '-infinity')) oui) faux
    where k.statut = 'propose' and r.date_limite >= current_date + 5
      and a.etape not in ('refusee', 'declinee', 'expiree', 'gagnee', 'conclue', 'discussion', 'reponse_recue')
      and f.avis is distinct from 'ne_correspond_pas'
      -- Une entreprise qui a répondu oui ou non n'est plus rappelée, même pour un autre achat.
      and not exists (select 1 from appels p join affaires b on b.id = p.affaire_id where lower(b.fournisseur_nom) = lower(a.fournisseur_nom)
        and (p.resultat in ('oui', 'non') or (p.resultat = 'rappeler' and p.le > now() - interval '20 hours')))
      and not exists (select 1 from affaires b where lower(b.fournisseur_nom) = lower(a.fournisseur_nom) and b.etape in ('refusee', 'declinee'))
    order by lower(k.entreprise), (f.avis = 'correspond') desc nulls last, (k.vu_le is not null) desc, r.date_limite
  ) u
  order by u.a_rappeler desc, (u.ouvert_le is not null) desc, (u.avis = 'correspond') desc nulls last, (u.telephone is not null) desc, (u.langue in ('fr', 'es')) desc, u.date_limite $$;
revoke all on function public.appels_liste() from public, anon, authenticated;

-- 2. L'écran du fondateur : la liste, les « oui » à faire signer, et les vrais chiffres des 14 jours.
create or replace function public.appels_du_jour() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare debut timestamptz; begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select min(le) into debut from appels;
  return jsonb_build_object(
    'debut', debut, 'jour', case when debut is null then 0 else (now() at time zone 'Europe/Madrid')::date - (debut at time zone 'Europe/Madrid')::date + 1 end,
    'appelees', (select count(distinct lower(a.fournisseur_nom)) from appels p join affaires a on a.id = p.affaire_id where p.resultat <> 'mauvais'),
    'oui', (select count(distinct lower(a.fournisseur_nom)) from appels p join affaires a on a.id = p.affaire_id where p.resultat = 'oui'),
    'signes', (select count(*) from accords k where k.statut = 'signe' and exists (select 1 from appels p where p.affaire_id = k.affaire_id)),
    'aujourdhui', (select count(*) from appels where (le at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date),
    'raisons', (select coalesce(jsonb_agg(jsonb_build_object('raison', x.raison, 'n', x.n) order by x.n desc), '[]') from (select coalesce(nullif(split_part(note, ' · ', 1), ''), 'Sans raison notée') raison, count(*) n from appels where resultat = 'non' group by 1) x),
    'a_signer', (select coalesce(jsonb_agg(jsonb_build_object('entreprise', k.entreprise, 'jeton', k.jeton, 'langue', k.langue, 'vu_le', k.vu_le, 'date_limite', r.date_limite) order by r.date_limite), '[]')
      from accords k join affaires a on a.id = k.affaire_id join prive_radar r on r.id = a.radar_id
      where k.statut = 'propose' and a.etape = 'discussion' and r.date_limite >= current_date and exists (select 1 from appels p where p.affaire_id = a.id and p.resultat = 'oui')),
    'liste', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from appels_liste() l)); end $$;
revoke all on function public.appels_du_jour() from public, anon;
grant execute on function public.appels_du_jour() to authenticated;

-- 3. Le fondateur écrit le bon numéro quand l'agent ne l'a pas trouvé.
create or replace function public.noter_numero(p_accord uuid, p_telephone text) returns text
language plpgsql security definer set search_path to 'public' as $$
declare t text := trim(coalesce(p_telephone, '')); begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if t !~ '^\+?[0-9 .()-]{8,22}$' or length(regexp_replace(t, '\D', '', 'g')) not between 8 and 15 then raise exception 'Ce numéro n’est pas complet.'; end if;
  if not exists (select 1 from accords where id = p_accord) then raise exception 'Entreprise introuvable'; end if;
  insert into prive_fiches_appel (accord_id, telephone, source_url, cherche_le) values (p_accord, t, null, now())
    on conflict (accord_id) do update set telephone = excluded.telephone, source_url = null, demande = null, cherche_le = now();
  perform tracer('Fondateur', 'numéro ajouté', (select entreprise from accords where id = p_accord), null);
  return 'ok'; end $$;
revoke all on function public.noter_numero(uuid, text) from public, anon;
grant execute on function public.noter_numero(uuid, text) to authenticated;

-- 4. Le plan du jour et l'alerte du matin utilisent la même liste : un seul chiffre partout.
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.plan_du_jour()'::regprocedure);
  if position('appels_liste()' in d) = 0 then
    n := regexp_replace(d, '''a_appeler'', \(select count\(\*\) from affaires a join prive_contacts.*?interval ''20 hours''\)\)\)', '''a_appeler'', (select count(*) from appels_liste() where telephone is not null)');
    if n = d then raise exception 'plan_du_jour a changé : à revoir'; end if;
    execute n;
  end if;
  d := pg_get_functiondef('public.agent_fiches_appel()'::regprocedure);
  if position('appels_liste()' in d) = 0 then
    n := regexp_replace(d, 'select string_agg\(l, '' · ''\) into liste from \(.*?limit 5\) z;',
      'select string_agg(z.entreprise || '' : '' || z.telephone || '' (limite '' || to_char(z.date_limite, ''DD/MM'') || '')'', '' · '') into liste from (select * from appels_liste() where telephone is not null limit 5) z;');
    if n = d then raise exception 'agent_fiches_appel a changé : à revoir'; end if;
    execute n;
  end if;
end $$;
