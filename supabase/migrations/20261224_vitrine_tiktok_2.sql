-- Vitrine TikTok : 16 nouveaux produits
insert into produits_partenaires (partenaire_id, partenaire_nom, ref_externe, titre, description, image, prix, devise, lien, categorie, statut, pays)
select v.id, v.nom, 'tiktok-' || x.ref, x.titre, 'Vendu par ' || x.vendeur || ' sur TikTok Shop. Prix vu le 23/12/2026 : le prix final est celui de TikTok.',
       'https://makcisscapital.com/assets/vitrine/' || x.ref || '.jpg', x.prix, 'EUR', 'https://www.tiktok.com/@makcisscapital01', x.cat, 'publie', array['Espagne']
from partenaires_vente v, (values
  ('1729918009032808467', 'Mini meuleuse sans fil 16,8 V', 'Basigelar', 36.99, 'Bricolage'),
  ('1729480071013112778', 'Mixeur portable rechargeable', 'Value Picks', 36.09, 'Maison'),
  ('1729509827399293432', 'Tapis de course UMAY incliné, avec poignée', 'Umay ES', 179.99, 'Sport'),
  ('1729902523030739685', 'Veste courte à capuche pour homme', 'Bexvibe Active', 54.23, 'Vêtements'),
  ('1729852563142056901', 'Veste coupe-vent doublée sherpa pour homme', 'Sleek Tacticss', 51.04, 'Vêtements'),
  ('1729876407168440392', 'Veste matelassée à capuche pour homme', 'GDXIHO', 49.90, 'Vêtements'),
  ('1729641971576248373', 'Appareil pour abdominaux avec écran', 'Relife Fitness', 64.99, 'Sport'),
  ('1729858647098498023', 'Chauffage 3 en 1 avec télécommande', 'Watchexpress', 59.99, 'Maison'),
  ('1729767827802266599', 'Caméra de sécurité WiFi extérieure', 'Watchexpress', 39.99, 'Maison'),
  ('1729520202862402227', 'Ensemble de valises rigides', 'MIKOMIKA', 69.90, 'Voyage'),
  ('1729650766125177276', 'Matelas Nalui 26 cm fabriqué en Espagne', 'Nalui', 107.80, 'Maison'),
  ('1729864385656625906', 'Écran de jeu incurvé Gawfolk 27 à 32 pouces', 'WinStar Tech', 120.98, 'Informatique'),
  ('1729865231244696202', 'Console Nintendo Switch OLED d''occasion (version japonaise)', 'Good Id S.L', 259.00, 'Jeux vidéo'),
  ('1729833636998453249', 'Vélo électrique pliable HillMiles MilePort 1', 'Hillmiles Official ES', 559.00, 'Vélo'),
  ('1729833616520550508', 'Vélo électrique pliable HillMiles 250 W', 'Hillmiles-ES', 689.00, 'Vélo'),
  ('1729813018555030349', 'Vélo électrique DUOTTS C29, 29 pouces', 'KuKirin.EU', 839.00, 'Vélo')
) x(ref, titre, vendeur, prix, cat)
where v.reseau_id = 'tiktok-vitrine' on conflict (partenaire_id, ref_externe) do nothing;
