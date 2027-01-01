-- Décision du fondateur, 1er janvier 2027 : aucune mention « IA » sur nos affiches, nos vidéos et nos pages.
-- Instagram et TikTok demandent de signaler les voix et images réalistes : la mention reste seulement à la fin du texte de la publication.
do $m$
declare d text; a text; begin
  d := pg_get_functiondef('public.texte_numerote(produits_partenaires,text,text)'::regprocedure); a := $a$MAKCISS CAPITAL may earn a commission.' end || $a$;
  if position('Voix créée par IA' in d) = 0 then if position(a in d) = 0 then raise exception 'texte_numerote a changé'; end if;
    execute replace(d, a, a || $b$case g when 'fr' then ' Voix créée par IA.' when 'es' then ' Voz creada con IA.' else ' AI-made voice.' end || $b$); end if;
  -- Les films et carrousels déjà dessinés portent encore l'ancienne mention : ils ne partent plus. Les nouveaux prennent leur place
  d := pg_get_functiondef('public.diffuseur_films(integer)'::regprocedure); a := $a$where s.statut = 'pret' and s.cree_le > now() - interval '10 days'$a$;
  if position('2027-01-01 16:30' in d) = 0 then if position(a in d) = 0 then raise exception 'diffuseur_films a changé'; end if; execute replace(d, a, a || $b$ and s.cree_le > timestamptz '2027-01-01 16:30+00'$b$); end if;
  d := pg_get_functiondef('public.diffuseur_studio(integer)'::regprocedure);
  if position('2027-01-01 16:30' in d) = 0 then if position(a in d) = 0 then raise exception 'diffuseur_studio a changé'; end if; execute replace(d, a, a || $b$ and s.cree_le > timestamptz '2027-01-01 16:30+00'$b$); end if;
end $m$;
