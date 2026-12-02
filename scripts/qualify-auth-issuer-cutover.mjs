import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, generateKeyPairSync } from 'node:crypto';
import { Pool } from 'pg';
import { createAccessJwtService } from '../dist/auth/foundation/access-jwt.js';
import { loadEs256Keys } from '../dist/auth/foundation/es256-keys.js';
import { PostgresAuthPersistence } from '../dist/auth/foundation/persistence.js';
import { createArgon2idPasswordHasher } from '../dist/auth/foundation/password.js';
import { createGhmAuthService } from '../dist/auth/ghm-auth-service.js';
import { assertAuthIssuerDatabasePrivileges, readAuthIssuerDatabasePrivileges } from '../dist/auth-issuer/database-privileges.js';
import actorGatewayDatabasePrivileges from '../dist/actor-gateway/database-privileges.js';
import { assertRuntimeDatabaseFunctionPrivileges, readRuntimeDatabaseFunctionPrivileges } from '../dist/db/runtime-database-privileges.js';

const issuerUrl = process.env.GHM_AUTH_ISSUER_DATABASE_URL?.trim();
const runtimeUrl = process.env.GHM_RUNTIME_DATABASE_URL?.trim();
const migratorUrl = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
const actorGatewayUrl = process.env.GHM_ACTOR_GATEWAY_DATABASE_URL?.trim();
const expectedDatabase = process.env.GHM_QUALIFICATION_DATABASE_NAME;
if (!issuerUrl || !runtimeUrl || !migratorUrl || !actorGatewayUrl) throw new Error('Issuer, runtime, Actor Gateway and migrator qualification URLs are required');
if (expectedDatabase !== 'ghm_disposable_test') {
  throw new Error('Auth issuer cutover qualification is restricted to ghm_disposable_test');
}
for (const [label, value] of [['issuer', issuerUrl], ['runtime', runtimeUrl], ['Actor Gateway', actorGatewayUrl], ['migrator', migratorUrl]]) {
  const parsed = new URL(value);
  if (!['localhost', '127.0.0.1'].includes(parsed.hostname) || parsed.pathname !== '/ghm_disposable_test') {
    throw new Error(`Auth issuer qualification ${label} URL must target local ghm_disposable_test`);
  }
}

const issuerPool = new Pool({ connectionString: issuerUrl, ssl: false, max: 2, connectionTimeoutMillis: 5_000 });
const runtimePool = new Pool({ connectionString: runtimeUrl, ssl: false, max: 1, connectionTimeoutMillis: 5_000 });
const migratorPool = new Pool({ connectionString: migratorUrl, ssl: false, max: 1, connectionTimeoutMillis: 5_000 });
const actorGatewayPool = new Pool({ connectionString: actorGatewayUrl, ssl: false, max: 1, connectionTimeoutMillis: 5_000 });

const issuerOnlyFunctionNames = [
  'auth_create_account',
  'auth_lookup_password_by_normalized_email',
  'auth_rehash_password_if_unchanged',
  'auth_create_session_with_refresh',
  'auth_rotate_refresh',
  'auth_revoke_by_refresh_hash',
  'auth_issue_recovery',
  'auth_reset_password_with_recovery',
  'auth_lookup_quoteflow_migration_reset_enrollment',
  'auth_complete_quoteflow_migration_reset',
].sort();

const expectPermissionDenied = async (sql, values = []) => {
  await assert.rejects(
    () => runtimePool.query(sql, values),
    (error) => error && error.code === '42501',
    `expected ghm_runtime to be denied: ${sql}`,
  );
};

