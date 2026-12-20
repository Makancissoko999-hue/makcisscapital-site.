-- AUTH-ESSAI-001 / COUNTRY-001
-- Parcours d'essai complet, isolé des commandes et paiements réels.
-- Cette migration est versionnée dans Git mais NE DOIT PAS être appliquée en production
-- avant les tests d'intégration sur une base de développement Supabase.

BEGIN;

-- Métadonnées territoriales : aucune ancienne valeur pays n'est convertie automatiquement.
ALTER TABLE public.profils
  ADD COLUMN IF NOT EXISTS pays_code text,
  ADD COLUMN IF NOT EXISTS pays_ip_initial text,
  ADD COLUMN IF NOT EXISTS pays_verification_statut text NOT NULL DEFAULT 'a_verifier',
  ADD COLUMN IF NOT EXISTS espace_commercial text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profils_pays_code_iso_ck') THEN
    ALTER TABLE public.profils
      ADD CONSTRAINT profils_pays_code_iso_ck
      CHECK (pays_code IS NULL OR pays_code ~ '^[A-Z]{2}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profils_pays_ip_initial_iso_ck') THEN
    ALTER TABLE public.profils
      ADD CONSTRAINT profils_pays_ip_initial_iso_ck
      CHECK (pays_ip_initial IS NULL OR pays_ip_initial ~ '^[A-Z]{2}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profils_pays_verification_statut_ck') THEN
    ALTER TABLE public.profils
      ADD CONSTRAINT profils_pays_verification_statut_ck
      CHECK (pays_verification_statut IN ('a_verifier', 'coherent', 'incoherent', 'revue_manuelle'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profils_espace_commercial_ck') THEN
    ALTER TABLE public.profils
      ADD CONSTRAINT profils_espace_commercial_ck
      CHECK (espace_commercial IS NULL OR espace_commercial IN ('vendeur', 'fournisseur'));
  END IF;
END $$;

-- Le profil reste créé par le trigger historique. "fournisseur" est une spécialisation
-- commerciale du rôle vendeur, sans ajouter un rôle PostgreSQL qui casserait les anciennes RLS.
CREATE OR REPLACE FUNCTION public.nouveau_profil()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  r text := COALESCE(NEW.raw_user_meta_data ->> 'role', 'client');
  v_espace text;
  v_pays_code text;
  v_pays_ip text;
  parrain uuid;
BEGIN
  IF r NOT IN ('client', 'vendeur', 'livreur') THEN
    r := 'client';
  END IF;

  v_espace := CASE
    WHEN r = 'vendeur' AND NEW.raw_user_meta_data ->> 'espace_commercial' = 'fournisseur' THEN 'fournisseur'
    WHEN r = 'vendeur' THEN 'vendeur'
    ELSE NULL
  END;

  v_pays_code := UPPER(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'pays_code'), ''));
  IF v_pays_code IS NOT NULL AND v_pays_code !~ '^[A-Z]{2}$' THEN
    v_pays_code := NULL;
  END IF;

  v_pays_ip := UPPER(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'pays_ip_initial'), ''));
  IF v_pays_ip IS NOT NULL AND v_pays_ip !~ '^[A-Z]{2}$' THEN
    v_pays_ip := NULL;
  END IF;

  SELECT id INTO parrain
  FROM public.profils
  WHERE code_invitation = UPPER(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'invite'), ''));

  INSERT INTO public.profils (
    id, role, statut, nom, telephone, pays, ville, entreprise, invite_par,
    pays_code, pays_ip_initial, pays_verification_statut, espace_commercial
  )
  VALUES (
    NEW.id,
    r::public.role_utilisateur,
    'a_verifier',
    COALESCE(NEW.raw_user_meta_data ->> 'nom', ''),
    NEW.raw_user_meta_data ->> 'telephone',
    NEW.raw_user_meta_data ->> 'pays',
    NEW.raw_user_meta_data ->> 'ville',
    NEW.raw_user_meta_data ->> 'entreprise',
    parrain,
    v_pays_code,
    v_pays_ip,
    'a_verifier',
    v_espace
  );

  IF parrain IS NOT NULL THEN
    PERFORM public.notifier(
      parrain,
      'invitation',
      'Quelqu’un a rejoint grâce à vous',
      COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'nom', ''), 'Un nouveau membre')
        || ' vient de s’inscrire avec votre lien.',
      '#profil'
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- Un utilisateur peut proposer un pays, mais ne peut pas s'auto-déclarer territorialement vérifié.
CREATE OR REPLACE FUNCTION public.proteger_contexte_pays()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF NOT public.contexte_serveur() AND NOT public.est_fondateur() THEN
    NEW.pays_verification_statut := OLD.pays_verification_statut;
    NEW.pays_ip_initial := OLD.pays_ip_initial;
    NEW.espace_commercial := OLD.espace_commercial;

    IF NEW.pays_code IS DISTINCT FROM OLD.pays_code THEN
      NEW.pays_verification_statut := 'a_verifier';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS proteger_contexte_pays ON public.profils;
