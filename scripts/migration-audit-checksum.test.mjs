import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  migrationChecksum,
  legacyCrlfMigrationChecksum,
  matchesSupportedMigrationChecksum,
  classifyHistoricalException,
  classifyRetainedHistoricalMigration,
  resolveMigrationAuditTarget,
  stripPostgresSslConnectionStringOptions,
} from './migration-audit-checksum.mjs';

const EXPECTED_PRODUCTION_PENDING_MIGRATIONS = Object.freeze([
  {
    "version": "20261109220000",
    "name": "revoke_legacy_migrator_relation_acl"
  },
  {
    "version": "20261110010000",
    "name": "add_business_supplier_classification"
  },
  {
    "version": "20261110100000",
    "name": "create_account_onboarding_progress"
  },
  {
    "version": "20261110120000",
    "name": "create_business_relationship_outcome_read_models"
  },
  {
    "version": "20261110140000",
    "name": "allow_pending_storage_object_cleanup"
  },
  {
    "version": "20261110160000",
    "name": "add_admin_capability_catalogue_governance"
  },
  {
    "version": "20261110210000",
    "name": "add_actor_gateway_principal_guard"
  },
  {
    "version": "20261110220000",
    "name": "add_actor_gateway_self_identity_read"
  },
  {
    "version": "20261110230000",
    "name": "add_gateway_business_registration_identity_read"
  },
  {
    "version": "20261110233000",
    "name": "add_gateway_business_registration_identity_write"
  },
  {
    "version": "20261110240000",
    "name": "enforce_capability_catalogue_cross_row_invariants"
  },
  {
    "version": "20261110250000",
    "name": "add_gateway_capability_governance"
  },
  {
    "version": "20261110260000",
    "name": "gateway_supplier_classification_cutover"
  },
  {
    "version": "20261110265000",
    "name": "reconcile_business_profile_legacy_contract"
  },
  {
    "version": "20261110270000",
    "name": "gateway_business_profile_update"
  },
  {
    "version": "20261111020000",
    "name": "bind_capability_gateway_actor_to_signed_assertion"
  },
  {
    "version": "20261111030000",
    "name": "bind_supplier_gateway_actor_to_signed_assertion"
  },
  {
    "version": "20261111040000",
    "name": "bind_business_profile_gateway_actor_to_signed_assertion"
  },
  {
    "version": "20261111041000",
    "name": "revoke_business_profile_runtime_after_signed_cutover"
  },
  {
    "version": "20261111050000",
    "name": "bind_registration_and_self_identity_to_signed_gateway_actor"
  },
  {
    "version": "20261111060000",
    "name": "bind_gateway_assertions_to_request_context"
  },
  {
    "version": "20261111070000",
    "name": "add_signed_business_capability_mutations"
  },
  {
    "version": "20261111100000",
    "name": "add_signed_saved_business_gateway"
  },
  {
    "version": "20261111130000",
    "name": "add_signed_business_hours_gateway"
  },
  {
    "version": "20261111140000",
    "name": "add_business_hours_read_projections"
  },
  {
    "version": "20261111150000",
    "name": "add_signed_trust_score_gateway"
  },
  {
    "version": "20261111160000",
    "name": "add_signed_business_logo_gateway"
  },
  {
    "version": "20261111170000",
    "name": "add_trust_score_read_projections"
  },
  {
    "version": "20261111210000",
    "name": "revoke_runtime_account_external_identity_table_access"
  },
  {
    "version": "20261111220000",
    "name": "revoke_unused_auth_runtime_entry_points"
  },
  {
    "version": "20261111230000",
    "name": "add_token_bound_recovery_revocation_result"
  },
  {
    "version": "20261111240000",
    "name": "revoke_runtime_quoteflow_migration_provisioning"
  },
  {
    "version": "20261111250000",
    "name": "revoke_runtime_external_identity_link"
  },
  {
    "version": "20261111260000",
    "name": "revoke_runtime_external_identity_bootstrap"
  },
  {
    "version": "20261112020000",
    "name": "add_token_bound_password_recovery_reset"
  },
  {
    "version": "20261112030000",
    "name": "add_conditional_password_rehash"
  },
  {
    "version": "20261112040000",
    "name": "revoke_runtime_quoteflow_reset_enrollment_registration"
  },
  {
    "version": "20261112050000",
    "name": "revoke_public_default_function_execution"
  },
  {
    "version": "20261112070000",
    "name": "revoke_legacy_unsigned_actor_gateway_overloads"
  },
  {
    "version": "20261112080000",
    "name": "signed_connect_business_provisioning_gateway"
  },
  {
    "version": "20261112090000",
    "name": "pin_security_definer_search_path"
  },
  {
    "version": "20261112140000",
    "name": "add_signed_storage_metadata_actor_gateway"
  },
  {
    "version": "20261112150000",
    "name": "add_storage_provider_workflow_attestation"
  },
  {
    "version": "20261112170000",
    "name": "revoke_redundant_migrator_business_mapping_lookup"
  },
  {
    "version": "20261116140000",
    "name": "generalize_commercial_payment_provider_code"
  },
  {
    "version": "20261116150000",
    "name": "create_commercial_consent_evidence"
  },
  {
    "version": "20261116160000",
    "name": "add_commercial_document_approval_authority"
  },
  {
    "version": "20261116170000",
    "name": "add_founder_only_commercial_document_authority_gateway"
  },
  {
    "version": "20261116180000",
    "name": "add_founder_only_commercial_document_approval_transition"
  },
  {
    "version": "20261116190000",
    "name": "add_commercial_consent_payment_prepare_gateway"
  },
  {
    "version": "20261116200000",
    "name": "narrow_business_identity_runtime_insert"
  },
  {
    "version": "20261117010000",
    "name": "revoke_runtime_business_registration_identity_write"
  },
  {
    "version": "20261117020000",
    "name": "revoke_runtime_capability_governance"
  },
  {
    "version": "20261120010000",
    "name": "add_signed_business_capability_create"
  },
  {
    "version": "20261120011000",
    "name": "allow_signed_business_capability_create_assertion"
  },
  {
    "version": "20261125010000",
    "name": "add_protected_business_featured_directory_order"
  },
  {
    "version": "20261125020000",
    "name": "add_business_engagement_analytics"
  }
]);

