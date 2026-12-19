// Tests for provision-gateway-secrets/2. Windows behaviour is SIMULATED here (canned icacls output):
// no real Windows runner is available in this environment.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import {
  EXIT, SECRETS, TOOL_VERSION, parseTrustedRoles, checkTarget, checkWindowsAclPolicy, classifyReconciliation, evaluateLogging, expectedConfirm,
  findDanglingIntents, settledRunIds, fingerprint, isDefiniteNonCommit, parseArgs, parseIcacls, readSecretFromFile, run, validateSecret,
} from './provision-gateway-secrets.mjs';

const good = () => randomBytes(32).toString('base64');
const URL_OK = 'postgres://ghm_migrator:x@localhost:5432/ghm_disposable_test';
const tmp = (p = 'pgs-') => fs.mkdtempSync(path.join(os.tmpdir(), p));
const base = (action = 'provision', secret = 'attestation', extra = []) => ['--secret', secret, '--action', action, '--target', 'disposable',
  '--expect-host', 'localhost', '--expect-database', 'ghm_disposable_test',
  '--confirm', expectedConfirm(action, secret, 'ghm_disposable_test', 'localhost'), ...extra];

test('tool is version 2 and the capability verifier is the Batch 5 six-argument contract', () => {
  assert.equal(TOOL_VERSION, 'provision-gateway-secrets/2');
  assert.equal(SECRETS.capability.verifier, 'ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)');
  assert.equal(SECRETS.attestation.verifier, 'ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text)');
});

test('validateSecret accepts only canonical base64 of exactly 32 bytes', () => {
  assert.equal(validateSecret(good()).length, 32);
  const k = randomBytes(32).toString('base64');
  for (const bad of ['', 'abc', randomBytes(16).toString('base64'), randomBytes(33).toString('base64'), randomBytes(64).toString('base64'),
    k.slice(0, -1), `${k}\n`, ` ${k}`, `${k.replace(/\+/g, '-').replace(/\//g, '_')}x`, 'A'.repeat(44), `${'A'.repeat(42)}B=`, null, undefined, 42]) {
    assert.throws(() => validateSecret(bad), /canonical Base64/, String(bad).slice(0, 8));
  }
});

test('validation errors never echo the supplied value', () => {
  const v = randomBytes(20).toString('base64');
  try { validateSecret(v); assert.fail('should throw'); } catch (e) { assert.ok(!e.message.includes(v)); }
});

test('fingerprint is 16 hex, deterministic, label-separated and does not contain the secret', () => {
  const k = randomBytes(32);
  const a = fingerprint(k, 'ghm-secret-fingerprint:v1:capability');
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(a, fingerprint(k, 'ghm-secret-fingerprint:v1:capability'));
  assert.notEqual(a, fingerprint(k, 'ghm-secret-fingerprint:v1:attestation'));
});

test('secrets are refused on the command line', () => {
  for (const f of ['--secret-value', '--secret-b64', '--value', '--password']) assert.throws(() => parseArgs([f, good()]), /never accepted on the command line/);
  assert.throws(() => parseArgs(['positional']), /Unexpected argument/);
  assert.throws(() => parseArgs(['--bogus']), /Unknown option/);
});

test('checkTarget enforces disposable and production rules', () => {
  const ok = { url: URL_OK, target: 'disposable', expectHost: 'localhost', expectDatabase: 'ghm_disposable_test' };
  assert.equal(checkTarget(ok).db, 'ghm_disposable_test');
  assert.throws(() => checkTarget({ ...ok, expectHost: 'other' }), /does not match/);
  assert.throws(() => checkTarget({ ...ok, expectDatabase: 'ghm_db' }), /does not match/);
  assert.throws(() => checkTarget({ ...ok, url: 'postgres://ghm_migrator:x@db.example.com/ghm_disposable_test', expectHost: 'db.example.com' }), /Disposable target must be localhost/);
  assert.throws(() => checkTarget({ ...ok, url: 'postgres://ghm_migrator:x@localhost/ghm_db', expectDatabase: 'ghm_db' }), /Disposable target/);
  const prod = { url: 'postgres://ghm_migrator:x@dpg-abc.frankfurt-postgres.render.com/ghm_db', target: 'production', expectHost: 'dpg-abc.frankfurt-postgres.render.com', expectDatabase: 'ghm_db' };
  assert.throws(() => checkTarget(prod), /approval-ref/);
  assert.equal(checkTarget({ ...prod, approvalRef: 'OWNER-REF-1' }).db, 'ghm_db');
  assert.throws(() => checkTarget({ ...prod, url: 'postgres://ghm_migrator:x@localhost/ghm_db', expectHost: 'localhost', approvalRef: 'OWNER-REF-1' }), /Production target must not be localhost/);
  assert.throws(() => checkTarget({ ...ok, url: `${URL_OK}?options=-c%20log_statement%3Dall` }), /query options/);
});

