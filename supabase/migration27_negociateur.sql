-- Migration 27 : le Négociateur IA.
-- Il détecte un acheteur et un vendeur qui vont ensemble, écrit le premier message à l'acheteur pour comprendre
-- son besoin, prépare la proposition au vendeur, puis la mise en relation.
-- RÈGLE ABSOLUE : aucun message ne part sans la validation du fondateur (double protection exigée).

create table if not exists public.affaires (
  id uuid primary key default gen_random_uuid(),
  genre text not null check (genre in ('demande', 'radar')),
  demande_id uuid references public.demandes (id) on delete cascade,
  radar_id text references public.prive_radar (id) on delete cascade,
  produit_id uuid references public.produits (id) on delete set null,
  acheteur_id uuid references public.profils (id) on delete cascade,
  vendeur_id uuid not null references public.profils (id) on delete cascade,
  etape text not null check (etape in ('brouillon_acheteur', 'attente_acheteur', 'brouillon_vendeur', 'attente_vendeur', 'brouillon_relation', 'conclue', 'refusee', 'declinee', 'expiree')),
  conversation_id uuid references public.conversations (id) on delete set null,
  titre text not null,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (demande_id, vendeur_id),
  unique (radar_id, vendeur_id)
);
create index if not exists affaires_etape on public.affaires (etape, maj_le);

create table if not exists public.affaire_messages (
  id uuid primary key default gen_random_uuid(),
  affaire_id uuid not null references public.affaires (id) on delete cascade,
  de text not null check (de in ('makciss', 'acheteur', 'vendeur')),
  pour text not null check (pour in ('acheteur', 'vendeur', 'fondateur', 'les_deux')),
  texte text not null check (length(texte) between 1 and 2000),
  statut text not null check (statut in ('brouillon', 'envoye', 'refuse')),
  cree_le timestamptz not null default now(),
  envoye_le timestamptz
);
create index if not exists affaire_messages_affaire on public.affaire_messages (affaire_id, cree_le);

alter table public.affaires enable row level security;
alter table public.affaire_messages enable row level security;
revoke all on public.affaires, public.affaire_messages from anon, authenticated;
grant select on public.affaires, public.affaire_messages to authenticated;
drop policy if exists "voir mes affaires" on public.affaires;
create policy "voir mes affaires" on public.affaires for select to authenticated
  using (public.est_fondateur() or (acheteur_id = auth.uid() and etape not in ('brouillon_acheteur')) or (vendeur_id = auth.uid() and etape not in ('brouillon_acheteur', 'attente_acheteur', 'brouillon_vendeur')));
drop policy if exists "voir mes messages d'affaire" on public.affaire_messages;
create policy "voir mes messages d'affaire" on public.affaire_messages for select to authenticated
  using (public.est_fondateur() or (statut = 'envoye' and exists (select 1 from public.affaires a where a.id = affaire_id and (
    (a.acheteur_id = auth.uid() and (pour in ('acheteur', 'les_deux') or de = 'acheteur')) or
    (a.vendeur_id = auth.uid() and (pour in ('vendeur', 'les_deux') or de = 'vendeur'))))));

-- Les messages « assistant » restent interdits aux membres ; seul le Négociateur (drapeau posé dans une fonction sûre) peut en écrire.
create or replace function public.message_envoye() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'assistant' and (pg_trigger_depth() > 1 or current_setting('makciss.systeme', true) = '1') then
    new.auteur_id := null;
  else
    if new.type = 'assistant' then raise exception 'Type de message réservé'; end if;
    new.auteur_id := auth.uid();
  end if;
  new.envoye_le := clock_timestamp();
  update public.conversations set dernier_message_le = now() where id = new.conversation_id;
  return new;
end $$;

-- Petits outils de rédaction
create or replace function public.prenom(p uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(split_part(trim(nom), ' ', 1), ''), 'à vous') from public.profils where id = p
$$;
revoke execute on function public.prenom(uuid) from public, anon, authenticated;