test('canonical checksum normalizes CRLF and CR to LF', () => {
  assert.equal(migrationChecksum('select 1;\r\nselect 2;\r'), migrationChecksum('select 1;\nselect 2;\n'));
});

test('supported legacy CRLF checksum is accepted without rewriting ledger data', () => {
  const sql = 'select 1;\nselect 2;\n';
  assert.notEqual(migrationChecksum(sql), legacyCrlfMigrationChecksum(sql));
  assert.equal(matchesSupportedMigrationChecksum(legacyCrlfMigrationChecksum(sql), sql), true);
});

test('genuine checksum mismatch does not pass supported line-ending policy', () => {
  assert.equal(matchesSupportedMigrationChecksum('a'.repeat(64), 'select 1;\n'), false);
});

test('historical exception is retained when live checksum differs but records still exist', () => {
  const result = classifyHistoricalException({
    version: '20260911030000',
    registeredChecksum: 'a'.repeat(64),
    live: { checksum: 'b'.repeat(64) },
    repository: { canonicalChecksum: 'c'.repeat(64), legacyCrlfChecksum: 'd'.repeat(64) },
  });
  assert.equal(result.status, 'HISTORICAL_PROVENANCE_RETAINED');
});

test('historical exception is orphaned only when its migration evidence is absent', () => {
  assert.equal(classifyHistoricalException({
    version: '20260911030000',
    registeredChecksum: 'a'.repeat(64),
    live: null,
    repository: { canonicalChecksum: 'c'.repeat(64), legacyCrlfChecksum: 'd'.repeat(64) },
  }).status, 'ORPHANED');
});

test('redundant exception is reported separately from an orphan', () => {
  assert.equal(classifyHistoricalException({
    version: '20260911030000',
    registeredChecksum: 'c'.repeat(64),
    live: { checksum: 'b'.repeat(64) },
    repository: { canonicalChecksum: 'c'.repeat(64), legacyCrlfChecksum: 'd'.repeat(64) },
  }).status, 'REDUNDANT');
});

test('retained historical migration passes only when live name and checksum match the manifest', () => {
  const registered = { name: 'historical_name', checksum: 'b'.repeat(64) };
  assert.equal(classifyRetainedHistoricalMigration({
    version: '20261016100000', registered,
    live: { name: registered.name, checksum: registered.checksum }, repository: null,
  }).status, 'VERIFIED_RETAINED_HISTORY');
  assert.equal(classifyRetainedHistoricalMigration({
    version: '20261016100000', registered,
    live: { name: registered.name, checksum: 'c'.repeat(64) }, repository: null,
  }).status, 'LEDGER_MISMATCH');
});

