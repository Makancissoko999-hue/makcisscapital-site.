-- Agent Testeur : une réponse abîmée (octets illisibles) ne doit plus arrêter tout son travail ; il garde l'ancienne liste et continue.
do $m$ declare d text := pg_get_functiondef('public.agent_testeur()'::regprocedure); n text; begin
  n := regexp_replace(d, '(  with x as materialized .*?valeur = excluded\.valeur;)', E'  begin\n\\1\n  exception when character_not_in_repertoire or untranslatable_character then null; end;');
  if n = d or position('character_not_in_repertoire' in d) > 0 then raise exception 'agent_testeur a changé : relire avant'; end if;
  execute n; end $m$;