CREATE TRIGGER proteger_contexte_pays
BEFORE UPDATE ON public.profils
FOR EACH ROW EXECUTE FUNCTION public.proteger_contexte_pays();

-- Bucket privé pour les photos d'essai. Les membres connectés voient les produits publiés, le propriétaire voit aussi les siens.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'essai-produits',
  'essai-produits',
  false,
  20971520,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Essai upload product photo own folder" ON storage.objects;
CREATE POLICY "Essai upload product photo own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'essai-produits'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

DROP POLICY IF EXISTS "Essai delete product photo own folder" ON storage.objects;
CREATE POLICY "Essai delete product photo own folder"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'essai-produits'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

-- Rôle de démonstration isolé : un même membre peut jouer chaque rôle dans son essai.
-- Cela ne modifie jamais public.profils.role ni les permissions du marché réel.
CREATE TABLE IF NOT EXISTS public.essai_sessions (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role_actif text NOT NULL DEFAULT 'client'
    CHECK (role_actif IN ('client', 'vendeur', 'fournisseur', 'livreur')),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.essai_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Essai role owner" ON public.essai_sessions;
CREATE POLICY "Essai role owner"
ON public.essai_sessions FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

REVOKE ALL ON public.essai_sessions FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.essai_sessions TO authenticated;
REVOKE DELETE ON public.essai_sessions FROM authenticated;

-- Preuves de livraison d’essai : privées, cloisonnées par UUID du membre.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('essai-preuves', 'essai-preuves', false, 8388608, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "Essai proof upload own folder" ON storage.objects;
CREATE POLICY "Essai proof upload own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'essai-preuves' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS "Essai proof read own folder" ON storage.objects;
DROP POLICY IF EXISTS "Essai proof read participants" ON storage.objects;

DROP POLICY IF EXISTS "Essai proof delete own folder" ON storage.objects;
CREATE POLICY "Essai proof delete own folder"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'essai-preuves' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));

