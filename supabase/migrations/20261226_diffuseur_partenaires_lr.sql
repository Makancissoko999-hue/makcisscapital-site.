-- 26/12 : la pub auto des partenaires inclut maintenant LR Health & Beauty (pas seulement les eSIM Simbye).
-- Les produits LR partent sur Facebook + Instagram (et Telegram en cascade) avec un texte honnête :
--   « Publicidad », prix PUBLIC seulement, commande par WhatsApp, AUCUNE promesse santé (droit de LR + honnêteté).
-- Volume réglable par la config « partenaires_par_jour » (défaut 4/réseau/jour), toujours >= 2 h entre deux
-- publications et seulement entre 12 h et 21 h (Madrid), pour ne pas faire bannir les comptes.

-- Marques diffusées + plafond par réseau et par jour
insert into public.prive_config (cle, valeur) values ('partenaires_reseaux', 'Simbye,LR Health & Beauty')
  on conflict (cle) do update set valeur = excluded.valeur;
insert into public.prive_config (cle, valeur) values ('partenaires_par_jour', '4')
  on conflict (cle) do nothing;

create or replace function public.diffuseur_partenaires(p_h integer default (extract(hour from (now() at time zone 'Europe/Madrid')))::integer)
 returns uuid[]
 language plpgsql
 set search_path to 'public'
as $function$
declare
  r text; a record; i uuid; pris uuid[] := '{}'; lieu text; m text[]; t text; descr text; precio text;
  d0 timestamptz := (now() at time zone 'Europe/Madrid')::date::timestamp at time zone 'Europe/Madrid';
  cap int := greatest(1, coalesce((select valeur from prive_config where cle = 'partenaires_par_jour'), '4')::int);
  marques text[] := string_to_array(coalesce((select valeur from prive_config where cle = 'partenaires_reseaux'), ''), ',');
begin
  if p_h < 12 or p_h > 21 then return pris; end if;
  if coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui'
     or exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then return pris; end if;
  foreach r in array array['facebook','instagram'] loop
    continue when r = 'instagram' and (select nullif(valeur,'')::jsonb->>'ig_nom' from prive_config where cle = 'meta_page') is null;
    -- plafond du jour pour ce réseau
    continue when (select count(*) from diffusions where reseau = r and genre = 'partenaire' and cree_le >= d0) >= cap;
    -- au moins 2 h entre deux publications, quel que soit le réseau
    continue when exists (select 1 from diffusions where reseau = r and statut <> 'refusee' and cree_le > now() - interval '2 hours');
    -- on choisit un produit : d'abord la marque la moins récemment publiée, puis le produit le moins récemment publié
    select p.* into a from produits_partenaires p join partenaires_vente v on v.id = p.partenaire_id and v.statut = 'actif'
      where p.statut = 'publie' and p.complet and not coalesce(p.retire_par_agent, false) and p.prix > 0 and p.devise = 'EUR'
        and p.partenaire_nom = any (marques)
        and p.image ~ '^https://'
        and (r = 'facebook' or p.image ~* '(\.jpe?g($|\?)|format=jpg)')
        and (
             (p.lien ~ '^https://www\.awin1\.com/' and p.titre ~ '^eSIM .+ : \d+ Go, \d+ jours$')  -- Simbye : eSIM, lien d'affilié Awin
          or (p.lien ~ '^https://wa\.me/')                                                          -- LR : commande par WhatsApp
        )
        and not exists (select 1 from diffusions d where d.partenaire_produit_id = p.id and d.reseau = r
                          and d.cree_le > now() - case when d.statut = 'refusee' then interval '48 hours' else interval '7 days' end)
      order by
        (select max(d.cree_le) from diffusions d join produits_partenaires pp on pp.id = d.partenaire_produit_id
           where pp.partenaire_nom = p.partenaire_nom and d.reseau = r) nulls first,
        (select max(d.cree_le) from diffusions d where d.partenaire_produit_id = p.id and d.reseau = r) nulls first,
        random() limit 1;
    continue when not found;

    if a.lien ~ '^https://www\.awin1\.com/' then
      -- Simbye : eSIM de voyage (texte inchangé)
      m := regexp_match(a.titre, '^eSIM (.+) : (\d+) Go, (\d+) jours$');
      lieu := case m[1] when 'Algérie' then 'Argelia' when 'Brésil' then 'Brasil' when 'Canada' then 'Canadá' when 'Côte d’Ivoire' then 'Costa de Marfil' when 'Égypte' then 'Egipto' when 'France' then 'Francia' when 'Allemagne' then 'Alemania' when 'Italie' then 'Italia' when 'Mexique' then 'México' when 'Maroc' then 'Marruecos' when 'Portugal' then 'Portugal' when 'Sénégal' then 'Senegal' when 'Espagne' then 'España' when 'Tunisie' then 'Túnez' when 'Turquie' then 'Turquía' when 'Europe' then 'Europa' when 'Royaume-Uni' then 'Reino Unido' when 'Émirats arabes unis' then 'Emiratos Árabes Unidos' when 'États-Unis' then 'Estados Unidos' when 'Mali' then 'Malí' end;
      continue when lieu is null;
      t := E'Publicidad · enlace de afiliado\n\n¿Viajas a ' || lieu || E'? Internet en tu móvil con una eSIM de ' || a.partenaire_nom || ': ' || m[2] || E' GB durante ' || m[3] || E' días.\n\nConsulta el precio actual en la web de la marca. Tu móvil debe ser compatible con eSIM.\n\n'
        || case when r = 'facebook' then E'Verla en ' || a.partenaire_nom || E':\n' || a.lien else 'Escribe makcisscapital.com/catalogue.html en tu navegador para verla.' end
        || E'\n\nSi compras con nuestro enlace, podemos ganar una comisión.\n\n#esim #viajar #makcisscapital';
    else
      -- LR Health & Beauty : prix PUBLIC uniquement, commande par WhatsApp, aucune promesse de santé
      precio := replace(to_char(a.prix, 'FM999999990.00'), '.', ',');
      descr := case
        when a.categorie = 'Nutrition' then 'Producto LR Lifetakt. Úsalo según las indicaciones del fabricante.'
        when a.categorie = 'Maquillage' then 'Maquillaje de la gama LR Zeitgard.'
        when a.categorie = 'Appareils beauté' then 'Dispositivo de cuidado LR Zeitgard.'
        when a.categorie = 'Parfum' then 'Eau de parfum de la gama LR.'
        else 'Producto de cuidado de la gama LR Health & Beauty.' end;
      t := E'Publicidad · LR Health & Beauty\n\n' || a.titre || ' — ' || precio || E' €.\n' || descr || E'\n\n'
        || case when r = 'facebook'
             then E'Para pedirlo, escríbenos por WhatsApp:\n' || a.lien
             else E'Para pedirlo, escríbenos por WhatsApp al +34 633 627 999.\nMira todos los productos en makcisscapital.com/catalogue.html' end
        || E'\n\nPrecio público con IVA incluido. MAKCISS CAPITAL puede recibir una comisión.\n\n#LR #LRHealthAndBeauty #makcisscapital';
    end if;

    insert into diffusions (reseau, genre, partenaire_produit_id, lien, image, texte)
      values (r, 'partenaire', a.id, null, a.image, t) returning id into i;
    pris := pris || i;
  end loop;
  return pris;
end $function$;
