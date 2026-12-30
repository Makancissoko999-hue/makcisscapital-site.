-- De vraies descriptions, en trois langues, pour les 182 produits LR (accord du fondateur, 30/12/2026). Textes : data/fiches-partenaires.json
-- « description » reste le texte français. Avant, elle ne contenait qu'une phrase identique par catégorie (« Soin cosmétique — gamme LR Health & Beauty. »).
alter table public.produits_partenaires add column if not exists description_es text, add column if not exists description_en text;
grant select (description_es, description_en) on public.produits_partenaires to anon, authenticated;
