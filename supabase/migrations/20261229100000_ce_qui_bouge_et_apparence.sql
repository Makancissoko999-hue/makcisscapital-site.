-- 1. « Ce qui bouge » : chaque chiffre avec sa hausse ou sa baisse, calculé sur les vraies dates de la base.
-- 2. « Couleurs et message » : le fondateur change l'apparence du site lui-même, sans IA. Chaque version est gardée.

create or replace function public.mouvements_fondateur()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare j0 timestamptz := date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'; auj date := (now() at time zone 'Europe/Paris')::date;
  fond uuid[]; lignes jsonb; fil jsonb;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select coalesce(array_agg(id), '{}') into fond from profils where role::text = 'fondateur';
  with ev(cle, le) as (
      select 'membres', cree_le from profils where role::text <> 'fondateur' and cree_le > now() - interval '15 days'
      union all select 'commandes', cree_le from commandes where cree_le > now() - interval '15 days' and client_id <> all(fond)
      union all select 'clics', quand from clics_partenaires where quand > now() - interval '15 days' and (profil_id is null or profil_id <> all(fond))
      union all select 'questions', cree_le from assistance_messages where de = 'membre' and cree_le > now() - interval '15 days'
      union all select 'emails', parti_le from envois where parti_le > now() - interval '15 days'
      union all select 'appels', le from appels where le > now() - interval '15 days'
      union all select 'accords_ouverts', vu_le from accords where vu_le > now() - interval '15 days'
      union all select 'accords_signes', signe_le from accords where signe_le > now() - interval '15 days'
      union all select 'affaires', cree_le from affaires where cree_le > now() - interval '15 days'
      union all select 'videos', cree_le from videos where cree_le > now() - interval '15 days'
      union all select 'lecons', cree_le from prive_academie where cree_le > now() - interval '15 days'
      union all select 'passages', le from agents_historique where le > now() - interval '15 days'),
    parjour as (
      select cle, (le at time zone 'Europe/Paris')::date j, count(*)::int nb from ev group by 1, 2
      union all select 'visites', jour, sum(nb)::int from produits_vues where jour > auj - 15 group by 2),
    cles(cle, rang, heure) as (values ('visites', 1, false), ('clics', 2, true), ('commandes', 3, true), ('membres', 4, true), ('questions', 5, true), ('affaires', 6, true), ('emails', 7, true),
      ('appels', 8, true), ('accords_ouverts', 9, true), ('accords_signes', 10, true), ('videos', 11, true), ('lecons', 12, true), ('passages', 13, true))
  select jsonb_agg(jsonb_build_object('cle', c.cle,
      'jour', coalesce((select nb from parjour p where p.cle = c.cle and p.j = auj), 0),
      -- Hier à la même heure : on ne compare jamais une journée entamée à une journée entière
      'hier', case when c.heure then (select count(*) from ev e where e.cle = c.cle and e.le >= j0 - interval '1 day' and e.le < now() - interval '1 day') end,
      'semaine', coalesce((select sum(nb) from parjour p where p.cle = c.cle and p.j between auj - 6 and auj), 0),
      'avant', coalesce((select sum(nb) from parjour p where p.cle = c.cle and p.j between auj - 13 and auj - 7), 0),
      'jours', (select jsonb_agg(coalesce((select nb from parjour p where p.cle = c.cle and p.j = g.j::date), 0) order by g.j) from generate_series(auj - 13, auj, interval '1 day') g(j))) order by c.rang)
    into lignes from cles c;
  select jsonb_agg(x order by x.le desc) into fil from (
    select * from (
      (select h.le, 'agent' genre, coalesce(a.nom, 'Agent') qui, left(concat_ws(' : ', nullif(h.fait, ''), nullif(h.detail, '')), 200) quoi from agents_historique h left join agents_ia a on a.id = h.agent order by h.le desc limit 40)
      union all (select t.le, 'trace', t.acteur, left(concat_ws(' : ', t.action, t.cible), 200) from trace_revenus t order by t.id desc limit 15)
      union all (select c.cree_le, 'commande', 'Commande', left(coalesce(c.numero, ''), 60) from commandes c order by c.cree_le desc limit 10)
      union all (select p.cree_le, 'membre', 'Nouveau membre', left(coalesce(p.nom, ''), 80) from profils p where p.role::text <> 'fondateur' order by p.cree_le desc limit 10)) z
    order by le desc limit 40) x;
  return jsonb_build_object('le', now(), 'lignes', coalesce(lignes, '[]'), 'fil', coalesce(fil, '[]'), 'arret', agents_arretes());
