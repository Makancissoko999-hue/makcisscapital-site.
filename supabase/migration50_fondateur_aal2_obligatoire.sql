-- AUTH-OTP-002 — AAL2 obligatoire pour tous les accès fondateur
-- Préserve les utilisateurs, profils, rôles, statuts et facteurs MFA.
-- Un fondateur actif n'obtient aucun accès privilégié sans un jeton AAL2.

CREATE OR REPLACE FUNCTION public.est_fondateur()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profils
    WHERE id = auth.uid()
      AND role = 'fondateur'
      AND statut = 'actif'
  )
  AND COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$function$;

COMMENT ON FUNCTION public.est_fondateur() IS
  'Autorise un fondateur actif uniquement avec un jeton AAL2. Le TOTP est exigé même si aucun facteur vérifié n’est actuellement lié au compte.';
