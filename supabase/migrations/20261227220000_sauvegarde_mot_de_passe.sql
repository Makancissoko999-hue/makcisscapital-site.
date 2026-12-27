-- Une sauvegarde demande toujours le mot de passe : on passe seulement par sauvegarde_ouvrir()
revoke execute on function public.sauvegarde_fondateur() from public, anon, authenticated;
