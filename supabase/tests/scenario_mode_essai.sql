-- Vérifications statiques et de sécurité de migration52_mode_essai.
-- À exécuter sur une base de développement après application de la migration, dans une transaction.
BEGIN;

DO $$
DECLARE
  v_rel text;
BEGIN
  FOREACH v_rel IN ARRAY ARRAY['essai_sessions', 'essai_produits', 'essai_commandes', 'essai_evenements'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=v_rel AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'RLS missing or table not found: %', v_rel;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profils' AND column_name='pays_code'
  ) THEN
    RAISE EXCEPTION 'profils.pays_code missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profils' AND column_name='pays_verification_statut'
  ) THEN
    RAISE EXCEPTION 'profils.pays_verification_statut missing';
  END IF;

  IF has_table_privilege('anon', 'public.essai_produits', 'SELECT')
     OR has_table_privilege('anon', 'public.essai_commandes', 'SELECT')
     OR has_table_privilege('anon', 'public.essai_evenements', 'SELECT') THEN
    RAISE EXCEPTION 'anon must not read trial marketplace records';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'essai-produits' AND public IS FALSE
  ) THEN
    RAISE EXCEPTION 'Trial product images bucket must remain private';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'essai-preuves' AND public IS FALSE
  ) THEN
    RAISE EXCEPTION 'Trial delivery proof bucket must remain private';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Essai read product photos authorized'
  ) THEN
    RAISE EXCEPTION 'Private trial product photos must have an authenticated read policy';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Essai proof read participants'
  ) THEN
    RAISE EXCEPTION 'Trial delivery proofs must be restricted to order participants';
  END IF;

  IF position('c.livreur_id::text = (storage.foldername(name))[1]' IN
       (SELECT qual FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
        AND policyname='Essai proof read participants')) = 0 THEN
    RAISE EXCEPTION 'Trial proof reads must be bound to the assigned courier folder';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Essai read product photo'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Authenticated trial members need signed access to trial product photos';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Essai proof read participants'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Trial delivery proofs must be readable by authorized order participants';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.essai_sessions', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.essai_sessions', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'public.essai_sessions', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated must manage only their own trial role session';
  END IF;
  IF has_table_privilege('anon', 'public.essai_sessions', 'SELECT')
     OR has_table_privilege('anon', 'public.essai_sessions', 'INSERT') THEN
    RAISE EXCEPTION 'anon must not access trial role sessions';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.essai_commandes'::regclass
      AND pg_get_constraintdef(oid) LIKE '%paiement_statut = ''simulation''%'
  ) THEN
    RAISE EXCEPTION 'Trial payments must be fixed to simulation';
  END IF;

  IF position('essai_sessions' IN pg_get_functiondef('public.essai_commande_creer(uuid,integer,text)'::regprocedure)) = 0
     OR position('essai_sessions' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial RPCs must use the isolated role simulator';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='essai_commandes' AND column_name='adresse_livraison'
  ) OR position('p_adresse_livraison' IN pg_get_functiondef('public.essai_commande_creer(uuid,integer,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial checkout must store a demo delivery address';
  END IF;

  IF position('stock_disponible = stock_disponible + v_commande.quantite'
      IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Cancelled/refused trial orders must restore simulated stock';
  END IF;

  IF position('storage.objects' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0
     OR position('essai-preuves' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0
     OR position('p_commande_id' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial delivery cannot be confirmed without a private proof linked to the order';
  END IF;

  IF position('simuler_paiement' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial payment action must be a non-financial simulation';
  END IF;

  IF position('storage.objects' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0
     OR position('storage.foldername' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial courier must attach a matching private delivery photo';
  END IF;

  IF position('role_actif = ''livreur''' IN pg_get_functiondef('public.essai_commande_agir(uuid,text,text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'Trial courier role must be checked on the server';
  END IF;

  IF has_function_privilege('anon', 'public.essai_commande_creer(uuid,integer,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute essai_commande_creer';
  END IF;
  IF has_function_privilege('anon', 'public.essai_commande_agir(uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute essai_commande_agir';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.essai_commande_creer(uuid,integer,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must execute essai_commande_creer';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.essai_commande_agir(uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must execute essai_commande_agir';
  END IF;
END;
$$;

ROLLBACK;
