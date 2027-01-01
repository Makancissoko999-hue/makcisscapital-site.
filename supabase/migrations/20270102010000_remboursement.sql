-- Un vendeur payé peut déclarer un remboursement. L'acheteur répond : argent reçu, ou rien reçu.
-- MAKCISS ne touche jamais l'argent : le vendeur rembourse lui-même, la base garde la trace.
create table if not exists remboursements (
  id uuid primary key default gen_random_uuid(), commande_id uuid not null references commandes(id), vendeur_id uuid not null references profils(id), client_id uuid not null references profils(id),
  montant numeric not null check (montant > 0), devise text not null, moyen text not null check (char_length(moyen) <= 60), reference text not null check (char_length(reference) between 4 and 120), raison text not null default '' check (char_length(raison) <= 300),
  statut text not null default 'attente' check (statut in ('attente', 'recu', 'pas_recu')), declare_le timestamptz not null default now(), repondu_le timestamptz);
create unique index if not exists remboursement_actif on remboursements (commande_id) where statut in ('attente', 'recu');
create index if not exists remboursements_commande on remboursements (commande_id);
create index if not exists remboursements_vendeur on remboursements (vendeur_id);
create index if not exists remboursements_client on remboursements (client_id);
alter table remboursements enable row level security;
drop policy if exists remboursements_lecture on remboursements;
create policy remboursements_lecture on remboursements for select to authenticated using ((select auth.uid()) in (client_id, vendeur_id) or est_fondateur());
revoke all on remboursements from anon, authenticated;
grant select on remboursements to authenticated;
drop trigger if exists registre_suivi on remboursements;
create trigger registre_suivi after insert or update on remboursements for each row execute function registre_inscrire();
drop trigger if exists registre_sans_suppression on remboursements;
create trigger registre_sans_suppression before delete on remboursements for each row execute function registre_interdit();
drop trigger if exists registre_sans_vidage on remboursements;
create trigger registre_sans_vidage before truncate on remboursements for each statement execute function registre_interdit();

create or replace function rembourser_commande(p_commande uuid, p_moyen text, p_reference text, p_raison text default '') returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare c commandes; i uuid;
begin
  select * into c from commandes where id = p_commande for update;
  if c.id is null or auth.uid() is null or c.vendeur_id <> auth.uid() then raise exception 'Commande introuvable.'; end if;
  if not commande_payee(c.id) then raise exception 'Cette commande n’est pas payée : il n’y a rien à rembourser.'; end if;
  if c.statut not in ('acceptee', 'en_livraison', 'livree') then raise exception 'Cette commande est déjà terminée.'; end if;
  if exists (select 1 from remboursements where commande_id = c.id and statut in ('attente', 'recu')) then raise exception 'Un remboursement est déjà déclaré pour cette commande.'; end if;
  if coalesce(trim(p_moyen), '') = '' then raise exception 'Indiquez comment vous avez remboursé.'; end if;
  if char_length(coalesce(trim(p_reference), '')) < 4 then raise exception 'Ajoutez la référence du remboursement.'; end if;
  insert into remboursements (commande_id, vendeur_id, client_id, montant, devise, moyen, reference, raison)
    values (c.id, c.vendeur_id, c.client_id, c.quantite * c.prix_unitaire, c.devise, left(trim(p_moyen), 60), left(trim(p_reference), 120), left(trim(coalesce(p_raison, '')), 300)) returning id into i;
  perform notifier(c.client_id, 'argent', 'Remboursement à vérifier · ' || c.numero, 'Le vendeur dit vous avoir rendu ' || c.quantite * c.prix_unitaire || ' ' || c.devise || '. Regardez votre compte, puis répondez.', '#commandes');
  return i;
end $f$;

