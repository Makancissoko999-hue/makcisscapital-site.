-- Les dernières nouvelles importantes qui restaient sans email : commande à payer avant annulation, colis à confirmer,
-- rappels au vendeur, papiers acceptés ou refusés, réponse de l'assistance, fin de l'essai Rendez-vous.
do $m$
declare d text; v text;
begin
  d := pg_get_functiondef('courrier_pro_sujet(text,text,text)'::regprocedure);
  if strpos(d, '''achat_a_payer''') = 0 then
    v := 'when p_type = ''message'' and';
    if strpos(d, v) = 0 then raise exception 'courrier_pro_sujet a changé'; end if;
    execute replace(d, v, 'when p_type = ''argent'' and p_titre ~ ''^Commande MK-[^ ]+ à payer$'' then ''achat_a_payer''
    when p_type = ''commande'' and p_titre ~ ''^Avez-vous reçu votre colis \? · '' then ''achat_recu''
    when p_type = ''argent'' and p_titre ~ ''^Le client attend votre réponse · '' then ''paiement''
    when p_type = ''commande'' and p_titre ~ ''^Colis à envoyer · '' then ''a_envoyer''
    when p_type = ''identite'' and p_titre in (''Identité validée : votre compte est ouvert'', ''Papiers acceptés'') then ''identite_ok''
    when p_type = ''identite'' and p_titre in (''Pièce refusée'', ''Papiers refusés'') then ''identite_non''
    when p_type = ''assistance'' and p_titre = ''MAKCISS vous a répondu'' then ''assistance''
    when p_type = ''argent'' and p_titre = ''Votre essai Rendez-vous finit bientôt'' then ''agenda_fin''
    when p_type = ''argent'' and p_titre = ''Votre page de rendez-vous est fermée'' then ''agenda_ferme''
    ' || v);
  end if;
  -- Une pièce refusée ouvre la page où on la renvoie, pas le catalogue
  d := pg_get_functiondef('notif_verification()'::regprocedure);
  v := 'case when deja then ''#piece'' else ''#catalogue'' end';
  if strpos(d, v) > 0 then execute replace(d, v, 'case when deja or new.statut = ''refusee'' then ''#piece'' else ''#catalogue'' end'); end if;
end $m$;
