-- Scénario « argent et MAXIS TV » (transaction annulée à la fin : aucune donnée ne reste).
-- Résultat affiché comme message d’erreur « RESULTAT x réussis / y échoués ».
do $$
declare
  A uuid := 'a0000000-0000-4000-8000-00000000000a'; B uuid := 'b0000000-0000-4000-8000-00000000000b';
  L uuid := 'c0000000-0000-4000-8000-00000000000c'; F uuid;
  rap text := ''; nok int := 0; nko int := 0; p uuid; cmd uuid; v uuid; n int; t text; x record; m numeric; ids uuid[];
begin
  select id into F from public.profils where role = 'fondateur' limit 1;
  create temp table if not exists _r (i serial, ok boolean, l text) on commit drop;
  grant all on _r to authenticated, anon; grant usage, select on sequence _r_i_seq to authenticated, anon;

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at, created_at, updated_at)
  values (A, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-client@exemple.invalid', '{"role":"client","nom":"Test Client","pays":"Mali"}', '{}', now(), now(), now()),
         (B, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-vendeur@exemple.invalid', '{"role":"vendeur","nom":"Test Vendeur","pays":"Mali","entreprise":"Boutique Test"}', '{}', now(), now(), now()),
         (L, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-livreur@exemple.invalid', '{"role":"livreur","nom":"Test Livreur","pays":"Mali"}', '{}', now(), now(), now());
  update public.profils set statut = 'actif' where id in (A, B, L);

  -- Le vendeur indique comment ses clients le paient
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.paiement_vendeur (vendeur_id, moyens, instructions) values (B, '{Espèces à la livraison,Orange Money}', 'Orange Money au nom de Boutique Test');
  insert into public.produits (vendeur_id, titre, description, categorie, prix, devise, unite, stock_disponible, pays_livraison)
  values (B, 'Riz parfumé test 25 kg', 'Riz long grain parfumé, sac de 25 kg, très bonne qualité', 'Agroalimentaire', 20000, 'XOF', 'sac', 10, '{Mali}') returning id into p;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  update public.produits set statut = 'publie' where id = p;

  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  select array_length(public.moyens_vendeur(B), 1) into n;
  insert into _r (ok, l) values (n = 2, '01 Visiteur : voit les moyens de paiement acceptés (sans numéro)');
  begin select count(*) into n from public.paiement_vendeur; insert into _r (ok, l) values (n = 0, '02 Visiteur : ne voit pas les instructions de paiement');
  exception when insufficient_privilege then insert into _r (ok, l) values (true, '02 Visiteur : accès refusé aux instructions de paiement'); end;
  execute 'reset role';

  -- Le client commande
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.commandes (produit_id, quantite, adresse_livraison, client_id, vendeur_id, prix_unitaire, devise)
  values (p, 2, 'Bamako, test', A, B, 20000, 'XOF') returning id into cmd;
  select count(*) into n from public.paiement_vendeur;
  insert into _r (ok, l) values (n = 0, '03 Client : instructions cachées tant que la commande n’est pas acceptée');
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true);
  update public.commandes set statut = 'acceptee' where id = cmd;
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true);
  select count(*) into n from public.paiement_vendeur where vendeur_id = B;
  insert into _r (ok, l) values (n = 1, '04 Client : voit comment payer le vendeur une fois la commande acceptée');
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  update public.commandes set livreur_id = L where id = cmd;

  -- Livraison : la commission naît
  perform set_config('request.jwt.claims', json_build_object('sub', L, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.commandes set statut = 'en_livraison' where id = cmd;
  update public.commandes set statut = 'livree', preuve_livraison = cmd || '/preuve.jpg' where id = cmd;
  execute 'reset role';
  select montant into m from public.factures where commande_id = cmd;
  insert into _r (ok, l) values (m = 2000, '05 Vente livrée de 40 000 XOF : commission 5 % = 2 000 XOF facturée au vendeur');
  select count(*) into n from public.notifications where profil_id = B and type = 'argent' and lien = '#argent';
  insert into _r (ok, l) values (n = 1, '06 Vendeur prévenu de sa commission');

  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select count(*) into n from public.factures;
  insert into _r (ok, l) values (n = 0, '07 Client : ne voit aucune facture');
  begin perform public.choisir_formule('pro'); insert into _r (ok, l) values (false, '08');
  exception when others then insert into _r (ok, l) values (true, '08 Client : ne peut pas prendre d’abonnement vendeur'); end;

  -- Abonnement Pro
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true);
  perform public.choisir_formule('pro');
  select montant || ' ' || devise into t from public.factures where vendeur_id = B and type = 'abonnement';
  insert into _r (ok, l) values (t = '3000.00 XOF', '09 Formule Pro choisie (vendeur au Mali) : facture 3 000 XOF');
  begin insert into public.factures (vendeur_id, type, libelle, montant, devise) values (B, 'commission', 'fausse', 0, 'XOF'); insert into _r (ok, l) values (false, '10');
  exception when others then insert into _r (ok, l) values (true, '10 Vendeur : ne peut pas fabriquer ou modifier une facture'); end;
  select array_agg(id) into ids from public.factures where vendeur_id = B;
  begin perform public.declarer_paiement(ids, 'x'); insert into _r (ok, l) values (false, '11');
  exception when others then insert into _r (ok, l) values (true, '11 Déclaration sans vraie référence : refusée'); end;
  select public.declarer_paiement(ids, 'OM-TRX-123456') into n;
  insert into _r (ok, l) values (n = 2, '12 Vendeur déclare avoir payé ses 2 factures avec la référence du reçu');
  begin perform public.confirmer_paiement(ids, true); insert into _r (ok, l) values (false, '13');
  exception when others then insert into _r (ok, l) values (true, '13 Vendeur : ne peut pas confirmer son propre paiement'); end;
  select count(*) into n from public.bilan_argent();
  insert into _r (ok, l) values (n = 0, '14 Vendeur : le bilan d’argent du fondateur lui est caché');
  execute 'reset role';
  select count(*) into n from public.notifications where profil_id = F and type = 'argent' and lien = '#prive';
  insert into _r (ok, l) values (n >= 1, '15 Fondateur prévenu : paiement déclaré à vérifier');

  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true); execute 'set local role authenticated';
  select count(*) into n from public.bilan_argent() where devise = 'XOF' and declare = 5000;
  insert into _r (ok, l) values (n = 1, '16 Bilan du fondateur : 5 000 XOF déclarés en attente de vérification');
  select public.confirmer_paiement(ids, true) into n;
  insert into _r (ok, l) values (n = 2, '17 Fondateur confirme la réception : 2 factures payées');
  select count(*) into n from public.factures where id = any(ids) and statut = 'payee';
  insert into _r (ok, l) values (n = 2, '18 Factures marquées « payée »');
  select count(*) into n from public.bilan_argent() where devise = 'XOF' and encaisse_mois = 5000;
  insert into _r (ok, l) values (n = 1, '19 Bilan : 5 000 XOF encaissés ce mois');
  insert into public.moyens_makciss (nom, instructions) values ('Test moyen', 'Instructions de test');
  execute 'reset role';
  select count(*) into n from public.prive_journal where action in ('Paiement confirmé', 'Formule choisie');
  insert into _r (ok, l) values (n >= 3, '20 Journal : formule et confirmations enregistrées');
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select count(*) into n from public.moyens_makciss where nom = 'Test moyen';
  insert into _r (ok, l) values (n = 1, '21 Vendeur : voit comment payer MAKCISS');
  begin insert into public.moyens_makciss (nom, instructions) values ('Arnaque', 'Payez ici'); insert into _r (ok, l) values (false, '22');
  exception when others then insert into _r (ok, l) values (true, '22 Vendeur : ne peut pas ajouter un faux moyen de paiement MAKCISS'); end;
  execute 'reset role';
  perform public.agent_tresorier();
  select statut into t from public.prive_agents where nom = 'Trésorier';
  insert into _r (ok, l) values (t = 'ok', '23 Agent Trésorier : passe sans erreur');

  -- MAXIS TV
  perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.videos (auteur_id, produit_id, titre, legende, chemin, statut) values (B, p, 'Notre riz parfumé', 'Livraison à Bamako', B || '/v1.mp4', 'publie') returning id, statut::text into v, t;
  insert into _r (ok, l) values (t = 'en_verification', '24 Vidéo envoyée : forcée « en vérification »');
  begin insert into public.videos (auteur_id, titre, chemin) values (B, 'Vol de fichier', A || '/x.mp4'); insert into _r (ok, l) values (false, '25');
  exception when others then insert into _r (ok, l) values (true, '25 Vidéo pointant vers le fichier d’un autre : refusée'); end;
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true);
  begin insert into public.videos (auteur_id, produit_id, titre, chemin) values (A, p, 'Produit pas à moi', A || '/y.mp4'); insert into _r (ok, l) values (false, '26');
  exception when others then insert into _r (ok, l) values (true, '26 Vidéo sur le produit d’un autre : refusée'); end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  select count(*) into n from public.videos where id = v;
  insert into _r (ok, l) values (n = 0, '27 Visiteur : vidéo invisible avant validation');
  execute 'reset role';
  select count(*) into n from public.notifications where profil_id = F and titre = 'Vidéo MAXIS TV à valider';
  insert into _r (ok, l) values (n = 1, '28 Fondateur prévenu : vidéo à valider');
  perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true); execute 'set local role authenticated';
  update public.videos set statut = 'publie' where id = v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  select count(*) into n from public.videos where id = v;
  perform public.video_vue(v);
  insert into _r (ok, l) values (n = 1, '29 Visiteur : voit la vidéo validée sur MAXIS TV');
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.videos_jaime (video_id, profil_id) values (v, A);
  begin insert into public.videos_jaime (video_id, profil_id) values (v, A); insert into _r (ok, l) values (false, '30');
  exception when others then insert into _r (ok, l) values (true, '30 Un seul « j’aime » par membre'); end;
  begin update public.videos set nb_jaime = 9999 where id = v; select nb_jaime into n from public.videos where id = v;
    insert into _r (ok, l) values (n = 1, '31 Compteur de « j’aime » impossible à truquer (vrai total : 1)');
  exception when others then insert into _r (ok, l) values (true, '31 Compteur de « j’aime » impossible à truquer'); end;
  execute 'reset role';
  select nb_vues into n from public.videos where id = v;
  insert into _r (ok, l) values (n = 1, '32 Vue comptée');
  select count(*) into n from public.notifications where profil_id = B and titre = 'Votre vidéo est en ligne sur MAXIS TV';
  insert into _r (ok, l) values (n = 1, '33 Vendeur prévenu : vidéo en ligne');

  select count(*) filter (where r.ok), count(*) filter (where not r.ok) into nok, nko from _r r;
  select string_agg((case when r.ok then '✅ ' else '❌ ' end) || r.l, E'\n' order by r.i) into rap from _r r;
  raise exception E'RESULTAT % réussis / % échoués\n%', nok, nko, rap;
end $$;
