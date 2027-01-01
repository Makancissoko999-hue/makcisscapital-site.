-- Un message validé n'est pas un email parti. Les comptes ne gardent que les envois prouvés ou confirmés par le fondateur.
do $m$ declare s text; d text; begin
  -- Agent des Ventes : vrais emails, accords vraiment reçus, envoi arrêté dit clairement
  s := pg_get_functiondef('public.agent_ventes'::regproc);
  d := replace(s, 'declare envoyes int;', 'declare recus int; ouverts int; douteux int; envoyes int;');
  d := replace(d, 'select count(*) filter (where statut = ''envoye''), count(*) filter (where statut = ''brouillon'') into envoyes, brouillons from affaire_messages;',
    'select count(*) filter (where statut = ''brouillon'') into brouillons from affaire_messages;
  select count(*) filter (where a.envoye_auto_le is not null or a.envoi_declare_le is not null),
         count(*) filter (where (a.envoye_auto_le is not null or a.envoi_declare_le is not null) and exists (select 1 from accords k where k.affaire_id = a.id and k.cree_le <= coalesce(a.envoye_auto_le, a.envoi_declare_le))),
         count(*) filter (where exists (select 1 from accords k where k.affaire_id = a.id and k.vu_le is not null)),
         count(*) filter (where envoi_non_prouve(a)) into envoyes, recus, ouverts, douteux from affaires a;');
  d := replace(d, '(envoyes || '' messages envoyés, 0 signature : un e-mail seul ne suffit pas. Vous : appelez ('' || numeros || '' numéro(s) prêts) et demandez pourquoi ils hésitent.'')',
    '(envoyes || '' entreprises ont reçu un email, '' || recus || '' avec l’accord à signer, '' || ouverts || '' l’ont ouvert, 0 signature. Vous : appelez ('' || numeros || '' numéro(s) prêts).'' || case when douteux > 0 then '' '' || douteux || '' autre(s) notée(s) envoyée(s) sans preuve : non comptées.'' else '''' end)');
  d := replace(d, ''' message(s) attendent votre validation. Vous : Privé → Affaires.''', ''' message(s) attendent votre validation'' || case when coalesce((select valeur from prive_config where cle = ''envoi_auto''), ''non'') = ''oui'' then '''' else '' ; l’envoi automatique est arrêté, rien ne part seul'' end || ''. Vous : Privé → Affaires.''');
  d := replace(d, '|| envoyes || '' message(s) envoyé(s) · ''', '|| envoyes || '' entreprise(s) contactée(s) · ''');
  if strpos(d, 'recus int;') = 0 or strpos(d, 'into envoyes, recus') = 0 or strpos(d, 'non comptées') = 0 or strpos(d, 'messages envoyés') > 0 or strpos(d, 'message(s) envoyé(s)') > 0 or strpos(d, 'rien ne part seul') = 0 then raise exception 'agent_ventes a changé'; end if;
  execute d;
  -- Négociateur : une entreprise qui n'a rien reçu n'est pas « déjà invitée »
  s := pg_get_functiondef('public.analyser_invitation'::regproc);
  d := replace(s, 'x.etape = ''invitation_envoyee'' and x.maj_le', 'x.etape = ''invitation_envoyee'' and not public.envoi_non_prouve(x) and x.maj_le');
  if d = s then raise exception 'analyser_invitation a changé'; end if; execute d;
  -- Écran Affaires : envoyées prouvées, sans preuve à part, et état réel de l'envoi
  s := pg_get_functiondef('public.chaine_opportunites'::regproc);
  d := replace(s, '''envoyees'', (select count(*) from public.affaires where etape in', '''sans_preuve'', (select count(*) from public.affaires a where public.envoi_non_prouve(a)),
    ''part_seul'', (public.quota_envoi()->>''invitations'')::int,
    ''envoyees'', (select count(*) from public.affaires a where not public.envoi_non_prouve(a) and etape in');
  if d = s then raise exception 'chaine_opportunites a changé'; end if; execute d;
end $m$;
-- Notifications : jamais coupées au milieu d'un mot ou d'un numéro de téléphone
create or replace function public.couper_net(p text, p_max int) returns text language sql immutable set search_path to 'public' as $$
  select case when length(p) <= p_max then p
    when strpos(left(p, p_max - 20), ' · ') > 0 then regexp_replace(left(p, p_max - 20), ' · (?!.* · ).*$', '') || ' · la suite sur le site'
    else regexp_replace(left(p, p_max - 2), '\s+\S*$', '') || ' …' end $$;
do $m$ declare s text := pg_get_functiondef('public.notif_alerte'::regproc); d text; begin
  d := replace(s, 'left(new.detail, 160)', 'public.couper_net(new.detail, 240)'); if d = s then raise exception 'notif_alerte a changé'; end if; execute d; end $m$;
revoke all on function public.couper_net(text, int) from public, anon, authenticated;
-- Numéros à appeler : toujours avec l'indicatif du pays, pour appeler depuis l'Espagne, la France ou ailleurs. Un numéro inconnu reste comme il est.
create or replace function public.tel_complet(p text, p_pays text) returns text language sql immutable set search_path to 'public' as $$
  select case when t = '' then null when t like '+%' then t
    when t ~ '^0[789]00' or t ~ '^08' and p_pays = 'FRA' then trim(p)
    when p_pays = 'FRA' and t ~ '^0[1-9]\d{8}$' then '+33' || substr(t, 2)
    when p_pays = 'BEL' and t ~ '^0\d{8,9}$' then '+32' || substr(t, 2)
    when p_pays = 'DEU' and t ~ '^0\d{6,11}$' then '+49' || substr(t, 2)
    when p_pays = 'NLD' and t ~ '^0\d{9}$' then '+31' || substr(t, 2)
    when p_pays = 'CHE' and t ~ '^0\d{9}$' then '+41' || substr(t, 2)
    when p_pays = 'AUT' and t ~ '^0\d{6,12}$' then '+43' || substr(t, 2)
    when p_pays = 'GBR' and t ~ '^0\d{9,10}$' then '+44' || substr(t, 2)
    when p_pays = 'BGR' and t ~ '^0\d{7,9}$' then '+359' || substr(t, 2)
    when p_pays = 'ESP' and t ~ '^[6789]\d{8}$' then '+34' || t
    when p_pays = 'POL' and t ~ '^[1-9]\d{8}$' then '+48' || t
    when p_pays = 'PRT' and t ~ '^[29]\d{8}$' then '+351' || t
    else trim(p) end
  from (select regexp_replace(regexp_replace(case when trim(coalesce(p, '')) ~ '^(\+|00)' then replace(p, '(0)', '') else coalesce(p, '') end, '[^\d+]', '', 'g'), '^00', '+') t) x $$;
revoke all on function public.tel_complet(text, text) from public, anon, authenticated;
do $m$ declare s text := pg_get_functiondef('public.appels_liste'::regproc); d text; begin
  d := replace(s, 'select u.affaire_id, u.accord_id, u.entreprise, u.langue, u.telephone,', 'select u.affaire_id, u.accord_id, u.entreprise, u.langue, tel_complet(u.telephone, pays_fournisseur(u.entreprise)),');
  if d = s then raise exception 'appels_liste a changé'; end if; execute d; end $m$;
