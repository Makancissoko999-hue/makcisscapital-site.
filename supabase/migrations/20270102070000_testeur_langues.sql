-- Chef testeur : il surveille aussi les pages de vente en espagnol et en anglais. À appliquer quand elles sont en ligne.
do $m$ declare s text := pg_get_functiondef('public.agent_testeur'::regproc); d text; begin
  if strpos(s, 'services-es.html') > 0 then return; end if;
  d := replace(s, '''stock-clair.html'',', '''stock-clair.html'',''es.html'',''en.html'',''services-es.html'',''services-en.html'',''vendre-es.html'',''rendez-vous-es.html'',''cuisine-rentable-es.html'',');
  if d = s then raise exception 'agent_testeur a changé'; end if; execute d; end $m$;
