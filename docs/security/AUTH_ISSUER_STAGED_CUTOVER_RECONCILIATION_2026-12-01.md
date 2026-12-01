# Auth Issuer staged cutover reconciliation — 2026-12-01

**Status:** source/runbook engineering follow-up; no production action authorized.

## Finding

The current Auth Issuer verifier enforces the final runtime auth ACL (two external-identity lookup functions) before the issuer starts listening. The existing manual SQL combines issuer grants with revocation of the Resource API runtime's lifecycle grants. This conflicts with the documented requirement to bring up and smoke-test the issuer while preserving the old auth path. It creates a cutover ordering problem: either the issuer cannot start under the pre-cutover ACL, or the old runtime authority is removed before the issuer and clients are proven ready.

The 1-Dec Render deploy built but failed at database_privilege_assertion; the preceding identity and privilege-inventory stages passed. Production evidence records no issuer schema USAGE, no issuer function EXECUTE, and two missing functions supplied by migrations 20261112020000 and 20261112030000.

## Client route audit

- QuoteFlow has separate issuer and Resource API origins. The GHM auth client sends registration/login/refresh/logout to the issuer origin; the issuer origin remains unconfigured and auth fails closed.
- Connect's native bearer facade currently targets the Resource API origin for /api/v1/auth/*. Its optional browser-cookie BFF proxies /api/v1/auth/web/* to the Resource API URL. No source evidence establishes either path as routed to the isolated issuer. Connect requires a focused issuer-origin and BFF upstream reconciliation while preserving native bearer and optional same-origin cookie contracts.
- GHM Resource API production entry point disables its own auth routes. Do not assume those routes provide a working fallback.
- Issuer password-recovery delivery is not implemented; recovery request returns 503 until an approved delivery adapter exists.

## Required design

Split the combined manual cutover into two independently guarded manual stages:

1. **Issuer enablement:** grant issuer schema USAGE and exactly ten reviewed auth functions; retain runtime's exact 16-function pre-cutover auth allow-list.
2. **Runtime retirement:** after issuer readiness, full lifecycle smoke tests, client routing and rollback compatibility pass, revoke runtime lifecycle functions, retaining exactly the two approved external-identity lookup functions.

Update issuer startup verification to accept only the two exact runtime states (16-function overlap or two-function final) while always requiring the exact issuer ten-function allow-list and all other existing least-privilege constraints. Reject every other ACL state. Add stage-specific rollback artifacts and exact disposable PostgreSQL qualification for pre-cutover, overlap, final and rollback states using the actual guarded SQL artifacts and restricted principals.

## Required gates

- Authoritative production ledger/checksum reconciliation through ghm_migrator; production manifest remains [].
- Two required issuer migrations present and verified before stage one.
- Fresh backup and independently verified restore. The 23-Nov export record (65 .dat, zero zero-byte files) is not restore proof; recorded Render PITR is 3 days on Hobby / 7 days on Pro.
- Approved DB network/TLS topology, issuer-only DB credential/signing-key/pepper custody, exact-lockfile npm advisory disposition.
- Manual issuer deploy with auto-deploy OFF; /readyz and positive/negative auth lifecycle qualification.
- Separate QuoteFlow and Connect route cutover, including Connect native and browser BFF paths.
- Explicit owner approval for each production migration, manual SQL stage, secrets, service settings, deploy and routing change.

## Current disposition

No production SQL, migration, grant, role, membership, secret, Render configuration, deployment, product route, APK or user data changed. No action is authorized by this note. The existing combined production cutover must not be executed as a first step.


### 2026-12-01 implementation progress — staged ACL source added, qualification pending

A first source implementation of the two-stage design is now present on the reconciliation branch:

- `database/cutovers/20261201010000_authentication_issuer_enablement.sql`: enables issuer schema USAGE and exact ten-function allow-list; preserves the Resource API's 16-function auth overlap set; removes PUBLIC/issuer access from legacy account-ID/admin wrappers without retiring runtime access.
- `database/cutovers/20261201020000_authentication_runtime_auth_retirement.sql`: separately guarded stage two; requires the issuer ten-function set and runtime 16-function overlap state before revoking the 14 runtime lifecycle grants.
- `database/cutovers/20261201030000_authentication_issuer_enablement_rollback.sql`: removes issuer grants/schema USAGE while preserving runtime overlap.
- `database/cutovers/20261201040000_authentication_runtime_auth_retirement_rollback.sql`: restores the runtime overlap set while leaving issuer enabled.
- Auth Issuer startup ACL verifier now accepts only the exact 16-function overlap or exact two-function final runtime set. Issuer's own ten-function set and all other least-privilege checks remain exact.
- Unit/contract tests and disposable qualification script were extended to exercise overlap, stage two, each rollback and final state.
- The prior combined cutover SQL is marked deprecated and must not be used for new cutovers.

