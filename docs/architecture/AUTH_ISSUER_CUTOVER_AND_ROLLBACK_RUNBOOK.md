# Authentication Issuer cutover and rollback runbook

- **Status:** Design and disposable qualification only
- **Date:** 2026-11-12
- **Owner approval:** No production cutover, service provisioning, production secret change, or production grant change is authorized by this document.
- **Related ADR:** [ADR-001 — isolated authentication issuer and database actor gateway](ADR-001-isolated-auth-issuer-and-db-actor-gateway.md)

## Current deployment boundary

The issuer implementation is on `construction/auth-issuer-isolation-20261112`, based directly on `integration/capability-gateway-qualification-20261110`. The Actor Gateway is guarded by an exact 25-function signed/typed-operation allow-list; migration `20261112070000_revoke_legacy_unsigned_actor_gateway_overloads.sql` removes the surviving unused unsigned identity helper from application roles; nine older overloads were already dropped by prior migrations. It is not deployed. PR #272 is the upstream Actor Gateway integration and remains open/unmerged. The issuer construction branch is substantially ahead of that integration base. Do not use historical ahead/behind counts as merge readiness; compare the live heads and reconcile the complete integration dependency before any merge. Keep the dependency explicit; do not merge or deploy the issuer branch independently of its upstream architecture.

The live GHM Internal Runtime remains on `main`, with auto-deploy disabled. Production continues to use its existing authentication arrangement. No production issuer principal, service, secrets, grants, migration, or routing has been created or changed.

## Preconditions — all are blocking

1. **Fresh verified backup:** Create a current production backup and independently verify its restore before any production migration or privilege cutover. The previously available 4 November backup is not an acceptable recovery point for later production role work. Do not assume a newer backup exists.
2. **Database role model:** Resolve the outstanding production PostgreSQL role/ownership and membership issues with Render support. Do not work around them by broadening privileges.
3. **Non-production target:** Provide an isolated disposable PostgreSQL target that is not production, not the paid `ghm-db`, and not the expired PayFast sandbox database. Render Free Postgres is temporary (1 GB / 30 days) and no available free database was found in the workspace inventory. Do not create paid resources.
4. **Default function ACLs:** Apply migrations `20261112050000_revoke_public_default_function_execution.sql`, `20261112070000_revoke_legacy_unsigned_actor_gateway_overloads.sql`, and `20261112080000_signed_connect_business_provisioning_gateway.sql` before cutover. Together they remove PostgreSQL's default PUBLIC EXECUTE grant for future schema-owner functions and revoke the obsolete unsigned Actor Gateway helper. The signed Connect Business provisioning operation now runs through the Actor Gateway (`20261112080000_signed_connect_business_provisioning_gateway.sql`). The issuer cutover revokes direct EXECUTE on `auth_link_business_external_mapping` from `ghm_runtime` and other application logins; the helper is invoked only inside the signed gateway's authorized transaction. Disposable qualification creates and drops a probe function to verify PUBLIC, runtime and issuer receive no implicit EXECUTE. Each intended application function must receive an explicit per-role grant.
5. **Service/network topology:** QuoteFlow's native mobile app calls the configured issuer URL directly from outside Render, so a private-only issuer is unreachable; it needs a reviewed public HTTPS ingress or a separately approved public gateway. Connect's native browser bearer flow also calls the issuer origin directly and requires exact CORS allow-listing; its optional browser-cookie flow instead uses the same-origin Vercel BFF. Verify the actual issuer ingress and database network path independently. Render Free web services do not provide private-network connectivity; do not claim private isolation without a verified network path. Public issuer ingress does not imply that the database should be public. Public HTTPS plus public database exposure is not an implicit fallback.
6. **Database transport:** Choose a verified TLS/network mode. Current `external` mode encrypts but uses `rejectUnauthorized: false`, so it does not authenticate the database server certificate. Current `internal` mode disables TLS and is acceptable only on a verified same-region private path. Neither mode is approved for production by this document.
7. **Secrets and token continuity:** Define issuer-only database credentials, ES256 signing-key custody, public verification-key overlap, and refresh-token pepper continuity. Never copy secrets into source, logs, PR comments, or this runbook.
8. **Client compatibility:** Verify GHM web, ZAID Connect, and QuoteFlow against the exact issuer URL and unchanged token contract. Preserve Connect native bearer endpoints and its separate same-origin browser proxy. Browser-cookie auth remains disabled unless separately approved. Preserve QuoteFlow Gate A disabled by default. Note that current main retains Supabase Auth, but open PR #25 removes Supabase Auth and has no fallback while Gate A is disabled; do not merge/release that PR stack until the issuer is live and Gate A is explicitly approved.
9. **Recovery delivery:** No password-recovery email delivery adapter is wired into the issuer. Generic password-recovery requests and QuoteFlow migration-reset requests intentionally return 503 until an approved delivery adapter is configured. Do not claim end-to-end recovery readiness. QuoteFlow migration-reset completion is wired and separately tested.
10. **Exact-head qualification:** Run the full build, test suite, disposable migration chain, issuer-principal baseline, manual cutover, issuer lifecycle/runtime denials, and rollback qualification on the exact candidate commit. A prior green SHA is not evidence for a later documentation or code head.
11. **Separate approvals:** Obtain explicit approval for production service provisioning, secret provisioning, routing, database grants/migrations, and cutover. CI success does not authorize any of these actions.

