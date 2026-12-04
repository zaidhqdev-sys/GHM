-- MANUAL CUTOVER ONLY — never place this file in database/migrations.
-- Capability governance Runtime grants remain until this separately approved cutover.
-- Requires the signed capability wrappers from 20261110250000 and assertion binding
-- from 20261111020000, deployed/qualified Resource API and Actor Gateway callers,
-- a fresh verified recovery point, and explicit database/release-owner approval.
BEGIN;
DO $capability_governance_acl_guard$
DECLARE
  v_signature text;
  v_oid oid;
  v_owner oid;
  v_security_definer boolean;
  v_settings text[];
  v_public_execute boolean;
BEGIN
  IF session_user IS DISTINCT FROM 'ghm_migrator' OR current_user IS DISTINCT FROM 'ghm_schema_owner' THEN
    RAISE EXCEPTION 'capability governance ACL operation requires session_user=ghm_migrator and current_user=ghm_schema_owner';
  END IF;

  FOREACH v_signature IN ARRAY ARRAY[
    'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
    'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)'
  ]::text[] LOOP
    v_oid := to_regprocedure(v_signature);
    IF v_oid IS NULL THEN RAISE EXCEPTION 'required legacy capability function is missing: %',v_signature; END IF;
    SELECT p.proowner,p.prosecdef,p.proconfig INTO v_owner,v_security_definer,v_settings
      FROM pg_catalog.pg_proc p WHERE p.oid=v_oid;
    IF v_owner IS DISTINCT FROM ('ghm_schema_owner'::regrole::oid)
       OR v_security_definer IS DISTINCT FROM true
       OR NOT (COALESCE(v_settings,ARRAY[]::text[]) && ARRAY['search_path=pg_catalog, ghm','search_path=pg_catalog, ghm, pg_temp']::text[]) THEN
      RAISE EXCEPTION 'legacy capability function owner/security/search_path mismatch: %',v_signature USING DETAIL = pg_catalog.format('owner_oid=%s schema_owner_oid=%s security_definer=%s settings=%s',v_owner,'ghm_schema_owner'::regrole::oid,v_security_definer,v_settings);
    END IF;
    SELECT EXISTS(
      SELECT 1 FROM pg_catalog.aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) a
       WHERE p.oid=v_oid AND a.grantee=0 AND a.privilege_type='EXECUTE'
    ) INTO v_public_execute FROM pg_catalog.pg_proc p WHERE p.oid=v_oid;
    IF v_public_execute THEN RAISE EXCEPTION 'PUBLIC EXECUTE must not be present: %',v_signature; END IF;
    IF NOT has_function_privilege('ghm_runtime',v_oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE')
       OR has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
      RAISE EXCEPTION 'legacy capability EXECUTE state is not the reviewed pre-cutover state: %',v_signature
        USING DETAIL = pg_catalog.format(
          'runtime_execute=%s migrator_direct_acl=%s actor_gateway_execute=%s',
          has_function_privilege('ghm_runtime',v_oid,'EXECUTE'),
          EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE'),
          has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE')
        );
    END IF;
  END LOOP;

  FOREACH v_signature IN ARRAY ARRAY[
    'ghm.gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_update_capability_draft(bigint,bigint,uuid,text,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,uuid,text,uuid,integer)'
  ]::text[] LOOP
    v_oid := to_regprocedure(v_signature);
    IF v_oid IS NULL OR NOT has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
      RAISE EXCEPTION 'signed Actor Gateway capability wrapper missing or not executable: %',v_signature;
    END IF;
    IF has_function_privilege('ghm_runtime',v_oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE') THEN
      RAISE EXCEPTION 'Gateway capability wrapper is executable by an unapproved principal: %',v_signature;
    END IF;
  END LOOP;

  v_oid := to_regprocedure('ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)');
  IF v_oid IS NULL OR NOT has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
    RAISE EXCEPTION 'signed capability assertion verifier missing or not executable';
  END IF;
END;
$capability_governance_acl_guard$;

REVOKE ALL ON FUNCTION ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer) FROM PUBLIC,ghm_runtime,ghm_migrator,ghm_actor_gateway;
REVOKE ALL ON FUNCTION ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer) FROM PUBLIC,ghm_runtime,ghm_migrator,ghm_actor_gateway;
REVOKE ALL ON FUNCTION ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer) FROM PUBLIC,ghm_runtime,ghm_migrator,ghm_actor_gateway;

DO $capability_governance_acl_postflight$
DECLARE v_signature text; v_oid oid;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
    'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)'
  ]::text[] LOOP
    v_oid := to_regprocedure(v_signature);
    IF v_oid IS NULL OR has_function_privilege('ghm_runtime',v_oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE')
       OR has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
      RAISE EXCEPTION 'legacy capability function remains executable after cutover: %',v_signature;
    END IF;
  END LOOP;
END;
$capability_governance_acl_postflight$;
COMMIT;