**Qualification status:** source has been authored but exact-head CI and the disposable PostgreSQL run have not yet been observed passing. No SQL artifact has been executed against production or any Render database. The PR remains draft until exact-head quality/web-quality and required database qualification are green. Do not treat this implementation as approved for production use.


### 2026-12-01 PR #314 CI correction — test assertion count

- PR #314 head `9f4e70a93649714fc1221ebed8d249cd40b1cf00` failed its `quality` job at the full test suite: 1,140 passed, 1 failed; `web-quality` passed.
- The sole failure was `issuer ACL verifier resolves expected signatures without requiring schema USAGE`. Its contract test expected two `regexp_replace(signature...)` occurrences, while the verifier source contains three after the overlap/final-state verifier additions. The assertion was stale; no runtime or SQL behavior was implicated by this failure.
- Corrected the expected count from 2 to 3 in commit `ab7f99346256a6069bdc1a214e927cd003fe25ba`.
- New exact-head CI run #5861 was queued at the time of this handover update. Do not treat PR #314 as passing until the new `quality` and `web-quality` jobs complete successfully, including the disposable PostgreSQL staged cutover/rollback qualification.
- No production database, migration, ACL, role, Render setting, deployment, secret or client route was changed. Production manifest remains `[]`.


### 2026-12-01 PR #314 second quality failure — security audit contract corrected

- Exact head `b8f2ae30fadd9668c88ae9e26d0b2db0149b738a`, CI run #5863: `web-quality` passed; `quality` failed in `scripts/audit-security-definer-authority.test.mjs` test `issuer qualification uses PostgreSQL-safe auth function prefix predicates`.
- The audit contract expected at least six literal `left(p.proname, 5) = 'auth_'` occurrences in `scripts/qualify-auth-issuer-cutover.mjs`; reviewed source contains five. The other two reviewed source files (issuer privilege helper and principal qualification) each retain their own explicit predicate. The contract expectation was stale relative to the five actual call sites, not a SQL/runtime failure.
- Corrected the threshold to five and made the assertion description explicit in commit `7ccbb7a9e308158fb1b28df9a71111ac6da61985`.
- Exact-head workflow run for the corrected commit was not yet visible when this entry was written. Keep PR #314 unmerged until fresh quality/web-quality and disposable staged PostgreSQL qualification complete successfully.
- No production database, migration, ACL, role, Render setting, deployment, secret or client route was changed. Production manifest remains `[]`.


### 2026-12-01 PR #314 CI timeout diagnosis and workflow correction

- PR #314 exact head `ba8ce0d7819821e5228903fa8f008ce8ae9c8b74`, CI run #5866: `web-quality` passed; `quality` was cancelled at the configured 25-minute job timeout. This was not a test assertion failure.
- All steps through the main test suite, pre-issuer ACL qualification, and the old combined cutover step completed successfully. The timeout occurred during `npm run qualify:auth-issuer-cutover`; its package script invoked `npm run build` (TypeScript compilation) a second time even though the CI job had already completed the build and the qualification script imports the generated `dist` artifacts.
- The run log shows the redundant second `tsc` began immediately after the old combined SQL cutover and consumed the remaining timeout. The staged qualification script itself had not yet emitted its completion evidence. Therefore this run does not establish staged SQL qualification success.
- Corrected `.github/workflows/ci.yml` in commit `c29f7db9eef878cf33d2a3697eaac6f8c415606a`: removed the obsolete combined cutover invocation from the issuer qualification segment and invokes `node scripts/qualify-auth-issuer-cutover.mjs` directly after the already completed CI build. This avoids the duplicate TypeScript build and runs the staged enablement/retirement/rollback qualification script.
- New exact-head CI run #5867 is in progress. Keep PR #314 unmerged until both jobs pass and the staged disposable PostgreSQL qualification emits its success result.
- No production database, migration, ACL, role, Render setting, deployment, secret or client route was changed. Production migration manifest remains `[]`.


### 2026-12-01 PR #314 staged issuer ACL qualification failure and correction

