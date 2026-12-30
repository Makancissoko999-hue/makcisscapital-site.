-- « Lire une photo » : la carte ou les étiquettes d'un commerçant deviennent une liste à relire. 8 photos par membre et par jour, 14 pour tout le site : l'IA reste gratuite.
create or replace function public.ia_quotas()
returns table (action text, quota int, plafond int)
language sql immutable set search_path to 'public' as $$
  values ('texte_pub', 5, 40), ('image_pub', 3, 40), ('message', 30, 40), ('fiche_produit', 10, 150),
         ('description_video', 10, 150), ('image_produit', 3, 30), ('image_libre', 5, 20), ('image_modifiee', 5, 20), ('lire_photo', 8, 14)
$$;
revoke all on function public.ia_quotas() from public, anon, authenticated;
alter table public.ia_usages drop constraint if exists ia_usages_action_check;
alter table public.ia_usages add constraint ia_usages_action_check check (action in ('texte_pub','image_pub','message','fiche_produit','description_video','image_produit','image_libre','image_modifiee','lire_photo'));