test('POSIX secret file: group/other access, symlink, non-regular and ownership are refused', { skip: process.platform === 'win32' }, () => {
  const d = tmp(); const f = path.join(d, 's'); fs.writeFileSync(f, `${good()}\n`, { mode: 0o644 }); fs.chmodSync(f, 0o644);
  assert.throws(() => readSecretFromFile(f), /chmod 600/);
  fs.chmodSync(f, 0o600);
  assert.equal(validateSecret(readSecretFromFile(f)).length, 32);
  const l = path.join(d, 'l'); fs.symlinkSync(f, l);
  assert.throws(() => readSecretFromFile(l), /missing, unreadable or a symlink/);
  assert.throws(() => readSecretFromFile(d), /regular file|could not be opened/);
  assert.throws(() => readSecretFromFile(path.join(d, 'absent')), /could not be opened/);
  fs.rmSync(d, { recursive: true, force: true });
});

const ICACLS_OK = (f) => `${f} NT AUTHORITY\\SYSTEM:(F)\n${' '.repeat(f.length)} BUILTIN\\Administrators:(F)\n${' '.repeat(f.length)} DESKTOP\\operator:(R,W)\n\nSuccessfully processed 1 files; Failed processing 0 files\n`;
test('SIMULATED Windows: ACL policy accepts only current user, SYSTEM and Administrators and fails closed otherwise', () => {
  const f = 'C:\\secrets\\gw.txt';
  assert.deepEqual(parseIcacls(ICACLS_OK(f), f).unparsed, []);
  assert.doesNotThrow(() => checkWindowsAclPolicy(parseIcacls(ICACLS_OK(f), f), 'DESKTOP\\operator'));
  assert.doesNotThrow(() => checkWindowsAclPolicy(parseIcacls(ICACLS_OK(f), f), 'desktop\\OPERATOR'));
  for (const extra of ['Everyone:(R)', 'BUILTIN\\Users:(I)(RX)', 'NT AUTHORITY\\Authenticated Users:(M)', 'DESKTOP\\other:(F)']) {
    const out = ICACLS_OK(f).replace('\nSuccessfully', `\n${' '.repeat(f.length)} ${extra}\nSuccessfully`);
    assert.throws(() => checkWindowsAclPolicy(parseIcacls(out, f), 'DESKTOP\\operator'), /accessible to other principals/, extra);
  }
  assert.throws(() => checkWindowsAclPolicy(parseIcacls(ICACLS_OK(f), f), 'DESKTOP\\someone-else'), /accessible to other principals/);
  assert.throws(() => checkWindowsAclPolicy(parseIcacls(`${f} garbled output\n`, f), 'DESKTOP\\operator'), /could not be parsed/);
  assert.throws(() => checkWindowsAclPolicy(parseIcacls('', f), 'DESKTOP\\operator'), /no entries/);
  assert.throws(() => checkWindowsAclPolicy(parseIcacls(ICACLS_OK(f), f), '\\'), /could not be determined/);
  assert.throws(() => checkWindowsAclPolicy(parseIcacls(ICACLS_OK(f).replace('(R,W)', '(DENY)(R)'), f), 'DESKTOP\\operator'), /accessible to other principals/);
});

