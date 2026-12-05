import assert from 'node:assert/strict';
import test from 'node:test';
import { assertProductionMigrationBatchCutoverDependencies, MAX_PRODUCTION_MIGRATIONS_PER_BATCH, selectProductionMigrationBatch, type MigrationBatch } from './migration-batches';

const migrations = [
  { version: '20261110010000', name: 'first', checksum: 'a'.repeat(64) },
  { version: '20261110100000', name: 'second', checksum: 'b'.repeat(64) },
  { version: '20261110210000', name: 'third', checksum: 'c'.repeat(64) },
];
const batch = (entries: typeof migrations): MigrationBatch[] => [
  { id: 'gateway-foundation-01', purpose: 'Install reviewed gateway foundation', migrations: entries },
];

test('requires explicit committed batch ID', () =>
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch([migrations[0]]), undefined), /GHM_MIGRATION_BATCH_ID/));
test('rejects unknown IDs', () =>
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), [], 'missing'), /unknown execution batch/));
test('accepts exact contiguous pending prefix', () =>
  assert.deepEqual(selectProductionMigrationBatch(migrations, new Set(), batch(migrations.slice(0, 2)), 'gateway-foundation-01'), migrations.slice(0, 2)));
test('rejects skipped earlier pending migrations', () =>
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch([migrations[1]]), 'gateway-foundation-01'), /contiguous prefix/));
test('starts at first unapplied migration', () =>
  assert.deepEqual(selectProductionMigrationBatch(migrations, new Set([migrations[0].version]), batch(migrations.slice(1)), 'gateway-foundation-01'), migrations.slice(1)));
test('rejects already-applied and name-mismatched entries', () => {
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set([migrations[0].version]), batch([migrations[0]]), 'gateway-foundation-01'), /contiguous prefix/);
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch([{ ...migrations[0], name: 'wrong' }]), 'gateway-foundation-01'), /contiguous prefix/);
});
test('rejects duplicate versions and duplicate manifest IDs', () => {
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch([migrations[0], migrations[0]]), 'gateway-foundation-01'), /duplicate version/);
  const duplicateIds = [...batch([migrations[0]]), ...batch([migrations[0]])];
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), duplicateIds, 'gateway-foundation-01'), /duplicate batch ID/);
});
test('rejects malformed, unordered and duplicate repository migration identities', () => {
  assert.throws(() => selectProductionMigrationBatch([{ version: 'bad', name: 'first', checksum: 'a'.repeat(64) }], new Set(), batch([migrations[0]]), 'gateway-foundation-01'), /invalid migration identity/);
  assert.throws(() => selectProductionMigrationBatch([migrations[1], migrations[0]], new Set(), batch([migrations[0]]), 'gateway-foundation-01'), /strict version order/);
  assert.throws(() => selectProductionMigrationBatch([migrations[0], migrations[0]], new Set(), batch([migrations[0]]), 'gateway-foundation-01'), /duplicate version/);
});
test('rejects malformed batch IDs, missing purpose and empty batches', () => {
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), [{ id: 'Bad ID', purpose: 'x', migrations: [migrations[0]] }], 'Bad ID'), /invalid batch/);
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), [{ id: 'valid-id', purpose: ' ', migrations: [migrations[0]] }], 'valid-id'), /invalid batch/);
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), [{ id: 'valid-id', purpose: 'valid', migrations: [] }], 'valid-id'), /invalid batch/);
});
test('rejects changed SQL checksum under an unchanged version and name', () => {
  const changedSql = [{ ...migrations[0], checksum: 'd'.repeat(64) }];
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch(changedSql), 'gateway-foundation-01'), /checksum mismatch.*20261110010000_first/);
});
test('rejects a supplier runtime revocation without its signed replacement', () => {
  const cutover = { version: '20261110260000', name: 'gateway_supplier_classification_cutover', checksum: 'a'.repeat(64) };
  assert.throws(() => selectProductionMigrationBatch([cutover], new Set(), batch([cutover]), 'gateway-foundation-01'), /without signed replacement 20261111030000_bind_supplier_gateway_actor_to_signed_assertion/);
});
test('allows the Business Profile wrapper before signed replacement without revoking Runtime', () => {
  const wrapper = { version: '20261110270000', name: 'gateway_business_profile_update', checksum: 'b'.repeat(64) };
  assert.deepEqual(selectProductionMigrationBatch([wrapper], new Set(), batch([wrapper]), 'gateway-foundation-01'), [wrapper]);
});

