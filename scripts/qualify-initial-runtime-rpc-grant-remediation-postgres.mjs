import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { migrationChecksum, stripPostgresSslConnectionStringOptions } from './migration-audit-checksum.mjs';

const databaseUrl = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
if (!databaseUrl) throw new Error('GHM_MIGRATOR_DATABASE_URL is required');
if (process.env.GHM_MIGRATION_DATABASE_NAME !== 'ghm_disposable_test') {
  throw new Error('Initial RPC grant qualification is restricted to ghm_disposable_test');
}
if (process.env.DATABASE_SSL === 'true') throw new Error('Disposable qualification expects the CI local PostgreSQL target');

const expected = [
  ['20261110010000', 'add_business_supplier_classification'],
  ['20261110100000', 'create_account_onboarding_progress'],
  ['20261110120000', 'create_business_relationship_outcome_read_models'],
  ['20261110140000', 'allow_pending_storage_object_cleanup'],
  ['20261110160000', 'add_admin_capability_catalogue_governance'],
];
const targets = [
  ['ghm.update_business_supplier_classification(bigint,bigint,boolean)', 'supplier classification'],
  ['ghm.storage_mark_deletion_pending(bigint)', 'storage deletion request'],
  ['ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)', 'capability draft creation'],
  ['ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)', 'capability draft update'],
  ['ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)', 'capability lifecycle transition'],
];

const client = new Client({
  connectionString: databaseUrl,
  ssl: false,
});
try {
  await client.connect();
  await client.query('SET ROLE ghm_schema_owner');
  await client.query('BEGIN READ ONLY');
  const identity = await client.query(`
    SELECT current_database() AS database_name, session_user, current_user,
           current_setting('transaction_read_only') AS transaction_read_only
  `);
  assert.deepEqual(identity.rows[0], {
    database_name: 'ghm_disposable_test',
    session_user: 'ghm_migrator',
    current_user: 'ghm_schema_owner',
    transaction_read_only: 'on',
  });
  console.log('DISPOSABLE MIGRATION AUTHORITY IDENTITY: PASS');

  for (const [version, name] of expected) {
    const file = path.resolve('database', 'migrations', `${version}_${name}.sql`);
    const sql = await fs.readFile(file, 'utf8');
    const checksum = migrationChecksum(sql);
    const result = await client.query(
      'SELECT version, name, checksum FROM ghm.ghm_schema_migrations WHERE version = $1',
      [version],
    );
    assert.equal(result.rowCount, 1, `migration ${version} is absent from the disposable ledger`);
    assert.equal(result.rows[0].name, name, `migration ${version} ledger name mismatch`);
    assert.equal(result.rows[0].checksum, checksum, `migration ${version} ledger checksum mismatch`);
    console.log(`FIRST-FIVE MIGRATION LEDGER/CHECKSUM ${version}: PASS`);
  }

  const acl = await client.query(`
    SELECT signature, label, has_function_privilege('ghm_runtime', signature::regprocedure, 'EXECUTE') AS runtime_execute,
           pg_get_userbyid(procedure.proowner) AS owner,
           procedure.prosecdef AS security_definer
      FROM unnest($1::text[]) WITH ORDINALITY AS target(signature, ordinal)
      JOIN pg_proc procedure ON procedure.oid = target.signature::regprocedure
      CROSS JOIN LATERAL (SELECT $2::text[] AS labels) labels
      CROSS JOIN LATERAL (SELECT labels.labels[target.ordinal] AS label) named
     ORDER BY target.ordinal
  `, [targets.map(([signature]) => signature), targets.map(([, label]) => label)]);
  assert.equal(acl.rowCount, targets.length, 'one or more reviewed legacy RPCs are missing');
  for (const row of acl.rows) {
    assert.equal(row.runtime_execute, false, `${row.label} unexpectedly remains executable by ghm_runtime`);
    assert.equal(row.owner, 'ghm_schema_owner', `${row.label} is not owned by ghm_schema_owner`);
    assert.equal(row.security_definer, true, `${row.label} is not SECURITY DEFINER`);
    console.log(`RUNTIME EXECUTE DENIED; TRUSTED OWNER RETAINED — ${row.label}: PASS`);
  }
  await client.query('COMMIT');
  console.log('INITIAL FIVE-MIGRATION RPC GRANT REMEDIATION QUALIFICATION: PASS');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await client.end();
}