## Deployment sequence (future, not authorized)

1. Pin the exact candidate commits for the upstream Actor Gateway and issuer work. Reconcile all affected GHM documentation before opening/integrating release PRs.
2. Deploy the isolated issuer only into a reviewed non-production environment with its own least-privilege `ghm_auth_issuer` login. Verify startup identity checks and `/readyz` against its database.
3. Keep Resource API auth routes available during initial issuer smoke testing. Do not revoke `ghm_runtime` authentication function privileges yet.
4. Configure and test GHM web, Connect and QuoteFlow issuer URLs independently. Exercise registration, login, refresh rotation, logout, existing token verification, and each supported recovery/migration-reset route. Keep browser-cookie mode off unless separately approved.
5. Confirm the issuer's exact ten-function allow-list, zero direct GHM table/view/sequence privileges, no GHM schema CREATE, safe future-function defaults, and no inherited role memberships. The issuer startup enforces the exact database login/effective role, role flags and zero role memberships, then queries and enforces ACLs before opening its HTTP listener. It fails closed if the exact issuer function allow-list differs, direct relation privileges exist, schema CREATE exists, future function defaults are unsafe, or the Resource API runtime's auth-function set differs from the exact two-function allow-list: external person-identity lookup and external business-mapping lookup. Connect Business mapping creation is no longer a Resource API runtime privilege; it is performed by the signed Actor Gateway provisioning operation. Confirm `ghm_runtime` can no longer execute issuer-only lifecycle functions only after the cutover step.
6. Verify recovery delivery is genuinely configured before advertising password recovery. The current source has no delivery adapter; a 503 is expected and fail-closed.
7. Verify key overlap and pepper continuity: the Resource API must verify issuer-signed access tokens during the full access-token overlap window, and the rollback-compatible Resource API must be able to validate existing refresh credentials using the same compatible pepper.
8. Obtain separate approval, then apply `database/cutovers/20261112010000_authentication_issuer_privilege_cutover.sql` in a single session authenticated as `ghm_migrator` after `SET ROLE ghm_schema_owner`. The SQL independently asserts `session_user=ghm_migrator` and `current_user=ghm_schema_owner`; direct superuser execution and execution through another login fail closed. This file is manual-only and must never be added to the automatic migration chain.
9. Immediately re-run the exact principal/function/relation privilege assertions and end-to-end tests. Confirm production routing points to the issuer before considering the Resource API auth path retired.
10. Monitor login, refresh, logout, reset and issuer readiness. Keep the rollback artifact, verified backup, exact grant script, and operator sequence available.

## Database cutover effect

The manual cutover:
- Requires `ghm_auth_issuer` to be LOGIN / NOINHERIT with no elevated role flags or role memberships.
- Removes issuer direct table, sequence and function grants, then grants only the reviewed authentication function allow-list.
- Explicitly removes GHM schema CREATE from the issuer.
- Future schema-owner functions do not inherit PUBLIC EXECUTE after migration `20261112050000`; new application functions require explicit grants.
- Revokes the Resource API runtime's legacy credential/session lifecycle functions.
- Keeps only external person-identity lookup and external business-mapping lookup available to `ghm_runtime`. Direct execution of `auth_link_business_external_mapping` is revoked from application logins; signed Connect Business provisioning invokes the internal helper through the Actor Gateway's SECURITY DEFINER operation.
- Keeps business external mapping separate from authentication issuer authority.
- Keeps QuoteFlow reset enrollment registration as a migrator/operator action, not an issuer or ordinary runtime action.

