#!/usr/bin/env node
// Audited, fail-closed provisioning of the two database-held HMAC secrets:
//   capability  -> ghm.actor_gateway_capability_assertion_secret    (created Batch 4 / 20261111020000;
//                  verifier is the Batch 5 six-argument form, 20261111060000)
//   attestation -> ghm.storage_provider_workflow_attestation_secret (Batch 10 / 20261112150000)
//
// VERSION 2. Differences from version 1 (f72adafa...): six-argument capability verifier contract,
// write-ahead audit protocol with read-only reconciliation, complete effective-privilege inspection,
// logging evidence that records the checks actually performed, fail-closed Windows ACL check.
//
// Secret handling: the value is read from a hidden TTY prompt (default), stdin (not a TTY) or a
// protected file. It is NEVER accepted from argv or an environment variable, never printed,
// never written to evidence, and is sent only as a bound bytea parameter.
//
// Actions: status | verify | provision | rotate | reconcile | check-secret-file
//
// APPROVAL REFERENCES (--approval-ref, --rotation-approval-ref) are free-text audit references
// supplied by the operator. This tool only checks their format and records them. They are NOT
// proof of authorisation and nothing here verifies that anyone approved anything.
//
// AUDIT PROTOCOL (provision / rotate):
//   1. refuse if the evidence directory holds an unreconciled intent for the same secret+database;
//   2. inside the open transaction, before the mutation, write <runid>.intent.json (exclusive create);
//      if that fails, roll back and refuse;
//   3. mutate, verify, send COMMIT; from the moment COMMIT is sent the outcome is UNKNOWN unless the
//      server returns a definitive SQLSTATE (40001, 40P01, class 23);
//   4. write <runid>.final.json. If that fails after a commit the tool reports
//      COMMITTED_EVIDENCE_INCOMPLETE (exit 4);
//   5. an intent with no final record is "dangling": the tool refuses further provision/rotate for that
//      secret+database until `--action reconcile --intent-file <file>` (read-only, needs no secret) has
//      classified it. The tool never retries a mutation after an uncertain commit.
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOL_VERSION = 'provision-gateway-secrets/2';
export const EXIT = { OK: 0, REFUSED: 2, EXISTING_SECRET: 3, EVIDENCE_FAILED: 4, COMMIT_UNKNOWN: 5 };

export const SECRETS = {
  capability: {
    table: 'ghm.actor_gateway_capability_assertion_secret',
    migration: '20261111020000',
    verifier: 'ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)',
    verifierExecutableBy: ['ghm_actor_gateway'],
    label: 'ghm-secret-fingerprint:v1:capability',
  },
  attestation: {
    table: 'ghm.storage_provider_workflow_attestation_secret',
    migration: '20261112150000',
    verifier: 'ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text)',
    verifierExecutableBy: [],
    label: 'ghm-secret-fingerprint:v1:attestation',
  },
};

export class ProvisionError extends Error {
  constructor(message, exitCode = EXIT.REFUSED) { super(message); this.exitCode = exitCode; }
}

const CANONICAL_B64_32 = /^[A-Za-z0-9+/]{43}=$/;
const REF = /^[A-Za-z0-9._:-]{6,80}$/;
const FP = /^[0-9a-f]{16}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DISPOSABLE_NAME = /(^|[_-])(qualification|qual|test|testing|disposable|sandbox)([_-]|$)/i;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];
const ACTIONS = ['status', 'verify', 'provision', 'rotate', 'reconcile', 'check-secret-file'];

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

/** Non-reversible check value: first 8 bytes of HMAC-SHA256(secret, public label). Safe only because secrets are random 32-byte values. */
export function fingerprint(key, label) {
  return createHmac('sha256', key).update(label, 'utf8').digest('hex').slice(0, 16);
}

