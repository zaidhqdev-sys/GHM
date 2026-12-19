#!/usr/bin/env node
// Audited, fail-closed provisioning of the two database-held HMAC secrets:
//   capability  -> ghm.actor_gateway_capability_assertion_secret   (Batch 4  / 20261111020000)
//   attestation -> ghm.storage_provider_workflow_attestation_secret (Batch 10 / 20261112150000)
//
// Secret handling: the value is read from a hidden TTY prompt (default), stdin, or a
// 0600 file. It is NEVER accepted from argv or an environment variable, never printed,
// never written to evidence, and is sent only as a bound bytea parameter.
// Actions: status | verify | provision | rotate. Nothing here runs at import time.
import { createHash, createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOL_VERSION = 'provision-gateway-secrets/1';
export const EXIT = { OK: 0, REFUSED: 2, EXISTING_SECRET: 3, EVIDENCE_FAILED: 4 };

export const SECRETS = {
  capability: {
    table: 'ghm.actor_gateway_capability_assertion_secret',
    migration: '20261111020000',
    verifier: 'ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)',
    label: 'ghm-secret-fingerprint:v1:capability',
  },
  attestation: {
    table: 'ghm.storage_provider_workflow_attestation_secret',
    migration: '20261112150000',
    verifier: 'ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text)',
    label: 'ghm-secret-fingerprint:v1:attestation',
  },
};

export class ProvisionError extends Error {
  constructor(message, exitCode = EXIT.REFUSED) { super(message); this.exitCode = exitCode; }
}

const CANONICAL_B64_32 = /^[A-Za-z0-9+/]{43}=$/;
const REF = /^[A-Za-z0-9._:-]{6,80}$/;
const FP = /^[0-9a-f]{16}$/;
const DISPOSABLE_NAME = /(^|[_-])(qualification|qual|test|testing|disposable|sandbox)([_-]|$)/i;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

/** Returns the 32-byte key. Throws a message that never contains the input. */
export function validateSecret(encoded) {
  if (typeof encoded !== 'string' || !CANONICAL_B64_32.test(encoded)) {
    throw new ProvisionError('Secret must be canonical Base64 of exactly 32 bytes');
  }
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32 || key.toString('base64') !== encoded) {
    throw new ProvisionError('Secret must be canonical Base64 of exactly 32 bytes');
  }
  return key;
}

/** Non-reversible check value: first 8 bytes of HMAC-SHA256(secret, public label). */
export function fingerprint(key, label) {
  return createHmac('sha256', key).update(label, 'utf8').digest('hex').slice(0, 16);
}

export function parseArgs(argv) {
  const o = { flags: new Set(), values: {} };
  const valued = new Set(['secret', 'action', 'target', 'expect-host', 'expect-database', 'confirm',
    'approval-ref', 'rotation-approval-ref', 'expect-current-fingerprint', 'evidence-dir',
    'secret-file', 'ca-file']);
  const bool = new Set(['stdin', 'help']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new ProvisionError(`Unexpected argument: ${a.slice(0, 40)}`);
    const k = a.slice(2);
    if (/^(secret-value|secret-b64|value|password)/.test(k)) {
      throw new ProvisionError('Secrets are never accepted on the command line');
    }
    if (valued.has(k)) {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new ProvisionError(`--${k} needs a value`);
      o.values[k] = v; i += 1;
    } else if (bool.has(k)) o.flags.add(k);
    else throw new ProvisionError(`Unknown option --${k}`);
  }
  return o;
}

export function readSecretFromFile(file, platform = process.platform) {
  const st = fs.lstatSync(file);
  if (!st.isFile() || st.isSymbolicLink()) throw new ProvisionError('Secret file must be a regular file');
  if (st.size > 128) throw new ProvisionError('Secret file is too large');
  if (platform !== 'win32' && (st.mode & 0o077) !== 0) {
    throw new ProvisionError('Secret file must not be accessible to group or others (chmod 600)');
  }
  return stripOneNewline(fs.readFileSync(file, 'utf8'));
}