The issuer allow-list is qualified by `scripts/qualify-auth-issuer-cutover.mjs`. It is intentionally narrower than the complete set of historical auth functions.

## Rollback sequence — coordinated, not automatic

**Never run the SQL rollback while the issuer is still receiving traffic.** The SQL file alone does not restore application functionality.

1. Stop or route all client traffic away from the issuer and stop issuer processes.
2. Restore the pinned, previously qualified Resource API artifact that includes the legacy auth routes and compatible signing behavior. Do not assume the current `main` artifact is suitable without checking its exact SHA and env contract.
3. Restore only the required Resource API secrets through the secret manager: compatible signing key material, verification key set and refresh-token pepper. Do not print or commit secret values. Verify the old API can validate issuer-issued access tokens through their remaining lifetime and existing refresh credentials.
4. Restore client issuer origins/proxy upstreams to the verified prior configuration. Keep Connect browser-cookie mode disabled unless its prior state explicitly differed and a separate approval exists.
5. Apply `database/cutovers/20261112020000_authentication_issuer_privilege_rollback.sql` in a single session authenticated as `ghm_migrator` after `SET ROLE ghm_schema_owner`; the SQL independently verifies both identities.
6. Verify issuer auth-function execution is zero, the documented pre-issuer `ghm_runtime` auth allow-list is restored, and no direct table/sequence grants were added.
7. Exercise registration, login, refresh rotation, logout and password reset with non-production test accounts before restoring production traffic.
8. Keep the issuer disabled and preserve evidence/logs until the cause is understood. Do not drop its role or database objects as part of an incident rollback.

The rollback SQL restores only the documented pre-issuer-cutover Resource API auth function grants. It deliberately does **not** restore migration/operator privileges removed by earlier migrations, including QuoteFlow reset enrollment registration, QuoteFlow account provisioning, external identity link/bootstrap, or account-ID session administration. It does not change data, remove roles, restore secrets, deploy binaries, or alter client routing.

## Rollback qualification

The rollback SQL is exercised only against the disposable PostgreSQL target by `scripts/qualify-auth-issuer-cutover.mjs`. Qualification checks:
- The issuer cannot execute any auth function after rollback.
- The documented legacy Resource API auth-function allow-list is restored.
- Migration-only QuoteFlow reset enrollment registration and direct provider-business mapping helper execution remain unavailable to the runtime; signed Connect Business provisioning is separately qualified through the Actor Gateway.
- No direct table or sequence privilege is granted as a shortcut.

This is a database ACL rollback test, not a production rollback rehearsal. A full service/client/secret rollback rehearsal remains outstanding.

## Recovery delivery status

The issuer server wires:
- Native registration/login/refresh/logout.
- Password reset completion using the token-bound database function.
- QuoteFlow migration-reset completion, followed by standard login/session issuance.

The issuer server does **not** wire:
- Generic password-recovery token delivery.
- QuoteFlow migration-reset recovery token delivery.

Both request routes return 503 while no delivery adapter is configured. This is intentional fail-closed behavior; it is a go-live blocker for those flows, not a successful recovery qualification. Do not introduce a paid email provider or new service without separate founder approval.

## Explicit non-actions

This runbook authorizes no production action. Do not:
- Apply either manual cutover file to production.
- Create or repurpose Render services/databases.
- Change production database roles, grants, secrets, network allow-lists or routing.
- Enable Connect browser-cookie auth or QuoteFlow Gate A.
- Resume PayFast work while its sandbox is unavailable.
- Resume legal-document work that remains parked.
- Merge PR #272 or this dependent construction branch before exact-head CI, documentation reconciliation and release approval.

## Exact database principal matrix — disposable qualification (2026-11-12)

The following principal boundaries are enforced by application startup or the migration runner and exercised by disposable PostgreSQL 18 CI. This is not evidence that production Render currently matches; production inspection remains mandatory.

