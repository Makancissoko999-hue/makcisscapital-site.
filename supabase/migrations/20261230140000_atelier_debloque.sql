-- 1. Les films de l'Agent Publicitaire portent un numéro à deux chiffres : la base les refusait tous depuis le 29/12.
alter table public.creations_atelier drop constraint creations_atelier_cle_check;
alter table public.creations_atelier add constraint creations_atelier_cle_check check (cle ~ '^\d{4}-\d{2}-\d{2}(-\d{1,2})?$');
-- 2. Le bon lien pour chaque réseau : on touche sur Facebook et Telegram, on tape une adresse courte sur TikTok et Instagram. On sait enfin d'où viennent les gens.
create function public.lien_reseau(t text, r text) returns text language sql immutable set search_path to 'public' as $f$
  select case when r in ('tiktok','instagram') then regexp_replace(t, '(https://)?makcisscapital\.com/(services|video-pro|contact)\.html(\?[^\s#]*)?(#\S*)?', 'makcisscapital.com/' || r, 'g')
    when r in ('facebook','telegram') then regexp_replace(regexp_replace(t, '(https://)?makcisscapital\.com/(video-pro|contact)\.html(\?[^\s#]*)?(#\S*)?', 'https://makcisscapital.com/services.html?s=' || r, 'g'), 'https://makcisscapital\.com/services\.html\?(l=[a-z]{2}(&g=[a-z]+)?)(#\S*)?(?=\s|$)', 'https://makcisscapital.com/services.html?\1&s=' || r, 'g') else t end $f$;
do $m$ declare d text; n text; begin
  d := pg_get_functiondef('public.atelier_prendre()'::regprocedure); n := replace(d, 'else to_jsonb(c) end', 'else to_jsonb(c) || jsonb_build_object(''legendes'', jsonb_build_object(''facebook'', lien_reseau(c.legende, ''facebook''), ''instagram'', lien_reseau(c.legende, ''instagram''))) end');
  if n = d then raise exception 'atelier_prendre a changé'; end if; execute n;
  d := pg_get_functiondef('public.creation_video_suivante(text)'::regprocedure); n := replace(d, '''texte'', c.legende,', '''texte'', lien_reseau(c.legende, case when p_compte in (''makcisscapital'', ''mg'') then ''tiktok'' else p_compte end),');
  if n = d then raise exception 'creation_video_suivante a changé'; end if; execute n;
  d := pg_get_functiondef('public.creation_telegram_suivante()'::regprocedure); n := replace(d, '''texte'', c.legende,', '''texte'', lien_reseau(c.legende, ''telegram''),');
  if n = d then raise exception 'creation_telegram_suivante a changé'; end if; execute n;
  d := pg_get_functiondef('public.texte_creation(jsonb,text,text)'::regprocedure);
  n := replace(replace(replace(d, 'Allez sur makcisscapital.com, puis Créations', 'Tapez makcisscapital.com/instagram'), 'Entra en makcisscapital.com, sección Creaciones', 'Escribe makcisscapital.com/instagram'), 'Go to makcisscapital.com, then Creations', 'Type makcisscapital.com/instagram');
  if n !~ 'Tapez makciss' or n !~ 'Escribe makciss' or n !~ 'Type makciss' then raise exception 'texte_creation a changé'; end if; execute n; end $m$;
