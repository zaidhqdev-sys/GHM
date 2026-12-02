-- MANUAL CUTOVER ONLY — do not place this file in database/migrations.
-- STAGE 1 — MANUAL ISSUER ENABLEMENT / OVERLAP ONLY.
-- Apply only after required auth functions exist, migration ledger/checksums are
-- reconciled, issuer-specific credentials and DB network/TLS are approved, and
-- the operator/backup gates are satisfied. Product routes may remain on Resource API.
-- After prerequisite migrations, the production baseline is the exact 16-function
-- runtime overlap plus two legacy account-ID readers (18 total). This stage removes
-- those two unused readers and enables the issuer, leaving the exact 16-function overlap.
-- Run stage 2 only after issuer and product-route qualification and explicit approval.
--
-- Issuer functions are SECURITY DEFINER and owned by ghm_schema_owner. The issuer
-- receives EXECUTE only; it receives no direct table/sequence privileges.
BEGIN;

DO $issuer_operator_guard$
BEGIN
  IF session_user IS DISTINCT FROM 'ghm_migrator'
     OR current_user IS DISTINCT FROM 'ghm_schema_owner' THEN
    RAISE EXCEPTION 'issuer privilege operation requires session_user=ghm_migrator and current_user=ghm_schema_owner';
  END IF;
END;
$issuer_operator_guard$;

DO $issuer_role_guard$
DECLARE
  issuer_role pg_roles%ROWTYPE;
BEGIN
  SELECT * INTO issuer_role
    FROM pg_roles
   WHERE rolname = 'ghm_auth_issuer';

  IF NOT FOUND
     OR issuer_role.rolcanlogin IS DISTINCT FROM true
     OR issuer_role.rolinherit IS DISTINCT FROM false
     OR issuer_role.rolsuper IS DISTINCT FROM false
     OR issuer_role.rolcreatedb IS DISTINCT FROM false
     OR issuer_role.rolcreaterole IS DISTINCT FROM false
     OR issuer_role.rolreplication IS DISTINCT FROM false
     OR issuer_role.rolbypassrls IS DISTINCT FROM false
     OR EXISTS (
       SELECT 1
         FROM pg_auth_members m
         JOIN pg_roles member_role ON member_role.oid = m.member
        WHERE m.member = issuer_role.oid
           OR (
              m.roleid = issuer_role.oid
              AND (
                member_role.rolname <> 'ghm_db_user'
                OR m.admin_option IS DISTINCT FROM true
                OR m.inherit_option IS DISTINCT FROM false
                OR m.set_option IS DISTINCT FROM false
              )
            )
     ) THEN
    RAISE EXCEPTION 'ghm_auth_issuer must be LOGIN NOINHERIT with no elevated attributes and only the bounded ghm_db_user administrator membership';
  END IF;
END;
$issuer_role_guard$;

DO $runtime_overlap_precondition$
DECLARE
  runtime_actual text[];
  runtime_expected text[];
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
  runtime_expected := runtime_expected || ARRAY[
    'ghm.auth_read_account_email(bigint)'::regprocedure::text,
    'ghm.auth_read_connect_identity_authority(bigint)'::regprocedure::text
  ];
  SELECT ARRAY(SELECT signature FROM unnest(runtime_expected) AS expected(signature) ORDER BY signature)
    INTO runtime_expected;
  IF runtime_actual IS DISTINCT FROM runtime_expected THEN
    RAISE EXCEPTION 'issuer enablement requires the exact 18-function post-prerequisite baseline (16-function overlap plus two legacy readers)';
  END IF;
END;
$runtime_overlap_precondition$;

REVOKE CREATE ON SCHEMA ghm FROM ghm_auth_issuer;
GRANT USAGE ON SCHEMA ghm TO ghm_auth_issuer;

-- Reset any accidental direct relation/function grants before applying the
-- reviewed issuer function allow-list.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA ghm FROM ghm_auth_issuer;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA ghm FROM ghm_auth_issuer;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA ghm FROM ghm_auth_issuer;

-- Remove PUBLIC execution from issuer lifecycle SECURITY DEFINER functions,
-- without revoking the Resource API runtime's current 16-function authority.
REVOKE ALL ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_lookup_password_by_normalized_email(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_create_session_with_refresh(bigint, bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_rotate_refresh(bytea, bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_revoke_by_refresh_hash(bytea, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_issue_recovery(bigint, bytea, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_lookup_quoteflow_migration_reset_enrollment(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer) FROM PUBLIC;

-- Legacy account-ID/admin readers are not used by the current Resource API auth
-- service or issuer API. Remove their runtime grants at stage one so the issuer
-- starts with the exact 16-function token-based overlap. Stage-one rollback
-- restores these two historical grants if the issuer must be withdrawn.
DO $legacy_issuer_revoke$
BEGIN
  IF to_regprocedure('ghm.auth_read_account_email(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_read_account_email(bigint) FROM PUBLIC, ghm_runtime, ghm_auth_issuer';
  END IF;
  IF to_regprocedure('ghm.auth_read_connect_identity_authority(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_read_connect_identity_authority(bigint) FROM PUBLIC, ghm_runtime, ghm_auth_issuer';
  END IF;
  IF to_regprocedure('ghm.auth_revoke_all_sessions_for_account(bigint,text)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION ghm.auth_revoke_all_sessions_for_account(bigint,text) FROM PUBLIC, ghm_runtime, ghm_auth_issuer';
  END IF;
END;
$legacy_issuer_revoke$;

-- Grant exactly the reviewed authentication issuer function allow-list.
GRANT EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_lookup_password_by_normalized_email(text)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_create_session_with_refresh(bigint, bytea)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_rotate_refresh(bytea, bytea)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_revoke_by_refresh_hash(bytea, text)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_issue_recovery(bigint, bytea, timestamptz)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_lookup_quoteflow_migration_reset_enrollment(text)
  TO ghm_auth_issuer;
GRANT EXECUTE ON FUNCTION ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer)
  TO ghm_auth_issuer;

-- QuoteFlow reset enrollment registration is a migration/operator action.
-- The issuer may read/complete an existing enrollment, but cannot register or
-- alter the approved migration provenance itself.
REVOKE ALL ON FUNCTION ghm.auth_register_quoteflow_migration_reset_enrollment(bigint, text, text, text, text, text)
  FROM PUBLIC, ghm_runtime, ghm_auth_issuer;

-- The Resource API runtime retains only lookup access to existing person
-- and business external-identity mappings. Connect Business provisioning now
-- executes through its signed Actor Gateway operation; this internal mapping-link
-- helper is not directly executable by ghm_runtime or other application logins.
-- The signed gateway wrapper owns the authorized provisioning transaction.

GRANT EXECUTE ON FUNCTION ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer)
  TO ghm_auth_issuer;

COMMIT;
