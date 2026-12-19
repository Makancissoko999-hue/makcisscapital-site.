-- Migration 29 :
-- 1. Négociation de la commission : MAKCISS propose un pourcentage (avec la valeur estimée du marché), le vendeur peut proposer le sien.
--    Le fondateur accepte ou refuse ; une règle « j'accepte automatiquement à partir de X % » fait avancer l'affaire même s'il n'est pas connecté.
-- 2. Agent Auditeur : chaque jour, liste les faiblesses et les erreurs dans l'Académie pour les étudier et les corriger.
-- 3. Sauvegarde : le fondateur télécharge toutes ses données.

alter table public.affaires add column if not exists commission_proposee numeric(5,2) check (commission_proposee between 0.5 and 30);
alter table public.affaires add column if not exists valeur_estimee numeric check (valeur_estimee > 0);
alter table public.affaires add column if not exists valeur_devise text check (valeur_devise ~ '^[A-Z]{3}$');

-- Le texte de proposition montre la valeur estimée et ce que la commission représente
create or replace function public.phrase_commission(a public.affaires) returns text language sql stable set search_path = public as $$
  select 'commission d’apport de ' || public.pct(a.commission_pct) || ' %'
    || case when a.valeur_estimee is not null then ' (valeur estimée du marché : ' || to_char(a.valeur_estimee, 'FM999G999G999G990') || ' ' || a.valeur_devise
         || ', soit environ ' || to_char(round(a.valeur_estimee * a.commission_pct / 100), 'FM999G999G999G990') || ' ' || a.valeur_devise || ')' else '' end
$$;

do $$ declare s text;
begin
  s := pg_get_functiondef('public.rediger_vendeur(public.affaires)'::regprocedure);
  s := replace(s, '''MAKCISS peut vous aider à préparer une offre. Condition : si vous remportez ce marché grâce à MAKCISS, une commission d’apport de ''
      || public.pct(a.commission_pct) || '' % du montant du contrat est due à MAKCISS CAPITAL. Touchez « J’accepte » (vous acceptez cette condition) ou « Je refuse ».''',
    '''MAKCISS peut vous aider à préparer une offre. Notre condition : si vous remportez ce marché grâce à MAKCISS, une '' || public.phrase_commission(a)
      || '' du montant du contrat est due à MAKCISS CAPITAL. Touchez « J’accepte », proposez votre pourcentage, ou « Je refuse ».''');
  if s not like '%phrase_commission%' then raise exception 'rediger_vendeur : remplacement non appliqué'; end if;
  execute s;
end $$;