create or replace function public.rediger_vendeur(a public.affaires) returns text language plpgsql stable security definer set search_path = public as $$
declare d public.demandes; r public.prive_radar; pr public.produits; rep text; v text := public.prenom(a.vendeur_id);
begin
  if a.genre = 'radar' then
    select * into r from public.prive_radar where id = a.radar_id;
    return 'Bonjour ' || v || ', ici MAKCISS CAPITAL. Un acheteur public (' || coalesce(nullif(r.acheteur, ''), 'administration') || ', ' || coalesce(r.pays, r.zone) || ') achète : « ' || r.titre || ' ».'
      || coalesce(' Date limite : ' || to_char(r.date_limite, 'DD/MM/YYYY') || '.', '')
      || ' Cela correspond à votre secteur (' || r.secteur || '). Voulez-vous que MAKCISS vous aide à préparer une offre ? Touchez « J’accepte » ou « Je refuse ».';
  end if;
  select * into d from public.demandes where id = a.demande_id;
  select * into pr from public.produits where id = a.produit_id;
  select texte into rep from public.affaire_messages where affaire_id = a.id and de = 'acheteur' order by cree_le desc limit 1;
  return 'Bonjour ' || v || ', ici MAKCISS CAPITAL. Un acheteur vérifié cherche « ' || d.titre || ' »'
    || coalesce(' (' || nullif(concat_ws(', ', nullif(d.quantite, ''), nullif(d.pays, '')), '') || ')', '') || '. Votre produit « ' || coalesce(pr.titre, 'votre produit') || ' » correspond.'
    || coalesce(' Sa réponse : « ' || left(rep, 400) || ' ».', '')
    || ' Êtes-vous d’accord pour lui faire une offre ? Touchez « J’accepte » ou « Je refuse ».';
end $$;
revoke execute on function public.rediger_vendeur(public.affaires) from public, anon, authenticated;

create or replace function public.rediger_relation(a public.affaires) returns text language plpgsql stable security definer set search_path = public as $$
declare r public.prive_radar;
begin
  if a.genre = 'radar' then
    select * into r from public.prive_radar where id = a.radar_id;
    return 'Merci ' || public.prenom(a.vendeur_id) || '. Voici l’appel officiel : ' || r.lien || ' . Les étapes : 1) lire le cahier des charges sur ce lien ; 2) préparer votre prix, vos délais et vos documents ; 3) envoyer votre offre'
      || coalesce(' avant le ' || to_char(r.date_limite, 'DD/MM/YYYY'), '') || ' en suivant les règles de l’acheteur. MAKCISS vous accompagne : écrivez-nous dans Messages.';
  end if;
  return 'Bonne nouvelle : l’acheteur et le vendeur sont d’accord pour discuter de « ' || a.titre || ' ». Cette conversation est ouverte entre vous deux : précisez le prix, la quantité et la livraison. Le paiement se fait directement au vendeur, la livraison est confirmée par une photo. MAKCISS CAPITAL ne garde jamais votre argent.';
end $$;
revoke execute on function public.rediger_relation(public.affaires) from public, anon, authenticated;

-- Le poste
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('negociateur', 'Négociateur', 'Faire le premier pas entre acheteurs et vendeurs',
   'Dès qu’un acheteur et un vendeur vont ensemble, écrit le premier message à l’acheteur pour comprendre ce qu’il cherche, prépare ensuite la proposition au vendeur, puis la mise en relation. Chaque message attend la validation du fondateur avant de partir.',
   array['Envoyer un message sans validation du fondateur', 'Promettre un prix ou un délai', 'Signer quoi que ce soit', 'Toucher à l’argent'], 2, 'base', 'toutes les heures', 13)
on conflict (code) do update set mission = excluded.mission, interdits = excluded.interdits, frequence = excluded.frequence;