test('SIMULATED Windows: readSecretFromFile never silently accepts an unverified file', () => {
  const d = tmp(); const f = path.join(d, 's'); fs.writeFileSync(f, `${good()}\n`, { mode: 0o600 });
  assert.throws(() => readSecretFromFile(f, 'win32', { icacls: () => { throw new Error('no icacls'); }, currentUser: 'D\\u' }), /icacls could not inspect/);
  assert.throws(() => readSecretFromFile(f, 'win32', { icacls: () => `${f} Everyone:(F)\n`, currentUser: 'D\\u' }), /accessible to other principals/);
  assert.equal(validateSecret(readSecretFromFile(f, 'win32', { icacls: () => `${f} D\\u:(F)\n NT AUTHORITY\\SYSTEM:(F)\n`, currentUser: 'D\\u' })).length, 32);
  fs.rmSync(d, { recursive: true, force: true });
});

test('logging evidence records each check performed and what is not established', () => {
  const ok = [['log_statement', 'none'], ['log_min_duration_statement', '-1'], ['log_min_duration_sample', '-1'], ['log_parameter_max_length_on_error', '0']].map(([name, setting]) => ({ name, setting }));
  const e = evaluateLogging(ok, ['', '', '']);
  assert.equal(e.pass, true); assert.ok(e.checks.length >= 6); assert.ok(e.not_established.length >= 3);
  assert.equal(JSON.stringify(e).includes('secret_value_logged'), false);
  for (const [n, bad] of [['log_statement', 'all'], ['log_statement', 'mod'], ['log_min_duration_statement', '0'], ['log_min_duration_sample', '0'], ['log_parameter_max_length_on_error', '-1']]) {
    const r = evaluateLogging(ok.map((x) => (x.name === n ? { ...x, setting: bad } : x)), ['', '', '']);
    assert.equal(r.pass, false, `${n}=${bad}`);
  }
  assert.equal(evaluateLogging(ok, ['pg_stat_statements,auto_explain', '', '']).pass, false);
  assert.equal(evaluateLogging(ok, ['', 'pgaudit', '']).pass, false);
  assert.equal(evaluateLogging(ok.slice(1), ['', '', '']).pass, false, 'a missing setting fails closed');
});

test('commit classification: only definitive SQLSTATEs prove a non-commit', () => {
  for (const code of ['40001', '40P01', '23505', '23514']) assert.equal(isDefiniteNonCommit({ code }), true, code);
  for (const code of ['ECONNRESET', '57P01', '08006', '08000', '53300', undefined, 'XX000']) assert.equal(isDefiniteNonCommit({ code }), false, String(code));
});

test('reconciliation classification', () => {
  const prov = { action: 'provision', fingerprint_planned: 'aaaaaaaaaaaaaaaa' };
  assert.equal(classifyReconciliation(prov, { n: 0, fp: null }), 'NOT_COMMITTED');
  assert.equal(classifyReconciliation(prov, { n: 1, fp: 'aaaaaaaaaaaaaaaa' }), 'COMMITTED_MATCHES_INTENT');
  assert.equal(classifyReconciliation(prov, { n: 1, fp: 'bbbbbbbbbbbbbbbb' }), 'UNDETERMINED_OTHER_VALUE_PRESENT');
  const rot = { action: 'rotate', fingerprint_planned: 'aaaaaaaaaaaaaaaa', fingerprint_before: 'bbbbbbbbbbbbbbbb' };
  assert.equal(classifyReconciliation(rot, { n: 1, fp: 'aaaaaaaaaaaaaaaa' }), 'COMMITTED_MATCHES_INTENT');
  assert.equal(classifyReconciliation(rot, { n: 1, fp: 'bbbbbbbbbbbbbbbb' }), 'NOT_COMMITTED');
  assert.equal(classifyReconciliation(rot, { n: 1, fp: 'cccccccccccccccc' }), 'UNDETERMINED_OTHER_VALUE_PRESENT');
  assert.equal(classifyReconciliation(rot, { n: 0, fp: null }), 'UNDETERMINED_OTHER_VALUE_PRESENT');
});

