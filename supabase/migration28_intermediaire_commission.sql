-- Migration 28 (appliquée le 19/12/2026, version finale lue dans la base) : le Négociateur devient intermédiaire complet.
-- Il comprend l'acheteur du Radar, cherche le vendeur (sur MAKCISS ou parmi les entreprises qui gagnent déjà ces contrats),
-- et MAKCISS prend une commission d'apport acceptée par le vendeur. Une entreprise n'est invitée qu'une fois par mois.
alter table public.affaires alter column vendeur_id drop not null;
alter table public.affaires add column if not exists fournisseur_nom text;
alter table public.affaires add column if not exists commission_pct numeric(5,2) not null default 3 check (commission_pct between 0.5 and 15);
alter table public.affaires add column if not exists gagne_montant numeric check (gagne_montant > 0);
alter table public.affaires add column if not exists gagne_devise text;
alter table public.affaires drop constraint if exists affaires_etape_check;
alter table public.affaires add constraint affaires_etape_check check (etape in ('brouillon_acheteur', 'attente_acheteur', 'brouillon_vendeur', 'attente_vendeur', 'brouillon_relation', 'conclue', 'gagnee', 'brouillon_fournisseur', 'invitation_envoyee', 'refusee', 'declinee', 'expiree'));
alter table public.affaires add constraint affaires_qui check (vendeur_id is not null or fournisseur_nom is not null);
create unique index if not exists affaires_radar_fournisseur on public.affaires (radar_id, fournisseur_nom) where fournisseur_nom is not null;
alter table public.factures drop constraint if exists factures_type_check;
alter table public.factures add constraint factures_type_check check (type in ('commission', 'abonnement', 'apport'));
alter table public.factures add column if not exists affaire_id uuid unique references public.affaires (id) on delete set null;

CREATE OR REPLACE FUNCTION public.affaires_fondateur(p_filtre text DEFAULT 'a_valider'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(x order by x.priorite, x.maj_le desc), '[]') from (
    select a.id, a.genre, a.titre, a.etape, a.maj_le, a.conversation_id, a.commission_pct, a.fournisseur_nom, a.gagne_montant, a.gagne_devise,
      case when a.etape like 'brouillon%' then 0 else 1 end priorite,
      (select coalesce(nullif(entreprise, ''), nom) from public.profils where id = a.acheteur_id) acheteur,
      (select coalesce(nullif(entreprise, ''), nom) from public.profils where id = a.vendeur_id) vendeur,
      (select r.lien from public.prive_radar r where r.id = a.radar_id) lien,
      (select r.acheteur || ' · ' || coalesce(r.pays, '') from public.prive_radar r where r.id = a.radar_id) acheteur_public,
      (select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'pour', m.pour, 'texte', m.texte, 'statut', m.statut, 'quand', coalesce(m.envoye_le, m.cree_le)) order by m.cree_le)
         from public.affaire_messages m where m.affaire_id = a.id) messages
    from public.affaires a
    where case p_filtre when 'a_valider' then a.etape like 'brouillon%'
                        when 'en_cours' then a.etape in ('attente_acheteur', 'attente_vendeur', 'invitation_envoyee')
                        when 'terminees' then a.etape in ('conclue', 'gagnee', 'refusee', 'declinee', 'expiree')
                        else true end
    limit 150) x);
end $function$
;