create or replace function public.agent_negociateur() returns integer
language plpgsql security definer set search_path = public as $$
declare x record; a public.affaires; n_new int := 0; n_suite int := 0; n_exp int := 0; brouillons int;
begin
  -- 1. Acheteurs de la plateforme : chaque correspondance trouvée par le Courtier devient une affaire
  for x in
    select c.demande_id, c.produit_id, d.client_id, d.titre, p.vendeur_id
    from public.correspondances c
    join public.demandes d on d.id = c.demande_id and d.statut = 'ouverte'
    join public.produits p on p.id = c.produit_id and p.statut = 'publie'
    join public.profils pa on pa.id = d.client_id and pa.statut = 'actif'
    join public.profils pv on pv.id = p.vendeur_id and pv.statut = 'actif'
    where p.vendeur_id <> d.client_id
      and not exists (select 1 from public.affaires f where f.demande_id = c.demande_id and f.vendeur_id = p.vendeur_id)
    order by c.score desc, c.cree_le limit 30
  loop
    insert into public.affaires (genre, demande_id, produit_id, acheteur_id, vendeur_id, etape, titre)
    values ('demande', x.demande_id, x.produit_id, x.client_id, x.vendeur_id, 'brouillon_acheteur', x.titre)
    on conflict do nothing returning * into a;
    if a.id is null then continue; end if;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'acheteur',
      'Bonjour ' || public.prenom(x.client_id) || ', ici MAKCISS CAPITAL. Pour votre recherche « ' || x.titre || ' », nous avons trouvé un vendeur vérifié. '
      || 'Pour lui transmettre une demande précise, pouvez-vous nous dire : 1) la quantité exacte ; 2) pour quelle date ; 3) le lieu de livraison ; 4) votre budget ? '
      || 'Répondez simplement ici. Vous ne payez rien à MAKCISS.', 'brouillon');
    n_new := n_new + 1; a := null;
  end loop;

  -- 2. Acheteurs publics trouvés par le Radar : on propose l'affaire aux vendeurs MAKCISS du secteur (2 par vendeur et par jour au plus)
  for x in
    select o.id radar_id, o.titre, v.vendeur_id
    from public.prive_radar o
    join (select distinct p.vendeur_id, p.categorie from public.produits p join public.profils f on f.id = p.vendeur_id
          where p.statut = 'publie' and f.statut = 'actif' and f.role = 'vendeur') v on v.categorie = o.secteur
    where o.secteur is not null and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 5
      and not exists (select 1 from public.affaires f where f.radar_id = o.id and f.vendeur_id = v.vendeur_id)
    order by o.date_limite nulls last limit 60
  loop
    if (select count(*) from public.affaires where vendeur_id = x.vendeur_id and genre = 'radar' and cree_le > now() - interval '1 day') >= 2 then continue; end if;
    insert into public.affaires (genre, radar_id, vendeur_id, etape, titre)
    values ('radar', x.radar_id, x.vendeur_id, 'brouillon_vendeur', x.titre) on conflict do nothing returning * into a;
    if a.id is null then continue; end if;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'vendeur', public.rediger_vendeur(a), 'brouillon');
    n_new := n_new + 1; a := null;
  end loop;

  -- 3. L'acheteur a répondu : on prépare la proposition au vendeur
  for a in
    select f.* from public.affaires f
    where f.etape = 'attente_acheteur' and exists (select 1 from public.affaire_messages m where m.affaire_id = f.id and m.de = 'acheteur')
  loop
    update public.affaires set etape = 'brouillon_vendeur', maj_le = now() where id = a.id;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'vendeur', public.rediger_vendeur(a), 'brouillon');
    n_suite := n_suite + 1;
  end loop;

  -- 4. Sans réponse depuis 7 jours : l'affaire est classée
  update public.affaires set etape = 'expiree', maj_le = now() where etape in ('attente_acheteur', 'attente_vendeur') and maj_le < now() - interval '7 days';
  get diagnostics n_exp = row_count;

  select count(*) into brouillons from public.affaire_messages where statut = 'brouillon';
  if n_new + n_suite > 0 then
    perform public.notifier_fondateurs('affaire', brouillons || ' message(s) du Négociateur à valider',
      n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s). Rien ne part sans vous : ouvrez Privé > Affaires.', '#prive');
  end if;
  perform public.agent_passage('negociateur', n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s), ' || n_exp || ' classée(s) · ' || brouillons || ' message(s) attendent votre validation');
  return n_new + n_suite;
end $$;
revoke execute on function public.agent_negociateur() from public, anon, authenticated;