CREATE TABLE IF NOT EXISTS public.essai_produits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendeur_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titre text NOT NULL CHECK (char_length(titre) BETWEEN 3 AND 140),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
  categorie text NOT NULL DEFAULT 'Autre',
  prix numeric(14,2) NOT NULL CHECK (prix >= 0),
  devise text NOT NULL CHECK (devise ~ '^[A-Z]{3}$'),
  unite text NOT NULL DEFAULT 'pièce',
  stock_disponible integer CHECK (stock_disponible IS NULL OR stock_disponible >= 0),
  pays_livraison text[] NOT NULL DEFAULT '{}',
  photos text[] NOT NULL DEFAULT '{}',
  statut text NOT NULL DEFAULT 'publie' CHECK (statut IN ('publie', 'retire')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS essai_produits_statut_date_idx
  ON public.essai_produits (statut, cree_le DESC);
CREATE INDEX IF NOT EXISTS essai_produits_vendeur_idx
  ON public.essai_produits (vendeur_id, cree_le DESC);

CREATE TABLE IF NOT EXISTS public.essai_commandes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  produit_id uuid NOT NULL REFERENCES public.essai_produits(id) ON DELETE RESTRICT,
  titre_produit text NOT NULL,
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  vendeur_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  livreur_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  quantite integer NOT NULL CHECK (quantite > 0),
  prix_unitaire numeric(14,2) NOT NULL CHECK (prix_unitaire >= 0),
  montant_total numeric(14,2) NOT NULL CHECK (montant_total >= 0),
  adresse_livraison text NOT NULL CHECK (char_length(adresse_livraison) BETWEEN 5 AND 500),
  devise text NOT NULL CHECK (devise ~ '^[A-Z]{3}
    CHECK (statut IN ('nouvelle', 'acceptee', 'preparation', 'en_livraison', 'livree', 'annulee', 'refusee')),
  paiement_statut text NOT NULL DEFAULT 'simulation'
    CHECK (paiement_statut = 'simulation'),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS essai_commandes_client_idx
  ON public.essai_commandes (client_id, cree_le DESC);
CREATE INDEX IF NOT EXISTS essai_commandes_vendeur_idx
  ON public.essai_commandes (vendeur_id, cree_le DESC);
CREATE INDEX IF NOT EXISTS essai_commandes_livreur_statut_idx
  ON public.essai_commandes (livreur_id, statut, cree_le DESC);

DROP POLICY IF EXISTS "Essai proof read own folder" ON storage.objects;
DROP POLICY IF EXISTS "Essai proof read participants" ON storage.objects;
CREATE POLICY "Essai proof read participants"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'essai-preuves'
  AND EXISTS (
    SELECT 1
    FROM public.essai_commandes c
    WHERE c.id::text = (storage.foldername(name))[2]
      AND (
        c.client_id = (SELECT auth.uid())
        OR c.vendeur_id = (SELECT auth.uid())
        OR c.livreur_id = (SELECT auth.uid())
        OR public.est_fondateur()
      )
  )
);

CREATE TABLE IF NOT EXISTS public.essai_evenements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commande_id uuid NOT NULL REFERENCES public.essai_commandes(id) ON DELETE CASCADE,
  acteur_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  cree_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS essai_evenements_commande_date_idx
  ON public.essai_evenements (commande_id, cree_le);

ALTER TABLE public.essai_produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.essai_commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.essai_evenements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Essai catalogue signed in" ON public.essai_produits;
CREATE POLICY "Essai catalogue signed in"
ON public.essai_produits FOR SELECT TO authenticated
USING (statut = 'publie' OR vendeur_id = (SELECT auth.uid()) OR public.est_fondateur());

DROP POLICY IF EXISTS "Essai seller create own product" ON public.essai_produits;
CREATE POLICY "Essai seller create own product"
ON public.essai_produits FOR INSERT TO authenticated
WITH CHECK (
  vendeur_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profils p
    WHERE p.id = (SELECT auth.uid())
      AND p.statut::text <> 'suspendu'
      AND (
        p.role::text = 'vendeur'
        OR EXISTS (
          SELECT 1 FROM public.essai_sessions s
          WHERE s.owner_id = p.id AND s.role_actif IN ('vendeur', 'fournisseur')
        )
      )
  )
);

DROP POLICY IF EXISTS "Essai seller update own product" ON public.essai_produits;
CREATE POLICY "Essai seller update own product"
ON public.essai_produits FOR UPDATE TO authenticated
USING (vendeur_id = (SELECT auth.uid()))
WITH CHECK (vendeur_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Essai seller delete own product" ON public.essai_produits;
CREATE POLICY "Essai seller delete own product"
ON public.essai_produits FOR DELETE TO authenticated
USING (vendeur_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Essai read product photos authorized" ON storage.objects;
CREATE POLICY "Essai read product photos authorized"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'essai-produits'
  AND EXISTS (
    SELECT 1
    FROM public.essai_produits p
    WHERE p.id::text = (storage.foldername(name))[2]
      AND p.vendeur_id::text = (storage.foldername(name))[1]
      AND (p.statut = 'publie' OR p.vendeur_id = (SELECT auth.uid()))
  )
);

DROP POLICY IF EXISTS "Essai order participants read" ON public.essai_commandes;
CREATE POLICY "Essai order participants read"
ON public.essai_commandes FOR SELECT TO authenticated
USING (
  client_id = (SELECT auth.uid())
  OR vendeur_id = (SELECT auth.uid())
  OR livreur_id = (SELECT auth.uid())
  OR (
    livreur_id IS NULL
    AND statut = 'preparation'
    AND EXISTS (
      SELECT 1 FROM public.profils p
      WHERE p.id = (SELECT auth.uid())
        AND p.statut::text <> 'suspendu'
        AND (
          p.role::text = 'livreur'
          OR EXISTS (
            SELECT 1 FROM public.essai_sessions s
            WHERE s.owner_id = p.id AND s.role_actif = 'livreur'
          )
        )
    )
  )
  OR public.est_fondateur()
);

DROP POLICY IF EXISTS "Essai events participants read" ON public.essai_evenements;
CREATE POLICY "Essai events participants read"
ON public.essai_evenements FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.essai_commandes c
    WHERE c.id = essai_evenements.commande_id
      AND (
        c.client_id = (SELECT auth.uid())
        OR c.vendeur_id = (SELECT auth.uid())
        OR c.livreur_id = (SELECT auth.uid())
        OR public.est_fondateur()
      )
  )
);

