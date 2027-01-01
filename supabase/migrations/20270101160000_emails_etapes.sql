-- Le client est prévenu par email à chaque étape importante de sa commande, dans sa langue.
-- Une lettre = une clé dans « envois » : elle ne part jamais deux fois. L'email part tout de suite ; le passage de chaque heure rattrape un oubli.
alter table reservations add column if not exists langue text not null default 'fr' check (langue in ('fr','es','en'));

do $m$ declare d text; begin
  d := pg_get_functiondef('reserver_produit(jsonb)'::regprocedure);
  if strpos(d, 'pays, note, canal, langue)') = 0 then
    if strpos(d, 'pays, note, canal) values (') = 0 or strpos(d, 'canal_connu(p->>''canal'')) returning') = 0 then raise exception 'reserver_produit a changé'; end if;
    d := replace(d, 'pays, note, canal) values (', 'pays, note, canal, langue) values (');
    d := replace(d, 'canal_connu(p->>''canal'')) returning', 'canal_connu(p->>''canal''), case when p->>''langue'' in (''es'',''en'') then p->>''langue'' else ''fr'' end) returning');
    execute d;
  end if;
  -- Les emails de commande comptent dans la journée, et passent avant la prospection
  d := pg_get_functiondef('emails_place()'::regprocedure);
  if strpos(d, '''etape''') = 0 then
    if strpos(d, 'from compte_emails where le > now() - interval ''24 hours'')') = 0 then raise exception 'emails_place a changé'; end if;
    execute replace(d, 'from compte_emails where le > now() - interval ''24 hours'')', 'from compte_emails where le > now() - interval ''24 hours'') - (select count(*) from envois where genre in (''etape'',''recue'',''video'') and parti_le > now() - interval ''24 hours'')');
  end if;
  d := pg_get_functiondef('reserver_envoi(text,text,text)'::regprocedure);
  if strpos(d, '''etape''') = 0 then
    if strpos(d, 'if p_genre <> ''resume'' and') = 0 then raise exception 'reserver_envoi a changé'; end if;
    execute replace(d, 'if p_genre <> ''resume'' and', 'if p_genre not in (''resume'',''etape'') and');
  end if;
end $m$;

-- Les lettres à envoyer maintenant. Jamais le contenu écrit par le client, seulement le numéro et l'étape.
create or replace function courrier_etapes(p_max int default 10) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(z) - 'maj'), '[]') from (select * from (
    select case when e.etape = 'livree' then 'video-' || c.id || '-' || c.corrections
                when e.etape = 'devis' then 'etape-c' || c.id || '-devis-' || left(md5(concat_ws('|', c.prix, c.jours, c.precisions)), 8)
                else 'etape-c' || c.id || '-' || e.etape end as cle,
           case e.etape when 'recue' then 'recue' else 'etape' end as genre, 'creation' as quoi, e.etape, c.id as numero, c.jeton, c.email, c.langue, c.prix as montant, 'EUR' as devise, null::text as suivi, c.maj_le as maj
      from commandes_video c cross join lateral (select case
        when c.statut = 'nouvelle' then 'recue'
        when c.statut = 'devis' and (c.mots is not null or c.offre = 'numerique') then 'recue'
        when c.statut in ('devis','refusee') then c.statut
        when c.statut = 'payee' and c.corrections = 0 then 'payee'
        when c.statut = 'livree' then 'livree' end as etape) e
      where e.etape is not null and c.email is not null and c.maj_le > now() - interval '2 days'
    union all
    select 'etape-r' || r.id || '-' || e.etape || case when e.etape = 'envoyee' then '-' || left(md5(r.suivi), 8) else '' end,
           case e.etape when 'recue' then 'recue' else 'etape' end, 'produit', e.etape, r.numero, r.jeton, r.email, r.langue, r.quantite * r.prix_unitaire + r.frais, r.devise, r.suivi, r.maj_le
      from reservations r cross join lateral (select case
        when r.statut = 'nouvelle' then 'recue'
        when r.statut = 'acceptee' and r.paiement is not null then 'non_recu'
        when r.statut in ('acceptee','payee','refusee') then r.statut
        when r.statut = 'commandee' and r.suivi is not null then 'envoyee' end as etape) e
      where e.etape is not null and r.email is not null and r.maj_le > now() - interval '2 days'
    ) t where envoi_libre(t.cle) order by (t.genre = 'etape') desc, t.maj limit least(greatest(p_max, 1), 20)) z);
end $f$;
revoke all on function courrier_etapes(int) from public, anon, authenticated;
grant execute on function courrier_etapes(int) to service_role;

-- Réveille le facteur dès qu'une étape change. Un souci d'email ne bloque jamais une commande.
create or replace function etape_reveiller() returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $f$
begin
  if new.email is null then return null; end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'maj_le' = to_jsonb(old) - 'maj_le' then return null; end if;
  begin
    perform net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/facteur',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')),
      body := '{"etapes":true}'::jsonb, timeout_milliseconds := 30000);
  exception when others then null; end;
  return null;
end $f$;
revoke all on function etape_reveiller() from public, anon, authenticated;
drop trigger if exists z_email_etape on commandes_video;
create trigger z_email_etape after insert or update of statut on commandes_video for each row execute function etape_reveiller();
drop trigger if exists z_email_etape on reservations;
create trigger z_email_etape after insert or update of statut, suivi on reservations for each row execute function etape_reveiller();
