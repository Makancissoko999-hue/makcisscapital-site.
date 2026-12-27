-- Décision du fondateur (27/12) : les publicités disent MAKCISS CAPITAL et makcisscapital.com, jamais WhatsApp.
-- WhatsApp n'apparaît que sur le site, au moment d'acheter.
do $m$
declare d text; n text; r record;
begin
  for r in select * from (values
    ('diffuseur_partenaires', $a$then E'Para pedirlo, escríbenos por WhatsApp:\n' || a.lien$a$, $b$then E'Cómpralo en MAKCISS CAPITAL:\nhttps://makcisscapital.com/pa/' || a.id || '-es.html?s=facebook'$b$),
    ('diffuseur_partenaires', $a$else E'Para pedirlo, escríbenos por WhatsApp al +34 633 627 999.\nMira todos los productos en makcisscapital.com/catalogue.html' end$a$, $b$else 'Cómpralo en MAKCISS CAPITAL: entra en makcisscapital.com' end$b$),
    ('tiktok_partenaire_suivant', $a$Escríbenos por WhatsApp al +34 633 627 999. Mira todos los productos en makcisscapital.com$a$, $b$Cómpralo en MAKCISS CAPITAL: entra en makcisscapital.com$b$),
    ('diffuseur_prendre', $a$Escríbenos por WhatsApp al +34 633 627 999 y te explicamos los pasos, sin compromiso.$a$, $b$Entra en makcisscapital.com y pregúntanos, sin compromiso.$b$)
  ) v(f, avant, apres) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    n := replace(d, r.avant, r.apres);
    if n <> d then execute n; end if;
  end loop;
end $m$;
