-- Dès que le fondateur confirme l'argent reçu, l'Agent CJ prépare la commande chez le fournisseur. Il ne la paie jamais.
alter table public.reservations add column if not exists cj_ordre text, add column if not exists cj_etat text, add column if not exists cj_essais int not null default 0;
create or replace function public.lancer_commande_cj() returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if new.statut = 'payee' and old.statut is distinct from 'payee' and new.cj_ordre is null and exists (select 1 from cj_produits where produit_id = new.produit_id and vid is not null) and exists (select 1 from vault.secrets where name = 'cj_cle') then
    begin perform net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/cj', headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')), body := jsonb_build_object('commander', new.id), timeout_milliseconds := 60000);
    exception when others then null; end; end if; return new; end $$;
create or replace trigger reservations_commande_cj after update of statut on public.reservations for each row execute function public.lancer_commande_cj();
-- Donne à l'agent ce qu'il faut pour UNE réservation payée ; trois essais au plus, jamais deux commandes (même numéro chez CJ)
create or replace function public.cj_a_commander(p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r reservations; c cj_produits; begin
  select * into r from reservations where id = p_id for update; if r.id is null or r.statut <> 'payee' or r.cj_ordre is not null or r.cj_essais >= 3 or agents_arretes() then return null; end if;
  select * into c from cj_produits where produit_id = r.produit_id and vid is not null limit 1; if c.pid is null then return null; end if;
  update reservations set cj_essais = cj_essais + 1, cj_etat = 'en_cours' where id = r.id;
  return jsonb_build_object('id', r.id, 'numero', 'MAK-' || r.numero, 'nom', r.nom, 'telephone', r.telephone, 'adresse', r.adresse, 'pays', r.pays, 'quantite', r.quantite, 'vid', c.vid, 'transport', c.transport, 'entrepot', c.entrepot); end $$;
create or replace function public.cj_commande_note(p_id uuid, p_ordre text, p_erreur text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare r reservations; begin
  update reservations set cj_ordre = coalesce(nullif(p_ordre, ''), cj_ordre), cj_etat = case when nullif(p_ordre, '') is not null then 'a_payer' else 'a_la_main' end where id = p_id returning * into r; if r.id is null then return; end if;
  if nullif(p_ordre, '') is not null then perform notifier_fondateurs('commande', 'Commande n° ' || r.numero || ' prête chez CJ', 'L’adresse et le produit sont déjà remplis. Il reste à la payer chez CJ.', '#prive/ventes');
  else perform notifier_fondateurs('commande', 'Commande n° ' || r.numero || ' : à faire chez CJ', left(coalesce(p_erreur, 'CJ n’a pas répondu'), 160), '#prive/ventes'); end if;
  perform tracer('Agent CJ', case when nullif(p_ordre, '') is not null then 'commande préparée, non payée' else 'commande à faire à la main' end, r.titre, 'n° ' || r.numero || coalesce(' · ' || left(p_erreur, 120), '')); end $$;
create or replace function public.cj_a_suivre() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'ordre', cj_ordre)), '[]') from (select id, cj_ordre from reservations where cj_ordre is not null and (statut = 'payee' or (statut = 'commandee' and suivi is null)) order by maj_le limit 15) x $$;
create or replace function public.cj_suivi_note(p_id uuid, p_suivi text) returns void language plpgsql security definer set search_path to 'public' as $$
declare r reservations; s text := nullif(left(trim(coalesce(p_suivi, '')), 80), ''); begin
  update reservations set statut = 'commandee', cj_etat = 'payee', suivi = coalesce(s, suivi), maj_le = now() where id = p_id and statut in ('payee','commandee') and (statut = 'payee' or (s is not null and suivi is distinct from s)) returning * into r; if r.id is null then return; end if;
  perform tracer('Agent CJ', 'colis en route', r.titre, 'n° ' || r.numero || coalesce(' · ' || s, ''));
  if s is not null then perform notifier_fondateurs('commande', 'Colis n° ' || r.numero || ' en route', 'Suivi : ' || s || '. Le client le voit sur sa page.', '#prive/ventes'); end if; end $$;
revoke all on function public.lancer_commande_cj(), public.cj_a_commander(uuid), public.cj_commande_note(uuid,text,text), public.cj_a_suivre(), public.cj_suivi_note(uuid,text) from public, anon, authenticated;
grant execute on function public.cj_a_commander(uuid), public.cj_commande_note(uuid,text,text), public.cj_a_suivre(), public.cj_suivi_note(uuid,text) to service_role;
do $m$ declare d text; begin d := pg_get_functiondef('public.ventes_fondateur()'::regprocedure); if position('r.cj_ordre' in d) = 0 then if position('r.suivi, r.cree_le, c.sku' in d) = 0 then raise exception 'ancre'; end if; execute replace(d, 'r.suivi, r.cree_le, c.sku', 'r.suivi, r.cree_le, r.cj_ordre, r.cj_etat, c.sku'); end if; end $m$;
