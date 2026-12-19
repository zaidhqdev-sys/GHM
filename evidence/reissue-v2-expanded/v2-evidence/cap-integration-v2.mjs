import fs from 'node:fs'; import { createHmac, randomUUID } from 'node:crypto';
import pg from '/home/claude/ghm-provision/node_modules/pg/lib/index.js';
import { createActorGatewayAssertion } from '/home/claude/ghm-provision/dist/actor-gateway/request-assertion.js';
import { PostgresCapabilityGovernanceReader } from '/home/claude/ghm-provision/dist/actor-gateway/capability-governance-reader.js';
const good = fs.readFileSync('/tmp/prov3/s/capC', 'utf8').trim(), other = fs.readFileSync('/tmp/prov3/s/capA', 'utf8').trim();
const K = (b64) => Buffer.from(b64, 'base64');
const DB = { host: '/tmp', port: 54330, user: 'postgres', database: 'ghm_disposable_test' };
let pass = 0, fail = 0;
const t = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  -> ' + detail : ''}`); };
const as = async (role) => { const c = new pg.Client(DB); await c.connect(); if (role) await c.query(`SET SESSION AUTHORIZATION ${role}`); return c; };
const verify = async (c, a, { actor, op, context, issued, nonce, signature } = {}) => {
  try { const r = await c.query('SELECT ghm.assert_actor_gateway_capability($1,$2,$3,$4,$5,$6) AS v', [actor, op, issued ?? a.issuedAt, nonce ?? a.nonce, context ?? a.context, signature ?? a.signature]); return { ok: true, v: String(r.rows[0].v) }; }
  catch (e) { return { ok: false, m: e.message, code: e.code }; }
};
const gw = await as('ghm_actor_gateway');
// 1. valid active actor, correct secret, production signer
let a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
let r = await verify(gw, a, { actor: 9001, op: 'capability.list' });
t('1 valid active actor + correct secret + production signer accepted', r.ok && r.v === '9001', r.ok ? 'returned actor 9001' : r.m);
// 2. replay
r = await verify(gw, a, { actor: 9001, op: 'capability.list' });
t('2 replay of the same assertion rejected', !r.ok && /replay detected/.test(r.m), r.m);
// 3. different secret
a = createActorGatewayAssertion(K(other), 9001, 'capability.list', {});
r = await verify(gw, a, { actor: 9001, op: 'capability.list' });
t('3 signature made with a different secret rejected', !r.ok && /signature invalid/.test(r.m), r.m);
// 4. v2 context binding
a = createActorGatewayAssertion(K(good), 9001, 'capability.create', { name: 'A', slug: 'a' });
r = await verify(gw, a, { actor: 9001, op: 'capability.create', context: '{"name":"A","slug":"b"}' });
t('4a v2: tampered context rejected', !r.ok && /signature invalid/.test(r.m), r.m);
a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
r = await verify(gw, a, { actor: 9001, op: 'capability.create' });
t('4b v2: operation substitution rejected', !r.ok && /signature invalid/.test(r.m), r.m);
a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
r = await verify(gw, a, { actor: 9002, op: 'capability.list' });
t('4c v2: actor substitution rejected', !r.ok && /signature invalid/.test(r.m), r.m);
a = createActorGatewayAssertion(K(good), 9001, 'capability.list', { x: 1 });
r = await verify(gw, a, { actor: 9001, op: 'capability.list' , context: a.context });
t('4d v2: matching non-empty context accepted', r.ok, r.ok ? 'accepted' : r.m);
{ // legacy v1 payload (no context) must not verify under the v2 verifier
  const issued = Math.floor(Date.now() / 1000), nonce = randomUUID();
  const sig = createHmac('sha256', K(good)).update(`ghm-actor-gateway:v1|9001|capability.list|${issued}|${nonce}`).digest('hex');
  r = await verify(gw, null, { actor: 9001, op: 'capability.list', context: '{}', issued, nonce, signature: sig });
  t('4e v2: legacy v1 payload rejected', !r.ok && /signature invalid/.test(r.m), r.m);
  const g = await gw.query("SELECT to_regprocedure('ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)') IS NULL AS gone");
  t('4f legacy 5-argument verifier no longer exists', g.rows[0].gone === true);
}
{ // time window
  const real = Date.now; Date.now = () => real() - 120000; a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {}); Date.now = real;
  r = await verify(gw, a, { actor: 9001, op: 'capability.list' }); t('4g stale (120 s old) assertion rejected', !r.ok && /expired/.test(r.m), r.m);
  Date.now = () => real() + 120000; a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {}); Date.now = real;
  r = await verify(gw, a, { actor: 9001, op: 'capability.list' }); t('4h future-dated (+120 s) assertion rejected', !r.ok && /expired/.test(r.m), r.m);
}
// non-active account with a valid signature
a = createActorGatewayAssertion(K(good), 9003, 'capability.list', {});
r = await verify(gw, a, { actor: 9003, op: 'capability.list' });
t('5 valid signature for a disabled account rejected', !r.ok && /Active actor account required/.test(r.m), r.m);
// 6. privilege and session_user requirements
a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
const su = await as(null);
r = await verify(su, a, { actor: 9001, op: 'capability.list' });
t('6a session_user other than ghm_actor_gateway (superuser, valid signature) rejected', !r.ok, r.m);
await su.query('SET ROLE ghm_actor_gateway'); a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
r = await verify(su, a, { actor: 9001, op: 'capability.list' });
t('6b SET ROLE ghm_actor_gateway (session_user still the login) rejected', !r.ok, r.m); await su.end();
const rt = await as('ghm_runtime'); a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
r = await verify(rt, a, { actor: 9001, op: 'capability.list' });
t('6c ghm_runtime cannot execute the verifier', !r.ok && /permission denied/.test(r.m), r.m);
let d = await rt.query('SELECT * FROM ghm.gateway_list_capabilities($1,$2,$3,$4,$5)', [9001, a.issuedAt, a.nonce, a.context, a.signature]).then(() => 'ok', (e) => e.message);
t('6d ghm_runtime cannot execute the gateway wrapper', /permission denied/.test(d), d); await rt.end();
const mg = await as('ghm_migrator'); a = createActorGatewayAssertion(K(good), 9001, 'capability.list', {});
r = await verify(mg, a, { actor: 9001, op: 'capability.list' }); t('6e ghm_migrator cannot execute the verifier', !r.ok && /permission denied/.test(r.m), r.m); await mg.end();
const acl = (await gw.query(`SELECT p.prosecdef, p.proowner::regrole::text AS owner, has_function_privilege('ghm_actor_gateway',p.oid,'EXECUTE') AS gw, has_function_privilege('ghm_runtime',p.oid,'EXECUTE') AS rt, has_function_privilege('ghm_migrator',p.oid,'EXECUTE') AS mg, has_function_privilege('public',p.oid,'EXECUTE') AS pub FROM pg_proc p WHERE p.oid='ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)'::regprocedure`)).rows[0];
t('6f verifier ACL unchanged: SECURITY DEFINER, owner ghm_schema_owner, executable only by ghm_actor_gateway', acl.prosecdef && acl.owner === 'ghm_schema_owner' && acl.gw && !acl.rt && !acl.mg && !acl.pub, JSON.stringify(acl));
const tp = (await gw.query(`SELECT bool_or(has_table_privilege(r,'ghm.actor_gateway_capability_assertion_secret','SELECT,INSERT,UPDATE,DELETE')) AS any FROM unnest(ARRAY['ghm_actor_gateway','ghm_runtime','ghm_migrator','public']) r`)).rows[0];
t('6g secret table still unreadable/unwritable by gateway, runtime, migrator, PUBLIC', tp.any === false);
const sd = await gw.query('SELECT secret FROM ghm.actor_gateway_capability_assertion_secret').then(() => 'read', (e) => e.message);
t('6h gateway login cannot SELECT the secret table', /permission denied/.test(sd), sd);
await gw.end();
// 7. end-to-end through the actual production reader class (real signer inside) as ghm_actor_gateway
const pool = (secret) => ({ connect: async () => { const c = await as('ghm_actor_gateway'); c.release = () => c.end(); return c; } });
let rd = new PostgresCapabilityGovernanceReader(pool(), good);
let out = await rd.list(9001).then((x) => `list ok (${x.length} rows)`, (e) => e.message);
t('7a production reader list() as system admin succeeds', /^list ok/.test(out), out);
out = await rd.list(9002).then(() => 'unexpected success', (e) => e.message);
t('7b production reader list() as non-admin: signature accepted, authorisation refused', /System administrator permission required/.test(out), out);
rd = new PostgresCapabilityGovernanceReader(pool(), other);
out = await rd.list(9001).then(() => 'unexpected success', (e) => e.message);
t('7c production reader with the wrong secret rejected', /signature invalid/.test(out), out);
rd = new PostgresCapabilityGovernanceReader(pool(), good);
out = await rd.createDraft(9001, { name: 'Integration Capability', slug: 'integration-capability' }).then((x) => `created ${x.slug} ${x.lifecycleStatus}`, (e) => e.message);
t('7d production reader createDraft() (v2 context-bound args) succeeds', /^created integration-capability draft/.test(out), out);
const adm = await as(null);
const n = (await adm.query('SELECT count(*)::int AS n FROM ghm.actor_gateway_capability_assertion_nonce')).rows[0].n; await adm.end();
t('8 exactly the 4 successful assertions (1, 4d, 7a, 7d) left a nonce; rejected or rolled-back attempts left none', n === 4, `nonce rows=${n}`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exitCode = fail ? 1 : 0;
