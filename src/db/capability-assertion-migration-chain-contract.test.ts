import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const v1 = readFileSync(
  'database/migrations/20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql',
  'utf8',
);
const v2 = readFileSync(
  'database/migrations/20261111060000_bind_gateway_assertions_to_request_context.sql',
  'utf8',
);
const revoke = readFileSync(
  'database/migrations/20261117020000_revoke_runtime_capability_governance.sql',
  'utf8',
);

const capabilityFunctions = [
  'gateway_list_capabilities',
  'gateway_create_capability_draft',
  'gateway_update_capability_draft',
  'gateway_transition_capability_lifecycle',
];

test('capability assertion migrations preserve the ordered v1 -> v2 -> Runtime revoke sequence', () => {
  assert.ok('20261111020000' < '20261111060000');
  assert.ok('20261111060000' < '20261117020000');
  assert.match(v1, /ghm-actor-gateway:v1\\|/);
  assert.match(v2, /ghm-actor-gateway:v2\\|/);
  assert.match(revoke, /Signed capability assertion verifier and all four gateway operations must exist/);
});

test('v2 replaces every capability wrapper with a context-bearing signature', () => {
  for (const name of capabilityFunctions) {
    assert.match(v2, new RegExp(`CREATE FUNCTION ghm\\.${name}\\(`));
    assert.match(v2, new RegExp(`GRANT EXECUTE ON FUNCTION ghm\\.${name}\\(`));
  }
  assert.match(v2, /p_context::jsonb<>jsonb_build_object/);
  assert.match(v2, /encode\\(convert_to\\(p_context,'UTF8'\\),'hex'\\)/);
  assert.match(v2, /Actor assertion context mismatch/);
});

test('Runtime revocation is downstream of v2 and removes only legacy direct capability RPC access', () => {
  for (const name of capabilityFunctions) {
    assert.match(revoke, new RegExp(`to_regprocedure\\('ghm\\.${name}\\(`));
  }
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.create_capability_draft/);
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.update_capability_draft/);
  assert.match(revoke, /REVOKE ALL ON FUNCTION ghm\\.transition_capability_lifecycle/);
  assert.match(revoke, /has_function_privilege\\(v_gateway_role,v_function,'EXECUTE'\\)/);
  assert.match(revoke, /has_function_privilege\\(v_runtime_role,v_function,'EXECUTE'\\)/);
});
