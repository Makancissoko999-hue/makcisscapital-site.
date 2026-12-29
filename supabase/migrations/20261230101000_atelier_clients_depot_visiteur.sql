-- Ces quatre règles ne servent qu'aux membres connectés. Lues aussi pour un visiteur, elles bloquaient le dépôt des photos d'une commande.
alter policy "preuves envoi" on storage.objects to authenticated;
alter policy "preuves lecture" on storage.objects to authenticated;
alter policy "fichiers conversation envoi" on storage.objects to authenticated;
alter policy "fichiers conversation lecture" on storage.objects to authenticated;
