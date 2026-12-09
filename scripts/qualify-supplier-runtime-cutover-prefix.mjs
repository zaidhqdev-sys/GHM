import assert from 'node:assert/strict';
import { Pool } from 'pg';

const mode = process.env.GHM_SUPPLIER_CUTOVER_CHECKPOINT;
if (!['before-v2', 'after-v2'].includes(mode)) {
  throw new Error('GHM_SUPPLIER_CUTOVER_CHECKPOINT must be before-v2 or after-v2');
}
const connectionString = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
if (!connectionString) throw new Error('GHM_MIGRATOR_DATABASE_URL is required');
if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
  throw new Error('Supplier migration prefix qualification refuses NODE_ENV=production');
}
const url = new URL(connectionString);
const databaseName = decodeURIComponent(url.pathname.slice(1));
const approvedDatabase = process.env.GHM_NONPRODUCTION_DATABASE_NAME?.trim();
const approvedHost = process.env.GHM_NONPRODUCTION_DATABASE_HOST?.trim().toLowerCase();
if (!approvedDatabase || !approvedHost) throw new Error('Explicit non-production database and host are required');
assert.notEqual(databaseName.toLowerCase(), 'ghm_db', 'Production database is forbidden');
assert.equal(databaseName, approvedDatabase, 'Migration URL database must match approved database');
assert.equal(url.hostname.toLowerCase(), approvedHost, 'Migration URL host must match approved host');

const pool = new Pool({ connectionString, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false });
const expectedVersion = mode === 'before-v2' ? '20261111020000' : '20261111060000';
const legacySignature = 'ghm.update_business_supplier_classification(bigint,bigint,boolean)';
const signedSignature = 'ghm.gateway_update_business_supplier_classification(bigint,bigint,uuid,text,text,bigint,boolean)';

try {
  const client = await pool.connect();
  try {
    const identity = await client.query('SELECT session_user, current_user, current_database()');
    assert.equal(identity.rows[0].session_user, 'ghm_migrator');
    assert.equal(identity.rows[0].current_database, approvedDatabase);
    await client.query('SET ROLE ghm_schema_owner');
    const ledger = await client.query(
      'SELECT version FROM ghm.ghm_schema_migrations WHERE version = $1',
      [expectedVersion],
    );
    assert.equal(ledger.rowCount, 1, `Expected migration ${expectedVersion} in ledger`);

    const privileges = await client.query(
      `SELECT
         has_function_privilege($1, $2, 'EXECUTE') AS runtime_legacy,
         CASE
           WHEN to_regprocedure($4) IS NULL THEN false
           ELSE has_function_privilege($3, to_regprocedure($4), 'EXECUTE')
         END AS gateway_signed`,
      ['ghm_runtime', legacySignature, 'ghm_actor_gateway', signedSignature],
    );
    const functions = await client.query(`
      SELECT p.oid::regprocedure::text AS signature,
             owner.rolname AS owner,
             p.proconfig
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        JOIN pg_roles owner ON owner.oid = p.proowner
       WHERE n.nspname = 'ghm'
         AND p.oid = to_regprocedure($1)
    `, [signedSignature]);

    if (mode === 'before-v2') {
      assert.equal(privileges.rows[0].runtime_legacy, false,
        'Legacy supplier RPC trusts a caller-supplied account id and must never be executable by Runtime at any committed boundary');
      assert.equal(privileges.rows[0].gateway_signed, false,
        'Seven-argument signed v2 supplier wrapper must not exist before migration 20');
      assert.equal(functions.rowCount, 0, 'Seven-argument v2 supplier wrapper must not exist before migration 20');
      console.log('SUPPLIER CUTOVER PREFIX BEFORE V2: PASS — Runtime legacy RPC denied; v2 wrapper absent');
    } else {
      assert.equal(privileges.rows[0].runtime_legacy, false,
        'Runtime legacy supplier RPC must be denied after signed v2 cutover');
      assert.equal(privileges.rows[0].gateway_signed, true,
        'Actor Gateway must execute the signed v2 supplier wrapper');
      assert.equal(functions.rowCount, 1, 'Signed v2 supplier wrapper must exist');
      assert.equal(functions.rows[0].owner, 'ghm_schema_owner');
      assert.ok((functions.rows[0].proconfig ?? []).includes('search_path=pg_catalog, ghm'));
      const publicPrivilege = await client.query(`
        SELECT EXISTS (
          SELECT 1
            FROM pg_proc p,
                 LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
           WHERE p.oid = to_regprocedure($1)
             AND acl.grantee = 0
             AND acl.privilege_type = 'EXECUTE'
        ) AS public_execute
      `, [signedSignature]);
      assert.equal(publicPrivilege.rows[0].public_execute, false,
        'PUBLIC must not execute the signed supplier wrapper');
      console.log('SUPPLIER CUTOVER PREFIX AFTER V2: PASS — Runtime denied; signed v2 wrapper is owner/search-path/ACL qualified');
    }
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
