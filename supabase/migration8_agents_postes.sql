-- ============ Migration 8 : un agent par poste ============
-- Règle MC-AI-GOV-001, niveau 1 : chaque agent cherche, contrôle et prépare. Il n'agit jamais à la place
-- du fondateur : il ne publie pas, ne suspend pas, ne paie pas, ne contacte personne, ne modifie aucune règle.
-- Les agents ne se parlent pas : chacun lit ce dont il a besoin et écrit seulement dans sa case privée.

-- ---------- Registre des postes (visible par le fondateur seul) ----------
create table public.prive_postes (
  code text primary key,
  nom text not null,
  poste text not null,
  mission text not null,
  interdits text[] not null default '{}',
  niveau smallint not null default 1 check (niveau between 1 and 3),
  lieu text not null check (lieu in ('base', 'ordinateur')),
  frequence text not null,
  ordre smallint not null default 0
);
alter table public.prive_postes enable row level security;
grant select on public.prive_postes to authenticated;
create policy "fondateur voit postes" on public.prive_postes for select to authenticated using (public.est_fondateur());

insert into public.prive_postes (code, nom, poste, mission, interdits, lieu, frequence, ordre) values
('sentinelle', 'Sentinelle', 'Sécurité et fraude',
 'Surveille les signes d’arnaque : vendeur signalé plusieurs fois, même téléphone sur plusieurs comptes, même pièce d’identité réutilisée, prix anormalement bas, compte neuf qui publie en masse.',
 array['Suspendre un compte', 'Retirer un produit', 'Contacter un membre'], 'base', 'toutes les heures', 1),
('controleur', 'Contrôleur', 'Qualité du catalogue',
 'Examine chaque produit en attente avant ta décision : photo manquante, description trop courte, prix à zéro, téléphone ou lien écrit dans l’annonce pour contourner le marché.',
 array['Publier', 'Refuser', 'Modifier un produit'], 'base', 'toutes les 30 minutes', 2),
('suivi', 'Suivi', 'Commandes et livraisons',
 'Repère les commandes bloquées : sans réponse du vendeur après 48 h, acceptées sans livreur après 24 h, en livraison depuis plus de 5 jours.',
 array['Annuler une commande', 'Attribuer un livreur', 'Contacter un membre'], 'base', 'toutes les heures', 3),
('annonceur', 'Annonceur', 'Publicité',
 'Prépare pour chaque produit publié des textes prêts à poster sur TikTok, Instagram, Facebook et WhatsApp. Tu copies, tu publies toi-même.',
 array['Publier sur un réseau', 'Payer de la publicité', 'Promettre un prix ou un délai'], 'base', 'toutes les 2 heures', 4),
('analyste', 'Analyste', 'Académie : rapport du marché',
 'Chaque lundi, écrit dans l’Académie un rapport fait uniquement avec les vraies données du marché : membres, produits par catégorie, commandes, pays, notes.',
 array['Deviner sans données', 'Modifier des données'], 'base', 'chaque lundi à 7 h', 5),
('radar_europe', 'Radar Europe', 'Recherche d’acheteurs',
 'Cherche les appels d’offres publics européens (TED) : qui veut acheter quoi, où, avant quelle date.',
 array['Répondre à un appel d’offres', 'Contacter un acheteur'], 'ordinateur', 'toutes les 3 heures', 6),
('radar_monde', 'Radar Monde', 'Recherche d’acheteurs',
 'Cherche les avis d’achat ouverts de la Banque mondiale dans tous les pays.',
 array['Répondre à un avis', 'Contacter un acheteur'], 'ordinateur', 'toutes les 3 heures', 7),
('veille', 'Veille', 'Actualités vérifiées',
 'Relève les actualités économiques de sources officielles (ONU Info Afrique, OMC).',
 array['Utiliser une source non vérifiée', 'Publier'], 'ordinateur', 'toutes les 3 heures', 8);

-- ---------- Alertes des agents ----------
create table public.prive_alertes (
  id uuid primary key default gen_random_uuid(),
  agent text not null references public.prive_postes(code),
  gravite text not null check (gravite in ('info', 'attention', 'urgent')),
  titre text not null,
  detail text not null default '',
  cible_type text check (cible_type in ('profil', 'produit', 'commande')),
  cible_id uuid,
  empreinte text not null unique,
  statut text not null default 'ouverte' check (statut in ('ouverte', 'traitee')),
  cree_le timestamptz not null default now()
);
create index on public.prive_alertes (statut, cree_le desc);
alter table public.prive_alertes enable row level security;
grant select, update on public.prive_alertes to authenticated;
create policy "fondateur voit alertes" on public.prive_alertes for select to authenticated using (public.est_fondateur());
create policy "fondateur traite alertes" on public.prive_alertes for update to authenticated using (public.est_fondateur());

