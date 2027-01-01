-- Neuf photos ratées, vues le 1er janvier 2027 : clés géantes, visage coupé en deux, sécateur mal formé, brosse trop grosse. On cache ces modèles, comme avec le bouton « retirer ».
-- Rien n'est effacé : pour en remettre un, il suffit de retirer sa ligne quand sa nouvelle photo est validée.
insert into public.idees_retirees (cle, accroche, raison) values
  ('pizzeria-06', 'Commandez, elle part au four', 'photo'),
  ('pizzeria-09', 'Rien de prévu ce soir ?', 'photo'),
  ('jardin-08', 'Couper juste, pour mieux pousser', 'photo'),
  ('telephones-10', 'Votre ordinateur aussi', 'photo'),
  ('immobilier-03', 'Visitez deux fois, à deux heures différentes', 'photo'),
  ('restaurant-01', 'Le riz n’attend pas', 'photo'),
  ('beaute-05', 'Un maquillage qui reste vous', 'photo'),
  ('menuiserie-08', 'Tout part d’une planche', 'photo'),
  ('barbier-03', 'L’eau chaude d’abord, la lame après', 'photo')
on conflict (cle) do nothing;
