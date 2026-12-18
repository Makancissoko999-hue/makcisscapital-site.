-- ============ Migration 7 : clés d'agents ============
-- Les agents (sur l'ordinateur du fondateur ou dans GitHub) n'ont jamais la clé maître de la base.
-- Le fondateur crée une « clé agent » dans son espace privé : seule son empreinte SHA-256 est gardée ici.
-- Avec cette clé, un agent peut SEULEMENT déposer dans le Radar, les Actualités, l'état des agents
-- et l'Académie (marqué « agent »). Il ne peut rien lire, rien supprimer, rien toucher d'autre.
create extension if not exists pgcrypto with schema extensions;

create table public.prive_cles_agents (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 2 and 60),
  empreinte text not null unique check (empreinte ~ '^[0-9a-f]{64}$'),
  revoquee boolean not null default false,
  cree_le timestamptz not null default now(),
  derniere_utilisation timestamptz
);
alter table public.prive_cles_agents enable row level security;
grant select, insert, update on public.prive_cles_agents to authenticated;
create policy "fondateur voit cles" on public.prive_cles_agents for select to authenticated using (public.est_fondateur());
create policy "fondateur cree cle" on public.prive_cles_agents for insert to authenticated with check (public.est_fondateur() and not revoquee);
create policy "fondateur revoque cle" on public.prive_cles_agents for update to authenticated using (public.est_fondateur());

create or replace function public.agent_deposer(p_cle text, p_table text, p_lignes jsonb)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare k uuid; n integer;
begin
  select id into k from public.prive_cles_agents
    where empreinte = encode(extensions.digest(coalesce(p_cle, ''), 'sha256'), 'hex') and not revoquee;
  if k is null then raise exception 'Clé agent invalide ou révoquée'; end if;
  if jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 1000 then raise exception 'Envoyez une liste de 1000 lignes au plus'; end if;
  update public.prive_cles_agents set derniere_utilisation = now() where id = k;

  if p_table = 'prive_radar' then
    insert into public.prive_radar (id, zone, titre, acheteur, pays, categorie, publie, date_limite, lien, releve_le)
    select r.id, r.zone, left(r.titre, 500), r.acheteur, r.pays, r.categorie, r.publie, r.date_limite, r.lien, now()
      from jsonb_to_recordset(p_lignes) as r(id text, zone text, titre text, acheteur text, pays text, categorie text, publie date, date_limite date, lien text)
      where r.id is not null and r.titre is not null and r.lien like 'http%'
    on conflict (id) do update set titre = excluded.titre, acheteur = excluded.acheteur, pays = excluded.pays, categorie = excluded.categorie,
      publie = excluded.publie, date_limite = excluded.date_limite, lien = excluded.lien, releve_le = now();
  elsif p_table = 'prive_actualites' then
    insert into public.prive_actualites (lien, titre, source, publie, releve_le)
    select r.lien, left(r.titre, 500), r.source, r.publie, now()
      from jsonb_to_recordset(p_lignes) as r(lien text, titre text, source text, publie timestamptz)
      where r.lien like 'http%' and r.titre is not null and r.source is not null
    on conflict (lien) do update set titre = excluded.titre, source = excluded.source, publie = excluded.publie;
  elsif p_table = 'prive_agents' then
    insert into public.prive_agents (nom, statut, resultat, dernier_succes, dernier_passage)
    select r.nom, r.statut, r.resultat, r.dernier_succes, coalesce(r.dernier_passage, now())
      from jsonb_to_recordset(p_lignes) as r(nom text, statut text, resultat text, dernier_succes timestamptz, dernier_passage timestamptz)
      where r.nom is not null and r.statut is not null
    on conflict (nom) do update set statut = excluded.statut, resultat = excluded.resultat,
      dernier_succes = coalesce(excluded.dernier_succes, prive_agents.dernier_succes), dernier_passage = excluded.dernier_passage;
  elsif p_table = 'prive_academie' then
    insert into public.prive_academie (theme, titre, contenu, source, auteur)
    select coalesce(r.theme, 'Général'), r.titre, r.contenu, r.source, 'agent'
      from jsonb_to_recordset(p_lignes) as r(theme text, titre text, contenu text, source text)
      where r.titre is not null and r.contenu is not null;
  else
    raise exception 'Table non autorisée';
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.agent_deposer(text, text, jsonb) from public;
grant execute on function public.agent_deposer(text, text, jsonb) to anon, authenticated;