function stripOneNewline(s) { return s.replace(/\r?\n$/, ''); }

export async function readSecretFromStdin(stream = process.stdin) {
  const chunks = [];
  let total = 0;
  for await (const c of stream) { total += c.length; if (total > 256) throw new ProvisionError('Input too large'); chunks.push(c); }
  return stripOneNewline(Buffer.concat(chunks).toString('utf8'));
}

export function readSecretHidden(stdin = process.stdin, stderr = process.stderr, label = 'Secret (input hidden): ') {
  if (!stdin.isTTY) throw new ProvisionError('No terminal available for hidden input; use --stdin or --secret-file');
  return new Promise((resolve, reject) => {
    let buf = '';
    stderr.write(label);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const done = (fn, v) => { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); stderr.write('\n'); fn(v); };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return done(resolve, buf);
        if (ch === '\u0003') return done(reject, new ProvisionError('Cancelled'));
        if (ch === '\u007f' || ch === '\b') buf = buf.slice(0, -1);
        else if (buf.length < 256) buf += ch;
      }
    };
    stdin.on('data', onData);
  });
}

/** Pure guard so production vs disposable rules are unit-testable. */
export function checkTarget({ url, target, expectHost, expectDatabase, approvalRef }) {
  let u;
  try { u = new URL(url); } catch { throw new ProvisionError('GHM_MIGRATOR_DATABASE_URL is not a valid URL'); }
  const host = u.hostname;
  const db = decodeURIComponent(u.pathname.replace(/^\//, ''));
  if (u.search !== '' && !/^\?sslmode=(require|verify-full)$/.test(u.search)) {
    throw new ProvisionError('Database URL must not carry query options other than sslmode');
  }
  if (!expectHost || !expectDatabase) throw new ProvisionError('--expect-host and --expect-database are required');
  if (host !== expectHost || db !== expectDatabase) {
    throw new ProvisionError('Database URL does not match --expect-host/--expect-database');
  }
  const local = LOCAL_HOSTS.includes(host);
  if (target === 'disposable') {
    if (!local || !DISPOSABLE_NAME.test(db)) {
      throw new ProvisionError('Disposable target must be localhost with a test/qual/disposable/sandbox database name');
    }
  } else if (target === 'production') {
    if (local || DISPOSABLE_NAME.test(db)) throw new ProvisionError('Production target must not be localhost or a disposable name');
    if (!approvalRef || !REF.test(approvalRef)) throw new ProvisionError('--approval-ref (non-secret reference) is required for production');
  } else throw new ProvisionError('--target must be disposable or production');
  return { host, db, user: decodeURIComponent(u.username) };
}

export function expectedConfirm(action, secretName, db, host) {
  return `${action.toUpperCase()}:${secretName}:${db}@${host}`;
}

const LOG_GUARDS = [
  ['log_statement', (v) => v === 'none' || v === 'ddl'],
  ['log_min_duration_statement', (v) => v === '-1'],
  ['log_min_duration_sample', (v) => v === '-1'],
  ['log_parameter_max_length_on_error', (v) => v === '0'],
];

export function writeEvidence(dir, record) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const name = `gateway-secret-${record.action}-${record.secret_name}-${record.finished_at.replace(/[:.]/g, '')}-${record.outcome}.json`;
  const file = path.join(dir, name);
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  return file;
}

function selfHash() {
  try { return createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'); } catch { return null; }
}

/**
 * deps: { Client, env, readSecret(): Promise<string>, now(): Date }
 * Returns { exitCode, evidence }. Never throws with secret material.
 */
export async function run(argv, deps) {
  const startedAt = (deps.now?.() ?? new Date()).toISOString();
  const ev = {
    tool: TOOL_VERSION, tool_sha256: selfHash(), started_at: startedAt, finished_at: null,
    action: null, secret_name: null, target: null, host: null, database: null,
    approval_ref: null, rotation_approval_ref: null, session_user: null, current_user: null,
    server_version_num: null, ledger_migration_present: null, logging_guard: null,
    rows_before: null, rows_after: null, octet_length_after: null,
    fingerprint_before: null, fingerprint_after: null, fingerprint_matches_supplied: null,
    outcome: 'REFUSED', reason: null, secret_value_logged: false,
  };
  let client; let evidenceDir = deps.evidenceDir; let inTx = false; let exitCode = EXIT.REFUSED; let key = null;
  try {
    const args = parseArgs(argv);
    const v = args.values;
    if (args.flags.has('help')) throw new ProvisionError('See header of scripts/provision-gateway-secrets.mjs');
    ev.action = v.action; ev.secret_name = v.secret; ev.target = v.target;
    if (!['status', 'verify', 'provision', 'rotate'].includes(v.action ?? '')) throw new ProvisionError('--action must be status|verify|provision|rotate');
    const spec = SECRETS[v.secret ?? ''];
    if (!spec) throw new ProvisionError('--secret must be capability or attestation');
    const url = deps.env.GHM_MIGRATOR_DATABASE_URL;
    if (!url) throw new ProvisionError('GHM_MIGRATOR_DATABASE_URL is required (generic fallbacks are disabled)');
    const t = checkTarget({ url, target: v.target, expectHost: v['expect-host'], expectDatabase: v['expect-database'], approvalRef: v['approval-ref'] });
    ev.host = t.host; ev.database = t.db; ev.approval_ref = v['approval-ref'] ?? null;
    if (t.user !== 'ghm_migrator') throw new ProvisionError('Database URL must use the ghm_migrator login');
    if (v.confirm !== expectedConfirm(v.action, v.secret, t.db, t.host)) {
      throw new ProvisionError(`--confirm must equal ${expectedConfirm(v.action, v.secret, t.db, t.host)}`);
    }
    if (v.action === 'rotate') {
      if (!v['rotation-approval-ref'] || !REF.test(v['rotation-approval-ref'])) throw new ProvisionError('--rotation-approval-ref is required for rotate');
      if (!FP.test(v['expect-current-fingerprint'] ?? '')) throw new ProvisionError('--expect-current-fingerprint (16 hex) is required for rotate');
      ev.rotation_approval_ref = v['rotation-approval-ref'];
    } else if (v['rotation-approval-ref'] || v['expect-current-fingerprint']) {
      throw new ProvisionError('Rotation options are only valid with --action rotate');
    }
    if (!v['evidence-dir']) throw new ProvisionError('--evidence-dir is required');
    evidenceDir = v['evidence-dir'];

    let fpLocal = null;
    if (v.action !== 'status') {
      key = validateSecret(await deps.readSecret());
      fpLocal = fingerprint(key, spec.label);
    }

    const ssl = { rejectUnauthorized: true, ...(v['ca-file'] ? { ca: fs.readFileSync(v['ca-file'], 'utf8') } : {}) };
    client = new deps.Client({ connectionString: url, ssl, application_name: 'ghm-secret-provisioning' });
    await client.connect();

    const id = (await client.query('SELECT session_user AS su, current_user AS cu, current_database() AS db, current_setting(\'server_version_num\')::int AS ver')).rows[0];
    ev.session_user = id.su; ev.current_user = id.cu; ev.server_version_num = id.ver;
    if (id.su !== 'ghm_migrator' || id.cu !== 'ghm_migrator') throw new ProvisionError('Expected session_user=current_user=ghm_migrator');
    if (id.db !== t.db) throw new ProvisionError('Connected database does not match --expect-database');
    if (Math.trunc(id.ver / 10000) !== 18) throw new ProvisionError('Server is not PostgreSQL 18');

    if (v.action === 'provision' || v.action === 'rotate') {
      const g = (await client.query('SELECT name, setting FROM pg_settings WHERE name = ANY($1)', [LOG_GUARDS.map(([n]) => n)])).rows;
      const bad = LOG_GUARDS.filter(([n, ok]) => { const r = g.find((x) => x.name === n); return !r || !ok(r.setting); }).map(([n]) => n);
      ev.logging_guard = bad.length ? { pass: false, unsafe_settings: bad } : { pass: true };
      if (bad.length) throw new ProvisionError(`Server statement/parameter logging could capture the secret (${bad.join(', ')}); refusing`);
    }

    await client.query('BEGIN'); inTx = true;
    await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
    if (v.action === 'status' || v.action === 'verify') await client.query('SET TRANSACTION READ ONLY');
    await client.query('SET LOCAL ROLE ghm_schema_owner');
    const own = (await client.query('SELECT session_user AS su, current_user AS cu')).rows[0];
    if (own.su !== 'ghm_migrator' || own.cu !== 'ghm_schema_owner') throw new ProvisionError('SET ROLE ghm_schema_owner identity check failed');

    const led = await client.query('SELECT 1 FROM ghm.ghm_schema_migrations WHERE version = $1', [spec.migration]);
    ev.ledger_migration_present = led.rowCount === 1;
    if (led.rowCount !== 1) throw new ProvisionError(`Migration ${spec.migration} is not recorded in the ledger`);
    const meta = (await client.query(
      `SELECT c.relowner::regrole::text AS owner,
              (SELECT format_type(a.atttypid,a.atttypmod) FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='secret') AS coltype,
              (SELECT p.prosecdef AND p.proowner='ghm_schema_owner'::regrole FROM pg_proc p WHERE p.oid=to_regprocedure($2)) AS verifier_ok,
              has_table_privilege('ghm_runtime',c.oid,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('ghm_actor_gateway',c.oid,'SELECT,INSERT,UPDATE,DELETE')
              OR has_table_privilege('ghm_migrator',c.oid,'SELECT,INSERT,UPDATE,DELETE') AS app_roles_can_touch
         FROM pg_class c WHERE c.oid = to_regclass($1)`, [spec.table, spec.verifier])).rows[0];
    if (!meta || meta.owner !== 'ghm_schema_owner' || meta.coltype !== 'bytea') throw new ProvisionError('Secret table is missing or has an unexpected definition');
    if (meta.verifier_ok !== true) throw new ProvisionError('Verifier function is missing, not SECURITY DEFINER, or not owned by ghm_schema_owner');
    if (meta.app_roles_can_touch) throw new ProvisionError('Secret table is reachable by a non-owner role; refusing (privilege drift)');

    const snap = async () => (await client.query(
      `SELECT count(*)::int AS n, max(octet_length(secret)) AS len,
              max(substr(encode(public.hmac(convert_to($1,'UTF8'), secret, 'sha256'),'hex'),1,16)) AS fp
         FROM ${spec.table}`, [spec.label])).rows[0];
    const before = await snap();
    ev.rows_before = before.n; ev.fingerprint_before = before.fp ?? null;
    if (before.n > 1) throw new ProvisionError('Secret table holds more than one row');

    if (v.action === 'status') {
      ev.rows_after = before.n; ev.octet_length_after = before.len ?? null;
      await client.query('ROLLBACK'); inTx = false;
      ev.outcome = 'STATUS'; exitCode = EXIT.OK;
    } else if (v.action === 'verify') {
      if (before.n !== 1) throw new ProvisionError('No secret is provisioned');
      ev.fingerprint_matches_supplied = before.fp === fpLocal;
      await client.query('ROLLBACK'); inTx = false;
      if (!ev.fingerprint_matches_supplied) { ev.outcome = 'MISMATCH'; throw new ProvisionError('Supplied secret does NOT match the database value'); }
      ev.outcome = 'MATCH'; exitCode = EXIT.OK;
    } else if (v.action === 'provision') {
      const r = await client.query(`INSERT INTO ${spec.table}(singleton, secret) VALUES (true, $1) ON CONFLICT (singleton) DO NOTHING RETURNING 1`, [key]);
      if (r.rowCount !== 1) {
        ev.outcome = 'EXISTING_SECRET_NOT_REPLACED';
        throw new ProvisionError('A secret already exists; it was NOT replaced. Rotation is a separate, explicitly authorised action.', EXIT.EXISTING_SECRET);
      }
      await finish();
    } else {
      if (before.n !== 1) throw new ProvisionError('Nothing to rotate: no secret is provisioned');
      if (before.fp !== v['expect-current-fingerprint']) throw new ProvisionError('Current fingerprint does not match --expect-current-fingerprint; refusing rotation');
      if (before.fp === fpLocal) throw new ProvisionError('New secret equals the current secret; nothing to rotate');
      const r = await client.query(`UPDATE ${spec.table} SET secret = $1, created_at = clock_timestamp() WHERE singleton = true RETURNING 1`, [key]);
      if (r.rowCount !== 1) throw new ProvisionError('Rotation updated an unexpected number of rows');
      await finish();
    }

    async function finish() {
      if (deps.env.GHM_PROVISION_TEST_FAULT === 'after_write' && v.target === 'disposable') throw new ProvisionError('Induced test fault after write');
      const after = await snap();
      ev.rows_after = after.n; ev.octet_length_after = after.len; ev.fingerprint_after = after.fp;
      if (after.n !== 1 || after.len !== 32 || after.fp !== fpLocal) throw new ProvisionError('Post-write verification failed; rolling back');
      ev.fingerprint_matches_supplied = true;
      await client.query('COMMIT'); inTx = false;
      ev.outcome = v.action === 'rotate' ? 'ROTATED' : 'PROVISIONED'; exitCode = EXIT.OK;
    }
  } catch (e) {
    const wasInTx = inTx;
    if (inTx) await client?.query('ROLLBACK').catch(() => undefined);
    exitCode = e instanceof ProvisionError ? e.exitCode : EXIT.REFUSED;
    // Never surface driver messages/details: they can echo row data. Code only.
    ev.reason = e instanceof ProvisionError ? e.message : `Unexpected ${e?.code ? `database/driver error ${String(e.code).slice(0, 12)}` : 'error'}`;
    if (ev.outcome === 'REFUSED' || ev.outcome === 'STATUS') ev.outcome = (wasInTx || !(e instanceof ProvisionError)) && ev.rows_before !== null ? 'FAILED_ROLLED_BACK' : ev.outcome;
  } finally {
    key?.fill(0);
    await client?.end().catch(() => undefined);
  }
  ev.finished_at = (deps.now?.() ?? new Date()).toISOString();
  let file = null;
  try { file = ev.action && ev.secret_name && evidenceDir ? writeEvidence(evidenceDir, ev) : null; } catch { exitCode = exitCode === EXIT.OK ? EXIT.EVIDENCE_FAILED : exitCode; ev.reason = `${ev.reason ?? ''} [evidence file could not be written]`.trim(); }
  return { exitCode, evidence: ev, evidenceFile: file };
}

async function main() {
  const { default: pg } = await import('pg');
  const args = parseArgs(process.argv.slice(2));
  const v = args.values;
  const readSecret = async () => {
    if (v['secret-file']) return readSecretFromFile(v['secret-file']);
    if (args.flags.has('stdin')) return readSecretFromStdin();
    return readSecretHidden();
  };
  const res = await run(process.argv.slice(2), { Client: pg.Client, env: process.env, readSecret });
  process.stdout.write(`${JSON.stringify({ outcome: res.evidence.outcome, reason: res.evidence.reason, evidence_file: res.evidenceFile, secret_value_logged: false })}\n`);
  process.exitCode = res.exitCode;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch(() => { process.stdout.write('{"outcome":"REFUSED","reason":"startup failure"}\n'); process.exitCode = EXIT.REFUSED; });
}