CREATE OR REPLACE FUNCTION public.agent_negociateur()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x record; a public.affaires; n_new int := 0; n_suite int := 0; n_four int := 0; n_exp int := 0; brouillons int;
begin
  -- 1. Acheteurs de la plateforme (trouvés par le Courtier)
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
  -- 2. Acheteurs publics du Radar → vendeurs MAKCISS du secteur (2 par vendeur et par jour au plus)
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
  -- 3. Acheteurs publics sans vendeur MAKCISS : le meilleur fournisseur réel connu (déjà gagnant dans ce secteur, de préférence dans ce pays)
  if (select count(*) from public.affaires where etape = 'brouillon_fournisseur') < 25 then
    for x in
      select o.id radar_id, o.titre, f.nom
      from public.prive_radar o
      cross join lateral (select nom from public.prive_fournisseurs pf where pf.secteur = o.secteur
                          and not exists (select 1 from public.affaires dj where dj.fournisseur_nom = pf.nom and dj.cree_le > now() - interval '30 days')
                          group by nom order by bool_or(pf.pays_acheteur = o.pays) desc, count(*) desc limit 1) f
      where o.secteur is not null and coalesce(o.date_limite, o.publie + 30, current_date) >= current_date + 10
        and not exists (select 1 from public.produits p join public.profils pv on pv.id = p.vendeur_id where p.statut = 'publie' and pv.statut = 'actif' and p.categorie = o.secteur)
        and not exists (select 1 from public.affaires af where af.radar_id = o.id)
      order by o.date_limite nulls last limit 15
    loop
      exit when n_four >= 5;
      insert into public.affaires (genre, radar_id, fournisseur_nom, etape, titre)
      values ('radar', x.radar_id, x.nom, 'brouillon_fournisseur', x.titre) on conflict do nothing returning * into a;
      if a.id is not null and (select count(*) from public.affaires dj where dj.fournisseur_nom = x.nom and dj.cree_le > now() - interval '30 days') > 1 then
        delete from public.affaires where id = a.id; a := null;
      end if;
      if a.id is null then continue; end if;
      insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'fondateur', public.rediger_fournisseur(a), 'brouillon');
      n_four := n_four + 1; a := null;
    end loop;
  end if;
  -- 4. L'acheteur a répondu : on prépare la proposition au vendeur
  for a in
    select f.* from public.affaires f
    where f.etape = 'attente_acheteur' and exists (select 1 from public.affaire_messages m where m.affaire_id = f.id and m.de = 'acheteur')
  loop
    update public.affaires set etape = 'brouillon_vendeur', maj_le = now() where id = a.id;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut) values (a.id, 'makciss', 'vendeur', public.rediger_vendeur(a), 'brouillon');
    n_suite := n_suite + 1;
  end loop;
  update public.affaires set etape = 'expiree', maj_le = now() where etape in ('attente_acheteur', 'attente_vendeur') and maj_le < now() - interval '7 days';
  get diagnostics n_exp = row_count;
  select count(*) into brouillons from public.affaire_messages where statut = 'brouillon';
  if n_new + n_suite + n_four > 0 then
    perform public.notifier_fondateurs('affaire', brouillons || ' message(s) du Négociateur à valider',
      n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s), ' || n_four || ' fournisseur(s) à inviter. Rien ne part sans vous : Privé > Affaires.', '#prive');
  end if;
  perform public.agent_passage('negociateur', n_new || ' nouvelle(s) affaire(s), ' || n_suite || ' suite(s), ' || n_four || ' invitation(s) de fournisseurs préparée(s), ' || n_exp || ' classée(s) · ' || brouillons || ' message(s) attendent votre validation');
  return n_new + n_suite + n_four;
end $function$
;

