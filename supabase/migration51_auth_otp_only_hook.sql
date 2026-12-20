-- AUTH-OTP-003 — Refuser les méthodes de connexion legacy côté Auth
-- Cette fonction est inactive tant que le hook Custom Access Token n'est pas activé dans le Dashboard.
-- Elle n'altère ni les utilisateurs ni leurs mots de passe existants.

CREATE OR REPLACE FUNCTION public.makciss_access_token_otp_only(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_method text := event ->> 'authentication_method';
  v_amr jsonb;
  v_has_otp boolean := false;
  v_has_legacy boolean := false;
BEGIN
  v_amr := CASE
    WHEN pg_catalog.jsonb_typeof(event #> '{claims,amr}') = 'array'
      THEN event #> '{claims,amr}'
    ELSE '[]'::jsonb
  END;

  SELECT
    EXISTS (
      SELECT 1
      FROM pg_catalog.jsonb_array_elements(v_amr) AS a(item)
      WHERE a.item ->> 'method' IN ('otp', 'email/signup')
    ),
    EXISTS (
      SELECT 1
      FROM pg_catalog.jsonb_array_elements(v_amr) AS a(item)
      WHERE a.item ->> 'method' IN ('password', 'magiclink', 'recovery')
    )
  INTO v_has_otp, v_has_legacy;

  -- Premier facteur : OTP e-mail ou OTP SMS.
  IF v_method IN ('otp', 'email/signup') AND NOT v_has_legacy THEN
    RETURN event;
  END IF;

  -- TOTP après OTP, renouvellement ou modification d'e-mail issue d'une session OTP.
  IF v_method IN ('totp', 'email_change', 'token_refresh')
     AND v_has_otp
     AND NOT v_has_legacy THEN
    RETURN event;
  END IF;

  -- Tout autre chemin est refusé : mot de passe, lien magique, récupération,
  -- OAuth non prévu et méthodes non reconnues.
  RETURN pg_catalog.jsonb_build_object(
    'error',
    pg_catalog.jsonb_build_object(
      'http_code', 403,
      'message', 'Connexion non autorisée. Utilisez un code OTP MAKCISS CAPITAL.'
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.makciss_access_token_otp_only(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.makciss_access_token_otp_only(jsonb)
  TO supabase_auth_admin;

COMMENT ON FUNCTION public.makciss_access_token_otp_only(jsonb) IS
  'Hook Custom Access Token : autorise OTP e-mail/SMS, TOTP suivant OTP et renouvellements issus d''une session OTP ; refuse password, magiclink, recovery et méthodes non reconnues. À activer uniquement après configuration et recette des modèles OTP.';
