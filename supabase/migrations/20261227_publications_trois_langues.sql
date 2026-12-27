-- Demande du fondateur (27/12) : publier en français, en espagnol et en anglais, sur tous les réseaux et sur MAKCISS TV.
-- 1. Le nom de chaque produit partenaire dans les trois langues (vide : le nom d'origine convient).
alter table public.produits_partenaires add column if not exists titre_fr text, add column if not exists titre_en text, add column if not exists titre_es text;
grant select (titre_fr, titre_en, titre_es) on public.produits_partenaires to anon, authenticated;
update public.produits_partenaires p set titre_fr = v.fr, titre_en = v.en, titre_es = v.es from (values
  ('ZEITGARD PRO Face cleansing tool + adaptador', 'ZEITGARD PRO Face cleansing tool + adaptateur', 'ZEITGARD PRO Face cleansing tool + adapter', null::text),
  ('ZEITGARD PRO Set Antienvejecimiento', 'ZEITGARD PRO Coffret Anti-âge', 'ZEITGARD PRO Anti-Ageing Set', null::text),
  ('ZEITGARD PRO Set Completo', 'ZEITGARD PRO Coffret Complet', 'ZEITGARD PRO Complete Set', null::text),
  ('ZEITGARD PRO Set de exfoliación', 'ZEITGARD PRO Coffret Exfoliation', 'ZEITGARD PRO Peeling Set', null::text),
  ('ZEITGARD PRO Set de limpieza', 'ZEITGARD PRO Coffret Nettoyage', 'ZEITGARD PRO Cleansing Set', null::text),
  ('ZEITGARD PRO Set de limpieza (adaptador)', 'ZEITGARD PRO Coffret Nettoyage (adaptateur)', 'ZEITGARD PRO Cleansing Set (adapter)', null::text),
  ('ZEITGARD PRO Set de masaje corporal', 'ZEITGARD PRO Coffret Massage du corps', 'ZEITGARD PRO Body Massage Set', null::text),
  ('Aloe Vera Acondicionador Capilar Nutri-Repair', 'Aloe Vera Après-shampooing Nutri-Repair', 'Aloe Vera Nutri-Repair Conditioner', null::text),
  ('Aloe Vera Champú para cabello y cuerpo 2 en 1', 'Aloe Vera Shampooing cheveux et corps 2 en 1', 'Aloe Vera 2 in 1 Hair & Body Shampoo', null::text),
  ('Aloe Vera Nutri-Repair Champú', 'Aloe Vera Shampooing Nutri-Repair', 'Aloe Vera Nutri-Repair Shampoo', null::text),
  ('L-Recapin Champú', 'L-Recapin Shampooing', 'L-Recapin Shampoo', null::text),
  ('Set L-Recapin Tónico y Champú', 'Coffret L-Recapin Tonique et Shampooing', 'L-Recapin Tonic & Shampoo Set', null::text),
  ('Aloe Vera Desodorante Roll-on', 'Aloe Vera Déodorant Roll-on', 'Aloe Vera Deodorant Roll-on', null::text),
  ('Aloe Vera Gel de Ducha Revitalizante', 'Aloe Vera Gel Douche Revitalisant', 'Aloe Vera Revitalising Shower Gel', null::text),
  ('Aloe Vera Gel Dental Extrafresco', 'Aloe Vera Gel Dentaire Extra-frais', 'Aloe Vera Extra Fresh Tooth Gel', null::text),
  ('Enjuague Bucal Protector', 'Bain de Bouche Protecteur', 'Protective Mouthwash', null::text),
  ('Aloe Vera Barra de Labios Protectora Hidratante', 'Aloe Vera Baume à Lèvres Protecteur Hydratant', 'Aloe Vera Protective Moisturising Lip Balm', null::text),
  ('Aloe Vera Crema de Manos Extra nutritiva', 'Aloe Vera Crème Mains Extra-nourrissante', 'Aloe Vera Extra Rich Hand Cream', null::text),
  ('Aloe Vera Crema de Manos Suave', 'Aloe Vera Crème Mains Douce', 'Aloe Vera Soft Hand Cream', null::text),
  ('Aloe Vera Jabón suave para las manos', 'Aloe Vera Savon Doux pour les mains', 'Aloe Vera Mild Hand Soap', null::text),
  ('Aloe Vera Jabón suave para las manos (recarga)', 'Aloe Vera Savon Doux pour les mains (recharge)', 'Aloe Vera Mild Hand Soap (refill)', null::text),
  ('Bougie parfumée Caramel Kiss (LR)', null, 'Caramel Kiss Scented Candle (LR)', 'Vela perfumada Caramel Kiss (LR)'),
  ('LR Zeitgard Enlumineur Rose Gold', null, 'LR Zeitgard Rose Gold Highlighter', 'LR Zeitgard Iluminador Rose Gold'),
  ('Set completo LR Signature Skin Tone 2', 'Coffret complet LR Signature Skin Tone 2', 'LR Signature Complete Set Skin Tone 2', null::text),
  ('Aloe Vera Gel Bebible Active Freedom - Pack de 3', 'Aloe Vera Gel à boire Active Freedom - Lot de 3', 'Aloe Vera Drinking Gel Active Freedom - Pack of 3', null::text),
  ('Aloe Vera Gel Bebible Freedom', 'Aloe Vera Gel à boire Freedom', 'Aloe Vera Drinking Gel Freedom', null::text),
  ('Aloe Vera Gel Bebible Immune Plus', 'Aloe Vera Gel à boire Immune Plus', 'Aloe Vera Drinking Gel Immune Plus', null::text),
  ('Aloe Vera Gel Bebible Intense Sivera', 'Aloe Vera Gel à boire Intense Sivera', 'Aloe Vera Drinking Gel Intense Sivera', null::text),
  ('Aloe Vera Gel Bebible Melocotón', 'Aloe Vera Gel à boire Pêche', 'Aloe Vera Drinking Gel Peach', null::text),
  ('Aloe Vera Gel Bebible Miel', 'Aloe Vera Gel à boire Miel', 'Aloe Vera Drinking Gel Honey', null::text),
  ('Aloe Vera Gel Set Triple Intense Sivera', 'Aloe Vera Gel Intense Sivera - Lot de 3', 'Aloe Vera Gel Intense Sivera - Set of 3', null::text),
  ('Calostro en Cápsulas', 'Colostrum en Gélules', 'Colostrum Capsules', null::text),
  ('Calostro Líquido', 'Colostrum Liquide', 'Liquid Colostrum', null::text),
  ('Calostro Líquido - Pack de 2', 'Colostrum Liquide - Lot de 2', 'Liquid Colostrum - Pack of 2', null::text),
  ('Cápsulas Active Freedom', 'Gélules Active Freedom', 'Active Freedom Capsules', null::text),
  ('Cápsulas Cistus Incanus', 'Gélules Cistus Incanus', 'Cistus Incanus Capsules', null::text),
  ('Figuactiv Set de 5 Tés de Hierbas', 'Figuactiv Coffret de 5 Tisanes', 'Figuactiv Set of 5 Herbal Teas', null::text),
  ('LR Figuactiv Batido Fruity Strawberry', 'LR Figuactiv Shake Fruity Strawberry', 'LR Figuactiv Shake Fruity Strawberry', null::text),
  ('LR Figuactiv Batido Lovely Coffee', 'LR Figuactiv Shake Lovely Coffee', 'LR Figuactiv Shake Lovely Coffee', null::text),
  ('LR Figuactiv Batido Smooth Cocoa', 'LR Figuactiv Shake Smooth Cocoa', 'LR Figuactiv Shake Smooth Cocoa', null::text),
  ('LR Figuactiv Batido Soft Vanilla', 'LR Figuactiv Shake Soft Vanilla', 'LR Figuactiv Shake Soft Vanilla', null::text),
  ('LR Figuactiv Batido Tasty Caramel', 'LR Figuactiv Shake Tasty Caramel', 'LR Figuactiv Shake Tasty Caramel', null::text),
  ('LR Figuactiv Sopa Juicy Tomato', 'LR Figuactiv Soupe Juicy Tomato', 'LR Figuactiv Soup Juicy Tomato', null::text),
  ('LR Figuactiv Sopa Spicy Curry', 'LR Figuactiv Soupe Spicy Curry', 'LR Figuactiv Soup Spicy Curry', null::text),
  ('LR Figuactiv Sopa Yummy Veggie', 'LR Figuactiv Soupe Yummy Veggie', 'LR Figuactiv Soup Yummy Veggie', null::text),
  ('LR Figuactiv Sweet Potato Soup', 'LR Figuactiv Soupe de Patate Douce', null::text, 'LR Figuactiv Sopa de Boniato'),
  ('LR Health Mission 3 meses Açaí', 'LR Health Mission 3 mois Açaí', 'LR Health Mission 3 months Açaí', null::text),
  ('LR Health Mission 3 meses Freedom', 'LR Health Mission 3 mois Freedom', 'LR Health Mission 3 months Freedom', null::text),
  ('LR Health Mission 3 meses Immune', 'LR Health Mission 3 mois Immune', 'LR Health Mission 3 months Immune', null::text),
  ('LR Health Mission 3 meses Melocotón', 'LR Health Mission 3 mois Pêche', 'LR Health Mission 3 months Peach', null::text),
  ('LR Health Mission 3 meses Miel', 'LR Health Mission 3 mois Miel', 'LR Health Mission 3 months Honey', null::text),
  ('LR Health Mission 3 meses Sivera', 'LR Health Mission 3 mois Sivera', 'LR Health Mission 3 months Sivera', null::text),
  ('LR Lifetakt Super Omega 3 cápsulas', 'LR Lifetakt Super Omega 3 gélules', 'LR Lifetakt Super Omega 3 capsules', null::text),
  ('Mind Master - Set de 5', 'Mind Master - Lot de 5', 'Mind Master - Set of 5', null::text),
  ('Mind Master Gold - Pack de 5', 'Mind Master Gold - Lot de 5', 'Mind Master Gold - Pack of 5', null::text),
  ('PRO 12+ Cápsulas', 'PRO 12+ Gélules', 'PRO 12+ Capsules', null::text),
  ('Pro Balance Pastillas', 'Pro Balance Comprimés', 'Pro Balance Tablets', null::text),
  ('Reishi Plus en Cápsulas', 'Reishi Plus en Gélules', 'Reishi Plus Capsules', null::text),
  ('Set Body Mission 1 mes', 'Coffret Body Mission 1 mois', 'Body Mission Set 1 month', null::text),
  ('Set Body Mission 3 meses', 'Coffret Body Mission 3 mois', 'Body Mission Set 3 months', null::text),
  ('Set Triple Aloe Vera Gel Bebible Açaí', 'Lot de 3 Aloe Vera Gel à boire Açaí', 'Set of 3 Aloe Vera Drinking Gel Açaí', null::text),
  ('Set Triple Aloe Vera Gel Bebible Immune Plus', 'Lot de 3 Aloe Vera Gel à boire Immune Plus', 'Set of 3 Aloe Vera Drinking Gel Immune Plus', null::text),
  ('Set Triple Aloe Vera Gel Bebible Melocotón', 'Lot de 3 Aloe Vera Gel à boire Pêche', 'Set of 3 Aloe Vera Drinking Gel Peach', null::text),
  ('Set Triple Aloe Vera Gel Bebible Miel', 'Lot de 3 Aloe Vera Gel à boire Miel', 'Set of 3 Aloe Vera Drinking Gel Honey', null::text),
  ('Té de hierbas LR', 'Tisane aux herbes LR', 'LR Herbal Tea', null::text),
  ('Vita Active Frutos Rojos', 'Vita Active Fruits Rouges', 'Vita Active Red Fruits', null::text),
  ('Aloe Vera crema reparadora para pies', 'Aloe Vera Crème Pieds Réparatrice', 'Aloe Vera Repairing Foot Cream', null::text),
  ('Aloe Vera Gel de Rasage (LR)', null, 'Aloe Vera Shaving Gel (LR)', 'Aloe Vera Gel de Afeitar (LR)'),
  ('Aloe Vera Baume Corps Hydratant (LR)', null, 'Aloe Vera Moisturising Body Balm (LR)', 'Aloe Vera Bálsamo Corporal Hidratante (LR)'),
  ('Aloe Vera Spray — Pack de 2 (LR)', 'Aloe Vera Spray — Lot de 2 (LR)', 'Aloe Vera Spray — Pack of 2 (LR)', null::text),
  ('Aloe Vera Crème de Nuit (LR)', null, 'Aloe Vera Night Cream (LR)', 'Aloe Vera Crema de Noche (LR)'),
  ('LR Zeitgard Coffret 2 Sérums', null, 'LR Zeitgard Set of 2 Serums', 'LR Zeitgard Set de 2 Sérums'),
  ('Aloe Vera Bálsamo After Shave', 'Aloe Vera Baume Après-rasage', 'Aloe Vera After Shave Balm', null::text),
  ('Aloe Vera CBD Masaje Roll-on', 'Aloe Vera CBD Massage Roll-on', 'Aloe Vera CBD Massage Roll-on', null::text),
  ('Aloe Vera Crema antiestrés', 'Aloe Vera Crème Anti-stress', 'Aloe Vera Anti-Stress Cream', null::text),
  ('Aloe Vera Crema Corporal Suave', 'Aloe Vera Crème Corps Douce', 'Aloe Vera Soft Body Cream', null::text),
  ('Aloe Vera Crema de día Multiactiva', 'Aloe Vera Crème de Jour Multi-active', 'Aloe Vera Multi-Active Day Cream', null::text),
  ('Aloe Vera Crema de ojos Perfeccionadora', 'Aloe Vera Crème Yeux Perfectrice', 'Aloe Vera Perfecting Eye Cream', null::text),
  ('Aloe Vera Crema Dermaintense Reguladora', 'Aloe Vera Crème Dermaintense', 'Aloe Vera Dermaintense Cream', null::text),
  ('Aloe Vera Crema Protectora Propolis', 'Aloe Vera Crème Protectrice Propolis', 'Aloe Vera Propolis Protective Cream', null::text),
  ('Aloe Vera Cuidado Reparador de Estrías', 'Aloe Vera Soin Vergetures', 'Aloe Vera Stretch Mark Care', null::text),
  ('Aloe Vera Espuma de Afeitar', 'Aloe Vera Mousse à Raser', 'Aloe Vera Shaving Foam', null::text),
  ('Aloe Vera Espuma limpiadora suave', 'Aloe Vera Mousse Nettoyante Douce', 'Aloe Vera Gentle Cleansing Foam', null::text),
  ('Aloe Vera Exfoliante Facial Perfeccionador', 'Aloe Vera Exfoliant Visage Perfecteur', 'Aloe Vera Perfecting Facial Scrub', null::text),
  ('Aloe Vera Gel Corporal MSM', 'Aloe Vera Gel Corps MSM', 'Aloe Vera MSM Body Gel', null::text),
  ('Aloe Vera Gel crema After Sun', 'Aloe Vera Gel-crème Après-soleil', 'Aloe Vera After Sun Gel Cream', null::text),
  ('Aloe Vera Gel Crema de Emergencia', 'Aloe Vera Gel-crème Emergency', 'Aloe Vera Emergency Gel Cream', null::text),
  ('Aloe Vera Gel Cremoso Refrescante', 'Aloe Vera Gel Crémeux Rafraîchissant', 'Aloe Vera Refreshing Creamy Gel', null::text),
  ('Aloe Vera Gel Hydratant Concentré (LR)', null, 'Aloe Vera Concentrated Moisturising Gel (LR)', 'Aloe Vera Gel Hidratante Concentrado (LR)'),
  ('Aloe Vera Loción térmica', 'Aloe Vera Lotion Chauffante', 'Aloe Vera Thermo Lotion', null::text),
  ('Aloe Vera Mascarilla Facial Hidratante', 'Aloe Vera Masque Visage Hydratant', 'Aloe Vera Moisturising Face Mask', null::text),
  ('Aloe Vera Sérum Equilibrante Exprés para la Piel', 'Aloe Vera Sérum Équilibrant Express', 'Aloe Vera Express Skin Balancing Serum', null::text),
  ('Aloe Vera Spray de Emergencia', 'Aloe Vera Spray Emergency', 'Aloe Vera Emergency Spray', null::text),
  ('Aloe Vera Toallitas limpiadoras', 'Aloe Vera Lingettes Nettoyantes', 'Aloe Vera Cleansing Wipes', null::text),
  ('Aloe Vera Tratamiento Sin Aclarado Nutri-Repair', 'Aloe Vera Soin Sans Rinçage Nutri-Repair', 'Aloe Vera Nutri-Repair Leave-in Treatment', null::text),
  ('Beauty Diamonds Aceite Radiant Youth', 'Beauty Diamonds Huile Radiant Youth', 'Beauty Diamonds Radiant Youth Oil', null::text),
  ('Beauty Diamonds Crema de noche', 'Beauty Diamonds Crème de Nuit', 'Beauty Diamonds Night Cream', null::text),
  ('Beauty Diamonds Crema y mascarilla de ojos 2 en 1', 'Beauty Diamonds Crème et Masque Yeux 2 en 1', 'Beauty Diamonds 2 in 1 Eye Cream & Mask', null::text),
  ('Crema corporal activadora', 'Crème Corps Activatrice', 'Activating Body Cream', null::text),
  ('Crema de Día Beauty Diamonds', 'Beauty Diamonds Crème de Jour', 'Beauty Diamonds Day Cream', null::text),
  ('LR ZEITGARD Mascarilla Nocturna', 'LR ZEITGARD Masque de Nuit', 'LR ZEITGARD Overnight Mask', null::text),
  ('LR ZEITGARD Mascarilla nocturna con aroma a lavanda', 'LR ZEITGARD Masque de Nuit senteur lavande', 'LR ZEITGARD Lavender Scented Overnight Mask', null::text),
  ('Platinum Crema antiedad', 'Platinum Crème Anti-âge', 'Platinum Anti-Ageing Cream', null::text),
  ('Powerlift Crema Facial', 'Powerlift Crème Visage', 'Powerlift Face Cream', null::text),
  ('Sérum de niacinamida', 'Sérum à la Niacinamide', 'Niacinamide Serum', null::text),
  ('Sérum de Vitamina C con efecto iluminador', 'Sérum Vitamine C effet lumineux', 'Vitamin C Glow Serum', null::text),
  ('Set Completo LR Signature Pro Skin Tone 1', 'Coffret Complet LR Signature Pro Skin Tone 1', 'LR Signature Pro Complete Set Skin Tone 1', null::text),
  ('Set Completo LR Signature Pro Skin Tone 2', 'Coffret Complet LR Signature Pro Skin Tone 2', 'LR Signature Pro Complete Set Skin Tone 2', null::text),
  ('ZEITGARD Blue Light Defender Sérum', null, 'ZEITGARD Blue Light Defender Serum', null::text),
  ('ZEITGARD Racine Crema de Día Q10', 'ZEITGARD Racine Crème de Jour Q10', 'ZEITGARD Racine Q10 Day Cream', null::text),
  ('ZEITGARD Racine Crema de noche Q10', 'ZEITGARD Racine Crème de Nuit Q10', 'ZEITGARD Racine Q10 Night Cream', null::text),
  ('ZEITGARD Racine Crema de Ojos Q10', 'ZEITGARD Racine Crème Yeux Q10', 'ZEITGARD Racine Q10 Eye Cream', null::text),
  ('ZEITGARD Racine Sérum de colágeno', 'ZEITGARD Racine Sérum au Collagène', 'ZEITGARD Racine Collagen Serum', null::text),
  ('Aloe Vera Kids Spray de protección solar FPS 50', 'Aloe Vera Kids Spray solaire SPF 50', 'Aloe Vera Kids Sun Spray SPF 50', null::text),
  ('Aloe Vera Loción solar FPS 30', 'Aloe Vera Lotion solaire SPF 30', 'Aloe Vera Sun Lotion SPF 30', null::text),
  ('Aloe Vera Loción solar FPS 50', 'Aloe Vera Lotion solaire SPF 50', 'Aloe Vera Sun Lotion SPF 50', null::text)
) v(titre, fr, en, es) where p.titre = v.titre and p.partenaire_nom = 'LR Health & Beauty';
update public.produits_partenaires p set
  titre_es = 'eSIM ' || v.es || ': ' || (regexp_match(p.titre, ' : (\d+) Go'))[1] || ' GB, ' || (regexp_match(p.titre, '(\d+) jours$'))[1] || ' días',
  titre_en = 'eSIM ' || v.en || ': ' || (regexp_match(p.titre, ' : (\d+) Go'))[1] || ' GB, ' || (regexp_match(p.titre, '(\d+) jours$'))[1] || ' days'
from (values
  ('Algérie', 'Argelia', 'Algeria'),
  ('Brésil', 'Brasil', 'Brazil'),
  ('Canada', 'Canadá', 'Canada'),
  ('Côte d’Ivoire', 'Costa de Marfil', 'Ivory Coast'),
  ('Égypte', 'Egipto', 'Egypt'),
  ('France', 'Francia', 'France'),
  ('Allemagne', 'Alemania', 'Germany'),
  ('Italie', 'Italia', 'Italy'),
  ('Mexique', 'México', 'Mexico'),
  ('Maroc', 'Marruecos', 'Morocco'),
  ('Portugal', 'Portugal', 'Portugal'),
  ('Sénégal', 'Senegal', 'Senegal'),
  ('Espagne', 'España', 'Spain'),
  ('Tunisie', 'Túnez', 'Tunisia'),
  ('Turquie', 'Turquía', 'Turkey'),
  ('Europe', 'Europa', 'Europe'),
  ('Mali', 'Malí', 'Mali'),
  ('Royaume-Uni', 'Reino Unido', 'United Kingdom'),
  ('Émirats arabes unis', 'Emiratos Árabes Unidos', 'United Arab Emirates'),
  ('États-Unis', 'Estados Unidos', 'United States')
) v(fr, es, en) where p.titre ~ '^eSIM .+ : \d+ Go, \d+ jours$' and (regexp_match(p.titre, '^eSIM (.+) : '))[1] = v.fr;

-- 2. La langue de chaque publication
alter table public.diffusions add column if not exists langue text not null default 'es';
alter table public.diffusions drop constraint if exists diffusions_langue_check;
alter table public.diffusions add constraint diffusions_langue_check check (langue in ('fr', 'en', 'es'));
-- L'appel « revendeur_lr » manquait dans la liste permise : le jour venu, il aurait bloqué toutes les publications.
alter table public.diffusions drop constraint if exists diffusions_genre_check;
alter table public.diffusions add constraint diffusions_genre_check check (genre in ('produit', 'vendeurs', 'acheteurs', 'annonce', 'partenaire', 'revendeur_lr'));

alter table public.tiktok_envois add column if not exists partenaire_produit_id uuid references public.produits_partenaires(id) on delete set null;
update public.tiktok_envois e set partenaire_produit_id = p.id from public.produits_partenaires p where e.partenaire_produit_id is null and p.partenaire_nom = 'LR Health & Beauty' and e.texte like 'Publicidad · LR Health & Beauty%' || E'\n' || p.titre || ' — %';

-- 3. Le texte d'un produit partenaire, dans une langue, pour un réseau. Jamais WhatsApp.
create or replace function public.texte_partenaire(a public.produits_partenaires, r text, g text) returns text
language plpgsql stable set search_path to 'public' as $f$
declare
  k int := case g when 'fr' then 1 when 'en' then 2 else 3 end;
  nom text := coalesce(case g when 'fr' then a.titre_fr when 'en' then a.titre_en else a.titre_es end, a.titre);
  px text := case when g = 'en' then '€' || to_char(a.prix, 'FM999999990.00') else replace(to_char(a.prix, 'FM999999990.00'), '.', ',') || ' €' end;
  suite text := case g when 'fr' then '' else '-' || g end;
  n text := E'\n'; m text[]; lieu text;
begin
  if a.lien ~ '^https://www\.awin1\.com/' then
    m := regexp_match(a.titre, '^eSIM (.+) : (\d+) Go, (\d+) jours$');
    lieu := case g when 'fr' then m[1] else (regexp_match(nom, '^eSIM (.+): '))[1] end;
    if lieu is null then return null; end if;
    return (array['Publicité · lien partenaire', 'Ad · affiliate link', 'Publicidad · enlace de afiliado'])[k] || n || n
      || (array['Vous partez en voyage ? Destination : ' || lieu || '. Internet sur votre téléphone avec une eSIM ' || a.partenaire_nom || ' : ' || m[2] || ' Go pendant ' || m[3] || ' jours.',
                'Travelling soon? Destination: ' || lieu || '. Internet on your phone with an eSIM from ' || a.partenaire_nom || ': ' || m[2] || ' GB for ' || m[3] || ' days.',
                '¿Viajas a ' || lieu || '? Internet en tu móvil con una eSIM de ' || a.partenaire_nom || ': ' || m[2] || ' GB durante ' || m[3] || ' días.'])[k] || n || n
      || (array['Voyez le prix du jour sur le site de la marque. Votre téléphone doit accepter les cartes eSIM.',
                'Check today’s price on the brand’s website. Your phone must support eSIM.',
                'Consulta el precio actual en la web de la marca. Tu móvil debe ser compatible con eSIM.'])[k] || n || n
      || case when r = 'facebook' then (array['La voir chez ', 'See it at ', 'Verla en '])[k] || a.partenaire_nom || ':' || n || a.lien
              else (array['Écrivez makcisscapital.com/catalogue.html dans votre navigateur pour la voir.', 'Type makcisscapital.com/catalogue.html in your browser to see it.', 'Escribe makcisscapital.com/catalogue.html en tu navegador para verla.'])[k] end || n || n
      || (array['Si vous achetez avec notre lien, nous pouvons gagner une commission.', 'If you buy through our link, we may earn a commission.', 'Si compras con nuestro enlace, podemos ganar una comisión.'])[k] || n || n
      || (array['#esim #voyage #makcisscapital', '#esim #travel #makcisscapital', '#esim #viajar #makcisscapital'])[k];
  end if;
  return (array['Publicité', 'Ad', 'Publicidad'])[k] || ' · LR Health & Beauty' || n || n || nom || ' — ' || px || case when g = 'en' then '' else '.' end || n
    || case a.categorie
         when 'Nutrition' then (array['Produit LR Lifetakt. À utiliser selon la notice du fabricant.', 'LR Lifetakt product. Use as directed by the manufacturer.', 'Producto LR Lifetakt. Úsalo según las indicaciones del fabricante.'])[k]
         when 'Maquillage' then (array['Maquillage de la gamme LR Zeitgard.', 'Makeup from the LR Zeitgard range.', 'Maquillaje de la gama LR Zeitgard.'])[k]
         when 'Appareils beauté' then (array['Appareil de soin LR Zeitgard.', 'LR Zeitgard care device.', 'Dispositivo de cuidado LR Zeitgard.'])[k]
         when 'Parfum' then (array['Eau de parfum de la gamme LR.', 'Eau de parfum from the LR range.', 'Eau de parfum de la gama LR.'])[k]
         when 'Maison' then (array['Pour la maison, de la marque LR.', 'For the home, by LR.', 'Para el hogar, de la marca LR.'])[k]
         else (array['Produit de soin de la gamme LR Health & Beauty.', 'Care product from the LR Health & Beauty range.', 'Producto de cuidado de la gama LR Health & Beauty.'])[k] end || n || n
    || (array['Achetez-le sur MAKCISS CAPITAL', 'Buy it on MAKCISS CAPITAL', 'Cómpralo en MAKCISS CAPITAL'])[k]
    || case when r = 'facebook' then case g when 'fr' then ' :' else ':' end || n || 'https://makcisscapital.com/pa/' || a.id || suite || '.html?s=facebook'
            else (array[' : allez sur makcisscapital.com', ': go to makcisscapital.com', ': entra en makcisscapital.com'])[k] end || n || n
    || (array['Prix public, TVA incluse. MAKCISS CAPITAL peut recevoir une commission.', 'Public price, VAT included. MAKCISS CAPITAL may earn a commission.', 'Precio público con IVA incluido. MAKCISS CAPITAL puede recibir una comisión.'])[k] || n || n
    || '#LR #LRHealthAndBeauty #makcisscapital';
end $f$;
revoke all on function public.texte_partenaire(public.produits_partenaires, text, text) from public, anon, authenticated;

-- 4. Facebook, Instagram (et Telegram, qui recopie Facebook) : une langue après l'autre
do $m$
declare d text; n text; i int; j int;
begin
  d := pg_get_functiondef('public.diffuseur_partenaires'::regproc);
  i := position('    if a.lien ~ ''^https://www' in d); j := position('    insert into diffusions (reseau' in d);
  if i = 0 or j < i then raise exception 'diffuseur_partenaires a changé'; end if;
  n := left(d, i - 1) || $x$    -- La langue la plus ancienne sur ce réseau passe la première
    select o.l into g from unnest(array['fr','en','es']) with ordinality o(l, n)
      order by (select max(z.cree_le) from diffusions z where z.reseau = r and z.genre = 'partenaire' and z.langue = o.l and z.statut <> 'refusee') nulls first, o.n limit 1;
    t := texte_partenaire(a, r, g);
    continue when t is null;

$x$ || substr(d, j);
  n := replace(n, 'r text; a record;', 'r text; g text; a produits_partenaires;');
  n := replace(n, '(reseau, genre, partenaire_produit_id, lien, image, texte)', '(reseau, genre, partenaire_produit_id, lien, image, texte, langue)');
  n := replace(n, 'a.id, null, a.image, t)', 'a.id, null, a.image, t, g)');
  if n not like '%g text; a produits_partenaires%' or n not like '%texte, langue)%' or n not like '%a.image, t, g)%' then raise exception 'remplacement incomplet'; end if;
  execute n;

  d := pg_get_functiondef('public.diffuseur_prendre'::regproc);
  i := position('    insert into diffusions (reseau, genre, lien, texte) values (''facebook'', g,' in d); j := position(' returning id into i; pris := pris || i;' || E'\n  end if;' in d);
  if i = 0 or j < i then raise exception 'diffuseur_prendre a changé'; end if;
  n := left(d, i - 1) || $x$    -- Une langue après l'autre
    select o.l into lg from unnest(array['fr','en','es']) with ordinality o(l, n) order by (select max(z.cree_le) from diffusions z where z.genre in ('vendeurs','acheteurs','revendeur_lr') and z.langue = o.l) nulls first, o.n limit 1;
    lp := 'https://makcisscapital.com/' || case g when 'vendeurs' then 'vendre.html' when 'acheteurs' then 'je-cherche.html' else 'catalogue.html' end || '?l=' || lg;
    insert into diffusions (reseau, genre, langue, lien, texte) values ('facebook', g, lg, lp,
      (case g || lg
        when 'vendeursfr' then E'Vous avez une boutique ou des produits à vendre ?\n\nSur MAKCISS CAPITAL, vous ouvrez votre boutique en ligne gratuitement. Nous vérifions votre identité pour que les clients aient confiance, et le client vous paie directement. Il y a une commission seulement quand vous vendez.\n\nCliquez ici pour commencer :\n'
        when 'vendeursen' then E'Do you have a shop or products to sell?\n\nOn MAKCISS CAPITAL you open your online shop for free. We check your identity so customers can trust you, and the customer pays you directly. There is a commission only when you sell.\n\nClick here to start:\n'
        when 'vendeurses' then E'¿Tienes una tienda o productos para vender?\n\nEn MAKCISS CAPITAL abres tu tienda en línea gratis. Comprobamos tu identidad para que los clientes confíen, y el cliente te paga a ti directamente. Solo hay una comisión cuando vendes.\n\nHaz clic aquí para empezar:\n'
        when 'acheteursfr' then E'Vous cherchez un produit et vous ne le trouvez pas ?\n\nDites-nous ce qu’il vous faut. Nous cherchons qui le vend et nous vous répondons. Demander est gratuit.\n\nCliquez ici pour demander :\n'
        when 'acheteursen' then E'Looking for a product you cannot find?\n\nTell us what you need. We look for someone who sells it and we reply to you. Asking is free.\n\nClick here to ask:\n'
        when 'acheteurses' then E'¿Buscas un producto y no lo encuentras?\n\nCuéntanos qué necesitas. Buscamos quién lo vende y te respondemos. Preguntar es gratis.\n\nHaz clic aquí para pedirlo:\n'
        when 'revendeur_lrfr' then E'Vous voulez commencer à revendre des produits LR Health & Beauty ?\n\nChez MAKCISS CAPITAL, nous vous aidons à commencer. Vous achetez quelques produits, puis vous les revendez à votre prix. Allez sur makcisscapital.com et posez vos questions, sans engagement.\n\nNous sommes honnêtes : nous ne promettons aucun revenu. Ce que vous gagnez dépend de votre travail.\n\nVoyez le catalogue ici :\n'
        when 'revendeur_lren' then E'Would you like to start reselling LR Health & Beauty products?\n\nAt MAKCISS CAPITAL we help you get started. You buy a few products, then resell them at your own price. Go to makcisscapital.com and ask us, no commitment.\n\nWe are honest: we promise no income. What you earn depends on your work.\n\nSee the catalogue here:\n'
        else E'¿Quieres empezar a revender productos LR Health & Beauty?\n\nEn MAKCISS CAPITAL te ayudamos a empezar. Compras algunos productos y luego los revendes a tu precio. Entra en makcisscapital.com y pregúntanos, sin compromiso.\n\nSomos honestos: no prometemos ingresos. Lo que ganes depende de tu trabajo.\n\nMira el catálogo aquí:\n' end) || lp || '&s=facebook')$x$ || substr(d, j);
  n := replace(n, 'pg jsonb; lp text;', 'pg jsonb; lp text; lg text;');
  n := replace(n, '''ppid'', df.partenaire_produit_id,', '''ppid'', df.partenaire_produit_id, ''langue'', df.langue,');
  if n not like '%lp text; lg text;%' or n not like '%''langue'', df.langue%' then raise exception 'remplacement incomplet (prendre)'; end if;
  execute n;
end $m$;

-- 5. TikTok : la même rotation. Si la vidéo d'une langue n'est pas prête, l'agent prend la langue suivante.
create or replace function public.tiktok_partenaire_suivant() returns jsonb
language sql stable security definer set search_path to 'public' as $f$
  with langues as (
    select o.l, row_number() over (order by (select max(e.cree_le) from tiktok_envois e where e.compte = 'makcisscapital' and e.langue = o.l and e.texte like '%LR Health & Beauty%' and e.statut <> 'refusee') nulls first, o.n) rang
    from unnest(array['fr','en','es']) with ordinality o(l, n)
  ), cand as (
    select pp.id produit, pp.prix, pp.lien, g.l langue, g.rang, texte_partenaire(pp, 'tiktok', g.l) texte
    from produits_partenaires pp cross join langues g
    where tiktok_ouvert() and pp.partenaire_nom = 'LR Health & Beauty' and pp.statut = 'publie' and pp.devise = 'EUR' and pp.prix > 0
      and coalesce(pp.image, '') <> '' and coalesce(pp.lien, '') ~ '^https://'
      -- Un même produit ne revient pas avant 14 jours, quelle que soit la langue
      and not exists (select 1 from tiktok_envois e where e.partenaire_produit_id = pp.id and e.statut <> 'refusee' and e.cree_le > now() - interval '14 days')
  )
  select coalesce(jsonb_agg(jsonb_build_object('produit', produit, 'prix', prix, 'lien', lien, 'langue', langue, 'texte', texte) order by rang, rnd), '[]')
  from (select c.*, random() rnd from cand c where c.texte is not null and not exists (select 1 from tiktok_envois e where e.texte = c.texte and e.statut <> 'refusee')) z
$f$;
revoke all on function public.tiktok_partenaire_suivant() from public, anon, authenticated;
grant execute on function public.tiktok_partenaire_suivant() to service_role;
