import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import {
  EXIT, checkTarget, expectedConfirm, fingerprint, parseArgs, readSecretFromFile, run, validateSecret,
} from './provision-gateway-secrets.mjs';

const good = () => randomBytes(32).toString('base64');
const URL_OK = 'postgres://ghm_migrator:x@localhost:5432/ghm_disposable_test';
const base = (extra = []) => ['--secret', 'attestation', '--action', 'provision', '--target', 'disposable',
  '--expect-host', 'localhost', '--expect-database', 'ghm_disposable_test',
  '--confirm', expectedConfirm('provision', 'attestation', 'ghm_disposable_test', 'localhost'), ...extra];

test('validateSecret accepts only canonical base64 of exactly 32 bytes', () => {
  assert.equal(validateSecret(good()).length, 32);
  const k = randomBytes(32).toString('base64');
  for (const bad of [
    '', 'abc', randomBytes(16).toString('base64'), randomBytes(33).toString('base64'), randomBytes(64).toString('base64'),
    k.slice(0, -1), `${k}\n`, ` ${k}`, k.replace(/\+/g, '-').replace(/\//g, '_') + 'x', 'A'.repeat(44),
    `${'A'.repeat(42)}B=`, // non-canonical trailing bits
    null, undefined, 42,
  ]) assert.throws(() => validateSecret(bad), /canonical Base64/, String(bad).slice(0, 8));
});

test('validation errors never echo the supplied value', () => {
  const v = `${randomBytes(20).toString('base64')}`;
  try { validateSecret(v); assert.fail('should throw'); } catch (e) { assert.ok(!e.message.includes(v)); }
});

test('fingerprint is 16 hex, deterministic, label-separated and does not contain the secret', () => {
  const k = randomBytes(32);
  const a = fingerprint(k, 'ghm-secret-fingerprint:v1:capability');
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(a, fingerprint(k, 'ghm-secret-fingerprint:v1:capability'));
  assert.notEqual(a, fingerprint(k, 'ghm-secret-fingerprint:v1:attestation'));
  assert.ok(!k.toString('hex').includes(a) && !k.toString('base64').includes(a));
});

test('secrets are refused on the command line', () => {
  for (const f of ['--secret-value', '--secret-b64', '--value', '--password']) {
    assert.throws(() => parseArgs([f, good()]), /never accepted on the command line/);
  }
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
  assert.equal(checkTarget({ ...prod, approvalRef: 'OWNER-APPROVAL-1' }).db, 'ghm_db');
  assert.throws(() => checkTarget({ ...prod, url: 'postgres://ghm_migrator:x@localhost/ghm_db', expectHost: 'localhost', approvalRef: 'OWNER-APPROVAL-1' }), /Production target must not be localhost/);
  assert.throws(() => checkTarget({ ...ok, url: `${URL_OK}?options=-c%20log_statement%3Dall` }), /query options/);
});

test('secret file must not be group/other accessible', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pgs-'));
  const f = path.join(d, 's'); fs.writeFileSync(f, `${good()}\n`, { mode: 0o644 }); fs.chmodSync(f, 0o644);
  assert.throws(() => readSecretFromFile(f, 'linux'), /chmod 600/);
  fs.chmodSync(f, 0o600);
  assert.equal(validateSecret(readSecretFromFile(f, 'linux')).length, 32);
  const l = path.join(d, 'l'); fs.symlinkSync(f, l);
  assert.throws(() => readSecretFromFile(l, 'linux'), /regular file/);
  fs.rmSync(d, { recursive: true, force: true });
});

class NeverConnect { constructor() { throw new Error('must not connect'); } }
const refuse = async (argv, env = { GHM_MIGRATOR_DATABASE_URL: URL_OK }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pgs-ev-'));
  const secret = good();
  const r = await run([...argv, '--evidence-dir', dir], { Client: NeverConnect, env, readSecret: async () => secret });
  const text = r.evidenceFile ? fs.readFileSync(r.evidenceFile, 'utf8') : '';
  assert.ok(!text.includes(secret) && !text.includes(Buffer.from(secret, 'base64').toString('hex')));
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
};

test('every pre-connection refusal exits 2, never connects, and writes secret-free evidence', async () => {
  for (const argv of [
    base().filter((x) => x !== '--confirm' && x !== expectedConfirm('provision', 'attestation', 'ghm_disposable_test', 'localhost')),
    base().map((x) => (x === 'attestation' ? 'bogus' : x)),
    base().map((x) => (x === 'provision' ? 'delete' : x)),
    [...base(), '--rotation-approval-ref', 'ABC-123456'],
    base().map((x) => (x === 'disposable' ? 'production' : x)),
  ]) { const r = await refuse(argv); assert.equal(r.exitCode, EXIT.REFUSED); }
  assert.equal((await refuse(base(), {})).exitCode, EXIT.REFUSED);
  assert.equal((await refuse(base(), { GHM_MIGRATOR_DATABASE_URL: URL_OK.replace('ghm_migrator', 'ghm_runtime') })).exitCode, EXIT.REFUSED);
});

test('rotation requires its own approval reference and current fingerprint', async () => {
  const rot = ['--secret', 'attestation', '--action', 'rotate', '--target', 'disposable', '--expect-host', 'localhost',
    '--expect-database', 'ghm_disposable_test', '--confirm', expectedConfirm('rotate', 'attestation', 'ghm_disposable_test', 'localhost')];
  assert.match((await refuse(rot)).evidence.reason, /rotation-approval-ref/);
  assert.match((await refuse([...rot, '--rotation-approval-ref', 'ABC-123456'])).evidence.reason, /expect-current-fingerprint/);
});

test('malformed input is rejected before any connection', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pgs-ev-'));
  for (const bad of ['not-base64', randomBytes(16).toString('base64')]) {
    const r = await run([...base(), '--evidence-dir', dir], { Client: NeverConnect, env: { GHM_MIGRATOR_DATABASE_URL: URL_OK }, readSecret: async () => bad });
    assert.equal(r.exitCode, EXIT.REFUSED);
    assert.match(r.evidence.reason, /canonical Base64/);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('source never writes the secret to output and never reads it from env/argv', () => {
  const src = fs.readFileSync(new URL('./provision-gateway-secrets.mjs', import.meta.url), 'utf8');
  assert.ok(!/process\.env\.[A-Z_]*SECRET/.test(src));
  assert.ok(!/console\.(log|error|info|warn)/.test(src));
  assert.ok(!/ON CONFLICT[^`]*DO UPDATE/.test(src), 'provision must never upsert');
  assert.match(src, /DO NOTHING RETURNING/);
});