-- Le fondateur valide (et peut corriger) un message : c'est seulement là qu'il part
create or replace function public.valider_message_affaire(p_message uuid, p_texte text default null) returns text
language plpgsql security definer set search_path = public as $$
declare m public.affaire_messages; a public.affaires; c uuid; t text;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into m from public.affaire_messages where id = p_message for update;
  if not found or m.statut <> 'brouillon' then raise exception 'Message introuvable ou déjà traité'; end if;
  t := coalesce(nullif(trim(p_texte), ''), m.texte);
  if length(t) > 2000 then raise exception 'Message trop long'; end if;
  select * into a from public.affaires where id = m.affaire_id for update;
  update public.affaire_messages set texte = t, statut = 'envoye', envoye_le = now() where id = m.id;
  if a.etape = 'brouillon_acheteur' then
    update public.affaires set etape = 'attente_acheteur', maj_le = now() where id = a.id;
    perform public.notifier(a.acheteur_id, 'affaire', 'MAKCISS a trouvé un vendeur pour vous', left(t, 200), '#affaires');
  elsif a.etape = 'brouillon_vendeur' then
    update public.affaires set etape = 'attente_vendeur', maj_le = now() where id = a.id;
    perform public.notifier(a.vendeur_id, 'affaire', 'Un acheteur pour vous : ' || left(a.titre, 70), left(t, 200), '#affaires');
  elsif a.etape = 'brouillon_relation' then
    if a.genre = 'demande' then
      insert into public.conversations (produit_id, demande_id) values (a.produit_id, a.demande_id) returning id into c;
      insert into public.participants (conversation_id, profil_id) values (c, a.acheteur_id), (c, a.vendeur_id) on conflict do nothing;
      -- Le message d'ouverture vient de « Assistant MAKCISS » (jamais au nom du fondateur) ; il prévient les deux participants.
      perform set_config('makciss.systeme', '1', true);
      insert into public.messages (conversation_id, type, contenu) values (c, 'assistant', t);
      perform set_config('makciss.systeme', '', true);
      update public.affaires set etape = 'conclue', conversation_id = c, maj_le = now() where id = a.id;
    else
      update public.affaires set etape = 'conclue', maj_le = now() where id = a.id;
      perform public.notifier(a.vendeur_id, 'affaire', 'Votre dossier pour répondre à l’acheteur', left(t, 200), '#affaires');
    end if;
  else
    raise exception 'Cette affaire n’attend pas de message';
  end if;
  return 'envoye';
end $$;