-- ---------- Brouillons de publicité ----------
create table public.prive_brouillons_pub (
  id uuid primary key default gen_random_uuid(),
  produit_id uuid not null references public.produits(id) on delete cascade,
  plateforme text not null,
  texte text not null,
  statut text not null default 'a_publier' check (statut in ('a_publier', 'publie', 'ignore')),
  cree_le timestamptz not null default now(),
  unique (produit_id, plateforme)
);
alter table public.prive_brouillons_pub enable row level security;
grant select, update on public.prive_brouillons_pub to authenticated;
create policy "fondateur voit brouillons" on public.prive_brouillons_pub for select to authenticated using (public.est_fondateur());
create policy "fondateur marque brouillons" on public.prive_brouillons_pub for update to authenticated using (public.est_fondateur());

-- Note de passage de chaque agent (visible dans Privé > Agents).
create or replace function public.agent_passage(p_code text, p_resultat text) returns void
language sql security definer set search_path = public as $$
  insert into public.prive_agents (nom, statut, resultat, dernier_succes, dernier_passage)
  select nom, 'ok', p_resultat, now(), now() from public.prive_postes where code = p_code
  on conflict (nom) do update set statut = 'ok', resultat = excluded.resultat, dernier_succes = now(), dernier_passage = now();
$$;