end $$;
revoke all on function public.mouvements_fondateur() from public, anon;
grant execute on function public.mouvements_fondateur() to authenticated;

-- Chaque ligne est une version ; la dernière est en ligne. Rien ne s'efface.
create table if not exists public.site_apparence (
  id bigint generated always as identity primary key,
  valeur jsonb not null check (jsonb_typeof(valeur) = 'object' and length(valeur::text) <= 2000),
  cree_le timestamptz not null default now());
alter table public.site_apparence enable row level security;
revoke all on public.site_apparence from public, anon, authenticated;

create or replace function public.apparence_lire()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce((select valeur from site_apparence order by id desc limit 1), '{}'::jsonb) $$;
revoke all on function public.apparence_lire() from public;
grant execute on function public.apparence_lire() to anon, authenticated;

create or replace function public.apparence_versions()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'valeur', valeur, 'cree_le', cree_le) order by id desc) from (select * from site_apparence order by id desc limit 15) v), '[]'::jsonb);
end $$;
revoke all on function public.apparence_versions() from public, anon;
grant execute on function public.apparence_versions() to authenticated;

create or replace function public.apparence_regler(p_valeur jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c text := upper(p_valeur->>'couleur'); a jsonb := p_valeur->'annonce'; t text; l text; v jsonb; lum numeric := 0; x numeric; i int;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if c is not null then
    if c !~ '^#[0-9A-F]{6}$' then raise exception 'Cette couleur ne se lit pas'; end if;
    -- Le texte blanc doit rester lisible sur la couleur choisie (contraste 4,5 au moins)
    for i in 0..2 loop
      x := ('x' || substr(c, 2 + i * 2, 2))::bit(8)::int / 255.0;
      x := case when x <= 0.03928 then x / 12.92 else power((x + 0.055) / 1.055, 2.4) end;
      lum := lum + x * (array[0.2126, 0.7152, 0.0722])[i + 1];
    end loop;
    if 1.05 / (lum + 0.05) < 4.5 then raise exception 'Couleur trop claire : le texte blanc ne se lirait plus. Choisissez plus foncé.'; end if;
  end if;
  if coalesce(p_valeur->>'coins', 'doux') not in ('droits', 'doux', 'ronds') then raise exception 'Forme inconnue'; end if;
  t := left(btrim(regexp_replace(coalesce(a->>'texte', ''), '\s+', ' ', 'g')), 160); l := nullif(btrim(coalesce(a->>'lien', '')), '');
  if l is not null and l !~ '^(https://(www\.)?makcisscapital\.com(/|$)|[a-z0-9-]+\.html([?#].*)?$)' then raise exception 'Le lien doit mener à une page de MAKCISS CAPITAL'; end if;
  if coalesce((a->>'marche')::boolean, false) and t = '' then raise exception 'Écrivez le message'; end if;
  v := jsonb_strip_nulls(jsonb_build_object('couleur', c, 'coins', coalesce(p_valeur->>'coins', 'doux'),
    'annonce', case when t <> '' then jsonb_build_object('texte', t, 'lien', l, 'marche', coalesce((a->>'marche')::boolean, false)) end));
  insert into site_apparence(valeur) values (v);
  return v;
end $$;
revoke all on function public.apparence_regler(jsonb) from public, anon;
grant execute on function public.apparence_regler(jsonb) to authenticated;
