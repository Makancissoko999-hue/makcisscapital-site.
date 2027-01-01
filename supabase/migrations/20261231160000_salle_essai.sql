-- Salle d'essai du fondateur : de faux comptes suivent les vraies règles du site, puis tout est annulé.
-- Il ne reste que le résultat dans salle_essais. Aucun argent, aucun email, aucun message ne part.
create table if not exists public.salle_essais (
  id bigint generated always as identity primary key,
  par uuid not null references public.profils(id) on delete cascade,
  demande_le timestamptz not null default now(), fini_le timestamptz, resultat jsonb);
alter table public.salle_essais enable row level security;
revoke all on public.salle_essais from anon, authenticated;

-- Le bouton : seul le fondateur, avec son deuxième code. L'essai part quelques secondes après, tout seul.
create or replace function public.salle_essai_lancer() returns bigint language plpgsql security definer set search_path to 'public' as $f$
declare n bigint;
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  select id into n from salle_essais where fini_le is null and demande_le > now() - interval '2 minutes' limit 1;
  if n is not null then return n; end if;
  insert into salle_essais (par) values (auth.uid()) returning id into n;
  delete from salle_essais where id <= n - 30;
  perform cron.schedule('salle-essai', '3 seconds', 'select public.salle_essai_executer()');
  return n;
end $f$;

create or replace function public.salle_essai_lire() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not est_fondateur() then raise exception 'Réservé au fondateur'; end if;
  return (select jsonb_build_object('id', id, 'demande_le', demande_le, 'fini_le', fini_le, 'resultat', resultat) from salle_essais order by id desc limit 1);
end $f$;

