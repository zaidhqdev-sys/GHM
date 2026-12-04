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
  assert.match(v1, /ghm-actor-gateway:v1\\|/);
  assert.match(v2, /ghm-actor-gateway:v2\\|/);
  assert.match(revoke, /ghm\\.assert_actor_gateway_capability\\(bigint,text,bigint,uuid,text,text\\)/);
});

test('v2 replacement preserves context binding and removes obsolete v1 wrapper signatures', () => {
  assert.match(v2, /p_context::jsonb<>jsonb_build_object/);
  assert.match(v2, /encode\\(convert_to\\(p_context,'UTF8'\\),'hex'\\)/);
  assert.match(v2, /Actor assertion context mismatch/);
  assert.match(v2, /Actor assertion replay detected/);
  assert.match(v2, /REVOKE ALL ON FUNCTION ghm\\.gateway_list_capabilities/);
  assert.match(v2, /GRANT EXECUTE ON FUNCTION ghm\\.gateway_list_capabilities\\(bigint,bigint,uuid,text,text\\) TO ghm_actor_gateway/);
  assert.doesNotMatch(v2, /GRANT EXECUTE ON FUNCTION ghm\\.gateway_list_capabilities\\(bigint,bigint,uuid,text\\) TO ghm_actor_gateway/);
});

test('Runtime grant revocation requires the v2 verifier and all four context-bound wrappers first', () => {
  for (const signature of [
    'ghm.gateway_list_capabilities(bigint,bigint,uuid,text,text)',
    'ghm.gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_update_capability_draft(bigint,bigint,uuid,text,text,uuid,text,text,text,uuid,integer,text,integer)',
    'ghm.gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,text,uuid,text,uuid,integer)',
  ]) assert.ok(revoke.includes(signature), `Missing required v2 wrapper: ${signature}`);
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.create_capability_draft/);
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.update_capability_draft/);
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.transition_capability_lifecycle/);
});

test('the final-state disposable qualifier exercises v2 gateway calls and rejects direct Runtime legacy RPCs', () => {
  const qualifier = readFileSync('scripts/qualify-capability-catalogue-governance.mjs', 'utf8');
  assert.match(qualifier, /ghm-actor-gateway:v2\\|/);
  assert.match(qualifier, /DATABASE REJECTS CAPABILITY REQUEST SUBSTITUTION PASS/);
  assert.match(qualifier, /DATABASE REJECTS REPLAYED ACTOR ASSERTION PASS/);
  assert.match(qualifier, /RUNTIME LEGACY CREATE FUNCTION DENIAL PASS/);
  assert.match(qualifier, /GATEWAY ADMIN DRAFT CREATE POSITIVE PASS/);
});
