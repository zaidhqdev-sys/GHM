import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const v1 = readFileSync('database/migrations/20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql', 'utf8');
const v2 = readFileSync('database/migrations/20261111060000_bind_gateway_assertions_to_request_context.sql', 'utf8');
const revoke = readFileSync('database/migrations/20261117020000_revoke_runtime_capability_governance.sql', 'utf8');

test('capability assertion migration chain is ordered v1 introduction, v2 replacement, then Runtime revoke', () => {
  const versions = [
    '20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql',
    '20261111060000_bind_gateway_assertions_to_request_context.sql',
    '20261117020000_revoke_runtime_capability_governance.sql',
  ];
  assert.deepEqual([...versions].sort(), versions);
  assert.ok(v1.includes('ghm-actor-gateway:v1|'));
  assert.ok(v2.includes('ghm-actor-gateway:v2|'));
  assert.ok(revoke.includes("ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)"));
});

test('v2 replacement preserves context binding and removes obsolete v1 wrapper signatures', () => {
  assert.ok(v2.includes('p_context::jsonb<>jsonb_build_object'));
  assert.ok(v2.includes("encode(convert_to(p_context,'UTF8'),'hex')"));
  assert.ok(v2.includes('Actor assertion context mismatch'));
  assert.ok(v2.includes('Actor assertion replay detected'));
  assert.ok(v2.includes('REVOKE ALL ON FUNCTION ghm.gateway_list_capabilities'));
  assert.ok(v2.includes('GRANT EXECUTE ON FUNCTION ghm.gateway_list_capabilities(bigint,bigint,uuid,text,text) TO ghm_actor_gateway'));
  assert.ok(!v2.includes('GRANT EXECUTE ON FUNCTION ghm.gateway_list_capabilities(bigint,bigint,uuid,text) TO ghm_actor_gateway'));
});

test('Runtime grant revocation requires the v2 verifier and all four context-bound wrappers first', () => {
  for (const signature of [
    'ghm.gateway_list_capabilities(bigint,bigint,uuid,text,text)',
    'ghm.gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_update_capability_draft(bigint,bigint,uuid,text,text,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,text,uuid,text,uuid,integer)',
  ]) assert.ok(revoke.includes(signature), `Missing required v2 wrapper: ${signature}`);
  assert.ok(revoke.includes('REVOKE ALL ON FUNCTION ghm.create_capability_draft('));
  assert.ok(revoke.includes('REVOKE ALL ON FUNCTION ghm.update_capability_draft('));
  assert.ok(revoke.includes('REVOKE ALL ON FUNCTION ghm.transition_capability_lifecycle('));
});

test('the final-state disposable qualifier exercises v2 gateway calls and rejects direct Runtime legacy RPCs', () => {
  const qualifier = readFileSync('scripts/qualify-capability-catalogue-governance.mjs', 'utf8');
  assert.ok(qualifier.includes('ghm-actor-gateway:v2|'));
  assert.ok(qualifier.includes('DATABASE REJECTS CAPABILITY REQUEST SUBSTITUTION PASS'));
  assert.ok(qualifier.includes('DATABASE REJECTS REPLAYED ACTOR ASSERTION PASS'));
  assert.ok(qualifier.includes('RUNTIME LEGACY CREATE FUNCTION DENIAL PASS'));
  assert.ok(qualifier.includes('GATEWAY ADMIN DRAFT CREATE POSITIVE PASS'));
});


const legacyGovernance = readFileSync('database/migrations/20261110160000_add_admin_capability_catalogue_governance.sql', 'utf8');
const gatewayWrappers = readFileSync('database/migrations/20261110250000_add_gateway_capability_governance.sql', 'utf8');

test('legacy Runtime capability calls remain available until the signed Gateway cutover migration', () => {
  const legacyFunctions = [
    'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
    'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)',
  ];

  for (const signature of legacyFunctions) {
    const grantStart = legacyGovernance.indexOf(`GRANT EXECUTE ON FUNCTION ${signature}`);
    assert.notEqual(grantStart, -1, `Initial capability migration must grant Runtime access to ${signature}`);
    assert.ok(
      legacyGovernance.slice(grantStart, grantStart + 300).includes('TO ghm_runtime;'),
      `Initial capability migration must preserve the Runtime grant for ${signature}`,
    );
    const initialRevoke = legacyGovernance
      .split('\n')
      .find((line) => line.includes(`REVOKE ALL ON FUNCTION ${signature}`));
    assert.ok(initialRevoke, `Initial migration must explicitly revoke PUBLIC/migrator access for ${signature}`);
    assert.ok(
      !initialRevoke.includes('ghm_runtime'),
      `Initial capability migration must preserve the live Runtime grant for ${signature}`,
    );
  }

  assert.ok(gatewayWrappers.includes('Legacy runtime grants remain until the API gateway cutover is separately approved.'));
  assert.ok(gatewayWrappers.includes('TO ghm_actor_gateway;'));
  const finalCutoverRevocations = [
    'ghm.create_capability_draft(',
    'ghm.update_capability_draft(',
    'ghm.transition_capability_lifecycle(',
  ];
  for (const functionPrefix of finalCutoverRevocations) {
    assert.ok(
      revoke.includes(`REVOKE ALL ON FUNCTION ${functionPrefix}`),
      `Final cutover must retire ${functionPrefix}`,
    );
  }
});