-- L'essai lui-même. Lancé par le serveur seulement, jamais par un membre.
create or replace function public.salle_essai_executer() returns void language plpgsql set search_path to 'public' as $f$
declare
  A uuid := gen_random_uuid(); B uuid := gen_random_uuid(); L uuid := gen_random_uuid(); F uuid; job bigint;
  p uuid; c uuid; pa uuid; n int; t text; m numeric; e text; x record; r jsonb := '[]'; vues jsonb; vus uuid[] := '{}';
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'salle-essai';
  select id, par into job, F from salle_essais where fini_le is null order by id desc limit 1 for update skip locked;
  if job is null then return; end if;
  begin
    perform set_config('lock_timeout', '4000', true);
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at, created_at, updated_at)
    select i, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'essai-' || i || '@exemple.invalid',
      jsonb_build_object('role', ro, 'nom', no, 'pays', 'Espagne', 'ville', 'Valence', 'entreprise', en), '{}', now(), now(), now()
    from (values (A, 'client', 'Essai Acheteur', null), (B, 'vendeur', 'Essai Vendeur', 'Boutique Essai'), (L, 'livreur', 'Essai Livreur', null)) v(i, ro, no, en);
    select count(*) into n from profils where id in (A, B, L) and statut = 'a_verifier';
    r := r || jsonb_build_object('g', 'Comptes', 'l', 'Un acheteur, un vendeur et un livreur s’inscrivent. Leurs comptes sont fermés au départ.', 'ok', n = 3);

    perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    e := null; begin perform donner_naissance((current_date - interval '16 years')::date); exception when others then e := sqlerrm; end;
    r := r || jsonb_build_object('g', 'Comptes', 'l', 'Une personne de 16 ans est refusée.', 'ok', e is not null, 'd', e);
    perform donner_naissance('1990-01-01');
    for x in select * from (values (B), (L)) v(i) loop
      perform set_config('request.jwt.claims', json_build_object('sub', x.i, 'role', 'authenticated')::text, true);
      perform donner_naissance('1990-01-01');
      insert into verifications (profil_id, pays, type_document, nom_document, recto, selfie) values (x.i, 'Espagne', 'passeport', 'ESSAI', x.i || '/r.jpg', x.i || '/s.jpg');
    end loop;
    e := null; begin perform decider_verification((select id from verifications where profil_id = L), true); exception when others then e := sqlerrm; end;
    r := r || jsonb_build_object('g', 'Comptes', 'l', 'Le livreur essaie de valider sa propre pièce : refusé.', 'ok', e is not null, 'd', e);
    perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    for x in select id from verifications where profil_id in (B, L) and statut = 'en_attente' loop perform decider_verification(x.id, true); end loop;
    execute 'reset role';
    select count(*) into n from profils where id in (A, B, L) and statut = 'actif';
    r := r || jsonb_build_object('g', 'Comptes', 'l', 'Vous acceptez les pièces : les trois comptes s’ouvrent.', 'ok', n = 3);

    perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    insert into produits (vendeur_id, titre, description, categorie, prix, devise, unite, stock_disponible, pays_livraison, statut)
      values (B, 'Produit d’essai', 'Essai interne', 'Agroalimentaire', 30, 'EUR', 'sac', 10, '{Espagne}', 'publie') returning id, statut::text into p, t;
    r := r || jsonb_build_object('g', 'Produit', 'l', 'Le vendeur publie : le produit attend votre accord.', 'ok', t = 'en_verification');
    perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    update produits set statut = 'publie' where id = p;
    execute 'reset role'; select statut::text into t from produits where id = p;
    r := r || jsonb_build_object('g', 'Produit', 'l', 'Vous l’acceptez : il est en vente.', 'ok', t = 'publie');

    insert into paiement_vendeur (vendeur_id, moyens, instructions) values (B, '{virement}', 'IBAN d’essai');
    perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    e := null; begin insert into commandes (produit_id, quantite, adresse_livraison, client_id, vendeur_id, prix_unitaire, devise) values (p, 50, 'Rue d’essai 1', A, B, 1, 'EUR'); exception when others then e := sqlerrm; end;
    r := r || jsonb_build_object('g', 'Commande', 'l', 'L’acheteur demande 50 sacs, il en reste 10 : refusé.', 'ok', e is not null, 'd', e);
    insert into commandes (produit_id, quantite, adresse_livraison, client_id, vendeur_id, prix_unitaire, devise) values (p, 3, 'Rue d’essai 1', A, B, 1, 'EUR') returning id, statut::text, prix_unitaire into c, t, m;
    r := r || jsonb_build_object('g', 'Commande', 'l', 'Il commande 3 sacs en trichant sur le prix : le vrai prix, 30 €, est gardé.', 'ok', m = 30 and t = 'nouvelle');

    perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true);
    e := null; begin update commandes set statut = 'acceptee' where id = c; exception when others then e := sqlerrm; end;
    r := r || jsonb_build_object('g', 'Paiement', 'l', 'Pas encore payé : le colis ne peut pas partir.', 'ok', e is not null, 'd', e);
    perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); pa := (declarer_paiement_commande(c, 'virement', 'ESSAI-1')).id;
    perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); perform repondre_paiement(pa, false, 'Rien reçu');
    execute 'reset role'; select statut::text into t from commandes where id = c;
    r := r || jsonb_build_object('g', 'Paiement', 'l', 'L’acheteur dit avoir payé, le vendeur n’a rien reçu : la commande attend et vous êtes prévenu.', 'ok', t = 'nouvelle');
    execute 'set local role authenticated';
    perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true); pa := (declarer_paiement_commande(c, 'virement', 'ESSAI-2')).id;
    perform set_config('request.jwt.claims', json_build_object('sub', B, 'role', 'authenticated')::text, true); perform repondre_paiement(pa, true, null);
    execute 'reset role'; select statut::text into t from commandes where id = c; select stock_disponible into n from produits where id = p;
    r := r || jsonb_build_object('g', 'Paiement', 'l', 'L’argent est arrivé : commande acceptée, stock de 10 à 7.', 'ok', t = 'acceptee' and n = 7, 'd', t || ', stock ' || n);

    perform set_config('request.jwt.claims', json_build_object('sub', F, 'role', 'authenticated', 'aal', 'aal2')::text, true); execute 'set local role authenticated';
    update commandes set livreur_id = L where id = c;
    perform set_config('request.jwt.claims', json_build_object('sub', L, 'role', 'authenticated')::text, true); update commandes set statut = 'en_livraison' where id = c;
    e := null; begin update commandes set statut = 'livree' where id = c; exception when others then e := sqlerrm; end;
    r := r || jsonb_build_object('g', 'Livraison', 'l', 'Le livreur oublie la photo : la livraison est refusée.', 'ok', e is not null, 'd', e);
    update commandes set statut = 'livree', preuve_livraison = c || '/preuve.jpg' where id = c;
    execute 'reset role'; select statut::text into t from commandes where id = c;
    select montant into m from factures where commande_id = c;
    r := r || jsonb_build_object('g', 'Livraison', 'l', 'Livré avec photo : votre commission est notée.', 'ok', t = 'livree' and m > 0, 'd', 'Commission : ' || coalesce(m::text, 'aucune') || ' € sur 90 €');

    perform set_config('request.jwt.claims', json_build_object('sub', L, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    select count(*) into n from verifications where profil_id <> L;
    r := r || jsonb_build_object('g', 'Sécurité', 'l', 'Un membre ne voit pas les pièces d’identité des autres.', 'ok', n = 0);
    e := null; begin update profils set role = 'fondateur' where id = L; exception when others then e := sqlerrm; end;
    execute 'reset role'; select count(*) into n from profils where id = L and role = 'fondateur';
    r := r || jsonb_build_object('g', 'Sécurité', 'l', 'Un membre essaie de devenir fondateur : refusé.', 'ok', n = 0, 'd', e);

    -- Ce que chacun a vraiment reçu pendant l'essai
    select jsonb_object_agg(q, z) into vues from (select case profil_id when A then 'Acheteur' when B then 'Vendeur' when L then 'Livreur' else 'Vous' end q, jsonb_agg(jsonb_build_object('t', titre, 'c', corps)) z
      from notifications where profil_id in (A, B, L) or (profil_id = F and cree_le = now()) group by 1) s;
    raise exception using errcode = 'ESSAI', message = 'fin';
  exception
    when sqlstate 'ESSAI' then null;
    when others then r := r || jsonb_build_object('g', 'Arrêt', 'l', 'L’essai s’est arrêté ici.', 'ok', false, 'd', sqlerrm);
  end;
  update salle_essais set fini_le = clock_timestamp(), resultat = jsonb_build_object('etapes', r, 'vues', coalesce(vues, '{}')) where id = job;
end $f$;

revoke all on function public.salle_essai_executer(), public.salle_essai_lancer(), public.salle_essai_lire() from public, anon, authenticated;
grant execute on function public.salle_essai_lancer(), public.salle_essai_lire() to authenticated;