CREATE OR REPLACE FUNCTION public.declarer_marche_gagne(p_affaire uuid, p_montant numeric, p_devise text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.affaires; f text;
begin
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.vendeur_id is distinct from auth.uid() or a.genre <> 'radar' or a.etape <> 'conclue' then raise exception 'Cette affaire ne peut pas être déclarée gagnée'; end if;
  if p_montant is null or p_montant <= 0 or p_montant > 1e12 then raise exception 'Montant invalide'; end if;
  if p_devise !~ '^[A-Z]{3}$' then raise exception 'Devise invalide'; end if;
  update public.affaires set etape = 'gagnee', gagne_montant = p_montant, gagne_devise = p_devise, maj_le = now() where id = a.id;
  insert into public.factures (vendeur_id, type, libelle, affaire_id, base, taux, montant, devise)
  values (a.vendeur_id, 'apport', 'Commission d’apport : ' || left(a.titre, 120), a.id, p_montant, a.commission_pct,
          round(p_montant * a.commission_pct / 100, case when p_devise in ('XOF', 'XAF', 'GNF') then 0 else 2 end), p_devise)
  returning numero into f;
  perform public.notifier_fondateurs('argent', 'Marché gagné grâce à MAKCISS !', left(a.titre, 80) || ' · ' || p_montant || ' ' || p_devise || ' · facture ' || f, '#prive');
  perform public.notifier(a.vendeur_id, 'argent', 'Bravo pour ce marché !', 'Commission d’apport : ' || round(p_montant * a.commission_pct / 100, 2) || ' ' || p_devise || '. Vous la réglez depuis « Mon argent ».', '#argent');
  return f;
end $function$
;

CREATE OR REPLACE FUNCTION public.mes_affaires()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'genre', a.genre, 'titre', a.titre, 'etape', a.etape, 'maj_le', a.maj_le, 'commission_pct', a.commission_pct,
    'role', case when a.acheteur_id = auth.uid() then 'acheteur' else 'vendeur' end, 'conversation_id', a.conversation_id,
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('de', m.de, 'texte', m.texte, 'quand', m.envoye_le) order by m.cree_le), '[]')
                 from public.affaire_messages m where m.affaire_id = a.id and m.statut = 'envoye'
                   and ((a.acheteur_id = auth.uid() and (m.pour in ('acheteur', 'les_deux') or m.de = 'acheteur'))
                     or (a.vendeur_id = auth.uid() and (m.pour in ('vendeur', 'les_deux') or m.de = 'vendeur'))))) order by a.maj_le desc), '[]')
  from public.affaires a
  where (a.acheteur_id = auth.uid() and a.etape not in ('brouillon_acheteur', 'refusee'))
     or (a.vendeur_id = auth.uid() and a.etape in ('attente_vendeur', 'brouillon_relation', 'conclue', 'gagnee', 'declinee', 'expiree')
         and exists (select 1 from public.affaire_messages m where m.affaire_id = a.id and m.pour in ('vendeur', 'les_deux') and m.statut = 'envoye'))
$function$
;

CREATE OR REPLACE FUNCTION public.pct(p numeric)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select replace(rtrim(rtrim(p::text, '0'), '.'), '.', ',')
$function$
;

CREATE OR REPLACE FUNCTION public.rediger_fournisseur(a affaires)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.prive_radar;
begin
  select * into r from public.prive_radar where id = a.radar_id;
  return 'Objet : Un acheteur public pour vos produits / A public buyer for your products' || E'\n\n'
    || 'Bonjour, MAKCISS CAPITAL (makcisscapital.com) met en relation acheteurs et fournisseurs. '
    || 'Votre entreprise, ' || a.fournisseur_nom || ', a déjà remporté des marchés publics dans ce secteur. Un acheteur public achète en ce moment : « ' || trim(r.titre) || ' » ('
    || coalesce(nullif(r.acheteur, ''), 'administration') || ', ' || coalesce(r.pays, r.zone) || coalesce(', date limite ' || to_char(r.date_limite, 'DD/MM/YYYY'), '') || '). '
    || 'Nous pouvons vous accompagner et vous présenter d’autres acheteurs. Si vous remportez ce marché grâce à nous, une commission d’apport de '
    || public.pct(a.commission_pct) || ' % du contrat est due à MAKCISS CAPITAL. Intéressé ? Répondez à ce message.' || E'\n\n'
    || 'Hello, MAKCISS CAPITAL connects buyers and suppliers. ' || a.fournisseur_nom || ' has won public contracts in this sector. A public buyer is currently purchasing: "'
    || trim(r.titre) || '". We can support your bid and introduce you to more buyers (finder’s fee of ' || replace(public.pct(a.commission_pct), ',', '.')
    || '% only if you win through us). Interested? Just reply.' || E'\n\n' || 'Avis officiel / Official notice : ' || r.lien;
end $function$
;

