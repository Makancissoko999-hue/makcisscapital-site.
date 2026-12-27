-- 27/12/2026 : le rayon précis du marché (assets/rayons.js), à côté du secteur large que lisent les agents.
alter table public.produits add column if not exists rayon text check (rayon is null or length(rayon) <= 60);
comment on column public.produits.rayon is 'Rayon du marché choisi par le vendeur (assets/rayons.js). La colonne categorie garde le secteur large lu par les agents.';