export function parseArgs(argv) {
  const o = { flags: new Set(), values: {} };
  const valued = new Set(['secret', 'action', 'target', 'expect-host', 'expect-database', 'confirm',
    'approval-ref', 'rotation-approval-ref', 'expect-current-fingerprint', 'evidence-dir',
    'secret-file', 'ca-file', 'intent-file', 'trusted-roles']);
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

// ---------------------------------------------------------------------------------------------
// Secret file permission checks
// ---------------------------------------------------------------------------------------------

/**
 * Parse `icacls <file>` output. Returns { aces: [{principal, flags}], unparsed: [...] }.
 * Pure function: unit-tested with canned (simulated) output; see docs for the real-Windows step.
 */
export function parseIcacls(output, file) {
  const aces = []; const unparsed = [];
  const lines = String(output).split(/\r?\n/);
  for (let line of lines) {
    if (file && line.includes(file)) line = line.replace(file, '');
    line = line.trim();
    if (line === '' || /^Successfully processed \d+ files; Failed processing \d+ files$/.test(line)) continue;
    const m = /^(.+?):((?:\([A-Za-z0-9,]+\))+)$/.exec(line);
    if (m) aces.push({ principal: m[1].trim(), flags: m[2] }); else unparsed.push(line.slice(0, 60));
  }
  return { aces, unparsed };
}

/** Fail-closed ACL policy for a secret file on Windows: only the current user, SYSTEM and Administrators. */
export function checkWindowsAclPolicy(parsed, currentUser) {
  if (parsed.unparsed.length > 0) throw new ProvisionError('Windows ACL output could not be parsed; refusing (fail closed)');
  if (parsed.aces.length === 0) throw new ProvisionError('Windows ACL output contained no entries; refusing (fail closed)');
  const me = String(currentUser ?? '').toLowerCase();
  if (!me.includes('\\') || me.endsWith('\\')) throw new ProvisionError('Current Windows user could not be determined; refusing (fail closed)');
  const allowed = new Set([me, 'nt authority\\system', 'builtin\\administrators']);
  const bad = parsed.aces.filter((a) => !allowed.has(a.principal.toLowerCase()) || /\(DENY\)/i.test(a.flags));
  if (bad.length) {
    throw new ProvisionError(`Secret file is accessible to other principals: ${[...new Set(bad.map((b) => b.principal))].join(', ').slice(0, 200)} (restrict with icacls /inheritance:r /grant:r)`);
  }
}

export function readSecretFromFile(file, platform = process.platform, deps = {}) {
  if (platform === 'win32') {
    const lst = fs.lstatSync(file);
    if (!lst.isFile() || lst.isSymbolicLink()) throw new ProvisionError('Secret file must be a regular file');
    if (lst.size > 128) throw new ProvisionError('Secret file is too large');
    const run = deps.icacls ?? ((f) => execFileSync('icacls', [f], { encoding: 'utf8', windowsHide: true }));
    let out;
    try { out = run(file); } catch { throw new ProvisionError('icacls could not inspect the secret file; refusing (fail closed)'); }
    const user = deps.currentUser ?? `${process.env.USERDOMAIN ?? ''}\\${process.env.USERNAME ?? ''}`;
    checkWindowsAclPolicy(parseIcacls(out, file), user);
    return stripOneNewline(fs.readFileSync(file, 'utf8'));
  }
  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0);
  let fd;
  try { fd = fs.openSync(file, flags); } catch { throw new ProvisionError('Secret file could not be opened (missing, unreadable or a symlink)'); }
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile()) throw new ProvisionError('Secret file must be a regular file');
    if (st.size > 128) throw new ProvisionError('Secret file is too large');
    if ((st.mode & 0o077) !== 0) throw new ProvisionError('Secret file must not be accessible to group or others (chmod 600)');
    if (typeof process.getuid === 'function' && st.uid !== process.getuid()) throw new ProvisionError('Secret file must be owned by the current user');
    return stripOneNewline(fs.readFileSync(fd, 'utf8'));
  } finally { fs.closeSync(fd); }
}

function stripOneNewline(s) { return s.replace(/\r?\n$/, ''); }

export async function readSecretFromStdin(stream = process.stdin) {
  if (stream.isTTY) throw new ProvisionError('--stdin requires redirected input; use the hidden prompt on a terminal');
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
        else if (ch >= ' ' && buf.length < 256) buf += ch;
      }
    };
    stdin.on('data', onData);
  });
}

// ---------------------------------------------------------------------------------------------
// Target guard, confirm token
// ---------------------------------------------------------------------------------------------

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
    if (!approvalRef || !REF.test(approvalRef)) throw new ProvisionError('--approval-ref (non-secret operator audit reference) is required for production');
  } else throw new ProvisionError('--target must be disposable or production');
  return { host, db, user: decodeURIComponent(u.username) };
}

export function expectedConfirm(action, secretName, db, host) {
  return `${action.toUpperCase()}:${secretName}:${db}@${host}`;
}

// ---------------------------------------------------------------------------------------------
// Logging guard: records each check performed and its result (it does not claim the secret was never logged)
// ---------------------------------------------------------------------------------------------

export const LOG_GUARDS = [
  { name: 'log_statement', required: 'none or ddl', ok: (v) => v === 'none' || v === 'ddl' },
  { name: 'log_min_duration_statement', required: '-1', ok: (v) => v === '-1' },
  { name: 'log_min_duration_sample', required: '-1', ok: (v) => v === '-1' },
  { name: 'log_parameter_max_length_on_error', required: '0', ok: (v) => v === '0' },
];
const UNSAFE_PRELOAD = ['auto_explain', 'pgaudit'];
export const LOGGING_NOT_ESTABLISHED = [
  'settings are read once from this session; a superuser or a later ALTER SYSTEM/ALTER ROLE can change them afterwards',
  'extensions or hooks not named in the preload lists, proxies/poolers, platform log shipping and host-level capture are not inspected',
  'client-side exposure (terminal scrollback, shell history, clipboard, process memory, core dumps) is not covered by database checks',
  'JavaScript strings holding the secret cannot be zeroed; only the derived Buffer is cleared',
];

