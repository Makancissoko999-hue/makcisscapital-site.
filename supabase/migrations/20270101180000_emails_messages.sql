-- Un message ou un appel manqué resté sans lecture 15 minutes : un seul email, jusqu'à ce que la personne lise.
-- Et un passage toutes les 10 minutes, qui réveille le facteur seulement s'il y a une lettre : les délais sont tenus, même la nuit.
do $m$
declare d text;
begin
  d := pg_get_functiondef('courrier_pro_sujet(text,text,text)'::regprocedure);
  if strpos(d, '''message''') = 0 then
    if strpos(d, 'then ''paiement'' end') = 0 then raise exception 'courrier_pro_sujet a changé'; end if;
    execute replace(d, 'then ''paiement'' end', 'then ''paiement''
    when p_type = ''message'' and p_titre ~ ''^Message de '' and p_titre <> ''Message de Assistant MAKCISS'' then ''message''
    when p_type = ''appel'' and p_titre ~ ''^Appel manqué de '' then ''appel'' end');
  end if;
  d := pg_get_functiondef('courrier_pros(integer)'::regprocedure);
  if strpos(d, '''message''') = 0 then
    if strpos(d, '(n.cree_le < now() - interval ''30 minutes'' or not exists (select 1 from push_abonnements a where a.profil_id = n.profil_id))') = 0 then raise exception 'courrier_pros a changé'; end if;
    execute replace(d, '(n.cree_le < now() - interval ''30 minutes'' or not exists (select 1 from push_abonnements a where a.profil_id = n.profil_id))',
      'case when n.type in (''message'',''appel'') then n.cree_le < now() - interval ''15 minutes''
        -- un seul email pour toutes les discussions, jusqu''à la lecture : celui du plus ancien message non lu
        and not exists (select 1 from notifications o where o.profil_id = n.profil_id and o.type in (''message'',''appel'') and not o.lu and o.cree_le > ''2027-01-01'' and (o.cree_le, o.id) < (n.cree_le, n.id) and courrier_pro_sujet(o.type, o.titre, o.lien) is not null)
        else n.cree_le < now() - interval ''30 minutes'' or not exists (select 1 from push_abonnements a where a.profil_id = n.profil_id) end');
  end if;
  -- Une discussion vivante ne réveille pas le facteur : on attend les 15 minutes
  d := pg_get_functiondef('courrier_pro_reveiller()'::regprocedure);
  if strpos(d, '''appel''') = 0 then
    if strpos(d, 'if courrier_pro_sujet(') = 0 then raise exception 'courrier_pro_reveiller a changé'; end if;
    execute replace(d, 'if courrier_pro_sujet(', 'if new.type in (''message'',''appel'') or courrier_pro_sujet(');
  end if;
end $m$;

create or replace function courrier_pros_passer() returns boolean language plpgsql security definer set search_path to 'public', 'extensions' as $f$
begin
  if not contexte_serveur() then raise exception 'Réservé au serveur'; end if;
  if jsonb_array_length(courrier_pros(1)) = 0 then return false; end if;
  perform net.http_post(url := 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/facteur',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-makciss-secret', (select valeur from prive_config where cle = 'push_secret')),
    body := '{"etapes":true}'::jsonb, timeout_milliseconds := 30000);
  return true;
end $f$;
revoke all on function courrier_pros_passer() from public, anon, authenticated;
select cron.schedule('courrier-commercants', '8,18,28,38,48,58 * * * *', 'select public.courrier_pros_passer()');