REVOKE ALL ON public.essai_produits, public.essai_commandes, public.essai_evenements FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.essai_produits TO authenticated;
GRANT SELECT ON public.essai_commandes, public.essai_evenements TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.essai_commandes, public.essai_evenements FROM authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.essai_evenements_id_seq TO authenticated;

CREATE OR REPLACE FUNCTION public.essai_commande_creer(
  p_produit_id uuid,
  p_quantite integer,
  p_adresse_livraison text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_produit public.essai_produits%ROWTYPE;
  v_commande_id uuid;
  v_numero text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '28000';
  END IF;

  SELECT COALESCE(
    (SELECT s.role_actif FROM public.essai_sessions s WHERE s.owner_id = v_uid),
    p.role::text
  ) INTO v_role
  FROM public.profils p
  WHERE p.id = v_uid AND p.statut::text <> 'suspendu';

  IF v_role IS DISTINCT FROM 'client' THEN
    RAISE EXCEPTION 'Seul un compte acheteur peut créer une commande d’essai' USING ERRCODE = '42501';
  END IF;

  IF p_quantite IS NULL OR p_quantite < 1 OR p_quantite > 1000 THEN
    RAISE EXCEPTION 'Quantité invalide' USING ERRCODE = '22023';
  END IF;

  IF p_adresse_livraison IS NULL OR char_length(btrim(p_adresse_livraison)) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Adresse de démonstration requise (5 à 500 caractères)' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_produit
  FROM public.essai_produits p
  WHERE p.id = p_produit_id AND p.statut = 'publie'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produit d’essai introuvable' USING ERRCODE = 'P0002';
  END IF;

  -- Dans le bac à sable, le même membre peut simuler acheteur puis vendeur.
  -- Cette exception ne touche jamais les commandes réelles.
  
  IF v_produit.stock_disponible IS NOT NULL THEN
    IF v_produit.stock_disponible < p_quantite THEN
      RAISE EXCEPTION 'Stock d’essai insuffisant' USING ERRCODE = '22023';
    END IF;
    UPDATE public.essai_produits
    SET stock_disponible = stock_disponible - p_quantite,
        modifie_le = now()
    WHERE id = p_produit_id;
  END IF;

  v_commande_id := gen_random_uuid();
  v_numero := 'ESS-' || upper(substr(replace(v_commande_id::text, '-', ''), 1, 10));

  INSERT INTO public.essai_commandes (
    id, numero, produit_id, titre_produit, client_id, vendeur_id,
    quantite, prix_unitaire, montant_total, adresse_livraison, devise, statut, paiement_statut
  )
  VALUES (
    v_commande_id, v_numero, v_produit.id, v_produit.titre, v_uid, v_produit.vendeur_id,
    p_quantite, v_produit.prix, v_produit.prix * p_quantite,
    btrim(p_adresse_livraison), v_produit.devise, 'nouvelle', 'simulation'
  );

  INSERT INTO public.essai_evenements (commande_id, acteur_id, action, details)
  VALUES (
    v_commande_id, v_uid, 'commande_creee',
    jsonb_build_object('mode', 'essai', 'paiement', 'simulation', 'quantite', p_quantite)
  );

  RETURN v_commande_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.essai_commande_agir(
  p_commande_id uuid,
  p_action text,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_commande public.essai_commandes%ROWTYPE;
  v_nouveau_statut text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '28000';
  END IF;

  SELECT COALESCE(
    (SELECT s.role_actif FROM public.essai_sessions s WHERE s.owner_id = v_uid),
    p.role::text
  ) INTO v_role
  FROM public.profils p
  WHERE p.id = v_uid AND p.statut::text <> 'suspendu';

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Profil non autorisé' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_commande
  FROM public.essai_commandes c
  WHERE c.id = p_commande_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Commande d’essai introuvable' USING ERRCODE = 'P0002';
  END IF;

  CASE p_action
    WHEN 'accepter' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'nouvelle' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'acceptee';

    WHEN 'refuser' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'nouvelle' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'refusee';

    WHEN 'preparer' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'acceptee' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'preparation';

    WHEN 'prendre' THEN
      IF v_role <> 'livreur'
        OR v_commande.statut <> 'preparation'
        OR (v_commande.livreur_id IS NOT NULL AND v_commande.livreur_id <> v_uid) THEN
        RAISE EXCEPTION 'Cette livraison n’est plus disponible' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'en_livraison';

    WHEN 'livrer' THEN
      IF v_role <> 'livreur'
        OR v_commande.livreur_id <> v_uid
        OR v_commande.statut <> 'en_livraison' THEN
        RAISE EXCEPTION 'Seul le livreur affecté peut confirmer cette livraison d’essai' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'livree';

    WHEN 'annuler' THEN
      IF v_role <> 'client'
        OR v_commande.client_id <> v_uid
        OR v_commande.statut NOT IN ('nouvelle', 'acceptee') THEN
        RAISE EXCEPTION 'Annulation non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'annulee';

    WHEN 'simuler_paiement' THEN
      IF v_role <> 'client'
        OR v_commande.client_id <> v_uid
        OR v_commande.statut NOT IN ('acceptee', 'preparation', 'en_livraison', 'livree') THEN
        RAISE EXCEPTION 'Paiement de démonstration non autorisé à cette étape' USING ERRCODE = '42501';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.essai_evenements e
        WHERE e.commande_id = p_commande_id AND e.action = 'simuler_paiement'
      ) THEN
        RAISE EXCEPTION 'Le paiement de démonstration a déjà été simulé' USING ERRCODE = '23505';
      END IF;
      -- Aucun champ de paiement réel n'est modifié : paiement_statut reste 'simulation'.
      v_nouveau_statut := v_commande.statut;

    ELSE
      RAISE EXCEPTION 'Action inconnue' USING ERRCODE = '22023';
  END CASE;

  -- Si la commande est annulée ou refusée avant expédition, restituer le stock simulé.
  -- Les transitions sont verrouillées sur la ligne de commande : le stock ne peut être rendu deux fois.
  IF p_action IN ('annuler', 'refuser') THEN
    UPDATE public.essai_produits
    SET stock_disponible = stock_disponible + v_commande.quantite,
        modifie_le = now()
    WHERE id = v_commande.produit_id
      AND stock_disponible IS NOT NULL;
  END IF;

  IF v_nouveau_statut IS DISTINCT FROM v_commande.statut OR p_action = 'prendre' THEN
    UPDATE public.essai_commandes
    SET statut = v_nouveau_statut,
        livreur_id = CASE WHEN p_action = 'prendre' THEN v_uid ELSE livreur_id END,
        modifie_le = now()
    WHERE id = p_commande_id;
  END IF;

  INSERT INTO public.essai_evenements (commande_id, acteur_id, action, details)
  VALUES (
    p_commande_id,
    v_uid,
    p_action,
    jsonb_build_object(
      'statut', v_nouveau_statut,
      'note', NULLIF(left(COALESCE(p_note, ''), 240), ''),
      'mode', 'essai'
    )
  );

  RETURN v_nouveau_statut;
END;
$function$;

REVOKE ALL ON FUNCTION public.essai_commande_creer(uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.essai_commande_agir(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.essai_commande_creer(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.essai_commande_agir(uuid, text, text) TO authenticated;

COMMENT ON TABLE public.essai_sessions IS
  'Rôle temporaire du bac à sable. N’altère pas le rôle réel ni les contrôles du marché commercial.';

COMMENT ON TABLE public.essai_produits IS
  'Catalogue isolé de produits d’essai. Aucun produit d’essai n’est un produit commercial publié.';
COMMENT ON TABLE public.essai_commandes IS
  'Commandes de démonstration persistantes et suivables, avec adresse de livraison fictive. paiement_statut reste obligatoirement simulation.';
COMMENT ON TABLE public.essai_evenements IS
  'Historique des actions sur les commandes d’essai. Ne contient aucune preuve de paiement réel.';

COMMIT;
),
  statut text NOT NULL DEFAULT 'nouvelle'
    CHECK (statut IN ('nouvelle', 'acceptee', 'preparation', 'en_livraison', 'livree', 'annulee', 'refusee')),
  paiement_statut text NOT NULL DEFAULT 'simulation'
    CHECK (paiement_statut = 'simulation'),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS essai_commandes_client_idx
  ON public.essai_commandes (client_id, cree_le DESC);
CREATE INDEX IF NOT EXISTS essai_commandes_vendeur_idx
  ON public.essai_commandes (vendeur_id, cree_le DESC);
CREATE INDEX IF NOT EXISTS essai_commandes_livreur_statut_idx
  ON public.essai_commandes (livreur_id, statut, cree_le DESC);

DROP POLICY IF EXISTS "Essai proof read own folder" ON storage.objects;
DROP POLICY IF EXISTS "Essai proof read participants" ON storage.objects;
CREATE POLICY "Essai proof read participants"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'essai-preuves'
  AND EXISTS (
    SELECT 1
    FROM public.essai_commandes c
    WHERE c.id::text = (storage.foldername(name))[2]
      AND (
        c.client_id = (SELECT auth.uid())
        OR c.vendeur_id = (SELECT auth.uid())
        OR c.livreur_id = (SELECT auth.uid())
        OR public.est_fondateur()
      )
  )
);

CREATE TABLE IF NOT EXISTS public.essai_evenements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commande_id uuid NOT NULL REFERENCES public.essai_commandes(id) ON DELETE CASCADE,
  acteur_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  cree_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS essai_evenements_commande_date_idx
  ON public.essai_evenements (commande_id, cree_le);

ALTER TABLE public.essai_produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.essai_commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.essai_evenements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Essai catalogue signed in" ON public.essai_produits;
CREATE POLICY "Essai catalogue signed in"
ON public.essai_produits FOR SELECT TO authenticated
USING (statut = 'publie' OR vendeur_id = (SELECT auth.uid()) OR public.est_fondateur());

DROP POLICY IF EXISTS "Essai seller create own product" ON public.essai_produits;
CREATE POLICY "Essai seller create own product"
ON public.essai_produits FOR INSERT TO authenticated
WITH CHECK (
  vendeur_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profils p
    WHERE p.id = (SELECT auth.uid())
      AND p.statut::text <> 'suspendu'
      AND (
        p.role::text = 'vendeur'
        OR EXISTS (
          SELECT 1 FROM public.essai_sessions s
          WHERE s.owner_id = p.id AND s.role_actif IN ('vendeur', 'fournisseur')
        )
      )
  )
);

DROP POLICY IF EXISTS "Essai seller update own product" ON public.essai_produits;
CREATE POLICY "Essai seller update own product"
ON public.essai_produits FOR UPDATE TO authenticated
USING (vendeur_id = (SELECT auth.uid()))
WITH CHECK (vendeur_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Essai seller delete own product" ON public.essai_produits;
CREATE POLICY "Essai seller delete own product"
ON public.essai_produits FOR DELETE TO authenticated
USING (vendeur_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Essai read product photos authorized" ON storage.objects;
CREATE POLICY "Essai read product photos authorized"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'essai-produits'
  AND EXISTS (
    SELECT 1
    FROM public.essai_produits p
    WHERE p.id::text = (storage.foldername(name))[2]
      AND p.vendeur_id::text = (storage.foldername(name))[1]
      AND (p.statut = 'publie' OR p.vendeur_id = (SELECT auth.uid()))
  )
);

DROP POLICY IF EXISTS "Essai order participants read" ON public.essai_commandes;
CREATE POLICY "Essai order participants read"
ON public.essai_commandes FOR SELECT TO authenticated
USING (
  client_id = (SELECT auth.uid())
  OR vendeur_id = (SELECT auth.uid())
  OR livreur_id = (SELECT auth.uid())
  OR (
    livreur_id IS NULL
    AND statut = 'preparation'
    AND EXISTS (
      SELECT 1 FROM public.profils p
      WHERE p.id = (SELECT auth.uid())
        AND p.statut::text <> 'suspendu'
        AND (
          p.role::text = 'livreur'
          OR EXISTS (
            SELECT 1 FROM public.essai_sessions s
            WHERE s.owner_id = p.id AND s.role_actif = 'livreur'
          )
        )
    )
  )
  OR public.est_fondateur()
);

DROP POLICY IF EXISTS "Essai events participants read" ON public.essai_evenements;
CREATE POLICY "Essai events participants read"
ON public.essai_evenements FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.essai_commandes c
    WHERE c.id = essai_evenements.commande_id
      AND (
        c.client_id = (SELECT auth.uid())
        OR c.vendeur_id = (SELECT auth.uid())
        OR c.livreur_id = (SELECT auth.uid())
        OR public.est_fondateur()
      )
  )
);

