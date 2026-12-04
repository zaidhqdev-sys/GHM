-- MANUAL ROLLBACK ONLY — never place this file in database/migrations.
-- Restore only the reviewed pre-cutover ghm_runtime EXECUTE grants.
-- Keep PUBLIC, ghm_migrator and ghm_actor_gateway denied on legacy functions.
-- Reverse caller traffic first or explicitly accept the temporary legacy path.
BEGIN;
DO $capability_governance_acl_rollback_guard$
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
    IF has_function_privilege('ghm_runtime',v_oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE')
       OR has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
      RAISE EXCEPTION 'legacy capability EXECUTE state is not the reviewed post-cutover state: %',v_signature;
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
  END LOOP;
  v_oid := to_regprocedure('ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)');
  IF v_oid IS NULL OR NOT has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
    RAISE EXCEPTION 'signed capability assertion verifier missing or not executable';
  END IF;
END;
$capability_governance_acl_rollback_guard$;

GRANT EXECUTE ON FUNCTION ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer) TO ghm_runtime;
GRANT EXECUTE ON FUNCTION ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer) TO ghm_runtime;

DO $capability_governance_acl_rollback_postflight$
DECLARE v_signature text; v_oid oid;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
    'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)'
  ]::text[] LOOP
    v_oid := to_regprocedure(v_signature);
    IF v_oid IS NULL OR NOT has_function_privilege('ghm_runtime',v_oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_oid),acldefault('f',(SELECT p.proowner FROM pg_catalog.pg_proc p WHERE p.oid=v_oid)))) a WHERE a.grantee='ghm_migrator'::regrole::oid AND a.privilege_type='EXECUTE')
       OR has_function_privilege('ghm_actor_gateway',v_oid,'EXECUTE') THEN
      RAISE EXCEPTION 'legacy capability function not restored to reviewed Runtime-only state: %',v_signature;
    END IF;
  END LOOP;
END;
$capability_governance_acl_rollback_postflight$;
COMMIT;