create or replace function repondre_remboursement(p_id uuid, p_recu boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
declare r remboursements; c commandes;
begin
  select * into r from remboursements where id = p_id for update;
  if r.id is null or auth.uid() is null or r.client_id <> auth.uid() then raise exception 'Remboursement introuvable.'; end if;
  if r.statut <> 'attente' then raise exception 'Ce remboursement a déjà reçu une réponse.'; end if;
  if p_recu is null then raise exception 'Dites si l’argent est arrivé.'; end if;
  update remboursements set statut = case when p_recu then 'recu' else 'pas_recu' end, repondu_le = now() where id = r.id;
  select * into c from commandes where id = r.commande_id for update;
  -- il a répondu : l'email « à vérifier » ne part plus
  update notifications set lu = true where profil_id = r.client_id and titre = 'Remboursement à vérifier · ' || c.numero and not lu;
  if p_recu then
    if c.statut in ('acceptee', 'en_livraison') then
      perform set_config('makciss.rembourse', c.id::text, true);
      update commandes set statut = 'annulee' where id = c.id;
      perform set_config('makciss.rembourse', '', true);
      -- les deux personnes savent déjà : pas de second message « annulée »
      update notifications set lu = true where profil_id in (c.client_id, c.vendeur_id) and cree_le = now() and titre = 'Commande ' || c.numero || ' : annulée';
    end if;
    perform notifier(c.vendeur_id, 'argent', 'Remboursement reçu par le client · ' || c.numero, 'Le client a bien reçu l’argent. C’est terminé.', '#commandes');
    perform notifier_fondateurs('argent', 'Commande remboursée · ' || c.numero, r.montant || ' ' || r.devise || case when c.statut = 'livree' then '. Elle était livrée : regardez la commission.' else '. La commande est annulée.' end, '#commandes');
  else
    perform notifier(c.vendeur_id, 'argent', 'Le client n’a pas reçu le remboursement · ' || c.numero, 'Vérifiez votre envoi, puis déclarez-le de nouveau.', '#commandes');
    perform notifier_fondateurs('alerte', 'Litige de remboursement · ' || c.numero, r.montant || ' ' || r.devise || ' · référence ' || r.reference, '#commandes');
  end if;
end $f$;
revoke all on function rembourser_commande(uuid, text, text, text), repondre_remboursement(uuid, boolean) from public, anon;
grant execute on function rembourser_commande(uuid, text, text, text), repondre_remboursement(uuid, boolean) to authenticated;

-- Les mots des emails vivent dans la base : un nouvel email ne demande plus de changer le facteur
create table if not exists courrier_mots (sujet text primary key, mots jsonb not null check (jsonb_array_length(mots) = 3));
alter table courrier_mots enable row level security;
revoke all on courrier_mots from anon, authenticated;
insert into courrier_mots values
  ('remb_a_voir', '[["Le vendeur dit vous avoir remboursé", "Regardez votre compte, puis dites dans votre espace si l’argent est arrivé."], ["El vendedor dice que te ha reembolsado", "Mira tu cuenta y di en tu espacio si el dinero ha llegado."], ["The seller says they have refunded you", "Check your account, then say in your space whether the money has arrived."]]'),
  ('remb_non', '[["Le client n’a pas reçu le remboursement", "Vérifiez votre envoi avec votre banque, puis déclarez-le de nouveau dans votre espace."], ["El cliente no ha recibido el reembolso", "Comprueba el envío con tu banco y decláralo de nuevo en tu espacio."], ["The customer has not received the refund", "Check the transfer with your bank, then declare it again in your space."]]')
  on conflict (sujet) do update set mots = excluded.mots;

do $m$ declare d text; a text; n text; begin
  -- l'email part aussi pour un remboursement
  d := pg_get_functiondef('courrier_pro_sujet(text,text,text)'::regprocedure); a := 'when p_type = ''argent'' and p_titre ~ ''^Le client attend votre réponse';
  if position('remb_a_voir' in d) = 0 then if position(a in d) = 0 then raise exception 'repère sujet'; end if;
    execute replace(d, a, 'when p_type = ''argent'' and p_titre ~ ''^Remboursement à vérifier · '' then ''remb_a_voir'' when p_type = ''argent'' and p_titre ~ ''^Le client n’a pas reçu le remboursement · '' then ''remb_non'' ' || a); end if;
  d := pg_get_functiondef('courrier_pros(integer)'::regprocedure); a := 's.sujet, lower(u.email) as email,';
  if position('courrier_mots' in d) = 0 then if position(a in d) = 0 then raise exception 'repère mots'; end if;
    execute replace(d, a, 's.sujet, (select w.mots from courrier_mots w where w.sujet = s.sujet) as mots, lower(u.email) as email,'); end if;
  -- seule la réponse de l'acheteur peut annuler une commande payée
  d := pg_get_functiondef('avancer_commande()'::regprocedure); a := 'if new.statut in (''annulee'', ''refusee'') and exists';
  if position('makciss.rembourse' in d) = 0 then if position(a in d) = 0 then raise exception 'repère garde'; end if;
    execute replace(d, a, 'if new.statut = ''annulee'' and moi = old.client_id and coalesce(current_setting(''makciss.rembourse'', true), '''') = old.id::text and exists (select 1 from public.remboursements where commande_id = old.id and statut = ''recu'') then new.modifie_le := now(); return new; end if;' || E'\n    ' || a); end if;
  -- pas de relance « colis à envoyer » pendant un remboursement ; un rappel à l'acheteur qui ne répond pas
  d := pg_get_functiondef('agent_suivi()'::regprocedure); a := 'where z.cas is not null loop'; n := 'perform agent_passage(''suivi''';
  if position('remboursements' in d) = 0 then if position(a in d) = 0 or position(n in d) = 0 then raise exception 'repère suivi'; end if;
    d := replace(d, a, 'where z.cas is not null and not exists (select 1 from remboursements b where b.commande_id = z.id and b.statut in (''attente'', ''recu'')) loop');
    execute replace(d, n, 'for r in select b.id, b.client_id, c.numero, b.montant, b.devise from remboursements b join commandes c on c.id = b.commande_id where b.statut = ''attente'' and b.declare_le < now() - interval ''5 days'' loop
    k := alerter(''suivi'', ''attention'', ''Remboursement sans réponse · '' || r.numero, ''Le vendeur dit avoir rendu '' || r.montant || '' '' || r.devise || '' depuis plus de 5 jours. Le client n’a pas répondu.'', ''commande'', r.id, ''remb-'' || r.id); n := n + k;
    if k > 0 then perform notifier(r.client_id, ''argent'', ''Remboursement à vérifier · '' || r.numero, ''Dites si l’argent est arrivé : le vendeur attend votre réponse.'', ''#commandes''); end if;
  end loop;
  ' || n); end if;
end $m$;
