-- Mises en ligne le 1er janvier 2027 à 18 h 05 UTC sans accord : de l'huile qui sort des doigts, de fausses clés pour un plombier. Cachées jusqu'à leur nouvelle photo.
insert into public.idees_retirees (cle, accroche, raison) values
  ('garage-01', 'Votre moteur vous dira merci', 'photo'),
  ('plombier-08', 'La bonne clé, du premier coup', 'photo')
on conflict (cle) do nothing;
