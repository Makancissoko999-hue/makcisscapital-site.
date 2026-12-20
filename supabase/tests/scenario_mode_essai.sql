-- Vérifications statiques et de sécurité de migration52_mode_essai.
-- À exécuter sur une base de développement après application de la migration, dans une transaction.
BEGIN;

DO $$
DECLARE
  v_rel text;
BEGIN
  FOREACH v_rel IN ARRAY ARRAY['essai_produits', 'essai_commandes', 'essai_evenements'] LOOP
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

  IF has_function_privilege('anon', 'public.essai_commande_creer(uuid,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute essai_commande_creer';
  END IF;
  IF has_function_privilege('anon', 'public.essai_commande_agir(uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute essai_commande_agir';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.essai_commande_creer(uuid,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must execute essai_commande_creer';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.essai_commande_agir(uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must execute essai_commande_agir';
  END IF;
END;
$$;

ROLLBACK;
