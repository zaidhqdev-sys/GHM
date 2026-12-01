-- MANUAL STAGE 2 ONLY — Resource API auth authority retirement.
-- Requires stage 1 issuer enablement, successful issuer lifecycle qualification,
-- completed Connect and QuoteFlow route cutovers, existing-token compatibility,
-- rollback readiness, fresh restore-verified backup and explicit owner approval.
-- This file is intentionally separate from issuer enablement. Never run first.
BEGIN;
DO $operator_guard$
BEGIN
  IF session_user IS DISTINCT FROM 'ghm_migrator'
     OR current_user IS DISTINCT FROM 'ghm_schema_owner' THEN
    RAISE EXCEPTION 'issuer retirement requires session_user=ghm_migrator and current_user=ghm_schema_owner';
  END IF;
END;
$operator_guard$;
DO $precondition_guard$
DECLARE
  issuer_functions integer;
  runtime_functions integer;
BEGIN
  IF NOT has_schema_privilege('ghm_auth_issuer', 'ghm', 'USAGE')
     OR has_schema_privilege('ghm_auth_issuer', 'ghm', 'CREATE') THEN
    RAISE EXCEPTION 'issuer must have schema USAGE and no CREATE before runtime retirement';
  END IF;
  SELECT count(*) INTO issuer_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_auth_issuer',p.oid,'EXECUTE');
  IF issuer_functions <> 10 THEN
    RAISE EXCEPTION 'issuer must have exactly ten auth function grants before runtime retirement';
  END IF;
  SELECT count(*) INTO runtime_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
     AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE');
  IF runtime_functions <> 16 THEN
    RAISE EXCEPTION 'runtime must be in the exact 16-function overlap state before retirement';
  END IF;
END;
$precondition_guard$;
-- Remove the shared Resource API login's direct auth lifecycle authority.
REVOKE ALL ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_lookup_password_by_normalized_email(text)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_set_password(bigint, text, text, text, integer, integer, integer)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_create_session_with_refresh(bigint, bytea)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_validate_session(bigint)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_rotate_refresh(bytea, bytea)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_revoke_by_refresh_hash(bytea, text)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_issue_recovery(bigint, bytea, timestamptz)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_redeem_recovery(bytea)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_redeem_recovery_with_count(bytea)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_lookup_quoteflow_migration_reset_enrollment(text)
  FROM PUBLIC, ghm_runtime;
REVOKE ALL ON FUNCTION ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer)
  FROM PUBLIC, ghm_runtime;

-- Connect Business provider mapping is now an internal helper used only by the
-- signed Actor Gateway provisioning transaction; runtime and other app logins
-- must not invoke it directly.
REVOKE ALL ON FUNCTION ghm.auth_link_business_external_mapping(text, text, bigint)
  FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider;

-- Remove legacy account-ID authority readers and all-session administration
-- wrappers retained in older production schemas. They are not part of the new
-- issuer API; the issuer uses token-bound lifecycle functions and the internal
-- owner-executed revocation helper. Some historical installations may not contain
-- these signatures, so revoke conditionally without making the cutover non-portable.
DO $legacy_auth_authority_revoke$
BEGIN
  IF to_regprocedure('ghm.auth_read_account_email(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_read_account_email(bigint) FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider';
  END IF;
  IF to_regprocedure('ghm.auth_read_connect_identity_authority(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_read_connect_identity_authority(bigint) FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider';
  END IF;
  IF to_regprocedure('ghm.auth_revoke_all_sessions_for_account(bigint,text)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_revoke_all_sessions_for_account(bigint,text) FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider';
  END IF;
END;
$legacy_auth_authority_revoke$;


COMMIT;