test('a final record with commit_state unknown does NOT settle its intent; only a reconcile record does', () => {
  const d = tmp('pgs-ev-');
  fs.writeFileSync(path.join(d, 'a.intent.json'), JSON.stringify({ record_kind: 'intent', run_id: 'u1', secret_name: 'attestation', database: 'db1' }));
  fs.writeFileSync(path.join(d, 'a.final.json'), JSON.stringify({ run_id: 'u1', commit_state: 'unknown', outcome: 'COMMIT_OUTCOME_UNKNOWN' }));
  assert.equal(settledRunIds(d).has('u1'), false); assert.equal(findDanglingIntents(d, 'attestation', 'db1').length, 1);
  fs.writeFileSync(path.join(d, 'b.final.json'), JSON.stringify({ run_id: 'u2', reconciles_run_id: 'u1', commit_state: 'not_applicable_read_only' }));
  assert.equal(settledRunIds(d).has('u1'), true); assert.equal(findDanglingIntents(d, 'attestation', 'db1').length, 0);
  fs.rmSync(d, { recursive: true, force: true });
});

test('dangling intents are detected until a final or reconcile record names them', () => {
  const d = tmp('pgs-ev-');
  const intent = { record_kind: 'intent', run_id: 'r1', secret_name: 'attestation', database: 'db1' };
  fs.writeFileSync(path.join(d, 'gateway-secret-provision-attestation-r1.intent.json'), JSON.stringify(intent));
  fs.writeFileSync(path.join(d, 'other.intent.json'), JSON.stringify({ ...intent, run_id: 'r2', secret_name: 'capability' }));
  assert.equal(findDanglingIntents(d, 'attestation', 'db1').length, 1);
  assert.equal(findDanglingIntents(d, 'attestation', 'otherdb').length, 0);
  fs.writeFileSync(path.join(d, 'x.final.json'), JSON.stringify({ run_id: 'r9', reconciles_run_id: 'r1' }));
  assert.equal(findDanglingIntents(d, 'attestation', 'db1').length, 0);
  fs.writeFileSync(path.join(d, 'broken.intent.json'), '{not json');
  assert.equal(findDanglingIntents(d, 'attestation', 'db1').length, 1, 'an unreadable intent fails closed');
  fs.rmSync(d, { recursive: true, force: true });
});

class NeverConnect { constructor() { throw new Error('must not connect'); } }
const refuse = async (argv, env = { GHM_MIGRATOR_DATABASE_URL: URL_OK }, withDir = true) => {
  const dir = tmp('pgs-ev-'); const secret = good();
  const r = await run(withDir ? [...argv, '--evidence-dir', dir] : argv, { Client: NeverConnect, env, readSecret: async () => secret });
  const text = r.evidenceFile ? fs.readFileSync(r.evidenceFile, 'utf8') : '';
  assert.ok(!text.includes(secret) && !text.includes(Buffer.from(secret, 'base64').toString('hex')));
  fs.rmSync(dir, { recursive: true, force: true });
  return Object.assign(r, { text });
};

test('every pre-connection refusal exits 2, never connects, and writes secret-free evidence', async () => {
  const noConfirm = base().filter((x, i, a) => x !== '--confirm' && a[i - 1] !== '--confirm');
  for (const argv of [noConfirm, base().map((x) => (x === 'attestation' ? 'bogus' : x)), base().map((x) => (x === 'provision' ? 'delete' : x)),
    [...base(), '--rotation-approval-ref', 'ABC-123456'], base().map((x) => (x === 'disposable' ? 'production' : x))]) {
    assert.equal((await refuse(argv)).exitCode, EXIT.REFUSED);
  }
  assert.equal((await refuse(base(), {})).exitCode, EXIT.REFUSED);
  assert.equal((await refuse(base(), { GHM_MIGRATOR_DATABASE_URL: URL_OK.replace('ghm_migrator', 'ghm_runtime') })).exitCode, EXIT.REFUSED);
});

test('refusal evidence is written when a directory was given and carries no secret-value claim', async () => {
  const r = await refuse(noConfirmArgs());
  assert.ok(r.evidenceFile); const j = JSON.parse(r.text);
  assert.equal(j.tool, TOOL_VERSION); assert.equal('secret_value_logged' in j, false);
  assert.equal(j.approval_refs_are_operator_supplied_audit_references_not_proof_of_authorisation, true);
});
function noConfirmArgs() { return base().filter((x, i, a) => x !== '--confirm' && a[i - 1] !== '--confirm'); }

