-- MANUAL STAGE 2 ROLLBACK — restores overlap while leaving issuer enabled.
-- Run only after confirming issuer is still qualified and intended to receive traffic.
BEGIN;
DO $operator_guard$
BEGIN
  IF session_user IS DISTINCT FROM 'ghm_migrator'
     OR current_user IS DISTINCT FROM 'ghm_schema_owner' THEN
    RAISE EXCEPTION 'issuer retirement rollback requires session_user=ghm_migrator and current_user=ghm_schema_owner';
  END IF;
END;
$operator_guard$;
DO $issuer_guard$
DECLARE
  issuer_functions integer;
  runtime_functions integer;
BEGIN
  IF NOT has_schema_privilege('ghm_auth_issuer', 'ghm', 'USAGE')
     OR has_schema_privilege('ghm_auth_issuer', 'ghm', 'CREATE') THEN
    RAISE EXCEPTION 'issuer must remain enabled before restoring runtime overlap';
  END IF;
  SELECT count(*) INTO issuer_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_auth_issuer',p.oid,'EXECUTE');
  IF issuer_functions <> 10 THEN
    RAISE EXCEPTION 'issuer must retain exactly ten auth function grants';
  END IF;
  SELECT count(*) INTO runtime_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE');
  IF runtime_functions <> 2 THEN
    RAISE EXCEPTION 'runtime retirement rollback requires the exact two-function final state';
  END IF;
END;
$issuer_guard$;
GRANT EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_lookup_password_by_normalized_email(text) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_set_password(bigint, text, text, text, integer, integer, integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_create_session_with_refresh(bigint, bytea) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_validate_session(bigint) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_rotate_refresh(bytea, bytea) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_revoke_by_refresh_hash(bytea, text) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_issue_recovery(bigint, bytea, timestamptz) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_redeem_recovery(bytea) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_redeem_recovery_with_count(bytea) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_lookup_quoteflow_migration_reset_enrollment(text) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer) TO ghm_runtime;
COMMIT;