test('rejects deferred Business Profile Runtime revocation without its signed replacement', () => {
  const cutover = { version: '20261111041000', name: 'revoke_business_profile_runtime_after_signed_cutover', checksum: 'c'.repeat(64) };
  assert.throws(() => selectProductionMigrationBatch([cutover], new Set(), batch([cutover]), 'gateway-foundation-01'), /without signed replacement 20261111040000_bind_business_profile_gateway_actor_to_signed_assertion/);
});

test('accepts deferred Business Profile Runtime revocation after signed replacement is applied', () => {
  const cutover = { version: '20261111041000', name: 'revoke_business_profile_runtime_after_signed_cutover', checksum: 'c'.repeat(64) };
  assert.deepEqual(
    selectProductionMigrationBatch([cutover], new Set(['20261111040000']), batch([cutover]), 'gateway-foundation-01'),
    [cutover],
  );
});
test('allows a completed signed cutover and blocks an already-applied incomplete cutover', () => {
  const cutover = { version: '20261110260000', name: 'gateway_supplier_classification_cutover', checksum: 'a'.repeat(64) };
  const replacement = { version: '20261111030000', name: 'bind_supplier_gateway_actor_to_signed_assertion', checksum: 'b'.repeat(64) };
  assert.deepEqual(selectProductionMigrationBatch([replacement], new Set([cutover.version]), batch([replacement]), 'gateway-foundation-01'), [replacement]);
  assert.throws(() => assertProductionMigrationBatchCutoverDependencies([], new Set([cutover.version])), /without signed replacement/);
});
test('requires the signed Business Capability create wrapper and verifier allowlist extension together', () => {
  const createWrapper = {
    version: '20261120010000',
    name: 'add_signed_business_capability_create',
    checksum: 'e'.repeat(64),
  };
  const verifierAllowlist = {
    version: '20261120011000',
    name: 'allow_signed_business_capability_create_assertion',
    checksum: 'f'.repeat(64),
  };
  const entries = [createWrapper, verifierAllowlist];
  const reviewed = (selected: typeof entries): MigrationBatch[] => [
    { id: 'business-capability-create-01', purpose: 'Install signed Business Capability create pair', migrations: selected },
  ];

  assert.throws(
    () => selectProductionMigrationBatch(entries, new Set(), reviewed([createWrapper]), 'business-capability-create-01'),
    /without required following migration 20261120011000_allow_signed_business_capability_create_assertion/,
  );
  assert.deepEqual(
    selectProductionMigrationBatch(entries, new Set(), reviewed(entries), 'business-capability-create-01'),
    entries,
  );
  assert.throws(
    () => assertProductionMigrationBatchCutoverDependencies([], new Set([createWrapper.version])),
    /without required following migration 20261120011000_allow_signed_business_capability_create_assertion/,
  );
});

test('rejects malformed reviewed migration checksums', () => {
  const malformed = [{ ...migrations[0], checksum: 'not-a-sha256' }];
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch(malformed), 'gateway-foundation-01'), /invalid migration identity/);
});
test('rejects unordered batch identities', () =>
  assert.throws(() => selectProductionMigrationBatch(migrations, new Set(), batch([migrations[1], migrations[0]]), 'gateway-foundation-01'), /strict version order/));


test('exports a five-migration production batch ceiling', () => {
  assert.equal(MAX_PRODUCTION_MIGRATIONS_PER_BATCH, 5);
});

test('accepts a production batch containing exactly five migrations', () => {
  const five = Array.from({ length: 5 }, (_, index) => ({
    version: String(20261110010000 + index).padStart(14, '0'),
    name: `migration-${index + 1}`,
    checksum: String(index + 1).repeat(64),
  }));
  const reviewed: MigrationBatch[] = [{
    id: 'bounded-batch-five',
    purpose: 'Verify the maximum permitted production batch size',
    migrations: five,
  }];
  assert.deepEqual(
    selectProductionMigrationBatch(five, new Set(), reviewed, 'bounded-batch-five'),
    five,
  );
});

test('rejects a production batch containing six migrations before prefix selection', () => {
  const six = Array.from({ length: 6 }, (_, index) => ({
    version: String(20261110010000 + index).padStart(14, '0'),
    name: `migration-${index + 1}`,
    checksum: String(index + 1).repeat(64),
  }));
  const reviewed: MigrationBatch[] = [{
    id: 'oversized-batch-six',
    purpose: 'Must be rejected by the hard production batch ceiling',
    migrations: six,
  }];
  assert.throws(
    () => selectProductionMigrationBatch(six, new Set(), reviewed, 'oversized-batch-six'),
    /1-5 migrations/,
  );
});