CREATE OR REPLACE FUNCTION public.rediger_vendeur(a affaires)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d public.demandes; r public.prive_radar; pr public.produits; rep text; v text := public.prenom(a.vendeur_id); nf int;
begin
  if a.genre = 'radar' then
    select * into r from public.prive_radar where id = a.radar_id;
    select count(distinct nom) into nf from public.prive_fournisseurs where secteur = r.secteur and pays_acheteur = r.pays;
    return 'Bonjour ' || v || ', ici MAKCISS CAPITAL. Un acheteur public achète en ce moment. '
      || 'Qui : ' || coalesce(nullif(r.acheteur, ''), 'une administration') || ' (' || coalesce(r.pays, r.zone) || '). '
      || 'Ce qu’il veut : « ' || r.titre || ' » (' || r.secteur || '). '
      || coalesce('Date limite : ' || to_char(r.date_limite, 'DD/MM/YYYY') || '. ', '')
      || case when nf > 0 then nf || ' entreprise(s) ont déjà gagné ce genre de contrat dans ce pays : c’est un marché réel. ' else '' end
      || 'MAKCISS peut vous aider à préparer une offre. Condition : si vous remportez ce marché grâce à MAKCISS, une commission d’apport de '
      || public.pct(a.commission_pct) || ' % du montant du contrat est due à MAKCISS CAPITAL. Touchez « J’accepte » (vous acceptez cette condition) ou « Je refuse ».';
  end if;
  select * into d from public.demandes where id = a.demande_id;
  select * into pr from public.produits where id = a.produit_id;
  select texte into rep from public.affaire_messages where affaire_id = a.id and de = 'acheteur' order by cree_le desc limit 1;
  return 'Bonjour ' || v || ', ici MAKCISS CAPITAL. Un acheteur vérifié cherche « ' || d.titre || ' »'
    || coalesce(' (' || nullif(concat_ws(', ', nullif(d.quantite, ''), nullif(d.pays, '')), '') || ')', '') || '. Votre produit « ' || coalesce(pr.titre, 'votre produit') || ' » correspond.'
    || coalesce(' Sa réponse : « ' || left(rep, 400) || ' ».', '')
    || ' La commission MAKCISS habituelle s’applique quand la vente est livrée. Êtes-vous d’accord pour lui faire une offre ? Touchez « J’accepte » ou « Je refuse ».';
end $function$
;

CREATE OR REPLACE FUNCTION public.regler_commission_affaire(p_affaire uuid, p_pct numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.affaires;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.etape not in ('brouillon_vendeur', 'brouillon_fournisseur') then raise exception 'La commission se règle avant l’envoi de la proposition'; end if;
  update public.affaires set commission_pct = p_pct where id = a.id returning * into a;
  update public.affaire_messages set texte = case when a.etape = 'brouillon_fournisseur' then public.rediger_fournisseur(a) else public.rediger_vendeur(a) end
    where affaire_id = a.id and statut = 'brouillon';
end $function$
;

CREATE OR REPLACE FUNCTION public.valider_message_affaire(p_message uuid, p_texte text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  elsif a.etape = 'brouillon_fournisseur' then
    update public.affaires set etape = 'invitation_envoyee', maj_le = now() where id = a.id;
  elsif a.etape = 'brouillon_relation' then
    if a.genre = 'demande' then
      insert into public.conversations (produit_id, demande_id) values (a.produit_id, a.demande_id) returning id into c;
      insert into public.participants (conversation_id, profil_id) values (c, a.acheteur_id), (c, a.vendeur_id) on conflict do nothing;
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
end $function$
;

revoke execute on function public.rediger_vendeur(public.affaires), public.rediger_fournisseur(public.affaires), public.agent_negociateur() from public, anon, authenticated;
revoke execute on function public.regler_commission_affaire(uuid, numeric), public.declarer_marche_gagne(uuid, numeric, text) from public, anon;
grant execute on function public.regler_commission_affaire(uuid, numeric), public.declarer_marche_gagne(uuid, numeric, text) to authenticated;