-- Règle du fondateur : à partir de quel pourcentage une contre-proposition est acceptée automatiquement
create or replace function public.regler_commission_auto(p_min numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_min is not null and (p_min < 0.5 or p_min > 30) then raise exception 'Pourcentage entre 0,5 et 30'; end if;
  if p_min is null then delete from public.prive_config where cle = 'commission_auto_min';
  else insert into public.prive_config (cle, valeur) values ('commission_auto_min', p_min::text) on conflict (cle) do update set valeur = excluded.valeur; end if;
end $$;
create or replace function public.lire_commission_auto() returns numeric
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  return (select valeur::numeric from public.prive_config where cle = 'commission_auto_min');
end $$;

-- Valeur estimée du marché, réglée par le fondateur avant l'envoi
create or replace function public.regler_valeur_affaire(p_affaire uuid, p_montant numeric, p_devise text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.affaires;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  if p_montant is not null and (p_montant <= 0 or p_montant > 1e13) then raise exception 'Montant invalide'; end if;
  if p_devise !~ '^[A-Z]{3}$' then raise exception 'Devise invalide'; end if;
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.etape not in ('brouillon_vendeur', 'brouillon_fournisseur') then raise exception 'La valeur se règle avant l’envoi de la proposition'; end if;
  update public.affaires set valeur_estimee = p_montant, valeur_devise = p_devise where id = a.id returning * into a;
  update public.affaire_messages set texte = case when a.etape = 'brouillon_fournisseur' then public.rediger_fournisseur(a) else public.rediger_vendeur(a) end
    where affaire_id = a.id and statut = 'brouillon';
end $$;

-- Accord commun : le vendeur a accepté une commission, on prépare la mise en relation
create or replace function public.accord_affaire(a public.affaires) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.affaires set etape = 'brouillon_relation', maj_le = now() where id = a.id;
  insert into public.affaire_messages (affaire_id, de, pour, texte, statut)
  values (a.id, 'makciss', case when a.genre = 'demande' then 'les_deux' else 'vendeur' end, public.rediger_relation(a), 'brouillon');
end $$;
revoke execute on function public.accord_affaire(public.affaires) from public, anon, authenticated;

-- Le vendeur propose son pourcentage
create or replace function public.contre_proposer_commission(p_affaire uuid, p_pct numeric, p_texte text default '') returns text
language plpgsql security definer set search_path = public as $$
declare a public.affaires; mini numeric;
begin
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.vendeur_id is distinct from auth.uid() or a.etape <> 'attente_vendeur' or a.genre <> 'radar' then raise exception 'Cette affaire n’attend pas votre proposition'; end if;
  if p_pct is null or p_pct < 0.5 or p_pct > 30 then raise exception 'Proposez un pourcentage entre 0,5 et 30'; end if;
  if p_pct >= a.commission_pct then raise exception 'Votre proposition est égale ou supérieure à celle de MAKCISS : touchez simplement « J’accepte »'; end if;
  update public.affaires set commission_proposee = p_pct, maj_le = now() where id = a.id;
  insert into public.affaire_messages (affaire_id, de, pour, texte, statut, envoye_le)
  values (a.id, 'vendeur', 'fondateur', 'Je propose une commission de ' || public.pct(p_pct) || ' %.' || coalesce(nullif(' ' || left(trim(p_texte), 500), ' '), ''), 'envoye', now());
  select valeur::numeric into mini from public.prive_config where cle = 'commission_auto_min';
  if mini is not null and p_pct >= mini then
    update public.affaires set commission_pct = p_pct, commission_proposee = null where id = a.id returning * into a;
    perform public.accord_affaire(a);
    perform public.notifier(a.vendeur_id, 'affaire', 'Proposition acceptée : ' || public.pct(p_pct) || ' %', left(a.titre, 120) || '. MAKCISS prépare la suite.', '#affaires');
    perform public.notifier_fondateurs('affaire', 'Commission acceptée automatiquement : ' || public.pct(p_pct) || ' %', left(a.titre, 80) || ' (votre règle : à partir de ' || public.pct(mini) || ' %). Mise en relation à valider.', '#prive');
    return 'acceptee';
  end if;
  perform public.notifier_fondateurs('affaire', 'Le vendeur propose ' || public.pct(p_pct) || ' % au lieu de ' || public.pct(a.commission_pct) || ' %', left(a.titre, 100) || '. Acceptez ou refusez dans Privé > Affaires.', '#prive');
  return 'en_attente';
end $$;

-- Le fondateur répond à la contre-proposition
create or replace function public.decider_commission(p_affaire uuid, p_accepte boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a public.affaires;
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.commission_proposee is null or a.etape <> 'attente_vendeur' then raise exception 'Aucune contre-proposition en attente'; end if;
  if p_accepte then
    update public.affaires set commission_pct = a.commission_proposee, commission_proposee = null where id = a.id returning * into a;
    perform public.accord_affaire(a);
    perform public.notifier(a.vendeur_id, 'affaire', 'Proposition acceptée : ' || public.pct(a.commission_pct) || ' %', left(a.titre, 120) || '. MAKCISS prépare la suite.', '#affaires');
  else
    update public.affaires set commission_proposee = null, maj_le = now() where id = a.id;
    insert into public.affaire_messages (affaire_id, de, pour, texte, statut, envoye_le)
    values (a.id, 'makciss', 'vendeur', 'MAKCISS CAPITAL maintient sa commission d’apport de ' || public.pct(a.commission_pct) || ' %. Vous pouvez accepter ou refuser l’affaire.', 'envoye', now());
    perform public.notifier(a.vendeur_id, 'affaire', 'Réponse de MAKCISS sur la commission', 'MAKCISS maintient ' || public.pct(a.commission_pct) || ' %. Acceptez ou refusez dans Mes affaires.', '#affaires');
  end if;
end $$;

-- « J'accepte » du vendeur passe désormais par l'accord commun
create or replace function public.decision_vendeur(p_affaire uuid, p_accepte boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a public.affaires;
begin
  select * into a from public.affaires where id = p_affaire for update;
  if not found or a.vendeur_id is distinct from auth.uid() or a.etape <> 'attente_vendeur' then raise exception 'Cette affaire n’attend pas votre décision'; end if;
  if p_accepte then
    update public.affaires set commission_proposee = null where id = a.id;
    perform public.accord_affaire(a);
    perform public.notifier_fondateurs('affaire', 'Le vendeur accepte : ' || left(a.titre, 70), 'Commission ' || public.pct(a.commission_pct) || ' %. La mise en relation attend votre validation dans Privé > Affaires.', '#prive');
  else
    update public.affaires set etape = 'declinee', maj_le = now() where id = a.id;
    perform public.notifier_fondateurs('affaire', 'Le vendeur refuse : ' || left(a.titre, 70), 'Affaire classée.', '#prive');
  end if;
end $$;

revoke execute on function public.regler_commission_auto(numeric), public.lire_commission_auto(), public.regler_valeur_affaire(uuid, numeric, text),
  public.contre_proposer_commission(uuid, numeric, text), public.decider_commission(uuid, boolean), public.decision_vendeur(uuid, boolean) from public, anon;
grant execute on function public.regler_commission_auto(numeric), public.lire_commission_auto(), public.regler_valeur_affaire(uuid, numeric, text),
  public.contre_proposer_commission(uuid, numeric, text), public.decider_commission(uuid, boolean), public.decision_vendeur(uuid, boolean) to authenticated;

-- Les listes montrent la contre-proposition et la valeur estimée
do $$ declare s text;
begin
  s := pg_get_functiondef('public.affaires_fondateur(text)'::regprocedure);
  s := replace(s, 'a.commission_pct, a.fournisseur_nom,', 'a.commission_pct, a.commission_proposee, a.valeur_estimee, a.valeur_devise, a.fournisseur_nom,');
  if s not like '%commission_proposee%' then raise exception 'affaires_fondateur : remplacement non appliqué'; end if;
  execute s;
  s := pg_get_functiondef('public.mes_affaires()'::regprocedure);
  s := replace(s, '''commission_pct'', a.commission_pct,', '''commission_pct'', a.commission_pct, ''commission_proposee'', a.commission_proposee, ''valeur_estimee'', a.valeur_estimee, ''valeur_devise'', a.valeur_devise,');
  if s not like '%commission_proposee%' then raise exception 'mes_affaires : remplacement non appliqué'; end if;
  execute s;
end $$;

-- 2. L'Auditeur : faiblesses et erreurs, chaque jour, dans l'Académie
insert into public.prive_postes (code, nom, poste, mission, interdits, niveau, lieu, frequence, ordre) values
  ('auditeur', 'Auditeur', 'Trouver les faiblesses et les erreurs',
   'Chaque jour, contrôle tout le système et écrit dans l’Académie la liste des faiblesses : agents en échec ou en retard, sources du Radar qui ne répondent plus, affaires sans réponse, demandes sans vendeur, produits sans photo, identités en attente, factures en retard, alertes ouvertes. Chaque point vient avec une piste de correction.',
   array['Corriger ou supprimer quoi que ce soit lui-même', 'Toucher à l’argent'], 2, 'base', 'chaque jour', 14)
on conflict (code) do update set mission = excluded.mission, frequence = excluded.frequence;

create or replace function public.agent_auditeur() returns integer
language plpgsql security definer set search_path = public as $$
declare t text := ''; x text; n int; nb int := 0;
begin
  select string_agg('• ' || nom || ' : ' || resultat, E'\n') into x from public.prive_agents where statut <> 'ok';
  if x is not null then t := t || E'AGENTS EN ÉCHEC\n' || x || E'\nPiste : lire l’erreur, vérifier la source ou la règle concernée.\n\n'; nb := nb + 1; end if;
  select string_agg('• ' || a.nom || ' (dernier passage ' || to_char(a.dernier_passage at time zone 'Europe/Madrid', 'DD/MM HH24:MI') || ')', E'\n') into x
    from public.prive_agents a where a.dernier_passage < now() - interval '26 hours';
  if x is not null then t := t || E'AGENTS EN RETARD\n' || x || E'\nPiste : vérifier la tâche planifiée de l’agent.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.affaires where etape = 'expiree' and maj_le > now() - interval '7 days';
  if n > 0 then t := t || E'AFFAIRES SANS RÉPONSE (7 jours)\n• ' || n || E' affaire(s) classée(s) faute de réponse.\nPiste : messages plus courts, relance, meilleur moment d’envoi.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.affaire_messages where statut = 'brouillon' and cree_le < now() - interval '2 days';
  if n > 0 then t := t || E'MESSAGES À VALIDER QUI ATTENDENT\n• ' || n || E' brouillon(s) attendent votre validation depuis plus de 2 jours.\nPiste : fixer une règle d’acceptation automatique de la commission, valider par lots.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.demandes d where d.statut = 'ouverte' and d.cree_le < now() - interval '2 days' and not exists (select 1 from public.correspondances c where c.demande_id = d.id);
  if n > 0 then t := t || E'DEMANDES SANS VENDEUR\n• ' || n || E' recherche(s) d’acheteurs sans aucun produit correspondant.\nPiste : recruter des vendeurs de ces catégories (Radar Fournisseurs).\n\n'; nb := nb + 1; end if;
  select string_agg('• ' || secteur || ' : ' || nb_opp || ' acheteur(s), aucun vendeur MAKCISS', E'\n') into x from (
    select r.secteur, count(*) nb_opp from public.prive_radar r
    where r.secteur is not null and coalesce(r.date_limite, r.publie + 30, current_date) >= current_date
      and not exists (select 1 from public.produits p where p.statut = 'publie' and p.categorie = r.secteur)
    group by 1 order by 2 desc limit 9) s;
  if x is not null then t := t || E'SECTEURS AVEC ACHETEURS MAIS SANS VENDEUR\n' || x || E'\nPiste : inviter les fournisseurs gagnants de ces secteurs (affaires du Négociateur).\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.produits where statut = 'publie' and (photos is null or array_length(photos, 1) is null);
  if n > 0 then t := t || E'PRODUITS SANS PHOTO\n• ' || n || E' produit(s) publié(s) sans photo.\nPiste : demander une photo au vendeur.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.verifications where statut = 'en_attente' and cree_le < now() - interval '1 day';
  if n > 0 then t := t || E'IDENTITÉS EN ATTENTE\n• ' || n || E' pièce(s) d’identité attendent depuis plus d’un jour.\nPiste : contrôler dans Privé > Identités.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.factures where statut = 'a_payer' and cree_le < now() - interval '15 days';
  if n > 0 then t := t || E'FACTURES EN RETARD\n• ' || n || E' facture(s) non réglée(s) depuis plus de 15 jours.\nPiste : le Trésorier relance ; voir Privé > Argent.\n\n'; nb := nb + 1; end if;
  select count(*) into n from public.prive_alertes where statut = 'ouverte';
  if n > 0 then t := t || E'ALERTES OUVERTES\n• ' || n || E' alerte(s) des agents non traitée(s).\nPiste : Privé > Alertes des agents.\n\n'; nb := nb + 1; end if;
  if nb = 0 then t := E'Aucune faiblesse détectée aujourd’hui. Tous les contrôles sont passés.\n'; end if;
  insert into public.prive_academie (theme, titre, contenu, source, auteur)
  values ('Faiblesses et erreurs', 'Audit du ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM/YYYY') || ' : ' || nb || ' point(s) à étudier',
          'Contrôle fait uniquement sur les données réelles du système.' || E'\n\n' || t, 'Données du système', 'Auditeur');
  perform public.agent_passage('auditeur', nb || ' faiblesse(s) listée(s) dans l’Académie');
  return nb;
end $$;
revoke execute on function public.agent_auditeur() from public, anon, authenticated;
select cron.unschedule('agent-auditeur') where exists (select 1 from cron.job where jobname = 'agent-auditeur');
select cron.schedule('agent-auditeur', '31 5 * * *', 'select public.agent_auditeur()');

-- 3. Sauvegarde du fondateur : toutes ses données en un fichier
create or replace function public.sauvegarde_fondateur() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return jsonb_build_object(
    'date', now(), 'version', 'MAKCISS CAPITAL',
    'membres', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('email', u.email)), '[]') from public.profils p left join auth.users u on u.id = p.id),
    'produits', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.produits x),
    'commandes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.commandes x),
    'demandes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.demandes x),
    'affaires', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.affaires x),
    'affaire_messages', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.affaire_messages x),
    'factures', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.factures x),
    'abonnements', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.abonnements x),
    'fournisseurs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.prive_fournisseurs x),
    'radar', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.prive_radar x where coalesce(x.date_limite, x.publie + 30, current_date) >= current_date),
    'academie', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.prive_academie x),
    'journal', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.prive_journal order by quand desc limit 5000) x));
end $$;
revoke execute on function public.sauvegarde_fondateur() from public, anon;
grant execute on function public.sauvegarde_fondateur() to authenticated;
