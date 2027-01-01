-- « Comment se passe le paiement ? » (bouton de l'Assistance) recevait « pas de réponse sûre » ; un paiement en panne va toujours à une personne.
do $x$ declare d text; n text; begin
  d := pg_get_functiondef('public.assistance_secours(uuid)'::regprocedure);
  n := replace(d, 't ~ ''(pay|argent|', 't ~ ''(pay|paiement|\mpaie|regler|argent|');
  if n = d then raise exception 'assistance_secours a changé'; end if; execute n;
  d := pg_get_functiondef('public.assistance_guide(text)'::regprocedure);
  n := replace(d, '  elsif t ~ ''(mot de passe|contrasena', '  elsif t ~ ''(paiement|\mpago|payment|payer|pagar|\mpay)'' and t ~ ''(marche|fonctionne|passe) pas|bloqu|refus|probleme|no (funciona|pasa)|problema|(not|n.t) work|problem|fail|declin'' then esc := true;
    r := array[''Je préviens l’équipe MAKCISS : une personne vous répond ici. En attendant, ne payez pas une deuxième fois et gardez votre reçu.'',
      ''Aviso al equipo de MAKCISS: una persona te responderá aquí. Mientras tanto, no pagues dos veces y guarda tu recibo.'',
      ''I am telling the MAKCISS team: a person will reply here. Meanwhile, do not pay twice and keep your receipt.''];
  elsif t ~ ''(mot de passe|contrasena');
  if n = d then raise exception 'assistance_guide a changé'; end if; execute n;
end $x$;
