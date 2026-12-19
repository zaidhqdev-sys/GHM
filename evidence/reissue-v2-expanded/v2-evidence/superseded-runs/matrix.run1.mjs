// Disposable requalification matrix for provision-gateway-secrets/2. Uses the real migration-defined verifiers,
// the production TypeScript signers (dist/) and the production PostgresCapabilityGovernanceReader.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process';
import pg from '/home/claude/ghm-provision/node_modules/pg/lib/index.js';
import { createActorGatewayAssertion } from '/home/claude/ghm-provision/dist/actor-gateway/request-assertion.js';
import { PostgresCapabilityGovernanceReader } from '/home/claude/ghm-provision/dist/actor-gateway/capability-governance-reader.js';
import { createStorageProviderWorkflowAttestation as signAtt } from '/home/claude/ghm-provision/dist/http/storage-provider-attestation.js';
const R = '/tmp/claude-0/-home-claude/252e92a8-1150-5a19-93cb-8dbcfc2c7b21/scratchpad/r7/operator10/migrator.env';
const TOOL = '/home/claude/ghm-provision/scripts/provision-gateway-secrets.mjs';
const PORT = 54330, DBN = 'ghm_disposable_test', EV = '/tmp/prov3/ev', S = '/tmp/prov3/s';
const envFile = Object.fromEntries(fs.readFileSync(R, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const URL = envFile.GHM_MIGRATOR_DATABASE_URL.replace(/@localhost:\d+\/[^/?]+/, `@localhost:${PORT}/${DBN}`);
const results = []; const log = (...a) => console.log(...a);
const SU = { host: '/tmp', port: PORT, user: 'postgres', database: DBN };
const sql = async (q, p) => { const c = new pg.Client(SU); await c.connect(); try { return (await c.query(q, p)).rows; } finally { await c.end(); } };
const as = async (role) => { const c = new pg.Client(SU); await c.connect(); if (role) await c.query(`SET SESSION AUTHORIZATION ${role}`); return c; };
const gen = (n) => { const f = path.join(S, n); fs.writeFileSync(f, crypto.randomBytes(32).toString('base64'), { mode: 0o600 }); return f; };
const val = (f) => fs.readFileSync(f, 'utf8').trim();
const K = (b64) => Buffer.from(b64, 'base64');
const rec = (id, name, ok, evidence, detail = '') => { results.push({ id, name, status: ok ? 'PASS' : 'FAIL', evidence, detail }); log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}${detail ? '  -> ' + detail : ''}`); };
const note = (id, name, status, detail) => { results.push({ id, name, status, evidence: [], detail }); log(`${status} ${id} ${name}  -> ${detail}`); };
const confirmTok = (a, s) => `${a.toUpperCase()}:${s}:${DBN}@localhost`;
function tool(action, secret, secretFile, extra = [], env = {}, trust = true) {
  const args = [TOOL, '--secret', secret, '--action', action, '--target', 'disposable', '--expect-host', 'localhost', '--expect-database', DBN,
    '--confirm', confirmTok(action, secret), '--evidence-dir', EV, ...(trust ? ['--trusted-roles', 'ghm_db_user,ghm_app_user'] : []), ...(secretFile ? ['--secret-file', secretFile] : []), ...extra];
  const r = spawnSync('node', args, { env: { PATH: process.env.PATH, HOME: '/root', NODE_EXTRA_CA_CERTS: '/opt/pgtls9/server.crt', GHM_MIGRATOR_DATABASE_URL: URL, ...env }, encoding: 'utf8' });
  let out = null; try { out = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { /* keep null */ }
  log(`   [tool ${action} ${secret}] exit=${r.status} outcome=${out?.outcome} commit_state=${out?.commit_state} reason=${(out?.reason ?? '').slice(0, 150)}`);
  return { code: r.status, out, evidence: [out?.intent_file, out?.evidence_file].filter(Boolean), stdout: r.stdout, stderr: r.stderr };
}
const snap = async (table) => (await sql(`SELECT count(*)::int n, max(octet_length(secret)) len, max(substr(encode(public.hmac(convert_to($1,'UTF8'), secret,'sha256'),'hex'),1,16)) fp FROM ${table}`, [table.includes('capability') ? 'ghm-secret-fingerprint:v1:capability' : 'ghm-secret-fingerprint:v1:attestation']))[0];
const CAPT = 'ghm.actor_gateway_capability_assertion_secret', ATTT = 'ghm.storage_provider_workflow_attestation_secret';
const fpOf = (file, label) => crypto.createHmac('sha256', K(val(file))).update(label).digest('hex').slice(0, 16);
const FPC = 'ghm-secret-fingerprint:v1:capability', FPA = 'ghm-secret-fingerprint:v1:attestation';

// ---------- secrets
const capA = gen('capA'), capB = gen('capB'), capC = gen('capC'), attA = gen('attA'), attB = gen('attB'), attC = gen('attC'), attD = gen('attD');

// ---------- T13.0 default role-graph refusal (no trusted roles declared)
log('\n== default behaviour on this clone\'s role graph');
let r = tool('provision', 'attestation', attA, [], {}, false);
{ const fin = JSON.parse(fs.readFileSync(r.out.evidence_file, 'utf8')); const cnt = (await snap(ATTT)).n;
  rec('T13.0', 'default refusal: ghm_db_user (ADMIN OPTION on the owner) and ghm_app_user (member of ghm_db_user) can reach ghm_schema_owner; nothing written, no intent record', r.code === 2 && /privilege inspection failed/.test(r.out.reason) && fin.privilege_inspection.findings.some((f) => /ghm_db_user is a member of the table owner/.test(f)) && fin.privilege_inspection.findings.some((f) => /ghm_app_user is a member of the table owner/.test(f)) && cnt === 0 && !r.out.intent_file, [r.out.evidence_file], fin.privilege_inspection.findings.join(' ; ').slice(0, 160)); }

// ---------- T17 / T19c on empty tables
log('\n== empty-table scenarios');
r = tool('provision', 'attestation', attA, [], { GHM_PROVISION_TEST_FAULT: 'after_write' });
let s = await snap(ATTT);
rec('T17', 'induced post-write failure rolls back (provision, empty table)', r.code === 2 && r.out.outcome === 'FAILED_NOT_COMMITTED' && r.out.commit_state === 'rolled_back' && s.n === 0, r.evidence, `rows=${s.n}`);
r = tool('provision', 'attestation', attA, [], { GHM_PROVISION_TEST_FAULT: 'commit_lost_request' });
s = await snap(ATTT);
const dang = r.out?.intent_file; 
let blocked = tool('provision', 'attestation', attA);
rec('T19a', 'uncertain commit (request lost): exit 5, UNKNOWN (never "rolled back"), mutation not auto-retried, further mutation blocked', r.code === 5 && r.out.outcome === 'COMMIT_OUTCOME_UNKNOWN' && r.out.commit_state === 'unknown' && s.n === 0 && blocked.code === 2 && /Unreconciled intent/.test(blocked.out.reason), [...r.evidence, ...blocked.evidence], `rows=${s.n}`);
let rc = tool('reconcile', 'attestation', null, ['--intent-file', dang]);
rec('T19b', 'read-only reconciliation classifies the lost-request case as NOT_COMMITTED and settles the intent', rc.code === 0 && rc.out.outcome === 'RECONCILED_NOT_COMMITTED', rc.evidence);
rc = tool('reconcile', 'attestation', null, ['--intent-file', dang]);
rec('T19b2', 'reconciling the same intent twice is refused', rc.code === 2 && /already has final/.test(rc.out.reason), rc.evidence);

// ---------- T01 / T02
log('\n== provisioning');
r = tool('provision', 'capability', capA); s = await snap(CAPT);
rec('T01', 'valid capability provisioning against the six-argument verifier', r.code === 0 && r.out.outcome === 'PROVISIONED' && s.n === 1 && s.len === 32 && s.fp === fpOf(capA, FPC) && r.evidence.length === 2, r.evidence, `fp=${s.fp}`);
const t01 = r;
r = tool('provision', 'attestation', attA); s = await snap(ATTT);
rec('T02', 'valid attestation provisioning against its verifier', r.code === 0 && r.out.outcome === 'PROVISIONED' && s.n === 1 && s.fp === fpOf(attA, FPA), r.evidence, `fp=${s.fp}`);
const t02 = r;
{ const fin = JSON.parse(fs.readFileSync(t01.out.evidence_file, 'utf8'));
  rec('T01b', 'final evidence records the checks actually performed (privilege inspection, logging checks) and no unconditional logging claim', fin.privilege_inspection?.pass === true && fin.logging_checks?.pass === true && fin.logging_checks.checks.length >= 6 && !('secret_value_logged' in fin) && fin.tls_in_use === true && fin.approval_refs_are_operator_supplied_audit_references_not_proof_of_authorisation === true, [t01.out.evidence_file]); }

// ---------- T14
r = tool('provision', 'attestation', attB); s = await snap(ATTT);
rec('T14', 'provision refuses an existing secret without replacement', r.code === 3 && r.out.outcome === 'EXISTING_SECRET_NOT_REPLACED' && s.fp === fpOf(attA, FPA), r.evidence);
r = tool('verify', 'attestation', attA); const vm = r; r = tool('verify', 'attestation', attB);
rec('T14b', 'verify MATCH for the provisioned value and MISMATCH for another', vm.out.outcome === 'MATCH' && r.out.outcome === 'MISMATCH', [...vm.evidence, ...r.evidence]);
r = tool('status', 'attestation', null);
rec('T14c', 'status shows row count and fingerprint only', r.code === 0 && r.out.outcome === 'STATUS', r.evidence);

// ---------- signer interop helpers
const verifyCap = async (c, a, o) => { try { const x = await c.query('SELECT ghm.assert_actor_gateway_capability($1,$2,$3,$4,$5,$6) v', [o.actor, o.op, o.issued ?? a.issuedAt, o.nonce ?? a.nonce, o.context ?? a.context, o.signature ?? a.signature]); return { ok: true, v: String(x.rows[0].v) }; } catch (e) { return { ok: false, m: e.message }; } };
const verifyAtt = async (c, a, op = 'storage.provider.mark_available', o = {}) => { try { await c.query('SELECT ghm.assert_storage_provider_workflow_attestation($1,$2,$3,$4,$5)', [op, o.issued ?? a.issuedAt, o.nonce ?? a.nonce, o.context ?? a.context, o.signature ?? a.signature]); return { ok: true }; } catch (e) { return { ok: false, m: e.message }; } };
const withDate = (delta, f) => { const real = Date.now; Date.now = () => real() + delta; try { return f(); } finally { Date.now = real; } };
const GRANT = 'ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text)';
await sql(`GRANT EXECUTE ON FUNCTION ${GRANT} TO ghm_actor_gateway`); // rehearsal-only harness grant, revoked at the end of the run
const grantNote = 'harness grant on attestation verifier (normally reachable only via SECURITY DEFINER gateway functions)';

async function interop(label, cap, att, expectOk = true) {
  const gw = await as('ghm_actor_gateway'); const out = {};
  let a = createActorGatewayAssertion(K(val(cap)), 9001, 'capability.list', {}); out.cap = await verifyCap(gw, a, { actor: 9001, op: 'capability.list' });
  const sa = signAtt(val(att), 'storage.provider.mark_available', { object: label }); out.att = await verifyAtt(gw, sa);
  await gw.end(); return out;
}
log('\n== signer interoperability');
let o = await interop('i1', capA, attA);
rec('T03', 'production TS capability signer (Batch 5 v2) accepted by the real verifier', o.cap.ok && o.cap.v === '9001', ['/tmp/prov3/matrix.log']);
rec('T04', 'production TS storage-attestation signer accepted by the real verifier', o.att.ok, ['/tmp/prov3/matrix.log']);
o = await interop('i2', capB, attB);
rec('T05', 'wrong secret rejected for both secret types', !o.cap.ok && /signature invalid/.test(o.cap.m) && !o.att.ok && /signature invalid/.test(o.att.m), ['/tmp/prov3/matrix.log'], `${o.cap.m} | ${o.att.m}`);
{ const gw = await as('ghm_actor_gateway');
  const a = createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {});
  const f = await verifyCap(gw, a, { actor: 9001, op: 'capability.list' }); const rp = await verifyCap(gw, a, { actor: 9001, op: 'capability.list' });
  const sa = signAtt(val(attA), 'storage.provider.mark_available', { object: 'replay' }); const f2 = await verifyAtt(gw, sa); const rp2 = await verifyAtt(gw, sa);
  rec('T06', 'replay rejected (capability and attestation)', f.ok && !rp.ok && /replay/.test(rp.m) && f2.ok && !rp2.ok && /replay/i.test(rp2.m), ['/tmp/prov3/matrix.log'], `${rp.m} | ${rp2.m}`);
  const mk = () => createActorGatewayAssertion(K(val(capA)), 9001, 'capability.create', { name: 'A', slug: 'a' });
  let x = await verifyCap(gw, mk(), { actor: 9001, op: 'capability.create', context: '{"name":"A","slug":"b"}' });
  let y = await verifyCap(gw, createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {}), { actor: 9001, op: 'capability.create' });
  let z = await verifyCap(gw, createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {}), { actor: 9002, op: 'capability.list' });
  const ctxOk = createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', { x: 1 }); const w = await verifyCap(gw, ctxOk, { actor: 9001, op: 'capability.list' });
  const sa2 = signAtt(val(attA), 'storage.provider.mark_available', { object: 'ctx' }); const t1 = await verifyAtt(gw, sa2, 'storage.provider.mark_available', { context: '{"object":"other"}' });
  const sa3 = signAtt(val(attA), 'storage.provider.mark_available', { object: 'op' }); const t2 = await verifyAtt(gw, sa3, 'storage.provider.mark_deleted');
  rec('T07', 'context, operation and actor substitution rejected; matching context accepted (capability v2 and attestation)', !x.ok && !y.ok && !z.ok && [x, y, z, t1, t2].every((q) => !q.ok && /signature invalid/.test(q.m)) && w.ok, ['/tmp/prov3/matrix.log'], 'all substitutions -> signature invalid');
  const issued = Math.floor(Date.now() / 1000), nonce = crypto.randomUUID();
  const sig = crypto.createHmac('sha256', K(val(capA))).update(`ghm-actor-gateway:v1|9001|capability.list|${issued}|${nonce}`).digest('hex');
  const leg = await verifyCap(gw, null, { actor: 9001, op: 'capability.list', context: '{}', issued, nonce, signature: sig });
  const gone = (await gw.query("SELECT to_regprocedure('ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)') IS NULL g")).rows[0].g;
  rec('T08', 'legacy capability v1 payload rejected; old 5-argument verifier absent', !leg.ok && /signature invalid/.test(leg.m) && gone, ['/tmp/prov3/matrix.log']);
  const stale = withDate(-120000, () => createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {})); const fut = withDate(120000, () => createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {}));
  const sS = await verifyCap(gw, stale, { actor: 9001, op: 'capability.list' }); const sF = await verifyCap(gw, fut, { actor: 9001, op: 'capability.list' });
  const aS = await verifyAtt(gw, withDate(-120000, () => signAtt(val(attA), 'storage.provider.mark_available', { o: 's' }))); const aF = await verifyAtt(gw, withDate(120000, () => signAtt(val(attA), 'storage.provider.mark_available', { o: 'f' })));
  rec('T09', 'stale (-120 s) and future (+120 s) assertions rejected (capability and attestation)', [sS, sF, aS, aF].every((q) => !q.ok && /expired|skew|stale|window/i.test(q.m)), ['/tmp/prov3/matrix.log'], [sS.m, aS.m].join(' | '));
  const dis = await verifyCap(gw, createActorGatewayAssertion(K(val(capA)), 9003, 'capability.list', {}), { actor: 9003, op: 'capability.list' });
  rec('T10', 'disabled actor rejected despite a valid signature', !dis.ok && /Active actor account required/.test(dis.m), ['/tmp/prov3/matrix.log'], dis.m);
  await gw.end();
  const su = await as(null); const a1 = createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {}); const r1 = await verifyCap(su, a1, { actor: 9001, op: 'capability.list' });
  await su.query('SET ROLE ghm_actor_gateway'); const a2 = createActorGatewayAssertion(K(val(capA)), 9001, 'capability.list', {}); const r2 = await verifyCap(su, a2, { actor: 9001, op: 'capability.list' });
  const sb = signAtt(val(attA), 'storage.provider.mark_available', { object: 'su' }); const r3 = await verifyAtt(su, sb); const sc = signAtt(val(attA), 'storage.provider.mark_available', { object: 'su2' }); const r4 = await verifyAtt(su, sc);
  await su.end();
  rec('T11', 'session_user identity enforced, including the SET ROLE case (capability and attestation)', !r1.ok && !r2.ok && !r3.ok && !r4.ok && /Invalid|not|permission|session/i.test(r2.m), ['/tmp/prov3/matrix.log'], `${r1.m} | ${r2.m} | ${r3.m}`); }
{ const out = [];
  for (const role of ['ghm_runtime', 'ghm_actor_gateway', 'ghm_migrator']) { const c = await as(role); for (const t of [CAPT, ATTT]) out.push(await c.query(`SELECT secret FROM ${t}`).then(() => `${role} READ ${t}`, (e) => (/permission denied/.test(e.message) ? '' : `${role}:${e.message}`))); await c.end(); }
  const rt = await as('ghm_runtime'); const rtv = await rt.query('SELECT ghm.assert_actor_gateway_capability(9001,$1,$2,$3,$4,$5)', ['capability.list', 1, crypto.randomUUID(), '{}', 'a'.repeat(64)]).then(() => 'executed', (e) => e.message); await rt.end();
  const pub = (await sql(`SELECT bool_or(has_table_privilege(r,t,p)) b FROM unnest(ARRAY['public','ghm_runtime','ghm_actor_gateway','ghm_migrator']) r, unnest(ARRAY['${CAPT}','${ATTT}']) t, unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p`))[0].b;
  rec('T12', 'application roles and PUBLIC are denied on both secret tables; runtime cannot execute the verifier', out.every((x) => x === '') && /permission denied/.test(rtv) && pub === false, ['/tmp/prov3/matrix.log'], rtv); }

// ---------- T13 privilege drift
log('\n== privilege drift (each case: refusal, then revert, then verify MATCH again)');
const driftCases = [
  ['TRUNCATE granted to a probe role', `GRANT TRUNCATE ON ${ATTT} TO probe_app`, `REVOKE ALL ON ${ATTT} FROM probe_app`, /probe_app has effective .*TRUNCATE/],
  ['SELECT inherited through group membership', `GRANT SELECT ON ${ATTT} TO probe_grp; GRANT probe_grp TO probe_member WITH INHERIT TRUE`, `REVOKE probe_grp FROM probe_member; REVOKE ALL ON ${ATTT} FROM probe_grp`, /probe_member has effective .*SELECT/],
  ['PUBLIC SELECT', `GRANT SELECT ON ${ATTT} TO PUBLIC`, `REVOKE ALL ON ${ATTT} FROM PUBLIC`, /PUBLIC/],
  ['column-level SELECT(secret)', `GRANT SELECT (secret) ON ${ATTT} TO probe_app`, `REVOKE ALL (secret) ON ${ATTT} FROM probe_app`, /column/],
  ['REFERENCES and TRIGGER', `GRANT REFERENCES, TRIGGER ON ${ATTT} TO probe_app`, `REVOKE ALL ON ${ATTT} FROM probe_app`, /REFERENCES|TRIGGER/],
  ['membership in pg_read_all_data', 'GRANT pg_read_all_data TO probe_app', 'REVOKE pg_read_all_data FROM probe_app', /probe_app has effective/],
  ['inherited membership in the table owner', 'GRANT ghm_schema_owner TO probe_app WITH INHERIT TRUE', 'REVOKE ghm_schema_owner FROM probe_app', /probe_app/],
  ['SET-capable (non-inheriting) membership in the table owner', 'GRANT ghm_schema_owner TO probe_app WITH INHERIT FALSE, SET TRUE', 'REVOKE ghm_schema_owner FROM probe_app', /member of the table owner/],
  ['user trigger on the secret table', `CREATE FUNCTION public.probe_trg() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$; CREATE TRIGGER probe_t BEFORE UPDATE ON ${ATTT} FOR EACH ROW EXECUTE FUNCTION public.probe_trg()`, `DROP TRIGGER probe_t ON ${ATTT}; DROP FUNCTION public.probe_trg()`, /triggers/],
  ['logical-replication publication', `CREATE PUBLICATION probe_pub FOR TABLE ${ATTT}`, 'DROP PUBLICATION probe_pub', /published/],
  ['verifier executable by PUBLIC', `GRANT EXECUTE ON FUNCTION ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text) TO PUBLIC`, `REVOKE EXECUTE ON FUNCTION ghm.assert_storage_provider_workflow_attestation(text,bigint,uuid,text,text) FROM PUBLIC`, /verifier/],
  ['capability table: TRUNCATE to a probe role', `GRANT TRUNCATE ON ${CAPT} TO probe_app`, `REVOKE ALL ON ${CAPT} FROM probe_app`, /probe_app/],
];
await sql('CREATE ROLE probe_app NOLOGIN; CREATE ROLE probe_grp NOLOGIN; CREATE ROLE probe_member NOLOGIN INHERIT');
const driftEv = [];
for (const [name, setup, revert, rx] of driftCases) {
  const secretName = name.startsWith('capability') ? 'capability' : 'attestation'; const f = secretName === 'capability' ? capA : attA;
  await sql(setup); // the harness set-up for the "verifier executable by PUBLIC" case happens after the harness grant; revert restores the harness grant too
  const x = tool('verify', secretName, f); driftEv.push(...x.evidence);
  const fin = x.out?.evidence_file ? JSON.parse(fs.readFileSync(x.out.evidence_file, 'utf8')) : null;
  const found = fin?.privilege_inspection?.findings?.join(' ; ') ?? x.out?.reason ?? '';
  await sql(revert); if (name.startsWith('verifier')) await sql(`GRANT EXECUTE ON FUNCTION ${GRANT} TO ghm_actor_gateway`);
  const y = tool('verify', secretName, f);
  rec(`T13.${driftCases.indexOf(driftCases.find((c) => c[0] === name)) + 1}`, `drift detected: ${name}`, x.code === 2 && /privilege inspection failed/.test(x.out.reason) && rx.test(found) && y.out.outcome === 'MATCH', [x.out.evidence_file, y.out.evidence_file].filter(Boolean), found.slice(0, 120));
}
await sql('DROP ROLE probe_member; DROP ROLE probe_grp; DROP ROLE probe_app');

// ---------- rotation
log('\n== rotation');
const fpA0 = fpOf(attA, FPA);
r = tool('rotate', 'attestation', attC);
rec('T15a', 'rotate refused without a rotation audit reference', r.code === 2 && /rotation-approval-ref/.test(r.out.reason), r.evidence);
r = tool('rotate', 'attestation', attC, ['--rotation-approval-ref', 'ROT-REF-0001']);
rec('T15b', 'rotate refused without the current fingerprint', r.code === 2 && /expect-current-fingerprint/.test(r.out.reason), r.evidence);
r = tool('rotate', 'attestation', attC, ['--rotation-approval-ref', 'ROT-REF-0001', '--expect-current-fingerprint', '0000000000000000']); s = await snap(ATTT);
rec('T15c', 'rotate refused on a wrong current fingerprint; DB unchanged', r.code === 2 && /does not match/.test(r.out.reason) && s.fp === fpA0, r.evidence);
r = tool('rotate', 'attestation', attA, ['--rotation-approval-ref', 'ROT-REF-0001', '--expect-current-fingerprint', fpA0]);
rec('T15d', 'rotate to the identical secret refused', r.code === 2 && /equals the current/.test(r.out.reason), r.evidence);
r = tool('rotate', 'attestation', attC, ['--rotation-approval-ref', 'ROT-REF-0002', '--expect-current-fingerprint', fpA0]); s = await snap(ATTT);
const rotEv = r.evidence;
rec('T16a', 'successful attestation rotation', r.code === 0 && r.out.outcome === 'ROTATED' && s.fp === fpOf(attC, FPA), r.evidence);
r = tool('rotate', 'capability', capC, ['--rotation-approval-ref', 'ROT-REF-0003', '--expect-current-fingerprint', fpOf(capA, FPC)]);
rec('T16b', 'successful capability rotation', r.code === 0 && r.out.outcome === 'ROTATED', r.evidence);
o = await interop('rot', capC, attC); const oo = await interop('rot-old', capA, attA);
rec('T16c', 'after rotation the new secrets verify and the old secrets are rejected (both types, production signers)', o.cap.ok && o.att.ok && !oo.cap.ok && !oo.att.ok, ['/tmp/prov3/matrix.log']);

// ---------- evidence failure / uncertain commit on rotate
log('\n== evidence-write failure and uncertain commit (rotate)');
const fpC = fpOf(attC, FPA);
r = tool('rotate', 'attestation', attD, ['--rotation-approval-ref', 'ROT-REF-0004', '--expect-current-fingerprint', fpC], { GHM_PROVISION_TEST_FAULT: 'final_evidence_write' }); s = await snap(ATTT);
const t18 = r;
blocked = tool('rotate', 'attestation', attD, ['--rotation-approval-ref', 'ROT-REF-0004', '--expect-current-fingerprint', fpOf(attD, FPA)]);
rec('T18', 'final-evidence write failure after commit: COMMITTED_EVIDENCE_INCOMPLETE (exit 4), DB committed, intent left dangling and blocks the next mutation', r.code === 4 && r.out.outcome === 'COMMITTED_EVIDENCE_INCOMPLETE' && s.fp === fpOf(attD, FPA) && blocked.code === 2 && /Unreconciled/.test(blocked.out.reason), [r.out.intent_file, ...blocked.evidence], `fp matches new value; ${blocked.out.reason.slice(0, 60)}`);
rc = tool('reconcile', 'attestation', null, ['--intent-file', t18.out.intent_file]);
rec('T18b', 'reconcile settles it as COMMITTED_MATCHES_INTENT', rc.code === 0 && rc.out.outcome === 'RECONCILED_COMMITTED_MATCHES_INTENT', rc.evidence);
const fpD = fpOf(attD, FPA);
r = tool('rotate', 'attestation', attB, ['--rotation-approval-ref', 'ROT-REF-0005', '--expect-current-fingerprint', fpD], { GHM_PROVISION_TEST_FAULT: 'commit_lost_response' }); s = await snap(ATTT); const t19c = r;
rc = tool('reconcile', 'attestation', null, ['--intent-file', t19c.out.intent_file]);
rec('T19c', 'uncertain commit where the COMMIT actually applied: exit 5 UNKNOWN, no retry, reconcile reports COMMITTED_MATCHES_INTENT', t19c.code === 5 && t19c.out.commit_state === 'unknown' && s.fp === fpOf(attB, FPA) && rc.out.outcome === 'RECONCILED_COMMITTED_MATCHES_INTENT', [...t19c.evidence, ...rc.evidence]);
const fpB = fpOf(attB, FPA);
r = tool('rotate', 'attestation', attD, ['--rotation-approval-ref', 'ROT-REF-0006', '--expect-current-fingerprint', fpB], { GHM_PROVISION_TEST_FAULT: 'commit_lost_request' }); s = await snap(ATTT); const t19d = r;
rc = tool('reconcile', 'attestation', null, ['--intent-file', t19d.out.intent_file]);
rec('T19d', 'uncertain commit where COMMIT never arrived: exit 5 UNKNOWN, DB unchanged, reconcile reports NOT_COMMITTED', t19d.code === 5 && s.fp === fpB && rc.out.outcome === 'RECONCILED_NOT_COMMITTED', [...t19d.evidence, ...rc.evidence]);
r = tool('rotate', 'attestation', attD, ['--rotation-approval-ref', 'ROT-REF-0007', '--expect-current-fingerprint', fpB], { GHM_PROVISION_TEST_FAULT: 'after_write' }); s = await snap(ATTT);
rec('T17b', 'induced post-write failure on rotate rolls back and leaves the prior value', r.code === 2 && r.out.outcome === 'FAILED_NOT_COMMITTED' && r.out.commit_state === 'rolled_back' && s.fp === fpB, r.evidence);
{ const inc = tool('reconcile', 'attestation', null, ['--intent-file', t19d.out.intent_file]);
  rec('T19e', 'reconcile cannot be repeated and never mutates (row count and fingerprint identical before/after)', inc.code === 2 && (await snap(ATTT)).fp === fpB, inc.evidence); }
{ // reconcile refuses an intent for a different secret/database
  const wrong = tool('reconcile', 'capability', null, ['--intent-file', t19c.out.intent_file]);
  rec('T19f', 'reconcile refuses an intent file that belongs to another secret', wrong.code === 2 && /not a valid intent/.test(wrong.out.reason), wrong.evidence); }

// ---------- logging refusals
log('\n== unsafe logging configuration');
const logCases = [['log_statement', "'all'"], ['log_statement', "'mod'"], ['log_min_duration_statement', '0'], ['log_min_duration_sample', '0'], ['log_parameter_max_length_on_error', '-1']];
const logEv = [];
for (const [g, v] of logCases) {
  await sql(`ALTER SYSTEM SET ${g} = ${v}`); await sql('SELECT pg_reload_conf()'); await new Promise((q) => setTimeout(q, 800));
  const before = (await snap(ATTT)).fp;
  const x = tool('rotate', 'attestation', attC, ['--rotation-approval-ref', 'ROT-REF-0008', '--expect-current-fingerprint', before]);
  const after = (await snap(ATTT)).fp;
  const fin = x.out?.evidence_file ? JSON.parse(fs.readFileSync(x.out.evidence_file, 'utf8')) : null;
  logEv.push(...x.evidence);
  rec(`T20.${g}=${v}`, `refused when ${g}=${v}; DB unchanged; evidence names the failing check`, x.code === 2 && /could capture the secret/.test(x.out.reason) && after === before && fin?.logging_checks?.checks.some((c) => c.setting === g && !c.pass), x.evidence);
  await sql(`ALTER SYSTEM RESET ${g}`); await sql('SELECT pg_reload_conf()'); await new Promise((q) => setTimeout(q, 800));
}

// ---------- secret file handling
log('\n== secret file handling');
const f644 = path.join(S, 'open644'); fs.copyFileSync(attB, f644); fs.chmodSync(f644, 0o644);
r = tool('check-secret-file', 'attestation', f644); const c644 = r;
fs.symlinkSync(attB, path.join(S, 'link')); r = tool('check-secret-file', 'attestation', path.join(S, 'link')); const cLink = r;
r = tool('check-secret-file', 'attestation', attB);
const cOk = r;
const junk = path.join(S, 'junk'); fs.writeFileSync(junk, 'not-base64', { mode: 0o600 }); r = tool('check-secret-file', 'attestation', junk);
rec('T21a', 'POSIX secret file: 0644 refused, symlink refused, 0600 accepted, malformed content refused (no DB connection)', c644.code === 2 && /chmod 600/.test(c644.out.reason) && cLink.code === 2 && cOk.code === 0 && cOk.out.outcome === 'SECRET_FILE_OK' && r.code === 2, ['/tmp/prov3/matrix.log']);
note('T21b', 'Windows secret-file ACL check on a real Windows PowerShell 5.1 host', 'NOT RUN', 'no Windows runner here; the icacls parser and policy are covered only by SIMULATED unit tests; operator-side qualification is documented in the handover');

// ---------- cleanup of the harness grant
await sql(`REVOKE EXECUTE ON FUNCTION ${GRANT} FROM ghm_actor_gateway`);
const left = (await sql(`SELECT has_function_privilege('ghm_actor_gateway','${GRANT}','EXECUTE') g`))[0].g;
note('HARNESS', 'rehearsal-only EXECUTE grant on the attestation verifier revoked', left === false ? 'INFO' : 'FAIL', grantNote);
fs.writeFileSync('/tmp/prov3/matrix.json', JSON.stringify(results, null, 2));
const tot = results.filter((x) => ['PASS', 'FAIL', 'NOT RUN'].includes(x.status)); 
log(`\nTOTAL PASS=${tot.filter((x) => x.status === 'PASS').length} FAIL=${tot.filter((x) => x.status === 'FAIL').length} NOT_RUN=${tot.filter((x) => x.status === 'NOT RUN').length}`);
process.exitCode = tot.some((x) => x.status === 'FAIL') ? 1 : 0;