- CI run #5869 was cancelled during container initialization before checkout or any tests ran. The prior exact-head run #5867 did run the staged qualification and failed at `scripts/qualify-auth-issuer-cutover.mjs:261`: `unsafe_function_grantees` reported the ten issuer lifecycle functions also granted to `ghm_runtime` during the explicitly intended 16-function pre-cutover overlap. The verifier already separately inventories `runtime_executable_auth_functions` and compares it against the exact 16-function overlap or exact two-function final allow-list, but its direct-grantee predicate did not exempt the runtime role. This made the two-stage design internally contradictory.
- Corrected `src/auth-issuer/database-privileges.ts`: direct-grantee rejection now excludes only `ghm_auth_issuer`, `ghm_runtime`, and the function owner; the runtime exemption is constrained by the independent exact runtime-function allow-list check. Unexpected non-owner grantees (including `ghm_payment_provider`/PUBLIC) remain rejected.
- Updated `src/auth-issuer/database-startup-acl-contract.test.ts` to assert the exact runtime overlap exception and the independent exact runtime allow-list, and clarified the disposable qualification baseline message. Commits: `0e6313eddaf1d2b2e12419960921cfd5d265b187`, `fc8af1da64991b483956dcaab6dd2a47beb17830`, `b468452ccb09e8c6be72a30c2e60c3bc936d9095`.
- At handover update, PR #314 is open at exact head `b468452ccb09e8c6be72a30c2e60c3bc936d9095`; a new exact-head CI run has not yet appeared. Keep unmerged until fresh `quality` and `web-quality` both pass and staged disposable PostgreSQL qualification confirms enablement, retirement, and both rollbacks.
- No production database, migration, ACL, role, Render setting, deployment, secret or client route was changed. Production migration manifest remains `[]`.


### 2026-12-01 PR #314 disposable qualification failure — legacy fixture ACL isolation

- Exact-head CI run #5874 (`7f2b56c3e5b30f577d43d15309f461fd82415c95`) passed `web-quality` but failed the staged disposable qualification at `scripts/qualify-auth-issuer-cutover.mjs:262`. The failing assertion was the Actor Gateway verifier's unsafe-grantee baseline: three legacy auth wrapper fixtures appeared twice each as executable by unexpected grantees. This was caused by fixture ACLs being seeded before the clean Actor Gateway baseline (and by default PUBLIC execution on newly created fixture functions), not by the staged cutover SQL or production ACLs.
- Corrected the qualification fixture in commit `3152804d053a7f77d78d39f46e6f97b49278db7e`: explicitly revoke PUBLIC and all application-role grants from the three legacy fixture functions before baseline checks; seed the deliberate five-role legacy grant set only after Stage 1 overlap checks and immediately before Stage 2; assert the Actor Gateway verifier detects the twelve non-allowlisted grants across those three functions, then require Stage 2 to remove them and restore the exact Actor Gateway allow-list.
- This keeps the verifier strict. No Actor Gateway ACL exception was added and no production privileges were altered. Fresh exact-head CI run #5876 is pending; do not merge until quality and web-quality pass, including Stage 1, Stage 2, and both rollback qualifications.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret, or client route was changed. Production migration manifest remains `[]`.


### 2026-12-01 PR #314 CI run #5881 — correct legacy Actor Gateway grantee fixture count

- Exact head before correction: `b6e14bb8d016c187f3e141e775586d6f5a4651f0`; workflow run #5881. `web-quality` passed. The `quality` job passed build, migrations, test suite, pre-cutover checks and earlier database qualifications, then failed in `scripts/qualify-auth-issuer-cutover.mjs:456`.
- The failure was a stale fixture count, not a cutover SQL failure. The fixture grants each of three legacy SECURITY DEFINER functions to four application principals: `ghm_migrator`, `ghm_actor_gateway`, `ghm_auth_issuer`, and `ghm_payment_provider`. The Actor Gateway verifier excludes the function owner and the gateway itself, so the three non-allowlisted grantees per function are migrator, issuer and payment provider: exactly nine unexpected ACL entries across three functions, not six. The previous assertion incorrectly expected six.
- Corrected only the disposable qualification assertion from six to nine and clarified its message in commit `b786a3ca1662c4de526146e065600c02f7c42b43`. The verifier remains strict; no ACL exception or production grant change was made.
- Fresh exact-head CI has not yet been confirmed. Keep PR #314 open and unmerged until both quality jobs pass and the staged PostgreSQL qualification completes all stage-one, stage-two, and rollback checks.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret or client route was changed. Production migration manifest remains exactly `[]`.
