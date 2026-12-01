-- MANUAL STAGE 1 ROLLBACK — issuer must first be removed from traffic.
-- Preserves the Resource API's 16-function pre-cutover auth authority.
BEGIN;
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
