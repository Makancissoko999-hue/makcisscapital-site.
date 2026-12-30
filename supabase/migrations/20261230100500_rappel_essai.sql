-- Prévenir le client : 2 jours avant la fin de son essai, puis quand le site se coupe ; et 30 jours avant la fin d'une année payée.
alter table public.sites_clients add column rappel int not null default 0;
create function public.site_rappels() returns int language plpgsql security definer set search_path to 'public' as $f$
declare k sites_clients; n int := 0; r int; l int; T text[]; begin
  update sites_clients set rappel = 0 where rappel = 3 and statut = 'actif' and fin > now() + interval '31 days'; -- une année reprise : le rappel repart
  for k in select * from sites_clients where (statut = 'essai' and fin > now() and fin < now() + interval '2 days' and rappel < 1) or (statut = 'essai' and fin <= now() and fin > now() - interval '5 days' and rappel < 2) or (statut = 'actif' and fin > now() and fin < now() + interval '30 days' and rappel < 3) order by id limit 200 for update skip locked loop
    r := case when k.statut = 'actif' then 3 when k.fin > now() then 1 else 2 end; l := case k.langue when 'es' then 2 when 'en' then 3 else 1 end;
    T := case r when 1 then array['Votre essai finit bientôt','Tu prueba termina pronto','Your trial ends soon'] when 2 then array['Votre essai est fini : le site est coupé','Tu prueba ha terminado: la web está cortada','Your trial is over: the website is offline'] else array['Votre site : fin des 12 mois','Tu web: fin de los 12 meses','Your website: end of the 12 months'] end;
    perform notifier(k.client_id, 'affaire', T[l], (k.donnees->>'nom') || ' · ' || to_char(k.fin at time zone (k.donnees->>'fuseau'), 'DD/MM HH24:MI') || ' · ' || (case r when 1 then array['Gardez-le pour qu’il reste en ligne.','Quédatela para que siga en línea.','Keep it so it stays online.'] when 2 then array['Tout est gardé. Payez une fois et il revient.','Todo está guardado. Paga una vez y vuelve.','Everything is saved. Pay once and it is back.'] else array['Écrivez-nous pour continuer.','Escríbenos para continuar.','Write to us to continue.'] end)[l], '#mon-site/' || k.id);
    update sites_clients set rappel = r where id = k.id; n := n + 1; end loop; return n; end $f$;
revoke all on function public.site_rappels() from public, anon, authenticated;
select cron.schedule('sites-rappels', '23 * * * *', 'select public.site_rappels()');
