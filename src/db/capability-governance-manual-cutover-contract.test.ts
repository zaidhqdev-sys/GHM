import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cutover = readFileSync('database/cutovers/20261111010000_revoke_legacy_capability_governance_runtime.sql', 'utf8');
const rollback = readFileSync('database/cutovers/20261204010000_restore_legacy_capability_governance_runtime.sql', 'utf8');

const legacy = [
  'ghm.create_capability_draft(bigint,text,text,text,uuid,integer,text,integer)',
  'ghm.update_capability_draft(bigint,uuid,text,text,text,uuid,integer,text,integer)',
  'ghm.transition_capability_lifecycle(bigint,uuid,text,uuid,integer)',
];
const gateway = [
  'ghm.gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,uuid,integer,text,integer)',
  'ghm.gateway_update_capability_draft(bigint,bigint,uuid,text,uuid,text,text,text,uuid,integer,text,integer)',
  'ghm.gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,uuid,text,uuid,integer)',
];

test('capability governance manual cutover is separately gated and uses exact operator identity', () => {
  assert.match(cutover, /MANUAL CUTOVER ONLY/);
  assert.match(cutover, /session_user IS DISTINCT FROM 'ghm_migrator'/);
  assert.match(cutover, /current_user IS DISTINCT FROM 'ghm_schema_owner'/);
  assert.match(cutover, /signed capability assertion verifier missing/);
  for (const signature of [...legacy, ...gateway]) assert.ok(cutover.includes(signature), signature);
});

test('capability governance cutover requires Runtime-only legacy grants and signed Gateway wrappers', () => {
  assert.match(cutover, /has_function_privilege\('ghm_runtime',v_oid,'EXECUTE'\)/);
  assert.match(cutover, /has_function_privilege\('ghm_actor_gateway',v_oid,'EXECUTE'\)/);
  assert.match(cutover, /PUBLIC EXECUTE must not be present/);
  assert.match(cutover, /legacy capability EXECUTE state is not the reviewed pre-cutover state/);
  assert.match(cutover, /aclexplode\(COALESCE/);
  assert.match(cutover, /a\.grantee='ghm_migrator'::regrole::oid/);
  assert.match(cutover, /REVOKE ALL ON FUNCTION ghm\.create_capability_draft/);
  assert.match(cutover, /REVOKE ALL ON FUNCTION ghm\.update_capability_draft/);
  assert.match(cutover, /REVOKE ALL ON FUNCTION ghm\.transition_capability_lifecycle/);
});

test('rollback restores only Runtime EXECUTE and requires the signed Gateway path to remain installed', () => {
  assert.match(rollback, /MANUAL ROLLBACK ONLY/);
  assert.match(rollback, /session_user IS DISTINCT FROM 'ghm_migrator'/);
  assert.match(rollback, /current_user IS DISTINCT FROM 'ghm_schema_owner'/);
  for (const signature of [...legacy, ...gateway]) assert.ok(rollback.includes(signature), signature);
  assert.match(rollback, /GRANT EXECUTE ON FUNCTION ghm\.create_capability_draft[^\n]* TO ghm_runtime/);
  assert.match(rollback, /GRANT EXECUTE ON FUNCTION ghm\.update_capability_draft[^\n]* TO ghm_runtime/);
  assert.match(rollback, /GRANT EXECUTE ON FUNCTION ghm\.transition_capability_lifecycle[^\n]* TO ghm_runtime/);
  assert.doesNotMatch(rollback, /GRANT EXECUTE ON FUNCTION ghm\.(?:create_capability_draft|update_capability_draft|transition_capability_lifecycle)[^\n]* TO PUBLIC/);
});