| Principal | Database / schema boundary | Role and object authority |
|---|---|---|
| `ghm_runtime` (Resource API) | Database CONNECT; no database CREATE. GHM schema USAGE; no schema CREATE. | LOGIN / NOINHERIT, no memberships or elevated role flags. Retains application-specific relation/function privileges. Exact auth-function set: two lookup functions only. |
| `ghm_auth_issuer` | Database CONNECT; no database CREATE. GHM schema USAGE; no schema CREATE. | LOGIN / NOINHERIT, no memberships/elevated flags, zero direct relation privileges, exact ten-function allow-list, safe future-function defaults. |
| `ghm_actor_gateway` | Database CONNECT; no database CREATE. GHM schema USAGE; no schema CREATE. | LOGIN / NOINHERIT, no memberships/elevated flags, zero direct relation privileges, exact 25 signed/typed function allow-list, no PUBLIC or Resource API execution of gateway functions. |
| `ghm_migrator` | Database CONNECT only; no database CREATE, no GHM schema USAGE/CREATE, no direct GHM relation or sequence privileges. | LOGIN / NOINHERIT, no elevated flags, exactly one direct membership to schema owner with ADMIN FALSE / INHERIT FALSE / SET TRUE. |
| `ghm_schema_owner` | Owns GHM schema and objects; has controlled database/schema DDL authority required by migrations. | NOLOGIN, no elevated role flags, no direct role memberships. Authority is entered only by the dedicated migrator using the exact SET-only membership. |

Exact-head disposable CI evidence: run `43161326835` at `2b2014afff8dc605ab427a15256a41f89c70adab` passed quality, web-quality, Cloudflare Pages, build, migrations, full suite, Connect Business provisioning, Actor Gateway cutovers, issuer cutover/lifecycle/runtime denials and database-only rollback. Runtime, issuer and Actor Gateway startup verifiers now assert database CONNECT without CREATE; runtime additionally requires GHM schema USAGE without CREATE.

Before production migration/cutover, independently inspect live Render role attributes, memberships, membership options, database privileges, schema privileges, object ACLs and ownership against this matrix. Do not infer live compliance from disposable CI. No production changes or paid services were made.

## Manual SQL operator identity guard — 2026-11-12

Both manual issuer SQL scripts now fail closed unless the connection identity is exactly `session_user=ghm_migrator` and the active execution identity is exactly `current_user=ghm_schema_owner`. This prevents a direct superuser/operator invocation from bypassing the controlled migrator path and makes the execution contract self-enforcing in the SQL artifact, not merely a property of the CI harness.

The disposable CI applies the cutover through the same restricted migrator login and SET-only membership used by the migration runner. A migration-contract test covers both cutover and rollback guards. Exact-head CI is required after this change; no production operation was performed.


## SECURITY DEFINER metadata prerequisite

Before issuer or Actor Gateway cutover, migration `20261112090000_pin_security_definer_search_path.sql` must be present in the fully qualified migration chain. It preflights every GHM SECURITY DEFINER function as owned by `ghm_schema_owner` and pins each function-local path to `pg_catalog, ghm, pg_temp`. Issuer and Actor Gateway startup checks independently enforce the same owner/path contract across all GHM SECURITY DEFINER functions, not only their callable allow-lists. Exact-head PostgreSQL 18 migration and startup qualification is mandatory; do not treat the source change or a prior green run as evidence. Unexpected function ownership is a hard stop, not a reason to relax the preflight.


## Latest disposable qualification checkpoint (2026-11-12)

Exact source HEAD `b0711ccebc4adb82fc24256a40a812d0335f8702` passed CI run `43178029417` (`quality` and `web-quality`), including PostgreSQL 18.6 full migration application, issuer and Actor Gateway principal checks, full tests, migration audit, runtime boundary, manual issuer cutover, issuer lifecycle/runtime denials and database-only rollback. This qualifies only the disposable environment. Production role ownership, fresh verified backup, TLS/network topology, recovery delivery, product-client compatibility and separate approvals remain required. Do not merge/deploy from this result alone.


## Complete function grantee prerequisite

The issuer and Actor Gateway startup verifiers now enumerate direct function ACL entries and require every allow-listed function to be executable only by its dedicated principal plus the function owner. Unexpected grants to PUBLIC, Resource API, migrator, payment-provider, or any other role fail closed. The disposable qualification adversarially grants issuer/gateway functions to `ghm_payment_provider`, verifies both failures, removes the grants and verifies clean baselines. Exact-head PostgreSQL 18.6 CI passed at `1db5f78b8a0f0405586fc9ae2675f16732e9374e` in run `43179755317`. This is not production authorization.


## Pre-cutover grant snapshot and rollback baseline

