-- MANUAL STAGE 1 ROLLBACK — issuer must first be removed from traffic.
-- Preserves the Resource API's 16-function pre-cutover auth authority.
BEGIN;
DO $overlap_guard$
DECLARE
  runtime_functions integer;
BEGIN
  SELECT count(*) INTO runtime_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE');
  IF runtime_functions <> 16 THEN
    RAISE EXCEPTION 'issuer enablement rollback requires runtime overlap to remain at 16 functions';
  END IF;
END;
$overlap_guard$;
DO $operator_guard$
BEGIN
  IF session_user IS DISTINCT FROM 'ghm_migrator'
     OR current_user IS DISTINCT FROM 'ghm_schema_owner' THEN
    RAISE EXCEPTION 'issuer enablement rollback requires session_user=ghm_migrator and current_user=ghm_schema_owner';
  END IF;
END;
$operator_guard$;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA ghm FROM ghm_auth_issuer;
REVOKE USAGE ON SCHEMA ghm FROM ghm_auth_issuer;
COMMIT;