REVOKE ALL ON public.essai_produits, public.essai_commandes, public.essai_evenements FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.essai_produits TO authenticated;
GRANT SELECT ON public.essai_commandes, public.essai_evenements TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.essai_commandes, public.essai_evenements FROM authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.essai_evenements_id_seq TO authenticated;

CREATE OR REPLACE FUNCTION public.essai_commande_creer(
  p_produit_id uuid,
  p_quantite integer,
  p_adresse_livraison text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_produit public.essai_produits%ROWTYPE;
  v_commande_id uuid;
  v_numero text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '28000';
  END IF;

  SELECT COALESCE(
    (SELECT s.role_actif FROM public.essai_sessions s WHERE s.owner_id = v_uid),
    p.role::text
  ) INTO v_role
  FROM public.profils p
  WHERE p.id = v_uid AND p.statut::text <> 'suspendu';

  IF v_role IS DISTINCT FROM 'client' THEN
    RAISE EXCEPTION 'Seul un compte acheteur peut créer une commande d’essai' USING ERRCODE = '42501';
  END IF;

  IF p_quantite IS NULL OR p_quantite < 1 OR p_quantite > 1000 THEN
    RAISE EXCEPTION 'Quantité invalide' USING ERRCODE = '22023';
  END IF;

  IF p_adresse_livraison IS NULL OR char_length(btrim(p_adresse_livraison)) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Adresse de démonstration requise (5 à 500 caractères)' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_produit
  FROM public.essai_produits p
  WHERE p.id = p_produit_id AND p.statut = 'publie'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produit d’essai introuvable' USING ERRCODE = 'P0002';
  END IF;

  -- Dans le bac à sable, le même membre peut simuler acheteur puis vendeur.
  -- Cette exception ne touche jamais les commandes réelles.
  
  IF v_produit.stock_disponible IS NOT NULL THEN
    IF v_produit.stock_disponible < p_quantite THEN
      RAISE EXCEPTION 'Stock d’essai insuffisant' USING ERRCODE = '22023';
    END IF;
    UPDATE public.essai_produits
    SET stock_disponible = stock_disponible - p_quantite,
        modifie_le = now()
    WHERE id = p_produit_id;
  END IF;

  v_commande_id := gen_random_uuid();
  v_numero := 'ESS-' || upper(substr(replace(v_commande_id::text, '-', ''), 1, 10));

  INSERT INTO public.essai_commandes (
    id, numero, produit_id, titre_produit, client_id, vendeur_id,
    quantite, prix_unitaire, montant_total, adresse_livraison, devise, statut, paiement_statut
  )
  VALUES (
    v_commande_id, v_numero, v_produit.id, v_produit.titre, v_uid, v_produit.vendeur_id,
    p_quantite, v_produit.prix, v_produit.prix * p_quantite,
    btrim(p_adresse_livraison), v_produit.devise, 'nouvelle', 'simulation'
  );

  INSERT INTO public.essai_evenements (commande_id, acteur_id, action, details)
  VALUES (
    v_commande_id, v_uid, 'commande_creee',
    jsonb_build_object('mode', 'essai', 'paiement', 'simulation', 'quantite', p_quantite)
  );

  RETURN v_commande_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.essai_commande_agir(
  p_commande_id uuid,
  p_action text,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_commande public.essai_commandes%ROWTYPE;
  v_nouveau_statut text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '28000';
  END IF;

  SELECT COALESCE(
    (SELECT s.role_actif FROM public.essai_sessions s WHERE s.owner_id = v_uid),
    p.role::text
  ) INTO v_role
  FROM public.profils p
  WHERE p.id = v_uid AND p.statut::text <> 'suspendu';

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Profil non autorisé' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_commande
  FROM public.essai_commandes c
  WHERE c.id = p_commande_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Commande d’essai introuvable' USING ERRCODE = 'P0002';
  END IF;

  CASE p_action
    WHEN 'accepter' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'nouvelle' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'acceptee';

    WHEN 'refuser' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'nouvelle' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'refusee';

    WHEN 'preparer' THEN
      IF v_role NOT IN ('vendeur', 'fournisseur') OR v_commande.vendeur_id <> v_uid OR v_commande.statut <> 'acceptee' THEN
        RAISE EXCEPTION 'Action vendeur non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'preparation';

    WHEN 'prendre' THEN
      IF v_role <> 'livreur'
        OR v_commande.statut <> 'preparation'
        OR (v_commande.livreur_id IS NOT NULL AND v_commande.livreur_id <> v_uid) THEN
        RAISE EXCEPTION 'Cette livraison n’est plus disponible' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'en_livraison';

    WHEN 'livrer' THEN
      IF v_role <> 'livreur'
        OR v_commande.livreur_id <> v_uid
        OR v_commande.statut <> 'en_livraison' THEN
        RAISE EXCEPTION 'Seul le livreur affecté peut confirmer cette livraison d’essai' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'livree';

    WHEN 'annuler' THEN
      IF v_role <> 'client'
        OR v_commande.client_id <> v_uid
        OR v_commande.statut NOT IN ('nouvelle', 'acceptee') THEN
        RAISE EXCEPTION 'Annulation non autorisée' USING ERRCODE = '42501';
      END IF;
      v_nouveau_statut := 'annulee';

    WHEN 'simuler_paiement' THEN
      IF v_role <> 'client'
        OR v_commande.client_id <> v_uid
        OR v_commande.statut NOT IN ('acceptee', 'preparation', 'en_livraison', 'livree') THEN
        RAISE EXCEPTION 'Paiement de démonstration non autorisé à cette étape' USING ERRCODE = '42501';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.essai_evenements e
        WHERE e.commande_id = p_commande_id AND e.action = 'simuler_paiement'
      ) THEN
        RAISE EXCEPTION 'Le paiement de démonstration a déjà été simulé' USING ERRCODE = '23505';
      END IF;
      -- Aucun champ de paiement réel n'est modifié : paiement_statut reste 'simulation'.
      v_nouveau_statut := v_commande.statut;

    ELSE
      RAISE EXCEPTION 'Action inconnue' USING ERRCODE = '22023';
  END CASE;

  -- Si la commande est annulée ou refusée avant expédition, restituer le stock simulé.
  -- Les transitions sont verrouillées sur la ligne de commande : le stock ne peut être rendu deux fois.
  IF p_action IN ('annuler', 'refuser') THEN
    UPDATE public.essai_produits
    SET stock_disponible = stock_disponible + v_commande.quantite,
        modifie_le = now()
    WHERE id = v_commande.produit_id
      AND stock_disponible IS NOT NULL;
  END IF;

  IF v_nouveau_statut IS DISTINCT FROM v_commande.statut OR p_action = 'prendre' THEN
    UPDATE public.essai_commandes
    SET statut = v_nouveau_statut,
        livreur_id = CASE WHEN p_action = 'prendre' THEN v_uid ELSE livreur_id END,
        modifie_le = now()
    WHERE id = p_commande_id;
  END IF;

  INSERT INTO public.essai_evenements (commande_id, acteur_id, action, details)
  VALUES (
    p_commande_id,
    v_uid,
    p_action,
    jsonb_build_object(
      'statut', v_nouveau_statut,
      'note', NULLIF(left(COALESCE(p_note, ''), 240), ''),
      'mode', 'essai'
    )
  );

  RETURN v_nouveau_statut;
END;
$function$;

REVOKE ALL ON FUNCTION public.essai_commande_creer(uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.essai_commande_agir(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.essai_commande_creer(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.essai_commande_agir(uuid, text, text) TO authenticated;

COMMENT ON TABLE public.essai_sessions IS
  'Rôle temporaire du bac à sable. N’altère pas le rôle réel ni les contrôles du marché commercial.';

COMMENT ON TABLE public.essai_produits IS
  'Catalogue isolé de produits d’essai. Aucun produit d’essai n’est un produit commercial publié.';
COMMENT ON TABLE public.essai_commandes IS
  'Commandes de démonstration persistantes et suivables, avec adresse de livraison fictive. paiement_statut reste obligatoirement simulation.';
COMMENT ON TABLE public.essai_evenements IS
  'Historique des actions sur les commandes d’essai. Ne contient aucune preuve de paiement réel.';

COMMIT;