create or replace function public.refuser_affaire(p_affaire uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  update public.affaire_messages set statut = 'refuse' where affaire_id = p_affaire and statut = 'brouillon';
  update public.affaires set etape = 'refusee', maj_le = now() where id = p_affaire and etape not in ('conclue');
end $$;

-- L'acheteur ou le vendeur répond (seulement quand on l'attend, 10 réponses par jour au plus)
create or replace function public.repondre_affaire(p_affaire uuid, p_texte text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.affaires; qui text;
begin
  select * into a from public.affaires where id = p_affaire;
  if not found then raise exception 'Affaire introuvable'; end if;
  if a.acheteur_id = auth.uid() and a.etape = 'attente_acheteur' then qui := 'acheteur';
  elsif a.vendeur_id = auth.uid() and a.etape = 'attente_vendeur' then qui := 'vendeur';
  else raise exception 'Cette affaire n’attend pas votre réponse'; end if;
  if length(trim(coalesce(p_texte, ''))) < 2 or length(p_texte) > 2000 then raise exception 'Réponse vide ou trop longue'; end if;
  if (select count(*) from public.affaire_messages m join public.affaires f on f.id = m.affaire_id
      where m.de in ('acheteur', 'vendeur') and m.cree_le > now() - interval '1 day' and (f.acheteur_id = auth.uid() or f.vendeur_id = auth.uid())) >= 10 then
    raise exception 'Trop de réponses aujourd’hui';
  end if;
  insert into public.affaire_messages (affaire_id, de, pour, texte, statut, envoye_le) values (a.id, qui, 'fondateur', trim(p_texte), 'envoye', now());
  update public.affaires set maj_le = now() where id = a.id;
  perform public.notifier_fondateurs('affaire', 'Réponse ' || case qui when 'acheteur' then 'de l’acheteur' else 'du vendeur' end, left(a.titre, 80) || ' : ' || left(p_texte, 120), '#prive');
end $$;

-- Le vendeur accepte ou refuse l'affaire
create or replace function public.decision_vendeur(p_affaire uuid, p_accepte boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a public.affaires;
begin
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.vendeur_id <> auth.uid() or a.etape <> 'attente_vendeur' then raise exception 'Cette affaire n’attend pas votre décision'; end if;
  if p_accepte then
    update public.affaires set etape = 'brouillon_relation', maj_le = now() where id = a.id;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', case when a.genre = 'demande' then 'les_deux' else 'vendeur' end, public.rediger_relation(a), 'brouillon');
    perform public.notifier_fondateurs('affaire', 'Le vendeur accepte : ' || left(a.titre, 70), 'La mise en relation attend votre validation dans Privé > Affaires.', '#prive');
  else
    update public.affaires set etape = 'declinee', maj_le = now() where id = a.id;
    perform public.notifier_fondateurs('affaire', 'Le vendeur refuse : ' || left(a.titre, 70), 'Affaire classée.', '#prive');
  end if;
end $$;

-- Ce que voit un membre ; ce que voit le fondateur
create or replace function public.mes_affaires() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'genre', a.genre, 'titre', a.titre, 'etape', a.etape, 'maj_le', a.maj_le,
    'role', case when a.acheteur_id = auth.uid() then 'acheteur' else 'vendeur' end, 'conversation_id', a.conversation_id,
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('de', m.de, 'texte', m.texte, 'quand', m.envoye_le) order by m.cree_le), '[]')
                 from public.affaire_messages m where m.affaire_id = a.id and m.statut = 'envoye'
                   and ((a.acheteur_id = auth.uid() and (m.pour in ('acheteur', 'les_deux') or m.de = 'acheteur'))
                     or (a.vendeur_id = auth.uid() and (m.pour in ('vendeur', 'les_deux') or m.de = 'vendeur'))))) order by a.maj_le desc), '[]')
  from public.affaires a
  where (a.acheteur_id = auth.uid() and a.etape not in ('brouillon_acheteur', 'refusee'))
     or (a.vendeur_id = auth.uid() and a.etape in ('attente_vendeur', 'brouillon_relation', 'conclue', 'declinee', 'expiree')
         and exists (select 1 from public.affaire_messages m where m.affaire_id = a.id and m.pour in ('vendeur', 'les_deux') and m.statut = 'envoye'))
$$;

create or replace function public.affaires_fondateur(p_filtre text default 'a_valider') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(x order by x.priorite, x.maj_le desc), '[]') from (
    select a.id, a.genre, a.titre, a.etape, a.maj_le, a.conversation_id,
      case when a.etape like 'brouillon%' then 0 else 1 end priorite,
      (select coalesce(nullif(entreprise, ''), nom) from public.profils where id = a.acheteur_id) acheteur,
      (select coalesce(nullif(entreprise, ''), nom) from public.profils where id = a.vendeur_id) vendeur,
      (select r.lien from public.prive_radar r where r.id = a.radar_id) lien,
      (select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'pour', m.pour, 'texte', m.texte, 'statut', m.statut, 'quand', coalesce(m.envoye_le, m.cree_le)) order by m.cree_le)
         from public.affaire_messages m where m.affaire_id = a.id) messages
    from public.affaires a
    where case p_filtre when 'a_valider' then a.etape like 'brouillon%'
                        when 'en_cours' then a.etape in ('attente_acheteur', 'attente_vendeur')
                        when 'terminees' then a.etape in ('conclue', 'refusee', 'declinee', 'expiree')
                        else true end
    limit 150) x);
end $$;

revoke execute on function public.valider_message_affaire(uuid, text), public.refuser_affaire(uuid), public.repondre_affaire(uuid, text),
  public.decision_vendeur(uuid, boolean), public.mes_affaires(), public.affaires_fondateur(text) from public, anon;
grant execute on function public.valider_message_affaire(uuid, text), public.refuser_affaire(uuid), public.repondre_affaire(uuid, text),
  public.decision_vendeur(uuid, boolean), public.mes_affaires(), public.affaires_fondateur(text) to authenticated;

select cron.unschedule('agent-negociateur') where exists (select 1 from cron.job where jobname = 'agent-negociateur');
select cron.schedule('agent-negociateur', '55 * * * *', 'select public.agent_negociateur()');
