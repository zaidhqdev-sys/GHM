import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const runner = fs.readFileSync('src/db/migrate.ts', 'utf8');

test('production migration execution requires the explicit contiguous batch selector', () => {
  assert.match(runner, /selectProductionMigrationBatch\(/);
  assert.match(runner, /process\.env\.GHM_MIGRATION_BATCH_ID/);
  assert.match(runner, /approvedTarget\.databaseName === 'ghm_db'/);
});

test('the production batch is selected before any migration SQL is executed', () => {
  const selection = runner.indexOf('const executionMigrations =');
  const execution = runner.indexOf('client.query(normalizeMigrationSqlForExecution');
  assert.ok(selection >= 0, 'production batch selection must be present');
  assert.ok(execution > selection, 'migration SQL execution must follow batch selection');
  assert.match(runner, /if \(!executionVersions\.has\(migration\.version\)\) continue;/);
});

test('the runner verifies applied ledger version/name identity before selecting a batch', () => {
  assert.match(runner, /SELECT version, name, checksum FROM \$\{ledgerTable\}/);
  assert.match(runner, /assertAppliedMigrationNames\(migrations, applied\.rows\)/);
});


test('non-production migration prefix is pinned to the reviewed intermediate version before connecting', () => {
  assert.match(runner, /GHM_NONPRODUCTION_MIGRATION_THROUGH_VERSION/);
  assert.match(runner, /'20261110140000'/);
  assert.match(runner, /'20261110160000'/);
  assert.match(runner, /approvedNonProductionMigrationPrefixes\.has\(nonProductionMigrationThroughVersion\)/);
  assert.match(runner, /assertNonProductionQualificationTarget\(approvedTarget/);
  assert.match(runner, /GHM_NONPRODUCTION_DATABASE_NAME/);
  assert.match(runner, /GHM_NONPRODUCTION_DATABASE_HOST/);
  assert.match(runner, /assertMatchingPostgresTargets\(/);
  assert.match(runner, /pendingMigrations\.filter\(\(migration\) => migration\.version <= nonProductionMigrationThroughVersion\)/);
  assert.match(runner, /selected\.at\(-1\)\?\.version !== nonProductionMigrationThroughVersion/);
  assert.match(runner, /approvedTarget\.databaseName === 'ghm_db'/);
});
