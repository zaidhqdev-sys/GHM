-- Complete the Business profile Runtime cutover only after the signed assertion wrapper exists.
-- This preserves the legacy Runtime caller through the five-migration supplier cutover prefix.
BEGIN;

DO $cutover_guard$
DECLARE
  v_signature regprocedure := to_regprocedure(
    'ghm.gateway_update_business_profile(bigint,bigint,uuid,text,bigint,jsonb)'
  );
BEGIN
  IF v_signature IS NULL THEN
    RAISE EXCEPTION 'Signed Business profile gateway replacement is not installed';
  END IF;
  IF NOT has_function_privilege(
    'ghm_actor_gateway',
    v_signature,
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Actor Gateway cannot execute the signed Business profile replacement';
  END IF;
END;
$cutover_guard$;

REVOKE ALL ON FUNCTION ghm.update_business_profile(bigint,bigint,jsonb)
  FROM PUBLIC, ghm_runtime;

COMMENT ON FUNCTION ghm.update_business_profile(bigint,bigint,jsonb) IS
  'Legacy Business profile RPC retained for trusted schema-owner delegation only; Runtime execution is revoked after the signed Actor Gateway replacement is installed.';

COMMIT;
