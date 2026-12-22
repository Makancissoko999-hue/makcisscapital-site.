-- La boutique du fondateur marche de bout en bout : visible, payable, et chaque commande CJ payée devient une tâche claire
do $m$ declare s text; n text; begin
  select pg_get_functiondef('public.boutique_vendeur(uuid)'::regprocedure) into s;
  n := replace(s, 'role = ''vendeur'' and statut', 'role in (''vendeur'', ''fondateur'') and statut'); if n = s then raise exception 'boutique_vendeur a changé'; end if; execute n;
  select pg_get_functiondef('public.facturer_commission()'::regprocedure) into s;
  n := replace(s, 'if new.statut = ''livree'' and old.statut is distinct from ''livree'' then', 'if new.statut = ''livree'' and old.statut is distinct from ''livree'' and not exists (select 1 from public.profils where id = new.vendeur_id and role = ''fondateur'') then'); if n = s then raise exception 'facturer_commission a changé'; end if; execute n;
end $m$;
-- Les numéros gratuits ou surtaxés ne marchent pas depuis l'étranger : on ne les propose plus
create or replace function public.telephone_credible(t text) returns boolean language sql immutable set search_path to 'public' as $f$ select t is not null and t !~ '(\d)\1{5,}' and t !~ '(0123456789|1234567|123456$)' and t !~ '^\+(33|34|39|40|41|43|48|49|351)(8[0-9]0|90[0-9])' $f$;
update public.prive_contacts set sur = 'douteux' where telephone is not null and not public.telephone_credible(telephone);
-- Où payer le fondateur : ses comptes de réception servent aussi aux clients de sa boutique (visibles seulement après l'acceptation d'une commande)
create or replace function public.moyens_vers_boutique() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  insert into paiement_vendeur (vendeur_id, moyens, instructions, modifie_le)
  select p.id, coalesce((select array_agg(distinct nom) from moyens_makciss where actif), '{}'), (select string_agg(nom || ' : ' || instructions, E'\n' order by cree_le) from moyens_makciss where actif), now() from profils p where p.role = 'fondateur' and p.statut = 'actif'
  on conflict (vendeur_id) do update set moyens = excluded.moyens, instructions = excluded.instructions, modifie_le = now();
  return null; end $f$;
create or replace trigger moyens_vers_boutique after insert or update or delete on public.moyens_makciss for each statement execute function public.moyens_vers_boutique();
insert into public.paiement_vendeur (vendeur_id, moyens, instructions, modifie_le)
  select p.id, coalesce((select array_agg(distinct nom) from public.moyens_makciss where actif), '{}'), (select string_agg(nom || ' : ' || instructions, E'\n' order by cree_le) from public.moyens_makciss where actif), now() from public.profils p where p.role = 'fondateur' and p.statut = 'actif'
  on conflict (vendeur_id) do nothing;
-- Client payé → produit à commander chez CJ
create table if not exists public.cj_commandes (commande_id uuid primary key references public.commandes(id), statut text not null default 'a_commander' check (statut in ('a_commander','commandee','livree')), suivi text, cree_le timestamptz not null default now(), commandee_le timestamptz);
alter table public.cj_commandes enable row level security; revoke all on public.cj_commandes from anon, authenticated;
create or replace function public.paiement_vers_cj() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare c commandes; t text; begin
  if new.statut <> 'confirme' or old.statut = 'confirme' then return null; end if;
  select * into c from commandes where id = new.commande_id; select titre into t from cj_produits where produit_id = c.produit_id; if t is null then return null; end if;
  insert into cj_commandes (commande_id) values (c.id) on conflict do nothing;
  perform notifier_fondateurs('commande', 'À commander chez CJ : ' || c.numero, 'Le client a payé. ' || c.quantite || ' × ' || t, '#prive/revenus');
  perform tracer('Client', 'commande payée', t, c.numero || ' · ' || new.montant || ' ' || new.devise); return null; end $f$;
create or replace trigger paiement_vers_cj after update on public.paiements for each row execute function public.paiement_vers_cj();
create or replace function public.cj_commandes_fondateur() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  return (select coalesce(jsonb_agg(x order by x.cree_le), '[]') from (select k.commande_id id, k.statut, k.suivi, k.cree_le, c.numero, c.quantite, c.adresse_livraison adresse, c.telephone_livraison telephone, p.pid, p.titre, p.titre_original, p.cout_eur * c.quantite cout, c.prix_unitaire * c.quantite paye, cl.nom client
    from cj_commandes k join commandes c on c.id = k.commande_id join cj_produits p on p.produit_id = c.produit_id left join profils cl on cl.id = c.client_id where k.statut <> 'livree') x); end $f$;
create or replace function public.cj_commande_avancer(p_id uuid, p_statut text, p_suivi text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare k cj_commandes; c commandes; s text := nullif(left(trim(p_suivi), 80), ''); begin
  if not est_fondateur() then raise exception 'Réservé au fondateur (double protection exigée)'; end if;
  select * into k from cj_commandes where commande_id = p_id for update; if not found then raise exception 'Commande introuvable'; end if;
  if not ((k.statut = 'a_commander' and p_statut = 'commandee') or (k.statut = 'commandee' and p_statut in ('commandee', 'livree'))) then raise exception 'Étape non permise'; end if;
  update cj_commandes set statut = p_statut, suivi = coalesce(s, suivi), commandee_le = coalesce(commandee_le, now()) where commande_id = p_id;
  select * into c from commandes where id = p_id;
  if p_statut = 'livree' then update commandes set statut = 'livree' where id = p_id and statut <> 'livree';
  elsif c.statut = 'acceptee' then update commandes set statut = 'en_livraison' where id = p_id; end if;
  if s is not null then perform notifier(c.client_id, 'livraison', 'Votre colis ' || c.numero, 'Numéro de suivi : ' || s, '#commandes'); end if;
  perform tracer('Fondateur', 'commande CJ : ' || p_statut, c.numero, s); end $f$;
revoke all on function public.moyens_vers_boutique(), public.paiement_vers_cj(), public.cj_commandes_fondateur(), public.cj_commande_avancer(uuid,text,text) from public, anon, authenticated;
grant execute on function public.cj_commandes_fondateur(), public.cj_commande_avancer(uuid,text,text) to authenticated;