test('retained historical migration cannot hide a missing row or a repository migration', () => {
  const registered = { name: 'historical_name', checksum: 'b'.repeat(64) };
  assert.equal(classifyRetainedHistoricalMigration({
    version: '20261016100000', registered, live: null, repository: null,
  }).status, 'ORPHANED');
  assert.equal(classifyRetainedHistoricalMigration({
    version: '20261016100000', registered, live: { name: registered.name, checksum: registered.checksum },
    repository: { name: registered.name },
  }).status, 'REPOSITORY_MIGRATION_PRESENT');
});

test('PayFast applied migration checksums are registered as exact historical provenance', () => {
  const manifestPath = fileURLToPath(new URL('../config/historical-migration-provenance-exceptions.qualification.json', import.meta.url));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest['20261104120000'], 'da74451edd20fc331f9c13e26812f3ea1becf8bd0dffe5a62434f90478dca3ff');
  assert.equal(manifest['20261104130000'], 'b7e1ace82904436845586ec09b813fe8d84e19ac2a743d1714937871b5e4f10f');
});


test('production pending allowance is pinned to the reviewed pending migration set', () => {
  const pending = JSON.parse(readFileSync(new URL('../config/pending-migrations.production.json', import.meta.url), 'utf8'));
  assert.deepEqual(pending, EXPECTED_PRODUCTION_PENDING_MIGRATIONS);
});

test('production and qualification audit targets resolve to separate provenance manifests', () => {
  const production = resolveMigrationAuditTarget('ghm_db');
  const qualification = resolveMigrationAuditTarget('ghm_payfast_qualification');
  assert.equal(production.target, 'production');
  assert.equal(production.retainedPath, 'config/retained-historical-migrations.production.json');
  assert.equal(production.exceptionsPath, 'config/historical-migration-provenance-exceptions.production.json');
  assert.equal(production.pendingPath, 'config/pending-migrations.production.json');
  assert.equal(qualification.target, 'qualification');
  assert.equal(qualification.retainedPath, 'config/retained-historical-migrations.qualification.json');
  assert.equal(qualification.exceptionsPath, 'config/historical-migration-provenance-exceptions.qualification.json');
});

test('migration audit target selection rejects an explicit target/database mismatch', () => {
  assert.throws(() => resolveMigrationAuditTarget('ghm_db', 'qualification'), /not valid for database/);
  assert.throws(() => resolveMigrationAuditTarget('unknown_db'), /Unsupported migration audit target\/database/);
});

test('production and qualification retained history preserve distinct QuoteFlow bytes', () => {
  const production = JSON.parse(readFileSync(new URL('../config/retained-historical-migrations.production.json', import.meta.url), 'utf8'));
  const qualification = JSON.parse(readFileSync(new URL('../config/retained-historical-migrations.qualification.json', import.meta.url), 'utf8'));
  assert.equal(production['20261020130000'].checksum, 'a453171e85f6717476258c6d2d59a39b663be89826316036e6b9891cadfb13e9');
  assert.equal(qualification['20261020130000'].checksum, '3c09cc7ecb8f566f0d359832ad91cc7b644570220236713c02a0763a0521345b');
  assert.equal(production['20261031100000'], undefined);
  assert.ok(qualification['20261031100000']);
});

test('PayFast historical exceptions are qualification-only', () => {
  const production = JSON.parse(readFileSync(new URL('../config/historical-migration-provenance-exceptions.production.json', import.meta.url), 'utf8'));
  const qualification = JSON.parse(readFileSync(new URL('../config/historical-migration-provenance-exceptions.qualification.json', import.meta.url), 'utf8'));
  assert.equal(production['20261104120000'], undefined);
  assert.equal(production['20261104130000'], undefined);
  assert.ok(qualification['20261104120000']);
  assert.ok(qualification['20261104130000']);
});

test('production pending allowance is pinned to the reviewed pending migration set', () => {
  const pending = JSON.parse(readFileSync(new URL('../config/pending-migrations.production.json', import.meta.url), 'utf8'));
  assert.deepEqual(pending, EXPECTED_PRODUCTION_PENDING_MIGRATIONS);
});


test('production forensic migration audit requires verified TLS and rejects plaintext', () => {
  const source = readFileSync(new URL('./forensic-migration-reconciliation.mjs', import.meta.url), 'utf8');
  assert.match(source, /DATABASE_SSL !== 'true'/);
  assert.match(source, /ssl:\s*\{\s*rejectUnauthorized:\s*true\s*\}/);
  assert.match(source, /connectionString:\s*stripPostgresSslConnectionStringOptions\(databaseUrl\)/);
  assert.doesNotMatch(source, /rejectUnauthorized:\s*false/);
});


