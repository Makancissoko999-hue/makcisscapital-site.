-- Scénario complet du marché (44 contrôles, dont Centre de contrôle, Radar Fournisseurs et MAXIS TV). Tout se passe dans une transaction annulée à la fin :
-- aucune donnée ne reste. Le résultat s’affiche comme message d’erreur « RESULTAT x réussis / y échoués ».
-- À relancer dans Supabase > SQL Editor après chaque changement important.
do $$
declare
  A uuid := 'a0000000-0000-4000-8000-00000000000a'; B uuid := 'b0000000-0000-4000-8000-00000000000b';
  L uuid := 'c0000000-0000-4000-8000-00000000000c'; F uuid;
  rap text := ''; nok int := 0; nko int := 0; p uuid; c uuid; cmd uuid; v uuid; n int; t text; x record;
  procedure_comme text;
begin
  select id into F from public.profils where role = 'fondateur' limit 1;

  -- helper inline: pass(cond, label)
  create temp table if not exists _r (i serial, ok boolean, l text) on commit drop;
  grant all on _r to authenticated, anon; grant usage, select on sequence _r_i_seq to authenticated, anon;

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at, created_at, updated_at)
  values (A, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-client@exemple.invalid', '{"role":"client","nom":"Test Client","pays":"Mali","telephone":"+22370000001"}', '{}', now(), now(), now()),
         (B, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-vendeur@exemple.invalid', '{"role":"vendeur","nom":"Test Vendeur","pays":"Mali","entreprise":"Boutique Test"}', '{}', now(), now(), now()),
         (L, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-livreur@exemple.invalid', '{"role":"livreur","nom":"Test Livreur","pays":"Mali"}', '{}', now(), now(), now());
  select count(*) into n from public.profils where id in (A, B, L) and statut = 'a_verifier';
  insert into _r (ok, l) values (n = 3, '01 Inscription : 3 comptes créés « à vérifier »');

  -- Le client non vérifié ne peut rien faire
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin insert into public.demandes (client_id, titre, categorie) values (A, 'riz test', 'Agroalimentaire'); insert into _r (ok, l) values (false, '02 Non vérifié bloqué');
  exception when others then insert into _r (ok, l) values (true, '02 Client non vérifié : action refusée'); end;
  insert into public.verifications (profil_id, pays, type_document, nom_document, recto, selfie) values (A, 'Mali', 'passeport', 'TEST CLIENT', A || '/r.jpg', A || '/s.jpg');
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true);
  insert into public.verifications (profil_id, pays, type_document, nom_document, recto, verso, selfie) values (B, 'Mali', 'carte_identite', 'TEST VENDEUR', B || '/r.jpg', B || '/v.jpg', B || '/s.jpg');
  begin insert into public.verifications (profil_id, pays, type_document, nom_document, recto, selfie) values (B, 'Mali', 'passeport', 'X', B || '/r.jpg', B || '/s.jpg'); insert into _r (ok, l) values (false, '03 doublon');
  exception when others then insert into _r (ok, l) values (true, '03 Deuxième pièce en même temps : refusée'); end;
  perform set_config('request.jwt.claims', json_build_object('sub', L, 'role', 'authenticated')::text, true);
  insert into public.verifications (profil_id, pays, type_document, nom_document, recto, selfie) values (L, 'Mali', 'passeport', 'TEST LIVREUR', L || '/r.jpg', L || '/s.jpg');
  begin perform public.decider_verification((select id from public.verifications where profil_id = L), true); insert into _r (ok, l) values (false, '04');
  exception when others then insert into _r (ok, l) values (true, '04 Un livreur ne peut pas valider une identité'); end;

  -- Le fondateur valide
  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated')::text, true);
  begin perform public.decider_verification((select id from public.verifications where profil_id = L), true); insert into _r (ok, l) values (false, '04b');
  exception when others then insert into _r (ok, l) values (true, '04b Fondateur SANS son 2e code (double protection) : refusé'); end;
  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  for x in select id from public.verifications where profil_id in (A, B, L) loop perform public.decider_verification(x.id, true); end loop;
  execute 'reset role';
  select count(*) into n from public.profils where id in (A, B, L) and statut = 'actif';
  insert into _r (ok, l) values (n = 3, '05 Fondateur valide les 3 identités : comptes ouverts');
  select count(*) into n from public.notifications where profil_id in (A, B, L) and type = 'identite';
  insert into _r (ok, l) values (n = 3, '06 Notification « identité validée » reçue par les 3');

  -- Le vendeur publie (avec un téléphone caché dans l'annonce)
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.produits (vendeur_id, titre, description, categorie, prix, devise, unite, stock_disponible, pays_livraison, statut, acceptation_auto)
  values (B, 'Riz parfumé test 25 kg', 'Appelez-moi au 70 00 00 01 pour le riz parfumé', 'Agroalimentaire', 30, 'EUR', 'sac', 10, '{Mali,Sénégal}', 'publie', true) returning id, statut::text into p, t;
  insert into _r (ok, l) values (t = 'en_verification', '07 Produit envoyé : forcé « en vérification » (le vendeur ne peut pas se publier seul)');
  execute 'reset role';
  perform public.agent_controleur();
  select count(*) into n from public.prive_alertes where cible_id = p and agent = 'controleur';
  insert into _r (ok, l) values (n = 1, '08 Agent Contrôleur : repère le téléphone caché dans l’annonce');
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.produits set description = 'Riz long grain parfumé, sac de 25 kg, très bonne qualité' where id = p;
  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  update public.produits set statut = 'publie' where id = p;
  execute 'reset role';
  select count(*) into n from public.notifications where profil_id = B and titre = 'Votre produit est publié';
  insert into _r (ok, l) values (n = 1, '09 Fondateur publie : le vendeur est prévenu');

  -- Le client cherche, le Courtier relie
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.demandes (client_id, titre, details, categorie, quantite, pays) values (A, 'Je cherche du riz parfumé', 'pour ma boutique', 'Agroalimentaire', '5 sacs', 'Mali');
  execute 'reset role';
  select count(*) into n from public.notifications where profil_id = A and titre like 'Trouvé pour vous%';
  insert into _r (ok, l) values (n = 1, '10 Agent Courtier : trouve le riz et prévient le client');
  select count(*) into n from public.notifications where profil_id = B and titre = 'Un acheteur cherche ce que vous vendez';
  insert into _r (ok, l) values (n = 1, '11 Agent Courtier : prévient le vendeur');

  -- Conversation et assistant
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  c := public.ouvrir_conversation(p);
  insert into public.messages (conversation_id, contenu) values (c, 'Bonjour, c’est combien le sac ?');
  execute 'reset role';
  select contenu into t from public.messages where conversation_id = c and type = 'assistant' limit 1;
  insert into _r (ok, l) values (t like 'Le prix est de 30 EUR / sac%', '12 Assistant automatique répond avec le vrai prix : « ' || coalesce(left(t, 60), 'rien') || '… »');
  select count(*) into n from public.notifications where profil_id = B and type = 'message';
  insert into _r (ok, l) values (n >= 1, '13 Le vendeur reçoit la notification du message');

  -- Commande acceptée automatiquement, stock décompté
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.commandes (produit_id, quantite, adresse_livraison, client_id, vendeur_id, prix_unitaire, devise) values (p, 3, 'Bamako, ACI 2000', A, B, 0, 'EUR') returning id, statut::text into cmd, t;
  insert into _r (ok, l) values (t = 'acceptee', '14 Commande acceptée automatiquement (prix imposé par la fiche, pas par le client)');
  begin insert into public.commandes (produit_id, quantite, adresse_livraison, client_id, vendeur_id, prix_unitaire, devise) values (p, 50, 'x', A, B, 1, 'EUR'); insert into _r (ok, l) values (false, '15');
  exception when others then insert into _r (ok, l) values (true, '15 Commande plus grande que le stock : refusée'); end;
  execute 'reset role';
  select stock_disponible into n from public.produits where id = p;
  insert into _r (ok, l) values (n = 7, '16 Stock baissé de 10 à ' || n);
  select prix_unitaire::int into n from public.commandes where id = cmd;
  insert into _r (ok, l) values (n = 30, '17 Prix de la commande = prix réel du produit (' || n || ' EUR)');

  -- Livraison
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin update public.commandes set livreur_id = L where id = cmd; insert into _r (ok, l) values (false, '18');
  exception when others then insert into _r (ok, l) values (true, '18 Le vendeur ne peut pas choisir le livreur lui-même'); end;
  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  update public.commandes set livreur_id = L where id = cmd;
  perform set_config('request.jwt.claims', json_build_object('sub', L, 'role', 'authenticated')::text, true);
  update public.commandes set statut = 'en_livraison' where id = cmd;
  begin update public.commandes set statut = 'livree' where id = cmd; insert into _r (ok, l) values (false, '19');
  exception when others then insert into _r (ok, l) values (true, '19 Livraison sans photo de preuve : refusée'); end;
  update public.commandes set statut = 'livree', preuve_livraison = cmd || '/preuve.jpg' where id = cmd;
  execute 'reset role';
  select count(*) into n from public.notifications where profil_id = L and type = 'livraison';
  insert into _r (ok, l) values (n = 1, '20 Le livreur reçoit la livraison en notification');
  select count(*) into n from public.notifications where profil_id = A and titre like '%livrée';
  insert into _r (ok, l) values (n = 1, '21 Le client est prévenu : commande livrée');
  select count(*) into n from public.prive_journal where cible like 'MK-%' and action = 'Commande : livreur attribué' and quand > now() - interval '1 minute';
  insert into _r (ok, l) values (n >= 1, '22 Journal : attribution du livreur notée');
  select count(*) into n from public.factures where commande_id = cmd and montant = 4.5;
  insert into _r (ok, l) values (n = 1, '22b Commission 5 % de 90 EUR = 4,50 EUR facturée au vendeur');

  -- Avis et signalement
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.avis (commande_id, client_id, vendeur_id, note, commentaire) values (cmd, A, A, 5, 'Très bon riz');
  insert into public.signalements (auteur_id, cible_produit, motif, details) values (A, p, 'autre', 'test');
  execute 'reset role';
  select vendeur_note::text || '/' || vendeur_nb_avis into t from public.produits where id = p;
  insert into _r (ok, l) values (t = '5.0/1', '23 Avis : la note du vendeur devient ' || t);
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select count(*) into n from public.signalements; insert into _r (ok, l) values (n = 0, '24 Le vendeur ne voit pas qui l’a signalé');
  select count(*) into n from public.demandes; insert into _r (ok, l) values (n = 0, '25 Le vendeur ne voit pas la table des demandes (seulement la liste anonyme)');
  select count(*) into n from public.demandes_ouvertes(); insert into _r (ok, l) values (n >= 1, '26 Le vendeur voit les recherches ouvertes, sans identité');
  begin perform public.centre_controle('membres'); insert into _r (ok, l) values (false, '26b');
  exception when others then insert into _r (ok, l) values (true, '26b Vendeur : Centre de contrôle refusé'); end;

  -- Murs de l'espace privé
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true);
  select count(*) into n from public.prive_alertes; insert into _r (ok, l) values (n = 0, '27 Client : alertes des agents invisibles');
  select count(*) into n from public.prive_journal; insert into _r (ok, l) values (n = 0, '28 Client : journal invisible');
  select count(*) into n from public.verifications where profil_id <> A; insert into _r (ok, l) values (n = 0, '29 Client : pièces d’identité des autres invisibles');
  select count(*) into n from public.prive_fournisseurs; insert into _r (ok, l) values (n = 0, '29b Client : fournisseurs du Radar invisibles');
  begin select count(*) into n from public.prive_config; insert into _r (ok, l) values (false, '30');
  exception when others then insert into _r (ok, l) values (true, '30 Client : clés secrètes du serveur inaccessibles'); end;
  begin update public.profils set role = 'fondateur' where id = A; insert into _r (ok, l) values (false, '31');
  exception when others then insert into _r (ok, l) values (true, '31 Client qui tente de devenir fondateur : refusé'); end;

  -- Frein anti-spam
  begin
    for n in 1..35 loop insert into public.messages (conversation_id, type, contenu) values (c, 'texte', 'spam ' || n); end loop;
    insert into _r (ok, l) values (false, '32 Frein');
  exception when others then insert into _r (ok, l) values (sqlerrm like 'Trop d%', '32 Frein anti-spam : bloqué après 30 messages en 1 minute'); end;

  -- Visiteur sans compte
  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  select count(*) into n from public.produits where id = p; insert into _r (ok, l) values (n = 1, '33 Visiteur : voit le produit publié');
  begin select count(*) into n from public.profils; insert into _r (ok, l) values (n = 0, '34 Visiteur : aucune fiche membre visible');
  exception when others then insert into _r (ok, l) values (true, '34 Visiteur : aucune fiche membre visible'); end;
  begin select count(*) into n from public.prive_dossiers; insert into _r (ok, l) values (n = 0, '34b Visiteur : dossiers invisibles');
  exception when others then insert into _r (ok, l) values (true, '34b Visiteur : dossiers invisibles'); end;
  select count(*) into n from public.tv_actus; insert into _r (ok, l) values (n > 0, '34c Visiteur : voit les actualités MAXIS TV (' || n || ')');
  begin insert into public.tv_actus (empreinte, type, titre) values ('x', 'commerce', 'faux'); insert into _r (ok, l) values (false, '34d');
  exception when others then insert into _r (ok, l) values (true, '34d Visiteur ne peut pas publier de fausse actualité'); end;
  execute 'reset role';

  -- Agents
  perform public.agent_annonceur();
  select count(*) into n from public.prive_brouillons_pub where produit_id = p;
  insert into _r (ok, l) values (n = 3, '35 Agent Annonceur : 3 textes prêts (TikTok/Instagram, Facebook, WhatsApp)');
  perform public.agent_journaliste();
  select count(*) into n from public.tv_actus where empreinte = 'prod-' || p;
  insert into _r (ok, l) values (n = 1, '35b Journaliste : le nouveau produit apparaît sur MAXIS TV');
  perform public.agent_orchestrateur();
  select resultat into t from public.prive_agents where nom = 'Orchestrateur';
  insert into _r (ok, l) values (true, '36 Orchestrateur : ' || t);

  select count(*) filter (where r.ok), count(*) filter (where not r.ok) into nok, nko from _r r;
  select string_agg((case when r.ok then '✅ ' else '❌ ' end) || r.l, E'\n' order by r.i) into rap from _r r;
  raise exception E'RESULTAT % réussis / % échoués\n%', nok, nko, rap;
end $$;