export function evaluateLogging(settings, preload) {
  const performed = LOG_GUARDS.map((g) => {
    const r = settings.find((x) => x.name === g.name);
    return { setting: g.name, value: r ? r.setting : null, required: g.required, pass: !!r && g.ok(r.setting) };
  });
  const libs = preload.flatMap((p) => String(p ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
  for (const lib of UNSAFE_PRELOAD) performed.push({ setting: `preload:${lib}`, value: libs.includes(lib) ? 'loaded' : 'not loaded', required: 'not loaded', pass: !libs.includes(lib) });
  return { pass: performed.every((c) => c.pass), checks: performed, not_established: LOGGING_NOT_ESTABLISHED };
}

// ---------------------------------------------------------------------------------------------
// Secret table and verifier inspection (effective privileges)
// ---------------------------------------------------------------------------------------------

const TABLE_PRIVS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'];

/**
 * Runs as ghm_schema_owner. Returns { pass, findings[], facts }. Findings contain role and object
 * names and privilege names only. PostgreSQL cannot prove a database-wide negative: see LIMITS.
 */
export const SERVICE_PRINCIPALS = ['ghm_runtime', 'ghm_actor_gateway', 'ghm_auth_issuer', 'ghm_migrator', 'ghm_schema_owner'];

/**
 * --trusted-roles NAME[,NAME]: roles the operator declares as administrators that may be members of the
 * table owner (for example the platform bootstrap role). This is an operator declaration recorded in the
 * evidence, not proof of anything. It only suppresses the owner-membership finding; effective table
 * privileges of a trusted role are still enforced. Service principals can never be declared trusted.
 */
export function parseTrustedRoles(raw) {
  if (raw === undefined) return [];
  const names = raw.split(',').map((x) => x.trim());
  if (names.length === 0 || names.length > 5 || names.some((n) => !/^[a-z_][a-z0-9_]{0,62}$/.test(n))) throw new ProvisionError('--trusted-roles must be 1 to 5 plain role names');
  const denied = names.filter((n) => SERVICE_PRINCIPALS.includes(n) || n.startsWith('pg_'));
  if (denied.length) throw new ProvisionError(`These roles can never be declared trusted: ${denied.join(', ')}`);
  return [...new Set(names)];
}

export async function inspectSecretObjects(client, spec, toolUser, trusted = []) {
  const findings = [];
  const privSql = TABLE_PRIVS.map((p) => `CASE WHEN has_table_privilege(r.oid, t.oid, '${p}') THEN '${p}' END`).join(', ');
  const colSql = ['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'].map((p) => `CASE WHEN has_any_column_privilege(r.oid, t.oid, '${p}') THEN 'column ${p}' END`).join(', ');
  const rel = (await client.query(
    `SELECT c.oid, c.relkind, c.relpersistence, c.relispartition, c.relhassubclass, c.relowner::regrole::text AS owner,
            (SELECT format_type(a.atttypid,a.atttypmod) FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='secret') AS coltype
       FROM pg_class c WHERE c.oid = to_regclass($1)`, [spec.table])).rows[0];
  if (!rel || rel.owner !== 'ghm_schema_owner' || rel.coltype !== 'bytea') throw new ProvisionError('Secret table is missing or has an unexpected definition');
  if (rel.relkind !== 'r' || rel.relpersistence !== 'p' || rel.relispartition || rel.relhassubclass) findings.push('secret table is not a plain permanent non-partitioned table');
  const roleRows = (await client.query(
    `SELECT r.rolname,
            array_remove(ARRAY[${privSql}, ${colSql}], NULL) AS privs,
            (pg_has_role(r.oid, t.relowner, 'MEMBER') AND r.rolname <> $2) AS member_of_owner
       FROM pg_class t, pg_roles r
      WHERE t.oid = to_regclass($1) AND r.oid <> t.relowner AND NOT r.rolsuper AND r.rolname !~ '^pg_'
      ORDER BY r.rolname`, [spec.table, toolUser])).rows;
  for (const r of roleRows) {
    if (r.privs.length) findings.push(`role ${r.rolname} has effective ${r.privs.join('/')}`);
    if (r.member_of_owner && !trusted.includes(r.rolname)) findings.push(`role ${r.rolname} is a member of the table owner (directly or through another role)`);
  }
  const acl = (await client.query(
    `SELECT CASE WHEN e.grantee = 0 THEN 'PUBLIC' ELSE e.grantee::regrole::text END AS grantee, e.privilege_type
       FROM pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) e
      WHERE c.oid = to_regclass($1) AND e.grantee <> c.relowner`, [spec.table])).rows;
  for (const a of acl) findings.push(`ACL entry for ${a.grantee}: ${a.privilege_type}`);
  const cols = (await client.query(`SELECT count(*)::int AS n FROM pg_attribute WHERE attrelid = to_regclass($1) AND attacl IS NOT NULL`, [spec.table])).rows[0];
  if (cols.n > 0) findings.push('column-level ACLs exist on the secret table');
  const aux = (await client.query(
    `SELECT (SELECT count(*)::int FROM pg_trigger WHERE tgrelid = to_regclass($1) AND NOT tgisinternal) AS triggers,
            (SELECT count(*)::int FROM pg_rewrite WHERE ev_class = to_regclass($1)) AS rules,
            (SELECT count(*)::int FROM pg_policy WHERE polrelid = to_regclass($1)) AS policies,
            (SELECT count(*)::int FROM pg_publication_rel WHERE prrelid = to_regclass($1)) AS pub_tables,
            (SELECT count(*)::int FROM pg_publication WHERE puballtables) AS pub_all,
            (SELECT count(*)::int FROM pg_publication_namespace WHERE pnnspid = 'ghm'::regnamespace) AS pub_schema`, [spec.table])).rows[0];
  if (aux.triggers) findings.push('user triggers exist on the secret table');
  if (aux.rules) findings.push('rewrite rules exist on the secret table');
  if (aux.policies) findings.push('row-level-security policies exist on the secret table');
  if (aux.pub_tables || aux.pub_all || aux.pub_schema) findings.push('the secret table is published to logical replication (table, ALL TABLES or schema publication)');
  const fn = (await client.query(
    `SELECT p.prosecdef, p.proowner::regrole::text AS owner,
            has_function_privilege('ghm_runtime', p.oid, 'EXECUTE') AS rt, has_function_privilege('ghm_migrator', p.oid, 'EXECUTE') AS mg,
            has_function_privilege('ghm_actor_gateway', p.oid, 'EXECUTE') AS gw,
            EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) e WHERE e.grantee = 0) AS pub
       FROM pg_proc p WHERE p.oid = to_regprocedure($1)`, [spec.verifier])).rows[0];
  if (!fn || fn.prosecdef !== true || fn.owner !== 'ghm_schema_owner') throw new ProvisionError('Verifier function is missing, not SECURITY DEFINER, or not owned by ghm_schema_owner');
  if (fn.pub || fn.rt || fn.mg) findings.push('verifier function is executable by PUBLIC, ghm_runtime or ghm_migrator');
  if (fn.gw !== spec.verifierExecutableBy.includes('ghm_actor_gateway')) findings.push('verifier EXECUTE for ghm_actor_gateway differs from the expected contract');
  const supers = (await client.query(`SELECT count(*)::int AS n FROM pg_roles WHERE rolsuper`)).rows[0].n;
  return {
    pass: findings.length === 0, findings,
    facts: {
      roles_inspected: roleRows.length, superusers_excluded: supers, privileges_checked: [...TABLE_PRIVS, 'column SELECT/INSERT/UPDATE/REFERENCES'], owner_excluded: rel.owner,
      operator_declared_trusted_roles: trusted.map((n) => ({ role: n, is_owner_member: roleRows.find((x) => x.rolname === n)?.member_of_owner ?? null, found: roleRows.some((x) => x.rolname === n) })),
      trusted_roles_are_an_operator_declaration_not_proof: true,
    },
  };
}

export const PRIVILEGE_LIMITS = [
  'superusers (and roles that can become superuser) bypass every ACL and are excluded; their count is recorded',
  'a SECURITY DEFINER function, view or extension owned by a privileged role could still expose the data; only the secret table, its ACLs, triggers, rules, policies, publications and the two verifiers are inspected',
  'event triggers, other databases on the server, physical backups, replicas and file-system access are outside the check',
  'has_table_privilege reflects the roles as they are at inspection time inside this transaction',
];

// ---------------------------------------------------------------------------------------------
// Evidence: intent / final / reconcile
// ---------------------------------------------------------------------------------------------

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }
function writeExclusive(file, record) { fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx', mode: 0o600 }); return file; }
export function evidencePath(dir, kind, action, secretName, runId) { return path.join(dir, `gateway-secret-${action}-${secretName}-${runId}.${kind}.json`); }

function readJsonSafe(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }

/**
 * Run ids that are settled. A final record settles its own run ONLY if its commit_state is not "unknown":
 * an UNKNOWN outcome stays open until a reconcile record names it.
 */
export function settledRunIds(dir) {
  const done = new Set();
  if (!fs.existsSync(dir)) return done;
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.final.json'))) {
    const j = readJsonSafe(path.join(dir, n));
    if (j?.run_id && j.commit_state !== 'unknown') done.add(j.run_id);
    if (j?.reconciles_run_id) done.add(j.reconciles_run_id);
  }
  return done;
}

/** Intents (for this secret+database) that are not settled. Unreadable files count as dangling. */
export function findDanglingIntents(dir, secretName, database) {
  if (!fs.existsSync(dir)) return [];
  const done = settledRunIds(dir);
  const dangling = [];
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.intent.json'))) {
    const j = readJsonSafe(path.join(dir, n));
    if (!j) { dangling.push({ file: n, run_id: null }); continue; }
    if (j.secret_name === secretName && j.database === database && !done.has(j.run_id)) dangling.push({ file: n, run_id: j.run_id });
  }
  return dangling;
}