test('migration audit strips connection-string SSL options so strict TLS config cannot be overridden', () => {
  const input = 'postgres://audit_user:secret@db.example/ghm_db?sslmode=require&sslrootcert=%2Ftmp%2Froot.crt&sslcert=%2Ftmp%2Fclient.crt&sslkey=%2Ftmp%2Fclient.key&ssl=true&uselibpqcompat=true&application_name=ghm-audit';
  const output = new URL(stripPostgresSslConnectionStringOptions(input));
  assert.equal(output.username, 'audit_user');
  assert.equal(output.password, 'secret');
  assert.equal(output.hostname, 'db.example');
  assert.equal(output.pathname, '/ghm_db');
  assert.equal(output.searchParams.get('application_name'), 'ghm-audit');
  assert.deepEqual([...output.searchParams.keys()], ['application_name']);
});


test('production exception manifest excludes checksums already represented by current source bytes', () => {
  const migrationDir = fileURLToPath(new URL('../database/migrations/', import.meta.url));
  const productionPath = fileURLToPath(new URL('../config/historical-migration-provenance-exceptions.production.json', import.meta.url));
  const manifest = JSON.parse(readFileSync(productionPath, 'utf8'));
  for (const [version, registeredChecksum] of Object.entries(manifest)) {
    const filename = readdirSync(migrationDir)
      .find((name) => name.startsWith(version + '_') && name.endsWith('.sql'));
    assert.ok(filename, `production exception ${version} must retain its source migration`);
    const sql = readFileSync(path.join(migrationDir, filename), 'utf8');
    assert.notEqual(registeredChecksum, migrationChecksum(sql),
      `production exception ${version} duplicates the canonical source checksum`);
    assert.notEqual(registeredChecksum, legacyCrlfMigrationChecksum(sql),
      `production exception ${version} duplicates the legacy CRLF source checksum`);
  }
});


test('manual Business Capability create cutover revokes column and table INSERT but remains outside automatic production batches', () => {
  const cutover = readFileSync(new URL('../database/cutovers/20261120012000_revoke_legacy_business_capability_runtime_create.sql', import.meta.url), 'utf8');
  assert.match(cutover, /REVOKE INSERT\s*\(\s*business_id,[\s\S]*?created_by\s*\)\s*ON TABLE ghm\.business_capability/i);
  assert.match(cutover, /REVOKE INSERT ON TABLE ghm\.business_capability/i);

  const migrationsDir = fileURLToPath(new URL('../database/migrations/', import.meta.url));
  assert.equal(
    readdirSync(migrationsDir).some(name => name.startsWith('20261120012000_')),
    false,
    'manual cutover must never be discovered as an automatic migration',
  );

  const batches = JSON.parse(readFileSync(new URL('../config/production-migration-batches.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(batches), 'production batch manifest must be an array');
  assert.equal(batches.length, 13, 'approved production manifest contains exactly 13 batches');
  assert.deepEqual(
    batches.map(batch => batch.id),
    Array.from({ length: 13 }, (_, index) => `prod-batch-${String(index + 1).padStart(2, '0')}`),
    'batch ids must be prod-batch-01 through prod-batch-13 in order',
  );

  const manifestVersions = [];
  for (const batch of batches) {
    assert.ok(batch.migrations.length >= 1 && batch.migrations.length <= 5, `${batch.id} must contain 1-5 migrations`);
    for (const migration of batch.migrations) {
      manifestVersions.push(migration.version);
      assert.notEqual(migration.version, '20261120012000', `${batch.id} must not include the manual cutover version`);
      assert.doesNotMatch(migration.name, /revoke_legacy_business_capability_runtime_create/,
        `${batch.id} must not include the manual Business Capability create cutover`);
      const filename = `${migration.version}_${migration.name}.sql`;
      const sql = readFileSync(path.join(migrationsDir, filename), 'utf8');
      assert.ok(
        [migrationChecksum(sql), legacyCrlfMigrationChecksum(sql)].includes(migration.checksum),
        `${batch.id} checksum for ${filename} must match the migration source`,
      );
    }
  }
  assert.equal(manifestVersions.length, 57, 'manifest covers exactly the 57 pending migrations');
  assert.equal(new Set(manifestVersions).size, 57, 'no migration appears in more than one batch');
  assert.deepEqual(manifestVersions, [...manifestVersions].sort(), 'manifest migrations must be in strictly ascending order');
});