Before Stage 1, after the required prerequisite migrations have been applied and the ledger/checksums independently reconciled, the production post-prerequisite baseline is **18** runtime-executable auth functions: the documented 16-function Resource API overlap plus the two historical account-ID readers `auth_read_account_email(bigint)` and `auth_read_connect_identity_authority(bigint)`. These two readers remain in the current production ACL; targeted source inspection of the Auth Issuer/Resource API auth service, HTTP auth router, Connect identity adapters and QuoteFlow migration auth modules found no callers. Stage 1 revokes those two reader grants and leaves the exact 16-function overlap; Stage 1 rollback restores the 18-function post-prerequisite baseline. Stage 2 still starts from exactly 16 and leaves the two external-identity lookups. Disposable qualification must model all three states exactly. CI evidence from the earlier 16-function-only fixture does not qualify the production-specific 18-function pre-Stage-1 baseline. This does not authorize production cutover.


## 2026-12-01 — Auth Issuer two-phase cutover and client-route reconciliation

This addendum supersedes any interpretation of the earlier deployment sequence that treats the current combined issuer ACL cutover as a safe first step while the issuer is still being brought online. It records source-level findings and a proposed engineering sequence only. It does not authorize production migrations, grants, secrets, service changes, routing changes or deployment.

### Verified source and production state