try {
  // Rehearse legacy production-only auth authority wrappers that are absent from
  // the current disposable migration chain. Seed them with broad grants, then
  // reapply the guarded cutover to prove it removes those historical grants.
  const legacyAuthorityFixtures = [
    {
      signature: 'ghm.auth_read_account_email(bigint)',
      createSql: `CREATE FUNCTION ghm.auth_read_account_email(p_account_id bigint)
        RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
        SET search_path = pg_catalog, ghm, pg_temp AS 'SELECT NULL::text'`,
    },
    {
      signature: 'ghm.auth_read_connect_identity_authority(bigint)',
      createSql: `CREATE FUNCTION ghm.auth_read_connect_identity_authority(p_account_id bigint)
        RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
        SET search_path = pg_catalog, ghm, pg_temp AS 'SELECT NULL::jsonb'`,
    },
    {
      signature: 'ghm.auth_revoke_all_sessions_for_account(bigint,text)',
      createSql: `CREATE FUNCTION ghm.auth_revoke_all_sessions_for_account(p_account_id bigint, p_reason text DEFAULT 'password_recovery')
        RETURNS integer LANGUAGE sql SECURITY DEFINER
        SET search_path = pg_catalog, ghm, pg_temp AS 'SELECT 0'`,
    },
  ];
  const createdLegacyAuthorityFixtures = [];
  const legacyFixtureClient = await migratorPool.connect();
  try {
    await legacyFixtureClient.query('BEGIN');
    await legacyFixtureClient.query('SET LOCAL ROLE ghm_schema_owner');
    for (const fixture of legacyAuthorityFixtures) {
      const exists = await legacyFixtureClient.query(
        'SELECT to_regprocedure($1) IS NOT NULL AS exists',
        [fixture.signature],
      );
      if (!exists.rows[0].exists) {
        await legacyFixtureClient.query(fixture.createSql);
        createdLegacyAuthorityFixtures.push(fixture.signature);
      }
      await legacyFixtureClient.query(
        `REVOKE ALL ON FUNCTION ${fixture.signature} FROM PUBLIC, ghm_runtime, ghm_migrator, ghm_actor_gateway, ghm_auth_issuer, ghm_payment_provider`,
      );
    }
    // Model the live post-prerequisite/pre-Stage-1 production baseline: the
    // two historical account-ID readers still have runtime EXECUTE at this point.
    await legacyFixtureClient.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_read_account_email(bigint) TO ghm_runtime',
    );
    await legacyFixtureClient.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_read_connect_identity_authority(bigint) TO ghm_runtime',
    );
    await legacyFixtureClient.query('COMMIT');
  } catch (error) {
    await legacyFixtureClient.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    legacyFixtureClient.release();
  }

  // Explicitly construct the pre-cutover schema ACL on this disposable database.
  // The migration chain may leave PUBLIC or a direct issuer grant in place, so
  // capture those sources, remove them temporarily, and restore them afterward.
  const schemaAclClient = await migratorPool.connect();
  let originalSchemaAcl;
  try {
    const acl = await schemaAclClient.query(`
      SELECT
        EXISTS (
          SELECT 1
            FROM pg_namespace n
            CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) privilege
           WHERE n.nspname = 'ghm'
             AND privilege.grantee = 0
             AND privilege.privilege_type = 'USAGE'
        ) AS public_schema_usage,
        EXISTS (
          SELECT 1
            FROM pg_namespace n
            CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) privilege
           WHERE n.nspname = 'ghm'
             AND privilege.grantee = 'ghm_auth_issuer'::regrole
             AND privilege.privilege_type = 'USAGE'
        ) AS issuer_schema_usage
    `);
    originalSchemaAcl = acl.rows[0];
    await schemaAclClient.query('BEGIN');
    await schemaAclClient.query('SET LOCAL ROLE ghm_schema_owner');
    await schemaAclClient.query('REVOKE USAGE ON SCHEMA ghm FROM PUBLIC, ghm_auth_issuer');
    await schemaAclClient.query('COMMIT');
  } catch (error) {
    await schemaAclClient.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    schemaAclClient.release();
  }

  try {
    const preCutoverIssuerAcl = await readAuthIssuerDatabasePrivileges(issuerPool);
    assert.equal(
      preCutoverIssuerAcl.schema_usage,
      false,
      `pre-cutover issuer principal must have no schema USAGE after explicit disposable ACL isolation; original ACL=${JSON.stringify(originalSchemaAcl)}`,
    );
    assert.throws(
      () => assertAuthIssuerDatabasePrivileges(preCutoverIssuerAcl),
      /schema_usage_missing/,
      'pre-cutover verifier must report the missing schema privilege without a PostgreSQL permission error',
    );
  } finally {
    const restoreSchemaAclClient = await migratorPool.connect();
    try {
      await restoreSchemaAclClient.query('BEGIN');
      await restoreSchemaAclClient.query('SET LOCAL ROLE ghm_schema_owner');
      if (originalSchemaAcl?.public_schema_usage) {
        await restoreSchemaAclClient.query('GRANT USAGE ON SCHEMA ghm TO PUBLIC');
      }
      if (originalSchemaAcl?.issuer_schema_usage) {
        await restoreSchemaAclClient.query('GRANT USAGE ON SCHEMA ghm TO ghm_auth_issuer');
      }
      await restoreSchemaAclClient.query('COMMIT');
    } catch (error) {
      await restoreSchemaAclClient.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      restoreSchemaAclClient.release();
    }
  }

  const issuerCutoverSql = fs.readFileSync(path.resolve(
    process.cwd(),
    'database/cutovers/20261201010000_authentication_issuer_enablement.sql',
  ), 'utf8');
  const runtimeRetirementSql = fs.readFileSync(path.resolve(
    process.cwd(),
    'database/cutovers/20261201020000_authentication_runtime_auth_retirement.sql',
  ), 'utf8');
  const runtimeRetirementRollbackSql = fs.readFileSync(path.resolve(
    process.cwd(),
    'database/cutovers/20261201040000_authentication_runtime_auth_retirement_rollback.sql',
  ), 'utf8');
  const issuerEnablementRollbackSql = fs.readFileSync(path.resolve(
    process.cwd(),
    'database/cutovers/20261201030000_authentication_issuer_enablement_rollback.sql',
  ), 'utf8');
  const preStageOneRuntimeFunctions = await runtimePool.query(`
    WITH expected(signature) AS (
      SELECT unnest(ARRAY[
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
        'ghm.auth_lookup_business_external_mapping(text,text)',
        'ghm.auth_read_account_email(bigint)',
        'ghm.auth_read_connect_identity_authority(bigint)'
      ]::text[])
    )
    SELECT
      ARRAY(
        SELECT p.oid::regprocedure::text
          FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
         WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
           AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
         ORDER BY 1
      ) AS actual,
      ARRAY(SELECT signature::regprocedure::text FROM expected ORDER BY 1) AS expected
  `);
  assert.deepEqual(
    preStageOneRuntimeFunctions.rows[0].actual,
    preStageOneRuntimeFunctions.rows[0].expected,
    'post-prerequisite pre-Stage-1 baseline must contain exactly the 16 overlap functions plus two legacy readers',
  );

  const reapplyIssuerCutoverClient = await migratorPool.connect();
  try {
    await reapplyIssuerCutoverClient.query('SET ROLE ghm_schema_owner');
    await reapplyIssuerCutoverClient.query(issuerCutoverSql);
  } finally {
    await reapplyIssuerCutoverClient.query('RESET ROLE');
    reapplyIssuerCutoverClient.release();
  }

  // Verify future functions created by the schema owner do not inherit
  // PostgreSQL's default PUBLIC EXECUTE privilege. This probe is disposable-only.
  const defaultPrivilegeClient = await migratorPool.connect();
  try {
    await defaultPrivilegeClient.query('BEGIN');
    await defaultPrivilegeClient.query('SET LOCAL ROLE ghm_schema_owner');
    await defaultPrivilegeClient.query(`
      CREATE FUNCTION ghm.auth_issuer_default_privilege_qualification()
      RETURNS integer
      LANGUAGE sql
      AS 'SELECT 1'
    `);
    const defaultAcl = await defaultPrivilegeClient.query(`
      SELECT
        pg_get_userbyid(p.proowner) AS function_owner,
        p.proacl::text AS function_acl,
        (SELECT d.defaclacl::text
           FROM pg_default_acl d
          WHERE d.defaclrole = p.proowner
            AND d.defaclnamespace = 0
            AND d.defaclobjtype = 'f') AS global_function_default_acl,
        EXISTS (
          SELECT 1
            FROM pg_proc p2
            CROSS JOIN LATERAL aclexplode(COALESCE(p2.proacl, acldefault('f', p2.proowner))) acl
           WHERE p2.oid = p.oid
             AND acl.grantee = 0
             AND acl.privilege_type = 'EXECUTE'
        ) AS public_execute,
        has_function_privilege('ghm_runtime', p.oid, 'EXECUTE') AS runtime_execute,
        has_function_privilege('ghm_auth_issuer', p.oid, 'EXECUTE') AS issuer_execute
      FROM pg_proc p
     WHERE p.oid = 'ghm.auth_issuer_default_privilege_qualification()'::regprocedure
    `);
    assert.deepEqual({
      public_execute: defaultAcl.rows[0].public_execute,
      runtime_execute: defaultAcl.rows[0].runtime_execute,
      issuer_execute: defaultAcl.rows[0].issuer_execute,
    }, {
      public_execute: false,
      runtime_execute: false,
      issuer_execute: false,
    }, `new schema-owner functions must receive no implicit PUBLIC/runtime/issuer EXECUTE grants; ACL diagnostic=${JSON.stringify(defaultAcl.rows[0])}`);
    await defaultPrivilegeClient.query('DROP FUNCTION ghm.auth_issuer_default_privilege_qualification()');
    await defaultPrivilegeClient.query('COMMIT');
  } catch (error) {
    await defaultPrivilegeClient.query('ROLLBACK');
    throw error;
  } finally {
    defaultPrivilegeClient.release();
  }

  // Prove both startup verifiers detect a schema-scoped default EXECUTE grant
  // to an unexpected non-owner role, not just PUBLIC or known application roles.
  const baselineIssuerAcl = await readAuthIssuerDatabasePrivileges(issuerPool);
  const baselineActorAcl = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assertAuthIssuerDatabasePrivileges(baselineIssuerAcl);
  try {
    actorGatewayDatabasePrivileges.assertActorGatewayDatabasePrivileges(baselineActorAcl, 'full');
  } catch (error) {
    const actorGatewayIdentity = await actorGatewayPool.query(
      'SELECT session_user, current_user, current_database() AS database_name',
    );
    throw new Error(
      `Actor Gateway disposable ACL baseline mismatch: ${error instanceof Error ? error.message : String(error)}; identity=${JSON.stringify(actorGatewayIdentity.rows[0])}; actual=${JSON.stringify(baselineActorAcl.executable_functions)}; expected=${JSON.stringify(baselineActorAcl.expected_functions)}`,
      { cause: error },
    );
  }
  assert.equal(baselineIssuerAcl.unsafe_function_defaults, false, 'issuer default function ACL baseline must be safe');
  assert.equal(baselineActorAcl.unsafe_function_defaults, false, 'Actor Gateway default function ACL baseline must be safe');
  assert.deepEqual(baselineIssuerAcl.unsafe_security_definer_functions, [], 'every GHM SECURITY DEFINER function must be schema-owner-owned with the pinned pg_temp-last search_path');
  assert.deepEqual(baselineActorAcl.unsafe_security_definer_functions, [], 'Actor Gateway verifier must reject unsafe GHM SECURITY DEFINER ownership or search_path');
  assert.deepEqual(baselineIssuerAcl.public_executable_security_definer_functions, [], 'PUBLIC must not execute any GHM SECURITY DEFINER function before Stage 1');
  assert.deepEqual(baselineIssuerAcl.unsafe_function_grantees, [], 'issuer-only functions may be executable by ghm_runtime only within the separately asserted issuer function boundary; all other non-owner grantees are rejected');
  assert.deepEqual(baselineActorAcl.unsafe_function_grantees, [], 'Actor Gateway functions must not be executable by any non-owner principal except ghm_actor_gateway');


  const schemaDefaultAclProbe = await migratorPool.connect();
  let schemaDefaultAclProbeInstalled = false;
  try {
    await schemaDefaultAclProbe.query('BEGIN');
    await schemaDefaultAclProbe.query('SET LOCAL ROLE ghm_schema_owner');
    await schemaDefaultAclProbe.query(
      'ALTER DEFAULT PRIVILEGES FOR ROLE ghm_schema_owner IN SCHEMA ghm GRANT EXECUTE ON FUNCTIONS TO postgres',
    );
    await schemaDefaultAclProbe.query('COMMIT');
    schemaDefaultAclProbeInstalled = true;

    const [issuerWithUnexpectedDefault, actorWithUnexpectedDefault] = await Promise.all([
      readAuthIssuerDatabasePrivileges(issuerPool),
      actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool),
    ]);
    assert.equal(
      issuerWithUnexpectedDefault.unsafe_function_defaults,
      true,
      'issuer startup ACL verifier must reject schema-scoped EXECUTE defaults granted to an unexpected role',
    );
    assert.equal(
      actorWithUnexpectedDefault.unsafe_function_defaults,
      true,
      'Actor Gateway startup ACL verifier must reject schema-scoped EXECUTE defaults granted to an unexpected role',
    );
  } finally {
    if (schemaDefaultAclProbeInstalled) {
      await schemaDefaultAclProbe.query('BEGIN');
      await schemaDefaultAclProbe.query('SET LOCAL ROLE ghm_schema_owner');
      await schemaDefaultAclProbe.query(
        'ALTER DEFAULT PRIVILEGES FOR ROLE ghm_schema_owner IN SCHEMA ghm REVOKE EXECUTE ON FUNCTIONS FROM postgres',
      );
      await schemaDefaultAclProbe.query('COMMIT');
    } else {
      await schemaDefaultAclProbe.query('ROLLBACK').catch(() => undefined);
    }
    schemaDefaultAclProbe.release();
  }

  const issuerAclAfterProbe = await readAuthIssuerDatabasePrivileges(issuerPool);
  const actorAclAfterProbe = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assert.equal(issuerAclAfterProbe.unsafe_function_defaults, false, 'issuer default ACL must return to its safe baseline after probe cleanup');
  assert.equal(actorAclAfterProbe.unsafe_function_defaults, false, 'Actor Gateway default ACL must return to its safe baseline after probe cleanup');
  assert.deepEqual(issuerAclAfterProbe.unsafe_security_definer_functions, [], 'issuer post-probe SECURITY DEFINER audit must remain clean');
  assert.deepEqual(actorAclAfterProbe.unsafe_security_definer_functions, [], 'Actor Gateway post-probe SECURITY DEFINER audit must remain clean');

  // PUBLIC must never execute any SECURITY DEFINER function, including
  // functions outside either service's own callable allow-list.
  const publicDefinerProbe = await migratorPool.connect();
  let publicDefinerProbeInstalled = false;
  try {
    await publicDefinerProbe.query('BEGIN');
    await publicDefinerProbe.query('SET LOCAL ROLE ghm_schema_owner');
    await publicDefinerProbe.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) TO PUBLIC',
    );
    await publicDefinerProbe.query(
      'GRANT EXECUTE ON FUNCTION ghm.gateway_provision_connect_business(bigint, bigint, uuid, text, text, text, text, text) TO PUBLIC',
    );
    await publicDefinerProbe.query('COMMIT');
    publicDefinerProbeInstalled = true;

    const [issuerPublicDefiner, actorPublicDefiner] = await Promise.all([
      readAuthIssuerDatabasePrivileges(issuerPool),
      actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool),
    ]);
    assert.deepEqual(
      issuerPublicDefiner.public_executable_security_definer_functions,
      [
        'ghm.auth_create_account(text,text,text,text,text,integer,integer,integer)',
        'ghm.gateway_provision_connect_business(bigint,bigint,uuid,text,text,text,text,text)',
      ].sort(),
      'issuer verifier must report PUBLIC execution across every GHM SECURITY DEFINER function',
    );
    assert.deepEqual(
      actorPublicDefiner.public_executable_security_definer_functions,
      [
        'ghm.auth_create_account(text,text,text,text,text,integer,integer,integer)',
        'ghm.gateway_provision_connect_business(bigint,bigint,uuid,text,text,text,text,text)',
      ].sort(),
      'Actor Gateway verifier must report PUBLIC execution across every GHM SECURITY DEFINER function',
    );
  } finally {
    if (publicDefinerProbeInstalled) {
      await publicDefinerProbe.query('BEGIN');
      await publicDefinerProbe.query('SET LOCAL ROLE ghm_schema_owner');
      await publicDefinerProbe.query(
        'REVOKE EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) FROM PUBLIC',
      );
      await publicDefinerProbe.query(
        'REVOKE EXECUTE ON FUNCTION ghm.gateway_provision_connect_business(bigint, bigint, uuid, text, text, text, text, text) FROM PUBLIC',
      );
      await publicDefinerProbe.query('COMMIT');
    } else {
      await publicDefinerProbe.query('ROLLBACK').catch(() => undefined);
    }
    publicDefinerProbe.release();
  }

  const issuerAfterPublicProbe = await readAuthIssuerDatabasePrivileges(issuerPool);
  const actorAfterPublicProbe = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assert.deepEqual(issuerAfterPublicProbe.public_executable_security_definer_functions, [], 'issuer PUBLIC definer probe must be fully cleaned up');
  assert.deepEqual(actorAfterPublicProbe.public_executable_security_definer_functions, [], 'Actor Gateway PUBLIC definer probe must be fully cleaned up');

  // Prove both verifiers detect direct EXECUTE grants to a non-allowlisted
  // application role, not merely PUBLIC and ghm_runtime.
  const directAclProbe = await migratorPool.connect();
  let directAclProbeInstalled = false;
  try {
    await directAclProbe.query('BEGIN');
    await directAclProbe.query('SET LOCAL ROLE ghm_schema_owner');
    await directAclProbe.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) TO ghm_payment_provider',
    );
    await directAclProbe.query(
      'GRANT EXECUTE ON FUNCTION ghm.gateway_provision_connect_business(bigint, bigint, uuid, text, text, text, text, text) TO ghm_payment_provider',
    );
    await directAclProbe.query('COMMIT');
    directAclProbeInstalled = true;

    const [issuerWithUnexpectedGrant, actorWithUnexpectedGrant] = await Promise.all([
      readAuthIssuerDatabasePrivileges(issuerPool),
      actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool),
    ]);
    assert.ok(
      issuerWithUnexpectedGrant.unsafe_function_grantees.includes('ghm.auth_create_account(text,text,text,text,text,integer,integer,integer)'),
      'issuer verifier must report a direct grant to the non-allowlisted payment-provider principal',
    );
    assert.ok(
      actorWithUnexpectedGrant.unsafe_function_grantees.includes('ghm.gateway_provision_connect_business(bigint,bigint,uuid,text,text,text,text,text)'),
      'Actor Gateway verifier must report a direct grant to the non-allowlisted payment-provider principal',
    );
  } finally {
    if (directAclProbeInstalled) {
      await directAclProbe.query('BEGIN');
      await directAclProbe.query('SET LOCAL ROLE ghm_schema_owner');
      await directAclProbe.query(
        'REVOKE EXECUTE ON FUNCTION ghm.auth_create_account(text, text, text, text, text, integer, integer, integer) FROM ghm_payment_provider',
      );
      await directAclProbe.query(
        'REVOKE EXECUTE ON FUNCTION ghm.gateway_provision_connect_business(bigint, bigint, uuid, text, text, text, text, text) FROM ghm_payment_provider',
      );
      await directAclProbe.query('COMMIT');
    } else {
      await directAclProbe.query('ROLLBACK').catch(() => undefined);
    }
    directAclProbe.release();
  }

  const issuerAclAfterDirectProbe = await readAuthIssuerDatabasePrivileges(issuerPool);
  const actorAclAfterDirectProbe = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assert.deepEqual(issuerAclAfterDirectProbe.unsafe_function_grantees, [], 'issuer direct-grant probe must be fully cleaned up');
  assert.deepEqual(actorAclAfterDirectProbe.unsafe_function_grantees, [], 'Actor Gateway direct-grant probe must be fully cleaned up');

  const overlapPrivileges = await readAuthIssuerDatabasePrivileges(issuerPool);
  assertAuthIssuerDatabasePrivileges(overlapPrivileges);
  const overlapRuntimeFunctions = await issuerPool.query(`
    SELECT p.oid::regprocedure::text AS signature
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
       AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
     ORDER BY 1
  `);
  assert.equal(overlapRuntimeFunctions.rowCount, 16,
    'stage one must preserve the exact 16-function Resource API overlap allow-list');
  assert.equal(overlapPrivileges.schema_usage, true);
  assert.equal(overlapPrivileges.executable_functions.length, 10);
  await runtimePool.query(
    'SELECT * FROM ghm.auth_lookup_external_identity($1, $2)',
    ['connect', `issuer-overlap-${randomUUID()}`],
  );

  // Seed legacy grants only after the clean pre-cutover verifier baseline and
  // the stage-one overlap checks. Actor Gateway can now observe these functions,
  // and its verifier must identify every non-allowlisted grantee before stage two.
  const legacyGatewayGrantClient = await migratorPool.connect();
  try {
    await legacyGatewayGrantClient.query('BEGIN');
    await legacyGatewayGrantClient.query('SET LOCAL ROLE ghm_schema_owner');
    for (const fixture of legacyAuthorityFixtures) {
      await legacyGatewayGrantClient.query(
        `GRANT EXECUTE ON FUNCTION ${fixture.signature} TO ghm_migrator, ghm_actor_gateway, ghm_payment_provider`,
      );
    }
    await legacyGatewayGrantClient.query('COMMIT');
  } catch (error) {
    await legacyGatewayGrantClient.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    legacyGatewayGrantClient.release();
  }
  const actorGatewayWithLegacyAuth = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assert.equal(
    actorGatewayWithLegacyAuth.unsafe_function_grantees.length,
    6,
    'Actor Gateway verifier must detect the two non-allowlisted grantees (migrator and payment provider) across all three legacy authority functions before stage-two retirement',
  );

  // Stage two is deliberately applied only after the overlap state has passed
  // the exact issuer startup verifier and runtime positive lookup probe.
  const retireRuntimeClient = await migratorPool.connect();
  try {
    await retireRuntimeClient.query('SET ROLE ghm_schema_owner');
    await retireRuntimeClient.query(runtimeRetirementSql);
  } finally {
    await retireRuntimeClient.query('RESET ROLE');
    retireRuntimeClient.release();
  }

  const runtimeAuthFunctions = await issuerPool.query(`
    WITH expected(signature) AS (
      SELECT unnest(ARRAY[
        'ghm.auth_lookup_external_identity(text, text)',
        'ghm.auth_lookup_business_external_mapping(text, text)'
      ]::text[])
    )
    SELECT
      ARRAY(
        SELECT p.oid::regprocedure::text
          FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
         WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
           AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
         ORDER BY 1
      ) AS actual,
      ARRAY(SELECT signature::regprocedure::text FROM expected ORDER BY 1) AS expected
  `);
  assert.deepEqual(runtimeAuthFunctions.rows[0].actual,runtimeAuthFunctions.rows[0].expected,
    'stage two must leave runtime exactly the two reviewed external identity lookups');
  const actorGatewayLegacyAuthAfterRetirement = await actorGatewayPool.query(`
    SELECT count(*)::integer AS remaining
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'ghm'
       AND p.oid::regprocedure::text IN (
         'ghm.auth_read_account_email(bigint)',
         'ghm.auth_read_connect_identity_authority(bigint)',
         'ghm.auth_revoke_all_sessions_for_account(bigint,text)'
       )
       AND has_function_privilege('ghm_actor_gateway', p.oid, 'EXECUTE')
  `);
  assert.equal(actorGatewayLegacyAuthAfterRetirement.rows[0].remaining, 0,
    'stage two must remove all three legacy authority grants from Actor Gateway');
  const actorGatewayPrivilegesAfterRetirement = await actorGatewayDatabasePrivileges.readActorGatewayDatabasePrivileges(actorGatewayPool);
  assert.deepEqual(actorGatewayPrivilegesAfterRetirement.unsafe_function_grantees, [],
    'Actor Gateway ACL verifier must pass after stage-two legacy authority retirement');

  const runtimePrivilegesAfterIssuerCutover = await readRuntimeDatabaseFunctionPrivileges(runtimePool);
  try {
    assertRuntimeDatabaseFunctionPrivileges(runtimePrivilegesAfterIssuerCutover);
  } catch (error) {
    throw new Error(
      `Resource API runtime startup ACL verifier rejected the final post-cutover state: ${error instanceof Error ? error.message : 'unknown'}; state=${JSON.stringify(runtimePrivilegesAfterIssuerCutover)}`,
    );
  }
  const startupPrivileges = await readAuthIssuerDatabasePrivileges(issuerPool);
  assertAuthIssuerDatabasePrivileges(startupPrivileges);

  const issuerFunctions = await issuerPool.query(`
    SELECT p.proname
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'ghm'
       AND left(p.proname, 5) = 'auth_'
       AND has_function_privilege(session_user, p.oid, 'EXECUTE')
     ORDER BY p.proname
  `);
  assert.deepEqual(
    issuerFunctions.rows.map((row) => row.proname).sort(),
    issuerOnlyFunctionNames,
    'issuer must have exactly the reviewed auth function allow-list',
  );

  const issuerTablePrivileges = await issuerPool.query(`
    SELECT c.relname AS table_name, privilege.privilege
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS privilege(privilege)
     WHERE n.nspname = 'ghm'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
       AND has_table_privilege(session_user, c.oid, privilege.privilege)
     ORDER BY c.relname, privilege.privilege
  `);
  assert.deepEqual(issuerTablePrivileges.rows, [], 'issuer must not receive direct privileges on any GHM table/view; all access remains through reviewed SECURITY DEFINER functions');

  const issuerSequencePrivileges = await issuerPool.query(`
    SELECT c.relname AS sequence_name, privilege.privilege
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      CROSS JOIN (VALUES ('USAGE'), ('SELECT'), ('UPDATE')) AS privilege(privilege)
     WHERE n.nspname = 'ghm'
       AND c.relkind = 'S'
       AND has_sequence_privilege(session_user, c.oid, privilege.privilege)
     ORDER BY c.relname, privilege.privilege
  `);
  assert.deepEqual(issuerSequencePrivileges.rows, [], 'issuer must not receive direct privileges on any GHM sequence');

  assert.equal(
    await issuerPool.query(`SELECT has_schema_privilege(session_user, 'ghm', 'CREATE') AS can_create`).then((r) => r.rows[0].can_create),
    false,
    'issuer must not be able to create objects in the GHM schema',
  );

  const deniedCalls = [
    'SELECT * FROM ghm.auth_create_account(NULL::text, NULL::text, NULL::text, NULL::text, NULL::text, NULL::integer, NULL::integer, NULL::integer)',
    'SELECT * FROM ghm.auth_lookup_password_by_normalized_email(NULL::text)',
    'SELECT ghm.auth_set_password(NULL::bigint, NULL::text, NULL::text, NULL::text, NULL::integer, NULL::integer, NULL::integer)',
    'SELECT ghm.auth_rehash_password_if_unchanged(NULL::bigint, NULL::text, NULL::text, NULL::integer, NULL::integer, NULL::integer)',
    'SELECT * FROM ghm.auth_create_session_with_refresh(NULL::bigint, NULL::bytea)',
    'SELECT * FROM ghm.auth_validate_session(NULL::bigint)',
    'SELECT * FROM ghm.auth_rotate_refresh(NULL::bytea, NULL::bytea)',
    'SELECT * FROM ghm.auth_revoke_by_refresh_hash(NULL::bytea, NULL::text)',
    'SELECT ghm.auth_issue_recovery(NULL::bigint, NULL::bytea, NULL::timestamptz)',
    'SELECT ghm.auth_redeem_recovery(NULL::bytea)',
    'SELECT * FROM ghm.auth_redeem_recovery_with_count(NULL::bytea)',
    'SELECT * FROM ghm.auth_reset_password_with_recovery(NULL::bytea, NULL::text, NULL::text, NULL::integer, NULL::integer, NULL::integer)',
    'SELECT * FROM ghm.auth_lookup_quoteflow_migration_reset_enrollment(NULL::text)',
    'SELECT * FROM ghm.auth_complete_quoteflow_migration_reset(NULL::bytea, NULL::text, NULL::integer, NULL::integer, NULL::integer)',
    'SELECT * FROM ghm.auth_register_quoteflow_migration_reset_enrollment(NULL::bigint, NULL::text, NULL::text, NULL::text, NULL::text, NULL::text)',
    'SELECT * FROM ghm.auth_link_business_external_mapping(NULL::text, NULL::text, NULL::bigint)',
    'SELECT ghm.auth_read_account_email(NULL::bigint)',
    'SELECT ghm.auth_read_connect_identity_authority(NULL::bigint)',
    'SELECT ghm.auth_revoke_all_sessions_for_account(NULL::bigint, NULL::text)',
  ];
  for (const sql of deniedCalls) await expectPermissionDenied(sql);

  const connectLookup = await runtimePool.query(
    'SELECT * FROM ghm.auth_lookup_external_identity($1, $2)',
    ['connect', `issuer-qualification-${randomUUID()}`],
  );
  assert.equal(connectLookup.rowCount, 0, 'Connect lookup-only external identity contract must remain available to runtime');


  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const keys = loadEs256Keys({
    GHM_JWT_ES256_PRIVATE_KEY_PEM: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    GHM_JWT_ES256_PUBLIC_KEY_PEM: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    GHM_JWT_ES256_KID: 'auth-issuer-disposable',
  });
  const persistence = new PostgresAuthPersistence(issuerPool);
  const jwtService = createAccessJwtService(keys);
  const authService = createGhmAuthService(persistence, jwtService);
  const email = `auth-issuer-${randomUUID()}@example.test`;
  const initialPassword = 'CorrectHorse1';
  const replacementPassword = 'DifferentHorse2';

  const registered = await authService.register({
    fullName: 'Auth Issuer Qualification',
    role: 'customer',
    email,
    password: initialPassword,
  });
  assert.ok(registered.accountId > 0 && registered.sessionId > 0);

  const loggedIn = await authService.login(email, initialPassword);
  assert.equal(loggedIn.accountId, registered.accountId);

  const realHasher = createArgon2idPasswordHasher();
  const forcedRehashHasher = {
    hash: (password) => realHasher.hash(password),
    verify: async (passwordHash, password) => {
      const result = await realHasher.verify(passwordHash, password);
      return { ...result, needsRehash: result.verified || result.needsRehash };
    },
  };
  const rehashService = createGhmAuthService(persistence, jwtService, forcedRehashHasher);
  const rehashedLogin = await rehashService.login(email, initialPassword);
  assert.equal(rehashedLogin.accountId, registered.accountId);
  await authService.logout(rehashedLogin.refreshToken);
  const loginAfterRehash = await authService.login(email, initialPassword);
  assert.equal(loginAfterRehash.accountId, registered.accountId);
  await authService.logout(loginAfterRehash.refreshToken);

  const raceEmail = `auth-issuer-rehash-race-${randomUUID()}@example.test`;
  const raceInitialPassword = 'BeforeResetHorse1';
  const raceReplacementPassword = 'AfterResetHorse2';
  const raceAccount = await authService.register({
    fullName: 'Auth Issuer Rehash Race',
    role: 'customer',
    email: raceEmail,
    password: raceInitialPassword,
  });
  await authService.logout(raceAccount.refreshToken);
  let concurrentResetPerformed = false;
  const racingHasher = {
    hash: (password) => realHasher.hash(password),
    verify: async (passwordHash, password) => {
      const result = await realHasher.verify(passwordHash, password);
      if (result.verified && !concurrentResetPerformed) {
        concurrentResetPerformed = true;
        const raceRecovery = await persistence.issueRecovery(raceAccount.accountId, 30);
        await persistence.resetPasswordWithRecovery(
          raceRecovery.recoveryTokenWire,
          raceEmail,
          raceReplacementPassword,
        );
      }
      return { ...result, needsRehash: result.verified || result.needsRehash };
    },
  };
  const racingLoginService = createGhmAuthService(persistence, jwtService, racingHasher);
  await assert.rejects(
    () => racingLoginService.login(raceEmail, raceInitialPassword),
    (error) => error && error.code === 'INVALID_CREDENTIALS',
  );
  const raceLoginAfterReset = await authService.login(raceEmail, raceReplacementPassword);
  assert.equal(raceLoginAfterReset.accountId, raceAccount.accountId);
  await authService.logout(raceLoginAfterReset.refreshToken);

  const rotated = await authService.refresh(loggedIn.refreshToken);
  assert.equal(rotated.accountId, registered.accountId);
  await authService.logout(rotated.refreshToken);

  const recovery = await persistence.issueRecovery(registered.accountId, 30);
  await assert.rejects(
    () => persistence.resetPasswordWithRecovery(
      recovery.recoveryTokenWire,
      `mismatch+${email}`,
      replacementPassword,
    ),
    (error) => error && error.code === 'RECOVERY_CREDENTIAL_INVALID',
  );
  const reset = await persistence.resetPasswordWithRecovery(
    recovery.recoveryTokenWire,
    email,
    replacementPassword,
  );
  assert.ok(reset.revokedSessionCount >= 1, 'recovery reset must revoke existing sessions');

  await assert.rejects(
    () => persistence.resetPasswordWithRecovery(recovery.recoveryTokenWire, email, 'AnotherHorse3'),
    (error) => error && error.code === 'RECOVERY_CREDENTIAL_INVALID',
  );
  await assert.rejects(
    () => authService.login(email, initialPassword),
    (error) => error && error.code === 'INVALID_CREDENTIALS',
  );

  const afterReset = await authService.login(email, replacementPassword);
  assert.equal(afterReset.accountId, registered.accountId);
  await authService.logout(afterReset.refreshToken);

  const quoteFlowEmail = `auth-issuer-quoteflow-${randomUUID()}@example.test`;
  const quoteFlowEmailNormalized = quoteFlowEmail.toLowerCase();
  const quoteFlowSubject = `auth-issuer-quoteflow-${randomUUID()}`;
  const ownerClient = await migratorPool.connect();
  let quoteFlowAccountId;
  try {
    await ownerClient.query('BEGIN');
    await ownerClient.query('SET LOCAL ROLE ghm_schema_owner');
    const accountResult = await ownerClient.query(
      `INSERT INTO ghm.account_identity (full_name, role, account_status, is_system_admin)
       VALUES ($1, 'customer', 'active', false)
       RETURNING id`,
      ['QuoteFlow Issuer Qualification'],
    );
    quoteFlowAccountId = Number(accountResult.rows[0].id);
    await ownerClient.query(
      `INSERT INTO ghm.account_external_identity (provider, subject, account_id)
       VALUES ('supabase', $1, $2)`,
      [quoteFlowSubject, quoteFlowAccountId],
    );
    const enrollmentRegistration = await ownerClient.query(
      `SELECT outcome, enrollment_id
         FROM ghm.auth_register_quoteflow_migration_reset_enrollment($1, 'supabase', $2, $3, $4, $5)`,
      [
        quoteFlowAccountId,
        quoteFlowSubject,
        quoteFlowEmail,
        quoteFlowEmailNormalized,
        `qualification:auth-issuer:${randomUUID()}`,
      ],
    );
    assert.equal(enrollmentRegistration.rows[0].outcome, 'created');
    assert.ok(Number(enrollmentRegistration.rows[0].enrollment_id) > 0);
    await ownerClient.query('COMMIT');
  } catch (error) {
    await ownerClient.query('ROLLBACK');
    throw error;
  } finally {
    ownerClient.release();
  }

  const enrollment = await persistence.lookupQuoteFlowMigrationResetEnrollment(quoteFlowEmail);
  assert.ok(enrollment);
  assert.equal(enrollment.accountId, quoteFlowAccountId);
  assert.equal(enrollment.approvedEmail, quoteFlowEmail);

  const quoteFlowRecovery = await persistence.issueRecovery(quoteFlowAccountId, 30);
  const completedMigrationReset = await persistence.completeQuoteFlowMigrationReset(
    quoteFlowRecovery.recoveryTokenWire,
    'QuoteFlowHorse4',
  );
  assert.equal(completedMigrationReset.accountId, quoteFlowAccountId);
  assert.equal(completedMigrationReset.loginEmail, quoteFlowEmail);
  assert.equal(await persistence.lookupQuoteFlowMigrationResetEnrollment(quoteFlowEmail), null);
  await assert.rejects(
    () => persistence.completeQuoteFlowMigrationReset(quoteFlowRecovery.recoveryTokenWire, 'QuoteFlowHorse5'),
    (error) => error && error.code === 'RECOVERY_CREDENTIAL_INVALID',
  );
  const quoteFlowLogin = await authService.login(quoteFlowEmail, 'QuoteFlowHorse4');
  assert.equal(quoteFlowLogin.accountId, quoteFlowAccountId);
  await authService.logout(quoteFlowLogin.refreshToken);

  // Prove stage-two rollback restores the overlap state without disabling issuer.
  const retirementRollbackClient = await migratorPool.connect();
  try {
    await retirementRollbackClient.query('SET ROLE ghm_schema_owner');
    await retirementRollbackClient.query(runtimeRetirementRollbackSql);
  } finally {
    await retirementRollbackClient.query('RESET ROLE');
    retirementRollbackClient.release();
  }
  const overlapAfterRetirementRollback = await issuerPool.query(`
    SELECT count(*)::integer AS count FROM pg_proc p
      JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
       AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
  `);
  assert.equal(Number(overlapAfterRetirementRollback.rows[0].count),16,
    'stage-two rollback must restore exactly the 16-function runtime overlap state');
  assertAuthIssuerDatabasePrivileges(await readAuthIssuerDatabasePrivileges(issuerPool));
  const reretireClient = await migratorPool.connect();
  try {
    await reretireClient.query('SET ROLE ghm_schema_owner');
    await reretireClient.query(runtimeRetirementSql);
  } finally {
    await reretireClient.query('RESET ROLE');
    reretireClient.release();
  }

  // Exercise the full historical rollback against disposable PostgreSQL only.
  // Application routing/secrets require their own coordinated rollback.
  const rollbackSql = fs.readFileSync(path.resolve(
    process.cwd(),
    'database/cutovers/20261112020000_authentication_issuer_privilege_rollback.sql',
  ), 'utf8');
  const rollbackClient = await migratorPool.connect();
  try {
    await rollbackClient.query('SET ROLE ghm_schema_owner');
    await rollbackClient.query(rollbackSql);
  } finally {
    await rollbackClient.query('RESET ROLE');
    rollbackClient.release();
  }

  const issuerAfterRollback = await migratorPool.query(`
    SELECT count(*)::integer AS count
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'ghm'
       AND left(p.proname, 5) = 'auth_'
       AND has_function_privilege('ghm_auth_issuer', p.oid, 'EXECUTE')
  `);
  assert.equal(Number(issuerAfterRollback.rows[0].count), 0, 'rollback must remove all issuer auth-function execution privileges');

  const runtimeRollbackClient = await migratorPool.connect();
  let runtimeRollbackFunctions;
  try {
    await runtimeRollbackClient.query('SET ROLE ghm_schema_owner');
    runtimeRollbackFunctions = await runtimeRollbackClient.query(`
    WITH expected(signature) AS (
      SELECT unnest(ARRAY[
        'ghm.auth_create_account(text, text, text, text, text, integer, integer, integer)',
        'ghm.auth_lookup_password_by_normalized_email(text)',
        'ghm.auth_set_password(bigint, text, text, text, integer, integer, integer)',
        'ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer)',
        'ghm.auth_create_session_with_refresh(bigint, bytea)',
        'ghm.auth_validate_session(bigint)',
        'ghm.auth_rotate_refresh(bytea, bytea)',
        'ghm.auth_revoke_by_refresh_hash(bytea, text)',
        'ghm.auth_issue_recovery(bigint, bytea, timestamptz)',
        'ghm.auth_redeem_recovery(bytea)',
        'ghm.auth_redeem_recovery_with_count(bytea)',
        'ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer)',
        'ghm.auth_lookup_quoteflow_migration_reset_enrollment(text)',
        'ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer)',
        'ghm.auth_lookup_external_identity(text, text)',
        'ghm.auth_lookup_business_external_mapping(text, text)'
      ]::text[])
    )
    SELECT
      ARRAY(
        SELECT p.oid::regprocedure::text
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'ghm'
           AND left(p.proname, 5) = 'auth_'
           AND has_function_privilege('ghm_runtime', p.oid, 'EXECUTE')
         ORDER BY 1
      ) AS actual,
      ARRAY(
        SELECT signature::regprocedure::text
          FROM expected
         ORDER BY 1
      ) AS expected
  `);
  } finally {
    await runtimeRollbackClient.query('RESET ROLE');
    runtimeRollbackClient.release();
  }
  assert.deepEqual(
    runtimeRollbackFunctions.rows[0].actual,
    runtimeRollbackFunctions.rows[0].expected,
    'rollback must restore exactly the documented pre-issuer Resource API auth function allow-list',
  );

  const legacyAuthorityClient = await migratorPool.connect();
  let legacyAuthorityAfterRollback;
  try {
    await legacyAuthorityClient.query('SET ROLE ghm_schema_owner');
    legacyAuthorityAfterRollback = await legacyAuthorityClient.query(`
      SELECT
        has_function_privilege('ghm_runtime','ghm.auth_read_account_email(bigint)','EXECUTE') AS runtime_email_read,
        has_function_privilege('ghm_runtime','ghm.auth_read_connect_identity_authority(bigint)','EXECUTE') AS runtime_connect_authority_read,
        has_function_privilege('ghm_runtime','ghm.auth_revoke_all_sessions_for_account(bigint,text)','EXECUTE') AS runtime_revoke_all,
        has_function_privilege('ghm_migrator','ghm.auth_read_account_email(bigint)','EXECUTE') AS migrator_email_read,
        has_function_privilege('ghm_actor_gateway','ghm.auth_read_connect_identity_authority(bigint)','EXECUTE') AS gateway_authority_read,
        has_function_privilege('ghm_auth_issuer','ghm.auth_revoke_all_sessions_for_account(bigint,text)','EXECUTE') AS issuer_revoke_all,
        has_function_privilege('ghm_payment_provider','ghm.auth_read_account_email(bigint)','EXECUTE') AS payment_email_read
    `);
  } finally {
    await legacyAuthorityClient.query('RESET ROLE');
    legacyAuthorityClient.release();
  }
  assert.deepEqual(
    legacyAuthorityAfterRollback.rows[0],
    {
      runtime_email_read: false,
      runtime_connect_authority_read: false,
      runtime_revoke_all: false,
      migrator_email_read: false,
      gateway_authority_read: false,
      issuer_revoke_all: false,
      payment_email_read: false,
    },
    'issuer rollback must not restore legacy arbitrary-account authority readers or all-session revocation',
  );

  // The historical combined rollback deliberately leaves the two obsolete
  // account-ID readers revoked. Restore only the documented post-prerequisite
  // pre-Stage-1 fixture baseline before qualifying the independent Stage-1 rollback.
  const restoreLegacyReaderBaseline = await migratorPool.connect();
  try {
    await restoreLegacyReaderBaseline.query('BEGIN');
    await restoreLegacyReaderBaseline.query('SET LOCAL ROLE ghm_schema_owner');
    await restoreLegacyReaderBaseline.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_read_account_email(bigint) TO ghm_runtime',
    );
    await restoreLegacyReaderBaseline.query(
      'GRANT EXECUTE ON FUNCTION ghm.auth_read_connect_identity_authority(bigint) TO ghm_runtime',
    );
    await restoreLegacyReaderBaseline.query('COMMIT');
  } catch (error) {
    await restoreLegacyReaderBaseline.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    restoreLegacyReaderBaseline.release();
  }

  // Reapply Stage 1 from the exact 18-function baseline, then exercise its rollback.
  const reenableClient = await migratorPool.connect();
  try {
    await reenableClient.query('SET ROLE ghm_schema_owner');
    await reenableClient.query(issuerCutoverSql);
  } finally {
    await reenableClient.query('RESET ROLE');
    reenableClient.release();
  }
  const rollbackEnableClient = await migratorPool.connect();
  try {
    await rollbackEnableClient.query('SET ROLE ghm_schema_owner');
    await rollbackEnableClient.query(issuerEnablementRollbackSql);
  } finally {
    await rollbackEnableClient.query('RESET ROLE');
    rollbackEnableClient.release();
  }
  const issuerAfterEnablementRollback = await migratorPool.query(`
    SELECT count(*)::integer AS count FROM pg_proc p
      JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
       AND has_function_privilege('ghm_auth_issuer',p.oid,'EXECUTE')
  `);
  assert.equal(Number(issuerAfterEnablementRollback.rows[0].count),0,
    'stage-one rollback must remove all issuer function grants');
  const runtimeAfterEnablementRollback = await runtimePool.query(`
    SELECT p.oid::regprocedure::text AS signature
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='ghm' AND left(p.proname,5)='auth_'
       AND has_function_privilege('ghm_runtime',p.oid,'EXECUTE')
     ORDER BY 1
  `);
  assert.deepEqual(
    runtimeAfterEnablementRollback.rows.map(row => row.signature),
    preStageOneRuntimeFunctions.rows[0].expected,
    'stage-one rollback must restore the exact 18-function post-prerequisite baseline',
  );
  const restoreFinalStages = await migratorPool.connect();
  try {
    await restoreFinalStages.query('SET ROLE ghm_schema_owner');
    await restoreFinalStages.query(issuerCutoverSql);
    await restoreFinalStages.query(runtimeRetirementSql);
  } finally {
    await restoreFinalStages.query('RESET ROLE');
    restoreFinalStages.release();
  }

  const finalRuntimePrivileges = await readRuntimeDatabaseFunctionPrivileges(runtimePool);
  assertRuntimeDatabaseFunctionPrivileges(finalRuntimePrivileges);
  const finalIssuerPrivileges = await readAuthIssuerDatabasePrivileges(issuerPool);
  assertAuthIssuerDatabasePrivileges(finalIssuerPrivileges);
  const finalIssuerFunctions = await issuerPool.query(`
    SELECT p.oid::regprocedure::text AS signature
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'ghm'
       AND left(p.proname, 5) = 'auth_'
       AND has_function_privilege(session_user, p.oid, 'EXECUTE')
     ORDER BY 1
  `);
  assert.equal(finalIssuerFunctions.rowCount, issuerOnlyFunctionNames.length,
    'final disposable state must restore the exact issuer allow-list for the post-cutover inventory');
  const finalRuntimeAuthFunctions = await issuerPool.query(`
    SELECT count(*)::integer AS count
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'ghm'
       AND left(p.proname, 5) = 'auth_'
       AND has_function_privilege('ghm_runtime', p.oid, 'EXECUTE')
  `);
  assert.equal(Number(finalRuntimeAuthFunctions.rows[0].count), 2,
    'final disposable state must retain only the two reviewed runtime identity lookups');

  // Remove only fixtures created by this qualification after every cutover and
  // rollback assertion has completed.
  const legacyFixtureCleanup = await migratorPool.connect();
  try {
    await legacyFixtureCleanup.query('SET ROLE ghm_schema_owner');
    for (const signature of createdLegacyAuthorityFixtures) {
      await legacyFixtureCleanup.query(`DROP FUNCTION ${signature}`);
    }
  } finally {
    await legacyFixtureCleanup.query('RESET ROLE');
    legacyFixtureCleanup.release();
  }

  process.stdout.write(JSON.stringify({
    issuerAllowList: issuerOnlyFunctionNames.length,
    issuerDirectRelationPrivileges: 0,
    runtimeIssuerFunctionDenials: deniedCalls.length,
    connectLookup: 'preserved',
    registrationLoginPasswordRehashConcurrentResetRefreshLogout: 'passed',
    recoveryResetReplayAndSessionRevocation: 'passed',
    quoteFlowMigrationReset: 'passed',
    disposableDatabasePrivilegeRollback: 'passed',
    stagedEnablementOverlap: 'passed',
    stagedRuntimeRetirement: 'passed',
    stagedRetirementRollback: 'passed',
    stagedEnablementRollback: 'passed',
    finalDisposableState: 'issuer-cutover-active-for-post-cutover-inventory',
    finalRuntimeAuthFunctionAllowList: Number(finalRuntimeAuthFunctions.rows[0].count),
    issuerStartupAclVerification: 'passed',
    globalAndSchemaScopedDefaultAclDenials: 'passed',
    unexpectedDirectFunctionGrantDenials: 'passed',
    securityDefinerOwnerAndTemporarySafeSearchPath: 'passed',
    noPublicSecurityDefinerExecution: 'passed',
  }) + '\\n');
} finally {
  await Promise.all([issuerPool.end(), runtimePool.end(), migratorPool.end(), actorGatewayPool.end()]);
}