create or replace function public.alerter(p_agent text, p_gravite text, p_titre text, p_detail text, p_type text, p_id uuid, p_empreinte text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.prive_alertes (agent, gravite, titre, detail, cible_type, cible_id, empreinte)
  values (p_agent, p_gravite, p_titre, p_detail, p_type, p_id, p_empreinte) on conflict (empreinte) do nothing;
  get diagnostics n = row_count; return n;
end $$;

-- ---------- Agent Sentinelle ----------
create or replace function public.agent_sentinelle() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in select s.cible_profil as id, count(*) as nb, max(coalesce(nullif(p.entreprise, ''), p.nom)) as qui
           from public.signalements s join public.profils p on p.id = s.cible_profil
           where s.statut = 'ouvert' group by s.cible_profil having count(*) >= 2 loop
    n := n + public.alerter('sentinelle', 'urgent', r.qui || ' : ' || r.nb || ' signalements ouverts',
      'Plusieurs membres signalent ce compte. Regarde les signalements avant de décider.', 'profil', r.id, 'sig-' || r.id || '-' || r.nb);
  end loop;
  for r in select regexp_replace(telephone, '\D', '', 'g') as tel, array_agg(id) as ids, string_agg(coalesce(nullif(entreprise, ''), nom), ', ') as qui
           from public.profils where length(regexp_replace(coalesce(telephone, ''), '\D', '', 'g')) >= 8
           group by 1 having count(*) >= 2 loop
    n := n + public.alerter('sentinelle', 'attention', 'Même téléphone sur ' || array_length(r.ids, 1) || ' comptes',
      'Comptes : ' || r.qui || '. Une même personne avec plusieurs comptes peut préparer une fraude.', 'profil', r.ids[1], 'tel-' || r.tel || '-' || array_length(r.ids, 1));
  end loop;
  for r in select lower(trim(nom_document)) || '|' || lower(pays) as cle, array_agg(distinct profil_id) as ids, max(nom_document) as nomdoc
           from public.verifications group by 1 having count(distinct profil_id) >= 2 loop
    n := n + public.alerter('sentinelle', 'urgent', 'Même pièce d’identité sur ' || array_length(r.ids, 1) || ' comptes',
      'Nom sur la pièce : ' || r.nomdoc || '. Compare les photos avant de valider.', 'profil', r.ids[1], 'doc-' || md5(r.cle) || '-' || array_length(r.ids, 1));
  end loop;
  for r in with m as (select categorie, devise, percentile_cont(0.5) within group (order by prix) as med, count(*) as nb
                      from public.produits where statut = 'publie' and prix > 0 group by 1, 2 having count(*) >= 5)
           select p.id, p.titre, p.prix, p.devise, m.med from public.produits p join m using (categorie, devise)
           where p.statut in ('publie', 'en_verification') and p.prix < m.med * 0.2 loop
    n := n + public.alerter('sentinelle', 'attention', 'Prix anormalement bas : ' || r.titre,
      r.prix || ' ' || r.devise || ' alors que la moitié des produits de cette catégorie coûtent plus de ' || round(r.med::numeric, 2) || ' ' || r.devise || '. Un prix trop beau sert souvent d’appât.',
      'produit', r.id, 'prix-' || r.id || '-' || r.prix);
  end loop;
  for r in select pr.id, coalesce(nullif(pr.entreprise, ''), pr.nom) as qui, count(*) as nb from public.profils pr join public.produits p on p.vendeur_id = pr.id
           where pr.cree_le > now() - interval '24 hours' group by pr.id having count(*) >= 5 loop
    n := n + public.alerter('sentinelle', 'attention', 'Compte neuf : ' || r.nb || ' produits en 24 h',
      r.qui || ' vient de s’inscrire et publie beaucoup. Vérifie que les produits existent vraiment.', 'profil', r.id, 'masse-' || r.id || '-' || r.nb);
  end loop;
  perform public.agent_passage('sentinelle', n || ' nouvelle(s) alerte(s), ' || (select count(*) from public.prive_alertes where agent = 'sentinelle' and statut = 'ouverte') || ' ouverte(s) au total');
  return n;
end $$;

-- ---------- Agent Contrôleur ----------
create or replace function public.agent_controleur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; defauts text[];
begin
  for r in select * from public.produits where statut = 'en_verification' loop
    defauts := '{}';
    if cardinality(r.photos) = 0 then defauts := array_append(defauts, 'aucune photo'); end if;
    if char_length(trim(r.description)) < 20 then defauts := array_append(defauts, 'description trop courte'); end if;
    if r.prix = 0 then defauts := array_append(defauts, 'prix à zéro'); end if;
    if r.titre = upper(r.titre) and r.titre ~ '[A-Z]{4}' then defauts := array_append(defauts, 'titre tout en majuscules'); end if;
    if (r.titre || ' ' || r.description) ~* '(\+?\d[\d .-]{7,}\d|@[a-z0-9-]+\.[a-z]|https?://|www\.|whats ?app|wa\.me|telegram)' then
      defauts := array_append(defauts, 'téléphone, email ou lien écrit dans l’annonce (contournement du marché)');
    end if;
    if cardinality(defauts) > 0 then
      n := n + public.alerter('controleur', case when array_to_string(defauts, ' ') like '%contournement%' then 'attention' else 'info' end,
        'À revoir avant publication : ' || r.titre, 'Problèmes trouvés : ' || array_to_string(defauts, ', ') || '.', 'produit', r.id,
        'ctrl-' || r.id || '-' || md5(array_to_string(defauts, ',') || r.modifie_le::text));
    end if;
  end loop;
  perform public.agent_passage('controleur', (select count(*) from public.produits where statut = 'en_verification') || ' produit(s) en attente examiné(s), ' || n || ' remarque(s)');
  return n;
end $$;

-- ---------- Agent Suivi ----------
create or replace function public.agent_suivi() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in select id, numero, statut, modifie_le from public.commandes
           where (statut = 'nouvelle' and modifie_le < now() - interval '48 hours')
              or (statut = 'acceptee' and livreur_id is null and modifie_le < now() - interval '24 hours')
              or (statut = 'en_livraison' and modifie_le < now() - interval '5 days') loop
    n := n + public.alerter('suivi', case when r.statut = 'en_livraison' then 'urgent' else 'attention' end,
      'Commande ' || r.numero || ' bloquée',
      case r.statut when 'nouvelle' then 'Le vendeur n’a pas répondu depuis plus de 48 h.'
                    when 'acceptee' then 'Acceptée depuis plus de 24 h mais aucun livreur attribué.'
                    else 'En livraison depuis plus de 5 jours : le client attend.' end,
      'commande', r.id, 'cmd-' || r.id || '-' || r.statut);
  end loop;
  perform public.agent_passage('suivi', n || ' nouvelle(s) alerte(s), ' || (select count(*) from public.prive_alertes where agent = 'suivi' and statut = 'ouverte') || ' ouverte(s) au total');
  return n;
end $$;

-- ---------- Agent Annonceur ----------
create or replace function public.agent_annonceur() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; lien text; prix text; pays text; m integer;
begin
  for r in select p.* from public.produits p where p.statut = 'publie'
           and not exists (select 1 from public.prive_brouillons_pub b where b.produit_id = p.id) limit 50 loop
    lien := 'https://makcisscapital.com/app.html#produit/' || r.id;
    prix := to_char(r.prix, 'FM999G999G990D00') || ' ' || r.devise || ' / ' || r.unite;
    prix := regexp_replace(prix, '[.,]00 ', ' ');
    pays := case when cardinality(r.pays_livraison) > 0 then array_to_string(r.pays_livraison, ', ') else 'nous consulter' end;
    insert into public.prive_brouillons_pub (produit_id, plateforme, texte) values
      (r.id, 'TikTok et Instagram',
       '🔥 ' || r.titre || E'\n💰 ' || prix || E'\n🚚 Livraison : ' || pays || E'\n✅ Vendeur vérifié sur MAKCISS CAPITAL' ||
       E'\n👉 Commande par le lien en bio' || E'\n\n#' || regexp_replace(initcap(r.categorie), '[^[:alnum:]]', '', 'g') || ' #marché #bonplan #MAKCISS'),
      (r.id, 'Facebook',
       r.titre || E'\n\nPrix : ' || prix || E'\nLivraison : ' || pays ||
       case when char_length(r.description) > 0 then E'\n\n' || left(r.description, 300) else '' end ||
       E'\n\nVendeur à l’identité vérifiée. Paiement à la livraison ou avec le vendeur : MAKCISS CAPITAL ne garde jamais votre argent.' ||
       E'\nCommander : ' || lien),
      (r.id, 'WhatsApp',
       '*' || r.titre || E'*\n' || prix || E'\nLivraison : ' || pays || E'\nCommander ici : ' || lien)
    on conflict do nothing;
    get diagnostics m = row_count; n := n + m;
  end loop;
  perform public.agent_passage('annonceur', case when n = 0 then 'Aucun nouveau produit à annoncer' else n || ' texte(s) préparé(s)' end);
  return n;
end $$;

-- ---------- Agent Analyste (rapport hebdomadaire dans l'Académie) ----------
create or replace function public.agent_analyste() returns integer
language plpgsql security definer set search_path = public as $$
declare t text; x text;
begin
  t := 'Rapport fait uniquement avec les données réelles du marché au ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY') || E'.\n\n';
  select string_agg(initcap(role::text) || ' : ' || nb || ' (' || actifs || ' vérifiés)', E'\n') into x
    from (select role, count(*) nb, count(*) filter (where statut = 'actif') actifs from public.profils where role <> 'fondateur' group by role order by role) s;
  t := t || E'MEMBRES\n' || coalesce(x, 'Aucun membre pour le moment.') || E'\n\n';
  select string_agg(categorie || ' : ' || nb, E'\n') into x
    from (select categorie, count(*) nb from public.produits where statut = 'publie' group by 1 order by 2 desc) s;
  t := t || E'PRODUITS PUBLIÉS PAR CATÉGORIE\n' || coalesce(x, 'Aucun produit publié.') || E'\n\n';
  select string_agg(statut::text || ' : ' || nb, E'\n') into x
    from (select statut, count(*) nb from public.commandes where cree_le > now() - interval '7 days' group by 1 order by 2 desc) s;
  t := t || E'COMMANDES DES 7 DERNIERS JOURS\n' || coalesce(x, 'Aucune commande cette semaine.') || E'\n\n';
  select string_agg(coalesce(pays, 'non indiqué') || ' : ' || nb, E'\n') into x
    from (select pays, count(*) nb from public.profils where role <> 'fondateur' group by 1 order by 2 desc limit 10) s;
  t := t || E'PAYS DES MEMBRES\n' || coalesce(x, 'Aucun.') || E'\n\n';
  select 'Note moyenne : ' || round(avg(note)::numeric, 1) || ' sur 5 (' || count(*) || ' avis)' into x from public.avis having count(*) > 0;
  t := t || E'SATISFACTION\n' || coalesce(x, 'Pas encore d’avis.') || E'\n\n';
  select count(*) || ' signalement(s) ouvert(s), ' || (select count(*) from public.profils where statut = 'suspendu') || ' compte(s) suspendu(s)' into x from public.signalements where statut = 'ouvert';
  t := t || E'SÉCURITÉ\n' || x;
  insert into public.prive_academie (theme, titre, contenu, source, auteur)
  values ('Rapport du marché', 'Rapport du marché du ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY'), t, 'Données de la plateforme MAKCISS CAPITAL', 'agent');
  perform public.agent_passage('analyste', 'Rapport écrit dans l’Académie');
  return 1;
end $$;

revoke execute on function public.agent_passage(text, text), public.alerter(text, text, text, text, text, uuid, text),
  public.agent_sentinelle(), public.agent_controleur(), public.agent_suivi(), public.agent_annonceur(), public.agent_analyste()
  from public, anon, authenticated;

-- ---------- Planning : les agents de la base tournent seuls, 24 h/24 (pg_cron) ----------
create extension if not exists pg_cron;
select cron.schedule('agent-sentinelle', '7 * * * *', 'select public.agent_sentinelle()');
select cron.schedule('agent-controleur', '*/30 * * * *', 'select public.agent_controleur()');
select cron.schedule('agent-suivi', '23 * * * *', 'select public.agent_suivi()');
select cron.schedule('agent-annonceur', '41 */2 * * *', 'select public.agent_annonceur()');
select cron.schedule('agent-analyste', '0 6 * * 1', 'select public.agent_analyste()');
