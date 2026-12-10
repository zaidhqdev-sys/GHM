import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const migration = fs.readFileSync(path.resolve(process.cwd(), 'database/migrations/20261110010000_add_business_supplier_classification.sql'), 'utf8');
const gatewayMigration = fs.readFileSync(path.resolve(process.cwd(), 'database/migrations/20261110260000_gateway_supplier_classification_cutover.sql'), 'utf8');
const signedGatewayMigration = fs.readFileSync(path.resolve(process.cwd(), 'database/migrations/20261111060000_bind_gateway_assertions_to_request_context.sql'), 'utf8');
const repository = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/business-identity/repository.ts'), 'utf8');
const identityContracts = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/business-identity/contracts.ts'), 'utf8');
const publicContracts = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/business-identity/public-contracts.ts'), 'utf8');
const publicRepository = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/business-identity/public-repository.ts'), 'utf8');
const directoryRepository = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/directory/repository.ts'), 'utf8');
const directoryContracts = fs.readFileSync(path.resolve(process.cwd(), 'src/resources/directory/contracts.ts'), 'utf8');
const http = fs.readFileSync(path.resolve(process.cwd(), 'src/http/app.ts'), 'utf8');

test('supplier classification leaves existing and new businesses unresolved until owner verification', () => {
  assert.ok(migration.includes('ADD COLUMN IF NOT EXISTS is_supplier boolean;'));
  assert.ok(!migration.includes('ALTER COLUMN is_supplier SET DEFAULT false'));
  assert.ok(!migration.includes('DEFAULT false'));
  assert.ok(!migration.includes('SET is_supplier = false'));
  assert.ok(!migration.includes('WHERE is_supplier IS NULL'));
  assert.ok(!migration.includes('ALTER COLUMN is_supplier SET NOT NULL'));
  assert.ok(migration.includes('NULL means unresolved pending owner or administrator verification'));
  assert.ok(identityContracts.includes('isSupplier?: boolean | null'));
  assert.ok(publicContracts.includes('isSupplier?: boolean | null'));
});

test('supplier classification writes remain explicit owner or administrator decisions through Actor Gateway', () => {
  assert.ok(migration.includes('SECURITY DEFINER'));
  assert.ok(migration.includes("membership_status = 'active'"));
  assert.ok(migration.includes("membership_role IN ('owner', 'administrator')"));
  assert.ok(migration.includes('SET search_path = pg_catalog, ghm'));
  assert.ok(!/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+ghm\.update_business_supplier_classification[^;]*\bghm_runtime\b/i.test(migration),
    'unsigned supplier classification function must never be granted to Runtime');
  assert.ok(migration.includes('FROM PUBLIC, ghm_runtime;'));
  assert.ok(!gatewayMigration.includes('REVOKE ALL ON FUNCTION ghm.update_business_supplier_classification(bigint, bigint, boolean) FROM ghm_runtime'));
  assert.ok(signedGatewayMigration.includes('REVOKE ALL ON FUNCTION ghm.update_business_supplier_classification(bigint,bigint,boolean)'));
  const requestContextMigration = fs.readFileSync(path.resolve(process.cwd(), 'database/migrations/20261111060000_bind_gateway_assertions_to_request_context.sql'), 'utf8');
  assert.ok(!requestContextMigration.includes('Expected legacy Runtime supplier EXECUTE'),
    'cutover guard must not require Runtime to hold the unsigned supplier function');
  assert.ok(/REVOKE ALL ON FUNCTION ghm\.update_business_supplier_classification\(bigint,bigint,boolean\)\s+FROM PUBLIC, ghm_runtime;/.test(requestContextMigration));
  assert.ok(signedGatewayMigration.includes('Signed supplier Gateway wrapper ownership, search_path or ACL prerequisite failed'));
  assert.ok(gatewayMigration.includes('GRANT EXECUTE ON FUNCTION ghm.gateway_update_business_supplier_classification(bigint, bigint, boolean) TO ghm_actor_gateway'));
  assert.ok(gatewayMigration.includes('REVOKE ALL ON FUNCTION ghm.gateway_update_business_supplier_classification(bigint, bigint, boolean) FROM ghm_runtime'));
  assert.ok(repository.includes('must be updated through the authenticated actor gateway'));
  assert.ok(http.includes('supplierClassificationGatewayClient.update'));
});

test('public profile and directory preserve null while exact filters exclude unresolved rows', () => {
  assert.ok(publicRepository.includes('isSupplier: row.is_supplier === null || row.is_supplier === undefined ? null : row.is_supplier === true'));
  assert.ok(directoryRepository.includes('isSupplier: row.is_supplier === null || row.is_supplier === undefined ? null : row.is_supplier === true'));
  assert.ok(directoryRepository.includes('clauses.push(`b.is_supplier = ${index}`)'));
  assert.ok(directoryRepository.includes('query.businessType'));
  assert.ok(directoryContracts.includes("'suppliers' | 'contractors'"));
});

test('supplier classification is not represented as verified capability or Trust evidence', () => {
  assert.ok(migration.includes('Not a verified capability or Trust signal'));
  assert.ok(!migration.includes('insurance_verified ='));
  assert.ok(!migration.includes('jobs_completed ='));
});
