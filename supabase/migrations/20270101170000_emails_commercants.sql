-- Le commerçant est prévenu par email d'une commande, d'une réservation, d'un rendez-vous ou d'un paiement.
-- Avant, seule la notification de l'application partait : sans notifications actives, il ne savait rien.
-- L'email part tout de suite si aucun appareil ne peut sonner, sinon après 30 minutes sans lecture. Dix par jour au plus par commerçant.
do $m$
declare d text := pg_get_functiondef('emails_place()'::regprocedure);
begin
  if strpos(d, '''commerce''') = 0 then
    if strpos(d, '(''etape'',''recue'',''video'')') = 0 then raise exception 'emails_place a changé'; end if;
    execute replace(d, '(''etape'',''recue'',''video'')', '(''etape'',''recue'',''video'',''commerce'')');
  end if;
end $m$;

-- Ce qu'une notification annonce au commerçant ; null = pas d'email
create or replace function courrier_pro_sujet(p_type text, p_titre text, p_lien text) returns text language sql immutable set search_path to 'public' as $f$
  select case
    when p_type = 'affaire' and p_lien ~ '^#(ma-boutique|mon-site)/\d+$' then case
      when p_titre ~ '^(Nouvelle commande|Nuevo pedido|New order)' then 'commande'
      when p_titre ~ '^(Nouvelle réservation|Nueva reserva|New booking)' then 'reservation'
      when p_titre ~ '^(Carte cadeau|Tarjeta regalo|Gift card)' then 'cadeau'
      when p_titre ~ '^(Commande annulée|Pedido anulado|Order cancelled|Annulée par le client|Anulada por el cliente|Cancelled by the customer)' then 'annulee' end
    when p_type = 'rdv' and p_titre = 'Nouveau rendez-vous' then 'rdv'
    when p_type = 'rdv' and p_titre = 'Rendez-vous annulé' then 'rdv_annule'
    when p_type = 'commande' and p_titre ~ '^Nouvelle commande n° \d+$' then 'a_confirmer'
    when p_type = 'commande' and p_titre ~ '^Commande payée .+ : à envoyer$' then 'a_envoyer'
    when p_type = 'commande' and p_titre ~ '^(Commande annulée, n° \d+|Commande n° \d+ annulée)$' then 'annulee'
    when (p_type = 'commande' and p_titre ~ '^Paiement annoncé, n° ') or (p_type = 'argent' and p_titre ~ '^Paiement à vérifier : ') then 'paiement' end $f$;

-- Les lettres à envoyer maintenant. Jamais le nom ni les mots du client : le commerçant les lit dans son espace.
create or replace function courrier_pros(p_max int default 10) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(z) - 'le' - 'rang' - 'deja'), '[]') from (select * from (
    select 'pro-' || n.id as cle, s.sujet, lower(u.email) as email, n.lien, n.cree_le as le,
      coalesce((select b.langue from boutiques b where n.lien = '#ma-boutique/' || b.id), (select k.langue from sites_clients k where n.lien = '#mon-site/' || k.id),
        case when p.role = 'fondateur' then 'fr' when p.pays in ('Espagne','Mexique','Colombie','Argentine','Chili','Pérou','Équateur','Uruguay') then 'es' when p.pays in ('Royaume-Uni','États-Unis','Irlande','Nigeria','Ghana') then 'en' else 'fr' end) as langue,
      row_number() over (partition by n.profil_id order by n.cree_le) as rang,
      (select count(*) from envois e where e.genre = 'commerce' and e.email = lower(u.email) and e.premier_le > now() - interval '24 hours') as deja
    from notifications n cross join lateral (select courrier_pro_sujet(n.type, n.titre, n.lien) as sujet) s join profils p on p.id = n.profil_id join auth.users u on u.id = n.profil_id
    where s.sujet is not null and not n.lu and n.cree_le > now() - interval '24 hours' and u.email is not null and u.email_confirmed_at is not null and p.statut is distinct from 'suspendu'
      and (n.cree_le < now() - interval '30 minutes' or not exists (select 1 from push_abonnements a where a.profil_id = n.profil_id))
      and not exists (select 1 from tv_reglages r where r.profil_id = n.profil_id and n.type = any(r.push_muet))
      and envoi_libre('pro-' || n.id)
    ) t where rang + deja <= 10 order by le limit least(greatest(p_max, 1), 20)) z);
end $f$;
revoke all on function courrier_pros(int), courrier_pro_sujet(text, text, text) from public, anon, authenticated;
grant execute on function courrier_pros(int), courrier_pro_sujet(text, text, text) to service_role;

-- Réveille le facteur quand aucun appareil ne peut sonner. Un souci d'email ne bloque jamais une commande.
create or replace function courrier_pro_reveiller() returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $f$
begin
  begin
    if courrier_pro_sujet(new.type, new.titre, new.lien) is null or exists (select 1 from push_abonnements where profil_id = new.profil_id) then return null; end if;
    perform net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/facteur',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')),
      body := '{"etapes":true}'::jsonb, timeout_milliseconds := 30000);
  exception when others then null; end;
  return null;
end $f$;
revoke all on function courrier_pro_reveiller() from public, anon, authenticated;
drop trigger if exists z_email_commerce on notifications;
create trigger z_email_commerce after insert on notifications for each row execute function courrier_pro_reveiller();