/** Pure classification used by reconcile. snap = {n, fp}. */
export function classifyReconciliation(intent, snap) {
  const planned = intent.fingerprint_planned;
  const before = intent.fingerprint_before ?? null;
  if (intent.action === 'provision') {
    if (snap.n === 0) return 'NOT_COMMITTED';
    if (snap.n === 1 && snap.fp === planned) return 'COMMITTED_MATCHES_INTENT';
    return 'UNDETERMINED_OTHER_VALUE_PRESENT';
  }
  if (intent.action === 'rotate') {
    if (snap.n === 1 && snap.fp === planned) return 'COMMITTED_MATCHES_INTENT';
    if (snap.n === 1 && snap.fp === before) return 'NOT_COMMITTED';
    return 'UNDETERMINED_OTHER_VALUE_PRESENT';
  }
  return 'UNDETERMINED_OTHER_VALUE_PRESENT';
}

/** SQLSTATEs for which the server definitively reports that the transaction did not commit. */
export function isDefiniteNonCommit(e) {
  return typeof e?.code === 'string' && /^(40001|40P01|23[0-9A-Z]{3})$/.test(e.code);
}

function selfHash() {
  try { return createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'); } catch { return null; }
}

function newEvidence(runId, startedAt) {
  return {
    tool: TOOL_VERSION, tool_sha256: selfHash(), run_id: runId, record_kind: 'final',
    started_at: startedAt, finished_at: null,
    action: null, secret_name: null, target: null, host: null, database: null,
    approval_ref: null, rotation_approval_ref: null,
    approval_refs_are_operator_supplied_audit_references_not_proof_of_authorisation: true,
    session_user: null, current_user: null, server_version_num: null, tls_in_use: null,
    ledger_migration_present: null, logging_checks: null, privilege_inspection: null,
    rows_before: null, rows_after: null, octet_length_after: null,
    fingerprint_before: null, fingerprint_planned: null, fingerprint_after: null, fingerprint_matches_supplied: null,
    commit_state: 'not_started', intent_file: null, reconciles_run_id: null, classification: null,
    outcome: 'REFUSED', reason: null,
  };
}

/**
 * deps: { Client, env, readSecret(): Promise<string>, now(): Date, randomId?(): string }
 * Returns { exitCode, evidence, evidenceFile, intentFile }. Never throws with secret material.
 */
export async function run(argv, deps) {
  const startedAt = (deps.now?.() ?? new Date()).toISOString();
  const runId = deps.randomId?.() ?? randomUUID();
  const ev = newEvidence(runId, startedAt);
  let client; let evidenceDir = null; let inTx = false; let commitSent = false; let exitCode = EXIT.REFUSED; let key = null;
  let intentFile = null; let spec = null; let v = {}; let fault = null;
  const phase = { mutationAttempted: false };
  try {
    const args = parseArgs(argv);
    v = args.values;
    if (args.flags.has('help')) throw new ProvisionError('See header of scripts/provision-gateway-secrets.mjs');
    ev.action = v.action ?? null; ev.secret_name = v.secret ?? null; ev.target = v.target ?? null;
    evidenceDir = v['evidence-dir'] ?? null; // so that refusals are also recorded when a directory was given
    if (!ACTIONS.includes(v.action ?? '')) throw new ProvisionError(`--action must be one of ${ACTIONS.join('|')}`);

    if (v.action === 'check-secret-file') {
      // No database, no evidence file: validates only the file permissions and canonical form.
      if (!v['secret-file']) throw new ProvisionError('--secret-file is required');
      const k = validateSecret(readSecretFromFile(v['secret-file']));
      k.fill(0); ev.outcome = 'SECRET_FILE_OK'; exitCode = EXIT.OK; ev.finished_at = (deps.now?.() ?? new Date()).toISOString();
      return { exitCode, evidence: ev, evidenceFile: null, intentFile: null };
    }

    spec = SECRETS[v.secret ?? ''];
    if (!spec) throw new ProvisionError('--secret must be capability or attestation');
    const url = deps.env.GHM_MIGRATOR_DATABASE_URL;
    if (!url) throw new ProvisionError('GHM_MIGRATOR_DATABASE_URL is required (generic fallbacks are disabled)');
    const t = checkTarget({ url, target: v.target, expectHost: v['expect-host'], expectDatabase: v['expect-database'], approvalRef: v['approval-ref'] });
    ev.host = t.host; ev.database = t.db; ev.approval_ref = v['approval-ref'] ?? null;
    if (t.user !== 'ghm_migrator') throw new ProvisionError('Database URL must use the ghm_migrator login');
    if (v.confirm !== expectedConfirm(v.action, v.secret, t.db, t.host)) {
      throw new ProvisionError(`--confirm must equal ${expectedConfirm(v.action, v.secret, t.db, t.host)}`);
    }
    if (!v['evidence-dir']) throw new ProvisionError('--evidence-dir is required');
    evidenceDir = v['evidence-dir'];
    if (v.action === 'rotate') {
      if (!v['rotation-approval-ref'] || !REF.test(v['rotation-approval-ref'])) throw new ProvisionError('--rotation-approval-ref (operator audit reference) is required for rotate');
      if (!FP.test(v['expect-current-fingerprint'] ?? '')) throw new ProvisionError('--expect-current-fingerprint (16 hex) is required for rotate');
      ev.rotation_approval_ref = v['rotation-approval-ref'];
    } else if (v['rotation-approval-ref'] || v['expect-current-fingerprint']) {
      throw new ProvisionError('Rotation options are only valid with --action rotate');
    }
    const mutating = v.action === 'provision' || v.action === 'rotate';
    const trusted = parseTrustedRoles(v['trusted-roles']);
    fault = t.host && v.target === 'disposable' ? (deps.env.GHM_PROVISION_TEST_FAULT ?? null) : null; // disposable-only test hook

    let intentRecord = null;
    if (v.action === 'reconcile') {
      if (!v['intent-file']) throw new ProvisionError('--intent-file is required for reconcile');
      intentRecord = readJsonSafe(v['intent-file']);
      if (!intentRecord || intentRecord.record_kind !== 'intent' || !UUID.test(intentRecord.run_id ?? '')
        || intentRecord.secret_name !== v.secret || intentRecord.database !== t.db || intentRecord.host !== t.host
        || !['provision', 'rotate'].includes(intentRecord.action)) throw new ProvisionError('Intent file is not a valid intent for this secret, database and host');
      ev.reconciles_run_id = intentRecord.run_id;
      const settled = settledRunIds(evidenceDir).has(intentRecord.run_id);
      if (settled) throw new ProvisionError('That intent already has final or reconcile evidence');
    }
    if (mutating) {
      const dangling = findDanglingIntents(evidenceDir, v.secret, t.db);
      if (dangling.length) throw new ProvisionError(`Unreconciled intent record(s) exist for this secret and database (${dangling.map((d) => d.file).join(', ').slice(0, 200)}); run --action reconcile first`);
      ensureDir(evidenceDir);
    }

    let fpLocal = null;
    if (v.action === 'provision' || v.action === 'rotate' || v.action === 'verify') {
      key = validateSecret(await deps.readSecret());
      fpLocal = fingerprint(key, spec.label);
      ev.fingerprint_planned = mutating ? fpLocal : null;
    }

    const ssl = { rejectUnauthorized: true, ...(v['ca-file'] ? { ca: fs.readFileSync(v['ca-file'], 'utf8') } : {}) };
    client = new deps.Client({ connectionString: url, ssl, application_name: 'ghm-secret-provisioning' });
    client.on?.('error', () => undefined); // a dropped connection must not crash the process before evidence is written
    await client.connect();

    const id = (await client.query('SELECT session_user AS su, current_user AS cu, current_database() AS db, current_setting(\'server_version_num\')::int AS ver, COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()), false) AS tls')).rows[0];
    ev.session_user = id.su; ev.current_user = id.cu; ev.server_version_num = id.ver; ev.tls_in_use = id.tls;
    if (id.su !== 'ghm_migrator' || id.cu !== 'ghm_migrator') throw new ProvisionError('Expected session_user=current_user=ghm_migrator');
    if (id.db !== t.db) throw new ProvisionError('Connected database does not match --expect-database');
    if (Math.trunc(id.ver / 10000) !== 18) throw new ProvisionError('Server is not PostgreSQL 18');
    if (id.tls !== true) throw new ProvisionError('Connection is not encrypted with TLS');

    if (mutating) {
      const g = (await client.query('SELECT name, setting FROM pg_settings WHERE name = ANY($1)', [LOG_GUARDS.map((x) => x.name)])).rows;
      const pre = [];
      for (const n of ['shared_preload_libraries', 'session_preload_libraries', 'local_preload_libraries']) {
        const r = await client.query('SELECT setting FROM pg_settings WHERE name = $1', [n]);
        pre.push(r.rows[0]?.setting ?? '');
      }
      ev.logging_checks = evaluateLogging(g, pre);
      if (!ev.logging_checks.pass) {
        const bad = ev.logging_checks.checks.filter((c) => !c.pass).map((c) => c.setting);
        throw new ProvisionError(`Server statement/parameter logging could capture the secret (${bad.join(', ')}); refusing`);
      }
    }

    await client.query('BEGIN'); inTx = true;
    await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
    if (!mutating) await client.query('SET TRANSACTION READ ONLY');
    await client.query('SET LOCAL ROLE ghm_schema_owner');
    const own = (await client.query('SELECT session_user AS su, current_user AS cu')).rows[0];
    if (own.su !== 'ghm_migrator' || own.cu !== 'ghm_schema_owner') throw new ProvisionError('SET ROLE ghm_schema_owner identity check failed');

    const led = await client.query('SELECT 1 FROM ghm.ghm_schema_migrations WHERE version = $1', [spec.migration]);
    ev.ledger_migration_present = led.rowCount === 1;
    if (led.rowCount !== 1) throw new ProvisionError(`Migration ${spec.migration} is not recorded in the ledger`);
    const insp = await inspectSecretObjects(client, spec, id.su, trusted);
    ev.privilege_inspection = { pass: insp.pass, findings: insp.findings, facts: insp.facts, limitations: PRIVILEGE_LIMITS };
    if (!insp.pass) throw new ProvisionError(`Secret table or verifier privilege inspection failed: ${insp.findings.join('; ').slice(0, 400)}`);

    const snap = async () => (await client.query(
      `SELECT count(*)::int AS n, max(octet_length(secret)) AS len,
              max(substr(encode(public.hmac(convert_to($1,'UTF8'), secret, 'sha256'),'hex'),1,16)) AS fp
         FROM ${spec.table}`, [spec.label])).rows[0];
    const before = await snap();
    ev.rows_before = before.n; ev.fingerprint_before = before.fp ?? null;
    if (before.n > 1) throw new ProvisionError('Secret table holds more than one row');

    if (v.action === 'status') {
      ev.rows_after = before.n; ev.octet_length_after = before.len ?? null;
      await client.query('ROLLBACK'); inTx = false; ev.commit_state = 'not_applicable_read_only';
      ev.outcome = 'STATUS'; exitCode = EXIT.OK;
    } else if (v.action === 'verify') {
      if (before.n !== 1) throw new ProvisionError('No secret is provisioned');
      ev.fingerprint_matches_supplied = before.fp === fpLocal;
      await client.query('ROLLBACK'); inTx = false; ev.commit_state = 'not_applicable_read_only';
      if (!ev.fingerprint_matches_supplied) { ev.outcome = 'MISMATCH'; throw new ProvisionError('Supplied secret does NOT match the database value'); }
      ev.outcome = 'MATCH'; exitCode = EXIT.OK;
    } else if (v.action === 'reconcile') {
      ev.rows_after = before.n; ev.octet_length_after = before.len ?? null;
      await client.query('ROLLBACK'); inTx = false; ev.commit_state = 'not_applicable_read_only';
      ev.classification = classifyReconciliation(intentRecord, before);
      ev.outcome = `RECONCILED_${ev.classification}`;
      exitCode = ev.classification.startsWith('UNDETERMINED') ? EXIT.REFUSED : EXIT.OK;
      if (exitCode !== EXIT.OK) ev.reason = 'Database state matches neither the intended nor the prior value; investigate manually';
    } else {
      // provision / rotate
      if (v.action === 'provision' && before.n !== 0) {
        ev.outcome = 'EXISTING_SECRET_NOT_REPLACED';
        throw new ProvisionError('A secret already exists; it was NOT replaced. Rotation is a separate, explicitly authorised action.', EXIT.EXISTING_SECRET);
      }
      if (v.action === 'rotate') {
        if (before.n !== 1) throw new ProvisionError('Nothing to rotate: no secret is provisioned');
        if (before.fp !== v['expect-current-fingerprint']) throw new ProvisionError('Current fingerprint does not match --expect-current-fingerprint; refusing rotation');
        if (before.fp === fpLocal) throw new ProvisionError('New secret equals the current secret; nothing to rotate');
      }
      // Write-ahead intent. Exclusive create; failure aborts before any mutation.
      const intent = { ...ev, record_kind: 'intent', outcome: 'INTENT', finished_at: null, commit_state: 'not_started',
        note: 'Intent recorded before mutation. If no matching final record exists, the outcome is unknown: run --action reconcile.' };
      try { intentFile = writeExclusive(evidencePath(evidenceDir, 'intent', v.action, v.secret, runId), intent); } catch { throw new ProvisionError('Intent evidence could not be written; refusing before any mutation'); }
      ev.intent_file = intentFile;
      phase.mutationAttempted = true;
      if (v.action === 'provision') {
        const r = await client.query(`INSERT INTO ${spec.table}(singleton, secret) VALUES (true, $1) ON CONFLICT (singleton) DO NOTHING RETURNING 1`, [key]);
        if (r.rowCount !== 1) { ev.outcome = 'EXISTING_SECRET_NOT_REPLACED'; throw new ProvisionError('A secret already exists; it was NOT replaced.', EXIT.EXISTING_SECRET); }
      } else {
        const r = await client.query(`UPDATE ${spec.table} SET secret = $1, created_at = clock_timestamp() WHERE singleton = true RETURNING 1`, [key]);
        if (r.rowCount !== 1) throw new ProvisionError('Rotation updated an unexpected number of rows');
      }
      if (fault === 'after_write') throw new ProvisionError('Induced test fault after write');
      const after = await snap();
      ev.rows_after = after.n; ev.octet_length_after = after.len; ev.fingerprint_after = after.fp;
      if (after.n !== 1 || after.len !== 32 || after.fp !== fpLocal) throw new ProvisionError('Post-write verification failed; rolling back');
      ev.fingerprint_matches_supplied = true;
      commitSent = true; // from here an error leaves the outcome UNKNOWN unless the server says otherwise
      try {
        if (fault === 'commit_lost_request') { client.connection.stream.destroy(); throw Object.assign(new Error('simulated connection loss'), { code: 'ECONNRESET' }); }
        await client.query('COMMIT');
        if (fault === 'commit_lost_response') { client.connection.stream.destroy(); throw Object.assign(new Error('simulated connection loss'), { code: 'ECONNRESET' }); }
      } catch (e) {
        if (isDefiniteNonCommit(e)) { commitSent = false; ev.commit_state = 'not_committed_confirmed_by_server'; inTx = false; throw new ProvisionError('The server reported that the transaction was not committed'); }
        ev.commit_state = 'unknown'; inTx = false; ev.outcome = 'COMMIT_OUTCOME_UNKNOWN';
        throw new ProvisionError('COMMIT was sent but its outcome is UNKNOWN (connection or server error). The change may or may not be applied. Do NOT retry. Run --action reconcile with the intent file.', EXIT.COMMIT_UNKNOWN);
      }
      inTx = false; ev.commit_state = 'committed';
      ev.outcome = v.action === 'rotate' ? 'ROTATED' : 'PROVISIONED'; exitCode = EXIT.OK;
    }
  } catch (e) {
    if (inTx && !commitSent) await client?.query('ROLLBACK').then(() => { ev.commit_state = 'rolled_back'; }, () => { ev.commit_state = 'not_committed_connection_lost_before_commit'; });
    exitCode = e instanceof ProvisionError ? e.exitCode : EXIT.REFUSED;
    // Never surface driver messages/details: they can echo row data. Code only.
    ev.reason = e instanceof ProvisionError ? e.message : `Unexpected ${e?.code ? `database/driver error ${String(e.code).slice(0, 12)}` : 'error'}`;
    if (!(e instanceof ProvisionError) && commitSent && ev.commit_state !== 'committed') {
      ev.commit_state = 'unknown'; ev.outcome = 'COMMIT_OUTCOME_UNKNOWN'; exitCode = EXIT.COMMIT_UNKNOWN;
    } else if (ev.outcome === 'REFUSED' || ev.outcome === 'STATUS') {
      if (phase.mutationAttempted) ev.outcome = 'FAILED_NOT_COMMITTED';
      else if (!(e instanceof ProvisionError) && ev.rows_before !== null) ev.outcome = 'FAILED_NOT_COMMITTED';
    }
  } finally {
    key?.fill(0);
    await Promise.race([client?.end().catch(() => undefined), new Promise((r) => setTimeout(r, 2000))]);
  }
  ev.finished_at = (deps.now?.() ?? new Date()).toISOString();
  let file = null;
  const wasCommitted = ev.commit_state === 'committed';
  try {
    if (fault === 'final_evidence_write') throw new Error('simulated evidence write failure');
    if (evidenceDir && spec && ACTIONS.includes(ev.action)) {
      ensureDir(evidenceDir);
      const kind = 'final';
      file = writeExclusive(evidencePath(evidenceDir, kind, ev.action, ev.secret_name, runId), ev);
    }
  } catch {
    const note = wasCommitted ? ' [COMMITTED but final evidence could not be written; the intent record is the audit trail: run --action reconcile]' : ' [final evidence file could not be written]';
    ev.reason = `${ev.reason ?? ''}${note}`.trim();
    if (wasCommitted) { ev.outcome = 'COMMITTED_EVIDENCE_INCOMPLETE'; exitCode = EXIT.EVIDENCE_FAILED; }
  }
  return { exitCode, evidence: ev, evidenceFile: file, intentFile };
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
  process.stdout.write(`${JSON.stringify({
    tool: TOOL_VERSION, run_id: res.evidence.run_id, outcome: res.evidence.outcome, commit_state: res.evidence.commit_state,
    reason: res.evidence.reason, intent_file: res.intentFile, evidence_file: res.evidenceFile,
  })}\n`);
  process.exitCode = res.exitCode;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch(() => { process.stdout.write('{"outcome":"REFUSED","reason":"startup failure"}\n'); process.exitCode = EXIT.REFUSED; });
}
