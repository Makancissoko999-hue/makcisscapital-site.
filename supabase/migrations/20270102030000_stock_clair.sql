-- « Stock clair », le deuxième classeur : l'assistance sait l'expliquer, le testeur ouvre sa page, et sa fiche de vente Gumroad est prête.
-- À appliquer quand la page stock-clair.html est en ligne. Rien n'est mis en vente ici : le fondateur décide.
do $m$ declare s text; d text; begin
  s := pg_get_functiondef('public.agent_testeur'::regproc);
  if strpos(s, 'stock-clair.html') = 0 then d := replace(s, '''cuisine-rentable.html'',', '''cuisine-rentable.html'',''stock-clair.html'','); if d = s then raise exception 'agent_testeur a changé'; end if; execute d; end if;
  s := pg_get_functiondef('public.assistance_guide'::regproc);
  if strpos(s, 'stock clair') = 0 then
    d := replace(s, $a$  elsif t ~ 'cuisine rentable|$a$, $b$  elsif t ~ 'stock clair|stock claro|clear stock' and exists (select 1 from numeriques where cle = 'stock' and statut = 'en_vente') then
    r := array['Stock clair est un classeur Excel pour les boutiques : il montre ce qu’il reste, quoi racheter et où votre argent dort. Le prix est affiché sur la page « Services » du site.',
      'Stock claro es un libro de Excel para tiendas: muestra qué te queda, qué volver a comprar y dónde tienes el dinero parado. El precio está en la página «Servicios» del sitio.',
      'Clear Stock is an Excel workbook for shops: it shows what is left, what to reorder and where your money is sleeping. The price is shown on the “Services” page of the site.'];
  elsif t ~ 'cuisine rentable|cocina rentable|profitable kitchen|$b$);
    if d = s then raise exception 'assistance_guide a changé'; end if;
    d := replace(replace(d, '''Cuisine rentable es un libro', '''Cocina rentable es un libro'), '''Cuisine rentable is an Excel', '''Profitable Kitchen is an Excel'); execute d; end if;
end $m$;
