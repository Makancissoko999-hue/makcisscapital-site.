-- L'idée de vidéo ne suppose plus rien sur un commerce que l'agent n'a pas vu (pas de salle, d'atelier ni de travail à la main)
create or replace function public.video_idee(p text) returns text language sql immutable set search_path to 'public' as $f$ select case
  when p = 'thé' then 'cinq thés de votre choix, avec leur nom et leur prix' when p = 'café' then 'cinq cafés de votre choix, avec leur nom et leur prix'
  when p = 'beauté' then 'cinq prestations ou produits, avec leur prix' when p = 'cosmétiques' then 'cinq produits de votre choix, avec leur prix' when p in ('mode et vêtements', 'chaussures') then 'cinq nouveautés, portées ou en vitrine'
  when p in ('fromages', 'chocolat', 'épicerie fine', 'produits de la ferme') then 'cinq produits de votre choix et la vitrine' when p in ('bijoux', 'artisanat', 'montres') then 'cinq pièces de votre choix, vues de près'
  when p in ('mercerie', 'tissus') then 'cinq nouveautés et ce qu’on peut en faire' when p in ('vélos', 'motos') then 'cinq modèles de votre choix' when p in ('instruments de musique', 'hi-fi') then 'cinq instruments ou appareils de votre choix'
  when p in ('jouets', 'cadeaux', 'décoration', 'maison', 'meubles', 'luminaires', 'seconde main', 'papeterie', 'cuisine') then 'cinq idées à voir dans votre magasin' else 'cinq articles de votre choix' end $f$;
-- Les messages pas encore décidés reprennent la nouvelle phrase ; ceux déjà validés ou partis ne changent pas
update public.prospects_partenaires set brouillon_texte = regexp_replace(brouillon_texte, 'je pense à ceci : [^\n]*', 'je pense à ceci : ' || public.video_idee(secteur) || '.') where offre = 'video' and statut = 'brouillon';