test('an unknown --secret never becomes part of an evidence file name', async () => {
  const dir = tmp('pgs-ev-');
  const r = await run([...base('provision', '../../x'), '--evidence-dir', dir], { Client: NeverConnect, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK }, readSecret: async () => good() });
  assert.equal(r.exitCode, EXIT.REFUSED); assert.equal(fs.readdirSync(dir).length, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('rotation requires its own audit reference and current fingerprint; reconcile needs an intent file', async () => {
  const rot = base('rotate');
  assert.match((await refuse(rot)).evidence.reason, /rotation-approval-ref/);
  assert.match((await refuse([...rot, '--rotation-approval-ref', 'ABC-123456'])).evidence.reason, /expect-current-fingerprint/);
  assert.match((await refuse(base('reconcile'))).evidence.reason, /--intent-file is required/);
});

test('malformed input is rejected before any connection', async () => {
  const dir = tmp('pgs-ev-');
  for (const bad of ['not-base64', randomBytes(16).toString('base64')]) {
    const r = await run([...base(), '--evidence-dir', dir], { Client: NeverConnect, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK }, readSecret: async () => bad });
    assert.equal(r.exitCode, EXIT.REFUSED); assert.match(r.evidence.reason, /canonical Base64/);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a dangling intent blocks further mutation before any secret is read or connection made', async () => {
  const dir = tmp('pgs-ev-');
  fs.writeFileSync(path.join(dir, 'gateway-secret-provision-attestation-r1.intent.json'), JSON.stringify({ record_kind: 'intent', run_id: 'r1', secret_name: 'attestation', database: 'ghm_disposable_test' }));
  let read = false;
  const r = await run([...base(), '--evidence-dir', dir], { Client: NeverConnect, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK }, readSecret: async () => { read = true; return good(); } });
  assert.equal(r.exitCode, EXIT.REFUSED); assert.match(r.evidence.reason, /Unreconciled intent/); assert.equal(read, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---- protocol tests with a scripted fake client (the live suite runs the real SQL) ----
function fakeClient({ commitError = null, failOn = null, snapshots } = {}) {
  const log = []; let snapIdx = 0;
  return class Fake {
    constructor() { this.log = log; Fake.last = this; }
    on() {}
    async connect() {}
    async end() {}
    async query(sql, params) {
      const s = String(sql).replace(/\s+/g, ' ').trim(); log.push(s.split(' ')[0] + (s.startsWith('INSERT') ? ' INSERT' : ''));
      if (failOn && failOn(s)) { const e = new Error('boom'); e.code = 'XX000'; throw e; }
      if (s === 'COMMIT' && commitError) { throw commitError; }
      if (s.includes('pg_stat_ssl')) return { rows: [{ su: 'ghm_migrator', cu: 'ghm_migrator', db: 'ghm_disposable_test', ver: 180006, tls: true }] };
      if (s.includes('FROM pg_settings WHERE name = ANY')) return { rows: [['log_statement', 'none'], ['log_min_duration_statement', '-1'], ['log_min_duration_sample', '-1'], ['log_parameter_max_length_on_error', '0']].map(([name, setting]) => ({ name, setting })) };
      if (s.includes('FROM pg_settings WHERE name = $1')) return { rows: [{ setting: '' }] };
      if (s === 'SELECT session_user AS su, current_user AS cu') return { rows: [{ su: 'ghm_migrator', cu: 'ghm_schema_owner' }] };
      if (s.includes('ghm_schema_migrations')) return { rowCount: 1, rows: [{}] };
      if (s.includes('relkind') && s.includes('coltype')) return { rows: [{ oid: 1, relkind: 'r', relpersistence: 'p', relispartition: false, relhassubclass: false, owner: 'ghm_schema_owner', coltype: 'bytea' }] };
      if (s.includes('FROM pg_class t, pg_roles r')) return { rows: [{ rolname: 'ghm_runtime', privs: [], member_of_owner: false }] };
      if (s.includes('aclexplode(coalesce(c.relacl')) return { rows: [] };
      if (s.includes('attacl IS NOT NULL')) return { rows: [{ n: 0 }] };
      if (s.includes('FROM pg_trigger')) return { rows: [{ triggers: 0, rules: 0, policies: 0, pub_tables: 0, pub_all: 0, pub_schema: 0 }] };
      if (s.includes('FROM pg_proc p')) return { rows: [{ prosecdef: true, owner: 'ghm_schema_owner', rt: false, mg: false, gw: s ? undefined : 0, pub: false }].map((r) => ({ ...r, gw: this.gw ?? false })) };
      if (s.includes('count(*)::int AS n FROM pg_roles') || s.includes('FROM pg_roles WHERE rolsuper')) return { rows: [{ n: 1 }] };
      if (s.includes('max(octet_length(secret))')) { const r = snapshots[Math.min(snapIdx, snapshots.length - 1)]; snapIdx += 1; return { rows: [r] }; }
      if (s.startsWith('INSERT') || s.startsWith('UPDATE')) return { rowCount: 1, rows: [{}] };
      return { rows: [], rowCount: 0 };
    }
  };
}

const runFake = async (opts, extraArgs = [], secret = good(), action = 'provision', env = {}) => {
  const dir = tmp('pgs-ev-'); const key = validateSecret(secret); const fp = fingerprint(key, SECRETS.attestation.label);
  const Client = fakeClient({ ...opts, snapshots: opts.snapshots?.(fp) ?? [{ n: 0, len: null, fp: null }, { n: 1, len: 32, fp }] });
  const r = await run([...base(action), ...extraArgs, '--evidence-dir', dir], { Client, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK, ...env }, readSecret: async () => secret });
  return { r, dir, log: Client.last?.log, secret, fp };
};

test('protocol: success writes intent BEFORE mutation and a final record; no secret in either', async () => {
  const { r, dir, log, secret } = await runFake({});
  assert.equal(r.exitCode, EXIT.OK); assert.equal(r.evidence.outcome, 'PROVISIONED'); assert.equal(r.evidence.commit_state, 'committed');
  const names = fs.readdirSync(dir); assert.equal(names.filter((n) => n.endsWith('.intent.json')).length, 1); assert.equal(names.filter((n) => n.endsWith('.final.json')).length, 1);
  for (const n of names) { const t = fs.readFileSync(path.join(dir, n), 'utf8'); assert.ok(!t.includes(secret) && !t.includes(Buffer.from(secret, 'base64').toString('hex'))); }
  assert.ok(log.indexOf('COMMIT') > log.indexOf('INSERT'));
  assert.equal(findDanglingIntents(dir, 'attestation', 'ghm_disposable_test').length, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: intent cannot be written -> rolled back, no INSERT issued', async () => {
  const dir = tmp('pgs-ev-'); const secret = good(); const fp = fingerprint(validateSecret(secret), SECRETS.attestation.label);
  const Client = fakeClient({ snapshots: [{ n: 0, len: null, fp: null }, { n: 1, len: 32, fp }] });
  fs.chmodSync(dir, 0o500);
  const r = await run([...base(), '--evidence-dir', dir], { Client, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK }, readSecret: async () => secret });
  fs.chmodSync(dir, 0o700);
  if (process.getuid?.() === 0) { fs.rmSync(dir, { recursive: true, force: true }); return; } // root ignores directory modes
  assert.equal(r.exitCode, EXIT.REFUSED); assert.match(r.evidence.reason, /Intent evidence could not be written/);
  assert.ok(!Client.last.log.includes('INSERT')); assert.ok(Client.last.log.includes('ROLLBACK'));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: induced failure after write is a certain rollback (not unknown)', async () => {
  const { r, dir, log } = await runFake({}, [], good(), 'provision', { GHM_PROVISION_TEST_FAULT: 'after_write' });
  assert.equal(r.evidence.outcome, 'FAILED_NOT_COMMITTED'); assert.equal(r.evidence.commit_state, 'rolled_back');
  assert.ok(log.includes('ROLLBACK')); assert.ok(!log.includes('COMMIT'));
  assert.equal(findDanglingIntents(dir, 'attestation', 'ghm_disposable_test').length, 0, 'final record exists so the intent is settled');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: connection error at COMMIT is UNKNOWN, exits 5, never says rolled back, leaves a dangling intent', async () => {
  const { r, dir, log } = await runFake({ commitError: Object.assign(new Error('x'), { code: 'ECONNRESET' }) });
  assert.equal(r.exitCode, EXIT.COMMIT_UNKNOWN); assert.equal(r.evidence.outcome, 'COMMIT_OUTCOME_UNKNOWN'); assert.equal(r.evidence.commit_state, 'unknown');
  assert.ok(!log.includes('ROLLBACK'), 'no ROLLBACK may be attempted or claimed after COMMIT was sent');
  assert.match(r.evidence.reason, /Do NOT retry/);
  assert.equal(findDanglingIntents(dir, 'attestation', 'ghm_disposable_test').length, 1, 'the UNKNOWN run must stay unsettled until reconciled');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: a definitive server SQLSTATE at COMMIT is a confirmed non-commit', async () => {
  const { r, dir } = await runFake({ commitError: Object.assign(new Error('x'), { code: '40001' }) });
  assert.equal(r.exitCode, EXIT.REFUSED); assert.equal(r.evidence.commit_state, 'not_committed_confirmed_by_server'); assert.equal(r.evidence.outcome, 'FAILED_NOT_COMMITTED');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: final evidence write failure after commit is COMMITTED_EVIDENCE_INCOMPLETE (exit 4) and the intent stays dangling', async () => {
  const { r, dir } = await runFake({}, [], good(), 'provision', { GHM_PROVISION_TEST_FAULT: 'final_evidence_write' });
  assert.equal(r.exitCode, EXIT.EVIDENCE_FAILED); assert.equal(r.evidence.outcome, 'COMMITTED_EVIDENCE_INCOMPLETE'); assert.equal(r.evidence.commit_state, 'committed');
  assert.equal(findDanglingIntents(dir, 'attestation', 'ghm_disposable_test').length, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('protocol: test fault hooks are ignored for production targets', async () => {
  const dir = tmp('pgs-ev-');
  const r = await run([...base().map((x) => (x === 'disposable' ? 'production' : x)), '--evidence-dir', dir], { Client: NeverConnect, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK, GHM_PROVISION_TEST_FAULT: 'after_write' }, readSecret: async () => good() });
  assert.equal(r.exitCode, EXIT.REFUSED);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('privilege inspection fails closed on role privileges, owner membership, PUBLIC ACL, triggers and publications', async () => {
  const { inspectSecretObjects } = await import('./provision-gateway-secrets.mjs');
  const mk = (over) => ({ async query(sql) {
    const s = String(sql).replace(/\s+/g, ' ');
    if (s.includes('coltype')) return { rows: [{ oid: 1, relkind: 'r', relpersistence: 'p', relispartition: false, relhassubclass: false, owner: 'ghm_schema_owner', coltype: 'bytea' }] };
    if (s.includes('FROM pg_class t, pg_roles r')) return { rows: over.roles ?? [] };
    if (s.includes('aclexplode(coalesce(c.relacl')) return { rows: over.acl ?? [] };
    if (s.includes('attacl IS NOT NULL')) return { rows: [{ n: over.cols ?? 0 }] };
    if (s.includes('FROM pg_trigger')) return { rows: [{ triggers: 0, rules: 0, policies: 0, pub_tables: 0, pub_all: 0, pub_schema: 0, ...(over.aux ?? {}) }] };
    if (s.includes('FROM pg_proc p')) return { rows: [{ prosecdef: true, owner: 'ghm_schema_owner', rt: false, mg: false, gw: false, pub: false, ...(over.fn ?? {}) }] };
    return { rows: [{ n: 2 }] };
  } });
  const spec = SECRETS.attestation;
  assert.equal((await inspectSecretObjects(mk({}), spec, 'ghm_migrator')).pass, true);
  const fails = [
    { roles: [{ rolname: 'app', privs: ['TRUNCATE'], member_of_owner: false }] },
    { roles: [{ rolname: 'app', privs: ['SELECT'], member_of_owner: false }] },
    { roles: [{ rolname: 'app', privs: [], member_of_owner: true }] },
    { acl: [{ grantee: 'PUBLIC', privilege_type: 'SELECT' }] }, { cols: 1 },
    { aux: { triggers: 1 } }, { aux: { rules: 1 } }, { aux: { policies: 1 } }, { aux: { pub_tables: 1 } }, { aux: { pub_all: 1 } }, { aux: { pub_schema: 1 } },
    { fn: { pub: true } }, { fn: { rt: true } }, { fn: { mg: true } }, { fn: { gw: true } },
  ];
  for (const f of fails) assert.equal((await inspectSecretObjects(mk(f), spec, 'ghm_migrator')).pass, false, JSON.stringify(f));
  assert.equal((await inspectSecretObjects(mk({ fn: { gw: true } }), SECRETS.capability, 'ghm_migrator')).pass, true, 'capability verifier is expected to be executable by the gateway');
  assert.equal((await inspectSecretObjects(mk({ fn: { gw: false } }), SECRETS.capability, 'ghm_migrator')).pass, false);
});

test('trusted roles: explicit, bounded, never a service principal, and only suppress the owner-membership finding', async () => {
  assert.deepEqual(parseTrustedRoles(undefined), []);
  assert.deepEqual(parseTrustedRoles('ghm_db_user, ghm_app_user'), ['ghm_db_user', 'ghm_app_user']);
  for (const bad of ['', 'ghm_runtime', 'ghm_actor_gateway', 'ghm_auth_issuer', 'ghm_migrator', 'ghm_schema_owner', 'pg_read_all_data', 'a,b,c,d,e,f', 'Bad-Name', 'x;drop']) assert.throws(() => parseTrustedRoles(bad), /trusted-roles|never be declared/, bad);
  const { inspectSecretObjects } = await import('./provision-gateway-secrets.mjs');
  const client = { async query(sql) {
    const s = String(sql).replace(/\s+/g, ' ');
    if (s.includes('coltype')) return { rows: [{ oid: 1, relkind: 'r', relpersistence: 'p', relispartition: false, relhassubclass: false, owner: 'ghm_schema_owner', coltype: 'bytea' }] };
    if (s.includes('FROM pg_class t, pg_roles r')) return { rows: [{ rolname: 'ghm_db_user', privs: [], member_of_owner: true }, { rolname: 'ghm_app_user', privs: [], member_of_owner: true }, { rolname: 'bad', privs: ['SELECT'], member_of_owner: false }] };
    if (s.includes('aclexplode(coalesce(c.relacl')) return { rows: [] };
    if (s.includes('attacl IS NOT NULL')) return { rows: [{ n: 0 }] };
    if (s.includes('FROM pg_trigger')) return { rows: [{ triggers: 0, rules: 0, policies: 0, pub_tables: 0, pub_all: 0, pub_schema: 0 }] };
    if (s.includes('FROM pg_proc p')) return { rows: [{ prosecdef: true, owner: 'ghm_schema_owner', rt: false, mg: false, gw: false, pub: false }] };
    return { rows: [{ n: 1 }] };
  } };
  const a = await inspectSecretObjects(client, SECRETS.attestation, 'ghm_migrator', []);
  assert.equal(a.findings.filter((f) => /member of the table owner/.test(f)).length, 2);
  const b = await inspectSecretObjects(client, SECRETS.attestation, 'ghm_migrator', ['ghm_db_user', 'ghm_app_user']);
  assert.equal(b.findings.length, 1, 'a trusted role does not hide effective table privileges of other roles');
  assert.match(b.findings[0], /bad has effective SELECT/);
  assert.equal(b.facts.operator_declared_trusted_roles.length, 2);
});

test('source: no secret output, no env/argv secret, no upsert, no unconditional logging claim', () => {
  const src = fs.readFileSync(new URL('./provision-gateway-secrets.mjs', import.meta.url), 'utf8');
  assert.ok(!/process\.env\.[A-Z_]*SECRET/.test(src));
  assert.ok(!/console\.(log|error|info|warn)/.test(src));
  assert.ok(!/ON CONFLICT[^`]*DO UPDATE/.test(src), 'provision must never upsert');
  assert.match(src, /DO NOTHING RETURNING/);
  assert.ok(!/secret_value_logged/.test(src.replace(/\/\/.*$/gm, '')), 'no unconditional logging claim');
});