- The production Auth Issuer deploy after PR #312 built successfully, then failed at startup stage database_privilege_assertion. Identity query, identity assertion and privilege inventory all passed. This is a policy-state failure, not a database-connectivity diagnosis.
- Production read-only evidence recorded in the hosting handover shows the issuer role has no ghm schema USAGE, no direct relation privileges and no issuer function EXECUTE grants; only eight of the ten required functions exist. The two missing functions are introduced by migrations 20261112020000 and 20261112030000.
- The current issuer verifier requires both the final ten-function issuer allow-list and the final two-function ghm_runtime auth allow-list. The current manual cutover applies issuer grants and removes the Resource API runtime's lifecycle grants in one transaction.
- The runbook's intended overlap step (“keep Resource API auth routes available during initial issuer smoke testing”) cannot be performed by the current production issuer binary: it fails closed until the final runtime ACL is already applied. Applying the combined cutover first would remove the currently working legacy auth DB authority before issuer readiness and client routing are proven.
- GHM Resource API production entry point starts with authRoutesEnabled=false. Its disabled legacy auth routes are not a safe fallback once issuer is selected; the fallback is the previously qualified deployed artifact/route arrangement and must be verified explicitly, not assumed.
- QuoteFlow main has a distinct issuer URL setting, EXPO_PUBLIC_GHM_AUTH_ISSUER_BASE_URL, and separate Resource API URL. Its auth client correctly sends registration/login/refresh/logout to the issuer origin. The setting is currently unconfigured; its auth gate fails closed. Do not substitute the Actor Gateway or Resource API URL.
- Connect mainline native/bearer auth facade currently sends /api/v1/auth/* to VITE_GHM_API_BASE_URL (the Resource API origin). Its optional same-origin browser-cookie flow proxies /api/v1/auth/web/* to GHM_INTERNAL_RUNTIME_URL. The proxy's web-auth allow-list is register/login/refresh/logout only. Neither path is demonstrated to target the isolated Auth Issuer. Connect therefore needs a focused issuer-origin/client/proxy reconciliation before it can be counted as routed to the issuer. Preserve the existing native bearer contract and browser-cookie isolation; do not silently change the browser flow or turn it on.
- Auth Issuer source still has no password-recovery delivery adapter; password-recovery requests return 503 until an approved delivery adapter exists. This must remain an explicit feature limitation, not be represented as end-to-end recovery readiness.
- The current issuer service is the existing Free Render service with auto-deploy OFF. Its public URL is service metadata, not a qualified origin. The service still requires an approved database network/TLS path and verified /readyz plus end-to-end tests. No new paid infrastructure is approved.

### Required engineering correction — separate grant staging from runtime revocation

The current combined manual cutover is too coarse for a zero-downtime, fail-closed transition. Before any production operation, implement and qualify two separately guarded manual stages (not automatic migrations):

1. **Issuer enablement / overlap stage:** after the required functions and prerequisite least-privilege migrations are present and the production ledger is authoritatively reconciled, require the exact 18-function post-prerequisite runtime baseline (the 16-function overlap plus the two legacy account-ID readers). Grant only the reviewed schema USAGE and exact ten-function issuer EXECUTE allow-list; remove accidental direct relation/sequence/function grants from the issuer; revoke runtime execution on the two unused legacy readers. The resulting runtime state must be exactly the documented 16-function overlap. Keep that 16-function Resource API auth authority intact during issuer deployment and smoke tests.
2. **Runtime authority retirement stage:** only after issuer /readyz, full lifecycle smoke tests, client routing, existing-token verification and rollback checks pass, revoke the issuer-only lifecycle EXECUTE grants from ghm_runtime, leaving exactly the two documented external-identity lookup functions. Re-run both issuer and Resource API ACL assertions and the full client smoke suite immediately.

The issuer startup verifier must be changed and qualified to accept exactly two explicit states during the overlap window: (a) issuer has the exact ten-function allow-list while runtime retains the documented 16-function pre-cutover allow-list; or (b) issuer has the exact ten-function allow-list while runtime has the final two-function allow-list. It must reject every other state, including extra issuer functions, direct relation privileges, unsafe defaults, unexpected SECURITY DEFINER grants, and any unexpected runtime auth function. The current final-state verifier must not be weakened into a broad “some privileges present” check.

Create exact guarded SQL artifacts for the two stages and corresponding rollback/reversal artifacts. Keep them under database/cutovers/, not database/migrations/. Update disposable PostgreSQL qualification to exercise: pristine post-prerequisite 18-function pre-Stage-1 state; Stage 1 enablement that removes only the two legacy readers and leaves the exact 16-function runtime overlap; issuer startup and positive lifecycle calls during overlap; runtime denial only after the second stage; exact final ACL state; Stage 2 rollback to 16; and Stage 1 rollback to 18. The qualification must execute the exact SQL artifacts and verify effective privileges/actual denied calls under the real restricted principals.

### Client and deployment order after source qualification

1. Reconcile the exact production migration ledger and the two missing migration checksums through the established ghm_migrator administrator path. Keep config/production-migration-batches.json exactly []; do not run a production migration as part of this documentation/source task.
2. Complete the approved backup/recovery gate. The 2026-11-23 export record reports 65 .dat files and zero zero-byte files; this is file-integrity evidence only, not an independently restored recovery point. Render Hobby PITR retention is recorded as 3 days (Pro 7 days). Obtain and verify a fresh recoverable backup/restore before any production DDL or ACL operation.
3. Resolve the approved database network/TLS route for the existing issuer service, identify the high-severity npm audit advisory from the exact lockfile, and configure only issuer-specific credentials/secrets through the approved secure interface. Never copy GHM_RUNTIME_DATABASE_URL to the issuer.
4. Deploy the issuer manually with auto-deploy OFF after stage-one source/SQL qualification and approved stage-one provisioning. Verify identity, staged ACL state, /readyz, registration/login/refresh/logout, token signature/claims and Resource API acceptance. Keep recovery endpoints explicitly unavailable until delivery is implemented.
5. Update QuoteFlow's issuer origin only after the issuer is qualified. Reconcile Connect's native bearer issuer origin and its optional browser BFF upstream separately; keep browser-cookie mode disabled unless separately approved. Verify each client on its own exact build/preview and production origin.
6. Only then execute the separately approved runtime authority retirement stage and re-run all positive and negative tests. Preserve a pinned rollback-compatible Resource API artifact and key/pepper compatibility throughout the overlap window.

### Explicit no-action boundary

No migration, production SQL, grant, ACL, role, membership, secret, Render setting, deploy, restart, DNS/origin, product route, APK or user data was changed by this reconciliation. No production migration is authorized. The production migration manifest remains exactly []. This is an engineering correction to the source/runbook sequence, not owner approval to execute either manual stage.


### 2026-12-01 implementation progress — staged ACL source added, qualification pending

A first source implementation of the two-stage design is now present on the reconciliation branch:

- `database/cutovers/20261201010000_authentication_issuer_enablement.sql`: requires the exact 18-function post-prerequisite baseline (16 overlap functions plus two legacy readers), enables issuer schema USAGE and exact ten-function allow-list, revokes the two legacy reader grants from runtime, and leaves the exact 16-function overlap.
- `database/cutovers/20261201020000_authentication_runtime_auth_retirement.sql`: separately guarded stage two; requires the issuer ten-function set and runtime 16-function overlap state before revoking the 14 runtime lifecycle grants.
- `database/cutovers/20261201030000_authentication_issuer_enablement_rollback.sql`: removes issuer grants/schema USAGE and restores the two legacy reader grants, returning runtime to the exact 18-function post-prerequisite baseline.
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


### 2026-12-01 PR #314 CI run #5884 — stale contract expectation corrected

- Exact head `212493748295095f0047c51487169c8892e60b38`; CI run #5884. `web-quality` passed; `quality` failed in the test suite (1,141 passed, 1 failed), before the staged issuer cutover qualification step could run.
- The sole failure was `legacy auth fixtures are isolated before baseline and seeded only for guarded stage-two retirement` in `src/auth-issuer/database-startup-acl-contract.test.ts`. It still expected the old six-entry fixture count after the qualification fixture had been corrected to nine non-allowlisted grantee entries (three grantees across three functions).
- Updated the contract-test regex from six to nine in commit `2b0dd3a69c22e9d2fdad8779a0db23518d245643`. This changes only a source-contract expectation; the database verifier and production ACLs are unchanged.
- Fresh exact-head CI has not yet been confirmed. Keep PR #314 open and unmerged until the entire test suite and staged disposable PostgreSQL enablement, retirement and rollback qualification pass.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret or client route was changed. Production migration manifest remains exactly `[]`.


### 2026-12-01 PR #314 CI run #5886 — contract regex escaping corrected

- Exact head `004d756f8d95f8a21bfd32b2a23e8a4a3d34180c`; run #5886. `web-quality` passed; `quality` failed in test suite (1,141 passed, 1 failed), so staged PostgreSQL qualification steps were skipped.
- Retrieved `ghm-test-suite-diagnostics` artifact and identified the sole failure: test `legacy auth fixtures are isolated before baseline and seeded only for guarded stage-two retirement` asserted an over-escaped regex (`/unsafe_function_grantees\\\\.length,\\\\s*9/`) against source text containing a single escaped dot and whitespace token. The fixture value nine was correct; the contract regex was not.
- Corrected the regex to `/unsafe_function_grantees\.length,\s*9/` in commit `0d2650bcc0102885489f11b9efa220465e7eaf99`. No verifier, qualification SQL or ACL semantics changed.
- Await fresh exact-head CI; do not merge until all tests and full staged disposable PostgreSQL enablement, retirement and rollback qualification pass.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret or client route changed. Production migration manifest remains exactly `[]`.


### 2026-12-01 PR #314 CI run #5888 — disposable Stage 2 issuer fixture corrected

- Exact head before correction: `2f43006f53061370f282b3c193d24cfff1c8c434`; run #5888. Full test suite and preceding disposable PostgreSQL qualification steps passed. The 25-minute `quality` job was cancelled during staged issuer cutover qualification; `web-quality` passed.
- The PostgreSQL server log captured Stage 2's exact guard failure: `issuer must have exactly ten auth function grants before runtime retirement`. This was caused by the qualification fixture, not the production SQL: after validating the issuer's exact ten-function allow-list, the fixture seeded three legacy authority functions with grants to `ghm_migrator`, `ghm_actor_gateway`, `ghm_auth_issuer`, and `ghm_payment_provider`. That deliberately gave the issuer three additional direct EXECUTE grants, invalidating the ten-function invariant before Stage 2.
- Corrected only the disposable fixture: legacy grants now go to migrator, Actor Gateway, and payment provider, excluding the Auth Issuer; Actor Gateway's expected unsafe non-allowlisted grantee count is six (two per each of three legacy functions). Commit `059bf6c2d877977f0b0f59a0abc65a9de2e2d203`. Issuer ACL verifier, Stage 1/2 SQL and production ACLs were not weakened or changed.
- Fresh exact-head CI must still complete the staged disposable PostgreSQL qualification, including Stage 1, Stage 2, both stage rollbacks and final inventories. The 25-minute cancellation remains unresolved; do not increase the limit until the corrected run confirms where the time is spent.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret or client route changed. Production migration manifest remains exactly `[]`.


### 2026-12-01 PR #314 CI #5892 correction

CI #5892 at head `9c7ff6c41c64b9c9ee4cc9ff45feb81c160de1f5`: web-quality and Cloudflare preview passed. Main quality failed in the test suite; staged database steps were skipped. The archived test log identifies one stale source-contract assertion: it expected the legacy fixture grant to include `ghm_auth_issuer` and expected nine unsafe grantee rows, while the qualification script correctly excludes the issuer and expects six (migrator and payment provider across three legacy functions). The contract was corrected in `bf4160e3`, then its regex escaping was corrected in `daf86301`. No verifier, cutover SQL or production ACL was changed. Fresh exact-head CI is still required; do not merge until the full test suite and all staged disposable PostgreSQL and rollback checks pass. Production DB, migration ledger, ACLs, roles, Render settings, deployments, secrets and client routes remain untouched; production migration manifest remains `[]`.

### 2026-12-01 production-baseline correction — Stage 1 now models 18 functions

Fresh read-only production catalog evidence found 24 runtime-executable auth functions before prerequisite cleanup: 11 extras and three missing functions relative to the documented 16-function overlap. The required cleanup migrations reduce the 11 extras and create the three missing functions, but two historical readers (`auth_read_account_email` and `auth_read_connect_identity_authority`) remain runtime-executable. Thus the actual post-prerequisite/pre-Stage-1 baseline is 18, not 16. The earlier staged fixture had incorrectly isolated those two grants before its baseline check.

The current reconciliation branch corrects this mismatch in the Stage 1 SQL, Stage 1 rollback and disposable qualification: Stage 1 requires the exact 18-function baseline, revokes only the two legacy reader grants, and leaves the exact 16-function overlap; Stage 1 rollback restores those two grants and the exact 18-function baseline. The Auth Issuer startup verifier remains strict and accepts only the exact 16-function overlap or final two-function Resource API state. This source correction is not production authorization; exact-head CI and disposable PostgreSQL qualification are still required.

### 2026-12-02 PR #317 CI #5901 correction

Exact-head CI #5901 (`20517481393f31aecf3e6953c30b0fe54dd779ec`) passed `web-quality` but failed the staged Auth Issuer PostgreSQL qualification. The pre-Stage-1 18-function runtime ACL inventory and the post-Stage-1-rollback inventory incorrectly used the restricted `issuerPool`, which intentionally has no `ghm` schema USAGE before Stage 1. PostgreSQL correctly denied that catalog resolution.

Corrected both inventories to use `runtimePool`, the principal whose effective runtime grants are being measured. The Auth Issuer pool remains restricted for issuer ACL assertions and negative access checks. Added source-contract assertions for both query boundaries. No cutover SQL or startup verifier was relaxed. Await exact-head CI #5905; do not merge until the complete quality job, staged PostgreSQL qualification (including both rollback paths), and web-quality pass.

No production database, migration ledger, ACL, role, Render setting, secret, deployment, client route or user data was changed. `config/production-migration-batches.json` remains `[]`.

### 2026-12-02 PR #317 merged; exact-head CI #5906 failure and correction

- PR #317 merged to `main` at `98ebe44be441c2c447b3dc10e2a06fcc742defef` (head `50c22916ce5a15615815e8cdaa327e3e15ce5bb8`). Its `web-quality` check passed, but quality run #5906 (`46809639541`) failed at the staged Auth Issuer PostgreSQL qualification. Do not treat the merge as successful qualification.
- The exact failing exception was `ReferenceError: assertActorGatewayDatabasePrivileges is not defined` at `scripts/qualify-auth-issuer-cutover.mjs:305`. The script imported named exports from the compiled `dist/actor-gateway/database-privileges.js`; the source module exports both functions, but the Node ESM/CommonJS interop at runtime did not provide the named binding. The pre-issuer ACL qualification had passed immediately beforehand (`preIssuerRuntimeAuthFunctions=16`, `unexpectedAuthFunctionGrantees=0`).
- Corrected on branch `fix/auth-issuer-cutover-cjs-acl-import` from current `main` `c315cd1af689270891a5dbc044e5fe9a38d8f48f`, commit `63b68935422aff2605c87ed1682efeaa1a064907`: import the compiled Actor Gateway database-privileges module as its default namespace object and call `readActorGatewayDatabasePrivileges` / `assertActorGatewayDatabasePrivileges` through that object. This leaves the strict ACL verifier, SQL, expected grants and cutover semantics unchanged.
- Exact-head CI run #5914 (`46856181217`) passed on PR #318 head `5071691c735fb2b40b823821f06947dcc4015d3e`: both `quality` and `web-quality` succeeded. The quality job completed the staged issuer enablement, runtime retirement, both rollback paths, and post-cutover SECURITY DEFINER authority inventory on disposable PostgreSQL.
- PR #318 merged to `main` at merge commit `14a9fbcbae4b776daac04e26f9f44ff9b2cf38ad`. This closes the qualification-script import defect; it does not qualify or authorize a production cutover.
- Rechecked `config/production-migration-batches.json` on `main`: exact content remains `[]`.
- The failure did not arise from production DB state, and the correction is qualification-script-only. No production SQL, migration, ACL/grant, role, membership, secret, Render setting, deployment, restart, client route or user data changed.