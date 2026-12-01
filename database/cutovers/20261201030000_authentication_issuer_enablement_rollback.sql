-- MANUAL STAGE 1 ROLLBACK — issuer must first be removed from traffic.
-- Restores the exact 18-function post-prerequisite/pre-stage-one baseline:
-- the 16-function Resource API overlap plus its two legacy account-ID readers.
BEGIN;
DO $overlap_guard$
DECLARE
  runtime_actual text[];
  runtime_expected text[];
  issuer_functions integer;
BEGIN
  SELECT ARRAY(
    SELECT p.oid::regprocedure::text
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
       AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
     ORDER BY 1
  ) INTO runtime_actual;
  SELECT ARRAY(
    SELECT to_regprocedure(signature)::regprocedure::text
      FROM unnest(ARRAY[
        'ghm.auth_create_account(text,text,text,text,text,integer,integer,integer)',
        'ghm.auth_lookup_password_by_normalized_email(text)',
        'ghm.auth_set_password(bigint,text,text,text,integer,integer,integer)',
        'ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)',
        'ghm.auth_create_session_with_refresh(bigint,bytea)',
        'ghm.auth_validate_session(bigint)',
        'ghm.auth_rotate_refresh(bytea,bytea)',
        'ghm.auth_revoke_by_refresh_hash(bytea,text)',
        'ghm.auth_issue_recovery(bigint,bytea,timestamp with time zone)',
        'ghm.auth_redeem_recovery(bytea)',
        'ghm.auth_redeem_recovery_with_count(bytea)',
        'ghm.auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)',
        'ghm.auth_lookup_quoteflow_migration_reset_enrollment(text)',
        'ghm.auth_complete_quoteflow_migration_reset(bytea,text,integer,integer,integer)',
        'ghm.auth_lookup_external_identity(text,text)',
        'ghm.auth_lookup_business_external_mapping(text,text)'
      ]::text[]) AS expected(signature)
     ORDER BY 1
  ) INTO runtime_expected;
  IF runtime_actual IS DISTINCT FROM runtime_expected THEN
    RAISE EXCEPTION 'issuer enablement rollback requires the exact 16-function runtime overlap';
  END IF;
  IF NOT has_schema_privilege('ghm_auth_issuer','ghm','USAGE')
     OR has_schema_privilege('ghm_auth_issuer','ghm','CREATE') THEN
    RAISE EXCEPTION 'issuer must be in the enabled overlap state before Stage 1 rollback';
  END IF;
  SELECT count(*) INTO issuer_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_auth_issuer',p.oid,'EXECUTE');
  IF issuer_functions <> 10 THEN
    RAISE EXCEPTION 'issuer must retain exactly ten auth function grants before Stage 1 rollback';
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
GRANT EXECUTE ON FUNCTION ghm.auth_read_account_email(bigint) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.auth_read_connect_identity_authority(bigint) TO ghm_runtime;
COMMIT;
