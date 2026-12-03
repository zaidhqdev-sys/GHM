import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const server = fs.readFileSync(path.resolve(process.cwd(), 'src/auth-issuer/server.ts'), 'utf8');
const privilegeSource = fs.readFileSync(path.resolve(process.cwd(), 'src/auth-issuer/database-privileges.ts'), 'utf8');
const qualificationSource = fs.readFileSync(path.resolve(process.cwd(), 'scripts/qualify-auth-issuer-cutover.mjs'), 'utf8');
const privilegeCutover = fs.readFileSync(path.resolve(process.cwd(), 'database/cutovers/20261112010000_authentication_issuer_privilege_cutover.sql'), 'utf8');

test('issuer verifies its exact database ACL boundary before opening the HTTP listener', () => {
  const verifierCall = server.indexOf('assertAuthIssuerDatabasePrivileges(databasePrivileges)');
  const listen = server.indexOf('server.listen(port');
  assert.ok(verifierCall >= 0 && listen > verifierCall, 'database ACL verification must precede server.listen');
  assert.match(server, /readinessCheck: async/);
  assert.match(server, /const currentPrivileges = await readAuthIssuerDatabasePrivileges\(pool\)/);
  assert.match(server, /assertAuthIssuerDatabaseIdentity\(databaseIdentity\)/, 'exact database identity must be enforced before the HTTP listener opens');
  assert.match(server, /m\.member = r\.oid/);
  assert.match(server, /member_role\.rolname <> 'ghm_db_user'/);
  assert.match(server, /m\.admin_option IS DISTINCT FROM true/);
  assert.match(server, /m\.inherit_option IS DISTINCT FROM false/);
  assert.match(server, /m\.set_option IS DISTINCT FROM false/);
  assert.match(server, /assertAuthIssuerDatabasePrivileges\(currentPrivileges\)/);
  assert.match(privilegeSource, /has_database_privilege\(session_user, current_database\(\), 'CONNECT'\)/);
  assert.match(privilegeSource, /has_database_privilege\(session_user, current_database\(\), 'CREATE'\)/);
  assert.match(privilegeSource, /has_schema_privilege\(session_user, 'ghm', 'CREATE'\)/);
  assert.match(privilegeSource, /has_table_privilege\(session_user/);
  assert.match(privilegeSource, /has_sequence_privilege\(session_user/);
  assert.match(privilegeSource, /has_function_privilege\(session_user/);
  assert.match(privilegeSource, /p\.prorettype <> 'trigger'::regtype/, 'callable-function allow-list must exclude trigger-returning functions');
  assert.match(privilegeSource, /runtime_executable_auth_functions/);
  assert.match(privilegeSource, /expected_runtime_auth_functions/);
  assert.match(privilegeSource, /ghm\.auth_lookup_external_identity/);
  assert.doesNotMatch(privilegeSource, /ghm\.auth_link_business_external_mapping/, 'business mapping mutation must not remain in runtime auth allow-list after signed gateway cutover');
  assert.match(privilegeSource, /ghm\.auth_lookup_business_external_mapping/);
  assert.match(privilegeSource, /pg_default_acl/);
});


test('issuer startup and manual cutover allow only the Render administrator as a role member', () => {
  assert.match(server, /member_role\.rolname <> 'ghm_db_user'/);
  assert.match(privilegeCutover, /m\.member = issuer_role\.oid/);
  assert.match(privilegeCutover, /member_role\.rolname <> 'ghm_db_user'/);
  assert.match(privilegeCutover, /m\.admin_option IS DISTINCT FROM true/);
  assert.match(privilegeCutover, /m\.inherit_option IS DISTINCT FROM false/);
  assert.match(privilegeCutover, /m\.set_option IS DISTINCT FROM false/);
  assert.match(privilegeCutover, /m\.roleid = issuer_role\.oid/);
});

test('issuer verifier checks every SECURITY DEFINER owner and pinned temporary-safe search_path', () => {
  assert.ok(privilegeSource.includes('unsafe_security_definer_functions'));
  assert.ok(privilegeSource.includes("pg_get_userbyid(p.proowner) IS DISTINCT FROM 'ghm_schema_owner'"));
  assert.ok(privilegeSource.includes("search_path=pg_catalog, ghm, pg_temp"));
});


test('issuer verifier permits only the exact runtime overlap and rejects other direct EXECUTE grantees', () => {
  assert.ok(privilegeSource.includes('unsafe_function_grantees'));
  assert.ok(privilegeSource.includes("acl.grantee <> 'ghm_auth_issuer'::regrole"));
  assert.ok(privilegeSource.includes("acl.grantee <> 'ghm_runtime'::regrole"));
  assert.match(privilegeSource, /acl\.grantee <> 'ghm_auth_issuer'::regrole[\s\S]{0,100}acl\.grantee <> 'ghm_runtime'::regrole/);
  assert.ok(privilegeSource.includes('runtime_executable_auth_functions'));
  assert.ok(privilegeSource.includes('expected_runtime_pre_cutover_auth_functions'));
  assert.ok(privilegeSource.includes('aclexplode(COALESCE(p.proacl'));
});


test('disposable qualification probes and cleans up unexpected issuer function grants', () => {
  assert.ok(qualificationSource.includes('TO ghm_payment_provider'));
  assert.ok(qualificationSource.includes('issuerWithUnexpectedGrant.unsafe_function_grantees'));
  assert.ok(qualificationSource.includes('issuerAclAfterDirectProbe.unsafe_function_grantees'));
});


test('issuer default ACL verifier requires the global default ACL row, not merely a schema override', () => {
  assert.match(privilegeSource, /NOT EXISTS \([\s\S]{0,240}defaclnamespace = 0[\s\S]{0,100}defaclobjtype = 'f'/);
});


test('issuer qualification restores the guarded cutover after rollback before post-cutover inventory', () => {
  const rollback = qualificationSource.indexOf('const rollbackSql = fs.readFileSync');
  const finalEnablement = qualificationSource.lastIndexOf('await restoreFinalStages.query(issuerCutoverSql)');
  const finalRetirement = qualificationSource.lastIndexOf('await restoreFinalStages.query(runtimeRetirementSql)');
  const inventoryOutput = qualificationSource.indexOf('finalDisposableState:');
  assert.ok(rollback >= 0 && finalEnablement > rollback && finalRetirement > finalEnablement && inventoryOutput > finalRetirement,
    'the disposable database must finish both staged cutover steps before CI captures the post-cutover inventory');
  assert.match(qualificationSource, /assertRuntimeDatabaseFunctionPrivileges\(finalRuntimePrivileges\)/);
  assert.match(qualificationSource, /assertAuthIssuerDatabasePrivileges\(finalIssuerPrivileges\)/);
  assert.match(qualificationSource, /final disposable state must retain only the two reviewed runtime identity lookups/);
  assert.match(qualificationSource, /stage-two rollback must restore exactly the 16-function runtime overlap state/);
  assert.match(qualificationSource, /stage-one rollback must remove all issuer function grants/);
  assert.match(qualificationSource, /stage-one rollback must restore the exact 18-function post-prerequisite baseline/);
  assert.match(qualificationSource, /const preStageOneRuntimeFunctions = await runtimePool\.query/);
  assert.match(qualificationSource, /const runtimeAfterEnablementRollback = await runtimePool\.query/);
});

test('staged SQL preserves runtime overlap during issuer enablement and guards retirement', () => {
  const enablement = fs.readFileSync(path.resolve(process.cwd(), 'database/cutovers/20261201010000_authentication_issuer_enablement.sql'), 'utf8');
  const retirement = fs.readFileSync(path.resolve(process.cwd(), 'database/cutovers/20261201020000_authentication_runtime_auth_retirement.sql'), 'utf8');
  const enablementRollback = fs.readFileSync(path.resolve(process.cwd(), 'database/cutovers/20261201030000_authentication_issuer_enablement_rollback.sql'), 'utf8');
  const retirementRollback = fs.readFileSync(path.resolve(process.cwd(), 'database/cutovers/20261201040000_authentication_runtime_auth_retirement_rollback.sql'), 'utf8');
  assert.match(enablement, /GRANT USAGE ON SCHEMA ghm TO ghm_auth_issuer/);
  assert.doesNotMatch(enablement, /REVOKE ALL ON FUNCTION ghm\.auth_create_account\([^;]+FROM PUBLIC,\s*ghm_runtime/);
  assert.match(enablement, /exact 18-function post-prerequisite baseline/);
  assert.match(enablement, /REVOKE ALL ON FUNCTION ghm\.auth_read_account_email\(bigint\) FROM PUBLIC, ghm_runtime, ghm_auth_issuer/);
  assert.match(enablement, /REVOKE ALL ON FUNCTION ghm\.auth_read_connect_identity_authority\(bigint\) FROM PUBLIC, ghm_runtime, ghm_auth_issuer/);
  assert.match(enablementRollback, /GRANT EXECUTE ON FUNCTION ghm\.auth_read_account_email\(bigint\) TO ghm_runtime/);
  assert.match(enablementRollback, /GRANT EXECUTE ON FUNCTION ghm\.auth_read_connect_identity_authority\(bigint\) TO ghm_runtime/);
  assert.match(enablementRollback, /exact 16-function runtime overlap/);
  assert.match(enablementRollback, /issuer must retain exactly ten auth function grants/);
  assert.match(retirement, /runtime_functions <> 16/);
  assert.match(retirement, /issuer_functions <> 10/);
  assert.match(retirement, /session_user IS DISTINCT FROM 'ghm_migrator'/);
  assert.match(enablementRollback, /REVOKE USAGE ON SCHEMA ghm FROM ghm_auth_issuer/);
  assert.match(retirementRollback, /GRANT EXECUTE ON FUNCTION ghm\.auth_create_account/);
  assert.match(qualificationSource, /stagedEnablementOverlap: 'passed'/);
  assert.match(qualificationSource, /stagedRuntimeRetirement: 'passed'/);
});


test('issuer ACL verifier resolves expected signatures without requiring schema USAGE', () => {
  assert.equal((privilegeSource.match(/regexp_replace\(signature/g) ?? []).length, 3);
  assert.doesNotMatch(privilegeSource, /signature::regprocedure/);
  assert.match(privilegeSource, /SELECT signature\s+FROM expected_signatures/);
});


test('pre-cutover issuer qualification explicitly removes and restores schema USAGE grants', () => {
  assert.match(qualificationSource, /REVOKE USAGE ON SCHEMA ghm FROM PUBLIC, ghm_auth_issuer/);
  assert.match(qualificationSource, /GRANT USAGE ON SCHEMA ghm TO PUBLIC/);
  assert.match(qualificationSource, /GRANT USAGE ON SCHEMA ghm TO ghm_auth_issuer/);
  assert.match(qualificationSource, /pre-cutover issuer principal must have no schema USAGE/);
});


test('issuer ACL expected signatures use PostgreSQL canonical timestamp type names', () => {
  assert.match(privilegeSource, /auth_issue_recovery\(bigint, bytea, timestamp with time zone\)/);
  assert.doesNotMatch(privilegeSource, /auth_issue_recovery\(bigint, bytea, timestamptz\)/);
});


test('issuer startup emits non-secret stage diagnostics for each database gate', () => {
  assert.ok(server.includes("runStartupCheck('database_identity'"));
  assert.ok(server.includes("runStartupCheck('database_identity_assertion'"));
  assert.ok(server.includes("runStartupCheck('database_privileges'"));
  assert.ok(server.includes("runStartupCheck('database_privilege_assertion'"));
  assert.ok(server.includes('auth_issuer_startup_check_failed'));
  assert.ok(server.includes('auth_issuer_startup_check_passed'));
});

test('pre-Stage-1 qualification models the exact 18-function production baseline before stage-two legacy grants', () => {
  const fixtureStart = qualificationSource.indexOf('const legacyAuthorityFixtures = [');
  const fixtureReset = qualificationSource.indexOf('REVOKE ALL ON FUNCTION ${fixture.signature} FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider');
  const legacyReaderGrant = qualificationSource.indexOf('GRANT EXECUTE ON FUNCTION ghm.auth_read_account_email(bigint) TO ghm_runtime');
  const preStageOne = qualificationSource.indexOf('const preStageOneRuntimeFunctions = await runtimePool.query');
  const stageOneSql = qualificationSource.indexOf('const reapplyIssuerCutoverClient = await migratorPool.connect()');
  const baseline = qualificationSource.indexOf('const baselineIssuerAcl = await readAuthIssuerDatabasePrivileges(issuerPool)');
  const stageOneOverlap = qualificationSource.indexOf('assert.equal(overlapRuntimeFunctions.rowCount, 16');
  const legacyGrant = qualificationSource.indexOf('GRANT EXECUTE ON FUNCTION ${fixture.signature} TO ghm_migrator, ghm_actor_gateway, ghm_payment_provider');
  const stageTwo = qualificationSource.indexOf('const retireRuntimeClient = await migratorPool.connect()');
  assert.ok(fixtureStart >= 0 && fixtureReset > fixtureStart && legacyReaderGrant > fixtureReset);
  assert.ok(preStageOne > legacyReaderGrant && stageOneSql > preStageOne && baseline > stageOneSql && stageOneOverlap > baseline);
  assert.ok(legacyGrant > stageOneOverlap && stageTwo > legacyGrant);
  assert.match(qualificationSource, /assertAuthIssuerDatabasePrivileges\(baselineIssuerAcl\)/);
  assert.match(qualificationSource, /unsafe_function_grantees\.length,\s*6/);
  assert.match(qualificationSource, /stage-one rollback must restore the exact 18-function post-prerequisite baseline/);
  assert.match(qualificationSource, /actorGatewayLegacyAuthAfterRetirement\.rows\[0\]\.remaining, 0/);
});

test('issuer startup emits only allow-listed non-secret privilege assertion categories', () => {
  assert.match(server, /AUTH_ISSUER_PRIVILEGE_ASSERTION_PREFIX/);
  assert.match(server, /safePrivilegeFailureCategories\(error\)/);
  assert.match(server, /failure_categories: failureCategories/);
  assert.match(server, /categories\.every\(category => allowed\.has\(category\)\)/);
  assert.doesNotMatch(server, /failure_categories:.*error\.message/);
});
