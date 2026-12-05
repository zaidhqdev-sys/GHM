import assert from 'node:assert/strict';
import { Pool } from 'pg';

const connectionString = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
if (!connectionString) throw new Error('GHM_MIGRATOR_DATABASE_URL is required');
if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
  throw new Error('First-five migration prefix qualification refuses NODE_ENV=production');
}
const url = new URL(connectionString);
const databaseName = decodeURIComponent(url.pathname.slice(1));
const approvedDatabase = process.env.GHM_NONPRODUCTION_DATABASE_NAME?.trim();
const approvedHost = process.env.GHM_NONPRODUCTION_DATABASE_HOST?.trim().toLowerCase();
if (!approvedDatabase || !approvedHost) {
  throw new Error('Explicit non-production database name and host are required');
}
assert.notEqual(databaseName.toLowerCase(), 'ghm_db', 'Production database is forbidden');
assert.equal(databaseName, approvedDatabase, 'Migration URL database must match the explicit non-production database');
assert.equal(url.hostname.toLowerCase(), approvedHost, 'Migration URL host must match the explicit non-production host');

const expectedVersions = [
  '20261110010000',
  '20261110100000',
  '20261110120000',
  '20261110140000',
  '20261110160000',
];
const pool = new Pool({ connectionString, ssl: false });
try {
  const client = await pool.connect();
  try {
    await client.query('SET ROLE ghm_schema_owner');
    const ledger = await client.query(`
      SELECT to_regclass('ghm.ghm_schema_migrations') IS NOT NULL AS ghm_ledger,
             to_regclass('public.ghm_schema_migrations') IS NOT NULL AS public_ledger
    `);
    const ledgerName = ledger.rows[0]?.ghm_ledger
      ? 'ghm.ghm_schema_migrations'
      : ledger.rows[0]?.public_ledger
        ? 'public.ghm_schema_migrations'
        : null;
    assert.ok(ledgerName, 'Migration ledger must exist after the first prefix');
    const applied = await client.query(`SELECT version FROM ${ledgerName} WHERE version = ANY($1::text[])`, [
      [...expectedVersions, '20261110210000'],
    ]);
    const appliedVersions = new Set(applied.rows.map((row) => row.version));
    for (const version of expectedVersions) assert.ok(appliedVersions.has(version), `Expected first-five migration ${version}`);
    assert.equal(appliedVersions.has('20261110210000'), false, 'Actor Gateway principal guard migration six must not yet be applied');

    const supplierColumn = await client.query(`
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'ghm' AND table_name = 'business' AND column_name = 'is_supplier'
    `);
    assert.equal(supplierColumn.rowCount, 1, 'Supplier classification column must exist');

    const storageConstraint = await client.query(`
      SELECT pg_get_constraintdef(oid) AS definition
        FROM pg_constraint
       WHERE conrelid = 'ghm.storage_object'::regclass
         AND conname = 'storage_object_lifecycle_check'
    `);
    assert.equal(storageConstraint.rowCount, 1, 'Storage lifecycle constraint must exist');
    assert.match(storageConstraint.rows[0].definition, /status = 'deletion_pending'::text\)\s+AND\s+\(deleted_at IS NULL/i,
      'Deletion-pending state must no longer require available_at');

    const capabilityFunctions = [
      'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
      'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
      'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)',
    ];
    for (const signature of capabilityFunctions) {
      const result = await client.query('SELECT to_regprocedure($1) IS NOT NULL AS exists, has_function_privilege($2, to_regprocedure($1), \'EXECUTE\') AS runtime_execute', [signature, 'ghm_runtime']);
      assert.equal(result.rows[0]?.exists, true, `Expected capability governance function ${signature}`);
      assert.equal(result.rows[0]?.runtime_execute, true, `Transitional Runtime grant must remain before signed cutover: ${signature}`);
    }
    console.log('FIRST-FIVE MIGRATION PREFIX QUALIFICATION: PASS');
    console.log('Verified migrations 1-5, migration 6 absent, supplier column, storage cleanup constraint, and transitional capability Runtime grants.');
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
