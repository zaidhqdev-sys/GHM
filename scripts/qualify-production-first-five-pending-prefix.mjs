import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { migrationChecksum } from './migration-audit-checksum.mjs';

const connectionString = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
if (!connectionString) throw new Error('GHM_MIGRATOR_DATABASE_URL is required');
if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') throw new Error('Production qualification is forbidden');
const url = new URL(connectionString);
const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
const approvedDatabase = process.env.GHM_NONPRODUCTION_DATABASE_NAME?.trim();
const approvedHost = process.env.GHM_NONPRODUCTION_DATABASE_HOST?.trim().toLowerCase();
if (!approvedDatabase || !approvedHost) throw new Error('Explicit non-production database name and host are required');
assert.notEqual(databaseName.toLowerCase(), 'ghm_db');
assert.equal(databaseName, approvedDatabase);
assert.equal(url.hostname.toLowerCase(), approvedHost);

const expected = [
  ['20261109220000', 'revoke_legacy_migrator_relation_acl'],
  ['20261110010000', 'add_business_supplier_classification'],
  ['20261110100000', 'create_account_onboarding_progress'],
  ['20261110120000', 'create_business_relationship_outcome_read_models'],
  ['20261110140000', 'allow_pending_storage_object_cleanup'],
];
const nextVersion = '20261110160000';
const pool = new Pool({ connectionString, ssl: false });
try {
  const client = await pool.connect();
  try {
    const identity = await client.query('SELECT session_user, current_database() AS database_name');
    assert.equal(identity.rows[0]?.session_user, 'ghm_migrator');
    assert.equal(identity.rows[0]?.database_name, approvedDatabase);
    await client.query('SET ROLE ghm_schema_owner');
    assert.equal((await client.query('SELECT current_user')).rows[0]?.current_user, 'ghm_schema_owner');

    const ledgers = await client.query("SELECT to_regclass('ghm.ghm_schema_migrations') IS NOT NULL AS ghm, to_regclass('public.ghm_schema_migrations') IS NOT NULL AS public");
    const ledger = ledgers.rows[0]?.ghm ? 'ghm.ghm_schema_migrations' : ledgers.rows[0]?.public ? 'public.ghm_schema_migrations' : null;
    assert.ok(ledger, 'Migration ledger is required');
    const versions = [...expected.map(([version]) => version), nextVersion];
    const result = await client.query(`SELECT version, name, checksum FROM ${ledger} WHERE version = ANY($1::text[])`, [versions]);
    const byVersion = new Map(result.rows.map(row => [row.version, row]));
    for (const [version, name] of expected) {
      const row = byVersion.get(version);
      assert.ok(row, `Missing applied migration ${version}`);
      assert.equal(row.name, name);
      const sql = await fs.readFile(path.resolve('database/migrations', `${version}_${name}.sql`), 'utf8');
      assert.equal(row.checksum, migrationChecksum(sql), `Checksum mismatch for ${version}`);
    }
    assert.equal(byVersion.has(nextVersion), false, 'Migration six must remain unapplied');

    const acl = await client.query(`
      SELECT count(*)::int AS remaining
        FROM pg_class r
        JOIN pg_namespace n ON n.oid = r.relnamespace
        JOIN pg_roles m ON m.rolname = 'ghm_migrator'
        CROSS JOIN LATERAL aclexplode(COALESCE(r.relacl, acldefault(
          CASE WHEN r.relkind = 'S' THEN 'S'::"char" ELSE 'r'::"char" END, r.relowner
        ))) a
       WHERE n.nspname = 'ghm' AND r.relkind IN ('r','p','v','m','f','S')
         AND a.grantee IN (m.oid, 0)
         AND ((r.relkind = 'S' AND a.privilege_type IN ('USAGE','SELECT','UPDATE'))
           OR (r.relkind <> 'S' AND a.privilege_type IN ('SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER')))
    `);
    assert.equal(acl.rows[0]?.remaining, 0, 'Direct migrator/PUBLIC relation ACLs remain');

    const supplier = await client.query(`
      SELECT supplier_column.is_nullable, supplier_column.column_default, pg_get_userbyid(supplier_function.proowner) AS owner,
             has_function_privilege('ghm_runtime', supplier_function.oid, 'EXECUTE') AS runtime_execute,
             EXISTS (SELECT 1 FROM aclexplode(COALESCE(supplier_function.proacl, acldefault('f',supplier_function.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_execute
        FROM information_schema.columns AS supplier_column
        JOIN pg_proc AS supplier_function ON supplier_function.oid=to_regprocedure('ghm.update_business_supplier_classification(bigint,bigint,boolean)')
       WHERE supplier_column.table_schema='ghm' AND supplier_column.table_name='business' AND supplier_column.column_name='is_supplier'
    `);
    assert.equal(supplier.rowCount, 1);
    assert.equal(supplier.rows[0].is_nullable, 'YES');
    assert.equal(supplier.rows[0].column_default, null);
    assert.equal(supplier.rows[0].owner, 'ghm_schema_owner');
    assert.equal(supplier.rows[0].runtime_execute, false, 'Runtime must not execute the unsigned supplier classification function after batch 1');
    assert.equal(supplier.rows[0].public_execute, false);

    const onboarding = await client.query(`
      SELECT pg_get_userbyid(r.relowner) AS owner,
             has_table_privilege('ghm_runtime',r.oid,'SELECT') AS sel,
             has_table_privilege('ghm_runtime',r.oid,'INSERT') AS ins,
             has_table_privilege('ghm_runtime',r.oid,'UPDATE') AS upd,
             has_table_privilege('ghm_runtime',r.oid,'DELETE') AS del,
             count(k.oid)::int AS constraints
        FROM pg_class r JOIN pg_namespace n ON n.oid=r.relnamespace
        LEFT JOIN pg_constraint k ON k.conrelid=r.oid
       WHERE n.nspname='ghm' AND r.relname='account_onboarding_progress' AND r.relkind='r'
       GROUP BY r.oid
    `);
    assert.equal(onboarding.rowCount, 1);
    assert.equal(onboarding.rows[0].owner, 'ghm_schema_owner');
    assert.equal(onboarding.rows[0].sel, true);
    assert.equal(onboarding.rows[0].ins, true);
    assert.equal(onboarding.rows[0].upd, true);
    assert.equal(onboarding.rows[0].del, false);
    assert.ok(onboarding.rows[0].constraints >= 6);

    const readModels = await client.query(`
      SELECT r.relname, pg_get_userbyid(r.relowner) AS owner,
             has_table_privilege('ghm_runtime',r.oid,'SELECT') AS sel,
             has_table_privilege('ghm_runtime',r.oid,'INSERT') AS ins,
             has_table_privilege('ghm_runtime',r.oid,'UPDATE') AS upd,
             has_table_privilege('ghm_runtime',r.oid,'DELETE') AS del
        FROM pg_class r JOIN pg_namespace n ON n.oid=r.relnamespace
       WHERE n.nspname='ghm' AND r.relname=ANY($1::text[]) AND r.relkind='r'
       ORDER BY r.relname
    `, [['relationship_type','business_relationship','outcome_type','outcome']]);
    assert.equal(readModels.rowCount, 4);
    for (const row of readModels.rows) {
      assert.equal(row.owner, 'ghm_schema_owner', row.relname);
      assert.equal(row.sel, true, row.relname);
      assert.equal(row.ins, false, row.relname);
      assert.equal(row.upd, false, row.relname);
      assert.equal(row.del, false, row.relname);
    }

    const storage = await client.query(`
      SELECT pg_get_constraintdef(k.oid) AS definition,
             pg_get_userbyid(storage_function.proowner) AS owner,
             has_function_privilege('ghm_runtime',storage_function.oid,'EXECUTE') AS runtime_execute
        FROM pg_constraint k
        JOIN pg_proc AS storage_function ON storage_function.oid=to_regprocedure('ghm.storage_mark_deletion_pending(bigint)')
       WHERE k.conrelid='ghm.storage_object'::regclass AND k.conname='storage_object_lifecycle_check'
    `);
    assert.equal(storage.rowCount, 1);
    assert.match(storage.rows[0].definition, /deletion_pending[\s\S]*deleted_at IS NULL/i);
    assert.equal(storage.rows[0].owner, 'ghm_schema_owner');
    assert.equal(storage.rows[0].runtime_execute, true);

    console.log('EXACT FIRST-FIVE PENDING PRODUCTION PREFIX QUALIFICATION: PASS');
    console.log('Verified five ledger identities/checksums; migration six absent; ACL, supplier, onboarding, relationship/outcome and storage contracts.');
  } finally { client.release(); }
} finally { await pool.end(); }
