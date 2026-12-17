# GHM Production Migration Plan — 2026-12-04

**Repository:** `zaidhqdev-sys/GHM`  
**Source ref:** `main` at `d470a92e5b726abce851f9e8e85c761d2f2e4ea3`  
**Target:** Render Frankfurt PostgreSQL 18, database `ghm_db`  
**Mode:** `READ_ONLY_PLAN_ONLY`  
**Verdict:** `PLAN_ONLY_NOT_EXECUTABLE`

## Execution evidence

The production planner `npm run plan:migrations:production` was run from an isolated detached worktree based on the refreshed `origin/main`. The original local checkout, including its pre-existing modified and untracked files, was not altered. The isolated worktree used a local ignored `.env`; the dedicated audit connection value was not committed or recorded here.

The planner connected successfully with:
- `session_user=ghm_audit_login`
- `current_user=ghm_audit_login`
- `database=ghm_db`
- `transaction_read_only=on`
- `verified_tls=true`
- PostgreSQL `server_version_num=180006`

The report explicitly states:
- `execution_performed=false`
- `sql_migrations_executed=0`
- `production_execution_authorized=false`

## Reconciliation results

| Check | Result |
|---|---:|
| Source migration count | 150 |
| Production ledger rows | 105 |
| Current source migrations applied | 95 |
| Ledger-only historical rows | 10 |
| Pending migrations | 55 |
| Canonical checksum matches | 24 |
| Legacy CRLF checksum matches | 62 |
| Historical exception checksum matches | 9 |
| Checksum mismatches | 0 |
| Name mismatches | 0 |
| Retained history registry / verified | 10 / 10 |
| Unrecognized ledger-only entries | 0 |
| Redundant / orphaned production exceptions | 0 / 0 |
| Pending allowlist entries | 55 |
| Invalid / omitted pending allowlist entries | 0 / 0 |

The 55 pending migrations are reported by the planner and its allowlist is complete. This is a reconciliation result, not authorization to apply them.

## Actor Gateway principal preflight

The planner passed the role-only preflight:
- LOGIN=true; INHERIT=false.
- SUPERUSER, CREATEDB, CREATEROLE, REPLICATION and BYPASSRLS are false.
- The only reported membership is `ghm_db_user` as member of `ghm_actor_gateway`, with ADMIN=true, INHERIT=false and SET=false.

The planner explicitly notes that schema `USAGE` and `ghm.assert_actor_gateway(bigint)` are created by pending migration `20261110210000_add_actor_gateway_principal_guard`; they are not expected before that migration is applied. This reconciles with the separate 2026-12-04 read-only ACL audit, which found `ghm` schema USAGE absent. Do not hand-grant it.

## Production batch and authorization

The committed `config/production-migration-batches.json` manifest remains exactly `[]`. The planner reported:
- `batch.status=NO_AUTHORIZED_BATCH`
- `reviewed_batch_selectable=false`
- `production_execution_authorized=false`
- `verdict=PLAN_ONLY_NOT_EXECUTABLE`

The planner process exited with code 2 because no reviewed batch is selectable. This is the expected non-executable planning outcome, not a failed database connection or checksum reconciliation.

## Next safe steps

1. Keep the production batch manifest empty. Do not run `npm run migrate`, invoke the migration runner, or apply any migration manually.
2. Do not hand-grant Actor Gateway schema/function privileges; the reviewed migration chain is the intended path.
3. Continue source-backed qualification of a proposed staged, ordered migration batch, including dependencies, runtime replacement paths, cutovers, rollback, backup/restore evidence and the existing hosting/cost constraints.
4. Obtain explicit review and approval of a concrete batch before changing the manifest. Re-run the read-only planner after any approved source/manifest change.
5. Do not deploy Actor Gateway or set `GHM_ACTOR_GATEWAY_URL` on the basis of this plan alone.

## Change record

This task performed a local dependency installation and a read-only production planning transaction. No SQL migration was executed; no production SQL write, role, membership, grant, secret, database setting, Render service, environment variable, deployment, application route, or user data was changed. The migration manifest remains empty. No additional paid service was provisioned.


## 2026-12-04 follow-up — first-five migration and caller-compatibility review

### Governing records and repository state

Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, the production migration reconciliation handover, the migration-wrapper qualification handover, and the PR #322 runtime-RPC remediation handover. The product-first objective remains to restore Connect and QuoteFlow on GHM; do not turn migration qualification into a standalone platform exercise or repeat unchanged tests.

Current mainline remains `d470a92e5b726abce851f9e8e85c761d2f2e4ea3` at the time of this review. The production batch manifest is exactly `[]`. The remote branch `fix/pending-migration-runtime-rpc-grants` is preserved and PR #322 remains open/draft/unmerged at head `06e914dca8c6a6debbb1122ad7c4230e335975cf`; its recorded base is `a3872ccd0db8dd75b756d716e70fa2139994b4db`, older than current main. GitHub reports `mergeable=false`. Exact-head check runs on `06e914d` show `quality`, `web-quality`, and Cloudflare Pages all completed successfully. These checks qualify source/disposable PostgreSQL only; they do not qualify deployed caller compatibility or authorize merge/execution. PR #323 is also still open/draft at head `3a25cd12dddd0fbd38cb6bfffd9bbc25ddfff1bc`, with the same old base; it is a Resource API diagnostic change, not a migration remediation.

### First-five source inventory

The exact first five pending migrations are:

1. `20261110010000_add_business_supplier_classification` — adds nullable owner-managed supplier classification and a SECURITY DEFINER update RPC. Mainline grants that legacy RPC to `ghm_runtime`; PR #322 removes that grant.
2. `20261110100000_create_account_onboarding_progress` — creates account onboarding progress with a unique account/journey/step identity and lifecycle checks; grants runtime SELECT/INSERT/UPDATE and sequence USAGE/SELECT.
3. `20261110120000_create_business_relationship_outcome_read_models` — creates relationship/outcome types and read models, indexes and seed rows; grants runtime SELECT only and explicitly withholds direct runtime DML.
4. `20261110140000_allow_pending_storage_object_cleanup` — expands the storage lifecycle constraint and creates the SECURITY DEFINER deletion-pending RPC. Mainline grants that legacy RPC to `ghm_runtime`; PR #322 removes that grant.
5. `20261110160000_add_admin_capability_catalogue_governance` — creates three SECURITY DEFINER capability governance RPCs. Mainline grants them to `ghm_runtime`; PR #322 removes those grants.

The first-five transaction-wrapper issue is already fixed and merged in PR #321 (merge commit `50e86338cf5600fe686f59b91d55f0e19ffe0432`). Its actual-runner qualification on disposable PostgreSQL 18.6 passed. Do not repeat that unchanged qualification.

### PR #322 dependency and cutover finding

PR #322 changes three of the first five migrations (supplier classification, storage deletion-pending, and capability governance) to revoke legacy RPC execution from PUBLIC, `ghm_runtime`, and `ghm_migrator`. The replacement gateway paths are not all present in the first-five prefix:

- Capability governance wrappers are introduced by pending migration `20261110250000` (position 11); signed assertion binding follows at `20261111020000` (position 15).
- Supplier classification gateway wrapper is introduced by `20261110260000` (position 12); signed assertion binding follows at `20261111030000` (position 16).
- Signed storage deletion-pending gateway wrapper is introduced by `20261112140000` (position 40).

The migration selector requires an exact contiguous prefix and limits each batch to five migrations. Therefore the PR #322 first-five changes remove legacy execution before all replacement gateway SQL paths are installed. This is a real intermediate availability/cutover gap. The branch's disposable first-five ACL qualification proves the post-migration ACL state only; it does not prove that deployed product callers can operate through the not-yet-installed wrappers during that interval.

The current mainline first-five source has not yet adopted those PR #322 revocations. It preserves the legacy runtime grants, so it is not itself a completed security cutover. Do not merge/rebase PR #322 or select a first-five batch merely because exact-head CI is green. Any revised proposal must preserve the strict contiguous queue and demonstrate an end-to-end caller-compatible sequence; do not skip or reorder pending migrations to reach later wrappers.

### Render caller/deployment evidence refreshed

Read-only Render metadata and deployment history were refreshed:

- `GHM-Internal-Runtime` (`srv-damupsek1f9s73eq8kkg`) remains Frankfurt Free, branch `main`, auto-deploy off. Its latest deployment attempt `dep-dc8tdq2vcj2c7394pi3g` (commit `8133f8edd6c7d4b8942fa639631904b371580999`) ended `update_failed` on 2026-12-03. The last historical successful deploy is `dep-dbpmv8jrjlhs73abkli0` at source `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`; do not describe that historical success as current health.
- `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`) remains Frankfurt Free, branch `main`, auto-deploy off. Its four returned deployment attempts all failed; latest `dep-dc0b5lbm8hqs73dh2ds0` at `0dc1b27c2b7de71c77d071966a9f374e13075e2b` ended `update_failed` on 2026-11-20. No successful/live Actor Gateway deploy is evidenced.
- Mainline source now wires production storage metadata through the gateway client and fails closed when production storage is enabled without the required gateway URL/attestation configuration. The legacy repository fallback still contains direct calls to `ghm.storage_mark_deletion_pending`, but production route wiring requires the gateway. The latest Runtime deployment failed, and the Actor Gateway has no successful deploy; source wiring is not proof of a working deployed path.
- The existing PR #322 handover's dedicated read-only ACL evidence from 2026-12-03 found the legacy storage functions still executable by `ghm_runtime`, with the expected gateway wrapper signatures absent at that audit. The 2026-12-04 planner refreshed ledger/checksum/role-preflight evidence, not the live function ACL inventory or deployed caller status.

### Decision and next action

No first-five production batch is selected or approved. Keep `config/production-migration-batches.json` exactly `[]`. Do not merge PR #322, execute migrations, hand-grant privileges, deploy services, or set `GHM_ACTOR_GATEWAY_URL` on the strength of this review.

The next useful work is to reconcile the latest failed Runtime and Actor Gateway deployments using safe stage/event evidence, then prove a functioning Actor Gateway + Runtime caller path for the affected operations. Separately obtain a fresh production backup and verify restore to an isolated target. Only after those prerequisites are evidenced should the contiguous first-five proposal be reconsidered. Keep the no-additional-paid-infrastructure constraint; do not create another service or change plans.

### Change record

This follow-up used repository source/PR/branch reads, the already completed read-only production planner evidence, and read-only Render service/deployment metadata. No source code, PR disposition, branch, manifest, production SQL, role, membership, grant, secret, environment variable, service configuration, deployment, or application data was changed. No migration was executed and no additional cost was incurred.


## 2026-12-04 follow-up — Runtime deployment log evidence

A read-only Render event and log retrieval was performed for the latest GHM Internal Runtime deployment attempt:
- Service: `GHM-Internal-Runtime`, `srv-damupsek1f9s73eq8kkg`
- Deployment: `dep-dc8tdq2vcj2c7394pi3g`
- Source commit: `8133f8edd6c7d4b8942fa639631904b371580999`
- Build: succeeded (Node.js 26.14.0; `npm ci --include=dev && npm run build`; TypeScript build passed).
- Deploy: `update_failed`; process exited non-zero.

The retrieved application log now gives the precise first startup failure:
`GHM_ACTOR_GATEWAY_URL is required when production storage is enabled` from `createApp` in `dist/http/app.js`. This is a confirmed configuration/startup guard failure for that deployment, not a database identity or migration-ledger failure.

The same log window also contains a second instance which emitted `GHM Core Engine listening on port 10000`, followed later by Render's port-scan timeout stating that no open ports were detected. Record both observations; do not treat the listening log alone as a healthy deploy or successful health check. The service remains on a failed deployment record.

This evidence reinforces that the Runtime is not yet deploy-qualified against the current production storage gateway requirement. It does not justify setting `GHM_ACTOR_GATEWAY_URL` to the existing public Free Actor Gateway URL: the Actor Gateway service has no successful deployment in its returned history, has not passed its database privilege assertion, and its ingress/network topology is not production-qualified. Do not set the Runtime URL, disable the production guard, or redeploy as a workaround.

No environment variables were read or changed, no deployment/restart was triggered, and no production database, role, grant, migration, or data was changed during this log retrieval.


## 2026-12-04 follow-up — Actor Gateway deployment evidence and startup contract

### Current service/deployment evidence

A fresh read-only Render inspection was performed for `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`) and GHM Internal Runtime (`srv-damupsek1f9s73eq8kkg`).

Actor Gateway:
- Service remains Frankfurt Free, branch `main`, auto-deploy disabled, health check `/healthz`, public ingress allowlist `0.0.0.0/0`.
- Render returned four deployment attempts; all four are `update_failed`. Latest returned attempt is `dep-dc0b5lbm8hqs73dh2ds0`, source `0dc1b27c2b7de71c77d071966a9f374e13075e2b`, finished 2026-11-20 20:52:45Z.
- Render event history for the service returned no events. The log query for the latest deployment window (2026-11-20 20:45Z–21:05Z) returned no logs. Therefore this refresh does not recover the historical startup error stage; do not invent or restate a precise Render log error for that deployment.
- The service metadata still reports no open ports. This is service configuration metadata, not evidence by itself of the process's actual listener state.

Runtime:
- Latest attempt remains `dep-dc8tdq2vcj2c7394pi3g`, source `8133f8edd6c7d4b8942fa639631904b371580999`, status `update_failed`.
- Its retrieved 2026-12-03 logs still show `createApp` exits because `GHM_ACTOR_GATEWAY_URL` is required when production storage is enabled. A second instance logged that it was listening on port 10000, but Render later reported port-scan timeout. Neither is a healthy deployment.

### Source-backed Actor Gateway startup contract

Re-read current-main `src/actor-gateway/server.ts`, `src/actor-gateway/database-privileges.ts`, `src/actor-gateway/database-privileges.test.ts`, and `src/actor-gateway/database-startup-acl-contract.test.ts`.

The startup sequence is explicit:
1. Load required environment and JWT/capability assertion configuration.
2. Connect using `GHM_ACTOR_GATEWAY_DATABASE_URL` and the explicit `DATABASE_SSL_MODE`.
3. Verify the database identity and restricted role/membership attributes.
4. Query and assert the exact Actor Gateway database privilege contract.
5. Only then open the HTTP listener.

The privilege assertion requires database CONNECT, schema `ghm` USAGE, no database/schema CREATE, no direct table/column/sequence privileges, the exact gateway function EXECUTE allowlist, no PUBLIC or `ghm_runtime` execution of gateway functions, safe SECURITY DEFINER ownership/search paths and safe function default ACLs. The current exact expected list contains 40 signatures, with only the signed Business Capability create signature optionally absent in the pre-create startup stage. The stage does not permit a generally incomplete function set.

This source contract aligns with the already-recorded 2026-12-04 read-only production ACL evidence: the live gateway principal lacked schema `ghm` USAGE, and the prior function ACL inspection did not show the expected gateway execution grants. Pending migration `20261110210000_add_actor_gateway_principal_guard` creates schema USAGE and the principal assertion function; later pending migrations introduce and grant the other gateway wrappers. Do not hand-grant privileges.

### Reconciliation and decision

The latest available Actor Gateway deployment is old and its Render logs are unavailable. The current live ACL evidence plus current-main startup code identify concrete prerequisites, but they do not prove which exact check failed in the 2026-11-20 deployment. Do not trigger another deploy merely to obtain logs: the live database privilege contract is not yet satisfied.

PR #322 remains open/draft/unmerged at head `06e914dca8c6a6debbb1122ad7c4230e335975cf`, with exact-head CI run #5981 passing. PR #323 remains open/draft/unmerged at head `3a25cd12dddd0fbd38cb6bfffd9bbc25ddfff1bc`, with exact-head CI run #5983 passing. Both PRs still record base SHA `a3872ccd0db8dd75b756d716e70fa2139994b4db`; neither is merged. Their CI results do not satisfy the production startup contract or authorize a deploy.

The migration chain remains the controlling path for the required schema/function privileges. The strict production migration selector is contiguous and limited to five migrations per batch; the first five reviewed by the existing handover do not install the full Actor Gateway function allowlist. PR #322's early revocations also precede several replacement gateway wrappers. Do not merge it, deploy the gateway, set `GHM_ACTOR_GATEWAY_URL`, or populate the production batch manifest as a workaround.

### Next actionable source task

Build one source-backed dependency matrix for the 40 expected Actor Gateway signatures: exact creating/granting migration, signed-assertion binding migration where applicable, Runtime/Connect caller path, and the earliest contiguous migration prefix at which the gateway startup contract and the required product operations can both be satisfied. Reuse the existing migration/PR qualification; do not repeat unchanged CI. Use this matrix to resolve the PR #322 cutover window and stage the contiguous batches. Keep `config/production-migration-batches.json` exactly `[]` until the sequence, backup/restore evidence, rollback and owner approval are complete.

### Change record

This follow-up used read-only GitHub source/PR/CI and Render service/deployment/log queries. No source, PR, branch, environment variable, Render service configuration, deployment, production database, role, grant, migration, manifest or product data was changed. No migration was executed and no additional paid infrastructure was provisioned.


## 2026-12-04 follow-up — Actor Gateway function-to-migration dependency matrix (source review)
### Exact startup inventory
Re-read current-main `src/actor-gateway/database-privileges.ts`. Its 40 expected executable signatures comprise:
- 1 assertion verifier: `ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)`.
- 3 commercial-document/payment authority functions.
- 2 campaign write functions and 1 campaign-review presentation read.
- 1 signed Business Capability create function.
- 32 other signed gateway operations covering capability catalogue/drafts/lifecycle/evidence, saved businesses, identity/registration, business profile/supplier classification, hours, trust scores, logo and storage.

The source startup stage `pre_business_capability_create` permits the Business Capability create signature to be absent and also has a specific three-function campaign-review compatibility exception. It does not permit arbitrary omissions or older unsigned overloads. The default stage is pre-create; `full` requires the create function too.

### Source-confirmed migration ownership

The following function families were matched directly against current-main SQL migration definitions and explicit `GRANT EXECUTE ... TO ghm_actor_gateway` statements:

| Migration | Functions installed/granted | Qualification |
|---|---|---|
| `20261110210000` principal guard | `assert_actor_gateway(bigint)`; schema `ghm` USAGE | Additive principal foundation; no legacy runtime revokes. |
| `20261110220000` self identity | Initial unsigned `gateway_get_actor_identity(bigint)` | Later signed wrapper replaces the overload. |
| `20261110230000` registration read | Initial unsigned `gateway_read_business_registration_identity(bigint,bigint)` | Later signed wrapper replaces the overload. |
| `20261110233000` registration write | Initial unsigned `gateway_update_business_registration_identity(bigint,bigint,text,text,text)` | Later signed wrapper replaces the overload. |
| `20261110250000` capability governance | Initial unsigned list/create/update/lifecycle overloads | Later signed/context-bound wrappers replace these overloads. |
| `20261110260000` supplier classification | Initial unsigned supplier-classification overload | Later signed/context-bound wrapper replaces it. |
| `20261110270000` business profile | Initial unsigned profile-update overload | Later signed/context-bound wrapper replaces it. |
| `20261111020000` capability signed assertion | Initial signed assertion verifier and signed capability catalogue/draft/lifecycle overloads | These are subsequently replaced with request-context-bound signatures. |
| `20261111030000` supplier signed assertion | Signed supplier-classification overload | Later request-context-bound signature replaces it. |
| `20261111040000` profile signed assertion | Signed business-profile overload | Later request-context-bound signature replaces it. |
| `20261111050000` registration/self-identity signed assertion | Signed identity and registration read/write overloads | Later request-context-bound signatures replace them. |
| `20261111060000` request-context binding | Context-bound assertion verifier and context-bound capability, supplier, profile, identity and registration operations | Establishes the current six-argument assertion-verifier signature and the current request-context form for this initial feature set. |
| `20261111070000` Business Capability mutations | Context-bound replace assertions, transition verification, review evidence and submit evidence | Installs four gateway operation signatures plus the shared assertion verifier. |
| `20261111100000` saved businesses | Context-bound list/get/create/delete saved-business operations | Four current gateway operation signatures. |
| `20261111130000` business hours | Context-bound replace-business-hours operation | Read projection is separately added by `20261111140000`. |
| `20261111150000` trust score | Context-bound calculate-business-trust-score operation | Read projection is separately added by `20261111170000`. |
| `20261111160000` business logo | Context-bound set-business-logo-object operation | One current gateway operation signature. |
| `20261112080000` Connect provisioning | Context-bound Connect business provisioning operation | One current gateway operation signature. |
| `20261112140000` storage metadata | Context-bound storage create-pending/get-object/mark-deletion-pending operations | Other storage transitions are separate migrations. |
| `20261120010000` Business Capability create | Context-bound `gateway_create_business_capability(bigint,bigint,uuid,text,text,jsonb)` | Only expected signature explicitly optional in pre-create stage. |
| `20261120011000` create assertion allowance | Extends the shared assertion verifier's allowed operation/context contract | Required companion to the create operation; does not itself add a new gateway function signature. |

This is a direct definition/grant mapping for the files listed above, not yet a complete 40-row ownership/caller matrix. The commercial-document/payment, campaign-review, remaining storage transitions, trust-score projection and business-hours projection families still require exact migration and caller mapping before the matrix can be called complete.

### Key sequencing result

The first five pending migrations are `20261110010000`, `20261110100000`, `20261110120000`, `20261110140000`, and `20261110160000`. They are unrelated prerequisite/business-read-model/storage-cleanup/catalogue-governance changes and do not install the Actor Gateway principal or its function allowlist.

The principal foundation is the sixth pending migration, `20261110210000`. The next four pending migrations introduce initial unsigned gateway operations, and later signed/context-bound migrations replace those signatures. Therefore:
- A five-migration batch beginning at the current pending head cannot make Actor Gateway startup pass.
- The initial gateway function migrations alone do not satisfy the current exact 40-signature startup contract.
- The sequence must be qualified across multiple contiguous batches; no early cutover/revocation is safe merely because a principal or first typed wrapper exists.
- The 40-function inventory is a startup allowlist, not proof that every operation is already wired to a production HTTP route or that every downstream feature has passed end-to-end qualification.

### Decision
No production batch has been selected. `config/production-migration-batches.json` remains `[]`. The remaining work is to complete the exact mapping for the other expected function families and source callers, then review PR #322's revocation timing against the first contiguous point where both gateway and legacy Runtime callers have an operational replacement. Continue to preserve the 5-migration maximum and release gates; do not manually grant, execute, deploy, merge, or set the Runtime gateway URL as a workaround.

### Change record

This source review fetched current-main migration SQL and startup privilege code only. No code, PR, branch, database, role, grant, manifest, Render setting, deployment or product data was changed. No migration was executed.


## 2026-12-04 follow-up — first dependency-matrix slice and PR #322 cutover findings

### Evidence refreshed
- Read current-main `src/actor-gateway/database-privileges.ts`: the startup allowlist is 40 signatures. Startup compares the exact effective executable set (with narrowly defined pre-campaign and pre-Business-Capability-create stage exceptions), and separately rejects PUBLIC/runtime execution, unsafe SECURITY DEFINER functions/default ACLs, and non-allowlisted grantees.
- Read the initial Actor Gateway migrations `20261110210000` through the gateway feature migrations, including the signed wrapper patterns. The first principal migration is additive: it provisions `ghm.assert_actor_gateway(bigint)`, grants schema USAGE and that function only; it does not install the complete feature allowlist.
- Re-fetched PR #322 metadata and patch. It remains open, draft, unmerged, based on stale base SHA `a3872ccd0db8dd75b756d716e70fa2139994b4db`; head `06e914dca8c6a6debbb1122ad7c4230e335975cf`. Its actual migration edits are confined to three pending migrations: `20261110010000`, `20261110140000`, and `20261110160000`. It removes `ghm_runtime` execution grants from supplier classification, storage deletion-pending, and the three capability-governance legacy RPCs, and adds explicit revokes from PUBLIC/runtime/migrator. Its body itself says exact-head CI and focused disposable-PostgreSQL qualification are required before merge.
- PR #322's patch does not add replacement gateway wrappers in those three edited migrations. Replacement wrappers are separate later migrations, so a production sequence must not be assumed safe solely because PR #322 CI passes.

### Dependency matrix — evidence-backed initial slice

| Capability / legacy entry point | Direct legacy runtime grant removed by PR #322 | Gateway replacement / evidence | Sequence implication |
| --- | --- | --- | --- |
| Supplier classification update: `ghm.update_business_supplier_classification(bigint,bigint,boolean)` | `20261110010000` | `20261110260000` installs `ghm.gateway_update_business_supplier_classification(...)`; signed assertion operation is `supplier.classification.update` | Do not apply the revoke before the wrapper is present and the caller path is switched/qualified. |
| Storage deletion-pending: `ghm.storage_mark_deletion_pending(bigint)` | `20261110140000` | Later signed storage gateway work is in the storage Actor Gateway migration chain (including `20261112140000`); confirm exact wrapper/signature and runtime route before cutover | This is not a first-five safe revoke. Keep the existing runtime path until the replacement route is proven. |
| Capability draft create/update and lifecycle transition | `20261110160000` | Signed capability mutation gateway work is introduced by `20261111070000`; wrappers include create/update/transition and use the signed capability assertion path | Three direct grants are removed together; do not revoke until all three gateway routes and callers are qualified. |
| Actor identity read | Not part of PR #322 | `20261110210000` creates principal assertion; `20261110220000` adds `gateway_get_actor_identity` | Principal foundation is not equivalent to a complete feature gateway. |
| Business registration identity read/write | Not part of PR #322 | Separate read/write gateway migrations `20261110230000` and `20261110233000`, followed by signed binding migrations | Keep the read/write wrapper and signed assertion stages together in dependency review. |
| Business capability create | Not part of PR #322 | `20261120010000` adds create wrapper; `20261120011000` adds the signed assertion allowance | Current startup stage explicitly allows only this exact signature to be absent before create; this is not a general waiver. |
| Connect business provisioning | Not part of PR #322 | `20261112080000` adds `gateway_provision_connect_business` and revokes direct access to the legacy mapping helper | Connect caller cutover and provider mapping compatibility must be verified before runtime access removal. |

### First-five contiguous-prefix decision

The first five pending versions from the successful read-only planner are:
1. `20261110010000` — supplier classification
2. `20261110100000` — account onboarding progress
3. `20261110120000` — business relationship outcome read models
4. `20261110140000` — pending storage cleanup
5. `20261110160000` — admin capability catalogue governance

**Decision: do not select this five-migration prefix yet.** PR #322 changes three of these five migrations and removes legacy runtime grants before the separately-versioned gateway replacement/caller qualification is demonstrated. The source evidence does not establish a compatible intermediate production state for the Runtime or Connect callers. The first-five prefix is therefore not approved for production batching.

### Remaining work (not represented as complete)
The matrix is intentionally a first slice, not a claimed 40-row completion. Remaining expected signatures include saved-business, business-hours, trust-score, business-logo, campaigns/review presentation, commercial document/payment authority, storage object lifecycle, Business Capability evidence/verification, and business profile/registration operations. For each, still record exact migration(s), exact SQL signature, assertion operation/context, caller route, and proof that the caller no longer depends on the legacy RPC before its revoke/cutover.

### Next source action
Continue the matrix by extracting the remaining 40 allowlisted signatures against their exact migration definitions and Runtime/Connect call sites. Specifically resolve the storage deletion-pending replacement route and the three PR #322 legacy call paths before considering the PR's merge. Refresh PR base/mainline and exact-head CI only after the source compatibility work is complete. Do not merge, deploy, alter the manifest, or run production SQL as part of this analysis.

### Change record
Read-only GitHub mainline source, PR metadata and PR #322 patch inspection only. This update changes documentation only. No source migrations, PR branches, CI runs, Render configuration, credentials, production database, grants, roles, data, deployment or production batch manifest were changed. No migrations were executed.


## 2026-12-04 follow-up — remaining gateway family and caller-path review

### Additional source-confirmed operation families

Current-main startup allowlist was reconciled against additional migration SQL and source readers/HTTP clients. This extends, but does not yet complete, the 40-signature matrix.

| Allowlist operation / family | Migration source | Current-main caller evidence | Status / sequencing |
| --- | --- | --- | --- |
| Business-hours read `gateway_get_business_hours` | `20261111140000_add_business_hours_read_projections` | `src/http/business-hours-gateway-client.ts` calls the gateway GET hours route; `src/http/app.ts` wires the gateway client. | SQL wrapper + HTTP client exist. Deployment/route end-to-end is unproven while gateway service is not healthy. Public projection `get_public_business_hours` remains a separate runtime-executable read path. |
| Trust-score calculate/get/list | `20261111150000_add_signed_trust_score_gateway`; `20261111170000_add_trust_score_read_projections` | `src/http/trust-score-gateway-client.ts` exposes GET single/list and POST calculate; app imports/wires it. | SQL and HTTP caller exist. Public/read projections and route wiring need complete verification; no live gateway proof. |
| Storage create/get/deletion-pending | `20261112140000_add_signed_storage_metadata_actor_gateway` | `src/http/storage-metadata-gateway-client.ts` calls POST create, GET object and POST deletion-pending. | HTTP gateway client exists. Mainline `src/storage/repository.ts` still contains direct legacy SQL calls, but production app wiring is gateway-dependent when production storage is enabled. Treat legacy repository as non-production/fallback until route and runtime deployment proof is captured. |
| Storage mark-available/mark-deleted | `20261112150000_add_storage_provider_workflow_attestation` | Same storage HTTP client signs provider workflow attestations and calls the available/deleted endpoints. | Both actor assertion and separate provider attestation are required. This is a two-principal workflow; a simple user assertion is insufficient. |
| Campaign create/update and directory-review presentation | `database/cutovers/20261112160000_campaign_directory_review_actor_gateway.sql` (cutover artifact, not a migration in the pending migration queue) | `src/actor-gateway/campaign-directory-review-reader.ts` calls create/update/presentation SQL; `src/http/campaign-directory-review-gateway-client.ts` exposes HTTP routes. | SQL implementation is in a cutover file, not a normal migration. Must inspect how/when this artifact is invoked and its rollback before counting the functions as present in a migration-only production sequence. |
| Commercial document approval authority manage | `20261116170000_add_founder_only_commercial_document_authority_gateway` | `src/actor-gateway/commercial-document-approval-authority-reader.ts` calls `gateway_manage_commercial_document_approval_authority`. | Founder-only assertion and scoped grant/revoke function installed in this migration. Authority tables are created earlier by `20261116160000`; no authority rows are seeded by that schema migration. |
| Commercial document approval transition | `20261116180000_add_founder_only_commercial_document_approval_transition` | `src/actor-gateway/commercial-document-approval-reader.ts` calls `gateway_approve_commercial_document_version`. | Separate founder-only assertion operation; requires the prior authority schema and active scoped grant event. |
| Commercial consent/payment preparation | `20261116190000_add_commercial_consent_payment_prepare_gateway` | `src/actor-gateway/commercial-consent-payment-preparation-reader.ts` calls `gateway_prepare_commercial_payment_with_consent`; Runtime internal commercial route performs Connect-service assertion and actor resolution. | SQL wrapper is present in source. Product policy remains no paid checkout/entitlements at early launch; this is not authorization to enable paid commercial flows. |

### Important cutover distinction

The source tree has separate `database/cutovers/` artifacts, including:
- `20261111010000_revoke_legacy_capability_governance_runtime.sql`
- `20261111020000_revoke_legacy_registration_identity_runtime.sql`
- `20261111030000_revoke_legacy_business_capability_runtime_mutations.sql`
- `20261111110000_revoke_legacy_saved_business_runtime.sql`
- `20261111130000_revoke_legacy_business_hours_runtime.sql`
- `20261111150000_revoke_legacy_trust_score_runtime.sql`
- `20261111160000_revoke_legacy_business_logo_runtime.sql`
- `20261112160000_campaign_directory_review_actor_gateway.sql` and its rollback.

These are not members of the 55-row pending migration queue reported by the planner. They must not be treated as automatically applied when their timestamp is reached in the migration list. The migration runner/operational process for cutover artifacts, their idempotency, and the exact deployment ordering need explicit qualification. In particular, PR #322 modifies the *migration definitions* for the first five entries, whereas many other legacy runtime revocations are in separately stored cutover artifacts. A single contiguous migration prefix alone does not prove those cutovers ran.

### Caller compatibility findings

- The business-hours and trust-score HTTP clients call the Actor Gateway directly using bearer tokens; they are not evidence that the current Render gateway is healthy.
- Storage's production metadata path has explicit Actor Gateway HTTP methods and a provider-attestation signer. The legacy Postgres storage repository still invokes `ghm.storage_create_pending`, `ghm.storage_mark_available`, `ghm.storage_mark_deletion_pending`, `ghm.storage_mark_deleted`, and `ghm.storage_get_object` directly. The production app's storage wiring must be treated separately from this repository fallback; do not remove legacy grants until production mode and all non-production/test modes are understood.
- Campaign/directory review uses a direct Actor Gateway database reader inside the Actor Gateway process and a Runtime HTTP client. Its SQL deployment artifact is a cutover script, not an ordinary migration.
- Commercial founder-only operations are invoked by dedicated Actor Gateway readers, not by generic user-facing Resource API clients. Commercial payment preparation also has a Connect service assertion boundary. None of these functions is a reason to enable paid product checkout in the early launch.

### Updated sequencing decision

The Actor Gateway's 40-function startup allowlist is not equivalent to a fully qualified production application. Some function families are in ordinary pending migrations, others are in cutover artifacts, and their callers span Runtime HTTP clients, direct in-gateway readers, and storage provider attestations.

Therefore no migration batch can yet be declared gateway-ready solely by reaching migration `20261120011000`. A complete release sequence must include:
1. The contiguous migration prefix through every required allowlist function and assertion change.
2. Explicit execution/verification of required cutover artifacts in their intended order, including rollback readiness.
3. Production-mode Runtime configuration and caller tests against a healthy, private/approved gateway origin.
4. A verified storage provider-attestation workflow.
5. Product-scope confirmation that commercial/payment operations remain disabled where required.
6. A fresh read-only privilege audit proving the exact gateway allowlist and no legacy runtime grants before any final revocation.

Keep the manifest `[]`. Do not deploy the Actor Gateway, set `GHM_ACTOR_GATEWAY_URL`, execute cutover SQL, merge PR #322, or execute production migrations on this source-only evidence.

### Remaining gap

This is still not a complete 40-row signature-by-signature caller matrix. The next pass must extract the exact SQL signature and operation/context for every remaining allowlist entry, map all app route registrations (not just client classes), and inspect cutover scripts/rollback pairs and their invocation mechanism. Do not infer that the presence of a TypeScript client means the route is registered or the deployment is reachable.

### Change record

Read-only GitHub tree, current-main SQL migrations/cutover artifacts, Actor Gateway readers and Runtime HTTP clients were inspected. This handover append is the only change. No source code, PR, branch, manifest, Render configuration, environment variable, deployment, database, role, grant, production data or product entitlement was changed. No migration or cutover was executed.


## 2026-12-04 follow-up — manual cutover execution boundary and hard gates

### Direct inspection of cutover SQL and release scripts

Read current-main `package.json`, Actor Gateway route registration, and the following manual cutover/rollback pairs:
- `database/cutovers/20261111010000_revoke_legacy_capability_governance_runtime.sql`
- `database/cutovers/20261111020000_revoke_legacy_registration_identity_runtime.sql`
- `database/cutovers/20261111030000_revoke_legacy_business_capability_runtime_mutations.sql`
- `database/cutovers/20261111110000_revoke_legacy_saved_business_runtime.sql`
- `database/cutovers/20261111130000_revoke_legacy_business_hours_runtime.sql`
- `database/cutovers/20261111150000_revoke_legacy_trust_score_runtime.sql`
- `database/cutovers/20261111160000_revoke_legacy_business_logo_runtime.sql`
- `database/cutovers/20261112160000_campaign_directory_review_actor_gateway.sql` and `20261112161000_campaign_directory_review_actor_gateway_rollback.sql`
- `database/cutovers/20261116010000_revoke_legacy_storage_metadata_runtime.sql` and `20261116010000_restore_legacy_storage_metadata_runtime.sql`
- `database/cutovers/20261120012000_revoke_legacy_business_capability_runtime_create.sql`

### Confirmed execution boundary

The repository's `package.json` exposes `migrate` as `npm run build && node dist/db/migrate.js`. It does not expose a general manual-cutover runner in the reviewed scripts. These cutover SQL files explicitly say they must never be placed in `database/migrations`; they are manually coordinated operations. The migration planner only selects pending migration batches and explicitly never executes SQL.

Therefore the cutover SQL is a separate release operation requiring a controlled operator procedure, exact session identity, explicit ordering, pre/postcondition checks, rollback selection and evidence capture. Do not assume a migration version automatically invokes a similarly timestamped cutover file.

### Newly verified safety guards

- Capability governance cutover: SQL revokes the three legacy capability RPCs and its header requires deployed/qualified Actor Gateway and capability administration routes.
- Registration identity cutover: revokes legacy read/write functions only after gateway routes are deployed and end-to-end verified.
- Business Capability mutation cutover: revokes table/column/sequence insert and three legacy mutation functions; its header requires signed gateway routes, resolved Render role model and fresh verified backup.
- Saved Business cutover: revokes direct table, sequence and function access; requires both Resource API and Actor Gateway routes deployed and end-to-end qualified.
- Business-hours, trust-score and logo cutovers: revoke legacy Runtime function/table/sequence access only after Actor Gateway routes are deployed and qualified.
- Campaign/review cutover: requires `session_user=ghm_migrator` and `current_user=ghm_schema_owner`, extends the capability assertion operation allowlist, creates three gateway wrappers, grants them to gateway, and revokes legacy Runtime calls. Its paired rollback explicitly requires the gateway routes out of traffic and Resource API rolled back to legacy callers.
- Storage metadata cutover: performs extensive preflight checks on all five legacy functions and all five gateway wrappers; requires exact migrator/schema-owner identity, deployed/qualified Resource API and Actor Gateway, isolated gateway DB identity, runtime startup ACL model and fresh verified recovery point. The paired rollback only restores the reviewed Runtime grants after verifying the cutover state and gateway wrappers.
- Business Capability create cutover: revokes table/column/sequence insert after signed create route is deployed and qualified, gateway principal provisioned, role model resolved and verified backup exists.

### Material release blocker

The cutover files themselves encode the order-of-operations rule: **deploy and qualify new caller path first; then revoke legacy path**. Several cutovers explicitly require old Resource API instances out of traffic. The Actor Gateway currently has no healthy deployment and Runtime currently fails startup without `GHM_ACTOR_GATEWAY_URL`. Thus none of these cutovers is currently eligible, regardless of disposable CI success or migration planner reconciliation.

### Route-registration caution
`src/actor-gateway/app.ts` exposes typed route registrations and `/healthz`; dependency readers can be optional in the app dependency interface. Source presence alone does not prove the production service was constructed with all readers, that every route is active in the deployed artifact, or that requests succeed against the production DB. The route qualification must test the actual production-mode app composition and all required operation paths before any ACL revocation.
### Decision / next action

Do not select a production batch or run a manual cutover yet. Next implementation task is to create a reviewed operator runbook (not a new automatic migration runner) that:
1. Enumerates each cutover SQL file and its exact rollback counterpart (including any missing rollback).
2. States required migration versions and gateway function signatures as preconditions.
3. Requires a fresh independently verified backup/recovery point.
4. Requires the exact `ghm_migrator` / `ghm_schema_owner` identity and transaction safety checks where specified.
5. Requires production Runtime and Actor Gateway deploys healthy, private/approved network path, and all caller end-to-end tests.
6. Orders old-instance traffic drain, gateway route qualification, ACL cutover, and post-cutover read-only ACL verification.
7. Defines a rollback trigger, route traffic reversal order, and exact paired rollback SQL.
8. Captures operator, timestamps, output evidence and approval before each cutover.

Do not add cutover SQL to the migration queue, create a cutover runner, populate the batch manifest, merge PR #322, change Render settings, deploy, or run production SQL during runbook authoring. Keep the migration manifest `[]`.

### Change record

Read-only inspection of current-main `package.json`, Actor Gateway app route registrations, and listed cutover/rollback SQL. This handover append is the only repository change. No production data, roles, grants, migrations, cutovers, branches, PRs, Render settings, secrets, deploys or product entitlements were changed.


## 2026-12-04 follow-up — controlled production cutover runbook authored

Created `docs/operations/ACTOR_GATEWAY_PRODUCTION_CUTOVER_RUNBOOK.md` (commit `37ba3e28d0ef3a9f16da560945906d059e9ee82a`).

The runbook is explicitly marked **CONTROLLED DRAFT — NOT AUTHORIZATION TO EXECUTE**. It records:
- Current planner and live ACL evidence, current Render deployment limitations, and the empty production batch manifest.
- Separation between read-only audit identity and migrator/schema-owner authority.
- Mandatory source/checksum, backup/restore, ACL, Gateway/network, Runtime/Connect caller, cutover/rollback, and approval gates.
- Required ordering: reviewed migration batch, post-migration audit, healthy Gateway, qualified callers, old-instance drain, one manual cutover at a time, immediate post-cutover ACL and smoke-test verification.
- Inventory of the 10 Actor Gateway cutover SQL files and the two paired rollback files found in the current-main tree.
- Seven one-way cutovers with no paired rollback found; these are explicitly non-executable until narrowly scoped rollback scripts are authored and disposable-PostgreSQL qualified.
- Specific rollback constraints for Campaign/Directory Review and Storage Metadata.
- Evidence record template, stop conditions and remaining source tasks.

The runbook does not create a cutover runner, move SQL into migrations, select a production batch, or authorize any database operation. It excludes Auth Issuer cutovers as a separate release track and preserves the early-launch restriction against enabling paid checkout/entitlements.

This is documentation-only. No migration, manual cutover, SQL, role, grant, database, manifest, PR, Render configuration, secret, deployment, or product data was changed. Production batch manifest remains `[]`.


## 2026-12-04 follow-up — exact 40-signature migration and route reconciliation

### Authoritative allowlist
Re-read `src/actor-gateway/database-privileges.ts` on current main and extracted all 40 expected function signatures. Reconciled them against migration SQL, the Campaign manual cutover SQL, Actor Gateway route registration in `src/actor-gateway/app.ts`, production reader construction in `src/actor-gateway/server.ts`, and Runtime registration in `src/http/app.ts`.

The 40 signatures group as follows (argument types are the PostgreSQL function signature types; `timestamp with time zone` is PostgreSQL `timestamptz`):

| # | Exact signature (schema omitted only where obvious: all are `ghm`) | SQL source / prerequisite | Registered caller path |
|---:|---|---|---|
| 1 | `assert_actor_gateway_capability(bigint,text,bigint,uuid,text,text)` | `20261111060000` final request-context assertion; foundation `20261111020000` | Shared signed assertion used by capability, supplier, profile, registration, saved-business, hours, trust, logo, storage and Business Capability readers |
| 2 | `assert_actor_gateway_commercial_document_authority(bigint,bigint,uuid,text,text)` | `20261116170000` | `POST /v1/owner/commercial-document-approval-authority` |
| 3 | `assert_actor_gateway_commercial_document_approval(bigint,bigint,uuid,text,text)` | `20261116180000` | `POST /v1/owner/commercial-document-approval` |
| 4 | `assert_actor_gateway_commercial_payment_prepare(bigint,bigint,uuid,text,text)` | `20261116190000` | `POST /v1/commercial/payment-prepare` (separately feature/launch gated) || 5 | `gateway_create_business_capability(bigint,bigint,uuid,text,text,jsonb)` | `20261120010000` | `POST /v1/business-capabilities` (route registered only when `businessCapabilityCreateEnabled`) || 6 | `gateway_create_campaign(bigint,bigint,uuid,text,text,bigint,text)` | Manual cutover `20261112160000_campaign_directory_review_actor_gateway.sql` | `POST /v1/campaigns` |
| 7 | `gateway_get_business_directory_review_presentation(bigint,bigint,uuid,text,text,bigint)` | Same Campaign cutover | `GET /v1/businesses/:businessId/directory-review-presentation` |
| 8 | `gateway_update_campaign(bigint,bigint,uuid,text,text,bigint,text,text)` | Same Campaign cutover | `PATCH /v1/campaigns/:campaignId` |
| 9 | `gateway_calculate_business_trust_score(bigint,bigint,uuid,text,text,bigint)` | `20261111150000` | `POST /v1/trust-scores/:businessId/calculate` |
| 10 | `gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,text,uuid,integer,text,integer)` | `20261110250000`, signed binding `20261111020000`, context binding `20261111060000` | `POST /v1/admin/capabilities/drafts` |
| 11 | `gateway_create_saved_business(bigint,bigint,uuid,text,text,bigint)` | `20261111100000` | `POST /v1/saved-businesses` |
| 12 | `gateway_delete_saved_business(bigint,bigint,uuid,text,text,bigint)` | `20261111100000` | `DELETE /v1/saved-businesses/:savedBusinessId` |
| 13 | `gateway_get_actor_identity(bigint,bigint,uuid,text,text)` | `20261110220000`, signed/context binding `20261111050000`/`20261111060000` | `GET /v1/actor/me` |
| 14 | `gateway_get_business_hours(bigint,bigint,uuid,text,text,bigint)` | `20261111140000` | `GET /v1/businesses/:businessId/hours` |
| 15 | `gateway_get_trust_score(bigint,bigint,uuid,text,text,bigint)` | `20261111170000` | `GET /v1/trust-scores/:businessId` |
| 16 | `gateway_get_saved_business(bigint,bigint,uuid,text,text,bigint)` | `20261111100000` | `GET /v1/saved-businesses/:savedBusinessId` |
| 17 | `gateway_list_capabilities(bigint,bigint,uuid,text,text)` | `20261110250000`, signed/context bindings `20261111020000`/`20261111060000` | `GET /v1/admin/capabilities` |
| 18 | `gateway_list_saved_businesses(bigint,bigint,uuid,text,text)` | `20261111100000` | `GET /v1/saved-businesses` |
| 19 | `gateway_list_trust_scores(bigint,bigint,uuid,text,text,text)` | `20261111170000` | `GET /v1/trust-scores` |
| 20 | `gateway_manage_commercial_document_approval_authority(bigint,bigint,uuid,text,text,text,text,text,bigint,text)` | `20261116170000` | `POST /v1/owner/commercial-document-approval-authority` |
| 21 | `gateway_approve_commercial_document_version(bigint,bigint,uuid,text,text,bigint,text)` | `20261116180000` | `POST /v1/owner/commercial-document-approval` |
| 22 | `gateway_prepare_commercial_payment_with_consent(bigint,bigint,uuid,text,text,bigint,bigint,bigint,text,text,boolean,timestamptz,text)` | `20261116190000` | `POST /v1/commercial/payment-prepare` (requires both payment-preparation and commercial-launch flags) |
| 23 | `gateway_read_business_registration_identity(bigint,bigint,uuid,text,text,bigint)` | `20261110230000`, signed/context binding `20261111050000`/`20261111060000` | `GET /v1/businesses/:businessId/registration-identity` |
| 24 | `gateway_replace_business_capability_assertions(bigint,bigint,uuid,text,text,bigint,jsonb)` | `20261111070000` | Business Capability route group; Runtime registers `registerBusinessCapabilityRoutes` |
| 25 | `gateway_replace_business_hours(bigint,bigint,uuid,text,text,bigint,jsonb)` | `20261111130000` | `PUT /v1/businesses/:businessId/hours` |
| 26 | `gateway_provision_connect_business(bigint,bigint,uuid,text,text,text,text,text)` | `20261112080000` | `POST /v1/connect/businesses/provision-or-resolve` |
| 27 | `gateway_set_business_logo_object(bigint,bigint,uuid,text,text,bigint,bigint)` | `20261111160000` | `PUT /v1/businesses/:businessId/logo` |
| 28 | `gateway_storage_create_pending(bigint,bigint,uuid,text,text,bigint,text,bigint,text,text,text,bigint,text,text)` | `20261112140000` | `POST /v1/storage/metadata` |
| 29 | `gateway_storage_get_object(bigint,bigint,uuid,text,text,bigint)` | `20261112140000` | `GET /v1/storage/metadata/:objectId` |
| 30 | `gateway_storage_mark_deletion_pending(bigint,bigint,uuid,text,text,bigint)` | `20261112140000` | `POST /v1/storage/metadata/:objectId/deletion-pending` |
| 31 | `gateway_storage_mark_available(bigint,bigint,uuid,text,text,bigint,uuid,text,text,bigint,text,text,text,bigint)` | `20261112150000` | `POST /v1/storage/metadata/:objectId/available` (actor assertion + provider workflow attestation) |
| 32 | `gateway_storage_mark_deleted(bigint,bigint,uuid,text,text,bigint,uuid,text,text,bigint,text)` | `20261112150000` | `POST /v1/storage/metadata/:objectId/deleted` (actor assertion + provider workflow attestation) |
| 33 | `gateway_submit_business_capability_evidence(bigint,bigint,uuid,text,text,bigint,text,text,text,text,text,text,date,date,text)` | `20261111070000` | Business Capability evidence route group; Runtime registers `registerBusinessCapabilityEvidenceRoutes` |
| 34 | `gateway_transition_business_capability_evidence(bigint,bigint,uuid,text,text,bigint,text,text)` | `20261111070000` | Business Capability evidence review route group |
| 35 | `gateway_transition_business_capability_verification(bigint,bigint,uuid,text,text,bigint,text,text,text)` | `20261111070000` | Business Capability verification route group |
| 36 | `gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,text,uuid,text,uuid,integer)` | `20261110250000`, signed/context bindings `20261111020000`/`20261111060000` | `POST /v1/admin/capabilities/:capabilityId/transition` |
| 37 | `gateway_update_business_profile(bigint,bigint,uuid,text,text,bigint,jsonb)` | `20261110270000`, signed/context bindings `20261111040000`/`20261111060000` | `PATCH /v1/businesses/:businessId/profile` |
| 38 | `gateway_update_business_registration_identity(bigint,bigint,uuid,text,text,bigint,text,text,text)` | `20261110233000`, signed/context bindings `20261111050000`/`20261111060000` | `PUT /v1/businesses/:businessId/registration-identity` |
| 39 | `gateway_update_business_supplier_classification(bigint,bigint,uuid,text,text,bigint,boolean)` | `20261110260000`, signed/context bindings `20261111030000`/`20261111060000` | `PUT /v1/businesses/:businessId/supplier-classification` |
| 40 | `gateway_update_capability_draft(bigint,bigint,uuid,text,text,uuid,text,text,text,uuid,integer,text,integer)` | `20261110250000`, signed/context bindings `20261111020000`/`20261111060000` | `PATCH /v1/admin/capabilities/:capabilityId/draft` |

### Route composition findings

- `src/actor-gateway/server.ts` constructs all 16 reader dependencies and passes them into `createActorGatewayApp`; this is stronger than merely finding reader classes. It also derives `businessCapabilityCreateEnabled` from startup stage and only enables commercial payment preparation through explicit environment flags.
- `src/actor-gateway/app.ts` registers the protected Gateway routes for the listed families. Some dependencies are optional in the app interface and return 503 when missing, but the production server composition supplies them.
- `src/http/app.ts` wires Gateway clients based on `config.actorGatewayUrl` and registers the corresponding Resource API route groups, including business capability, evidence, registration identity, saved business, trust scores and campaigns. This is source composition evidence only, not a deployed/healthy endpoint or successful production E2E evidence.
- Storage `available` and `deleted` are two-principal operations: the user actor assertion and provider workflow attestation are both required. They must be tested independently.
- Commercial payment prepare is explicitly gated in the Gateway by both `GHM_COMMERCIAL_PAYMENT_PREPARATION_ENABLED=true` and `GHM_COMMERCIAL_LAUNCH_AUTHORIZED=true`. Preserve the early-launch no-paid-checkout/no-paid-entitlements boundary; these allowlist functions are not permission to enable paid product flows.

### Startup-stage contract gap identified

In `assertActorGatewayDatabasePrivileges`, the validator computes `preCampaignReviewExpected` by removing the three Campaign signatures, then accepts that set as an alternative to the complete expected set **without conditioning that alternative on startup stage**. Consequently, even when called with stage `full`, the code path can accept a missing Campaign wrapper set. Existing `database-privileges.test.ts` covers the Campaign pre/post sets using the default stage and covers `full` for the Business Capability create signature, but does not assert that `full` rejects the missing-Campaign set.

This is a source-level test/contract gap, not evidence that production currently has this state. The next code task should make the stage model explicit (pre-Campaign, post-Campaign/pre-Business-Capability-create, and full), or otherwise require Campaign wrappers in the appropriate later stage, with tests for every accepted/rejected exact function set. Do not change production env `GHM_ACTOR_GATEWAY_STARTUP_STAGE` or deploy until a reviewed fix and migration/cutover state are agreed.

### PR #322 refreshed status
PR #322 remains open, draft and unmerged at head `06e914dca8c6a6debbb1122ad7c4230e335975cf`; GitHub currently reports it non-mergeable and its base SHA is still `a3872ccd0db8dd75b756d716e70fa2139994b4db`, behind the current mainline. Its body now describes five legacy SECURITY DEFINER write RPCs, while the earlier patch review identified three pending migration files with direct runtime grant changes; reconcile the exact current patch/file list before any review/merge. No merge attempted.

### Updated decision

The 40 signatures are now mapped to their SQL source and Actor Gateway route family. This closes the signature/migration/route inventory task at source level, but does not prove production caller deployment, database grants, E2E success, or safe legacy revocation. The outstanding hard blockers remain: live missing Gateway schema USAGE/function grants; no healthy approved Gateway origin; Runtime production startup/network qualification; seven cutovers without paired rollback; and the startup-stage test/contract gap above.

Keep production migration manifest `[]`. Do not execute production SQL, manual cutovers, migrations, or deploys. Next: make a focused branch/PR for the startup-stage contract test/fix, then reconcile PR #322 against refreshed main and complete caller/rollback qualification.


## 2026-12-04 follow-up — startup-stage allowlist fix opened as PR #324

### Exact 40-signature matrix completed
The 40 expected Actor Gateway signatures in `src/actor-gateway/database-privileges.ts` were individually extracted and reconciled against their SQL source migration/cutover and the production server's reader construction and HTTP route registration. The full matrix and route groups are recorded above. This is source-level reconciliation; it does not prove deployed health, production function existence/grants, or successful live end-to-end requests.

### Defect found and corrected on a draft branch
The prior startup validator accepted the three Campaign functions as absent regardless of startup stage. That meant `full` could pass without Campaign wrappers even though the Campaign cutover is a prerequisite for the complete 40-signature contract. The existing test only checked acceptance of both campaign sets under the default stage and did not assert that later stages rejected the incomplete set.

PR #324 (`fix(actor-gateway): enforce exact startup stage allowlists`) was opened as a draft:
- Branch: `fix/actor-gateway-startup-stage-contract`
- Head: `43520f5c697c39c5c1bcf90deebe793cfea7fbfc`
- Base: main at `0c77e4da2b2577ea3270a2e01c022e6ddfb6b89e`
- Two files changed: `src/actor-gateway/database-privileges.ts` and its test.
- Three exact startup stages now exist:
  - `pre_campaign_review`: permits the exact allowlist minus the three Campaign wrappers and Business Capability create wrapper.
  - `pre_business_capability_create`: requires Campaign wrappers; permits only the exact Business Capability create wrapper to be absent.
  - `full`: requires all 40 functions.
- Unknown stage values fail. Unset retains the prior pre-Campaign default for backward compatibility.
- Tests now explicitly reject missing Campaign functions in later stages and reject missing Business Capability create in full stage.

Exact-head GitHub Actions query for PR event returned no workflow runs at the time checked. Do not describe this as passing CI or tested locally. PR #324 remains draft/open/unmerged and requires exact-head CI and review before merge.

### Deployment caution
Because unset stage still resolves to `pre_campaign_review`, production must not rely on an unset value as proof of its actual migration/cutover state. Before a future deployment, explicitly set the stage matching the independently audited database state. Do not alter current Render environment or deploy as part of this PR.

### PR #322 reconciliation remains separate
PR #322 remains open/draft/unmerged and GitHub reports it non-mergeable, with stale base SHA `a3872ccd0db8dd75b756d716e70fa2139994b4db`. Its body now claims five legacy SECURITY DEFINER write RPCs, whereas earlier patch inspection found three edited pending migrations. Refresh the exact changed-file patch and base before any decision. Do not merge #322 as part of this startup validator correction.

### Change record
Source/test-only PR #324 and this documentation handover update. No migration SQL, production database, roles, grants, batch manifest, Render environment, credentials, deployment, manual cutover, PR #322, or product entitlement changed. Production manifest remains `[]`; no production SQL executed.


## 2026-12-04 follow-up — PR #322 exact patch and CI reconciled

### Refreshed PR state
PR #322 is still open and draft, head `06e914dca8c6a6debbb1122ad7c4230e335975cf`, based on recorded base SHA `a3872ccd0db8dd75b756d716e70fa2139994b4db`. GitHub now reports it mergeable, but the base SHA is behind current main (`6b2175460fcc28c2c45c21fda51e1e3c158891f4`). Do not interpret the mergeable flag as proof that the changes have been tested against the current base. No merge performed.

### Exact 15-file patch inventory
The refreshed PR patch confirms exactly 15 changed files:
1. `.github/workflows/ci.yml`
2. `database/migrations/20261110010000_add_business_supplier_classification.sql`
3. `database/migrations/20261110140000_allow_pending_storage_object_cleanup.sql`
4. `database/migrations/20261110160000_add_admin_capability_catalogue_governance.sql`
5. `database/cutovers/20261116010000_revoke_legacy_storage_metadata_runtime.sql`
6. `database/cutovers/20261116010000_restore_legacy_storage_metadata_runtime.sql`
7. `scripts/qualify-initial-runtime-rpc-grant-remediation-postgres.mjs`
8. `scripts/qualify-storage-metadata-runtime-grant-revocation-postgres.mjs`
9. `scripts/qualify-storage-persistence.mjs`
10. `src/db/business-supplier-classification-migration-contract.test.ts`
11. `src/db/capability-governance-migration-contract.test.ts`
12. `src/db/runtime-database-privileges.test.ts`
13. `src/db/runtime-database-privileges.ts`
14. `src/db/storage-pending-cleanup-migration-contract.test.ts`
15. `docs/06_Implementation/HANDOVER_2026-12-03_RUNTIME_RPC_GRANT_REMEDIATION.md`

This resolves the previous apparent discrepancy: three pending migrations are edited, removing five direct shared-runtime EXECUTE grants (supplier classification: one; storage deletion request: one; capability governance: three). The two storage rollback/cutover files and qualification/tests are supporting changes, not additional pending migration edits.

### Exact-head CI evidence
Fetched exact-head PR workflow run #5981 (run ID `47200102752`) for commit `06e914dca8c6a6debbb1122ad7c4230e335975cf`. Both jobs completed successfully:
- `quality` — success. It includes the full disposable PostgreSQL migration suite, explicit first-five migration ledger/name/checksum and legacy RPC ACL qualification, Actor Gateway principal qualification, signed Gateway and provider dual-proof qualification, storage grant revocation/rollback qualification, and relevant business capability/supplier/profile/campaign/trust/logo/saved-business/hours qualification steps.
- `web-quality` — success.

This is meaningful disposable-PostgreSQL qualification of the PR head. It is not production migration evidence and does not refresh the current production planner snapshot.

### Review of the five RPCs and rollback behavior
The three edited migration files now revoke PUBLIC, `ghm_runtime`, and `ghm_migrator` from the five legacy SECURITY DEFINER functions. No replacement direct runtime grants were introduced. The delegated gateway wrappers remain the intended application write path.

The existing storage rollback and cutover scripts were corrected to reflect that `storage_mark_deletion_pending(bigint)` is already gateway-only after the initial pending migration; the storage rollback baseline therefore expects four remaining legacy runtime grants, not five. Disposable PostgreSQL qualification covers the revised ACL behavior and rollback path. This does not itself make the separate seven one-way Actor Gateway cutovers reversible.

### Required next steps before merge or production consideration
1. Refresh/rebase PR #322 against current main and rerun exact-head CI; retain the exact three-migration/five-function scope.
2. Refresh the read-only production planner against the revised source and current main using the existing dedicated audit identity. The earlier user-provided planner output was from the separate planner worktree at the then-current main snapshot: 150 source migrations, 105 ledger rows, 55 pending, no checksum/name mismatches, complete allowlist, but empty production batch manifest and `PLAN_ONLY_NOT_EXECUTABLE`. It is not a refreshed report for this PR head.
3. Reconcile the revised first-five source checksums with the live production ledger and inspect the first-five exposure window before selecting any batch.
4. Keep `config/production-migration-batches.json` empty until a separate reviewed and approved production batch, fresh restore-verified backup, and all production release gates are satisfied.

### PR #324 current state
PR #324 remains draft/open/unmerged, head `43520f5c697c39c5c1bcf90deebe793cfea7fbfc`, and GitHub reports mergeable. Its base SHA `0c77e4da2b2577ea3270a2e01c022e6ddfb6b89e` is also behind current main by the handover-only commit above. Exact-head workflow query still returned no runs for PR #324. No merge or deploy.

### Change record
Documentation-only update to this handover. PR #322 and #324 remain unmerged. No production migration, SQL, role/grant, data, manifest, Render environment, secret, deployment, or product entitlement changed. Production batch manifest remains `[]`.


## 2026-12-04 follow-up — PR #324 CI failure diagnosed and stage fixture corrected
### Exact CI failure
Fetched full GitHub Actions job logs for failed PR #324 run #5984 (run ID `47375290653`), exact merge commit `5b8170efea802028f01f6d18e16ff0e6c543bbde`, head `43520f5c697c39c5c1bcf90deebe793cfea7fbfc`.
The Actor Gateway principal qualification reached the live disposable database and reported:
- Actual executable functions: 37.
- Expected functions: 40.
- The three missing functions were precisely the Campaign wrappers: `gateway_create_campaign`, `gateway_update_campaign`, and `gateway_get_business_directory_review_presentation`.
- CI explicitly set `GHM_ACTOR_GATEWAY_STARTUP_STAGE=full`, despite the disposable migration chain intentionally not running the separate Campaign manual cutover.
- The assertion therefore correctly failed; this was a CI fixture stage mismatch, not a production ACL defect and not a reason to weaken the full-stage validator.

### Corrective PR #324 commits
Updated branch `fix/actor-gateway-startup-stage-contract`:
- `0c47e40f2b526cfd06cc302e03ff107d9845034d`: retain the Business Capability create wrapper in the pre-Campaign exact set; the pre-Campaign stage omits only the three Campaign wrappers.
- `6d916b3d1043423c564b29f8e71060c9b985d5f9`: set the disposable Actor Gateway principal qualification to `pre_campaign_review`, matching its migration fixture.
- `fe82652041e4c51a908f376fe306b24607a6d2f4`: align stage-resolution tests with the pre-Campaign default.

The pre-Business-Capability-create stage still requires Campaign wrappers and omits only the create wrapper. The full stage still requires every expected function. The full-stage tests explicitly reject any missing Campaign or create wrapper.

Exact-head CI query for `fe82652041e4c51a908f376fe306b24607a6d2f4` returned no workflow runs at the time of the check; do not call the fix green yet. PR #324's mergeability was reported false immediately after the sequential GitHub contents commits; recheck PR metadata and CI after GitHub recalculates its merge ref. No manual merge ref or force-push was attempted.

### Change boundary
PR #324 changes remain confined to the Actor Gateway privilege validator, its unit tests, and the CI fixture stage. No migration SQL, production DB, grants, roles, Render configuration, credentials, deploys, PR #322, or production batch manifest changed. Production manifest remains `[]`.


## 2026-12-04 follow-up — PR #324 second CI failure traced to hard-coded qualification stage

### Run #5988 exact-head failure
Run #5988 for head `fe82652041e4c51a908f376fe306b24607a6d2f4` failed only the `quality` job's isolated Actor Gateway principal qualification; `web-quality` passed.

The disposable database diagnostic showed:
- Actual Gateway EXECUTE allowlist: 37 signatures.
- Main source expected allowlist: 40 signatures.
- The only three missing signatures were the Campaign wrappers: create, update, and directory-review presentation.
- Database CONNECT/schema USAGE and other reported privilege checks passed; no PUBLIC or runtime Gateway execution grants were present.

The mismatch persisted because `scripts/qualify-actor-gateway-principal.mjs` hard-coded `assertActorGatewayDatabasePrivileges(gatewayPrivileges, 'full')`, overriding the CI environment's `GHM_ACTOR_GATEWAY_STARTUP_STAGE=pre_campaign_review`. The server had already been updated to resolve the stage from the environment; the qualification script had not.

### Correction on PR #324
Branch `fix/actor-gateway-startup-stage-contract` now has:
- `fce84c2f6b2c9a6942974c204f3732867559914c`: qualification script resolves the startup stage from `GHM_ACTOR_GATEWAY_STARTUP_STAGE` and passes it into the exact ACL assertion.
- `08548f43beae47447d8cb73d6d2edcd76be2a4e7`: CI sets the stage explicitly on the isolated Gateway principal qualification step (not merely the later Worker smoke-test step).

Exact-head workflow query for `08548f43beae47447d8cb73d6d2edcd76be2a4e7` returned no run at the time of this update. PR #324 remains draft/open; do not describe this fix as CI-passed. This correction preserves the exact 37-function pre-Campaign disposable fixture and does not weaken the 40-function full-stage requirement.

### PR #322 status
PR #322 remains open/draft with its original head `06e914dca8c6a6debbb1122ad7c4230e335975cf`, stale base `a3872ccd0db8dd75b756d716e70fa2139994b4db`, 15 files and 35 commits. It is mergeable according to the current GitHub metadata, but still requires a safe refresh against current main and exact-head CI. No rebase, force update, or merge was attempted in this follow-up.

### Change record
This follow-up changes only PR #324 source/test/CI files and this handover. No production DB, SQL, role/grant, migration, batch manifest, Render environment, secret, deployment, or PR #322 branch changed. Production manifest remains `[]`.


## 2026-12-04 follow-up — PR #324 quality failure isolated to stale source-contract test

### Run #5990
Exact-head run #5990 for `08548f43beae47447d8cb73d6d2edcd76be2a4e7`:
- `web-quality`: success.
- `quality`: failed in the full Node test suite, after the disposable Actor Gateway principal qualification and Worker smoke checks had passed.
- PostgreSQL qualification log explicitly reported `GHM ACTOR GATEWAY DATABASE PRINCIPAL QUALIFICATION: PASS`.
- Overall Node test suite: 1,150 passed, 1 failed.

Downloaded and inspected the `ghm-test-suite-diagnostics` artifact. The only failing test was `Render and Worker enforce the same explicit staged Actor Gateway startup contract` in `src/actor-gateway/database-startup-acl-contract.test.ts`. It still asserted that `scripts/qualify-actor-gateway-principal.mjs` hard-coded stage `full`, which was intentionally removed in favour of resolving the explicit `GHM_ACTOR_GATEWAY_STARTUP_STAGE` environment value. This was a stale source-contract assertion, not a runtime ACL or Worker smoke failure.

### Correction
Updated PR #324 with commit `943e2d28cd7067a8f3d9e0fda045d395a74b71fc`:
- Replace the stale hard-coded-full assertion with assertions that the qualification script resolves the environment startup stage and passes the resolved stage to `assertActorGatewayDatabasePrivileges`.
- No runtime behaviour or migration SQL changed in this correction.

Exact-head CI query for `943e2d28cd7067a8f3d9e0fda045d395a74b71fc` returned no run at the time of update. PR #324 remains draft/open and GitHub currently reports mergeable=false during recalculation. Do not call this correction green until exact-head quality and web-quality complete successfully.

### Change record
Source-contract test-only correction and this handover update. No production DB, SQL, roles/grants, migrations, Render environment, credentials, deployments, PR #322, or production manifest changed. Manifest remains `[]`.



## 2026-12-04 follow-up — PR #324 exact-head CI passed

### Exact-head result

Fetched GitHub Actions run #5991 (run ID `47379844912`) for PR #324 head `943e2d28cd7067a8f3d9e0fda045d395a74b71fc`. Both required jobs completed successfully:

- `quality` — success. All 70 listed steps completed, including TypeScript build, disposable PostgreSQL migration application, isolated least-privilege database role setup, Actor Gateway principal qualification, Cloudflare Worker local-runtime smoke test, storage dual-proof and rollback qualification, signed Gateway/cutover qualification, Runtime boundary verification, and the full Node test suite.
- `web-quality` — success. Web build, tests, dependency audit and security-sensitive toolchain verification all completed.

This closes the exact-head CI gap recorded in the preceding entry. It is source/disposable-PostgreSQL qualification only; it does not prove live production ACLs, deployed Actor Gateway health, production caller compatibility, or authorize a production migration.

### Current PR disposition

PR #324 remains open and draft, head `943e2d28cd7067a8f3d9e0fda045d395a74b71fc`, base branch `main`, and GitHub reports `mergeable=true`. No merge or deployment was performed. Keep the PR draft until it receives the required review and its production-stage implications are explicitly reconciled. In particular, the source default is `pre_campaign_review`; any future production deployment must set the stage to match independently verified database/cutover state rather than relying on the default.

PR #322 remains open/draft/unmerged at head `06e914dca8c6a6debbb1122ad7c4230e335975cf`; its recorded base SHA is stale and GitHub reports `mergeable=false`. Do not merge or rewrite it as part of this PR #324 CI result.

### Change boundary

This follow-up records CI evidence only. No source files, PR branches, migration SQL, production database, roles, grants, Render environment, credentials, deployments, product entitlements, or production batch manifest were changed. `config/production-migration-batches.json` remains exactly `[]`; no production SQL migration was executed.



## 2026-12-04 follow-up — PR #322 exact patch rechecked after PR #324 CI

### PR #324 verified state

PR #324 exact-head run #5991 for `943e2d28cd7067a8f3d9e0fda045d395a74b71fc` completed successfully: both `quality` and `web-quality` passed. GitHub currently reports PR #324 open, draft, unmerged and mergeable. This is CI/disposable-environment evidence only. Keep it draft pending review and explicit reconciliation of the production startup stage with independently verified live migration/cutover state.

### PR #322 exact patch rechecked

PR #322 remains open, draft and unmerged at head `06e914dca8c6a6debbb1122ad7c4230e335975cf`; GitHub reports `mergeable=false`. Its base SHA remains `a3872ccd0db8dd75b756d716e70fa2139994b4db`. The current exact 15-file patch was fetched again. The only pending migration SQL files changed are:

- `20261110010000_add_business_supplier_classification.sql`: revoke PUBLIC, `ghm_runtime`, and `ghm_migrator` from `update_business_supplier_classification(bigint,bigint,boolean)`.
- `20261110140000_allow_pending_storage_object_cleanup.sql`: revoke PUBLIC, `ghm_runtime`, and `ghm_migrator` from `storage_mark_deletion_pending(bigint)`.
- `20261110160000_add_admin_capability_catalogue_governance.sql`: revoke PUBLIC, `ghm_runtime`, and `ghm_migrator` from the three capability governance SECURITY DEFINER functions.

This is five direct `ghm_runtime` EXECUTE grants removed across three migration files. The rest of the patch is CI, two storage metadata cutover/restore files, qualification scripts, contract tests and the PR-specific handover.

### Sequencing decision unchanged

The first-five pending migration prefix contains all three edited migrations, but the signed replacement wrappers for capability governance and supplier classification arrive later in the pending chain, with their signed assertion bindings later still; the storage metadata wrapper arrives later again. PR #322's post-migration disposable ACL tests do not prove that product callers remain operational during the intermediate prefix. The exact contiguous migration queue cannot be skipped or reordered to reach those replacement wrappers.

Therefore do not merge/rebase PR #322 or select the first-five production batch based only on its old CI evidence. The next valid work is a source-backed caller-compatibility solution for the intermediate migration window, followed by exact-head disposable PostgreSQL qualification and a refreshed read-only production planner against the final approved source. No branch rewrite or merge is attempted here.

### Change boundary

This entry records fresh PR metadata, exact patch and PR #324 exact-head CI evidence. No source code, branch, PR disposition, production SQL, roles/grants, Render configuration, secrets, deployments or product settings were changed. Production batch manifest remains exactly `[]`; no production migration was executed.



## 2026-12-04 follow-up — PR #322 intermediate-window proof

### Direct source review

Re-fetched the three current-main migrations, the later gateway wrapper/assertion migrations, and their source contract tests. This confirms the compatibility gap is real for the strict ordered prefix, not merely a speculative deployment concern:

- `20261110010000` currently grants `ghm_runtime` EXECUTE on supplier classification. PR #322 removes that grant. Its Gateway wrapper is not created until `20261110260000`; its signed assertion binding is not installed until `20261111030000`.
- `20261110140000` currently grants `ghm_runtime` EXECUTE on `storage_mark_deletion_pending(bigint)`. PR #322 removes that grant. The signed storage Gateway entrypoint is not created until `20261112140000`.
- `20261110160000` currently grants `ghm_runtime` EXECUTE on the three capability governance functions. PR #322 removes those grants. Initial Gateway wrappers are not created until `20261110250000`; HMAC assertion binding follows in `20261111020000`.

The source contract tests on current main still explicitly assert the old direct Runtime grants for storage and capability governance, while the supplier test expects the later gateway migration to perform the revocation. PR #322 updates these contracts. The Runtime privilege model also retains these functions in its pre-Campaign baseline and groups capability governance/storage for later manual cutover accounting; PR #322 has associated model changes. These test/model changes do not by themselves provide a live caller during the intermediate prefix.

### Decision

Do not merge PR #322 and do not select a first-five production batch containing its grant revocations yet. The exact first-five prefix ends at `20261110160000`, before any of the replacement gateway wrappers above exist. The current mainline application contract therefore cannot be assumed compatible with the revoked grants at that point. Later wrapper migrations and signed bindings cannot be pulled forward or reordered around the strict contiguous migration policy.

Required next artifact: a migration-prefix compatibility design that preserves the relevant Runtime calls until the matching signed Gateway operation is actually present and the application caller is deployed/qualified, or an explicitly atomic release procedure that proves no request can reach the intermediate state. This must be tested against the exact first-five disposable migration prefix and the actual application route/repository call paths. Do not invent an exemption or manual grant.

### Evidence boundary

This is a source-level sequencing conclusion based on current-main migration definitions and contract tests plus PR #322's exact patch. No application caller was switched, no SQL or grants changed, no production data was queried or modified, no PR was rebased/merged, no deployment occurred, and the production batch manifest remains `[]`.

## 2026-12-04 follow-up — prefix-compatible remediation design

### Exact PR #322 behavior and implications

The exact PR #322 patch confirms all five legacy Runtime EXECUTE grants are revoked inside the first-five automatic migration prefix:

- Supplier classification: 20261110010000 removes ghm_runtime EXECUTE.
- Storage deletion-pending: 20261110140000 removes ghm_runtime EXECUTE.
- Capability governance: 20261110160000 removes ghm_runtime EXECUTE on three functions.

The patch also changes the storage cutover/restore ACL guards so deletion-pending is treated as already revoked before the storage metadata cutover. That is not an atomic application cutover: the signed storage Gateway wrapper is introduced later in 20261112140000. Its disposable fixture qualification demonstrates denial under the proposed ACL, but does not establish that the live Runtime caller has been switched before the first-five prefix is applied.
### Recommended prefix-compatible design (not yet implemented)

Retain the legacy ghm_runtime EXECUTE grants in the three early migrations until the matching Gateway route and signed assertion path are installed and application callers are deployed/qualified. Continue to revoke PUBLIC and ghm_migrator as appropriate; do not broaden privileges.

Move each ghm_runtime revocation to the existing or a new separately guarded manual cutover that runs only after the exact replacement route is healthy, caller traffic has switched, old Runtime instances are drained, and the cutover has a qualified rollback:

1. Capability governance: use/review database/cutovers/20261111010000_revoke_legacy_capability_governance_runtime.sql; verify it revokes exactly the three legacy functions after the wrappers and signed assertion binding exist. Add and qualify a paired rollback before scheduling it.
2. Storage deletion-pending: preserve the legacy Runtime grant in the first-five prefix; include the function in the storage metadata cutover's expected pre-cutover Runtime ACL set, then revoke it with the other four storage functions only after signed storage route/provider attestation and caller cutover are qualified. Update the paired restore script to restore exactly the five-function pre-cutover set. Existing PR #322 changes currently encode the opposite pre-cutover assumption and must be revised.
3. Supplier classification: preserve the legacy grant through the prefix; add a narrowly scoped manual cutover and paired rollback (none identified in the current inventory) after 20261110260000 and 20261111030000 are applied and the actual supplier-classification application caller is confirmed switched.

The alternative is an explicitly atomic maintenance-window release: prove all old callers are drained before the first-five prefix begins, deploy the fully qualified Gateway and new caller build before reopening traffic, and provide a tested rollback that does not rely on unavailable old privileges. This alternative is not currently evidenced and should not be assumed.

### Required qualification before implementation/merge

- Identify the exact Runtime repository/service methods and production routes that invoke each legacy function; current search results were inconclusive, so do not claim caller migration is complete.
- Map each replacement wrapper to its signed assertion, route registration, deployed caller and denial tests.
- Extend the first-five disposable PostgreSQL qualification to assert the grants remain available during the intermediate prefix if the staged-cutover design is chosen.
- Add disposable PostgreSQL tests for each manual revocation and paired rollback, including precondition failure when the Gateway route/caller evidence is absent (represented by explicit operator checklist evidence, not a fabricated DB flag).
- Update the runtime privilege stage model so the three groups remain in the pre-cutover baseline until their individual cutovers, and ensure all exact combinations are covered.
- Run full exact-head CI, refresh PR base safely, then rerun the read-only production planner against the resulting reviewed mainline. Do not populate the production batch manifest until release approval.

### Current disposition and evidence boundary

This is a design recommendation, not an implementation or authorization. PR #322 remains open/draft/unmerged with stale base and is not modified by this entry. PR #324 remains separate and CI-green. Production manifest remains []. No production SQL, role, grants, data, deployment, or traffic state changed.
## 2026-12-04 follow-up — cross-repository caller trace

### Connect supplier-classification path

Inspected current Connect main at a1e85d0cae1f87516ae653cb04f526c6957a98f7. The mounted Marketplace service calls the GHM public Directory search with businessType suppliers/contractors. It is a read path; it does not invoke the legacy supplier-classification mutation function. Connect documentation describes supplier classification as a GHM-owned, owner-managed field. No active Connect mutation caller for update_business_supplier_classification was found in the reviewed current-main source. This is not proof that no other product or operator caller exists.

### Connect Business Capability paths

Connect BusinessCapabilitiesPanel uses ghmBusinessCapabilityService, which calls GHM HTTP endpoints for catalogue reads, business capability reads/replacement, and evidence submission. AdminCapabilityEvidencePanel also uses this GHM service for evidence review. These are distinct from the three legacy capability-catalogue governance RPCs.

However, the currently mounted AdminCapabilitiesPanel imports capabilityService from src/lib/lib_supabase.js. Current Connect main's capabilityService.listGoverned reads Supabase capabilities; createDraft calls the Supabase RPC create_capability_draft; related draft/lifecycle actions must be treated as a live legacy caller until the full capabilityService implementation is traced and replaced. This is positive evidence that capability catalogue administration is not yet fully switched to the GHM Gateway path. Do not revoke its legacy database path based only on Business Capability assertion endpoints being on GHM.

### Storage deletion-pending path

Connect's reviewed GHM backend migration handover states that GHM storage metadata maintains pending/available/deletion lifecycle metadata but the inspected HTTP app had no registered storage router at that checkpoint. The current storage Gateway migration adds a backend operation, but the reviewed Connect source did not establish an active caller for storage_mark_deletion_pending. Keep this classified as caller-unverified; do not claim the old Runtime call is unused or that the new route is deployed.

### Revised caller-compatibility conclusion
- Supplier classification: current Connect Marketplace is read-only through GHM Directory; no Connect mutation caller identified in reviewed source. Other callers remain unverified.
- Capability catalogue governance: active Connect admin UI still reaches Supabase capabilityService, while Business Capability assertions/evidence use GHM HTTP endpoints. A complete Connect admin taxonomy migration is still required before removing its legacy path.
- Storage deletion-pending: no active Connect caller established; GHM HTTP storage route and deployed caller qualification remain outstanding.
### Next bounded task

Trace the complete Connect capabilityService implementation and its GHM replacement route contract, then inspect all other mounted products for direct legacy function calls. Do not modify PR #322's migration revocations until the capability admin UI caller is migrated or a controlled cutover/rollback is qualified. Extend the source-level inventory to identify any GHM internal Runtime routes that directly invoke these five functions; current GitHub code search for the unindexed GHM repository returns no results and cannot be treated as a negative caller proof.

### Evidence boundary

Evidence comes from current Connect main files and the existing GHM migration handover; no application files or migrations changed. No PR was rebased/merged, no deployment/traffic change occurred, no production SQL/privilege/data change occurred, and production batch manifest remains [].
## 2026-12-04 follow-up — correction: Connect Supabase catalogue is not a proven GHM Runtime caller### Scope correction

The Connect AdminCapabilitiesPanel imports capabilityService from src/lib/lib_supabase.js. Its listGoverned reads the Connect Supabase capabilities table; createDraft, updateDraft and transition call Connect Supabase RPCs (create_capability_draft, update_capability_draft, transition_capability_lifecycle). These are Connect's separate Supabase database functions. They are not the GHM ghm_runtime principal and are not evidence that a deployed GHM Runtime process invokes the five GHM functions modified by PR #322.

Therefore the previous handover wording that treated the Connect AdminCapabilitiesPanel as a live legacy GHM database caller was too broad. Correct classification: it is an outstanding Connect Supabase-to-GHM product migration dependency, but not a demonstrated caller-compatibility blocker for revoking GHM's ghm_runtime grants. The Connect UI still needs a backend-owned GHM admin catalogue contract before it can leave Supabase; do not invent or wire one to the existing Business Capability assertion endpoints, which are different operations.

### GHM admin API check

Current GHM source search and route inventory did not identify a corresponding founder/admin HTTP API for capability catalogue list/create/update/lifecycle transition. Existing GHM Business Capability endpoints support business assertions and evidence, not governed taxonomy administration. The existing GHM typed Gateway capability-governance functions are not, by themselves, proof of an authenticated HTTP route or Connect caller.

### Revised sequencing requirement

Keep two separate workstreams: (1) PR #322 GHM Runtime grant safety requires direct GHM Runtime call-site/route inventory, exact migration prefix and per-cutover ACL/rollback qualification; (2) Connect product migration requires a newly specified and reviewed GHM admin catalogue API plus Connect service/UI migration and tests. Do not use Connect's Supabase RPCs as evidence for or against GHM ghm_runtime call compatibility.

No application or migration source changed in this correction. No PR/branch/production SQL/grants/deployment/data/traffic changed. Production manifest remains [].
## 2026-12-04 follow-up — GHM Runtime call-site trace (current main 318005c)

### Supplier classification — positive Gateway-only route evidence

Resource API app.ts constructs HttpSupplierClassificationGatewayClient from config.actorGatewayUrl when configured. The managed-business update route branches on input.isSupplier, requires this client and a bearer access token, calls supplierClassificationGatewayClient.update, then reads the business profile. It does not fall back to ghm.update_business_supplier_classification. Actor Gateway app.ts routes that operation to PostgresSupplierClassificationReader.updateSupplierClassification, which calls ghm.gateway_update_business_supplier_classification with a signed supplier.classification.update assertion. Thus the currently mounted Resource API mutation path is Gateway-only; if the client is absent, it returns 503 rather than using the legacy RPC. No direct Resource API call to the old function was found in the reviewed path.

### Capability governance — positive Gateway-only admin route, dormant legacy repository methods

Resource API app.ts constructs HttpCapabilityGovernanceGatewayClient from config.actorGatewayUrl and passes it to registerCapabilityCatalogueRoutes. The four /api/v1/admin/capabilities routes (list, create draft, update draft, transition) call gatewayClient methods only; if the client is absent they return 503. Actor Gateway capability-governance-reader.ts implements these operations using the typed gateway_list_capabilities, gateway_create_capability_draft, gateway_update_capability_draft and gateway_transition_capability_lifecycle wrappers with signed assertions.

PgCapabilityRepository still contains legacy ghm.create_capability_draft, ghm.update_capability_draft and ghm.transition_capability_lifecycle SQL calls. However, the mounted admin catalogue routes do not invoke the corresponding CapabilityService write methods; they use the Gateway client. The CapabilityService instance is passed to the router for /api/v1/capabilities selectable reads. This makes the legacy write methods a dormant code path in the inspected app wiring, not a demonstrated live HTTP caller. Retain tests and verify there are no other imports/consumers before deleting or relying on their dormancy.

### Storage metadata — production route requires Gateway; local/non-production fallback remains

Resource API app.ts creates HttpStorageMetadataGatewayClient only when config.actorGatewayUrl and GHM_STORAGE_PROVIDER_WORKFLOW_ATTESTATION_SECRET are present. In production, storage enabled without actorGatewayUrl fails app startup; storage enabled without provider attestation secret also fails startup. The storage route uses the Gateway metadata store factory when configured. If no factory is supplied and the route is not configured as required, it falls back to TransactionalPostgresStorageMetadataStore, which directly calls legacy ghm.storage_create_pending, ghm.storage_mark_available, ghm.storage_mark_deletion_pending, ghm.storage_mark_deleted and ghm.storage_get_object.

Consequently the mounted production storage path is designed to require the Gateway (not the direct legacy Runtime functions), but non-production and tests can still use the legacy repository fallback. Actor Gateway app.ts exposes the deletion-pending route and dispatches it to PostgresStorageMetadataGatewayReader, which uses the signed gateway_storage_mark_deletion_pending wrapper. This confirms the replacement route exists in source; it does not prove a production deployment is healthy or traffic is using it.

### Consolidated result and cutover implications

- Supplier classification: Resource API mutation caller is Gateway-only in source; Actor Gateway signed wrapper exists. Production URL/deployment and end-to-end caller health still need evidence.
- Capability governance: mounted admin routes are Gateway-only in source; legacy PgCapabilityRepository write methods remain but are not called by those routes. Search for other imports/consumers and ensure Gateway deployment before grant revocation.
- Storage deletion-pending: production config enforces Gateway path when storage is enabled; direct Runtime fallback remains in non-production/test mode. Gateway reader/wrapper exists in source; production deployment and actual end-to-end qualification remain unverified.

The early migration revocations are therefore not all equivalent. The direct Runtime call paths in the current production configuration are intended to be absent for these operations, but that depends on the production app being configured with a real, healthy Actor Gateway and on no other consumer invoking the dormant repositories. Given the existing Actor Gateway production readiness/health blocker and absent production route evidence, this source trace alone does not authorize PR #322 or any ACL cutover.

### Next bounded checks

1. Enumerate every import/constructor of PgCapabilityRepository and TransactionalPostgresStorageMetadataStore outside tests; confirm no alternate production routes or jobs use their legacy write methods.
2. Verify current Resource API production config has Actor Gateway URL and storage attestation configured without disclosing values; verify Actor Gateway origin is real, healthy, and end-to-end qualified before revoking grants.
3. Add explicit tests that production routes never fall back to legacy capability/storage writes when Gateway is unavailable; preserve 503 fail-closed behavior.
4. Reconcile PR #322 tests and runtime privilege-stage model to reflect these exact production-vs-nonproduction paths; retain the strict ordered migration queue and do not hand-edit production grants.

### Evidence boundary

Reviewed current main source at 318005c: src/http/app.ts, capability-catalogue-router.ts, resources/capability/repository.ts, storage-router.ts, storage/repository.ts, storage/service.ts, actor-gateway/app.ts, capability-governance-reader.ts, supplier-classification-reader.ts and storage-metadata-reader.ts. No source code, migration SQL, role/grants, PRs, deployment, secrets, or production traffic changed. Production manifest remains [].
## 2026-12-04 follow-up — composition-root confirmation and exact residual callers

### Capability repository is constructed once in the Resource API composition root

Current main src/http/app.ts imports PgCapabilityRepository and constructs exactly one default CapabilityServiceImpl(new PgCapabilityRepository()) in createApp. It passes that service to registerCapabilityCatalogueRoutes. In capability-catalogue-router.ts, only GET /api/v1/capabilities invokes service.listSelectableCapabilities; all four /api/v1/admin/capabilities governance routes invoke the Gateway client directly and return 503 when it is absent. No create/update/transition service method is called by the mounted route. The default PgCapabilityRepository still contains direct ghm.create_capability_draft, ghm.update_capability_draft and ghm.transition_capability_lifecycle SQL calls, but the composition-root route wiring does not call those methods. The repo-level tests are expected to exercise them directly; they are not production HTTP caller evidence.

### Storage repository is not constructed in the Resource API production composition root

Current main src/http/app.ts does not import or instantiate TransactionalPostgresStorageMetadataStore/createPostgresStorageMetadataStore. It constructs the Gateway store factory from actorGatewayUrl plus the provider workflow attestation secret, and production storage startup explicitly throws if either is absent. It passes that factory and storageMetadataGatewayRequired=true to registerStorageRoutes. The storage route only uses the direct PostgreSQL store fallback when no Gateway factory is supplied and the route is not configured as required; this fallback is not reachable through the production createApp configuration when storage is enabled. The store class remains in src/storage/repository.ts and is used by tests or other explicit callers, but no additional production composition-root caller was identified in the inspected app wiring.

### Updated call-site inventory

- Supplier classification: Resource API route uses the Actor Gateway client only; absent client fails closed. Actor Gateway calls signed gateway_update_business_supplier_classification.
- Capability governance: Resource API admin routes use the Actor Gateway client only; absent client fails closed. The old PgCapabilityRepository governance write methods remain but are not called by mounted production admin routes. Selectable capability reads still use the repository and ordinary table reads, not the three governance RPCs.
- Storage deletion-pending: production Resource API composition root requires the Gateway URL and attestation secret when storage is enabled and passes required=true; no direct PostgreSQL storage repository is instantiated there. Non-production/test fallback remains.

### What this still does not prove

This confirms source wiring, not production configuration values, deployed image version, live Actor Gateway origin, healthy health/typed operations, caller traffic, old instance drain, or absence of independently deployed/older Resource API instances. It also does not prove there are no other repositories/jobs in separately deployed consumers outside this Resource API composition root. Production ACL revocation must remain gated on live deployment/topology evidence and a reviewed cutover/rollback plan.

### Next action

Before modifying PR #322, obtain non-secret evidence of the currently deployed Resource API commit/config state and Actor Gateway service/origin/health, then run the end-to-end signed operations against the actual production topology without changing ACLs. Do not expose env values. If no real Actor Gateway origin exists, stop and record the deployment/topology blocker; source readiness is not a substitute.

### Evidence boundary

Reviewed current-main src/http/app.ts, src/http/capability-catalogue-router.ts, src/resources/capability/repository.ts, src/storage/repository.ts and src/http/storage-router.ts. No source code, migration SQL, ACLs, production data, deployment, secrets, or traffic changed. PR #322 remains open/draft/unmerged; production manifest remains [].
## 2026-12-04 follow-up — Render deployment verification using recorded service configuration

### Environment configuration references found in existing handovers

Recorded Resource API / Actor Gateway integration names include GHM_ACTOR_GATEWAY_URL, GHM_STORAGE_PROVIDER_WORKFLOW_ATTESTATION_SECRET, GHM_ACTOR_GATEWAY_DATABASE_URL, DATABASE_SSL_MODE, GHM_JWT_ES256_PUBLIC_KEY_PEM, GHM_JWT_ES256_KID and GHM_ACTOR_GATEWAY_STARTUP_STAGE. These names and the public Gateway URL are already documented. Secret values were not retrieved, displayed, or changed.

### Fresh Render service and deployment evidence

Read-only Render inspection on 2026-12-04 confirmed:

- Actor Gateway service ghm-actor-gateway, ID srv-dc09scl9el5s73fdgj1g, Frankfurt, Free plan, branch main, auto-deploy off, URL https://ghm-actor-gateway.onrender.com, health path /healthz, public IP allowlist 0.0.0.0/0. Its four returned deployment records all ended update_failed. Latest remains dep-dc0b5lbm8hqs73dh2ds0 at commit 0dc1b27c2b7de71c77d071966a9f374e13075e2b on 2026-11-20. No successful/live deployment is evidenced.
- GHM-Internal-Runtime service ID srv-damupsek1f9s73eq8kkg, Frankfurt, Free plan, branch main, auto-deploy off, URL https://ghm-internal-runtime.onrender.com, health path /healthz. Latest deployment attempt remains dep-dc8tdq2vcj2c7394pi3g at commit 8133f8edd6c7d4b8942fa639631904b371580999 on 2026-12-03, status update_failed. Last successful deployment remains 10-Nov commit c7cf1ebaf4db5912983bfa45bd42747c0854cfaf.

### Runtime failure is now directly confirmed from Render logs

Fresh logs for the 2026-12-03 Runtime attempt show TypeScript build success, followed by createApp throwing: GHM_ACTOR_GATEWAY_URL is required when production storage is enabled. A later instance printed GHM Core Engine listening on port 10000, but Render then reported port scan timeout with no open ports detected. The deployment remained update_failed. This confirms the URL variable is missing/empty in the deployed Runtime configuration at that attempted boot; it does not reveal any secret value.
### Operational conclusion
Do not set GHM_ACTOR_GATEWAY_URL to https://ghm-actor-gateway.onrender.com yet. That URL resolves to an existing public Free Render service, but the service has no successful deployment, its latest recorded startup failed, it has not passed /healthz or typed operation qualification, and its public 0.0.0.0/0 ingress plus Free plan do not satisfy the documented production isolation/availability requirement. Setting the Runtime URL now would merely replace the confirmed missing-variable startup failure with a dependency on an unqualified Gateway.

The recorded Gateway environment variable names do not cure the live production database ACL failure: ghm_actor_gateway still lacks schema ghm USAGE before the relevant migrations are applied, and the committed production migration batch manifest is empty. Do not hand-grant privileges or trigger a deployment as a workaround.

### Next safe action

Keep both services unchanged. The immediate blocker is not an unknown environment-variable name: the Runtime needs a valid production Gateway origin, and the only recorded origin points to a failed Free service. Under the standing no-additional-paid-infrastructure constraint, the documented handover identifies no currently qualified no-cost isolated always-on host. Continue source/CI qualification and preserve the production migration hold until an already-owned compliant compute/network topology and the ordered migration/backup gates are available.

### Evidence boundary

Read-only calls: Render get_service/list_deploys/get_deploy/list_logs for the existing Actor Gateway and Resource API services; GitHub handover review. No environment values were fetched or changed, no service setting/deploy/restart was changed, no database SQL/ACL/role/migration/data changed, no traffic was routed, no paid resource created. PR #322 remains unmerged and production manifest remains [].
## 2026-12-04 follow-up — PR #324 exact-head CI passed and review-ready

### CI and PR state

PR #324 head `943e2d28cd7067a8f3d9e0fda045d395a74b71fc` completed exact-head CI run #5991 successfully. Both `quality` and `web-quality` passed. The quality job included TypeScript build, full test suite, disposable PostgreSQL migrations, isolated Actor Gateway principal qualification, local Cloudflare Workers smoke test, and capability/storage/supplier cutover qualification steps. Cloudflare Pages preview for this head also reported successful deployment. These are CI/preview results, not production deployment or live database evidence.

PR #324 was marked Ready for review after the successful CI result. It remains open and unmerged; base is main, head remains `943e2d28...`, GitHub reports mergeable=true. The change is limited to startup-stage allowlist logic, qualification script wiring, and tests; no migration SQL or production configuration is changed.

### Stage semantics now covered by the PR

- `pre_campaign_review`: exact base allowlist without the three Campaign/directory-review wrappers and without the later Business Capability create wrapper.
- `pre_business_capability_create`: exact allowlist includes Campaign/directory-review wrappers but omits only the later Business Capability create wrapper.
- `full`: exact allowlist requires both Campaign/directory-review wrappers and Business Capability create wrapper.

The CI principal qualification now reads `GHM_ACTOR_GATEWAY_STARTUP_STAGE` and passes the resolved stage to the assertion; the disposable Worker smoke fixture is explicitly set to `pre_campaign_review`. Unknown stage values are rejected. This corrects the earlier two-stage ambiguity in which Campaign wrappers could be treated as optional without an explicit stage distinction.

### Production implication

Do not change the live Render `GHM_ACTOR_GATEWAY_STARTUP_STAGE` setting based solely on this PR. Current main has not yet gained the three-stage contract; the production migration ledger and actual installed gateway function set still need fresh authoritative evidence. Existing production audit showed schema `ghm` USAGE=false and no gateway-executable functions in the returned inventory; the migration batch manifest remains `[]`. The service also has no successful deployment and the Runtime currently lacks a qualified Gateway origin. Therefore PR #324's CI success does not make Actor Gateway deployable or authorize production DDL/ACL changes.

### Next safe action

Request/complete review of PR #324 and reconcile its branch with current main before merge, since the PR base was last updated at `0c77e4d` and current main has since advanced. Preserve PR #322 separately; its exact-head CI #5981 is green but its migration/checksum and live production gates remain outstanding. Do not merge either solely to trigger production deployment.

No Render configuration, secret, service, deployment, production DB, role, grant, migration, traffic, or manifest changed. Production manifest remains exactly `[]`.
## 2026-12-04 follow-up — startup-stage PR reconciled onto current main

### Divergence found

After the PR #324 exact-head CI pass, main advanced with handover commits. GitHub then reported PR #324 not mergeable. Comparing PR head `943e2d28cd7067a8f3d9e0fda045d395a74b71fc` to current main `3b73a523551be12d2abd0c2fc14b72b52ebf6c76` showed 9 commits ahead and 15 behind, with changes limited to the same five files as the startup-stage patch. PR #322 was also stale: head `06e914dca8c6a6debbb1122ad7c4230e335975cf` was 35 ahead and 29 behind current main, across 15 migration/runtime/qualification files. Neither old PR was force-updated or merged.

### Replacement PR #325

Created branch `fix/actor-gateway-startup-stage-contract-main-20261204` directly from current main `3b73a523551be12d2abd0c2fc14b72b52ebf6c76`, then reapplied only the five reviewed PR #324 files through normal GitHub content commits. New head `89fe9ea208397215649f1386a2853c357f54637c`; comparison against main reports ahead 5, behind 0, with the expected five files only. Opened PR #325 targeting main. It is not merged; exact-head CI had not yet appeared at handover update time. Prior PR #324 CI #5991 is evidence for its earlier head only, not replacement head #325.

PR #324 remains open for traceability; PR #325 is the current-main replacement. Do not merge #324. Do not merge #325 until exact-head CI and review pass.

### PR #322 status

PR #322 remains open/draft and unmerged. Its exact-head CI #5981 passed on old head `06e914d...`, but comparison to current main shows 35 ahead / 29 behind. Because the PR changes pending migration SQL, rollback cutovers, runtime privilege stage modelling, and PostgreSQL qualification scripts, it needs a careful current-main reconciliation and a refreshed read-only migration/checksum/allowlist plan before it can be considered mergeable. Do not transplant or merge its patch blindly.

### Safety boundary

No production SQL, ACLs, roles, data, Render configuration, secrets, deployments, or traffic changed. The production batch manifest remains `[]`; no migration execution is authorized. The production planner last reported 150 source migrations, 105 ledger rows, 55 pending, zero checksum/name mismatches, but no authorized batch. Re-run the read-only planner against the current main only after source changes are reconciled; never execute production migrations.

## 2026-12-04 follow-up — PR #325 exact-head CI verified; PR #322 scope rechecked

### PR #325 replacement startup-stage contract

- PR: https://github.com/zaidhqdev-sys/GHM/pull/325
- Branch: `fix/actor-gateway-startup-stage-contract-main-20261204`
- Head: `89fe9ea208397215649f1386a2853c357f54637c`
- Exact-head pull_request workflow run #5992 (run ID 47385210320): completed successfully.
- Both jobs passed: `quality` and `web-quality`.
- Quality included TypeScript build, disposable PostgreSQL migration application, Actor Gateway principal qualification, local Worker smoke test, the cutover qualification scripts, and the full test suite. Web quality included web build/tests and dependency/security checks.
- PR #325 is open, non-draft, and GitHub reports mergeable=true. No review submissions or inline review threads are present at this check. Current main advanced one handover-only commit beyond its branch base (compare: 5 ahead, 1 behind; changed files remain the five startup-stage source/test/CI files). Do not merge until review is completed; PR #324 remains superseded and open for traceability.

### PR #322 grant-remediation patch rechecked

- PR #322 remains open/draft, head `06e914dca8c6a6debbb1122ad7c4230e335975cf`, branch `fix/pending-migration-runtime-rpc-grants`.
- Its exact-head CI run #5981 is green, including disposable PostgreSQL migration application, first-five ledger/checksum/ACL qualification, storage grant/rollback qualification, capability governance cutover qualification, supplier classification qualification, full tests and runtime-boundary verification.
- The patch still changes three pending migrations and five legacy Runtime grants, plus storage rollback/qualification and the runtime privilege-stage model. Its own PR description still states exact-head CI pending and no disposable PostgreSQL qualification; that description is stale relative to run #5981 and should be corrected only after a fresh current-main reconciliation.
- PR #322 is not merged. Do not infer that old-head CI qualifies its patch against current main or that disposable PostgreSQL qualification authorizes a production migration.

### Current decision and next action

- PR #325: exact-head CI passed; await independent review before merge. No production deployment is authorized by the CI result.
- PR #322: do not rebase or transplant blindly. First compare its exact patch against current main and isolate its three migration edits, ACL rollback semantics, and stage-model changes; then reapply only reviewed changes on a current-main branch and rerun exact-head CI and read-only production planner/checksum reconciliation.
- PR #323 remains a separate draft diagnostic change; it has no production deployment authorization.
- Production migration manifest remains `[]`. The last production planner evidence remains read-only only: 150 source migrations, 105 ledger rows, 55 pending, zero checksum/name mismatches, no authorized batch. Refresh that plan only after the migration source reconciliation is complete.
- Render topology remains unqualified: Actor Gateway has no successful deployment and Runtime lacks a qualified Gateway origin. No URL/config change or deployment should be attempted as a workaround.

### Evidence boundary

Read-only GitHub inspection: PR #325, PR #322, exact-head workflow run #5992 and its jobs, PR #325 reviews/threads, and current handover. No PR was merged or rebased; no source branch, production database, migration, ACL, role, data, Render configuration, secret, deployment, or traffic was changed. Production batch manifest remains exactly `[]`.


## 2026-12-04 follow-up — exact migration ACL delta and storage caller blocker
### PR #322 migration SQL compared directly with current main

Fetched the three migration files from both `main` and `fix/pending-migration-runtime-rpc-grants`. Their function bodies and schema operations are otherwise unchanged; the relevant differences are EXECUTE ACL statements:
- `20261110010000_add_business_supplier_classification.sql`: main grants `ghm.update_business_supplier_classification(bigint,bigint,boolean)` to `ghm_runtime`; PR #322 removes that Runtime grant and leaves PUBLIC, Runtime, and migrator revoked.
- `20261110140000_allow_pending_storage_object_cleanup.sql`: main grants `ghm.storage_mark_deletion_pending(bigint)` to `ghm_runtime`; PR #322 removes that Runtime grant and leaves PUBLIC, Runtime, and migrator revoked.
- `20261110160000_add_admin_capability_catalogue_governance.sql`: main grants Runtime EXECUTE on `create_capability_draft`, `update_capability_draft`, and `transition_capability_lifecycle`; PR #322 removes all three Runtime grants.

These are five specific Runtime EXECUTE revocations encoded into three pending migration files. They are not merely test or documentation changes.

### Critical storage caller evidence — do not proceed with the first-five prefix

The PR #322 handover's source-at-deployed-commit comparison records that the last known successful GHM Internal Runtime source directly invokes all five legacy storage metadata RPCs, including `ghm.storage_mark_deletion_pending(bigint)`. The newer Actor Gateway metadata HTTP client and wrapper path exists on a newer source branch but is not proven deployed. The Actor Gateway Render service history recorded in that same handover has no successful deployment; the Resource API / Runtime service also has failed deployment state, and its currently active traffic/build is not established.
Therefore the storage Runtime grant removal cannot be treated as safe on source-only Gateway implementation evidence. In particular, revoking `storage_mark_deletion_pending` from Runtime would break the direct legacy call if that code is running. The manual five-function storage cutover already contains preconditions requiring deployed/qualified Resource API and Actor Gateway, all wrapper migrations, isolated Gateway DB identity, Runtime startup ACL model, and a fresh verified recovery point. Those preconditions remain unmet.

### Reconciliation decision

- Do not transplant PR #322 wholesale or selectively remove the storage cleanup Runtime grant.
- Do not apply any of the three migration ACL edits to production; no production migration execution is authorized.
- Keep PR #322 open/draft. Its old-head CI pass is not sufficient for current-main compatibility, and it does not override the deployed-caller blocker.
- The two other migration areas (supplier classification and capability governance) also require a precise route/caller audit against the deployed Resource API source before their Runtime grants are removed; source routes that call Gateway directly do not prove that all legacy repository methods are unreachable.
- The new branch `fix/pending-migration-runtime-rpc-grants-main-20261204` was created from current main and remains identical to main; no PR #322 changes were transplanted. Leave it untouched until caller compatibility is proven.
- Main advanced to `d8e43ff23ba743bf54d599da3024e3d5a4417bb5` when this check ran; PR #322 is 35 commits ahead / 31 behind and diverged from merge base `a3872ccd0db8dd75b756d716e70fa2139994b4db`.
- Production migration manifest remains `[]`; do not trigger Render deployments or alter environment variables as a workaround.

### Evidence boundary

Read-only GitHub file comparison of the three migration files and the PR branch's storage cutover/rollback, privilege model, qualification scripts and handover. No source code was changed on the reconciliation branch, no PR was rebased or merged, and no database, grant, role, service, environment variable, deployment, or traffic was changed.


## 2026-12-04 follow-up — live Render deployment evidence and current PR diagnostics

### Render services rechecked read-only

- Actor Gateway service `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`): Frankfurt, Free, auto-deploy disabled, health path `/healthz`, configured URL `https://ghm-actor-gateway.onrender.com`. Latest and all four recorded deploys are `update_failed`; newest is `dep-dc0b5lbm8hqs73dh2ds0` on commit `0dc1b27c2b7de71c77d071966a9f374e13075e2b`. Render log query for the recorded 20 Nov deployment window returned no logs. There is no successful Gateway deployment in the returned history.
- GHM Internal Runtime (`srv-damupsek1f9s73eq8kkg`): Frankfurt, Free, auto-deploy disabled, health path `/healthz`, URL `https://ghm-internal-runtime.onrender.com`. Latest deployment `dep-dc8tdq2vcj2c7394pi3g` on `8133f8edd6c7d4b8942fa639631904b371580999` is `update_failed`; prior deployment `dep-dbpmv8jrjlhs73abkli0` on 10 Nov remains recorded as `live`.
- Runtime build on 3 Dec succeeded: `npm ci --include=dev && npm run build`, TypeScript `tsc` passed. Startup then repeatedly exited with `GHM_ACTOR_GATEWAY_URL is required when production storage is enabled` at `dist/http/app.js:326`. A later retry did emit `GHM Core Engine listening on port 10000`, but Render's port scan timed out and no port was detected. Do not treat that message as a healthy service or successful deployment.
- The Actor Gateway URL is configured on the Render service record, but the service has no successful deployment. Do not set `GHM_ACTOR_GATEWAY_URL` on Runtime or trigger another Runtime deploy until Gateway startup, database authority, and health endpoint are qualified. Render tools do not expose existing secret/environment values in this inspection; no environment values were read or changed.

### Diagnostic PRs rechecked

- PR #323 (`diagnostic(runtime): expose safe startup failure stage`) head `3a25cd12dddd0fbd38cb6bfffd9bbc25ddfff1bc`, exact-head CI run #5983 passed. PR remains open/draft and based on older main `a3872ccd0db8dd75b756d716e70fa2139994b4db`; its safe stage diagnostics are not in the deployed 3 Dec commit (that deployment commit only added a handover document).
- PR #325 (`fix(actor-gateway): enforce exact startup stage allowlists`) head `89fe9ea208397215649f1386a2853c357f54637c`, exact-head CI run #5992 passed. PR remains open/non-draft and based on `3b73a523551be12d2abd0c2fc14b72b52ebf6c76`, not the latest main. The CI result validates that exact PR head only; it does not qualify a current-main replacement or authorize a deploy.
- PR #322 remains open/draft. Its five Runtime grant revocations remain blocked by lack of proven deployed Gateway/Resource API caller compatibility.

### Decision / next sequence

1. Reconcile PR #325's five source/test/CI files onto a fresh branch from current main and rerun exact-head CI; keep the existing PR for traceability.
2. Reconcile PR #323's two diagnostic files onto current main and rerun exact-head CI, then use a reviewed/deployed diagnostic-only change to identify the Resource API startup stage. Do not change startup ACL predicates.
3. Separately diagnose Actor Gateway's failed startup using source and Render deployment evidence; the old Render log window currently returns no Gateway logs. Do not guess environment values or weaken DB principal checks.
4. Only after Gateway is healthy and the Resource API startup is qualified, establish deployed callers for the five legacy functions. Revisit PR #322 after that evidence.

### Evidence boundary

Read-only Render service/deploy inspection and logs for the 3 Dec Runtime deployment; read-only GitHub PR/CI inspection for #323 and #325. No Render environment variables were retrieved or changed; no deployment/restart, code transplant, PR merge, database operation, migration, grant, role, or traffic change was performed. Production migration manifest remains `[]`.


## 2026-12-04 follow-up — PR #326 current-main reconciliation created

- Created branch `fix/actor-gateway-startup-stage-contract-mainline-20261204` from current main commit `5612b291336637b6daf758c6a7b7cca39a218ecc`.
- Applied the exact five-file reviewed patch from PR #325 sequentially using the GitHub contents API, with each file's current branch blob SHA. Final branch head is `399a89025750cf9f92c97f7f10d8f3e4b2f119a9`.
- Opened replacement draft PR #326: https://github.com/zaidhqdev-sys/GHM/pull/326. GitHub compare confirms exactly five files changed (81 additions, 27 deletions), five commits ahead, zero behind current main at creation. Changes are confined to CI stage environment, Actor Gateway database privilege stage model, its tests, startup ACL contract test and principal qualification script.
- No migration SQL, production migration batch manifest, DB roles/grants, Render configuration, secrets, or deployment changed.
- Exact-head workflow query for #326 returned no workflow runs at the time checked. The original PR #325 run #5992 is not evidence for #326. Wait for/check the new PR's exact-head CI; do not merge before it passes and review is completed.
- PR #325 remains open for traceability. PR #323 diagnostics and PR #322 grant-remediation remain untouched. Production manifest remains `[]`.

### Evidence boundary

Verified branch ref, exact compare result, created PR #326 metadata, and empty exact-head workflow-run response for commit `399a89025750cf9f92c97f7f10d8f3e4b2f119a9`. No production or Render action performed.


## 2026-12-04 follow-up — refreshed PR #328 and Runtime diagnostics PR #327 CI

- PR #327 was created from current main with the safe Resource API startup-stage diagnostics. Its initial exact-head CI run #5994 was later cancelled (not failed). A subsequent handover update commit caused a new exact-head CI run #5995 to queue; PR #327 remains draft and must be checked again before any merge/deploy decision.
- PR #326 became one commit behind main after the main handover update, so it was not merged. Created fresh branch `fix/actor-gateway-startup-stage-contract-mainline-refresh-20261204` from current main `76f3312d40442919cac3930e177e595f7352be34`, reapplied exactly the five reviewed PR #325 files and opened replacement draft PR #328: https://github.com/zaidhqdev-sys/GHM/pull/328.
- PR #328 head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`; compare confirms five files, 81 additions / 27 deletions, five commits ahead and zero behind at creation. Exact-head CI run #5996 is queued. Earlier CI #5992/#5993 is not evidence for this head. Keep draft pending exact-head pass and review.
- PR #326 and #327 remain open/draft for traceability; #328 is refreshed replacement for #326. PR #322 remains open/draft and blocked pending deployed caller proof. No Render deployments, environment changes, database operations, grants, roles, migrations or manifest changes. Production migration manifest remains `[]`.

### Evidence boundary

Verified PR #328 metadata and five-file compare, current-main base, CI #5996 queued; verified PR #327 initial CI #5994 cancelled and latest PR handover commit produced CI #5995 queued. No production or Render action.


## 2026-12-04 follow-up — exact-head CI and Render startup recheck

### CI for current-main diagnostic PRs

- PR #328 head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`: exact-head workflow run #5996 completed successfully. Both `quality` and `web-quality` jobs passed; the quality job completed its disposable PostgreSQL migration suite, isolated Actor Gateway principal qualification, Actor Gateway Worker smoke test, full test suite and runtime boundary checks.
- PR #327 head `e5d04cc72c44c167782dddb07fd294da6ed3049d`: exact-head workflow run #5995 completed successfully. Both `quality` and `web-quality` jobs passed. Earlier #5994 was cancelled and is superseded by #5995.
- Both PRs remain open/draft. Current main has since advanced beyond their base `76f3312d40442919cac3930e177e595f7352be34`; they are one commit behind the latest main at the time of this recheck. Passing CI is tied to the exact tested heads and is not a production/deployment authorization.

### Read-only Render evidence

- Actor Gateway service `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`) remains Frankfurt Free, auto-deploy disabled, health path `/healthz`, URL `https://ghm-actor-gateway.onrender.com`. Its four recorded deployments all show `update_failed`; latest `dep-dc0b5lbm8hqs73dh2ds0` (commit `0dc1b27c2b7de71c77d071966a9f374e13075e2b`) exited non-zero. The historical deployment log query for 20 Nov returned no logs, so the exact stage/error for that attempt cannot be recovered from Render logs.
- Current main Actor Gateway startup sequence requires `GHM_ACTOR_GATEWAY_DATABASE_URL`, `DATABASE_SSL_MODE` in production, ES256 public key + KID, and `GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET`; it verifies the isolated `ghm_actor_gateway` identity, then the exact function/schema privilege contract, then listens on the configured port. It does not require the issuer private key. Startup stage `GHM_ACTOR_GATEWAY_STARTUP_STAGE` defaults to `pre_business_capability_create` and may be `full` only when the corresponding grant set is present.
- The current production migration runbook records the latest read-only ACL audit as: principal identity/attributes pass, but the Gateway login lacks `USAGE` on schema `ghm` and expected Gateway wrapper EXECUTE grants are absent. This is a current production ACL blocker for the Gateway privilege assertion. It is consistent with the failed startup, but because the old Render log stream is unavailable, do not claim the exact historical deployment failed at that stage without a fresh diagnostic deployment.
- GHM Internal Runtime (`srv-damupsek1f9s73eq8kkg`) latest deploy `dep-dc8tdq2vcj2c7394pi3g` on `8133f8edd6c7d4b8942fa639631904b371580999` is `update_failed`. Its 3 Dec build passed; startup exits at `dist/http/app.js:326` because production storage is configured but `GHM_ACTOR_GATEWAY_URL` is absent from the Runtime process environment. The existing Gateway public URL is not sufficient evidence of a healthy target, because Gateway has no successful deployment. Do not set the URL or redeploy Runtime until Gateway is deployed and health/network/ACL-qualified.
- Auth Issuer (`srv-dc3nfr59el5s73923deg`) latest 3 Dec deploy `dep-dc8kp1c9v7es739geo3g` also failed after a successful build. Logs show identity and identity-assertion checks pass, then the `database_privilege_assertion` fails with categories `schema_usage_missing`, `issuer_function_allow_list_mismatch`, `unsafe_future_function_defaults`, `unsafe_security_definer_functions`, and `resource_runtime_auth_function_allow_list_mismatch`. This is a separate Auth Issuer ACL track; do not conflate it with Actor Gateway or change its grants here.
- Render service records and deploy logs were inspected read-only. Existing environment variable values were not retrieved or changed. No deploy/restart, secret update, database action, grant, role change, migration or traffic change was performed.

### Decision / next safe sequence

1. Keep PRs #327 and #328 draft until reviewed; their exact-head CI passes are now confirmed, but main advanced by one documentation commit after their base.
2. Do not trigger Actor Gateway or Runtime deployment as a diagnostic shortcut. The current Gateway schema/function ACL baseline fails the production runbook gate; the exact historical Gateway failure log is unavailable.
3. Continue read-only review of the pending Actor Gateway migration sequence and its expected postconditions/rollback. Keep `config/production-migration-batches.json` empty until a specific production batch is separately reviewed and approved.
4. Once the Gateway's reviewed migration path has been explicitly authorized and applied by the correct operator, re-audit schema/function ACLs, then deploy/qualify Gateway with the dedicated login and health endpoint. Only then set the Runtime URL and deploy Runtime.
5. Keep PR #322's legacy Runtime grant revocations blocked until deployed Gateway and Resource API callers are proven compatible. No hand-grants or ad hoc role changes.

### Evidence boundary

Verified GitHub exact-head workflow runs #5995 and #5996 and their job summaries; read-only Render service, deployment, event and log queries; current-main Actor Gateway server, privilege model, Runtime config/app wiring; and the current Actor Gateway production runbook. No production or Render mutation.


## 2026-12-04 follow-up — final PR CI and Render event recheck

### Exact-head CI revalidated

Fetched workflow runs by the exact commit SHAs recorded for the refreshed diagnostic PRs and then fetched their job details:
- PR #327 head `e5d04cc72c44c167782dddb07fd294da6ed3049d`, run #5995: `quality` and `web-quality` both completed successfully. The quality job's disposable PostgreSQL migration suite, isolated Actor Gateway principal qualification, local Worker smoke test, test suite, and runtime boundary checks all passed.
- PR #328 head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`, run #5996: `quality` and `web-quality` both completed successfully, including the same disposable PostgreSQL and Actor Gateway qualification steps.
- Both PRs remain open and draft. Review submissions list is empty for each; no approval or review was inferred from CI.

### Render state rechecked

- Actor Gateway service `srv-dc09scl9el5s73fdgj1g`: deployment history still contains four attempts, all `update_failed`; newest `dep-dc0b5lbm8hqs73dh2ds0` on 20 Nov 2026. The current seven-day event query returned no events. This is not evidence of a successful deployment or recovery.
- GHM Internal Runtime service `srv-damupsek1f9s73eq8kkg`: newest deployment `dep-dc8tdq2vcj2c7394pi3g` on 3 Dec 2026 remains `update_failed`. Render events record the build succeeded, followed by deploy failure with process non-zero exit code 1. The prior 10 Nov deployment remains recorded as `live`, but it is an older source revision and does not qualify the newer Gateway-dependent Runtime code.
- Service metadata still shows auto-deploy disabled on both services. No deploy, restart, environment read, environment update, or service configuration change was performed.

### Decision and next safe action

- Keep #327 and #328 draft pending human review. Their exact-head CI is green, but CI is not reviewer approval, deployed-service qualification, or production authorization.
- Do not set `GHM_ACTOR_GATEWAY_URL` on Runtime or trigger either deployment. Actor Gateway has no successful deployment in the available history and the production ACL runbook still records missing schema/function privileges for its dedicated principal.
- Keep PR #322's five Runtime grant removals blocked pending a functioning, deployed Gateway/Resource API caller path and contiguous migration/cutover proof.
- Keep `config/production-migration-batches.json` exactly `[]`; no production SQL, role, membership, grant, migration, or data changes.

### Evidence boundary

Read-only exact-SHA GitHub workflow and job queries, PR metadata/review lists, Render service metadata, deployment history, and event history. This handover update is the only repository mutation in this follow-up; it changes documentation on `main` only.


## 2026-12-04 follow-up — Actor Gateway startup ACL dependency trace

### Source findings

- Re-read the controlled-draft `docs/operations/ACTOR_GATEWAY_PRODUCTION_CUTOVER_RUNBOOK.md`, the current production migration handover, `src/actor-gateway/database-privileges.ts`, `src/actor-gateway/server.ts`, the startup ACL contract test, and `database/migrations/20261110210000_add_actor_gateway_principal_guard.sql`.
- The live role-only preflight passing is distinct from schema/function readiness. The role migration's SQL explicitly grants `USAGE ON SCHEMA ghm` to `ghm_actor_gateway` and EXECUTE on `ghm.assert_actor_gateway(bigint)`; the planner records this migration as pending. The live absence of schema USAGE is therefore consistent with the unapplied migration, not evidence that an ad-hoc grant is needed.
- That principal migration does **not** install the complete 40-function Gateway allowlist. Later pending migrations create the individual Gateway operations and their exact grants. Current startup code checks schema USAGE, no database/schema CREATE or direct relation privileges, exact Gateway EXECUTE allowlist for the configured stage, no PUBLIC or `ghm_runtime` Gateway execution, safe default function ACLs, SECURITY DEFINER ownership/search_path, and no extra function grantees.
- The server performs identity assertion, then privilege query/assertion, and only then opens the HTTP listener. Consequently a privilege assertion failure is a deliberate fail-closed gate; bypassing it or weakening the allowlist is not an acceptable deployment fix.
- The runbook requires the reviewed migration chain to provision the principal and exact function ACLs. It explicitly forbids hand-granting missing schema/function privileges, deploying against incomplete ACLs, or setting Runtime's Gateway URL before Gateway health and network qualification.

### Sequencing implication

The 2026-12-04 planner snapshot has 55 pending migrations and the production batch manifest remains `[]`. The first five pending migrations do not install the Actor Gateway principal or its full function allowlist. The principal foundation is the sixth pending migration; subsequent Gateway migrations are needed to reach a startup stage whose expected signatures match the installed set. A five-migration batch at the pending head cannot make Gateway startup pass. No partial manual ACL repair or skipped-prefix migration is justified.

### Current decision

- Do not modify the startup privilege verifier, role membership, database ACLs, migration SQL, Render environment, or service deployment to work around the failure.
- Keep PR #327 and #328 open/draft pending review; their exact-head CI passed, but that only validates source and disposable qualification.
- Keep PR #322's legacy Runtime grant removals blocked until deployed caller paths and cutover/rollback gates pass.
- Continue with source-level, contiguous-prefix qualification and the exact startup stage/migration dependency map. Any production batch requires its own reviewed manifest, fresh verified recovery point, exact migrator authority, and explicit owner approvals.

### Evidence boundary

Read-only GitHub source and handover inspection only. No production database access or mutation, migration execution, role/grant change, PR merge, Render configuration/deployment, or secret access occurred. `config/production-migration-batches.json` remains exactly `[]`.


## 2026-12-04 follow-up — first-five prefix exposure-window qualification

### Current-main migration source rechecked

Read the exact current-main SQL for the first five pending migrations, the principal foundation, later Gateway wrapper/binding migrations, and the storage metadata manual cutover/rollback pair. Re-read PR #322's actual patch rather than relying on its description.

### Confirmed ordering and operational exposure

PR #322 removes five direct `ghm_runtime` EXECUTE grants in three of the first five pending migrations, while the corresponding replacements occur later:

| Legacy operation | Early revocation in PR #322 | Gateway replacement sequence | Gap implication |
|---|---|---|---|
| Supplier classification update | `20261110010000` | Unsigned wrapper `20261110260000`; signed assertion binding `20261111030000` | The first-five prefix removes Runtime access before either Gateway entry point is installed. |
| Capability create/update/transition (three functions) | `20261110160000` | Wrappers `20261110250000`; signed assertion binding `20261111020000` | First-five prefix removes Runtime access before Gateway wrappers exist; even after wrapper creation, the signed caller contract arrives later. |
| Storage deletion-pending | `20261110140000` | Signed storage metadata Gateway wrapper `20261112140000` | First-five prefix removes Runtime access well before the signed replacement is installed. |

The capability wrapper migration's own header explicitly says legacy Runtime grants remain until API Gateway cutover is separately approved. This conflicts with moving those revocations into the earlier initial migration via PR #322. The supplier wrapper migration also describes its own later cutover and revokes the old function there. Storage's later signed wrapper sequence is followed by a separate manual cutover with explicit prerequisites and a rollback file; PR #322's changes the rollback guard to expect the early deletion-pending revocation, but that does not eliminate the operational gap.

### Qualification conclusion

- PR #322's disposable full-chain CI and first-five ledger/ACL qualification demonstrate that the final fixture state is internally consistent; they do not demonstrate that the intermediate production state after only the first five migrations is service-compatible.
- The maximum-five batch policy means the first batch cannot also reach the later Gateway replacements. Applying the first-five prefix with PR #322's early revocations would remove live Runtime call paths before replacement Gateway routes are available and deployed. This is an unacceptable unqualified availability gap for Connect/Runtime workflows.
- Do not approve or merge PR #322 in its current form. Do not select a first-five production batch from this branch. Keep the current-main migration source unchanged until the revocation timing is redesigned/reconciled.
- Safer source direction to evaluate: keep legacy Runtime grants during the additive initial migrations; place revocation only at the already-defined later cutover point after the matching signed Gateway migration(s), deployed caller/health qualification, and explicit manual cutover gates. Ensure rollback restores the exact pre-cutover ACL and is qualified for that actual pre-cutover state. This is a source design recommendation, not an authorization to alter or execute production state.

### First-five prefix itself

The remaining first-five migrations are not Actor Gateway bootstrap migrations: `20261110100000` creates account onboarding progress with narrowly scoped Runtime table/sequence access; `20261110120000` creates relationship/outcome read models with Runtime SELECT only; the supplier, storage-cleanup, and capability-governance migrations also create/alter their feature objects. The sixth pending migration `20261110210000` creates the isolated principal assertion and schema USAGE. The current five-prefix is therefore not a Gateway-ready batch even without PR #322; its eligibility still depends on ordinary migration preconditions, current ledger/checksum refresh, data/lock impact review, and approval.

### Evidence boundary and actions

Read-only current-main SQL and PR #322 patch inspection. No code, PR, branch, manifest, database, role, grant, Render service, environment, deployment, or product route was changed. `config/production-migration-batches.json` remains exactly `[]`. No production planner refresh or migration execution was performed.
### Next action

Reconcile PR #322's revocations back to the later, separately gated cutover migrations (or otherwise prove a no-outage staged transition) and update the disposable intermediate-state tests to exercise the first-five prefix before wrappers exist. Then rerun exact-head CI and only afterwards refresh the read-only production planner against the revised source. Keep the product integration priority in view: restore Connect/QuoteFlow workflows on GHM without an artificial platform-completion gate.

## 2026-12-04 follow-up — PR #322 correction request recorded

### PR patch review

Fetched PR #322 metadata, all changed filenames, and the complete patch. Confirmed the three early migration revocations and corresponding later replacement sequences:
- Supplier classification: early revoke in `20261110010000`; wrapper `20261110260000`; signed actor binding `20261111030000`.
- Capability governance: early revokes in `20261110160000`; wrappers `20261110250000`; signed actor binding `20261111020000`. The wrapper migration explicitly documents that legacy Runtime grants remain until a separately approved API Gateway cutover.
- Storage deletion-pending: early revoke in `20261110140000`; signed Gateway wrapper `20261112140000`.

The PR's first-five qualification script checks ledger/checksums and final ACL denials after CI has applied the entire migration set. It does not stop after the first five migrations to qualify service compatibility at that intermediate production state. The strict contiguous-prefix / max-five production batch selector makes the gap material. The revised storage rollback scripts also encode the early-revoked state as their expected pre-cutover baseline, which does not establish the intended later cutover rollback contract.

### GitHub communication

Attempted to submit a formal `REQUEST_CHANGES` review; GitHub rejected it because the authenticated account is the PR author. Posted the full technical correction request as a PR conversation comment instead (comment ID `7420250422`). It requests preserving Runtime grants in the additive first-five migrations, moving revocations to later separately gated signed Gateway cutovers, aligning rollback guards with the actual pre-cutover ACL, and adding disposable PostgreSQL intermediate-prefix plus cutover/rollback tests.

This is an author-side technical comment, not an independent reviewer approval/rejection. PR #322 remains open/draft. No source branch or PR code was changed in this step.

### Safety and next action

No production SQL, grants, roles, data, Render configuration/deployments, or migration manifest changes. `config/production-migration-batches.json` remains `[]`. Do not refresh the planner until the source proposal is corrected; its checksums would otherwise describe an unsafe intermediate state.

Next, make the smallest source-only correction on the existing PR #322 branch (not a competing branch): restore the five Runtime grants in the three early migrations, move revocations to the corresponding later signed cutover migrations, and revise rollback/qualification tests to cover each intermediate and cutover state. Re-read the complete existing branch before editing; do not modify current main or execute production migrations.


## 2026-12-04 follow-up — PR #322 branch freshness gate

Before editing the existing PR branch, compared it to current main. PR #322's source branch `fix/pending-migration-runtime-rpc-grants` is 35 commits ahead and 40 commits behind current main (merge base `a3872ccd0db8dd75b756d716e70fa2139994b4db`; current main `1357753a6e3d6854346e3a3d3a99c2e616814285`). A second similarly named branch `fix/pending-migration-runtime-rpc-grants-main-20261204` is 9 commits behind and has no changes ahead of main. Neither is a current-main-ready correction target.

The complete PR patch was re-read. It changes 15 files, including the three early migrations, the runtime privilege stage model, rollback guards, a first-five qualification script, storage qualification scripts, and CI wiring. Correcting only the three migration SQL files would leave contradictory runtime stage expectations and qualification scripts. Correcting the full patch requires reconciling all 15 files against current main and preserving unrelated later main changes.

No branch files were edited in this pass. This is deliberate: applying content updates directly to a branch 40 commits behind main would preserve a known-stale base and risk silently discarding intervening security/qualification changes. The prior request to make the smallest correction on the existing PR branch is superseded by the newly verified divergence; first create a reviewed current-main reconciliation plan or obtain an explicit decision to update/retarget the PR branch. Do not force-update the stale branch.

No production or Render changes. Production migration manifest remains `[]`. No migration execution, SQL, grants, role changes, or deployment occurred.


## 2026-12-04 follow-up — current-main cutover destination audit

### Fresh branch/PR identity

Fetched PR #322 details and exact patch. PR head is `06e914dca8c6a6debbb1122ad7c4230e335975cf`, base SHA recorded by GitHub is `a3872ccd0db8dd75b756d716e70fa2139994b4db`. Current main at this check is `392615d20d752320de03084aaf1c75e66285ec54`; source branch is 35 commits ahead and 41 behind, diverged. PR remains open, draft, unmerged, and GitHub reports mergeable=false. No source branch was updated.

### Current-main later cutover destination findings

Re-read current-main early migrations, later wrapper/binding migrations, storage manual cutover pair, and Runtime function-stage inventory:

- Supplier classification: current-main early migration grants `ghm_runtime`; later `20261110260000_gateway_supplier_classification_cutover.sql` installs the Gateway wrapper and revokes the legacy direct Runtime grant. Its signed binding migration follows. The existing later migration is already the appropriate revoke point; PR #322 moves it prematurely.
- Storage deletion-pending: current-main early migration grants `ghm_runtime`; signed wrapper `20261112140000_add_signed_storage_metadata_actor_gateway.sql` installs the signed Gateway path. The manual `20261116010000_revoke_legacy_storage_metadata_runtime.sql` cutover checks all five Gateway wrappers and the legacy pre-cutover Runtime ACL before revoking all five legacy storage grants. The matching restore script requires the post-cutover revoked state and restores the five grants. This existing manual cutover pair is the correct gated transition; PR #322 instead removes one grant in the initial migration and changes rollback guards to encode that premature state.
- Capability governance: current-main early migration grants the three legacy Runtime functions. Gateway wrappers are installed by `20261110250000`; signed assertion binding is installed by `20261111020000`. The wrapper migration explicitly states legacy Runtime grants remain until the API Gateway cutover is separately approved. Current-main Runtime privilege inventory still includes a dedicated `capabilityGovernance` manual cutover group, but the inspected binding migration does not revoke the legacy grants. No matching capability-specific manual cutover artifact was identified in the reviewed current-main paths. Therefore do not simply move those revocations into the signed-binding migration: first identify or design the separately approved capability cutover artifact, including exact pre/post ACL guards and rollback.

### Correction scope implication

The earlier suggestion to move all five revocations to corresponding later cutovers needs this refinement: supplier and storage already have later revocation artifacts; capability governance has signed wrappers/binding and a modeled manual stage, but the matching manual SQL cutover was not located in the inspected paths. A safe refreshed proposal must preserve the early grants, leave supplier/storage revocation at their existing cutover points, and treat capability governance as a distinct missing-cutover design task rather than inventing an automatic revoke.

The PR #322 patch is stale and its runtime privilege-stage changes remove the capability governance group and storage deletion-pending signature from the future cutover model. Those model changes must not be transplanted onto current main. A clean current-main correction should start with the additive migration grants intact, preserve the existing stage inventory, retain existing supplier/storage cutover contracts, and add an independently reviewed capability manual cutover only after the deployed caller and rollback evidence are ready.

### Actions and safety

Read-only GitHub source/PR inspection only. No new branch, source edit, PR, merge, CI run, production planner run, database access, Render operation, grant/role change, or migration execution. The handover is the only repository file updated in this pass. `config/production-migration-batches.json` remains exactly `[]`.

### Next action
Inspect the current-main capability governance caller paths and manual cutover conventions, then draft a capability-specific cutover/restore proposal and disposable PostgreSQL contract tests on a fresh branch. Do not revoke grants in the early migration and do not assume the signed binding migration is the cutover.


## 2026-12-04 follow-up — capability governance cutover draft PR #329

### Caller path trace

- Current-main `src/http/capability-catalogue-router.ts` routes admin create/update/transition exclusively through `CapabilityGovernanceGatewayClient`. If the Gateway client is absent, those routes return 503; tests assert the legacy `CapabilityService` write methods are not called. This is a source-level fail-closed contract, not proof that production Runtime/Actor Gateway deployments are healthy.
- The legacy `PgCapabilityRepository` still contains direct calls to `ghm.create_capability_draft`, `ghm.update_capability_draft`, and `ghm.transition_capability_lifecycle`; they are not invoked by the mounted admin write routes. Public/selectable capability reads use direct table SELECTs and are outside this three-function cutover.
- Actor Gateway app exposes the corresponding admin routes; its `PostgresCapabilityGovernanceReader` uses the signed Gateway wrapper functions and one-use HMAC assertions. The current Runtime privilege-stage model already contains a dedicated `capabilityGovernance` manual group of exactly these three legacy functions.
- The current-main runbook requires deployed Resource API/Gateway qualification, exact pre-cutover ACL, fresh verified backup, exact `ghm_migrator`/effective `ghm_schema_owner` identity, paired rollback, and explicit owner approvals. It does not authorize execution.

### Draft implementation

Created current-main branch `feat/capability-governance-manual-cutover-20261204` from `f59616947849810263d35fbd5cdd7cad0cd99591` and opened draft PR #329: https://github.com/zaidhqdev-sys/GHM/pull/329.

Files in PR #329:
- `database/cutovers/20261204010000_revoke_legacy_capability_governance_runtime.sql`: manual-only forward cutover; exact operator guard; checks all three legacy functions exist, are schema-owner-owned SECURITY DEFINER with pinned search_path, no PUBLIC execution, and Runtime-only pre-cutover execution; checks all signed Gateway wrappers and assertion verifier exist and are executable by `ghm_actor_gateway`; revokes only the three legacy functions from PUBLIC/Runtime/migrator/Gateway; postflight checks no execution remains.
- `database/cutovers/20261204010000_restore_legacy_capability_governance_runtime.sql`: paired manual rollback; requires post-cutover revoked state and wrappers; restores only the three `ghm_runtime` EXECUTE grants; keeps PUBLIC/migrator/Gateway denied; postflight verifies Runtime-only access.
- `src/db/capability-governance-manual-cutover-contract.test.ts`: static contract checks for exact operator identity, legacy and Gateway signatures, preconditions, revocations, and rollback grants; included in package test command.
- `scripts/qualify-capability-governance-cutover-postgres.mjs`: updated existing disposable PostgreSQL qualification to target the new cutover/rollback filenames and exercise both forward and rollback paths. It remains guarded to `ghm_disposable_test` on localhost with distinct Runtime/Gateway/Migrator connections. It has not been run in this task; requires the disposable DB credentials/environment.

### Validation status and review caveats

- PR #329 is open, draft, and currently unmergeable until GitHub recalculates/CI completes. Current PR diff has five files; branch was based on current main and was zero commits behind at creation.
- Exact-head CI has not yet been verified. Do not treat the static test as PostgreSQL execution or rollback qualification.
- Before merge, review the SQL against the live catalog expectations and run the disposable PostgreSQL qualifier. In particular, verify the wrapper signature strings against migration 20261111020000 and test rollback postconditions. This is a proposal, not an authorization to run cutover SQL.
- No early migration was modified; PR #322 remains untouched/open. No production planner refresh, migration, SQL, grant, role, data, Render environment, deployment, or manifest mutation occurred. Production manifest remains exactly `[]`.

### Next action

Inspect PR #329's exact head and run CI; resolve any signature or contract failures. Then, only with disposable database credentials, run `npm run qualify:capability-governance-cutover` against the restricted local disposable database. Keep production cutover blocked until deployed caller health, backup, audit ACL, and owner approval gates pass.


## 2026-12-04 follow-up — PR #329 exact-head CI failure diagnosis and correction

### CI result on prior exact head

Inspected GitHub Actions run #5999 for PR #329 head `35930b5c1a80673cfb793015d82fa4ce654a6441`:
- `web-quality`: passed.
- `quality`: failed at the disposable PostgreSQL capability cutover qualification (step 54); all preceding build, broad test suite, disposable migrations, and capability governance suite steps passed.
- Failure detail: forward cutover guard rejected the legacy function metadata with `legacy capability function owner/security/search_path mismatch`. The deployed migration's `ALTER FUNCTION ... SET search_path` can produce either `search_path=pg_catalog, ghm` or `search_path=pg_catalog, ghm, pg_temp`; the cutover guard initially allowed only the first exact setting. The existing storage cutover guard provides precedent for allowing both pinned forms.
- Source trace confirmed exact signed wrapper signatures from `20261111020000`: gateway create 11 args, update 12 args (including the extra `p_description text`), transition 8 args; verifier is `ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)`.

### Fixes pushed to PR #329 branch

- Updated forward and rollback legacy-function metadata guards to accept either of the two pinned search_path configurations already accepted by the established storage manual cutover, while retaining exact owner and SECURITY DEFINER checks and detailed diagnostic output.
- Corrected the update-wrapper signature to the exact 12-argument deployed function.
- Corrected the disposable qualifier's signed gateway parameter binding to pass the actual argument order `actor, issued_at, nonce, signature, ...operation args`; removed the previous context/placeholder rewrite that did not match the database function contract.
- Latest PR head at handover check: `45e3dbdff6a869fa8124a1d1d01ea055af53c965`. GitHub PR reports `mergeable=true`, still draft. Exact-head CI run #6002 (`47400795609`) is queued; no result yet.

### Remaining concerns / safety

- PR branch is one commit behind main because the handover was updated on main after branch creation; the diff remains limited to the five intended PR files. Rebase/refresh only if required by CI or review, preserving all source changes.
- No claim of PostgreSQL qualification success yet. Run #5999 failed; run #6002 must complete successfully and its disposable PostgreSQL forward/rollback step must pass.
- The manual SQL remains proposal-only under `database/cutovers`; it is not in the migration runner. No production database, grants, roles, migration manifest, Render configuration, or deployment was changed. Production batch manifest remains `[]`.

### Next action

Inspect run #6002's jobs and logs after completion. If it fails, fix only the evidenced issue and rerun exact-head CI. If it passes, keep PR #329 draft until the manual cutover and rollback are independently reviewed against the runbook and production ACL evidence; do not execute the cutover.


## 2026-12-04 follow-up — PR #329 run #6002 failure and ACL precondition correction

### Exact failure evidence

- PR #329 head `45e3dbdff6a869fa8124d1d01ea055af53c965` (run #6002 / workflow `47400795609`) completed with `web-quality=success`, `quality=failure`.
- Build, full test suite, all migrations on disposable PostgreSQL, the capability catalogue governance qualification (step 53), and earlier qualification steps passed. Failure was step 54, `Qualify capability legacy RPC cutover and gateway-only access on disposable PostgreSQL`.
- PostgreSQL error: `legacy capability EXECUTE state is not the reviewed pre-cutover state: ghm.create_capability_draft(...)`. The failure occurred in the forward manual cutover's precondition, before any cutover SQL grant revocation could commit. This was the isolated CI database only.

### Root cause refinement

The guard used `has_function_privilege('ghm_migrator', ...)` to assert that the migrator did not have legacy function EXECUTE. CI role setup deliberately grants `ghm_schema_owner` to `ghm_migrator` with `INHERIT FALSE, SET TRUE`; the cutover operator must `SET ROLE ghm_schema_owner`. Effective privilege introspection for the migrator name can therefore conflate role-switch capability/owner membership with a direct function ACL grant. The cutover needs to prohibit direct ACL entries for `ghm_migrator`, not prohibit the operator from being able to assume the schema-owner role.

### Changes on PR #329 branch

- Canonical forward manual cutover path is the existing `database/cutovers/20261111010000_revoke_legacy_capability_governance_runtime.sql`; updated it with the detailed direct ACL precondition/diagnostics. Removed the duplicate new-dated forward file from the branch. The paired restore remains `database/cutovers/20261204010000_restore_legacy_capability_governance_runtime.sql`.
- Forward/rollback checks now inspect `pg_proc.proacl` via `aclexplode` for a direct `ghm_migrator` EXECUTE entry; Runtime and Actor Gateway checks continue to use effective privileges.
- Updated the static contract test to assert the direct migrator ACL guard and canonical filename.
- Updated the disposable qualifier to use the canonical existing forward cutover path. The qualifier remains restricted to `ghm_disposable_test` on `localhost` and uses dedicated runtime/gateway/migrator connection strings.
- Latest pushed branch commit: `eda2a7d1d49b6a67747b2e0cbd3753f06af19e18`. GitHub returned no workflow runs for that exact head at the last query; do not claim rerun started or passed.

### Additional source observations / open review

- The existing `scripts/qualify-capability-catalogue-governance.mjs` tests direct Runtime and Actor Gateway boundaries and expects legacy Runtime functions to be denied after its setup; it does not contain a deliberate pre-cutover regrant. The new cutover qualifier currently assumes the three legacy functions are Runtime-executable before its cutover, which is what the first manual cutover artifact presumes. CI error should now expose direct ACL facts if this assumption is still false.
- The gateway assertion binding migration currently uses `ghm-actor-gateway:v1` payload without operation context, while the new qualifier's HMAC signer uses `ghm-actor-gateway:v2` and includes context JSON. This discrepancy was visible in the source audit and must be reconciled before treating the Gateway calls in the new qualifier as valid; the current prior step 53 passing does not prove the new step's signed assertions are correct. Do not simply weaken the assertion checks.
- The qualifier's gatewayCall function retains an unused `shiftedSql` computation; it calls `gatewayPool.query(sql, ...)` directly. Clean this up when fixing assertion compatibility.
- The existing `20261111010000` manual cutover forward file previously had no paired restore artifact on main. The new paired restore file is a proposal and must be reviewed against exact current-main role ACL semantics and runbook.

### Safety status

No production database was accessed or changed. No production SQL, grants, roles, data, migration execution, Render configuration, or deployment occurred. Production migration batch manifest remains exactly `[]`. PR #322 remains open and untouched. PR #329 remains a draft; no merge or cutover execution authorized.

### Next action
Inspect the current Actor Gateway capability assertion SQL and its signer/client tests, reconcile the v1/v2 mismatch without reducing cryptographic binding, then inspect exact direct ACL diagnostic from a fresh CI run. Re-run exact-head CI only after these contracts are consistent.

## 2026-12-04 follow-up — PR #329 HMAC assertion contract investigation (cutover remains blocked)

### Source evidence from current main

Fetched and compared the exact source files on `main`:

1. `database/migrations/20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql` defines `ghm.assert_actor_gateway_capability(bigint,text,bigint,uuid,text)`. Its payload is exactly `ghm-actor-gateway:v1|<accountId>|<operation>|<issuedAt>|<nonce>`; it does not accept or authenticate operation context.
2. That migration defines signed Gateway wrappers with these exact SQL signatures/parameter layouts:
   - list: `gateway_list_capabilities(bigint,bigint,uuid,text)` (4 args)
   - create: `gateway_create_capability_draft(bigint,bigint,uuid,text,text,text,text,uuid,integer,text,integer)` (11 args)
   - update: `gateway_update_capability_draft(bigint,bigint,uuid,text,uuid,text,text,text,uuid,integer,text,integer)` (12 args)
   - transition: `gateway_transition_capability_lifecycle(bigint,bigint,uuid,text,uuid,text,uuid,integer)` (8 args)
   Each calls the assertion verifier without context.
3. Current-main `src/actor-gateway/request-assertion.ts` signs `ghm-actor-gateway:v2|<accountId>|<operation>|<issuedAt>|<nonce>|<contextHex>` and returns `context` as a separate property.
4. Current-main `src/actor-gateway/capability-governance-reader.ts` passes context as an extra SQL parameter to the verifier/wrappers: list 5 args, create 12 args, update 13 args, transition 9 args. The SQL migration's function signatures do not accept those extra context parameters, and its HMAC verifier would reject the v2 signature even if argument counts were reconciled.

### Conclusion

This is a real application/database contract mismatch in current main, not merely a PR #329 test harness issue. The previous handover's recommendation to simply make the new qualifier sign v1 and omit context would make the isolated test mirror the old SQL but would not fix the deployed Actor Gateway reader, which currently signs v2 and sends context. Do not implement that shortcut and do not weaken cryptographic binding.

PR #329's manual cutover precondition correctly depends on working signed Gateway wrappers; therefore it must remain blocked until a separately reviewed additive migration (not an edit to the already-applied 20261111020000 migration) upgrades the assertion verifier and capability wrappers to a consistent v2 context-bound contract, with corresponding SQL/TypeScript contract tests and rollback strategy. Then the disposable qualifier should exercise the same v2 contract as the production reader.

### Current PR #329 state

- PR #329 remains open, draft, unmerged; latest head `eda2a7d1d49b6a67747b2e0cbd3753f06af19e18`. Branch has no new workflow run reported after that head at last check.
- PR #329 changes only its five listed cutover/test/qualifier/package files; no source signer or existing migration changes have been made in this follow-up.
- Cloudflare Pages preview bot reports deployment successful for commit `eda2a7d1`; this is a preview deployment, not GitHub quality CI or Runtime/Actor Gateway health proof.

### Safety

No files in the application signer/reader or historical migration were modified. No migration was added or run, no production database/grants/roles/data were touched, no Render configuration/deployment was changed, and no production batch was authorized. Manifest remains `[]`.

### Next action

Design the additive v2 migration and compatibility/rollback plan with explicit function signatures and canonical payload encoding; add migration contract tests and update the disposable qualifier to call the same SQL interfaces as the current reader. Only after that additive migration is independently reviewed and qualified should PR #329's manual cutover qualification be resumed.


## 2026-12-04 follow-up — corrected capability v2 migration diagnosis; PR #329 superseded

### Exact-head CI #6010 evidence
- PR #329 head `eda2a7d1d49b6a67747b2e0cbd3753f06af19e18`, workflow run #6010.
- `web-quality` passed; `quality` failed at step 54, `Qualify capability legacy RPC cutover and gateway-only access on disposable PostgreSQL`.
- The decisive PostgreSQL diagnostic was:
  `legacy capability EXECUTE state is not the reviewed pre-cutover state: ghm.create_capability_draft(...)`
  with `runtime_execute=f migrator_direct_acl=f actor_gateway_execute=f`.
- This is a disposable CI failure, not a production database error. It proves the proposed cutover's precondition does not match the fully migrated disposable database.

### Corrected source-chain finding

The earlier handover claim that current main lacked a context-bound v2 migration was incorrect and is superseded by this section.

- `20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql` introduces the original v1 capability verifier/wrappers.
- `20261111060000_bind_gateway_assertions_to_request_context.sql` already replaces that verifier and the capability wrappers with v2 context-bound signatures. It signs the exact UTF-8 context bytes encoded as hex, validates context JSON against the actual wrapper arguments, retains expiry/replay/HMAC checks, and grants the replacement wrappers to `ghm_actor_gateway`.
- Current `src/actor-gateway/request-assertion.ts` and `src/actor-gateway/capability-governance-reader.ts` use this v2 contract and matching context-bearing argument layouts.
- Existing migration `20261117020000_revoke_runtime_capability_governance.sql` already requires the v2 verifier and all four v2 wrappers, then revokes the three legacy capability Runtime grants. Thus after the full migration chain the old Runtime grants are expected to be absent; a second manual cutover attempting to revoke them cannot assume they remain present.
- No additional v2 migration is required. Do not edit the already-applied historical v1 migration or duplicate the v2 migration.

### PR #329 disposition

- PR #329 was closed unmerged as superseded after the source chain and exact failure were reconciled. A final explanatory comment was posted to its conversation.
- Its proposed manual cutover duplicates the later migration transition and assumes a pre-cutover ACL state that is false after the full chain. Do not merge, cherry-pick, or execute its proposed forward/rollback scripts.
- PR #322 remains open/draft and stale; its early first-five grant removals remain unsafe due to migration-prefix/caller sequencing. Do not transplant or merge it.
- The next useful work is to reconcile the existing qualification scripts and migration contract tests with the actual ordered chain: v1 introduction, v2 replacement, and later legacy Runtime revoke. Test intermediate states and the exact pre/post ACLs rather than adding another cutover.

### Safety boundary

No production migration, SQL, grants, roles, database data, Render setting, deployment, environment variable, or traffic was changed. Production migration manifest remains exactly `[]`. PR #329 was closed unmerged only; its branch and commits remain preserved.


## 2026-12-05 PR hygiene — duplicate/stale proposals closed; no new PRs

### User direction
The user explicitly directed that we stop creating PRs that are subsequently closed. Avoid opening new PRs for duplicate attempts, parallel variants, or routine handover updates. Before doing work, reuse and update the existing maintained branch/PR where appropriate; if a change does not warrant a PR, do not manufacture one. Consolidate work and keep the open queue small.

### Closures completed (all unmerged)
The following five PRs were closed with explanatory comments:
- #324 — duplicate Actor Gateway startup-stage allowlist work; superseded by #328.
- #325 — duplicate Actor Gateway startup-stage allowlist work; superseded by #328.
- #326 — duplicate Actor Gateway startup-stage allowlist work; superseded by #328.
- #323 — duplicate Runtime startup-stage diagnostics; superseded by #327.
- #322 — stale/unsafe early Runtime grant-removal proposal; authoritative earlier analysis identifies unsafe migration-prefix/caller sequencing. Do not merge, cherry-pick, transplant, or execute it.

All five closures were unmerged. Their branches and commits were preserved; no branch deletion, merge, cherry-pick, production migration, database/role/grant change, Render change, or deployment was performed.

### Maintained queue
Retain the existing PRs #328 and #327 as the single maintained representatives for their respective active workstreams; do not create replacement PRs. PR #330 remains draft and must stay unmerged pending review. Older distinct proposals #286, #285, #243, #233, and #201 remain open for separate disposition; their continued existence is not approval to merge. In particular, #285's production migration manifest change must not be merged or executed; production manifest remains `[]`.

### Verification and safety
- Each of #322, #323, #324, #325, and #326 was re-fetched immediately before closure and was open/unmerged.
- Each received a top-level explanatory comment before being closed.
- The GitHub close responses confirmed state `closed` and `merged=false` for all five.
- No new PR was created as part of this cleanup.
- Production migration manifest remains `[]`; no production database, Render configuration, environment variable, deployment, or traffic was changed.

### Process rule going forward
Do not open another PR for work already represented by an open PR. First inspect and update the existing maintained branch/PR. Do not create a PR just to record a handover; update the established handover in place where permitted. If there is no justified existing branch/PR, finish the work without creating PR churn and report the evidence and exact next action.


## 2026-12-05 execution checkpoint — capability migration-prefix regression added

### Product objective
Restore a deployable GHM path for Connect and QuoteFlow. Prioritize working service dependencies and real product flows over PR activity or architecture expansion. No replacement PR was created; this checkpoint continues the existing PR #330 branch.

### Exact source issue addressed
The first five production-pending migrations include `20261110160000_add_admin_capability_catalogue_governance.sql`. That migration creates three legacy capability governance functions and grants their EXECUTE privilege to `ghm_runtime`. The later `20261110250000_add_gateway_capability_governance.sql` explicitly states that the legacy Runtime grants remain until the API Gateway cutover is separately approved. The signed assertion wrappers are introduced later, v2 request-context binding follows, and `20261117020000_revoke_runtime_capability_governance.sql` performs the guarded Runtime revoke only after the signed Gateway functions and principal checks exist.

Added a focused regression test to the existing PR #330 branch:
- Branch: `test/capability-assertion-migration-chain-20261204`
- Previous PR #330 head: `1e4ea1f821c6d03af414fd2f6aecf8b90ae8272f`
- New exact head: `84e6acc4838f10431c666d44321a062e0723ff65`
- File changed: `src/db/capability-assertion-migration-chain.test.ts`
- Commit: `84e6acc4838f10431c666d44321a062e0723ff65`

The new test asserts:
1. The initial legacy migration grants Runtime EXECUTE for all three functions and does not revoke those grants.
2. The Gateway wrapper migration retains its explicit staged-cutover statement and grants the signed wrappers to `ghm_actor_gateway`.
3. The final guarded cutover migration is where all three legacy Runtime functions are revoked.

This is a source-contract regression test. It does not claim that the full intermediate production prefix or live service path is qualified yet.

### Exact-head CI
- Before the change, PR #330 exact head `1e4ea1f821c6d03af414fd2f6aecf8b90ae8272f` had CI run #6015 with both `quality` and `web-quality` successful.
- After the change, exact head is `84e6acc4838f10431c666d44321a062e0723ff65`. The immediate workflow-run lookup returned no run yet. Do not reuse #6015 as qualification of this new commit. Recheck this exact head and inspect the full quality job, especially the new migration-chain test, before marking it qualified.
- PR #330 remains the existing draft; no new PR was created.

### Current live deployment evidence rechecked
Render workspace: ZAID Technologies, Frankfurt.
- `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`): newest recorded deployment remains `dep-dc0b5lbm8hqs73dh2ds0`, commit `0dc1b27c2b7de71c77d071966a9f374e13075e2b`, status `update_failed` (20 Nov). No successful Gateway deployment is evidenced.
- `ghm-auth-issuer` (`srv-dc3nfr59el5s73923deg`): latest recorded deployment `dep-dc8kp1c9v7es739geo3g`, commit `7c815926bbfdb5bd7dc6a18d935fb847978e4f8a`, status `update_failed` (3 Dec). Build succeeded, but startup passed identity, identity assertion and privilege inventory, then failed at `database_privilege_assertion`. Safe failure categories: `schema_usage_missing`, `issuer_function_allow_list_mismatch`, `unsafe_future_function_defaults`, `unsafe_security_definer_functions`, `resource_runtime_auth_function_allow_list_mismatch`.
- `GHM-Internal-Runtime` (`srv-damupsek1f9s73eq8kkg`): newest recorded deployment `dep-dc8tdq2vcj2c7394pi3g`, commit `8133f8edd6c7d4b8942fa639631904b371580999`, status `update_failed` (3 Dec). The process exits during app construction because `GHM_ACTOR_GATEWAY_URL` is absent. Do not set it to the existing failed Gateway origin.
- Public readiness URL retrieval was not available in this inspection; do not infer current health from the configured hostnames.

### Production safety boundary
- `config/production-migration-batches.json` on `main` remains exactly `[]`.
- `config/pending-migrations.production.json` on `main` contains 54 pending entries; it is an allowlist, not an execution authorization.
- The 3 Dec read-only audit planner result was `PLAN_ONLY_NOT_EXECUTABLE`, with no batch selected and zero SQL migrations executed. Its local checkout had uncommitted allowlist changes and an untracked backup file, so do not treat that local allowlist as committed-main evidence.
- The dedicated audit connection must be recovered from its original secure source for a fresh read-only planner run. Do not substitute runtime, application, or migrator credentials.
- No production migration, SQL, ACL, role, grant, credential, Render environment, deployment, restart, or traffic change was performed in this checkpoint.

### Next execution sequence
1. Poll exact-head CI for PR #330 commit `84e6acc4838f10431c666d44321a062e0723ff65`; resolve only failures on this existing branch.
2. Continue the same contiguous-prefix qualification by exercising actual disposable PostgreSQL intermediate states, not only source-string assertions. Include the first-five prefix and each staged Gateway cutover/rollback state; keep the existing Runtime grant until the matching signed Gateway path is ready.
3. Refresh the read-only production migration planner from the preserved, clean/known audit checkout after the dedicated audit credential is available; reconcile ledger/checksums and current pending prefix. Do not edit the manifest or execute SQL.
4. Separately complete the issuer-specific privilege and Gateway startup prerequisites on disposable PostgreSQL, then qualify each existing Render service build/startup with exact commits before connecting Runtime to Gateway.
5. Only after those gates, prepare a production change plan for explicit owner authorization. No production action is implied by this handover.


## 2026-12-05 follow-up — correct Actor Gateway deployment context; PR #330 contract refinements

### Actor Gateway deployment context correction
The owner clarified that the Actor Gateway Render web-service form had just been completed and its initial deployment was expected to fail during setup. Do not classify that expected first deployment failure as evidence of a regression in the Actor Gateway implementation. The previous checkpoint's language implying a pre-existing failed production Gateway was too strong.

The Render connector currently returns the existing service record `srv-dc09scl9el5s73fdgj1g`, branch `main`, URL `https://ghm-actor-gateway.onrender.com`, autoDeploy off, and only historical deployment records through 20 Nov. It does not yet expose a newer deployment record corresponding to the owner's latest form submission. Therefore, the latest submission's actual build/startup outcome is not independently verified in the connector snapshot. Do not manually trigger another deployment: the owner has just deployed, and duplicate deployment would add noise. Obtain/refresh the latest deployment record and inspect its own build/startup logs before drawing conclusions. The Actor Gateway's initial expected failure is not a reason to change migration SQL, grants, or production state.
### PR #330 contract-test refinements
Continued work on the existing PR #330 branch only; no new PR or branch:
- Branch: `test/capability-assertion-migration-chain-20261204`
- Latest head: `bfa0d8826bd51e678c5139cea81d868b2a9f2272`
- Latest file: `src/db/capability-assertion-migration-chain.test.ts`
- Changes refine source assertions to distinguish the initial migration's PUBLIC/migrator revoke from its explicit `ghm_runtime` grant, and to match the final migration's multiline revocation statements.
- These changes were inspected against the actual migration SQL. They have not been executed locally or on disposable PostgreSQL in this session.

### Exact-head qualification status
- PR #330 is still open and draft.
- The Cloudflare Pages check for commit `3d7d07501bfe7e3c7b4f3911222ebf0a6103be5c` completed successfully, but that is not GitHub quality CI.
- GitHub Actions workflow lookup did not show a run for the recent PR #330 heads. The CI workflow's `pull_request` trigger targets `main`, and its `paths-ignore` excludes Markdown/docs but not the changed TypeScript test. Exact-head quality CI is therefore still unverified; do not label these commits qualified.
- The current workflow file has a `workflow_dispatch` trigger, but the connected GitHub action set exposes no workflow-dispatch write operation. Do not manufacture a new PR or edit unrelated CI files to force a run. Use the repository's supported Actions UI/manual workflow trigger or normal PR check trigger, then qualify the exact latest head.

### Product and production boundaries
- The initial Actor Gateway deploy failure is expected setup context per owner clarification, not an established code blocker.
- Auth Issuer's latest observed failure remains the database privilege assertion on 3 Dec; that is a separate, previously recorded issue.
- Runtime's 3 Dec missing `GHM_ACTOR_GATEWAY_URL` remains an observed startup failure, but do not point it at the Gateway until the latest Gateway deployment and health check succeed.
- Production migration batch manifest remains exactly `[]`. No production SQL, migration, database ACL/role/grant, environment variable, deployment, restart, or traffic change was made in this follow-up.
- Continue with the latest deployment evidence and exact-head test qualification; prioritize real Connect/QuoteFlow integration after the required services are healthy.


## 2026-12-05 execution check — Render state and exact-head CI

### Product objective
Continue toward a working GHM path for Connect and QuoteFlow. Reuse the existing PRs and Render services; no replacement PRs or services.

### Exact-head GitHub qualification
- PR #328 head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`: CI run #5996 completed successfully.
- PR #327 head `e5d04cc72c44c167782dddb07fd294da6ed3049d`: CI run #5995 completed successfully.
- PR #330 head `bfa0d8826bd51e678c5139cea81d868b2a9f2272`: pull_request workflow lookup returned no run. Do not reuse the older #6015 result for this changed head.
- All three PRs remain open and unmerged. No merge or branch changes performed.

### Render evidence (workspace ZAID Technologies, Frankfurt)
- Actor Gateway service record `srv-dc09scl9el5s73fdgj1g` still reports branch main, auto-deploy off, health path `/healthz`, URL `https://ghm-actor-gateway.onrender.com`, and service metadata last updated 20 Nov. Its deployment list still ends with 20 Nov deployment `dep-dc0b5lbm8hqs73dh2ds0` (commit `0dc1b27...`, update_failed). Current event query returned no events and current app-log query returned no logs. Owner clarified that the just-submitted initial service deployment failure was expected during setup. Therefore, do not classify that expected failure as a code defect; the connector has not yet surfaced the new submission, so its outcome remains unverified. Do not trigger a duplicate deployment.
- Auth Issuer service `srv-dc3nfr59el5s73923deg`: latest visible deploy remains `dep-dc8kp1c9v7es739geo3g` on 3 Dec. Build succeeded, then startup passed database identity, identity assertion and privilege inventory, and failed at `database_privilege_assertion` with categories `schema_usage_missing`, `issuer_function_allow_list_mismatch`, `unsafe_future_function_defaults`, `unsafe_security_definer_functions`, and `resource_runtime_auth_function_allow_list_mismatch`. No newer deploy/event is visible.
- Internal Runtime `srv-damupsek1f9s73eq8kkg`: latest deploy record remains failed deployment `dep-dc8tdq2vcj2c7394pi3g` from 3 Dec, with prior startup error `GHM_ACTOR_GATEWAY_URL is required when production storage is enabled`. However, app logs show later process starts on 5 Dec at 05:53:05Z and 06:22:25Z reporting `GHM Core Engine listening on port 10000`. These log lines alone do not prove Render health-check success or authenticated readiness. No newer deploy event was returned.
- Direct public health URL checks were unavailable from the current inspection path; no service is marked healthy based solely on build/start log output.

### Next execution
1. Obtain the new Actor Gateway deployment record (or exact deploy ID) from the just-submitted Render operation; inspect that deployment's build and startup logs and `/healthz`. Do not repeat deployment.
2. Once Gateway health is confirmed, inspect Runtime's current health and only then set/verify the Gateway URL through the authorized configuration process.
3. Diagnose Auth Issuer's exact ACL assertion against a fresh, read-only database privilege inventory; do not weaken startup checks or make production ACL changes as a workaround.
4. Trigger/obtain exact-head qualification for PR #330 without creating another PR.
5. Resume product integration verification for Connect and QuoteFlow after the required services are demonstrably healthy.

### Safety
No production database, SQL, migration, role, grant, credential, environment variable, Render setting, deployment, restart, or traffic change was made. Production migration batch manifest remains exactly `[]`. No PR was created, merged, closed, or rebased in this task.


## 2026-12-05 Actor Gateway log-retention confirmation

### Owner-provided Render dashboard evidence
The owner opened the exact historical deployment `dep-dc0b5lbm8hqs73dh2ds0` for service `srv-dc09scl9el5s73fdgj1g` and confirmed:
- Deployment was triggered by the owner via API on 20 Nov 2026 at 22:51 GMT+2, source commit `0dc1b27`.
- Render reports `Deploy failed`, duration 1m 12s, with the notice `Exited with status 1 while running your code.`
- The deployment's **All logs** panel explicitly reports: `No logs to show` because the selected time range is outside log retention.
- The **Build Logs** panel reports `Build not found`; the build may have been deleted or the link may be incorrect.

This confirms the old deployment's runtime logs are no longer retained and its build record is unavailable. The previous connector query also returned no app logs for the deployment window. The startup cause cannot be recovered from this historical deployment using the available Render records.

### Operational decision
- Do not infer a code defect from this expected initial service-creation failure.
- Do not redeploy merely to reproduce the old log record. The preceding handover specifically prohibits a duplicate deployment while the owner's submitted service deployment remains unverified.
- The service's deployment list/connector still did not surface a newer deployment than 20 Nov during this inspection. This is a visibility/evidence gap, not proof that a new deployment did or did not happen outside the records returned.
- Wait for a new deployment to be initiated/confirmed by the owner, or for its exact deployment ID to become visible. Then inspect that deployment's build/startup logs and `/healthz` before connecting Runtime to it.
- No deployment, restart, service configuration, environment variable, database, migration, role, grant, or traffic change was made in this task.

### Repository and PR state checked
- Governing objectives and this handover were re-read before acting.
- GitHub default branch is `main`; its current head is `b52d27bc78bb124f335b2cfa93723164b0ee637f`. The handover file was read from that branch.
- Current PR search confirms the maintained active PRs #328 and #327 remain open, PR #330 remains open, and the separate older open proposals remain unchanged. No PR or branch disposition was changed.
- No new PR or branch was created.

### Next action
Obtain the deployment ID for the fresh Actor Gateway deployment once it is initiated/visible. Diagnose that exact deployment, verify `/healthz`, and only then proceed with Runtime's gateway URL integration. Keep the production migration batch manifest `[]`.


## 2026-12-05 Actor Gateway fresh Render deployment diagnosis

### Deployment evidence
- Owner manually deployed the existing Render service `ghm-actor-gateway` (service `srv-dc09scl9el5s73fdgj1g`) from `main`.
- Deployment: `dep-dc9tr4vlk1mc738et0jg`, source commit `426db1c7d844df14af4ac8224d15c3949e084dbc`, started 2026-12-05 09:46:59Z and failed 09:47:36Z (GMT+2 11:46:59–11:47:36).
- Build `bld-dc9tr4vlk1mc738et0k0` succeeded; `npm ci --include=dev && npm run build` completed and `tsc` passed.
- Runtime started `node dist/actor-gateway/server.js`, then emitted `actor_gateway_startup_failed` with stage `database_privileges_assertion` and category `database_privileges_rejected`; Render recorded non-zero exit 1. The process retried once and failed at the same stage.
- Render's safe startup log intentionally omits the individual privilege failure names, so this deployment alone does not prove the complete failing ACL set.
### Source-backed diagnosis
- Current `main` source `src/actor-gateway/database-privileges.ts` requires database CONNECT, denies database CREATE, requires `ghm` schema USAGE, denies schema CREATE and direct relation/sequence privileges, requires an exact gateway function EXECUTE allowlist, denies PUBLIC and `ghm_runtime` gateway execution, and checks safe default function privileges, SECURITY DEFINER ownership/search_path, and function grantees.
- The latest read-only production plan in this handover records that `ghm` schema USAGE is absent and that pending migration `20261110210000_add_actor_gateway_principal_guard` is the intended source of schema USAGE and `ghm.assert_actor_gateway(bigint)`. This missing schema USAGE alone is sufficient to fail the current startup assertion. Do not hand-grant it.
- The production migration manifest remains exactly `[]`; no migration has been authorized or executed. The gateway's required signed function set also depends on the reviewed pending migration chain. The last documented live ACL audit found the gateway wrapper functions absent; the 2026-12-04 planner refreshed migration ledger/checksum/role-only preflight, not the complete live function ACL inventory.
- Existing draft PR #328 (`9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`) changes the startup-stage contract to distinguish pre-Campaign, pre-Business-Capability-create and full stages. Its pre-Campaign stage only relaxes the three Campaign wrappers; it does not waive required schema USAGE or the remaining core gateway function allowlist. Therefore PR #328 alone cannot make this production database pass startup. Keep it as the existing workstream; do not create a duplicate PR or merge it as a deployment workaround.
- Do not weaken the startup assertion, change Render environment variables to select a less strict stage, or manually grant schema/function privileges. The correct prerequisite is the separately reviewed and explicitly approved production migration/cutover sequence, not an ad hoc ACL patch.

### Impact and next action
- No source, PR, branch, production database, migration manifest, role, grant, secret, Render service configuration, or deployment setting was changed during diagnosis. No further deployment was triggered.
- Actor Gateway remains failed/unhealthy and must not yet be configured as Runtime's production gateway endpoint.
- Keep `config/production-migration-batches.json` exactly `[]`. Continue from the existing migration/cutover review and obtain explicit approval for a concrete safe batch before any production mutation. After approved migration execution, perform read-only ACL verification and then redeploy the existing service; verify `/healthz` before connecting Runtime.
- No new PR or branch was created. Existing PR #328 remains draft/open; PR disposition is unchanged.


## 2026-12-05 Actor Gateway target-principal privilege inventory

### Method and connection boundary
- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` and this handover; checked current `main`, the production batch manifest, relevant Actor Gateway branches, and PRs #328, #327 and #330.
- Used Render's read-only Postgres query action against Render `ghm-db` / `ghm_db`. The tool wrapped each query in a read-only transaction. Its connection identity was `session_user=ghm_app_user`, `current_user=ghm_db_user`, `transaction_read_only=on`; this was **not** the dedicated `ghm_audit_login` connection.- To evaluate the actual Actor Gateway target principal rather than the tool connection, fetched the committed `src/actor-gateway/database-privileges.ts` SQL (blob `76d1aa1e97e5da061830d5aee687d2c7b2758855`) and substituted the literal target role `'ghm_actor_gateway'` for each `session_user` reference. The database executed that unchanged predicate set read-only. This proves the catalog privilege state for the named role, but does not independently prove the running Render process's connection string/session identity.
- Separately evaluated the exact identity predicate from `src/actor-gateway/database-principal.ts` against the role catalog.
### Principal identity result
- `ghm_actor_gateway`: LOGIN=true, INHERIT=false, SUPERUSER=false, CREATEDB=false, CREATEROLE=false, REPLICATION=false, BYPASSRLS=false.
- `no_untrusted_role_memberships=true`. The only relevant membership is `ghm_db_user` as member of `ghm_actor_gateway`, ADMIN=true, INHERIT=false, SET=false; this matches the source's allowed exception.
- The role catalog flags and membership contract therefore pass the current identity predicate. The live service's actual connection session was not observed by this query tool.

### Exact committed startup privilege predicate results for `ghm_actor_gateway`
| Predicate | Production result | Required |
|---|---:|---:|
| Database CONNECT | true | true |
| Database CREATE | false | false |
| `ghm` schema USAGE | false | true |
| `ghm` schema CREATE | false | false |
| Direct table/view/sequence privileges | false | false |
| Executable gateway functions | 0 | exact allowlist of 40 |
| PUBLIC-executable gateway functions | 0 | 0 |
| `ghm_runtime`-executable gateway functions | 0 | 0 |
| Unsafe future function defaults | true | false |
| Unsafe SECURITY DEFINER functions | 58 | 0 |
| PUBLIC-executable SECURITY DEFINER functions | 0 | 0 |
| Unsafe gateway function grantees | 0 | 0 |

Additional read-only catalog facts:
- There are currently **zero** `gateway_*` or `assert_actor_gateway*` function definitions in schema `ghm` (0 total).
- There are 63 SECURITY DEFINER functions in `ghm`; 0 have the wrong owner, while 58 fail the exact required `search_path=pg_catalog, ghm, pg_temp` check.
- `ghm_schema_owner` has no global function default-privilege row, and no schema-scoped function default-privilege rows were found. This is why the current source predicate reports unsafe future function defaults.
- The read-only query also reports `runtime_column_insert_privileges=true`; this field is returned by the SQL but is not currently included in `assertActorGatewayDatabasePrivileges`'s failure list. Do not silently treat it as an Actor Gateway startup failure.

### Diagnosis
- The deployment failure is explained by multiple independent current production mismatches, not only missing schema USAGE: the role has no gateway function definitions/EXECUTE allowlist, the required function-default ACL baseline is absent, and 58 existing SECURITY DEFINER functions fail the current exact search-path assertion.
- The role's basic login flags, allowed membership exception, database CONNECT/CREATE, schema CREATE, direct relation privilege denial, PUBLIC gateway execution denial, Runtime gateway execution denial, PUBLIC SECURITY DEFINER execution denial and gateway-grantee checks pass.
- Do not fix these findings with manual grants, broad ALTER FUNCTION statements, weakened startup assertions, or a startup-stage environment override. The required changes must come from a source-reviewed, dependency-ordered migration/security-hardening sequence with explicit owner authorization.
- Existing PR #328 remains open/draft at head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f`; it adjusts startup-stage allowlists but does not create the missing production objects or repair the 58 SECURITY DEFINER settings/default privileges. PR #327 and #330 also remain open/draft at their previously inspected heads; no PR disposition changed.
- `config/production-migration-batches.json` was fetched from `main` and remains exactly `[]`.

### Safety and next step
- All database statements in this task ran through Render's read-only query transaction. No SQL writes, migrations, grants, role changes, secrets, Render settings, service restarts, deployments, or traffic changes occurred.
- Actor Gateway remains failed/unhealthy; do not configure Runtime's production `GHM_ACTOR_GATEWAY_URL` yet.
- Next work is source qualification of the existing ordered migration/security-hardening path that establishes the gateway schema/functions, function ACL defaults and SECURITY DEFINER search paths. Use the existing migration/qualification workstreams; do not create a duplicate PR. Keep the production batch manifest `[]` until a concrete batch is reviewed and explicitly approved.

## 2026-12-05 Actor Gateway security-migration remediation path qualified

### Exact source mapping for the observed live failures
Re-read the current production migration allowlist, the migration SQL and the latest source-backed dependency matrix. The current committed source contains the direct remediation steps for the three observed database-contract failures:

1. **Missing schema USAGE and principal guard**
   - Pending migration `20261110210000_add_actor_gateway_principal_guard` validates the existing dedicated role attributes/membership, creates `ghm.assert_actor_gateway(bigint)`, grants `USAGE ON SCHEMA ghm` to `ghm_actor_gateway`, and grants that helper only to the gateway role.
   - This migration is item 6 in the committed pending-migration sequence. It is not a standalone safe production action: the selector requires the earlier contiguous prefix, and the first-five/caller-compatibility gates remain applicable.
2. **Unsafe future function defaults**
   - Pending migration `20261112050000_revoke_public_default_function_execution` runs `ALTER DEFAULT PRIVILEGES FOR ROLE ghm_schema_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`.
   - Production's read-only catalog query found no global function default-ACL row for `ghm_schema_owner`, which is consistent with the startup predicate reporting `unsafe_function_defaults=true`. The migration is the committed correction; do not hand-edit default ACLs.
3. **58 existing SECURITY DEFINER functions with non-compliant search paths**
   - Pending migration `20261112090000_pin_security_definer_search_path` first aborts if any SECURITY DEFINER function in `ghm` is not owned by `ghm_schema_owner`, then iterates all such functions and sets `search_path=pg_catalog, ghm, pg_temp`.
   - The read-only production inventory found 63 SECURITY DEFINER functions, zero with the wrong owner, and 58 without the exact required search path. Therefore the migration's ownership preflight is consistent with the observed owner state, and its loop directly addresses the 58 path mismatches. This is a source-to-live-state match, not proof that the migration has been applied or that its execution is authorized.

### Function allowlist dependency and sequence
- The committed `config/pending-migrations.production.json` lists the contiguous pending source sequence. The gateway foundation begins at item 6 (`20261110210000`); subsequent migrations introduce initial wrappers, signed assertion versions, request-context-bound replacements, and the remaining feature families.
- The global PUBLIC function-default correction is item 36 (`20261112050000`); the SECURITY DEFINER path pin is item 39 (`20261112090000`). They are later in the same contiguous sequence, not independent out-of-order fixes.
- The 40-signature startup allowlist also depends on later feature migrations, including commercial authority/payment-preparation functions, signed Business Capability create (`20261120010000` and `20261120011000`), and the three Campaign/review wrappers supplied by the separate manual cutover `database/cutovers/20261112160000_campaign_directory_review_actor_gateway.sql`.
- The Campaign cutover has a paired rollback, but it requires `session_user=ghm_migrator` and `current_user=ghm_schema_owner`, and its rollback requires Gateway routes out of traffic and Runtime rolled back to legacy callers. It is not an automatic migration.
- The current mainline startup validator is still the two-stage version (`pre_business_capability_create` / `full`) and its pre-Campaign compatibility exception is not conditioned on stage. PR #328 is still open/draft and its three-stage contract is a separate source proposal; it cannot create missing database functions or fix live ACLs. Do not change Render startup-stage configuration to conceal the database state.

### Operational conclusion
- The read-only production results now map to specific existing pending migrations. No new SQL fix or duplicate migration is warranted on the evidence reviewed.
- Do not apply only migrations 6, 36 or 39 out of order; do not skip the earlier queue; do not manually grant schema USAGE, modify default privileges, or issue broad ALTER FUNCTION commands.
- A deploy-ready Actor Gateway state requires the approved contiguous migration path, required manual Campaign cutover, the exact 40-function/appropriate staged ACL state, a provisioned independent assertion secret, a healthy Gateway deployment, and verified Runtime/Connect caller paths. The current failed service and absent production gateway functions do not meet those conditions.
- The source path is already present; remaining work is release qualification and authorization, not another PR that duplicates these migrations. Keep `config/production-migration-batches.json` exactly `[]`.

### Evidence and change boundary
- Current source blobs inspected: principal guard `cc33de29c6f155760783be9061cab33fd06006c4`; PUBLIC default privilege migration `787908157add595911f6db5cbbc4e8700dfee127`; search-path migration `d0d3ce9eb9d76ac23ba6ec9d8f27df7ec30f73df`; Campaign cutover `14052c3b07f3ceb90b4170d8c56555588fe60ad7`; Campaign rollback `447ca9648b4a9bb2dd03453f62c59e2ad24aa118`.
- The pending-migration list was read from `config/pending-migrations.production.json` (blob `44a0c16c527ff497ba8a90583f7b77074b386aa9`).
- This task performed source and handover reads only after the preceding read-only catalog inventory. No production SQL, migration, manual cutover, role, grant, secret, environment variable, Render setting, deployment, branch or PR disposition was changed. The migration manifest remains `[]`.

## 2026-12-05 production batch selector: overlapping signed cutover dependencies make queue unschedulable

### Current source and repository state
- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, this handover, current `main`, the pending migration queue, production batch selector/tests, and related PR/branch history.
- Current `main` is `fa994f7361873014f7aa1f5722e593bee40404bb`; production batch manifest `config/production-migration-batches.json` remains exactly `[]`.
- Current pending queue contains 52 migrations. The relevant entries are:
  - Position 12: `20261110260000_gateway_supplier_classification_cutover`.
  - Position 14: `20261110270000_gateway_business_profile_update`.
  - Position 16: `20261111030000_bind_supplier_gateway_actor_to_signed_assertion`.
  - Position 17: `20261111040000_bind_business_profile_gateway_actor_to_signed_assertion`.
- Current `src/db/migration-batches.ts` sets `MAX_PRODUCTION_MIGRATIONS_PER_BATCH=5` and requires each selected batch to be the exact next contiguous pending prefix. Its `REQUIRED_SIGNED_CUTOVER_REPLACEMENTS` requires both cutover/replacement pairs to be complete in the applied-plus-selected state.
- Inspected the exact SQL: migration 12 revokes `ghm_runtime` EXECUTE on the legacy supplier classification RPC; migration 14 revokes `ghm_runtime` EXECUTE on the legacy Business profile RPC. Their signed assertion replacements are migrations 16 and 17 respectively.

### Proven scheduling contradiction
- Any batch containing position 12 must also include position 16 or the supplier dependency check rejects it.
- Because the queue is contiguous, that same batch necessarily contains position 14. It must therefore also include position 17 or the Business-profile dependency check rejects it.
- A contiguous batch beginning at position 12 and ending at position 17 contains six migrations (12, 13, 14, 15, 16, 17), exceeding the hard five-migration ceiling.
- Splitting earlier does not help: a batch ending at 12–15 fails the supplier and/or Business-profile dependency check; a batch that postpones position 12 cannot begin after it because the selector only accepts the next contiguous pending prefix. A replacement cannot be applied in an earlier batch because it occurs later in the ordered queue.
- Independently simulated the current selector's exact dependency logic against the 17-entry pending prefix and the five-entry maximum. The search found **no valid contiguous batch partition**.
- The current tests cover each cutover/replacement pair in isolation and a completed supplier pair, but do not test both overlapping pairs in the actual queue. They also test the five-entry cap separately, so the contradiction escaped existing unit coverage.

### Existing work and PR disposition
- PR #319, which established the five-migration hard ceiling, is closed and merged (head `839d89eb3865bd4dde8c6ca5b78019d20991bd05`). Do not weaken the ceiling as a quick workaround.
- PR #285 remains open/draft and is an older production-batch execution proposal based on a different earlier implementation; it is not a current-main fix for this selector contradiction.
- PR #297 is closed unmerged. Its branch `feature/explicit-production-migration-batches` is preserved.
- PR #330 remains open/draft on branch `test/capability-assertion-migration-chain-20261204`, current head `bfa0d8826bd51e678c5139cea81d868b2a9f2272`, base SHA `10e4224d32d402140c8b98f020c83a39c106d5b6`; GitHub reports `mergeable=false`. A pull_request workflow-run lookup for this exact current head returned no runs. The earlier successful #6014 run documented for head `5ee99187ad1e93d7b5a86b2bf35b4a9503b937e6` does not qualify current head `bfa0d88`. PR #330's capability assertion test/CI changes do not fix the batch dependency contradiction.
- Existing historical branches `feat/actor-gateway-production-migration-batches`, `feat/production-migration-batches-mainline-20261123`, and `fix/production-migration-batch-size-cap` were checked. The last is the merged PR #319 head; none is an active open PR proposing a fix for the overlapping signed cutover dependencies.

### Required correction and safety decision
- Do not increase the five-migration ceiling, bypass the dependency guard, reorder the queue, skip migrations, manually apply replacement SQL, or populate the production batch manifest.
- The actual migration SQL revokes the legacy Runtime grants in positions 12 and 14. Therefore merely weakening the selector guard to permit those revocations in separate batches would create an intermediate state without the signed replacement path.
- A source-level remediation must preserve the legacy Runtime caller until its corresponding signed replacement is installed, while retaining contiguous order and the five-entry ceiling. One viable design to evaluate is to defer the Business-profile Runtime revoke from migration 14 to a new later cutover migration after migration 17; this would require a checksum-aware review of the still-pending migration, exact caller compatibility evidence, a new forward migration and updated dependency tests. This is a design candidate, not an approved change.
- The supplier pair can fit within a five-entry batch beginning at position 12 only if the Business-profile cutover at position 14 is no longer revoked before its signed replacement at position 17. That would still not establish deployed Actor Gateway/Runtime caller readiness; those operational prerequisites remain independent.
- Do not edit SQL, add a migration, create a branch/PR, merge/close PRs, change Render configuration, or mutate production in this task. The next code task should be a focused correction on a justified existing workstream after the owner has reviewed the caller-compatibility design. Do not create another PR simply to report or close this finding.

### PR #330 validation correction
- The previously recorded #330 successful exact-head CI applies only to `5ee99187ad1e93d7b5a86b2bf35b4a9503b937e6`. Current open PR head is now `bfa0d8826bd51e678c5139cea81d868b2a9f2272`; no pull_request workflow runs were returned for that exact head.
- Treat #330 as unqualified at its current head until it is refreshed against current `main` and exact-head CI completes. No PR update or rebase was performed.

### Change boundary
- This task used read-only GitHub source, branch, PR and workflow-run inspection plus a pure in-memory scheduling simulation. No source code, PR disposition, branch, migration manifest, database, role, grant, secret, Render configuration, deployment, or product data was changed.
- Actor Gateway and Runtime deployment prerequisites remain unresolved. Production migration manifest remains exactly `[]`.


## 2026-12-05 follow-up — defer Business-profile Runtime revocation until signed replacement

### Defect and product/caller impact
The production selector requires contiguous pending prefixes and caps each batch at five migrations. The original migration `20261110270000_gateway_business_profile_update` revoked the legacy `ghm.update_business_profile(bigint,bigint,jsonb)` Runtime grant before the signed replacement at `20261111040000` was installed. Because the supplier cutover at `20261110260000` also requires its signed replacement at `20261111030000`, the combined dependency window made positions 12–17 require six entries. This made the queue unschedulable under the hard five-entry ceiling and risked interrupting Business-profile callers if the selector were weakened.

### Source correction on existing migration workstream
- Existing pending migration `20261110270000_gateway_business_profile_update` now installs the unsigned-stage gateway wrapper but retains the legacy Runtime grant; it still revokes PUBLIC access to the legacy RPC and grants the wrapper only to `ghm_actor_gateway`.
- Added forward migration `20261111041000_revoke_business_profile_runtime_after_signed_cutover`, immediately after the signed Business-profile wrapper migration `20261111040000`. It fails closed unless the signed wrapper exists and `ghm_actor_gateway` has EXECUTE, then revokes PUBLIC and Runtime access from the legacy RPC.
- Added the new migration to the production pending allowlist in timestamp order.
- Updated the batch selector dependency to bind the deferred revocation to the signed replacement.
- Updated migration contract and batch-selector tests to prove the Business-profile wrapper can be installed without cutting off Runtime, the deferred revoke is rejected before its signed replacement, and is accepted only after the replacement is applied.
- The five-migration hard ceiling and exact contiguous-prefix requirement are unchanged.

### Expected scheduling effect
The supplier cutover and signed replacement can now fit in a five-migration contiguous batch at positions 12–16. The Business-profile legacy Runtime grant remains available through position 17; its separate revocation follows at position 18. This removes the specific six-migration contradiction without skipping/reordering the pending queue or weakening the dependency guard.

### Validation and remaining gates
- Source files and exact pending order were re-read from the new branch after writes.
- Root `npm test` already includes `dist/db/migration-batches.test.js` and `dist/db/business-profile-presentation-fields-migration-contract.test.js`.
- CI/disposable-PostgreSQL qualification has not yet run for this branch head; do not claim tests passed until exact-head workflow evidence exists.
- A full disposable PostgreSQL migration-chain run must verify the new migration and the intermediate caller-compatible states.
- Existing live caller/deployment, fresh backup plus isolated restore, campaign manual-cutover, signed assertion secret provisioning, and full Actor Gateway/Runtime readiness gates remain independent and unresolved.
- Production batch manifest remains exactly `[]`; no production migration, grant, database, Render configuration, deployment, secret, or traffic was changed.

### Branch record- Branch: `fix/business-profile-runtime-cutover-batch-order-20261205`
- Base: `36944e45aafce6f79bcd23cf7c610e4e092515f0`
- Source correction is prepared for exact-head CI/review. No replacement or duplicate PR was created during the source edit.


### Exact-head CI #6017 result and rollback review
- Corrected exact head: `650c4c107a6fc32bbbef4e9146d8476a5134a29e`.
- Pull-request CI run #6017 completed successfully. Both `quality` and `web-quality` passed. The quality job applied the full migration tree to disposable PostgreSQL and passed the Business-profile gateway/compatibility qualification, supplier classification qualification, migration audit policy tests and full test suite.
- The migration chain's final state is covered: signed Business-profile wrapper exists and is executable by `ghm_actor_gateway`; the deferred migration then revokes PUBLIC and `ghm_runtime` execution from the legacy RPC.
- Important qualification boundary: CI does not yet demonstrate a live application deployment transition or a rollback from the post-revocation state to a legacy Runtime caller. Re-granting the legacy Runtime RPC is not an acceptable rollback because it would restore the privilege this cutover removes. A rollback plan must keep the signed gateway path operational (or use a separately reviewed forward repair), and must specify application version/traffic handling. Do not call the change rollback-qualified.
- The existing `qualify-business-profile-runtime` legacy runtime workflow still documents the pre-gateway expectation that `ghm_runtime` can execute `ghm.update_business_profile`; it must not be treated as a post-cutover qualification command. The CI-executed `qualify:business-profile-contract` is the applicable post-cutover contract.
- PR #331 remains draft and unmerged. CI #6017 passed; review is still required for exact caller transition, deployment ordering, and forward-recovery strategy.
- Production manifest remains `[]`; no production migration, grant, database, Render configuration, deployment, secret, or traffic changed.


### 2026-12-05 integration update — PR #331 merged

- PR #331 was marked ready for review and merged after exact-head CI run #47509418038 completed successfully on `07652146a8e309f4ffeeb97c8df08aaf70c423af`.
- Both required jobs passed: `quality` (74/74 steps) and `web-quality` (11/11 steps). The quality job applied the complete migration tree to disposable PostgreSQL and passed the Business-profile gateway/compatibility qualification, supplier-classification qualification, migration audit policy tests and full test suite.
- Merge commit on `main`: `c8e4575ec1a3c68a38673c9bcbc8037dcc2f1c54`.
- The merged source changes are integrated on `main`; earlier statements in this handover that PR #331 was draft/unmerged or awaiting exact-head CI are superseded by this entry.
- Source integration is not production authorization. No production migration was executed, no database grants/roles or Render settings were changed, and no service was deployed.
- Production migration manifest remains exactly `[]`.
- Operational rollout still requires separately reviewed caller transition, deployment ordering, signed gateway readiness, and a forward-recovery plan that does not restore the revoked legacy Runtime privilege. Do not describe live rollback as qualified.


### 2026-12-05 — Actor Gateway live startup diagnosis (read-only)

#### Source and service identity
- Current source main at the time of this diagnosis: 5f017c1f9c4e411b1189a5550779f2a3322c9e8d.
- Render service: ghm-actor-gateway, srv-dc09scl9el5s73fdgj1g, Frankfurt Free, branch main, auto-deploy disabled.
- Latest deploy attempt: dep-dc9tr4vlk1mc738et0jg, source commit 426db1c7d844df14af4ac8224d15c3949e084dbc; build succeeded, process exited with code 1.
- Application event: actor_gateway_startup_failed, stage database_privileges_assertion, category database_privileges_rejected. Render's later no-open-port/port-scan warning is a consequence of the process exiting, not the root cause.
- Expected environment-variable keys are configured: DATABASE_SSL_MODE, GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET, GHM_ACTOR_GATEWAY_DATABASE_URL, GHM_JWT_ES256_KID, GHM_JWT_ES256_PUBLIC_KEY_PEM, and NODE_ENV. Values were not read or changed.

#### Fresh production Postgres evidence
A read-only query was run against Render Postgres ghm-db (dpg-dag0sdtbedkc7389vi2g-a). The query connection was session_user=ghm_app_user, current_user=ghm_db_user, with transaction_read_only=on. Results:
- ghm_actor_gateway exists and has LOGIN, NOINHERIT, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION and NOBYPASSRLS.
- Gateway has database CONNECT and no database CREATE.
- Gateway has no USAGE on schema ghm and no schema CREATE.
- Gateway currently has zero executable GHM functions.
- ghm.assert_actor_gateway(bigint) is absent.
- The checked signed identity and signed Business-profile gateway functions are absent.
- No gateway-named functions are currently executable by ghm_runtime.
- ghm_audit_login has SELECT on ghm.ghm_schema_migrations; ghm_migrator does not. A direct ledger SELECT through the Render query connection was denied with SQLSTATE 42501, so this connection cannot establish the current applied migration ledger.
- The gateway role's membership is the bounded ghm_db_user ADMIN=true / INHERIT=false / SET=false membership expected by the foundational migration guard. The broader ghm_db_user role-admin model remains a separate recorded production prerequisite; this diagnostic did not change it.

#### Root cause and safe boundary
- Source migration 20261110210000_add_actor_gateway_principal_guard is the migration that creates ghm.assert_actor_gateway(bigint), grants USAGE on schema ghm to ghm_actor_gateway, and grants the assertion function.
- The source pending-migration allowlist currently contains 56 entries. This is the repository allowlist count, not a fresh production ledger/pending count.
- The missing schema/function foundation explains the observed startup rejection. Do not hand-grant schema/function privileges or weaken the startup assertion.
- The production batch manifest remains exactly []. No production migration, grant, role, secret, Render environment, service configuration or deployment was changed.

#### PR disposition reconciliation
- PR #322 (fix(db): remove direct runtime grants from gateway-owned legacy RPCs) was closed unmerged on 2026-12-05 at 09:19:25Z. Its branch/head 06e914dca8c6a6debbb1122ad7c4230e335975cf remains a preserved source artifact; do not describe it as an open PR or as merged. Its first-five early revocations were not integrated.
- PR #331 is merged as recorded above. No new PR or branch was created for this diagnosis.

#### Next single action
Obtain a fresh read-only production migration reconciliation using the existing dedicated ghm_audit_login connection (the existing audit terminal / planner path), and record the exact applied versions, pending prefix and checksums against current main. Do not select a batch or execute migrations as part of that audit. The current Render query connection cannot read the ledger, and the 2026-12-04 planner snapshot is historical. After the fresh ledger result, review only the first required foundation batch and its caller/backup/role prerequisites; keep the manifest empty until separately reviewed and explicitly authorized.


### 2026-12-05 — Fresh audit reconciliation and Actor Gateway queue position

Fresh output supplied from the production planner on current main; build completed successfully. This was READ_ONLY_PLAN_ONLY with execution_performed=false, sql_migrations_executed=0, session_user/current_user ghm_audit_login, database ghm_db, transaction_read_only=on, and verified TLS.
- Source migrations: 150. Production ledger rows: 105 (95 matching current source, 10 registered ledger-only historical entries).
- Checksum reconciliation: 24 canonical, 62 legacy-CRLF, 9 historical-exception matches; zero checksum mismatches and zero name mismatches.
- Retained history: 10/10 verified; no retained failures, unrecognized ledger-only entries, redundant exceptions or orphaned exceptions.
- Pending migrations: 55. Pending allowlist: 55, complete and valid; no omitted or invalid entries.
- Actor Gateway principal preflight: PASS. ghm_actor_gateway role attributes are LOGIN/NOINHERIT with no elevated attributes; exact bounded membership is ghm_db_user -> ghm_actor_gateway with ADMIN true, INHERIT false, SET false. Planner explicitly states schema USAGE and assert_actor_gateway grants are created by migration 20261110210000 and are not expected before it.
- Batch status: NO_AUTHORIZED_BATCH; manifest remains exactly []. Release gates confirm no reviewed batch selectable and production execution unauthorized. Verdict PLAN_ONLY_NOT_EXECUTABLE.

Queue implications for the Actor Gateway startup issue:
- The first six entries of the live pending queue are: (1) 20261110010000_add_business_supplier_classification; (2) 20261110100000_create_account_onboarding_progress; (3) 20261110120000_create_business_relationship_outcome_read_models; (4) 20261110140000_allow_pending_storage_object_cleanup; (5) 20261110160000_add_admin_capability_catalogue_governance; (6) 20261110210000_add_actor_gateway_principal_guard.
- The batch selector enforces an exact contiguous pending prefix and a hard maximum of five migrations per batch. Therefore the gateway principal guard cannot be selected as the first production batch: the first five pending migrations must be qualified and applied as the preceding batch before the gateway foundation becomes the next prefix.
- The first-five SQL wrappers were previously confirmed, and the compiled production migration runner's transaction/wrapper/ledger atomicity was qualified on a disposable local PostgreSQL 18 database (see 2026-12-03 entries). Those tests do not qualify the semantics/security of the five actual production migrations.
- The first five migrations have now been inspected at source level for their purpose and direct grants. This is not yet a complete production semantic qualification or a reviewed batch. In particular, no production batch has been composed, no manifest entry added, and no production execution authorized.
- Next work is to finish a focused semantic/security and operational prerequisite review of only these first five migrations, including existing app dependencies, data effects, ownership/grants, backup/restore readiness and migration execution role behavior. Then review the exact proposed first batch and required approval separately. Keep manifest [] until that review is complete and explicit authorization is given.

No production database state, migrations, roles, grants, secrets, Render settings, service deployments, or traffic were changed by this audit or source review. No PR or branch was created.


## 2026-12-05 execution checkpoint — first-five migration compatibility review and PR #330 refresh

### Existing PR #330 branch refreshed against current main
- Reused the existing PR #330 branch `test/capability-assertion-migration-chain-20261204`; no new PR or branch created.
- Previous branch head: `bfa0d8826bd51e678c5139cea81d868b2a9f2272`; current main parent: `ab63f4259646c2f5e7fa0342697f2adf46a4c242`.
- New head: `7aa3a6de53393db8fda711a9f9b63f80967967c2`, with main as first parent and previous PR head as second parent. This preserves the previous branch history and brings the worktree source onto current main.
- Removed the obsolete `qualify:capability-governance-cutover` CI step. The authoritative final-state qualifier `qualify:capability-catalogue-governance` already runs against the fully migrated disposable database and the obsolete manual cutover precondition fails there by design.
- Added `capability-assertion-migration-chain`, `actor-gateway-request-context-migration-contract`, and `revoke-runtime-capability-governance-migration-contract` tests to the explicit `npm test` list.
- PR #330 remains open/draft; it is 16 commits ahead and 0 behind current main. Exact-head CI run #6020 (`47511878199`) started on the new head. `web-quality` passed (11/11); `quality` was still running at the checkpoint (42/72 steps, executing signed Connect Business provisioning qualification). Do not mark PR qualified or merge until `quality` completes successfully.

### First-five migration source/caller review
Reviewed the exact current-main SQL and corresponding repositories, HTTP routers, contracts and existing disposable qualification scripts for all five current pending migrations:
1. `20261110010000_add_business_supplier_classification`: additive nullable `business.is_supplier`, deliberately no default/backfill/NOT NULL; owner/administrator SECURITY DEFINER update function; Runtime EXECUTE retained until later Gateway cutover. Connect directory/profile preserves NULL as unresolved, and exact supplier/contractor filters exclude unresolved rows. Resource repository update path throws and directs writes through authenticated Actor Gateway. Existing supplier qualification covers owner/admin positive authorization, active member denial, null rejection, null preservation and exact filtering; full migration chain CI includes this qualifier.
2. `20261110100000_create_account_onboarding_progress`: new account-owned table with FK to account_identity, unique account/journey/step, constrained journey/step identifiers and consistent pending/completed/dismissed timestamps. Runtime receives SELECT/INSERT/UPDATE and sequence USAGE/SELECT only; DELETE/TRUNCATE/etc. revoked. HTTP validates input and repository always binds account_id to authenticated `context.userId`. Contract, repository, service and router tests are in the normal suite. QuoteFlow onboarding architecture explicitly keeps legacy identity/org migration separate and does not treat this as production user migration authorization.
3. `20261110120000_create_business_relationship_outcome_read_models`: four additive relationship/outcome tables with business/account/opportunity FKs, lifecycle/provenance/authority/verification/visibility/temporal constraints and seeded relationship/outcome types. Runtime receives SELECT only, with DML revoked. Repository requires active membership in the requested business and filters relationship/outcome records by that business. Contract, repository, service and router tests are in the normal suite.
4. `20261110140000_allow_pending_storage_object_cleanup`: replaces the storage lifecycle check to allow a pending upload to enter deletion_pending without fabricating `available_at`; creates SECURITY DEFINER `storage_mark_deletion_pending(bigint)` and retains Runtime EXECUTE. Application service loads metadata, checks the caller is an active owner/administrator for the tenant business, marks deletion pending, deletes provider object, then marks metadata deleted. This direct Runtime storage lifecycle path is a known transitional path; the existing storage Gateway and manual ACL cutover/rollback must be reviewed independently before changing any legacy grant.
5. `20261110160000_add_admin_capability_catalogue_governance`: adds three SECURITY DEFINER admin functions with active-admin checks and Runtime EXECUTE; no direct Runtime table DML. Current HTTP admin routes use the signed Actor Gateway client and return 503 if it is unavailable (no Runtime fallback). The later Gateway wrapper, signed v1/v2 context-bound replacements and guarded migration `20261117020000` retain the old Runtime grants until the separately gated cutover. The existing final-state disposable qualifier exercises signed Gateway positive calls, request-context substitution/replay denial and Runtime legacy RPC denial. The new PR #330 test covers v1 -> v2 -> revoke ordering and grant retention before cutover.

### Fresh production catalog observation — follow-up required
A read-only catalog-only query against Render `ghm-db` using the Render query connection found:
- `ghm.business.is_supplier` already exists in production as nullable boolean, no default, with comment: `Nullable compatibility filter for Connect supplier/contractor discovery. NULL means unresolved; do not infer contractor status.`
- The new onboarding/relationship/outcome tables from the first-five migrations are absent, as expected for pending migrations.
- `ghm.storage_object` exists, estimated row count unavailable (`reltuples=-1`), total relation size 81,920 bytes. Its current lifecycle constraint is the existing strict form requiring `available_at IS NOT NULL` for `deletion_pending`.
- Base dependencies `business`, `business_membership`, `account_identity`, `opportunity`, and `capability` exist.
- The same Render query connection cannot SELECT protected `ghm.storage_object` rows (permission denied) and cannot be used to inspect live business values/row-level data. It reports no `ghm.update_business_supplier_classification(bigint,bigint,boolean)` function. Do not bypass the privilege boundary or infer data state from catalog metadata.
- Because `is_supplier` exists although the first-five migration is still pending in the authoritative planner, its production origin and existing values/ACL must be reconciled through the existing dedicated read-only `ghm_audit_login` connection before approving migration 1. Confirm column default/nullability/comment, distribution of TRUE/FALSE/NULL, and who owns/has UPDATE on the column/table. Do not backfill, alter, or grant anything.
- `storage_object` data counts/status distribution and existing row validity also require the dedicated audit identity if that role is authorized to read the rows; otherwise use an already approved read-only audit query path. Do not change ACLs to make inspection possible.

### Current decision and next single action
- The first-five source contracts and caller wiring have been reviewed, but the first five are NOT yet a production-approved batch. Static/source tests and final-state full-chain CI do not replace an intermediate-prefix disposable PostgreSQL qualification or production data/ACL review.
- First next action: use the existing dedicated `ghm_audit_login` read-only terminal to establish the origin and live values/ACL of `business.is_supplier` and the storage lifecycle rows. Then qualify the actual first-five intermediate state on disposable PostgreSQL with a five-entry cutoff, confirming existing callers continue to function before later Gateway replacements/revocations. Keep all legacy grants until their separately gated signed cutovers; do not revive PR #322 early revocations.
- Production manifest remains exactly `[]`. No production SQL, migration, grant, role, data, credential, Render setting, deployment, restart or traffic was changed. All Render database inspection in this checkpoint was read-only.


## 2026-12-05 — PR #330 merged after exact-head qualification

- PR #330 `test(db): qualify capability assertion migration chain` was marked ready for review and merged by squash.
- Exact head: `7aa3a6de53393db8fda711a9f9b63f80967967c2`.
- Exact-head CI run #6020 / GitHub run `47511878199`: both required jobs passed. `quality` completed successfully, including full build, full migration application to disposable PostgreSQL, all qualification steps and the test suite; `web-quality` also passed.
- Main merge commit: `7616d1bcdf83d3191a431478ab19d79391f75a6a`.
- Scope was test/CI wiring only: added the ordered capability assertion chain contract to the root test suite, included existing request-context and Runtime-revocation contracts in the normal test list, and removed the superseded manual cutover CI step. No production SQL, grants, roles, migration manifest, Render settings, secrets, deployments or traffic changed.
- The PR branch had one commit of divergence from current main at merge time; the merge API accepted the exact expected head. The actual compare against then-current main showed only three intended files changed: CI workflow, package test script, and the new capability assertion migration-chain test.
- This is source/disposable-PostgreSQL qualification only. It does not authorize production migrations or establish live Actor Gateway/Runtime readiness.
- User-supplied read-only audit output: 16 businesses, all 16 with `is_supplier IS NULL`; supplier classification RPC absent; audit identity could not read `ghm.storage_object` rows; live storage lifecycle constraint still requires `available_at IS NOT NULL` for `deletion_pending`. The psql conditional emitted a warning for an attempted `\\echo` inside a false `\\if` branch; the business count query itself completed. No ACL changes were permitted or made.
- Follow-up: reconcile the production origin/default/nullability/ACL of the already-existing `business.is_supplier` column and inspect storage row distribution only through the approved read-only audit identity/path. Then qualify the five-migration intermediate prefix on disposable PostgreSQL. Keep `config/production-migration-batches.json` exactly `[]` until the full operational review and explicit approval.
- No production migration or database write was performed in this task.


## 2026-12-05 — Audit identity storage ACL boundary and first-five sequencing confirmation

User supplied the focused read-only catalog result from the dedicated `ghm_audit_login` session:
- `has_table_privilege(current_user, 'ghm.storage_object', 'SELECT') = false`.
- `has_table_privilege(current_user, 'ghm.storage_object', 'UPDATE') = false`.
- The audit identity therefore cannot inspect storage-object row distribution through direct table reads. This is an intentional privilege boundary for this audit; do not grant access, change ACLs, use another identity, or infer row counts/status distribution from the unavailable query.
- The previously observed live lifecycle constraint remains the only current production storage-data evidence: `deletion_pending` requires `available_at IS NOT NULL` and `deleted_at IS NULL`. The proposed migration changes that constraint to permit pending uploads to enter deletion_pending without fabricating `available_at`. Actual row compatibility remains unverified.
- No storage rows, table grants, role memberships, or production objects were changed.

Additional source-level sequencing confirmation for migration 5:
- `20261110160000_add_admin_capability_catalogue_governance.sql` creates three SECURITY DEFINER functions that authorize by the caller-supplied `p_actor_account_id` and grants EXECUTE to `ghm_runtime`.
- The later `20261117020000_revoke_runtime_capability_governance.sql` explicitly identifies these as legacy caller-supplied account-ID RPCs and requires signed Actor Gateway verifier/list/create/update/transition functions to exist, be owned by `ghm_schema_owner`, use the pinned search_path, and be executable by `ghm_actor_gateway` but not `ghm_runtime` before revoking the legacy grants.
- Therefore migration 5's temporary Runtime grant is a known transitional security state, not a standalone final state. Do not execute or approve it as an isolated batch item without preserving the later signed-gateway cutover gate. The first-five queue is not automatically a safe production batch merely because the planner selects a contiguous prefix.
- The live audit identity's inability to read storage rows is not a reason to broaden its privileges. Continue source/disposable qualification and document the storage-data evidence gap.

Disposition unchanged: `config/production-migration-batches.json` remains exactly `[]`; no production migration, grant, role, data, Render setting, secret, deployment, or traffic change is authorized or performed. No PR or branch was created for this review.


## 2026-12-05 — Bounded first-five disposable migration-prefix qualification

- Added a non-production-only migration cutoff to the existing migration runner. It is opt-in through `GHM_NONPRODUCTION_MIGRATION_THROUGH_VERSION`, accepts only the reviewed intermediate version `20261110160000`, refuses `NODE_ENV=production` and `ghm_db`, and requires the URL target to match both explicitly pinned non-production database name and host.
- CI replays the existing migration history on its existing PostgreSQL 18 disposable service through `20261110160000_add_admin_capability_catalogue_governance`, checks the intermediate state before `20261110210000_add_actor_gateway_principal_guard`, then runs the normal migration command again to complete the full chain. This is necessary because a fresh disposable database has older historical migrations before the five November migrations.
- The intermediate qualifier verifies all five November migration versions are recorded, migration six is absent, supplier classification column exists, storage deletion-pending constraint is relaxed, and the three transitional Capability governance Runtime EXECUTE grants remain.
- No paid infrastructure, new service, database, queue, hosting, package dependency, or external integration was added. This uses only the existing CI PostgreSQL service and existing `pg` dependency.
- Production migration selection remains unchanged; `config/production-migration-batches.json` remains `[]`. No production migration, role, grant, data, Render setting, secret, deployment, restart, or traffic change was performed.
- Branch: `test/qualify-first-five-migration-prefix-20261205`, based on `419a716497a27db3787aae5bee14a369aa1beed1`. Exact-head CI is required before any merge.

- PR #332 CI first run failed only at the new qualifier because the initial count-based cutoff applied the five oldest historical migrations in the empty CI database rather than the intended five November migrations. The cutoff has been corrected to the exact reviewed target version; do not merge until exact-head CI passes.

- The corrected cutoff reached the intended November intermediate state successfully; the second CI attempt exposed only an over-strict text matcher for PostgreSQL's `pg_get_constraintdef` formatting (type casts and parentheses). The catalog output showed the intended `deletion_pending` branch has only `deleted_at IS NULL`, with no `available_at` requirement. Updated the qualifier to match PostgreSQL's actual normalized definition; rerun exact-head CI.

- The third CI attempt reached and passed the intermediate-state assertions, including the storage constraint, but the subsequent full-chain run on that same partially migrated database correctly re-ran the migrator's least-privilege startup assertion and rejected effective relation privileges introduced later in the migration chain. Isolated the intermediate-prefix experiment from the normal full-chain CI database by cloning the empty disposable database within the same existing PostgreSQL service; prefix migration and assertions now run only on the clone, while the unchanged primary disposable database receives the normal single full-chain migration run. This avoids changing migration security checks or requiring additional infrastructure.

- CI attempt 4 found the cloned database did not inherit the explicit database-level CREATE grant to `ghm_schema_owner` (database ACLs are not copied by `CREATE DATABASE ... TEMPLATE`). The migration runner correctly rejected the clone before applying any migration. Added the same narrow CREATE grant on the disposable clone that the existing disposable database setup already uses; no role attributes or production grants changed.

## 2026-12-05 follow-up — existing supplier column provenance and storage audit boundary

### Existing production supplier-column evidence

User-supplied read-only catalog output from the dedicated `ghm_audit_login` session (2026-12-03) records:

- `ghm.business.is_supplier` already exists in production.
- Type: `boolean`; nullable; no default.
- Owning table owner: `ghm_schema_owner`.
- Existing column comment: `Nullable compatibility filter for Connect supplier/contractor discovery. NULL means unresolved; do not infer contractor status.`
- Effective `ghm_runtime` privileges: table/column SELECT and INSERT true; UPDATE false.
- `ghm_audit_login` has no SELECT on `ghm.business`.
- The source migration `20261110010000_add_business_supplier_classification.sql` is still pending in the production migration ledger (the read-only planner previously found the ledger ending at `20261109210000`). Its `ADD COLUMN IF NOT EXISTS is_supplier boolean` is nullable and has no default, consistent with the observed live type/nullability/default. Because the column exists while this migration remains unapplied, the column predates this migration. PostgreSQL catalog metadata does not identify the historical DDL actor or exact creation statement; do not claim provenance beyond that.
- The source migration's `COMMENT ON COLUMN` would replace the existing compatibility comment. Its remaining material effect is to create `ghm.update_business_supplier_classification(bigint,bigint,boolean)` as SECURITY DEFINER and temporarily grant EXECUTE to `ghm_runtime`.

### Required supplier write-path cutover

The source chain makes the temporary write-path state explicit:

1. `20261110010000_add_business_supplier_classification.sql` creates the caller-account-ID RPC and grants Runtime EXECUTE.
2. `20261110260000_gateway_supplier_classification_cutover.sql` introduces `ghm.gateway_update_business_supplier_classification`, grants it to `ghm_actor_gateway`, and revokes Runtime EXECUTE from both the gateway wrapper and legacy RPC.
3. `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql` replaces the wrapper with the short-lived, one-use signed assertion contract for `supplier.classification.update`, retaining gateway-only execution.

Do not apply the first migration as a standalone production step or treat the temporary Runtime grant as the target state. The complete signed Actor Gateway path and its required prerequisites must be qualified in source/disposable PostgreSQL and included in a separately reviewed ordered rollout. No production batch is authorized by this note.

### Storage row-distribution evidence boundary

- User-supplied result from `ghm_audit_login`: direct SELECT and UPDATE privileges on `ghm.storage_object` are both false.
- The checked repository audit file `database/audits/storage-persistence-readonly-audit.sql` reads relation metadata, function ownership/settings/ACLs, Runtime table privileges, and scoped getter presence. It does not expose row distribution.
- No approved read-only aggregate view or function for storage-object status/availability/deletion counts was identified in the source checked for this review. Do not query rows with a different or more privileged identity, add audit grants, or infer counts from the lifecycle constraint.
- Current live constraint evidence remains: `deletion_pending` requires `available_at IS NOT NULL` and `deleted_at IS NULL`; row-level compatibility remains unknown.

### Next read-only evidence required

Use only the existing `ghm_audit_login` session to retrieve the missing `attinhcount`/`attislocal` flags, raw column ACL, effective `ghm_actor_gateway` column/table privileges (if that role exists), and current supplier RPC/wrapper function inventory and ACLs. Catalog inheritance flags do not establish historical DDL provenance. Do not use the Render query connector if it cannot guarantee the approved audit login identity.

No production SQL, migration, role, membership, grant, data, secret, Render setting, deployment, restart, or traffic was changed. The production migration manifest remains exactly `[]`.


## 2026-12-05 follow-up — focused live supplier-column catalog confirmation

User supplied the successful focused read-only catalog query from the existing `ghm_audit_login` psql session for `ghm.business.is_supplier`:

- Column exists and is `boolean`.
- `attnotnull=false`: nullable.
- No column default is recorded.
- `attacl` is NULL (no explicit column-level ACL is recorded).
- Existing comment is exactly: `Nullable compatibility filter for Connect supplier/contractor discovery. NULL means unresolved; do not infer contractor status.`

The query completed and returned one row. This confirms the live column's current nullable/no-default compatibility shape and comment. It does not identify the historical DDL actor or creation statement, and a NULL `attacl` does not by itself describe effective table-level privileges. The earlier wider catalog query disconnected before returning, so `attinhcount`, `attislocal`, and effective role privilege booleans remain unverified by this latest output.

The separately completed role/function inventory showed `ghm_runtime` and `ghm_actor_gateway` both exist with `rolinherit=false`; neither `ghm.update_business_supplier_classification` nor `ghm.gateway_update_business_supplier_classification` exists in the live schema. This is consistent with the pending migration chain. Do not hand-create either function, grant privileges, or apply migration 1 in isolation.

Decision unchanged: preserve existing NULL values as unresolved; do not normalize them to contractor. Keep the signed Actor Gateway supplier wrapper and signed-assertion binding as required cutover dependencies. Production manifest remains exactly `[]`. No production SQL, migration, grant, role, data, secret, Render setting, deployment, restart, or traffic was changed.


## 2026-12-05 follow-up — supplier signed-assertion chain and disposable qualification

Reviewed the complete supplier write-path source chain on current main:

1. `20261110010000_add_business_supplier_classification.sql` adds the nullable/no-default classification shape and the legacy SECURITY DEFINER owner/administrator RPC, initially granted to Runtime as a transitional state.
2. `20261110260000_gateway_supplier_classification_cutover.sql` adds the gateway-only wrapper and revokes Runtime execution from both the wrapper and legacy RPC. This wrapper is an intermediate v1 assertion form.
3. `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql` adds the operation-bound supplier assertion, rejects non-gateway `session_user`, and makes the wrapper gateway-only.
4. `20261111060000_bind_gateway_assertions_to_request_context.sql` replaces the v1 verifier/wrappers with v2 context-bound signatures. The supplier wrapper checks that the signed context exactly matches `businessId` and `isSupplier`, then verifies operation `supplier.classification.update`. It drops the previous wrapper signature and grants only the final context-bound wrapper to `ghm_actor_gateway`.

Confirmed the existing disposable PostgreSQL supplier qualification is already integrated into `.github/workflows/ci.yml` after the full migration chain is applied. The CI step runs `npm run qualify:business-supplier-classification`, which uses distinct Runtime, migrator and Actor Gateway connections and a test-only 32-byte assertion secret. It verifies:
- New business classification remains NULL until explicit owner/admin action.
- Runtime cannot directly execute the legacy supplier RPC or gateway-only wrapper and cannot assume the Actor Gateway role.
- Forged, expired, replayed, wrong-operation, payload-substituted and business-target-substituted assertions are rejected.
- A valid owner assertion can set supplier and contractor values; an ordinary active member is denied; NULL classifications are rejected.
- Test fixtures are removed in a cleanup transaction.

The existing static migration contract is also included in the normal `npm test` command. No duplicate test, migration, qualification script, branch or PR is needed for this chain based on the reviewed source and CI wiring.

Disposition:
- This establishes a source-level ordered cutover and a disposable PostgreSQL qualification path; it does not establish production readiness or authorize applying any part of the chain.
- Do not select migration 1, migration 2, or migration 3 as a standalone production batch. Preserve the ordered chain through the v2 context-bound wrapper and all independent prerequisites.
- Live production has neither supplier RPC installed, as confirmed by the user's read-only function inventory. Existing `is_supplier` values remain NULL/unresolved unless explicitly classified by an authorized owner/admin; do not backfill.
- Production manifest remains exactly `[]`. No production SQL, migration, grant, role, data, secret, Render setting, deployment, restart, or traffic was changed. No new paid infrastructure or external dependency was added.


## 2026-12-05 follow-up — Actor Gateway startup assertion / deployment reconciliation

Read-only Render evidence for existing service `ghm-actor-gateway`:

- Service ID: `srv-dc09scl9el5s73fdgj1g`; existing Free web service in Frankfurt. No new service or infrastructure.- Service tracks repository branch `main`, with `autoDeploy=no` / trigger `off`; deploys must be deliberately initiated.
- Configured build command: `npm ci --include=dev && npm run build`; start command: `npm run start:actor-gateway`; health path `/healthz`.
- Environment key inventory includes `DATABASE_SSL_MODE`, `GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET`, `GHM_ACTOR_GATEWAY_DATABASE_URL`, `GHM_JWT_ES256_KID`, `GHM_JWT_ES256_PUBLIC_KEY_PEM`, and `NODE_ENV`. There is no `GHM_ACTOR_GATEWAY_STARTUP_STAGE` key. Values were not read or changed.
- Latest observed deploy `dep-dc9tr4vlk1mc738et0jg`, commit `426db1c7d844df14af4ac8224d15c3949e084dbc`, built successfully, then the process exited at `database_privileges_assertion` with safe category `database_privileges_rejected`. This does not expose which exact ACL predicate failed. Render events classify it as a non-zero process exit, not an eviction/OOM.
- The running service has not been updated to the staged startup allow-list code.

Existing PR #328 is the relevant existing source fix; do not create a duplicate PR. Exact head `9c081a0b5c1dd021c8a2320fe90749adc6bfff0f` has CI run #5996 successful. However, PR #328 remains draft and is 34 commits behind current main (`01b72c7fabc89f8e0525408ddb3d199dc9e9c0cd`), with GitHub reporting a divergent comparison / non-mergeable state. Its change set overlaps the subsequently expanded CI workflow. Its stale green run is not sufficient to merge or deploy against current main.

PR #328 changes the startup-stage model to support an explicit `pre_campaign_review` allow-list stage, uses that stage in the isolated principal qualification and Worker smoke-test fixture, and tightens exact stage-specific function allow-list assertions. Current main still defaults the startup-stage resolver to `pre_business_capability_create`. A safe reconciliation must transplant only the five reviewed PR changes onto current main while preserving the 25 later CI workflow additions and all intervening migration/handover work; then rerun exact-head CI. Do not overwrite the current CI file with the stale PR branch copy.

No Render environment key was added or changed. No manual database grants, role changes, production SQL/migrations, secret changes, Render config changes, deployment, restart, or traffic change was performed. Because service auto-deploy is disabled, any later deployment must be a deliberate separately confirmed action after the current-main patch is qualified. Production migration manifest remains exactly `[]`. No paid infrastructure or external dependency was introduced.


## 2026-12-05 follow-up — Actor Gateway staged startup ACL fix merged

Supersedes the earlier pending-PR status above.

- Refreshed existing PR #328 against current main without adding a duplicate PR. The final exact head was `e2c224a842fcf912141f49859dcd815e1bbfcb6f`.
- Exact-head GitHub Actions run #6035 completed successfully: `quality` and `web-quality` both passed. The quality job included isolated PostgreSQL migration qualification, bounded fifth-November intermediate-state assertion, primary full migration chain, Actor Gateway principal qualification, local Worker smoke test, supplier classification qualification, and the full test suite.
- PR #328 was marked ready and squash-merged. Merge commit: `ceb717cdcea27a3d90feda6b94c3c849e1d67ca1`.
- Verified current `main` points to that merge commit.
- Verified `config/production-migration-batches.json` remains exactly `[]`.
- The startup stage contract now supports `pre_campaign_review`, `pre_business_capability_create`, and `full`, with exact stage-specific function allow-lists. CI's isolated principal qualification and local Worker smoke fixture use `pre_campaign_review`; production service configuration was not changed.
- Existing Render Actor Gateway service has auto-deploy disabled. This source merge did not deploy, restart, or alter live service traffic. The last observed production startup failure remains `database_privileges_assertion`; this merge does not establish that live ACLs now satisfy the startup assertion.
- No database grants, role attributes, production SQL/migrations, secrets, Render environment/configuration, or service deployment were changed. No new paid infrastructure or external dependency was introduced.
- Next operational decision remains separate: inspect/qualify the live Actor Gateway ACL mismatch using permitted read-only evidence, then consider a deliberate deployment only after the live prerequisite state is verified. Do not weaken the assertion or issue manual grants. Keep production migration manifest empty until the full migration and cutover prerequisites are independently approved.


## 2026-12-05 follow-up — exact Actor Gateway live ACL diagnosis prepared

Rechecked existing Render service after PR #328 merge:

- Service remains on branch `main`, `autoDeploy=no`, and the latest failed deployment still ran source commit `426db1c7d844df14af4ac8224d15c3949e084dbc`, not the newly merged source.
- That deployment built successfully, then emitted only `stage=database_privileges_assertion`, `category=database_privileges_rejected`. It exited non-zero and restarted; no OOM/eviction evidence.
- Render environment key names remain the existing six keys; no `GHM_ACTOR_GATEWAY_STARTUP_STAGE` key exists. Values were not read or changed.
- Current main source `src/actor-gateway/database-privileges.ts` has the exact predicate list and query. The merged fix defaults to `pre_campaign_review`, and CI tests all three explicit stages. This source change cannot affect the old deployed commit until a deliberate deployment.
- No new deployment was triggered.

Next diagnostic is a single read-only catalog query from the existing `ghm_audit_login` psql session, checking effective privileges for `ghm_actor_gateway` and the exact allow-list arrays / unsafe function ACL predicates. The query reads PostgreSQL catalogs only; it does not access application rows, alter grants, or execute migrations. Use its results to identify exact failing predicate(s) before any deployment consideration.

No production SQL writes, migrations, grants, role changes, secret changes, Render environment/configuration changes, deployment, restart, or traffic changes were performed. Production migration manifest remains exactly `[]`. No paid infrastructure or external dependency was added.


## 2026-12-05 follow-up — Actor Gateway live ACL diagnostic result

User supplied the completed read-only catalog diagnostic from the existing `ghm_audit_login` psql session. The first execution lost its connection before returning a row; the reconnect and rerun completed successfully with one row. The query evaluated effective privileges for the named `ghm_actor_gateway` role and read PostgreSQL catalogs only.

Observed values:

- Database CONNECT: true; database CREATE: false.
- Schema `ghm` USAGE: false; schema CREATE: false.
- Direct table/view/foreign-table/sequence privileges: false.
- No functions in schema `ghm` were executable by `ghm_actor_gateway` according to the role-targeted `has_function_privilege` check; the result array was empty.
- No matching gateway/assertion functions were executable by `ghm_runtime`; result array empty.
- No PUBLIC-executable SECURITY DEFINER functions were returned by the diagnostic.
- The exact source predicate for unsafe SECURITY DEFINER functions returned a large non-empty array. It includes functions whose owner is not `ghm_schema_owner` or whose configured search_path is not exactly `pg_catalog, ghm, pg_temp`. This is a direct failure of the merged startup assertion's `unsafe_security_definer_functions.length === 0` requirement.
- The diagnostic's `unsafe_function_defaults=false` checked only explicit grants to non-owner grantees. It did not test the startup SQL's additional requirement that a global function default-ACL entry for `ghm_schema_owner` must exist. Therefore the exact startup `unsafe_function_defaults` result remains unverified.
- `runtime_column_insert_privileges=true` was returned, but the current `assertActorGatewayDatabasePrivileges` implementation records this field without adding it to the startup failure list. Do not treat this value alone as a startup blocker.

Compared with `src/actor-gateway/database-privileges.ts` on main, the diagnostic establishes at least three independent live startup failures for the deployed role:

1. `schema_usage_missing`.
2. `gateway_function_allow_list_mismatch`: the live executable-function array is empty, while the source allow-list for `pre_campaign_review` expects the non-campaign Actor Gateway functions.
3. `unsafe_security_definer_functions`: the live catalog array is non-empty, while startup requires it to be empty.

The source migration `20261110210000_add_actor_gateway_principal_guard.sql` explicitly creates `ghm.assert_actor_gateway(bigint)`, revokes PUBLIC/Runtime execution, and grants schema `USAGE` plus function EXECUTE to `ghm_actor_gateway`. The production migration handover records that this migration is pending and that schema USAGE is intentionally absent until the reviewed migration chain is applied. Do not hand-grant schema USAGE or function privileges as a workaround. Other allow-listed gateway functions and safe SECURITY DEFINER ownership/search_path state depend on the ordered migration chain and cutovers; do not cherry-pick or apply the principal-guard migration alone.

Operational disposition:

- Do not deploy the newly merged Actor Gateway source to the existing Render service yet; the currently observed live database state would still reject startup.
- Do not change Render environment variables, set a startup stage to mask missing functions, weaken the startup assertion, or manually grant privileges.
- Keep `config/production-migration-batches.json` exactly `[]`; no production migration, grant, role change, data change, secret/config change, deployment, restart, or traffic change was performed.
- Next safe source task: map the exact required Actor Gateway function allow-list and SECURITY DEFINER hardening predicates to their ordered pending migration prerequisites, then qualify the complete sequence in disposable PostgreSQL. Any production rollout remains a separately reviewed and explicitly authorized decision.


## 2026-12-05 follow-up — complete Actor Gateway startup prerequisite map

### Governing objective and current source contract
Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`. Product-first direction remains Connect and QuoteFlow on GHM; no speculative infrastructure or duplicate architecture. The current startup contract in `src/actor-gateway/database-privileges.ts` has an exact 40-signature executable allow-list. The default stage is `pre_campaign_review`, which omits only the three campaign/review functions. `pre_business_capability_create` omits only the single Business Capability create signature. `full` requires all 40.

### Source-confirmed function ownership map

| Current startup function family | Source migration / cutover | Functions covered |
|---|---|---|
| Principal schema access | Migration `20261110210000` | Grants `ghm` schema USAGE and installs `assert_actor_gateway(bigint)`; that helper is subsequently revoked from all application roles in `20261112070000`. |
| Capability catalogue/drafts/lifecycle | Migrations `20261110250000`, `20261111020000`, `20261111060000` | `gateway_list_capabilities`, `gateway_create_capability_draft`, `gateway_update_capability_draft`, `gateway_transition_capability_lifecycle`; signed/context-bound overloads replace earlier unsigned overloads. |
| Supplier classification | Migrations `20261110010000`, `20261110260000`, `20261111030000`, `20261111060000` | `gateway_update_business_supplier_classification`; the final signature is request-context-bound. |
| Business profile | Migrations `20261110270000`, `20261111040000`, `20261111060000` | `gateway_update_business_profile`; final request-context-bound signature. |
| Actor identity and registration identity | Migrations `20261110220000`, `20261110230000`, `20261110233000`, `20261111050000`, `20261111060000` | `gateway_get_actor_identity`, `gateway_read_business_registration_identity`, `gateway_update_business_registration_identity`; final request-context-bound signatures. |
| Business Capability evidence and verification | Migration `20261111070000` | `gateway_replace_business_capability_assertions`, `gateway_transition_business_capability_verification`, `gateway_transition_business_capability_evidence`, `gateway_submit_business_capability_evidence`. |
| Saved businesses | Migration `20261111100000` | `gateway_list_saved_businesses`, `gateway_get_saved_business`, `gateway_create_saved_business`, `gateway_delete_saved_business`. |
| Business hours | Migrations `20261111130000`, `20261111140000` | `gateway_replace_business_hours`, `gateway_get_business_hours`. |
| Trust scores | Migrations `20261111150000`, `20261111170000` | `gateway_calculate_business_trust_score`, `gateway_get_trust_score`, `gateway_list_trust_scores`. |
| Business logo | Migration `20261111160000` | `gateway_set_business_logo_object`. |
| Connect business provisioning | Migration `20261112080000` | `gateway_provision_connect_business`. |
| Storage metadata create/read/deletion-pending | Migration `20261112140000` | `gateway_storage_create_pending`, `gateway_storage_get_object`, `gateway_storage_mark_deletion_pending`. |
| Storage provider-confirmed availability/deletion | Migration `20261112150000` | `gateway_storage_mark_available`, `gateway_storage_mark_deleted`; both require a separate provider attestation, and the verifier itself is not executable by the gateway. |
| Campaign and directory-review operations | Manual cutover `database/cutovers/20261112160000_campaign_directory_review_actor_gateway.sql` | `gateway_create_campaign`, `gateway_update_campaign`, `gateway_get_business_directory_review_presentation`. This is not a migration and is not run by the migration planner/runner. It requires `session_user=ghm_migrator` and `current_user=ghm_schema_owner`, and has a paired rollback file. The startup default `pre_campaign_review` deliberately excludes only these three until the cutover and caller readiness are separately proven. |
| Commercial document approval authority | Migrations `20261116170000`, `20261116180000` | `gateway_manage_commercial_document_approval_authority`, `gateway_approve_commercial_document_version`, plus their separate assertion helpers. |
| Commercial payment preparation | Migration `20261116190000` | `gateway_prepare_commercial_payment_with_consent`, plus its separate assertion helper. |
| Business Capability creation | Migrations `20261120010000`, `20261120011000` | `gateway_create_business_capability`; the companion migration extends the signed assertion operation allow-list. This is the one signature omitted by `pre_business_capability_create`. |

### Cross-cutting SECURITY DEFINER prerequisites

The live diagnostic's large `unsafe_security_definer_functions` result is explained by the source sequence that must normalize every privileged function, not by a reason to weaken startup:

1. Migration `20261112050000_revoke_public_default_function_execution.sql` executes `ALTER DEFAULT PRIVILEGES FOR ROLE ghm_schema_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`. The current diagnostic's `unsafe_function_defaults=false` was not a complete check: it checked for explicit unsafe EXECUTE grants but did not assert that the required global default-ACL row exists. The production startup SQL explicitly fails if that global row is absent.
2. Migration `20261112090000_pin_security_definer_search_path.sql` first requires every existing SECURITY DEFINER function in schema `ghm` to already be owned by `ghm_schema_owner`; only after that preflight does it set every such function's search path to exactly `pg_catalog, ghm, pg_temp`. It does not repair incorrect ownership. Its owner preflight must be qualified against the complete disposable migration chain before any production batch is considered.
3. Later gateway migrations that introduce SECURITY DEFINER wrappers either explicitly set the required `pg_temp`-last search path or rely on the earlier normalizer only for functions created before it. Recheck the exact live catalog after the complete ordered chain, not after a partial prefix.

The startup SQL also independently rejects PUBLIC-executable SECURITY DEFINER functions and function EXECUTE grantees other than the owner and `ghm_actor_gateway`. Do not interpret the large unsafe list as permission to bulk-change ownership manually.

### What the live diagnostic establishes

The completed read-only query evaluated named role `ghm_actor_gateway` (not the connected audit login) and returned:
- database CONNECT true; schema `ghm` USAGE false; no direct relation privileges;
- no gateway-executable functions in `ghm`;
- no runtime-executable gateway/assertion functions in `ghm`;
- no PUBLIC-executable SECURITY DEFINER functions in the query's result;
- a non-empty set of SECURITY DEFINER functions failing the owner/search_path predicate;
- `runtime_column_insert_privileges=true`, which is diagnostic context but is not itself a startup failure predicate.

This confirms the service cannot satisfy even its default pre-campaign startup stage against the current live ACL state. The exact missing/unsafe checks must be re-run using the startup SQL itself after a separately approved and fully qualified production migration sequence. Do not use a temporary startup stage to bypass absent functions or ACL requirements.

### Release sequencing / decision

- The strict migration selector remains contiguous and capped at five migrations per batch. The first five pending migrations are unrelated to the Actor Gateway principal/function allow-list; the principal migration is sixth in the reviewed sequence. The later default-ACL and SECURITY DEFINER normalization migrations are additional ordered prerequisites.
- The full 40-function list cannot be established by the first principal migration or a single five-migration batch. The campaign/review trio is a separate manual cutover and must not be mistaken for an automatically applied migration.
- Legacy Runtime callers and all paired manual cutovers must be checked before any legacy grants are revoked. A gateway function's presence in SQL is not proof that its HTTP route is deployed or that its caller is switched.
- Production manifest remains exactly `[]`. No migration, cutover, SQL write, grant/revoke, ownership change, role change, secret/config change, Render deployment/restart, or traffic change was performed. No paid infrastructure was added.

### Next safe qualification task

Use disposable PostgreSQL to run the complete ordered migration chain (within the existing qualification harness) through the latest Actor Gateway function migrations, including the global default-ACL and SECURITY DEFINER normalizer prerequisites. Verify the normalizer's ownership preflight, the exact 40-signature startup SQL for each intended stage, PUBLIC/Runtime/grantee checks, and the separate campaign cutover/rollback rehearsal. Keep all production actions out of this qualification. Then map the actual Connect/Runtime caller readiness and existing cutover gates before proposing any contiguous production batch.


## 2026-12-05 follow-up — qualification harness and remaining live-catalog proof

### Existing disposable qualification path
The repository already has `scripts/qualify-actor-gateway-principal.mjs`, invoked by the CI job after the full ordered migration chain has been applied to disposable PostgreSQL. It verifies distinct Runtime, Actor Gateway and Migrator session identities; Runtime's exact function allow-list; the Actor Gateway's exact 40-function/least-privilege startup contract; and signed actor, identity, registration and commercial-document operations. The CI setup provisions isolated roles and test-only secrets. The same workflow includes a pre-Actor-Gateway migration-prefix qualification through `20261110160000`, then applies the full migration chain. Do not create a duplicate qualification script or rerun unchanged tests just for activity.

The exact-head CI for merged Actor Gateway PR #328 was previously verified passing for `quality` and `web-quality` on source `e2c224a842fcf912141f49859dcd815e1bbfcb6f`. This is disposable/source qualification evidence, not evidence that production has received migrations or that Render is healthy. A subsequent handover-only commit does not change executable source. The workflow-run detail endpoint could not be re-fetched in this session, so no additional job-log assertions are made here.

### Important distinction in the production diagnostic
The first live catalog query was a useful subset, not the exact full startup SQL. In particular:
- it did not test the mandatory global default-ACL row for `ghm_schema_owner` (the startup SQL fails if that row is absent);
- it did not emit `unsafe_function_grantees`;
- its search_path check was aligned to the exact source predicate, but did not separate owner failures from search_path failures in the returned list.
Do not describe the subset query as having fully reproduced every startup check.

### Next single safe action
Run a read-only, role-targeted catalog breakdown in the existing `ghm_audit_login` session. It should report: global `ghm_schema_owner` function-default ACL row existence; any PUBLIC/default EXECUTE grantees; every SECURITY DEFINER function split into wrong-owner and wrong-search_path lists; the exact 40-signature executable gateway list (using `has_function_privilege('ghm_actor_gateway', ...)`); Runtime-executable gateway/assertion functions; and gateway-executable functions with non-owner/non-gateway or grant-option grantees. This will pinpoint whether the large unsafe list is dominated by legacy function ownership, functions created after the normalizer, or both. No application-table reads are needed.

Keep all production operations prohibited at this stage: no migration, manual cutover, GRANT/REVOKE, ownership/default-ACL change, role change, secret/config update, deployment/restart, or traffic change. Manifest remains `[]`.


## 2026-12-05 follow-up — exact Actor Gateway ACL result and reuse of existing qualification

### Live ACL result reconciled to source

The owner supplied the completed retry of the role-targeted read-only catalog query. The first query attempt lost its SSL connection; the retry returned one complete row. The evaluated principal was `ghm_actor_gateway`, not the connected `ghm_audit_login`.

Observed results:
- `gateway_schema_usage=false`; the principal currently has no `USAGE` on schema `ghm`.
- `gateway_executable_functions={}`; none of the expected gateway wrappers is currently executable by the gateway principal.
- The expected source inventory contains 40 signatures. The default `pre_campaign_review` stage still requires the non-campaign set; an empty executable list cannot pass it.
- `missing_global_function_default_acl=true`; the required global function-default ACL entry for `ghm_schema_owner` is absent.
- `security_definers_wrong_owner` is NULL/empty. The current catalog therefore passes the owner-only preflight condition in `20261112090000_pin_security_definer_search_path.sql`.
- `security_definers_wrong_search_path` is non-empty. This is the condition the normalizer migration is designed to repair, after its owner preflight.
- `runtime_executable_gateway_functions`, `unsafe_gateway_function_grantees`, and `public_executable_security_definers` are NULL/empty in this query.
- `runtime_column_insert_privileges` from the earlier diagnostic is informational; the current startup assertion does not fail on that field.

This identifies separate ordered prerequisites, not one missing GRANT: `20261110210000_add_actor_gateway_principal_guard` establishes schema USAGE and the principal assertion helper; the gateway wrapper migrations establish the function allow-list; `20261112050000_revoke_public_default_function_execution` establishes the mandatory global default-ACL row; and `20261112090000_pin_security_definer_search_path` normalizes existing SECURITY DEFINER functions after verifying ownership. Do not apply any of these manually or out of order.

### Existing qualification reused — no duplicate script or CI run

Inspected current-main `src/actor-gateway/database-privileges.ts`, `scripts/qualify-actor-gateway-principal.mjs`, `scripts/qualify-campaign-directory-review-gateway-postgres.mjs`, `.github/workflows/ci.yml`, the normalizer migration, and both campaign cutover artifacts.

The existing CI path already:
1. Applies the complete ordered migration chain to disposable PostgreSQL.
2. Runs the Actor Gateway principal qualification using the `pre_campaign_review` stage and asserts the exact function/relation ACL contract.
3. Runs the campaign/directory-review qualification, which applies the manual campaign cutover, verifies the full 40-function startup contract and Runtime/Gateway ACL split, rehearses the paired rollback inside a transaction, verifies post-rollback restoration, and reapplies the cutover before signed-operation tests.

The campaign cutover is correctly separate from the migration runner: `database/cutovers/20261112160000_campaign_directory_review_actor_gateway.sql`; paired rollback: `database/cutovers/20261112161000_campaign_directory_review_actor_gateway_rollback.sql`. The default startup stage intentionally excludes only those three campaign/review functions until that manual cutover and caller switch are coordinated.

Exact-head CI for merged PR #328 already passed `quality` and `web-quality` on `e2c224a842fcf912141f49859dcd815e1bbfcb6f`. The current main branch at this review is `fcf99a017b66f41bff882b714f42b3d461e03022`; the subsequent change is handover-only. Reuse this evidence; do not repeat unchanged qualification merely to generate another run.

### PR and cutover disposition

- PR #328 is merged; its exact-head qualification remains the relevant source evidence.
- PR #322 is closed unmerged. Its early legacy Runtime revocations are not on main and must not be treated as part of the production migration sequence.
- PR #285 (bounded production migration execution) and PR #286 (Resource API storage metadata ACL cutover-state model) remain open/draft on old bases. Their existence is not approval to populate the production manifest or execute a cutover. Preserve them; do not create overlapping PRs.
- Campaign cutover qualification does not establish that Connect/Runtime production callers are already switched, that storage metadata cutover is operationally ready, or that a production batch is approved.

### Decision and next action

The complete Actor Gateway source dependency map and disposable qualification path already exist. The live diagnostic now confirms the expected pre-migration absence of gateway privileges plus the pending global-default-ACL and search-path-normalization prerequisites. No new migration, test script, PR, branch, or CI run is needed for this finding.

Next work is to reconcile actual Connect and Runtime caller readiness against each separate manual cutover (especially storage metadata and campaign/review), then verify the required backup/restore and contiguous batch review before proposing any production batch. Keep `config/production-migration-batches.json` exactly `[]`.

No production SQL, migration, grant/revoke, ownership/default-ACL change, role, secret, environment variable, Render configuration, deployment, restart, route, or user data was changed. No additional paid infrastructure was created.


## 2026-12-05 follow-up — Resource API / Connect caller path review

### Verified source call path

Reviewed current-main GHM Resource API composition and repositories, Actor Gateway HTTP route registrations, storage router/client, campaign and directory-review repositories, the Connect API proxy and GHM auth client, plus QuoteFlow's current handover.

**Connect web** does not connect to the database or Actor Gateway directly. `api/ghm/[...path].js` forwards authenticated `/api/ghm/api/v1/*` requests to `GHM_INTERNAL_RUNTIME_URL`, preserving the bearer token. The browser client `src/lib/ghmAuth.js` defaults its Resource API base to `https://ghm-internal-runtime.onrender.com`. Therefore Connect cutover depends on a healthy Resource API deployment and its production composition; a frontend deployment or Vercel proxy response alone does not prove Gateway-backed database access.

**Resource API storage metadata** is wired in `src/http/app.ts`:
- Production storage fails startup if `GHM_ACTOR_GATEWAY_URL` is absent.
- Production storage also fails startup if `GHM_STORAGE_PROVIDER_WORKFLOW_ATTESTATION_SECRET` is absent.
- When both are present, `HttpStorageMetadataGatewayClient` is injected into `registerStorageRoutes`; `storageMetadataGatewayRequired` is true in production, so the direct `TransactionalPostgresStorageMetadataStore` fallback cannot be used.
- The client calls the five signed Gateway HTTP operations and signs the separate provider-workflow attestations for provider-confirmed availability/deletion.
- The direct legacy implementation in `src/storage/repository.ts` still calls the five old `ghm.storage_*` functions, but production composition fails closed rather than silently selecting it when the Gateway client is unavailable.

**Campaign and directory-review** are only partially Gateway-backed:
- Resource API composition injects `HttpCampaignDirectoryReviewGatewayClient` into campaign and directory-review repositories when `GHM_ACTOR_GATEWAY_URL` is configured; both are marked required in production.
- Campaign create/update and directory-review presentation read use the Gateway client and require the authenticated actor bearer token.
- Campaign get/list still read the campaign table through the Resource API's direct Runtime transaction. The manual campaign cutover revokes only legacy create/update and directory-review presentation RPCs; it does not revoke those read queries.
- Gateway app source registers the storage metadata endpoints and campaign create/update plus directory-review presentation endpoints. This is source evidence only, not proof the Render process is healthy or its live database has the needed wrappers.

**Connect front-door consequence:** the Connect proxy already routes these API calls through Resource API. There is no Connect-side direct legacy database RPC to edit for these specific cutovers. The decisive caller change is in GHM Resource API production composition and its deployed version.

### Remaining legacy Runtime call paths found

The following current-main repositories still use direct Resource API Runtime database access and are not replaced by the reviewed Gateway path in the inspected composition:
- Saved Business create/read/list/delete: `src/resources/saved-business/repository.ts` calls legacy `ghm.create_saved_business` / `ghm.delete_saved_business` and directly reads the table. The app constructs `PostgresSavedBusinessRepository()`; the separate Gateway client is injected into the saved-business service/router path only if the matching route integration explicitly uses it. This requires route-level confirmation before any saved-business cutover.
- Business hours: `src/resources/business-hours/repository.ts` directly reads and writes the business-hours table and `ghm.replace_business_hours`. A Gateway client is constructed in app composition, but the shown default repository constructor does not accept it. Do not infer the old Runtime caller has been removed merely because a Gateway client exists.
- Trust score: `src/resources/trust-score/repository.ts` directly reads and invokes `ghm.calculate_business_trust_score`; a Gateway client is constructed, but the shown default repository is not Gateway-injected.
- Capability governance, registration identity, business capability evidence, business logo, supplier classification, profile update and other operations have separate Gateway clients/route wiring and must be reviewed per route and per cutover; do not group them under a generic “Gateway integrated” status.

### Product-specific distinction

QuoteFlow's checked-in `HANDOVER.md` still records its GHM auth feature flag default-off and explicitly says production authentication has not been cut over. Its GHM-native branch handover is not proof of current production callers or storage migration readiness. QuoteFlow's business data remains local; do not make its local customer/catalogue/invoice/quote data dependent on these GHM database cutovers.

### Readiness conclusion

Source review confirms the storage and campaign/review Resource API integration paths exist and fail closed in production when their Gateway requirements are missing. It does **not** prove the current Render Resource API deployment has the required environment, the current Gateway deployment is healthy, or any production request has traversed the Gateway. Existing handover evidence says the Resource API production startup was blocked by missing `GHM_ACTOR_GATEWAY_URL`, while the Actor Gateway itself is not yet healthy. These are hard deployment/qualification gates, not a reason to modify Connect or manually grant database privileges.

The saved-business, business-hours and trust-score repositories still expose direct Runtime paths in the inspected source and are not eligible for their corresponding legacy grant revocations until their real route/service wiring is replaced and qualified. The business-hours/trust-score Gateway clients being instantiated is not sufficient evidence of repository integration.

### Next single action

Continue the route-by-route source reconciliation for capability governance, registration identity, business capability evidence, business profile, supplier classification, saved business, business hours and trust score. For each, establish the exact caller path, whether production composition requires the Gateway, and whether the cutover has a tested paired rollback. Do not start production migration or manual cutover planning from source presence alone.

No source code, app configuration, database state, production environment, deployment, traffic, or local QuoteFlow data was changed by this review. The production migration manifest remains `[]`. No new PR, branch, CI run or paid infrastructure was created.

## 2026-12-05 follow-up — route-level Gateway caller reconciliation (correction to prior preliminary note)

Reviewed current-main Resource API composition and route handlers against the Actor Gateway app/server registrations. This supersedes the earlier preliminary statement that saved-business, business-hours and trust-score remained direct Runtime paths for all production requests. Their repository fallback implementations still exist, but the production HTTP routes select Gateway clients and fail closed when the client is unavailable.

### Confirmed production Gateway route selection

In `src/http/app.ts`, production sets the following `gatewayRequired` flags, and the registered route handlers select the Gateway client before calling their legacy service/repository. If no client exists, the handler returns 503 rather than falling through to Runtime:
- Saved Business: `savedBusinessGatewayRequired = config.isProduction || ...`; list/get/create/delete route handlers use `HttpSavedBusinessGatewayClient` and return 503 when unavailable.
- Business hours: `businessHoursGatewayRequired = config.isProduction || ...`; authenticated list/replace routes use `HttpBusinessHoursGatewayClient` and fail closed.
- Trust score: `trustScoreGatewayRequired = config.isProduction || ...`; authenticated list/get/calculate routes use `HttpTrustScoreGatewayClient` and fail closed. Public trust-score routes intentionally remain public Resource API repository reads; this is not the protected legacy Runtime RPC cutover.
- Business capability and capability evidence: the same `HttpCapabilityMutationGatewayClient` is passed to both route registrars with `capabilityMutationGatewayRequired = config.isProduction || ...`; create/replace/verify and evidence submit/review route operations choose Gateway and fail closed.
- Business registration identity: `registerBusinessRegistrationIdentityRoutes` receives the Gateway client and `config.isProduction || ...`; protected read/update routes select Gateway and fail closed.
- Campaign create/update and directory-review presentation: Gateway client plus production-required flag are injected; campaign get/list remain direct Resource API table reads.
- Storage metadata: production storage startup requires Actor Gateway URL and provider-workflow attestation secret; storage router is configured with Gateway metadata store factory and Gateway-required flag.
- Business profile update and supplier-classification update: the Resource API route handlers call their respective Gateway clients; if the client is absent they return 503. These operations are not routed through the old direct repository mutation path. After a successful Gateway mutation, the Resource API reads the managed business presentation through its existing Resource API service.
- The Actor Gateway server constructs PostgreSQL readers for saved business, business hours, trust score, business profile, supplier classification, registration identity, capability governance/mutations, storage metadata and campaign/directory-review. The Actor Gateway app registers the corresponding routes.

The above is source-level wiring only. It does not prove that the deployed Resource API has the correct `GHM_ACTOR_GATEWAY_URL`, that Actor Gateway is healthy, or that production traffic currently succeeds. Existing production startup evidence still records the Resource API failing closed because `GHM_ACTOR_GATEWAY_URL` was absent, and Actor Gateway startup still fails its live database privilege assertion.

### Important exception: capability catalogue governance

`HttpCapabilityGovernanceGatewayClient` is constructed when `config.actorGatewayUrl` exists and passed to `registerCapabilityCatalogueRoutes`, but unlike the mutation, registration-identity, saved-business, hours and trust-score routes, the current composition does not pass an explicit production-required flag to that router. Its fallback behavior must be inspected and corrected/qualified before revoking any Runtime capability-governance access. Do not equate client construction with a mandatory production Gateway route.

### Reconciled cutover disposition

- **Source Gateway route present and production fail-closed:** storage metadata, campaign create/update, directory-review presentation, business capability mutation/evidence, registration identity, supplier classification, business profile update, saved business, business hours, authenticated trust-score operations.
- **Mixed access remains by design or requires explicit caller confirmation:** campaign get/list direct Resource API reads; public trust-score routes direct public read path; managed business profile response reads via Resource API; Connect front door proxies to Resource API rather than calling database/Gateway directly.
- **Not yet demonstrated as mandatory Gateway in production:** capability catalogue governance (production-required flag absent in current composition).
- **Not evidence of production readiness:** route wiring alone; live service env/deploy health, exact Gateway DB privilege contract, migration/cutover completion, and successful authenticated request traces remain unverified.

### Next action

Review capability catalogue governance route fallback and the exact Runtime revoke migrations against all current route handlers, then map each manual cutover to a production-required caller plus its rollback and smoke-test evidence. Do not change source or revoke any privileges until that mapping is complete. Keep production manifest `[]`.

No application code, database state, grants/revokes, environment variables, deployments, or traffic were changed in this review. No new PR, branch, CI run or paid infrastructure was created.


## 2026-12-05 follow-up — capability catalogue governance caller review (gap closed by existing fail-closed behavior)

The prior note identified a possible missing production-required flag on `registerCapabilityCatalogueRoutes`. Exact route and test inspection shows that this is **not a production fallback gap** and does not require a source change.

### Actual route behavior

- `src/http/app.ts` constructs `HttpCapabilityGovernanceGatewayClient` when `GHM_ACTOR_GATEWAY_URL` is configured and passes it to `registerCapabilityCatalogueRoutes`.
- `src/http/capability-catalogue-router.ts` has no legacy service fallback for the four admin governance endpoints. Each of `GET /api/v1/admin/capabilities`, draft create, draft update, and lifecycle transition explicitly returns HTTP 503 when the Gateway client is absent. When present, each operation requires the bearer token and calls the Gateway client.
- The same router's separate `GET /api/v1/capabilities` is the ordinary selectable capability catalogue read for business capability discovery. It calls `listSelectableCapabilities`; it is not one of the four privileged governance RPCs revoked by the Runtime capability-governance cutover. Do not conflate these two API surfaces.
- `src/http/capability-catalogue-router.test.ts` explicitly tests that all four admin endpoints return 503 when the Gateway is absent and that the legacy `CapabilityService` is never called. This is direct route-level fail-closed evidence.

### Cutover migration and qualification boundary

`20261117020000_revoke_runtime_capability_governance.sql` preflights the signed assertion verifier plus all four signed Gateway operations; checks each is SECURITY DEFINER, owned by `ghm_schema_owner`, pinned to `search_path=pg_catalog, ghm, pg_temp`; checks Gateway EXECUTE exists and Runtime EXECUTE does not; then revokes the three legacy caller-supplied-account-ID governance functions from PUBLIC, Runtime and Gateway. Its postcondition checks there are no remaining Runtime/Gateway or unexpected direct grantees on the legacy functions.

The current Actor Gateway startup allow-list includes the signed capability governance wrappers. The existing migration contract test checks the exact hardened search_path/owner/SECURITY DEFINER and Gateway-versus-Runtime preconditions. The router test verifies missing-Gateway fail-closed behavior. The migration itself documents the remaining operational gate: do not execute until the dedicated Actor Gateway passes startup identity/ACL checks and authenticated capability list/create/update/transition end-to-end tests.

These are different qualification layers: static migration contract and route fail-closed tests do not establish live production startup or authenticated end-to-end behavior. Current production Actor Gateway still fails its database privilege assertion; therefore the manual cutover migration is not approved to execute.

### Corrected status

Capability Catalogue Governance is **source-integrated and fail-closed in production routes**; no explicit `gatewayRequired` boolean is necessary because all four privileged handlers unconditionally return 503 when the client is absent. The earlier statement that this was a caller-readiness gap is withdrawn. No code change, PR, or additional CI run is warranted.

Next: continue reconciling remaining manual Runtime revocation migrations and their route-level fail-closed behavior, then map the required end-to-end gates and paired rollback. Keep the production manifest `[]`. No production state, grants/revokes, deployment, environment, route, or paid infrastructure changed.


## 2026-12-05 follow-up — manual Runtime cutover inventory and rollback readiness

Reviewed the current-main manual cutover SQL files, the signed Business Profile migration guard, the Resource API route handlers, and the current Actor Gateway route/client wiring. This is a source and repository-artifact review only.

### Manual cutover inventory

The following manual files are explicitly excluded from the automatic migration chain and require a coordinated deployed/qualified Gateway caller, verified role model, and/or fresh independently verified production backup as stated in each file:

- `20261111010000_revoke_legacy_capability_governance_runtime.sql`: revokes three legacy admin capability governance RPCs. The four admin routes are Gateway-only and return 503 if the client is absent. The selectable capability catalogue read is a separate Resource API read path and is not one of the revoked admin RPCs.
- `20261111020000_revoke_legacy_registration_identity_runtime.sql`: revokes legacy registration identity read and write RPCs. Both protected Resource API routes select the Gateway client and fail closed in production when it is absent.
- `20261111030000_revoke_legacy_business_capability_runtime_mutations.sql`: revokes evidence INSERT/table/sequence access and legacy capability assertion/evidence transition functions. Mutation/evidence submission and review handlers use Gateway in production; evidence listing and business capability reads remain Resource API read paths and are not revoked by this file.
- `20261111110000_revoke_legacy_saved_business_runtime.sql`: revokes direct saved-business table/sequence and legacy create/delete RPC access. The Resource API route handlers select Gateway and fail closed in production.
- `20261111130000_revoke_legacy_business_hours_runtime.sql`: revokes legacy replace RPC, table SELECT and sequence access. Protected routes use the Gateway client and fail closed in production.
- `20261111150000_revoke_legacy_trust_score_runtime.sql`: revokes legacy calculate RPC, table SELECT and sequence access. Authenticated protected routes use Gateway; public trust-score reads are a distinct public Resource API route and must be checked against the exact revoked table/function access before this cutover can be considered safe.
- `20261111160000_revoke_legacy_business_logo_runtime.sql`: revokes the legacy logo mutation RPC. Gateway client/route source exists, but its complete Resource API route and product caller evidence must be confirmed before considering execution.
- `20261120012000_revoke_legacy_business_capability_runtime_create.sql`: revokes direct table/column INSERT and sequence access after signed Gateway create route qualification and role/backup gates.
- Campaign/review manual cutover `20261112160000_campaign_directory_review_actor_gateway.sql` revokes legacy campaign create/update and directory-review presentation RPCs; campaign get/list remain direct Resource API table reads. Its paired rollback is `20261112161000_campaign_directory_review_actor_gateway_rollback.sql`.
- Storage metadata manual cutover `20261116010000_revoke_legacy_storage_metadata_runtime.sql` has an explicit, preflighted paired restore `20261116010000_restore_legacy_storage_metadata_runtime.sql`.

### Ordered migration versus manual cutover distinction

Business Profile is a different case: `20261111041000_revoke_business_profile_runtime_after_signed_cutover.sql` is in the automatic migration chain. It checks that the signed Gateway replacement exists and that `ghm_actor_gateway` can execute it before revoking Runtime access to the legacy profile update function. It is not one of the separate manual cutover files and has no paired migration rollback in the current tree. Its deployment and migration-batch prerequisites must therefore be satisfied before that migration is included in any proposed production batch.

### Rollback readiness

Repository inventory finds explicit paired rollback scripts for storage metadata and campaign/review only among the manual product cutovers reviewed above. The capability governance, registration identity, business capability mutations/create, saved business, business hours, trust score, and business logo cutover files have no paired rollback SQL artifact in the current `database/cutovers/` tree.

Do not invent or run ad-hoc compensating GRANT statements. Before any one of those manual cutovers is proposed, its rollback/forward-recovery procedure must be deliberately designed, reviewed, and qualified against the exact revoked ACLs and route traffic state. That work should be done as one focused, necessary change—not by opening speculative PRs for every domain.

### Important safety and scope findings

- The manual cutover SQL is not approved for production execution merely because a Resource API route fails closed.
- The live Actor Gateway still fails its production database privilege assertion; end-to-end route qualification cannot pass until that is resolved.
- Current Render Resource API startup evidence still records missing `GHM_ACTOR_GATEWAY_URL`; do not assume the Gateway client is configured in the deployed process because source supports it.
- The current production manifest remains exactly `[]`; no production migration, manual cutover, grant/revoke, role change, service environment update, deployment, restart, or traffic switch was performed.
- Public trust-score reads and other read-only paths need to be compared with exact table/function ACLs; mutation-only Gateway coverage is not proof that all reads survive a table-level revoke.
- No new PR, branch, test harness, CI run, or paid infrastructure was created.

### Next single action

Continue with exact per-route ACL dependency reconciliation for the remaining potentially affected read surfaces (especially public trust-score, business-capability evidence, and business logo), and verify the corresponding Actor Gateway routes and Resource API integration tests. Then produce one consolidated, ordered cutover readiness table with explicit rollback status. Keep the production manifest `[]`.


## 2026-12-05 follow-up — exact Trust Score, Evidence and Business Logo ACL dependency check

### Trust Score: public reads survive the table SELECT revoke by design

Compared `src/resources/trust-score/repository.ts`, `src/http/trust-score-router.ts`, `src/http/trust-score-router.test.ts`, Actor Gateway reader/routes, the signed read-projection migration, and manual cutover `20261111150000_revoke_legacy_trust_score_runtime.sql`.

- Public endpoints `GET /api/v1/public/trust-scores` and `GET /api/v1/public/trust-scores/:businessId` call `ghm.list_public_trust_scores(text)` and `ghm.get_public_trust_score(bigint)`, respectively—not direct table SELECT. Migration `20261111170000_add_trust_score_read_projections.sql` defines both as SECURITY DEFINER, owned by `ghm_schema_owner`, pinned to `search_path=pg_catalog,ghm`, and grants EXECUTE to `ghm_runtime`. Therefore revoking Runtime SELECT on `ghm.trust_score` does not remove the intended public projection path.
- Authenticated Resource API list/get/calculate routes choose the Gateway client and fail closed when production requires it. The Actor Gateway uses signed `gateway_list_trust_scores`, `gateway_get_trust_score`, and `gateway_calculate_business_trust_score` wrappers. The first two are added by the read-projection migration; all are owner-pinned SECURITY DEFINER functions, and the signed reader uses request-bound assertions.
- Existing HTTP tests cover public unauthenticated reads, Gateway member reads, and fail-closed behavior when the Gateway is required but unavailable.
- The manual cutover revokes Runtime EXECUTE on the legacy calculation RPC, Runtime SELECT on the trust_score table, and sequence access. The public SECURITY DEFINER projections remain an explicit permitted interface. Source-level dependency reconciliation is therefore **satisfied**, but production cutover remains blocked on live Gateway health, deployed Resource API, authenticated end-to-end smoke, verified role identities and fresh independently verified backup.

### Business Capability Evidence: read access is intentionally retained

Compared `src/http/business-capability-evidence-router.ts`, its tests, `src/resources/business-capability-evidence/repository.ts`, the table-creation migration and manual mutation cutover `20261111030000_revoke_legacy_business_capability_runtime_mutations.sql`.

- Evidence submit and admin review use the signed Gateway client in production and fail closed if it is unavailable. Existing tests verify signed bearer forwarding and 503 behavior when the Gateway is required but absent.
- Admin pending/verified evidence list and business-scoped evidence list still use the Resource API service/repository and direct SELECT joins over `business_capability_evidence`, `business_capability`, `business` and `capability`.
- The manual cutover revokes INSERT (including column INSERT), sequence usage/select, and the legacy replace/transition RPCs; it does **not** revoke SELECT. The initial table migration explicitly grants Runtime SELECT. Therefore the read paths are not broken by this exact cutover. Do not expand the revocation to SELECT without a separately designed read Gateway and caller cutover.
- Source-level dependency reconciliation is **satisfied for the exact current SQL**, subject to the common live deployment, identity, backup and authenticated end-to-end gates.

### Business Logo: mutation is Gateway-backed; public presentation is separate

Compared `src/http/storage-router.ts`, `src/http/app.ts`, `src/http/business-logo-gateway-client.ts`, Actor Gateway `business-logo-reader` and route, and migrations `20261111160000_add_signed_business_logo_gateway.sql` and `20261106090000_business_logo_storage_binding.sql`.

- Production composition sets `businessLogoGatewayRequired = config.isProduction || ...`; the PUT and DELETE logo handlers use the Gateway client and fail closed if it is unavailable. The signed Actor Gateway reader invokes `ghm.gateway_set_business_logo_object`; the manual cutover revokes only Runtime EXECUTE on the legacy `ghm.set_business_logo_object`.
- Public logo presentation uses the separate `ghm.storage_get_public_business_logo` SECURITY DEFINER projection (and storage metadata path); the logo-binding cutover does not revoke it. Do not conflate the binding mutation cutover with the storage metadata cutover.
- Existing Actor Gateway reader tests verify signed operation/context and rollback on assertion rejection. The exact SQL dependency is **source-reconciled**; production deployment and end-to-end logo update/delete/public-fetch smoke tests remain required.

### Consolidated conclusion for these three domains

The prior read-surface concern is resolved for the exact existing cutover SQL:
- Trust Score public reads: retained through Runtime-executable SECURITY DEFINER projections.
- Business Capability Evidence reads: retained because the cutover revokes mutations only, not SELECT.
- Business Logo public presentation: retained through its separate public projection/storage metadata path.

No extra code or migration is justified by these findings. The production cutover gates remain unchanged: live Actor Gateway privilege assertion must pass; Resource API and Gateway must be deployed at qualified commits with required environment; authenticated and public smoke tests must pass; actual database role identities and ACLs must be verified; a fresh independently verified backup and rollback/forward-recovery plan must exist. For manual cutovers without paired rollback SQL, recovery remains a required pre-execution artifact. Keep `config/production-migration-batches.json` exactly `[]`.

No source, tests, PRs, branches, CI runs, database state, grants/revokes, secrets, environment, deployment, restart, route or paid infrastructure were changed by this review.


## 2026-12-05 follow-up — consolidated production cutover readiness register

Register reconciled against current main 01b3848f47663abded91b654fb33352ddee47678, the full database/cutovers inventory, the reviewed route/ACL source notes above, current open PR metadata, and config/production-migration-batches.json. This is a readiness register, not an execution authorization or a declaration that the full migration chain is ready.

### Global gates — all required before any production cutover

| Gate | Current evidence | Status |
|---|---|---|
| Actor Gateway deployed source | PR #328 merged; current main includes staged assertion allow-lists | Source qualified |
| Actor Gateway live startup | Latest observed Render deployment still fails at database privilege assertion on old source; latest live DB diagnostic shows missing gateway schema USAGE/functions and default-ACL/search-path prerequisites | BLOCKED |
| Resource API production | Existing Render evidence records startup blocked because GHM_ACTOR_GATEWAY_URL was missing; current live deployment/env not re-proven | BLOCKED / unverified |
| Runtime-to-Gateway caller wiring | Source route-by-route review completed for the domains in this register; production route fail-closed behavior exists for protected operations | Source only || End-to-end authenticated/public smoke | Cannot be completed against a healthy production Gateway/Resource API pair yet | BLOCKED |
| Production role identity and exact ACL | Role-targeted read-only diagnostic performed for Actor Gateway; required live state is not yet established | BLOCKED |
| Fresh independent backup and restore evidence | Must be checked immediately before any batch/cutover; no new backup evidence in this register | NOT RECONFIRMED || Manual rollback/forward recovery | Only cutovers with explicit paired files are marked paired below; others need an approved, rehearsed recovery plan | PARTIAL |
| Production batch authorization | config/production-migration-batches.json is exactly []; no batch is authorized | CLOSED / EMPTY |

### Dependency order (gates, not a proposed SQL execution sequence)

1. Repair and qualify live service prerequisites: reconcile the live Actor Gateway privilege assertion against exact current-main predicates; do not bypass it with manual grants. Verify the dedicated Gateway role, schema/function ACLs, default ACL, SECURITY DEFINER owner/search_path, and startup stage. Separately verify the existing Resource API service's required Gateway URL and provider-workflow attestation secret only after consulting its handover and with explicit authorization for environment changes.
2. Deploy only after the live ACL diagnosis is resolved: deploy the existing Actor Gateway service from qualified current main; verify health and authenticated signed operations. Verify Resource API startup against that healthy Gateway and its existing environment. No new service or paid tier.
3. Prove callers and data paths: run existing route-level and disposable PostgreSQL qualifications, then production-safe authenticated/public smoke tests for each domain. Verify public projection paths and read ACLs remain intact. Source wiring alone is insufficient.
4. Backup and recovery gate: obtain a fresh independent production backup and verify restore/recovery evidence. For every manual revoke without a paired script, approve and rehearse a precise rollback/forward-recovery plan against exact ACLs before the cutover can be considered.
5. Only then consider a bounded automatic migration prefix: reconcile the complete pending migration ledger, exact next contiguous prefix, prerequisites and rollback behavior. PR #285 is a draft proposal, not authorization. Keep the manifest empty until the user explicitly authorizes a specific batch.
6. Manual product cutovers remain separate: do not combine them implicitly with automatic migrations. Each requires separate caller/ACL/backup/recovery approval and an explicit user decision.

### Product cutover register

| Domain / artifact | Runtime caller and exact ACL effect | Source / read-path reconciliation | Recovery artifact | Current disposition |
|---|---|---|---|---|
| Capability catalogue governance — 20261111010000_revoke_legacy_capability_governance_runtime.sql | Revokes three legacy admin governance RPCs; selectable catalogue read is separate | Four admin endpoints use Gateway and return 503 without it; route test verifies fail-closed | No paired manual rollback found | HOLD — live Gateway gate; recovery plan required |
| Registration identity — 20261111020000_revoke_legacy_registration_identity_runtime.sql | Revokes legacy identity read/write RPCs | Protected routes select Gateway and fail closed | No paired manual rollback found | HOLD — live Gateway gate; recovery plan required |
| Business capability mutations/evidence — 20261111030000_revoke_legacy_business_capability_runtime_mutations.sql | Revokes evidence INSERT/sequence and legacy mutation RPCs; does not revoke SELECT | Submit/review use Gateway; evidence reads remain Resource API SELECT | No paired manual rollback found | HOLD — recovery plan required; preserve read grants |
| Saved Business — 20261111110000_revoke_legacy_saved_business_runtime.sql | Revokes Runtime table/sequence and legacy create/delete access | Protected routes use Gateway and fail closed | No paired manual rollback found | HOLD — recovery plan required |
| Business Hours — 20261111130000_revoke_legacy_business_hours_runtime.sql | Revokes legacy replace function, table SELECT and sequence access | Protected routes use Gateway and fail closed | No paired manual rollback found | HOLD — confirm no other read caller; recovery plan required |
| Trust Score — 20261111150000_revoke_legacy_trust_score_runtime.sql | Revokes legacy calculate function, Runtime table SELECT and sequence | Authenticated routes use Gateway; public endpoints use retained Runtime-executable SECURITY DEFINER projections | No paired manual rollback found | HOLD — source dependencies reconciled; recovery plan required |
| Business Logo — 20261111160000_revoke_legacy_business_logo_runtime.sql | Revokes legacy logo mutation RPC only | PUT/DELETE use Gateway; public logo lookup is separate retained projection/storage path | No paired manual rollback found | HOLD — recovery plan required |
| Business capability create — 20261120012000_revoke_legacy_business_capability_runtime_create.sql | Revokes direct Runtime INSERT/column INSERT and sequence access | Signed Gateway create path exists and is production-required | No paired manual rollback found | HOLD — verify create end-to-end; recovery plan required |
| Campaign / directory review — 20261112160000_campaign_directory_review_actor_gateway.sql | Revokes legacy campaign create/update and directory-review presentation RPCs; campaign get/list remain Resource API reads | Gateway mutations/presentation integrated; source only until live E2E | Paired 20261112161000_campaign_directory_review_actor_gateway_rollback.sql | HOLD — paired artifact exists; live gates still block |
| Storage metadata — 20261116010000_revoke_legacy_storage_metadata_runtime.sql | Revokes five legacy metadata functions; separate public business-logo lookup retained | Resource API production requires Gateway URL and provider-workflow attestation; fail-closed composition | Paired 20261116010000_restore_legacy_storage_metadata_runtime.sql; PR #286 separately proposes startup ACL stage-model update | HOLD — startup ACL model must be reconciled/qualified; PR #286 remains draft |
| Business Profile — automatic migration 20261111041000_revoke_business_profile_runtime_after_signed_cutover.sql | Guarded migration revokes Runtime EXECUTE on legacy profile update after signed Gateway replacement preflight | Update uses Gateway; presentation response still reads through Resource API | No paired manual script; automatic migration transaction/forward recovery must be reviewed | HOLD — include only in reviewed automatic prefix after preflight/live gates |
| Supplier classification — automatic 20261110260000_gateway_supplier_classification_cutover.sql plus signed binding migrations | Replaces legacy Runtime update path with signed Gateway operation | Resource API mutation uses Gateway; nullable NULL means unresolved | No separate manual rollback artifact identified | HOLD — source/CI qualification exists; do not backfill NULL |
| Auth Issuer privilege cutover — 20261112010000_authentication_issuer_privilege_cutover.sql | Dedicated Auth Issuer principal/privilege boundary | Separate service; issuer startup previously failed its own privilege assertion | Paired 20261112020000_authentication_issuer_privilege_rollback.sql | HOLD — issuer must be healthy and exact role/ACL verified |
| Auth Issuer enablement / Runtime auth retirement — 20261201010000, 20261201020000 | Enables issuer and retires Runtime auth paths | QuoteFlow handover still records production GHM auth default-off | Paired 20261201030000 and 20261201040000 rollback scripts | HOLD — separate QuoteFlow/issuer E2E and coordinated enablement required |

### Existing PR and branch disposition

Current open PR snapshot:
- #285 bounded production migration execution: open/draft, stale base relative to current main, mergeable=false. Proposes explicit contiguous batch prefix and max five migrations. Not authorization; its diff includes proposed manifest inventory while current main manifest remains []. Do not merge or populate the manifest as part of this register.
- #286 storage metadata runtime ACL cutover-state model: open/draft, stale base, mergeable=false. Models future five-function revoked state and retains public-logo lookup; not a cutover or grant revocation. Reconcile against current main and exact-head CI only when live storage ACL model is next actionable.
- #327 Runtime safe startup-stage diagnostics: open/draft, stale base, mergeable=false; diagnostic-only. Do not merge/deploy just to create activity; revisit only if a safe Runtime startup stage is needed to diagnose the live Resource API.
- #243 supplier classification, #233 PayFast date determinism, and #201 QuoteFlow legal acceptance remain open/draft; not part of this production cutover authorization.
- No new PR or branch is required to record this register.

### Decision

No product cutover is currently production-ready. The next concrete blocker is the existing Actor Gateway live privilege assertion, followed by the existing Resource API missing Gateway URL/configuration and service qualification. Do not spend time designing rollback SQL or batching product revocations before those service prerequisites can be proven, but retain rollback requirements as hard gates.

Current main commit for this register: 01b3848f47663abded91b654fb33352ddee47678. Production migration manifest remains exactly []. No production SQL, migrations, grants/revokes, role/ownership/default-ACL changes, secrets, environment variables, Render configuration, deployments, restarts, traffic switches, or user data were changed. No new paid infrastructure was created.


## 2026-12-05 follow-up — fresh read-only production catalog diagnosis after PR #328

Rechecked the existing Render service, latest deployment/logs, current-main Actor Gateway assertion source, and the live `ghm_db` PostgreSQL catalogs using Render's read-only query interface. No production state was changed.

### Live service / deploy facts

- Existing service `ghm-actor-gateway` remains Free, Frankfurt, branch `main`, auto-deploy disabled; no new infrastructure.
- Latest observed deployment remains failed `dep-dc9tr4vlk1mc738et0jg`, commit `426db1c7d844df14af4ac8224d15c3949e084dbc`, which predates PR #328's merged startup-stage allow-list change.
- Logs at 2026-12-05 09:47:34Z show `actor_gateway_startup_failed`, stage `database_privileges_assertion`, category `database_privileges_rejected`; build succeeded and the process exited non-zero. This is not a build failure or an eviction.
- Current service environment key names are `DATABASE_SSL_MODE`, `GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET`, `GHM_ACTOR_GATEWAY_DATABASE_URL`, `GHM_JWT_ES256_KID`, `GHM_JWT_ES256_PUBLIC_KEY_PEM`, `NODE_ENV`. No `GHM_ACTOR_GATEWAY_STARTUP_STAGE` key is present; current source defaults to `pre_campaign_review`. No values were read or changed.

### Fresh live catalog results (target role = ghm_actor_gateway)

The read-only catalog checks used `has_*_privilege('ghm_actor_gateway', ...)` and inspected `pg_roles`, `pg_auth_members`, `pg_namespace`, `pg_proc`, and `pg_default_acl`. They did not execute application functions or write data.

- The role exists and has `rolcanlogin=true`, `rolinherit=false`, `rolsuper=false`, `rolcreatedb=false`, `rolcreaterole=false`, `rolreplication=false`, `rolbypassrls=false`.
- Its role-membership shape passes the source membership predicate: it has no memberships in other roles; `ghm_db_user` is its only member, with `admin_option=true`, `inherit_option=false`, `set_option=false`.
- Database CONNECT is true and database CREATE is false.
- **Schema USAGE on `ghm` is false**; schema CREATE is false. The live schema ACL lists `ghm_schema_owner` (USAGE/CREATE), `ghm_runtime` (USAGE), `ghm_payment_provider` (USAGE), and `ghm_auditor` (USAGE), but not `ghm_actor_gateway`.
- **No functions named `gateway_*` or `assert_actor_gateway*` currently exist in the live `ghm` schema.** The targeted catalog query returned zero rows. Consequently the live role's executable function allow-list is empty, versus the current source expected list (38 functions at default `pre_campaign_review` stage after excluding the three campaign/review functions and capability-create function).
- `ghm_actor_gateway` has no direct table, view, materialized-view, foreign-table, or sequence privileges in `ghm`; this particular least-privilege predicate passes.
- The current `ghm_runtime` role still has column INSERT privilege on at least one `ghm` table; `runtime_column_insert_privileges=true`. This is a separate global startup predicate and must be reconciled against the exact source expectation and migration state.
- No function default-ACL row exists for `ghm_schema_owner` at the global scope. A schema-scoped default ACL row exists for sequences only. The current startup predicate therefore reports `unsafe_function_defaults=true`.
- The broad SECURITY DEFINER inventory reports multiple existing functions whose owner/search_path do not match the exact required `ghm_schema_owner` + `search_path=pg_catalog, ghm, pg_temp` predicate. Examples include legacy auth functions pinned to `search_path=pg_catalog, ghm` or `search_path=ghm, pg_temp`. The current assertion checks all SECURITY DEFINER functions in `ghm`, not only Gateway wrappers, so this is an additional startup blocker requiring deliberate scope/hardening review.
- No PUBLIC-executable SECURITY DEFINER functions were reported; no unsafe grantees were reported among the currently executable Gateway function set (which is empty).

### Root cause narrowed

This is not just a bad Render start command or missing optional stage variable. The production database currently lacks the Gateway schema USAGE grant and the Gateway wrapper functions/EXECUTE grants required by the service's current code. The role exists, but the corresponding Gateway SQL objects are absent from the live schema. The production migration ledger must now be reconciled to determine exactly which prerequisite migrations are unapplied versus whether any migration/cutover was intentionally deferred.

The live read-only query interface connects with the app principal and cannot SELECT `ghm.ghm_schema_migrations` (permission denied). It did confirm the ledger table columns through PostgreSQL catalogs: `version`, `name`, `checksum`, `applied_at`. The dedicated `ghm_audit_login` psql session is the appropriate read-only path to check those rows.

### Next single action

In the existing `ghm_audit_login` psql session, run a SELECT-only query for versions from `20261110000000` through `20261201000000` against `ghm.ghm_schema_migrations`, ordered by version, and paste the result. This will show which Gateway/issuer functions and grants are actually recorded as applied without changing the production manifest or database. Do not deploy, grant, revoke, alter default privileges, run migrations, or change environment while this ledger reconciliation is outstanding.

Production migration manifest remains exactly `[]`. No production writes, migration execution, grants/revokes, role changes, default-ACL changes, service environment/configuration, deployment, restart, traffic, or paid infrastructure changes were made by this diagnosis.


## 2026-12-05 follow-up — migration ledger query denied in supplied psql session
User ran the requested SELECT against `ghm.ghm_schema_migrations`. First attempt caused the PostgreSQL connection to close unexpectedly and psql reconnected successfully. The repeated SELECT then returned `ERROR: permission denied for table ghm_schema_migrations`. This does not establish whether the connected identity is `ghm_audit_login`; the prompt `ghm_db=>` does not identify the login. Do not infer that the audit role has ledger SELECT or suggest granting it.

Next safe step: identify the current session identity and effective read privilege, using SELECT-only checks in the same psql session:
`SELECT session_user, current_user, current_database(), pg_backend_pid();`
`SELECT has_table_privilege(current_user, 'ghm.ghm_schema_migrations', 'SELECT') AS current_user_can_read_ledger;`
Then `\conninfo` to verify the connection target (do not paste connection strings or secrets). If identity is not `ghm_audit_login`, switch to the already-established read-only audit connection using its existing secure credentials; do not disclose credentials. If identity is `ghm_audit_login` and privilege remains false, stop: ledger SELECT is not authorized for that role, and no grants or role changes are approved. Use an already-authorized source of ledger evidence or request an explicit access decision; do not try to bypass permissions with another role.

No production database changes, grants/revokes, role changes, migrations, environment changes, deployments, or paid infrastructure changes were made. Manifest remains `[]`.


## 2026-12-05 follow-up — confirmed ledger denial is the application connection, not audit login

User supplied session identity and connection details from psql:
- `session_user = ghm_app_user`
- `current_user = ghm_db_user`
- database `ghm_db`
- host is the existing Frankfurt Render Postgres instance
- `has_table_privilege(current_user, 'ghm.ghm_schema_migrations', 'SELECT') = false`
- connection is SSL; backend PID 2681064 at time of check.

This confirms the attempted ledger read was made through the Resource API application login, not `ghm_audit_login`. The permission denial is expected for this principal and is not evidence that the audit role itself lacks access. No attempt to grant application access is appropriate.

Next action: use the already-open, separately authenticated read-only `ghm_audit_login` psql terminal (the existing audit connection), verify `session_user/current_user` there, then run the bounded SELECT against `ghm.ghm_schema_migrations`. If that terminal is no longer connected or its identity is not `ghm_audit_login`, stop and reconnect using its existing secure connection method; do not paste credentials and do not grant additional permissions. Keep the production manifest empty and do not deploy/run migrations until ledger state is reconciled.

No production database changes, grants/revokes, role changes, migrations, environment changes, deployments, or paid infrastructure changes were made. Manifest remains `[]`.


## 2026-12-05 follow-up — second identity check still ran on application session

The latest user-provided output again shows `session_user=ghm_app_user`, `current_user=ghm_db_user`, database `ghm_db`, and `can_read_migration_ledger=false`. This is the same application principal as the preceding check, not the dedicated audit terminal. The audit-ledger query has therefore not yet been attempted from `ghm_audit_login`.

Do not repeat the identity query in this same terminal. User needs to switch to the separate psql terminal/window that was previously connected with the existing `ghm_audit_login` credentials. Confirm only the first two identity fields in that terminal; do not request or expose passwords/connection strings. If they no longer have that separate connection available, stop and determine the approved existing audit connection procedure; no grants or role changes.

No database changes or deployment actions. Production manifest remains `[]`.


## 2026-12-05 follow-up — second psql window also uses application credentials

User checked the supposed second terminal and again received `session_user=ghm_app_user`, `current_user=ghm_db_user`, database `ghm_db`. This confirms both terminal windows are using the same application database credentials; the dedicated `ghm_audit_login` session has still not been established. Do not repeat identity checks in these application sessions, do not grant ledger access to the application role, and do not infer audit-role permissions from these results.

Next safe action is to open a genuinely new psql connection specifying `user=ghm_audit_login` and the existing Frankfurt Render database host, database `ghm_db`, port 5432, and SSL required. Let psql prompt for the audit role's existing password; do not put credentials in command history or paste them into chat. First verify `session_user` and `current_user`; only if the session is actually `ghm_audit_login` proceed to the bounded ledger SELECT. If the audit credential is unavailable, stop and recover the approved credential source; no grants, role changes, migrations, or deployment.

No production database changes or deployment actions. Production migration manifest remains `[]`.


## 2026-12-05 follow-up — audit ledger range confirmed

User established a separate PostgreSQL session with `session_user = current_user = ghm_audit_login` on `ghm_db`. This role successfully read the migration ledger (105 rows) and its columns are `version`, `name`, `checksum`, `applied_at`.

A bounded query for versions `20261110000000` through `20261201000000` returned zero rows. The subsequent read-only aggregate and newest-20 query established:
- total ledger rows: 105
- oldest version: `00000000000000`
- newest version: `20261109210000`
- newest recorded migration name: `deactivate_unrecognized_public_directory_records`
- therefore the production ledger has no recorded migrations dated/versioned after 2026-11-09, including the known Gateway migrations from the later November chain.

This is a ledger-history cutoff, not proof that every later migration is safe or independently applicable. Do not run migrations, populate the production migration manifest, or deploy the Gateway against this state. Preserve manifest `config/production-migration-batches.json` as `[]`. Next work should be repository-side reconciliation of all post-`20261109210000` migration files and their dependency/ordering/allowlist status against the live schema, using read-only evidence first; specifically resolve the already-recorded 52 pending source migrations / 50-item allowlist discrepancy and the two excluded versions before proposing a bounded batch. Do not create another PR merely for this investigation; update this handover as findings are established.

No production database writes, grants/revokes, role changes, migration execution, environment/config changes, deploy/restart, or paid infrastructure changes occurred during these checks.


## 2026-12-05 follow-up — exact current-main migration inventory and first-prefix qualification

This section supersedes the earlier provisional inventory figures in this handover. In particular, the immediately preceding note's reference to 52 pending migrations and a 50-item allowlist was incorrect/stale and must not be used.

### Live ledger evidence supplied by the owner

The owner established a separate psql session with `session_user = current_user = ghm_audit_login` on `ghm_db`. The audit login successfully read the ledger and its columns:
- total rows: 105
- columns: `version`, `name`, `checksum`, `applied_at`
- minimum version: `00000000000000`
- maximum version: `20261109210000`
- bounded query `20261110000000` through `20261201000000`: zero rows.

### Current main source and allowlist reconciliation

Read current `main` after commit `022c30015c3099796785932391568cb576cc24c3`:
- `database/migrations` contains 151 migration files, including the bootstrap ledger migration.
- 95 source migration files have versions at or before the live ledger's newest version `20261109210000`.
- 56 source migration files have later versions and are pending against the observed live ledger cutoff.
- `config/pending-migrations.production.json` contains 56 entries.
- The 56 pending allowlist entries match the 56 post-cutoff source migration versions and names exactly, in repository order: no omissions, extras, or name/version mismatches.
- `config/production-migration-batches.json` remains exactly `[]`.

The earlier read-only planner report on the previous source snapshot recorded 150 source migrations / 55 pending and reported 95 current-source applications, 10 retained ledger-only historical rows, zero checksum/name mismatches, and a complete pending allowlist. Current main adds one further pending migration, `20261111041000_revoke_business_profile_runtime_after_signed_cutover.sql`, committed in `c8e4575ec1a3c68a38673c9bcbc8037dcc2f1c54`. Exact-head CI run #6019 completed successfully. Since this new file is later than the live ledger cutoff, it increases pending inventory from 55 to 56; it does not alter the previously reconciled applied-history checksums.

### First-five prefix and cutover sequencing

The first five pending versions remain:
1. `20261110010000_add_business_supplier_classification`
2. `20261110100000_create_account_onboarding_progress`
3. `20261110120000_create_business_relationship_outcome_read_models`
4. `20261110140000_allow_pending_storage_object_cleanup`
5. `20261110160000_add_admin_capability_catalogue_governance`

Current-main source preserves the transitional `ghm_runtime` EXECUTE grants in the first-five supplier, storage deletion-pending, and capability-governance migrations. Their Actor Gateway replacements are introduced later in the ordered queue. The CI workflow explicitly creates an isolated clone of disposable PostgreSQL, applies only through `20261110160000`, and runs `scripts/qualify-first-five-migration-prefix.mjs`; the qualification asserts migrations 1–5 are present, migration 6 is absent, the supplier column and storage lifecycle constraint are correct, and capability-governance Runtime grants remain available at this intermediate prefix. The storage migration contract test also asserts the transitional Runtime grant. This is source/disposable qualification only, not production execution authorization.

PR #322's proposed early removal of the supplier, storage, and capability Runtime grants was closed unmerged as unsafe/stale. Do not merge, cherry-pick, transplant, or execute it. Its sequencing defect is not present in the current-main first-five migration SQL.

The new `20261111041000_revoke_business_profile_runtime_after_signed_cutover` migration is explicitly guarded: it refuses to revoke the legacy Business Profile Runtime function unless the signed `gateway_update_business_profile` replacement exists and `ghm_actor_gateway` has EXECUTE on it. This is the intended dependency-gated ordering; it remains pending in production.

### Production blocker resolved to an unapplied migration chain, not a missing manual grant

The live catalog diagnosis found `ghm_actor_gateway` lacks `USAGE` on schema `ghm` and the expected Gateway functions are absent. Current source confirms migration `20261110210000_add_actor_gateway_principal_guard` creates `ghm.assert_actor_gateway(bigint)`, grants `USAGE ON SCHEMA ghm` to `ghm_actor_gateway`, and grants EXECUTE on that assertion function. It is migration 6 in the pending queue and is not recorded in the production ledger. Subsequent pending migrations introduce Gateway read/write wrappers. This explains the observed schema/function absence; do not hand-grant the missing privileges or skip ahead.

### Decision and next action

- Treat 56 as the current exact pending migration inventory; the pending allowlist is complete and correctly ordered.
- Keep the production batch manifest exactly `[]`; no migration execution is authorized.
- Do not deploy the Actor Gateway against the current production schema, hand-grant schema/function privileges, or change service configuration.
- The first-five prefix has current-main disposable CI qualification. The next useful work is to continue source-backed review of the next contiguous prefix and its intermediate caller/ACL state, while retaining the existing hard gates for a fresh verified backup/restore, service readiness, and explicit owner authorization before any production batch is selected.
- Do not create another PR solely for this inventory correction; this is a handover reconciliation.

No production database writes, migrations, grants/revokes, role changes, default-ACL changes, environment/service configuration changes, deployments, restarts, traffic changes, or additional paid infrastructure occurred.


## 2026-12-05 follow-up — source review of pending migrations 6–10

Reviewed the next contiguous pending block on current `main` after the five-migration prefix. The block is:
6. `20261110210000_add_actor_gateway_principal_guard`
7. `20261110220000_add_actor_gateway_self_identity_read`
8. `20261110230000_add_gateway_business_registration_identity_read`
9. `20261110233000_add_gateway_business_registration_identity_write`
10. `20261110240000_enforce_capability_catalogue_cross_row_invariants`

### Findings

- Migration 6 is an additive principal foundation. It validates the pre-provisioned `ghm_actor_gateway` login attributes and its exact bounded membership to `ghm_db_user` (ADMIN true, INHERIT false, SET false), creates `ghm.assert_actor_gateway(bigint)` owned by `ghm_schema_owner`, revokes PUBLIC/Runtime execution on that assertion, and grants schema USAGE plus assertion EXECUTE to the gateway. It does not revoke existing Runtime feature RPCs or table grants.
- This matches the previously observed production principal shape from the read-only role catalog review. Do not infer that all guard conditions pass without a fresh exact predicate check when the production plan is eventually rerun.
- Migration 7 adds an actor-self identity read wrapper; it validates the gateway principal through `assert_actor_gateway`, and grants only the gateway execution. It does not change the existing Runtime identity path.
- Migration 8 adds a gateway-only private Business registration identity read wrapper. It delegates to the existing `read_business_registration_identity` SECURITY DEFINER function, whose source enforces active Business membership and owner/administrator authority. The legacy Runtime RPC is left in place.
- Migration 9 repairs the legacy registration identity upsert's ambiguous `ON CONFLICT (business_id)` target by using the named primary-key constraint; it preserves the existing Runtime EXECUTE grant. It adds a gateway wrapper that validates the isolated principal and delegates to the same membership-authorized operation. No Runtime cutover occurs in this migration.
- Migration 10 adds a `SECURITY DEFINER` trigger function owned by `ghm_schema_owner`, with pinned `pg_catalog, ghm` search path, and no PUBLIC/Runtime/Gateway direct execution. It takes a transaction advisory lock to serialize hierarchy validation and enforces non-retired parents, no cycles, valid same-version active replacements, immutable published slugs, and replacement-target consistency. It does not revoke existing feature RPCs or alter table grants. Existing governance trigger remains installed; the new trigger adds database-level cross-row invariants.

### Existing qualification evidence

Exact-head CI run #6019 for code commit `c8e4575ec1a3c68a38673c9bcbc8037dcc2f1c54` completed successfully:
- `Apply all migrations to disposable PostgreSQL`
- isolated Actor Gateway principal qualification
- `Qualify system-admin Capability catalogue governance on disposable PostgreSQL`
- `Qualify capability legacy RPC cutover and gateway-only access on disposable PostgreSQL`
- `Qualify Business registration forward migration against existing table`
- full test suite, runtime boundary verification, and the remaining disposable PostgreSQL cutover qualifications.

This gives full-chain disposable PostgreSQL and feature-level qualification evidence for this block. The dedicated first-five intermediate-prefix check still stops before migration 6; there is not currently a separate committed checkpoint asserting the exact intermediate state after migration 10. Do not describe the 6–10 intermediate prefix as independently checkpoint-qualified.

### Block conclusion

Source review found no premature Runtime feature privilege revocation in migrations 6–10. Existing Runtime callers remain available while the gateway principal, self-identity and registration wrappers, and catalogue database invariants are introduced. Migration 9's repair is covered by the existing forward-migration qualification; migration 10's hierarchy invariants are exercised by the disposable Capability catalogue governance qualification.

The next contiguous source-review block begins at `20261110250000_add_gateway_capability_governance`. Continue to inspect its Gateway wrappers, supplier/profile cutover ordering, and caller compatibility before considering any production batch. Production manifest remains exactly `[]`.

No production database writes, migrations, grants/revokes, role changes, environment/service configuration changes, deployments, restarts, traffic changes, or additional paid infrastructure occurred.


## 2026-12-05 follow-up — pending migrations 11–15 review; supplier cutover sequencing blocker found

Reviewed the next five pending source migrations on current `main`:
11. `20261110250000_add_gateway_capability_governance`
12. `20261110260000_gateway_supplier_classification_cutover`
13. `20261110265000_reconcile_business_profile_legacy_contract`
14. `20261110270000_gateway_business_profile_update`
15. `20261111020000_bind_capability_gateway_actor_to_signed_assertion`

### Source findings

- Migration 11 installs four capability-governance Gateway SECURITY DEFINER wrappers with pinned `pg_catalog, ghm` search paths, `ghm_schema_owner` ownership, and Gateway-only EXECUTE. It explicitly retains legacy Runtime capability-governance grants pending a later cutover.
- Migration 12 installs `gateway_update_business_supplier_classification(bigint,bigint,boolean)`, then revokes PUBLIC and `ghm_runtime` EXECUTE on both the Gateway wrapper and legacy `update_business_supplier_classification(bigint,bigint,boolean)`. This is an actual Runtime ACL cutover.
- Migration 13 reconciles the legacy Business Profile update function, retaining `ghm_runtime` EXECUTE.
- Migration 14 installs an unsigned principal-only Business Profile Gateway wrapper and explicitly retains the legacy Runtime caller until a signed replacement is installed and the later guarded cutover runs.
- Migration 15 installs the one-use HMAC assertion verifier/nonce tables and signed capability-governance wrappers. The verifier secret table is revoked from PUBLIC, Runtime, Actor Gateway and Migrator; only schema-owner provisioning can populate it. The Actor Gateway receives EXECUTE on the assertion function, not SELECT on the secret.

### Critical compatibility defect at the five-migration boundary

The production migration batch mechanism proposed by open draft PR #285 caps each batch at five migrations and executes the selected batch under one transaction/advisory-lock boundary. If migrations 11–15 were selected as the next five-item batch, the committed post-batch database would have:
- legacy supplier Runtime EXECUTE revoked by migration 12;
- only the unsigned three-argument supplier Gateway wrapper from migration 12;
- no signed seven-argument supplier wrapper until migration 16 (`20261111030000_bind_supplier_gateway_actor_to_signed_assertion`).

Current-main Actor Gateway source is already on the signed contract:
- `src/actor-gateway/supplier-classification-reader.ts` generates a v2 HMAC assertion and calls `ghm.gateway_update_business_supplier_classification` with seven arguments.
- The Resource API routes supplier classification changes through `supplierClassificationGatewayClient.update` and fails closed (503) if the gateway client is unavailable.
- The seven-argument SQL function is only created by migration 16. Therefore a database stopped after migration 15 cannot serve the current Actor Gateway supplier update call, while the legacy Runtime RPC has already been revoked.

The final-chain disposable PostgreSQL supplier qualification uses the signed seven-argument wrapper and proves forgery, replay, wrong-operation, owner/member and Runtime direct-RPC denial. That does not qualify the intermediate migration-15 prefix. Existing full-chain CI run #6019 therefore does not close this batch-boundary defect.

### Decision

**Do not select migrations 11–15 as a production batch.** The current source sequence has a real compatibility gap at that boundary. Do not deploy or rely on an unsigned fallback, do not hand-grant Runtime EXECUTE, and do not alter production state.

Before any production migration batch is considered, revise the source migration sequence so the supplier Runtime revocation occurs only after the signed supplier wrapper is installed, while preserving the already-applied history and checksum discipline. Add a disposable PostgreSQL checkpoint for the exact five-migration boundary proving that the Resource API/Actor Gateway contract remains compatible and that the intended Runtime access state is correct. Then rerun exact-head CI and reconcile the production allowlist/checksums. Do not create a separate speculative PR; make this a focused correction in the existing migration workstream once its safe migration strategy is established.

### Operational prerequisites still outstanding

- The HMAC verifier secret must be provisioned into `ghm.actor_gateway_capability_assertion_secret` by the schema-owner authority before signed wrappers can work. Qualification scripts perform this provisioning on disposable PostgreSQL; this is not performed by the migration files. Do not paste or expose the secret in chat, and do not provision it in production without an explicitly approved procedure.
- Actor Gateway production startup currently fails its database privilege assertion because the Gateway migrations are not applied. No deployment/configuration change was made here.
- Open supplier-classification PR remains draft/open and contains older/superseded work; do not merge it wholesale. PR #285 remains draft/open and its five-migration cap makes this intermediate-prefix defect operationally material.

Production manifest remains exactly `[]`. No production database writes, migrations, grants/revokes, role changes, secret provisioning, environment/service configuration changes, deployments, restarts, traffic changes, new PRs, or paid infrastructure changes occurred.


## 2026-12-05 follow-up — precise supplier cutover correction strategy

Re-opened the current-main migration source after the migration 11–15 review to resolve the exact safe correction rather than merely flagging the defect.

### Confirmed source sequence

- `20261110260000_gateway_supplier_classification_cutover.sql` creates the unsigned three-argument Gateway wrapper and revokes EXECUTE on the legacy `ghm.update_business_supplier_classification(bigint,bigint,boolean)` from `ghm_runtime`.
- `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql` later drops that unsigned wrapper and creates the signed six-argument SQL wrapper (the Actor Gateway client supplies the seven-argument PostgreSQL call including the actor, issued-at, nonce, signature, business ID and supplier flag; confirm exact regprocedure signature against the migration and client before implementation).
- Current Resource API supplier writes route through the signed Actor Gateway client and fail closed; there is no safe assumption of a direct Runtime fallback.
- The five-item batch after migrations 6–10 is migrations 11–15, so it ends before the signed supplier wrapper migration 16. Preserving the legacy Runtime grant alone would not make the current Gateway caller compatible at that boundary because the signed SQL function is absent.

### Corrected implementation direction — not yet applied

The safe target is to make the supplier signed Gateway path available by the end of the 11–15 transaction, while ensuring the legacy Runtime grant is not removed before that path exists:
1. Keep the migration queue contiguous and preserve already-applied production history (all affected files are pending relative to the live ledger cutoff).
2. Change pending migration `20261110260000_gateway_supplier_classification_cutover.sql` so it does not revoke the legacy Runtime function; it may retain the temporary unsigned wrapper only inside the same five-migration transaction, because the signed replacement must be installed before that transaction commits.
3. Move the signed supplier wrapper installation into the last migration of the 11–15 prefix, after the assertion verifier function is created and configured. Prefer integrating it into `20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql` only if its transaction ordering and verifier function contract can be proven correct; otherwise use a narrowly scoped sequence adjustment that preserves the five-item prefix and all downstream migration dependencies.
4. Add a later guarded forward migration, after the signed supplier wrapper is installed, to revoke legacy Runtime EXECUTE. The guard must verify the exact signed function exists and `ghm_actor_gateway` has EXECUTE. Do not rewrite any migration already applied in production; none of these supplier cutover migrations are in the observed ledger, but still rerun the planner/checksum reconciliation.
5. Add an intermediate-prefix disposable PostgreSQL qualification that applies exactly through migration 15 and proves the signed wrapper is callable by the Actor Gateway principal, the legacy Runtime grant is still present, and direct Runtime use is not silently assumed to be the production application path. Add a separate post-cutover assertion for the later revocation.
6. Requalify the exact-head full migration chain, first-five/next-five prefix checks, startup ACL contract, application caller contract and production allowlist. Keep the production execution manifest `[]`.

Important correction to the previous handover's broad wording: simply moving the legacy Runtime revocation later is insufficient if the signed Gateway wrapper itself still appears only at migration 16. The 11–15 committed boundary must contain the signed wrapper because current product source is already signed-Gateway-only.

### Change boundary

This entry records source inspection and the proposed correction strategy only. No migration SQL, tests, migration names/order, allowlist, branch, PR, production database, grant, secret, service configuration, deployment, or infrastructure was changed. Do not treat the correction as implemented or qualified. Next action is to implement the smallest source change on a preserved working branch, run the targeted disposable PostgreSQL qualification, and only then decide whether it is ready for a single integration PR/merge. No speculative PR.



## 2026-12-05 follow-up — supplier migration implementation stopped at exact v1/v2 contract mismatch

A preserved working branch was created: `fix/supplier-signed-gateway-prefix-20261205` (based on current `main`). No source files have yet been modified on it.

Further inspection of the current production caller, signed supplier migration and later request-context migration found an additional material contract mismatch. Do not implement the earlier simple suggestion to copy migration 16 into migration 15.

### Exact contracts

- Current `src/actor-gateway/supplier-classification-reader.ts` invokes `ghm.gateway_update_business_supplier_classification($1,$2,$3,$4,$5,$6,$7)` with: actor ID, issued-at, nonce, serialized context, signature, business ID, supplier boolean.
- Current request assertion is v2: `ghm-actor-gateway:v2|actor|operation|issued|nonce|hex(context)`.
- Migration `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql` creates a six-argument supplier wrapper and v1 assertion verifier. It does not accept the context argument and does not validate the exact operation payload context. It is not compatible with the current seven-argument application call.
- Migration `20261111060000_bind_gateway_assertions_to_request_context.sql` later drops the older supplier wrapper and v1 verifier, then creates the seven-argument supplier wrapper and six-argument v2 verifier. Its supplier wrapper checks that context JSON exactly equals `{businessId,isSupplier}` before validating the v2 signature.
- Therefore the actual current application-compatible signed supplier wrapper is not installed until migration 20 (`20261111060000`), not migration 16. Merely moving the old migration-16 wrapper into migration 15 would still leave the current caller broken and would weaken the context-binding guarantee.

### Correct next implementation requirement

The five-migration 11–15 prefix must end with a supplier wrapper that exactly matches the current seven-argument v2 application contract, including canonical context validation and HMAC verification. Do not weaken the caller to v1 or add an unsigned/legacy fallback.

A safe correction needs a deliberately designed migration-15-compatible v2 supplier assertion path using the secret and nonce tables introduced by migration 15, while preserving the v1 capability assertion paths until migration 20. Then migration 16–20 must transition atomically within the next five-item batch to the shared v2 assertion verifier and canonical wrappers without signature collisions or a committed intermediate gap. Add an exact-prefix PostgreSQL test that applies through 15 and calls the same seven-argument SQL contract used by the application, plus a second qualification after 20. Check function ownership, pinned search paths, ACLs, replay, forged signature, operation mismatch and context substitution. Only after this passes should the supplier Runtime EXECUTE revocation be introduced by a later guarded migration.
### Status

This is a source-inspection finding and design constraint, not an implemented fix. The newly created branch remains preserved but has no code changes. No PR was created. Mainline migrations, allowlist, checksums and production manifest remain unchanged; production manifest remains `[]`. No production SQL, role/ACL, secret, environment, deployment, or infrastructure changes.



## 2026-12-05 follow-up — supplier v2 prefix prototype (not qualified)

Working branch: `fix/supplier-signed-gateway-prefix-20261205`.

### Changes made on the branch

1. In `20261110260000_gateway_supplier_classification_cutover.sql`, removed the premature revocation of `ghm.update_business_supplier_classification(bigint,bigint,boolean)` from `ghm_runtime`. The old three-argument Gateway wrapper remains Gateway-only, but the legacy Runtime function grant is retained temporarily.
2. In `20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql`, added a supplier-specific v2 HMAC verifier and seven-argument Gateway wrapper matching the current application call contract: actor, issued-at, nonce, serialized context, signature, business ID, supplier flag. The context must exactly equal JSONB `{businessId,isSupplier}`. The existing capability v1 verifier remains separate.
3. In `20261111060000_bind_gateway_assertions_to_request_context.sql`, added an explicit drop for the seven-argument supplier wrapper before the shared v2 wrapper is recreated, preventing a duplicate-function creation failure at the later migration.
4. Updated the existing supplier migration contract test to expect the earlier migration to retain the Runtime function grant.

### Important remaining work / not yet safe to merge

- The later guarded Runtime revocation migration has NOT been added. It must occur only after the shared v2 wrapper is installed, and must assert exact function existence, ownership, search_path, and Gateway EXECUTE ACL before revoking Runtime EXECUTE.
- The migration chain's allowlist and five-migration batching configuration have NOT been regenerated or qualified for the source changes. Do not assume the old 56-entry allowlist remains valid if a new migration is introduced.
- Add/adjust migration contract tests for the supplier-specific v2 verifier and exact seven-argument function signature, including owner, search_path, grants, context equality, nonce replay, expiry, forged MAC and caller contract.
- Existing supplier PostgreSQL qualification script currently provisions the shared secret and tests the seven-argument API only against the final schema. Add explicit checkpoints at the exact end of the 11–15 prefix and after the later shared-v2 transition/revocation. The intermediate test must prove signed v2 supplier call succeeds and Runtime legacy RPC is still executable at that boundary; post-cutover test must prove Runtime RPC denial.
- Run targeted tests and the complete disposable PostgreSQL migration chain on the branch before creating any PR. No PR has been created and no CI qualification has run for these edits.
- The earlier source count was 56 pending migrations. Any new forward migration will change that count and all subsequent five-item batch boundaries; update planner, allowlist, handover and tests together, then verify exact head.
- A source-only edit has not demonstrated a valid production batch. Keep production execution manifest `[]`.

### Current state

Branch contains the three SQL changes and one existing test adjustment described above. This is a prototype only; not merge-ready. No mainline change from this branch, no production SQL/ACL/secret/config/deployment change, no paid infrastructure, and no PR.


## 2026-12-05 follow-up — implementation attempt rejected; branch held

During continued implementation, source review caught that the proposed supplier-specific v2 verifier insertion was malformed (the SQL body was truncated by quoting/interpolation) and had not been qualified. It was immediately removed. The capability assertion migration was restored byte-for-byte from current `main` so the prototype does not leave unrelated capability SQL changed.

Current branch remains `fix/supplier-signed-gateway-prefix-20261205`. It retains only:
- Deferral of the supplier legacy Runtime EXECUTE revocation in `20261110260000_gateway_supplier_classification_cutover.sql`;
- Explicit drop of the seven-argument supplier wrapper before the shared-v2 wrapper is recreated in `20261111060000_bind_gateway_assertions_to_request_context.sql`;
- The existing supplier migration contract test adjusted to assert that early migration does not revoke Runtime EXECUTE.

These edits are incomplete and are not a valid supplier fix: no seven-argument v2 supplier wrapper has been installed at the 11–15 boundary, and no later guarded Runtime revocation migration has been added. The branch is diverged from current main (5 commits ahead, 2 behind at time of inspection); it must be reconciled with main before any further test or PR decision. No force push, reset, cherry-pick, or destructive branch operation is authorized.

No SQL execution / PostgreSQL qualification / npm tests / CI run occurred for this prototype. No PR created, no merge. Production migration manifest remains `[]`; no production DB, grants, secrets, environment, deployment, or infrastructure changed.

Next safe action: refresh the branch's base non-destructively and redesign the exact migration-15 and migration-20 contracts with a tested SQL file-edit method; first obtain a syntactically valid seven-argument wrapper and add the exact-prefix disposable PostgreSQL harness before making more migration changes. Do not call this implementation complete.


## 2026-12-05 follow-up — branch reconciliation recheck

Current comparison after the latest main handover:
- main: `628f0dfbb3c5e6167576752bd7fb642c7ab91daa`
- supplier prototype branch: `fix/supplier-signed-gateway-prefix-20261205`
- comparison: 6 commits ahead, 3 commits behind; diverged.
- The branch diff remains limited to the same three files: early supplier cutover migration, later shared-v2 migration, and supplier migration contract test.

The three-commit-behind count corrects the previous handover's two-commit estimate. No safe non-destructive merge/rebase operation is available through the current GitHub actions without constructing and validating a merge tree. Do not force-update the branch or overwrite its commits. It remains preserved and unmerged.

Current source review confirms the later shared-v2 migration itself defines the seven-argument supplier wrapper and context-bound verifier. The branch's added DROP IF EXISTS for that exact seven-argument signature may be redundant and potentially obscures dependencies; the early Runtime revocation deferral also remains incomplete without a later guarded revocation. Therefore do not treat these three branch edits as a completed fix or merge them.

Next step is a controlled local checkout/reconciliation on the user's preserved worktree, or a properly constructed merge commit with full tree inspection, then implement the missing later guarded Runtime revocation and exact migration-15 prefix test. No PR, no CI run, no production SQL/ACL/secret/env/deployment/infrastructure change. Production manifest remains `[]`.


## 2026-12-05 follow-up — supplier Runtime revocation moved behind signed-v2 prerequisite

A fresh implementation branch was created from current main: `fix/supplier-runtime-revoke-after-v2-20261205`. It is 4 commits ahead and 0 behind main at the latest comparison.

### Changes on the branch

1. `20261110260000_gateway_supplier_classification_cutover.sql`: removed the premature revocation of `ghm.update_business_supplier_classification(bigint,bigint,boolean)` from `ghm_runtime`. The old unsigned Gateway wrapper is still created and is only an intermediate migration state; the next signed migration replaces it.
2. `20261111060000_bind_gateway_assertions_to_request_context.sql`: after creating and granting the seven-argument v2 context-bound supplier wrapper, added a guarded precondition checking exact argument types, owner `ghm_schema_owner`, pinned `search_path=pg_catalog, ghm`, and EXECUTE for `ghm_actor_gateway`. It also asserts that `ghm_runtime` still has the legacy RPC EXECUTE privilege, then revokes PUBLIC and Runtime EXECUTE. Since this is within the migration transaction, any failed prerequisite aborts the cutover.
3. Updated `business-supplier-classification-migration-contract.test.ts` to assert that the early migration does not revoke Runtime EXECUTE and the v2 migration includes the guarded revocation.

### Not yet qualified / blockers before merge

- No GitHub Actions run has been triggered for this branch and no local test runner is available in this GitHub-only editing session. Do not describe this as tested or merge-ready.
- The existing PostgreSQL supplier qualification script validates the final seven-argument contract and expects Runtime direct RPC denial, but it does not yet exercise a database checkpoint exactly after migration 15 with Runtime EXECUTE retained, nor verify the transition to denial after migration 20. Add this intermediate-prefix test before merge.
- The guard uses `oidvectortypes(p.proargtypes)` for exact type matching and `p.proconfig` for search_path. Confirm both representations against the disposable PostgreSQL harness; test the guarded DO block in the full migration chain.
- Check all five-migration batch boundaries and pending allowlist/checksum tooling after the SQL edits. The pending production allowlist and execution manifest on main have not been modified. Production execution manifest remains `[]`.
- The migration-15 prefix still has an unsigned supplier wrapper until migration 16 replaces it with the v1 signed wrapper; the current application uses v2 and does not call that intermediate SQL wrapper. The critical safety property is retaining the Runtime legacy grant until the v2 wrapper exists, but the intermediate database checkpoint must explicitly prove the caller boundary is not exposed to an incompatible application deployment.
- No PR created, no merge, no production SQL/ACL/secret/environment/deployment/infrastructure change.

Next: add a disposable PostgreSQL test harness that applies the chain to exactly the migration-15 and migration-20 checkpoints, checks signed v2 supplier call success and Runtime legacy permission state at each checkpoint, then run targeted Node tests and full disposable migration qualification. Only then consider one integration PR.


## 2026-12-05 follow-up — supplier cutover checkpoint qualification added (not executed)

Working branch: `fix/supplier-runtime-revoke-after-v2-20261205`.

### Added qualification coverage

- Expanded the non-production migration runner's explicitly approved checkpoint list to include `20261111020000` (migration 15) and `20261111060000` (migration 20), retaining the prior reviewed checkpoint.
- Added `scripts/qualify-supplier-runtime-cutover-prefix.mjs`. It is explicitly non-production-only and checks the migration ledger, exact Runtime legacy RPC EXECUTE state, seven-argument signed-v2 wrapper presence, wrapper owner, pinned search_path, Gateway EXECUTE and PUBLIC ACL.
- Added CI steps to apply migration 15 to the isolated PostgreSQL clone, assert Runtime EXECUTE is retained and v2 wrapper absent, apply migration 20, then assert Runtime EXECUTE is revoked and signed-v2 wrapper is correctly owned and permissioned.
- The production migration batch file and production pending allowlist were not edited.

### Current branch comparison

Latest observed compare: branch is 8 commits ahead and 1 behind current main. The one-behind commit is the newer mainline handover update. Branch diff currently contains six files: CI workflow, two migration SQL files, the new qualification script, the supplier migration contract test, and non-production migration runner. Do not force-update or overwrite the branch. Reconcile the docs-only main commit before merge.

### Not yet qualified

- No local Node/PostgreSQL test execution was available in this GitHub-only session.
- No GitHub Actions run has executed for this branch. CI has not been triggered; no PR has been created.
- The checkpoint script validates catalog/ACL state; it does not itself execute a signed supplier write at migration 15. This is intentional because the seven-argument v2 wrapper is introduced at migration 20. The live application must not be deployed against an intermediate prefix where its v2 call contract is absent.
- Verify PostgreSQL 18 `oidvectortypes` / `proconfig` representations, the transactional revocation guard, full migration chain, existing supplier PostgreSQL fixture qualification, and batch planner output in CI.
- Review that migration 15's ledger boundary corresponds exactly to the intended batch sequencing; current source migration ordering confirms 11020000 is item 15 and 11060000 is item 20 in the relevant ordered sequence.
- Keep manifest `config/production-migration-batches.json` as `[]`; no production migration, role/ACL, secret, environment, deployment, or infrastructure change.

Next safe step: reconcile the single newer mainline handover commit non-destructively, then run the qualification on disposable PostgreSQL and inspect CI results before deciding whether this should be integrated with the existing supplier-classification PR rather than opening a duplicate.

## 2026-12-05 follow-up — focused supplier Runtime revocation PR opened

- Reconciled branch `fix/supplier-runtime-revoke-after-v2-20261205` with current main non-destructively. It is now exactly 9 commits ahead / 0 behind; merge commit `3365c9470777da4c09e7eb7f12796fa2d0040bfa` includes the newer main handover commit and preserves the supplier implementation.
- Opened one focused draft integration PR: #333, `fix(db): defer supplier Runtime revoke until signed v2 cutover`, base `main`, head `3365c9470777da4c09e7eb7f12796fa2d0040bfa`, six changed files. This is not a duplicate PR for the existing broad supplier PR #243; #243 is stale/draft and its handover says its supplier implementation was superseded by later mainline work.
- PR #333 includes the deferred legacy Runtime EXECUTE revocation, guarded post-v2 revocation, explicit non-production migration-prefix allowlist, and migration-15 / migration-20 checkpoint CI coverage.
- Exact-head GitHub Actions CI has not yet appeared in the PR workflow-run listing at handover time. The Cloudflare Pages check completed successfully, but that is not GHM CI qualification. Do not call the branch tested or merge-ready until exact-head CI passes.
- Review the CI workflow trigger: it currently filters pull_request branches to main, capability-evidence admin, and auth-issuer stacked branch; PR #333 targets main, so should qualify, but verify the run appears. If it does not, inspect the workflow trigger configuration rather than creating another PR.
- No production migration/ACL/role/secret/environment/deployment/infrastructure change. `config/production-migration-batches.json` and production pending allowlist remain unchanged; execution manifest remains `[]`.


## 2026-12-05 follow-up — PR #333 exact-head CI failure diagnosed

- PR #333 exact-head quality job failed at the newly added migration-15 prefix invocation; the earlier first-five prefix qualification passed. Failure: `Migration database principal failed least-privilege verification: current_user=ghm_migrator, session_user=ghm_migrator, invalid_flags=direct_relation_privileges`. Later migration checkpoints and the rest of quality were skipped. `web-quality` passed.
- This is not a failure in the supplier SQL guard yet: migration 15 was not applied because the migrator principal preflight stopped first. Do not weaken `assertMigratorDatabaseIdentity` or grant/revoke any privileges to bypass it.
- The clone is created from `ghm_disposable_test` using `CREATE DATABASE ... TEMPLATE ...`; the first-five prefix runner and qualification passed on that clone. The subsequent invocation unexpectedly sees effective relation privileges for `ghm_migrator`. A diagnostic SQL step has been added to the PR branch to enumerate exact relations/privileges before the migration-15 retry.
- Diagnostic commit: `c383ac3b506c925a16ad39f37da3d6b6f9e812d1` on `fix/supplier-runtime-revoke-after-v2-20261205`. Await its exact-head CI and use the emitted relation list to trace the grant source. No privileges changed by the diagnostic step.
- PR #333 remains draft and unmerged. No production SQL, grants, roles, secrets, environment, deployment, or infrastructure changes. Production migration manifest remains `[]`.


## 2026-12-05 follow-up — migrator preflight false positive corrected in PR #333

- Exact-head CI run #6038 (commit `c383ac3b506c925a16ad39f37da3d6b6f9e812d1`) repeated the failure at the migration-15 prefix invocation. The read-only diagnostic enumerated 112 effective relation privilege entries for `ghm_migrator`, but the list consisted of sequences and application tables owned/granted to `ghm_runtime`; the clone was a template of the disposable Runtime database. The migration principal's one allowed membership is `ghm_schema_owner` with INHERIT=false / SET=true. `has_table_privilege` and `has_sequence_privilege` reported effective access through this non-inheriting membership context, so the current `direct_relation_privileges` predicate was a false positive.
- Corrected `src/db/migrate.ts` on PR #333 to define `direct_relation_privileges` by explicit ACL entries for `ghm_migrator` or PUBLIC (grantee OID 0), separately for tables/views and sequences. This preserves detection of direct grants and PUBLIC grants while not misclassifying privileges available only after the permitted explicit SET ROLE to `ghm_schema_owner`. No security assertion was weakened; all role flags and exact membership-count checks remain unchanged.
- Fix commit: `8ba0d0b142637b48991a0cbf6652559b0e095ccf`. Exact-head CI run #6039 was queued at handover update time. Await the complete quality job; do not merge until migration-15, migration-20, full migration chain, supplier qualification, and all required CI pass.
- Diagnostic CI output was read-only. No database ACL, role, production migration, secret, environment, deployment, or infrastructure changes. Production migration execution manifest remains `[]`.


## 2026-12-05 follow-up — PR #333 second exact-head CI failure and explicit-ACL diagnostic

- Exact-head CI run #6039 for commit `8ba0d0b142637b48991a0cbf6652559b0e095ccf` completed with `quality=failure`, `web-quality=success`.
- The migration-15 prefix still fails before any supplier migration checkpoint is applied. Failure remains `invalid_flags=direct_relation_privileges`. The diagnostic step that ran in #6039 still used effective `has_table_privilege` / `has_sequence_privilege` queries, so its 112-row output did not identify the explicit ACL entries used by the corrected preflight predicate. Do not conclude the corrected predicate is necessarily wrong or that privileges were granted directly based on that output.
- Replaced the workflow diagnostic with a read-only catalog query that enumerates explicit relation ACL entries for `ghm_migrator` and `PUBLIC`, including grantor, grantee, privilege type, and grantability, covering tables/views and sequences.
- Diagnostic commit: `dda355d217d375a37c6c7e93fcfa0798c74c3010` on `fix/supplier-runtime-revoke-after-v2-20261205`. Await exact-head CI and inspect the ACL rows before any further source change.
- PR #333 remains draft and unmerged. The migration-15 and migration-20 checkpoint scripts have not run; the supplier SQL guard remains unqualified. Do not weaken the migrator preflight or alter ACLs to make CI pass.
- No production SQL, database ACL/role changes, secret/environment changes, deployment, or infrastructure changes. Production migration manifest remains `[]`.


## 2026-12-05 follow-up — PR #333 explicit ACL diagnostic SQL corrected

- Exact-head CI run #6040 for diagnostic commit `dda355d217d375a37c6c7e93fcfa0798c74c3010` failed at the new diagnostic query, not at the migrator preflight: PostgreSQL 18 reported `function acldefault(text, oid) does not exist`. The query passed text literals where `acldefault` expects the internal `"char"` object-kind type.
- Corrected the diagnostic expression to cast relation kind explicitly as `'S'::"char"` or `'r'::"char"`.
- Fix commit: `bf6e0b5f63bc3b09a8c115ea91e12bfdacffb949` on `fix/supplier-runtime-revoke-after-v2-20261205`. Await its exact-head CI. This is a diagnostic-only correction; it does not alter production migration SQL or database privileges.
- Run #6040 confirms first-five migration checkpoint passes and web-quality passes; explicit ACL diagnosis failed on SQL type resolution, so migration 15/20 and full-chain qualification remain skipped.
- PR #333 remains draft/unmerged. No production SQL, ACL/role changes, secrets, environment, deployment, or infrastructure changes. Production execution manifest remains `[]`.


## 2026-12-05 follow-up — PR #333 ACL source trace corrected to CI database clone provenance

- Exact-head CI run #6041 for PR #333 merge commit `8186e2b79a550f8247966bd08f4f86e4e4f8f43d` completed with `quality=failure`, `web-quality=success`. First-five prefix qualification passed; migration-15 invocation failed before supplier checkpoints with `invalid_flags=direct_relation_privileges`.
- Read-only log inspection established the actual CI sequence: the initial migration run advances `ghm_disposable_test` through `20261110160000`; the workflow then creates `ghm_migration_prefix_test` using `CREATE DATABASE ... WITH TEMPLATE ghm_disposable_test`. The clone therefore inherits all relation ACLs from the already-migrated template. The 112 explicit ACL rows are on tables/sequences in schema `ghm`, granted to `ghm_migrator` by `ghm_schema_owner`; this is not explained by role membership or PUBLIC defaults.
- This disproves the previous handover assumption that the explicit ACL entries were merely an effective-privilege false positive. It also means the failure is not attributable to the clone operation alone: the ACLs were already present in the source database after migrations through `20261110160000`. Their originating migration(s) must be identified before deciding whether the migration history or the migrator-principal invariant needs correction. Do not revoke them in the workflow clone or weaken the preflight.
- PR #333 remains draft/unmerged. The supplier migration-15 and migration-20 checkpoints and full migration chain remain unqualified. No production database, ACL, role, secret, environment, deployment, or infrastructure changes. Production execution manifest remains `[]`.


## 2026-12-05 follow-up — identified legacy migrator ACL grant in commercial schema migration

- Traced the explicit `ghm_migrator` ACL entries to at least one concrete source: `database/migrations/20260915150000_create_commercial_schema.sql` (blob `ecef218f83fbbf70a531b53bdd4f0e5bd63c07a9`), lines 718–732. Executed under the schema-owner migration context, it grants `SELECT, INSERT, UPDATE, DELETE` on the commercial plan/version/entitlement/price/trial/subscription/payment-attempt/payment-transaction/provider-event/event/founding-allocation tables to `ghm_migrator`, then grants `USAGE, SELECT` on all sequences in schema `ghm` to `ghm_migrator`.
- These statements explain the matching grantor (`ghm_schema_owner`) and a material part of the explicit direct ACL state observed in CI. They are inconsistent with the current migrator model, which expects `ghm_migrator` to hold no direct table/sequence privileges and to use its single permitted `SET ROLE ghm_schema_owner` membership. Do not claim this is the only source until all explicit ACL rows and later migration revocations have been reconciled.
- Do not edit this historical migration in place: it is already part of the production migration history and changing its checksum would invalidate ledger provenance. A forward-only correction and a safe way for the migrator preflight to reach that correction must be designed and qualified together. No ACLs were revoked and no production state was changed.
- PR #333 remains draft/unmerged; migration-15/20 supplier checkpoints and full-chain qualification remain blocked pending a principled resolution. Production migration manifest remains `[]`.


## 2026-12-05 follow-up — complete identified legacy grant pattern and forward-fix constraints

- Read-only inspection of the relevant historical migrations confirms the source pattern:
  - `20260915150000_create_commercial_schema.sql` grants table-level `SELECT, INSERT, UPDATE, DELETE` to `ghm_migrator` on 11 named Commercial tables and grants `USAGE, SELECT` on **ALL SEQUENCES IN SCHEMA ghm** to `ghm_migrator`. This matches the CI diagnostic's 112 explicit ACL rows: 44 table privileges (11 × 4) plus sequence ACLs (two privileges per sequence). The blanket sequence grant is broader than the Commercial tables and captures unrelated sequences already present in `ghm`.
  - `20260915203000_reconcile_commercial_runtime_sequence_acl.sql` revokes sequence `USAGE` from `ghm_runtime` on named Commercial sequences and changes schema-owner default privileges for `ghm_runtime`; it does **not** revoke the `ghm_migrator` grants.
  - `20260912030000_grant_review_runtime_access.sql` and `20260910190000_establish_ghm_application_schema.sql` establish schema-owner default sequence privileges for `ghm_runtime`, not `ghm_migrator`. These do not explain the explicit migrator ACL rows.
  - Later narrow/revoke migrations inspected target `ghm_runtime` (including reference sequences and business external mapping), not the broad legacy `ghm_migrator` ACL.
- Thus the concrete legacy Commercial migration is the identified source for the broad direct migrator ACL state. No evidence so far of a second migration granting direct relation ACLs to `ghm_migrator`; however, do not assert exhaustiveness until the complete migration set and CI ACL rows are mechanically reconciled.
- Forward-fix constraint: changing the historical migration is forbidden because it is ledgered. A normal forward migration cannot execute through the current runner if the runner refuses to start while these legacy ACLs exist. The fix must provide a narrowly scoped, auditable bootstrap path to apply the forward revocation as `ghm_schema_owner` (or another already-authorized migration mechanism), then enforce the strict no-direct-ACL invariant immediately afterward. Do not simply exempt the grants indefinitely, weaken the invariant, or revoke ACLs in the CI clone without a production-equivalent migration path.
- No source files, migrations, CI workflows, database ACLs, roles, secrets, environments, deployments, or infrastructure were changed in this step. PR #333 remains draft/unmerged; production manifest remains `[]`.


## 2026-12-05 follow-up — second legacy migrator grant source identified; exact 112-row composition

- Further read-only reconciliation of the 112 explicit ACL rows from PR #333 CI run #6041 identified a second historical grant source missed in the previous note:
  - `database/migrations/20260914100000_create_opportunity_core.sql` (blob `40c3292391823355c6e374d537cca7ce3c0690ce`), lines 92–93, grants table-level `SELECT, INSERT, UPDATE, DELETE` on `ghm.opportunity`, `ghm.opportunity_type`, `ghm.country`, and `ghm.currency` to `ghm_migrator`, and grants `USAGE, SELECT` on all then-existing sequences in schema `ghm`.
  - `database/migrations/20260916010000_create_opportunity_participant.sql` (blob `9617fb0366a155a7e558f55c87b1897000c7b12a`), lines 149–155, grants table-level `SELECT, INSERT, UPDATE, DELETE` on `ghm.opportunity_participant` and `USAGE, SELECT` on its sequence to `ghm_migrator`.
  - `database/migrations/20260915150000_create_commercial_schema.sql` remains the source for the 11 Commercial table grants and a second broad `USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ghm` grant.
- The CI ACL output contains exactly 16 table relations with four privileges each (64 rows) and 24 sequences with two privileges each (48 rows), totaling 112. The 16 tables are the four Opportunity Core tables, `opportunity_participant`, and the 11 Commercial tables. All reported ACL rows are granted by `ghm_schema_owner` to `ghm_migrator`, with grantability false. This reconciles the complete 112-row diagnostic output from run #6041; no additional source is needed to explain those observed rows.
- Important correction to prior note: the Commercial migration is not the only source. The broad sequence ACL state begins in Opportunity Core, expands on later sequences via the Commercial migration, and Opportunity Participant adds its own direct table/sequence grants. These are all historical and checksum-protected; do not edit them in place.
- Runner sequencing: `src/db/migrate.ts` performs `assertMigratorDatabaseIdentity` before `SET ROLE ghm_schema_owner`, then opens the transaction and applies pending migrations. This ordering explains why the runner cannot reach a forward revocation migration while the legacy grants are present. A safe path must narrowly recognize only the precisely reconciled legacy ACL set during bootstrap, switch to `ghm_schema_owner`, apply an early forward migration that revokes those exact 16 table ACLs and all existing sequence ACLs to `ghm_migrator`, then assert zero direct migrator/PUBLIC relation ACLs before commit. The exact bootstrap predicate must fail closed on any extra relation, privilege, grantor, or grant-option entry. Do not use a generic allow-all flag or a permanent exception.
- No source or CI files changed; this is a documentation correction and design record only. PR #333 remains draft/unmerged. No database or production permission changes; production migration manifest remains `[]`.


## 2026-12-05 follow-up — forward-only migrator ACL bootstrap implemented on existing PR #333 branch (not yet CI-qualified)

- Implemented on existing branch `fix/supplier-runtime-revoke-after-v2-20261205`; no new PR created. Latest observed branch commit: `711a6058ed638b48368d01546267a1ed8bdad787`. PR #333 remains open/draft and unmerged.
- Added migration `20261109220000_revoke_legacy_migrator_relation_acl.sql`, immediately after production ledger cutoff `20261109210000` and before the first currently pending production migration `20261110010000`. It revokes direct DML on the 16 historically affected tables and revokes all sequence privileges in schema `ghm` from `ghm_migrator`. Historical migrations were not edited.
- Added exact legacy ACL fingerprint validation to `src/db/migrator-principal.ts`: 16 named tables × 4 privileges + 24 named sequences × 2 privileges = exactly 112 rows, grantee `ghm_migrator`, grantor `ghm_schema_owner`, no grant option. Bootstrap mode is explicit and fails closed on any changed/missing/extra entry. The runner captures these ACL rows and uses that exact fingerprint before `SET ROLE ghm_schema_owner`.
- Updated runner non-production prefix allowlist to permit the new migration version, added it to `config/pending-migrations.production.json`, and added an in-transaction post-migration check rejecting any remaining migrator or PUBLIC table/sequence ACL before COMMIT. Added fingerprint and runner-contract tests, including rejection of modified/extra/PUBLIC/grantable ACL entries.
- The correction migration is in the correct version slot for the known production ledger max `20261109210000`. Existing production manifest `config/production-migration-batches.json` remains `[]`; this is not authorization to run production migrations.
- Important qualification status: GitHub Actions has not yet reported a run for latest commit `711a6058ed638b48368d01546267a1ed8bdad787` through the workflow-run lookup. Therefore none of these new code/migration/test changes are CI-qualified yet. Do not merge or run in production. Next step is trigger/obtain exact-head CI and resolve any compile, test, migration, or PostgreSQL qualification failures before advancing PR #333.
- No production DB/ACL/role/secret/environment/deployment/infrastructure changes. Production migration execution manifest remains `[]`.


## 2026-12-05 follow-up — CI #6051 exposed supplier prefix verifier bug; corrected on PR #333

- Exact-head PR CI for commit `711a6058ed638b48368d01546267a1ed8bdad787` ran as workflow #6051. `web-quality` passed. The `quality` job reached the supplier migration-15 checkpoint; the new ACL bootstrap and migration prefix application steps passed, but supplier checkpoint step 35 failed before checking the expected pre-v2 state.
- PostgreSQL service log gives the direct cause: `function ghm.gateway_update_business_supplier_classification(bigint,bigint,uuid,text,text,bigint,boolean) does not exist`. The verifier used `has_function_privilege(role, text_signature, 'EXECUTE')` for a function that is intentionally absent at the before-v2 checkpoint. PostgreSQL resolves the text signature and raises instead of returning false.
- Corrected `scripts/qualify-supplier-runtime-cutover-prefix.mjs` on existing PR #333 branch: it now uses `to_regprocedure($4) IS NULL THEN false`, and only calls `has_function_privilege` for the signed wrapper when it exists. This preserves the expected pre-v2 assertion and avoids changing migrations or ACL rules. Correction commit: `e12a7c6e25f58fe40236fc529674e97179f2e99f`.
- Latest branch head verified as `e12a7c6e25f58fe40236fc529674e97179f2e99f`; workflow-run lookup returned no run for that commit yet. Await exact-head CI before claiming qualification. PR #333 remains draft/unmerged. No production changes; production migration manifest remains `[]`.

## 2026-12-05 follow-up — exact-head CI #6052 passes supplier prefixes but full migration chain exposes remaining ACL state

- Exact-head PR #333 workflow run #6052 tested commit `e12a7c6e25f58fe40236fc529674e97179f2e99f`. `web-quality` passed.
- The quality job passed the legacy ACL bootstrap, migration prefix through migration 15, the pre-v2 supplier checkpoint, migration prefix through migration 20, and the post-v2 supplier checkpoint. This confirms the earlier verifier fix and supplier ordering checkpoints now pass on this exact head.
- The full disposable PostgreSQL migration chain then failed at the runner's final invariant: `Migration refused: direct ghm_migrator relation privileges remain after migration execution`. All later database qualification steps were skipped. This is a distinct failure from the previous before-v2 verifier issue.
- The new ACL correction migration revokes privileges from the 16 known historical tables and all sequences existing at that migration point. The end-of-chain failure means at least one direct `ghm_migrator` or PUBLIC relation ACL remains or is introduced later in the full chain. The exact remaining relation/privilege has not yet been identified; do not assume a new grant source without evidence.
- Next step: identify the exact remaining ACL by adding/using a diagnostic that returns the complete explicit ACL fingerprint immediately before the final invariant, on the disposable full-chain database. Then trace each remaining row to its migration/default-privilege source and extend the forward correction only if the source and production applicability are proven. Do not weaken the invariant or change production permissions.
- PR #333 remains open/draft/unmerged. No production database, ACL, role, secret, environment, deployment, or infrastructure changes. Production migration manifest remains `[]`.

## 2026-12-05 follow-up — full-chain failure now emits exact remaining ACL rows

- Reviewed exact-head PR #333 CI run #6052 (run ID `47534273129`, quality job `145718106367`). Migration prefixes through supplier migration 15 and migration 20 both passed, including both supplier Runtime ACL checkpoints. Full disposable migration chain failed at the final direct relation ACL invariant; later qualification steps skipped; web-quality passed.
- Changed only the failure diagnostic in `src/db/migrate.ts` on the existing PR #333 branch. Instead of reporting a boolean, the final invariant now includes each remaining row's relation name/kind, grantee (including PUBLIC), grantor, privilege type and grant-option state in the thrown error. The fail-closed invariant is unchanged. Commit: `7d7cf70bf808d5a7503bc43ca0491f0f6b8bc0fe`.
- This is diagnostic instrumentation only. It does not revoke additional ACLs, relax checks, or modify migrations/production. Await exact-head CI to identify the remaining ACL source from its emitted rows.
- PR #333 remains draft/unmerged. Production migration manifest remains `[]`; no production database, permission, role, secret, environment, deployment, or infrastructure changes.

## 2026-12-05 follow-up — CI #6053 caught TypeScript nullability in ACL diagnostic

- Exact-head CI run #6053 for commit `7d7cf70bf808d5a7503bc43ca0491f0f6b8bc0fe`: `web-quality` passed; `quality` failed at Build before database qualification. Compiler error: `src/db/migrate.ts(353,9): TS18047: remainingDirectRelationPrivileges.rowCount is possibly null`.
- Corrected the diagnostic guard to use `remainingDirectRelationPrivileges.rows.length > 0`, which is non-null and exactly reflects returned ACL rows. No security condition was relaxed. Commit on existing PR #333 branch: `a75cb98af984fef9cdd84f9d465504a07e01b074`.
- Await exact-head CI. PR #333 remains draft/unmerged. No production changes; manifest remains `[]`.

## 2026-12-05 follow-up — CI #6054 identified two later Commercial migration grant sources

- Exact-head CI run #6054 for `a75cb98af984fef9cdd84f9d465504a07e01b074` reached the full disposable migration chain. The final ACL diagnostic returned only Commercial evidence tables introduced by the November 16 migrations: `commercial_document_version`, `commercial_document_status_event`, `commercial_consent_event`, `commercial_document_approval_authority`, and `commercial_document_approval_authority_event`, plus their identity sequences. The rows were explicit SELECT/INSERT/UPDATE/DELETE and USAGE/SELECT grants to `ghm_migrator`, all by `ghm_schema_owner`, no grant option.
- Source confirmed directly in `20261116150000_create_commercial_consent_evidence.sql` and `20261116160000_add_commercial_document_approval_authority.sql`: both migrations explicitly grant direct DML/sequence privileges to `ghm_migrator`. These are pending migrations after the production ledger cutoff, not already-applied production history.
- Removed only those explicit `ghm_migrator` grants from the two pending migration files on the existing PR #333 branch. Comments now state that migration execution uses `SET ROLE ghm_schema_owner` and must not grant direct table/sequence ACLs to the migrator. Application/runtime/gateway ACLs were not added. Commits: `2c29e0c134cee7ee640c475645c6879aaf4b4070` and `d800548c2e8686c3113b772a5f90fe1d75b9f023`.
- Await exact-head CI on final branch commit `d800548c2e8686c3113b772a5f90fe1d75b9f023`. Do not call full-chain qualification passed until that run completes. This is a pre-production correction to pending migration source; no production DB/ACL/role changes or migrations executed. PR #333 remains draft/unmerged; production migration manifest remains `[]`.

## 2026-12-05 follow-up — CI #6056 clears migration chain and supplier cutover, test suite remains failing

- Exact-head PR #333 run #6056 tested `d800548c2e8686c3113b772a5f90fe1d75b9f023`. `web-quality` passed.
- In `quality`, all migration/security stages through full migration chain passed: historical ACL bootstrap; supplier prefix through migration 15; pre-v2 Runtime grant checkpoint; prefix through migration 20; post-v2 Runtime revocation checkpoint; full disposable migration chain; Business Analytics qualification; Auth Issuer principal; Actor Gateway principal; and storage provider/lifecycle qualification. This confirms the previously observed remaining Commercial direct ACLs were removed by correcting the two pending migration sources.
- The job then failed at the general `Test suite` step. Downstream Campaign/directory-review, Business Capability, other signed Gateway, supplier classification, Business profile, commercial settlement, migration audit, runtime boundary, and issuer cutover qualification steps were skipped. Therefore the full workflow remains red and PR #333 is not merge-ready.- Test-suite output captured in the workflow log is truncated to the last 300 lines by the workflow command; visible tail shows TAP cases through `1..1153` but not the failing assertion summary. The PostgreSQL error log contains expected negative-test permission denials and expected invalid-input errors; these are not evidence of the test failure. Do not attribute the failure to those database log entries. Next step: change the CI test command to preserve/upload the complete `tmp/test-suite.log` as an artifact on failure or print the explicit TAP failure summary and relevant failing test names, then rerun exact head. Do not weaken tests or skip suites.
- PR #333 remains draft/unmerged. No production DB/ACL/role changes or production migrations. Production migration manifest remains `[]`.

## 2026-12-05 follow-up — downloaded CI #6056 test artifact and corrected five stale contract tests

- Downloaded and inspected workflow artifact `ghm-test-suite-diagnostics` from CI #6056 (run `47535169463`, artifact `15938973060`). The full TAP log contains 1,167 tests: 1,162 passed, 5 failed.
- Failures were stale source-contract expectations caused by the intentional removal of direct `ghm_migrator` grants and the newer ACL bootstrap sequencing: tests 319 and 331 still expected the old grant text; test 391 expected the former single hard-coded migration-prefix comparison; test 392 expected the pre-bootstrap verifier invocation; test 396 expected the old error wording.
- Updated the corresponding tests to assert no direct commercial evidence grants, recognize the reviewed allowlisted prefix set, verify the exact legacy-ACL bootstrap precedes SET ROLE, and preserve the direct ACL rejection error assertion. Also corrected a duplicate obsolete assertion in the consent-evidence contract test. No tests were skipped or weakened; expectations now reflect the new least-privilege design.
- Commits on the existing PR #333 branch: `beaaa026ea793255a2b9ae897ac71486fa06bd2b`, `6e37bae4a7e400f1428fa67717f15d9ed7767537`, `5b9d5c48f1eb76ea2dc9251af6e68f86b5e994b4`, `bdb8a209b6e1b9f871e00afb61b3d3f39f434047`, `3324dd40f44b250a52fa869f5e157185c5363376`, and final correction `41bd18c35b870d4ceba2ee4e442aeef51ce5fd3b`.
- Await exact-head CI for `41bd18c35b870d4ceba2ee4e442aeef51ce5fd3b`; the general test suite and downstream qualification have not yet been rerun. Do not call PR #333 qualified or merge-ready. Production remains untouched; manifest remains `[]`.

## 2026-12-05 follow-up — CI #6062 exact failures isolated and contract tests corrected

- Exact-head CI #6062 for commit `41bd18c35b870d4ceba2ee4e442aeef51ce5fd3b`: web-quality passed. All migration/security qualification stages passed through storage lifecycle (including supplier prefix 15/20, full migration chain, Business Analytics, Auth Issuer/Actor Gateway principal checks, Worker smoke, Argon2id interoperability, storage, Connect Business provisioning, and Opportunity SQL). Test suite failed; later gateway/campaign/supplier/profile/commercial/issuer qualification stages skipped.
- Downloaded artifact `ghm-test-suite-diagnostics` (artifact ID `15939706017`) and inspected full `test-suite.log`: 1,164 passed, 3 failed, 1,167 total. Two Commercial migration contract tests matched role names in explanatory SQL comments rather than actual GRANT statements. Corrected both tests to strip full-line SQL comments before checking for grants.
- The migrator principal contract still expected obsolete `has_table_privilege`/`has_sequence_privilege` checks. The runner now intentionally uses explicit ACL catalog inspection; updated the contract to assert `direct_relation_privileges`, `aclexplode`, and `direct_relation_privilege_acl` instead. No production invariant relaxed.
- Commits on existing PR #333 branch: `57575bb0d247b94c7c4a20d6d42d80d65ad1eb99`, `1a49a6e5e2f836dca5061d6dd7f9b51ba23cd8ff`, `db1c2c440b392e245a30f5acdcf3ce5b0aa2e451`. Await exact-head CI for final commit `db1c2c440b392e245a30f5acdcf3ce5b0aa2e451`.
- PR #333 remains draft/unmerged. No production database/ACL/role changes or production migrations. Manifest remains `[]`.

## 2026-12-05 follow-up — CI #6065 only fails on stale pending-migration expectation

- Exact-head CI #6065 for `db1c2c440b392e245a30f5acdcf3ce5b0aa2e451`: migration and security stages all passed, including supplier prefixes 15/20, full migration chain, Business Analytics, Auth Issuer/Actor Gateway principal, Worker smoke, storage, Connect Business, Opportunity, commercial settlement, and the general test suite. `web-quality` passed.
- The only failing step was Migration audit policy tests. Full job log identifies two duplicate subtests (tests 10 and 15) named `production pending allowance is pinned to the reviewed pending migration set`. Actual manifest now correctly includes the new forward-only migration `20261109220000_revoke_legacy_migrator_relation_acl`, while the hard-coded `EXPECTED_PRODUCTION_PENDING_MIGRATIONS` fixture did not.
- Updated only the expected pending-set fixture in `scripts/migration-audit-checksum.test.mjs` to include that exact migration/version. The production pending manifest itself was already updated earlier and the separate production migration batch manifest remains exactly `[]`. Commit: `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3`.
- Await exact-head CI for `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3`. All other qualification stages passed on the prior head; do not claim final CI green until audit policy tests and downstream steps pass.
- PR #333 remains draft/unmerged. No production database/ACL/role changes or production migrations. `config/production-migration-batches.json` remains `[]`.

## 2026-12-05 follow-up — PR #333 exact-head CI #6066 fully green; hold at explicit batch-planning gate

- Exact-head CI #6066 for PR #333 head `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3` completed successfully. Both `web-quality` and `quality` jobs passed. Quality included migration prefix 15/20 supplier checkpoints, full disposable PostgreSQL migration chain, Business Analytics, Auth Issuer and Actor Gateway principal checks, Worker smoke, Argon2id interoperability, storage/provider/lifecycle, Connect Business provisioning, Opportunity SQL, full Node test suite, Campaign/directory-review, Business Capability, Saved Business, Business Hours, Trust Score, Business Logo, supplier classification/membership, Business profile, commercial settlement, migration audit policy tests, runtime boundary, and staged Auth Issuer cutover/rollback plus SECURITY DEFINER inventory comparison. Exact-head status is success.
- PR #333 is still open, draft, mergeable, and has no submitted reviews or unresolved inline review threads. Do not merge yet: the PR body explicitly lists a migration checksum / five-migration batch planning review as a required pre-merge gate. The production planner scripts/plan-production-migrations.mjs requires the dedicated read-only ghm_audit_login connection and verified TLS, and returns NO_AUTHORIZED_BATCH when config/production-migration-batches.json is []. That empty manifest is an intentional safety constraint and must remain unchanged; no production batch is authorized by this work.
- The migration-audit policy tests passing are not equivalent to a live read-only five-migration plan. Next step is a review-only five-migration plan using the existing dedicated read-only audit identity, with no SQL execution and no batch-manifest change. Only after that explicit gate is evidenced should PR #333 be marked ready and merged, consistent with the user's qualified-merge preference.
- No production DB/ACL/role changes, production migrations, secrets/environment changes, deployment, or infrastructure changes. config/production-migration-batches.json remains exactly [].

## 2026-12-05 follow-up — read-only planner gate checked; connector identity is not the required audit principal

- Rechecked PR #333: still open/draft/mergeable; exact-head CI #6066 remains successful; no submitted reviews or unresolved inline threads. The PR body still requires migration checksum / five-migration batch planning review.
- Inspected `scripts/plan-production-migrations.mjs`, its policy tests, the production pending allowlist, and batch manifest. Planner requires `session_user=current_user=ghm_audit_login`, `ghm_db`, `transaction_read_only=on`, verified TLS, explicit expected host, full source/ledger checksum reconciliation, and a selected review-only batch. `config/production-migration-batches.json` is exactly `[]`; do not alter it or infer authorization.
- Discovered the existing Render Postgres resource `ghm-db` (Frankfurt, `ghm_db`) and ran only a read-only identity probe. Render's query connector reported `session_user=ghm_app_user`, `current_user=ghm_db_user`, `current_database=ghm_db`, `transaction_read_only=on`. This is not the dedicated audit identity, so it is deliberately not used for the production planner or treated as acceptable substitute. No ledger query, privilege change, SET ROLE, migration, or write was attempted.
- Therefore the five-migration live planning gate remains outstanding. The exact safe next operation is for the user to run `npm run plan:migrations:production` from the GHM repository in an environment already configured with the existing dedicated `GHM_MIGRATION_AUDIT_DATABASE_URL`, `GHM_MIGRATION_AUDIT_DATABASE=ghm_db`, `GHM_MIGRATION_AUDIT_HOST`, and `DATABASE_SSL=true`; do not paste or disclose the URL/secret. With batch manifest empty, planner should report `NO_AUTHORIZED_BATCH` / `PLAN_ONLY_NOT_EXECUTABLE`; that is expected and does not authorize migration. Capture its read-only report for checksum/history review. If the gate specifically requires a selected batch, obtain explicit authorization before any manifest edit; do not change `[]` unilaterally.
- No repository changes to PR branch, no production ACL/role changes, no migration execution, no environment/secret changes, no deployment, no paid infrastructure. Production batch manifest remains `[]`.

## 2026-12-05 — PR #333 live read-only production planner reconciliation

PR #333 (`fix(db): defer supplier Runtime revoke until signed v2 cutover`) remains draft and unmerged. Its exact head is `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3`; CI run #6066 passed for that head. No review evidence or authorization to execute production migrations is implied by this planner result.

The live planner was built and run from the isolated worktree `C:\GHM-pr333-planner` at the exact PR #333 head. `npm ci` and `npm run build` succeeded. Installation reported three high-severity npm audit findings, and the `argon2@0.41.1` install script was not approved. No audit fix or script approval was performed.

The existing environment file was loaded using `DOTENV_CONFIG_PATH`; its contents and credentials were not printed or copied. The live database connection verified TLS and used `ghm_audit_login` against `ghm_db`. The transaction was read-only.

Live reconciliation results:
- Source migrations: 152
- Production migration ledger rows: 105
- Current source migrations applied: 95
- Ledger-only historical rows: 10
- Pending source migrations: 57
- Pending allowlist entries: 57; all pending entries accounted for
- Canonical checksum matches: 24
- Legacy CRLF checksum matches: 62
- Historical exception checksum matches: 9
- Checksum mismatches: 0
- Migration name mismatches: 0
- Retained historical entries verified: 10/10
- Unrecognized ledger-only entries: 0
- Redundant or orphaned production exceptions: 0
- Invalid or omitted pending allowlist entries: 0
- Actor Gateway principal preflight: passed

The planner executed zero SQL migrations. `execution_performed=false` and `production_execution_authorized=false`. The production pending-migrations manifest remains exactly `[]`. The planner returned `NO_AUTHORIZED_BATCH` and `PLAN_ONLY_NOT_EXECUTABLE`, with exit code 2 as expected for an empty execution manifest.

Scope limitation: this run establishes live read-only ledger, checksum, retained-history, principal, and pending-allowlist reconciliation. It did not select or simulate a five-migration batch. The five-migration prefix selection and compatibility review therefore remain outstanding. In particular, source-backed qualification must still establish caller-compatible cutovers, Runtime and Actor Gateway deployment compatibility, backup/restore evidence, and rollback readiness.

PR #333 must remain draft and unmerged until that five-migration batch planning and review evidence is complete. Do not mark the PR ready, populate the production manifest, or execute migrations without the required explicit approval and verified procedure.

No production SQL migration, database write, ACL or role change, credential or secret change, environment change, deployment, or infrastructure change was performed. No additional paid infrastructure was created.


## 2026-12-06 — Live read-only selection of the first five pending production migrations

- Re-ran a review-only first-five selection from the clean isolated PR #333 worktree at exact head `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3`, using the existing audit environment file through `DOTENV_CONFIG_PATH`. The live connection verified TLS, `session_user=current_user=ghm_audit_login`, database `ghm_db`, and `transaction_read_only=on`.
- Reconciled 152 source migrations against 105 live ledger rows. The live pending queue and production pending allowlist both contained 57 entries and matched exactly. The selection used the current live applied-version set and the current source checksums.
- The exact first five pending migrations selected in memory, in contiguous order, were:
  1. `20261109220000_revoke_legacy_migrator_relation_acl` — `0ce5a2c521649e3b82f491dbc1ba694eb9af6b41ac87a1290c7fee0aebd04c3b`
  2. `20261110010000_add_business_supplier_classification` — `f93653f3d4a1781f35857e51bb3e03e2ba4854572f3c80dd919183f08839518f`
  3. `20261110100000_create_account_onboarding_progress` — `02d83b812370a03a0783c0207ce82bd5d059b42e613ebb877e4e8753a772b2e0`
  4. `20261110120000_create_business_relationship_outcome_read_models` — `55de138511485a741197a728285c086645c9650c23e947bf4f97674e6ac24f6c`
  5. `20261110140000_allow_pending_storage_object_cleanup` — `3f53a312a073782f154f13d722f97f216ceba789115637748a747dd93bc1425c`
- The next pending migration is `20261110160000_add_admin_capability_catalogue_governance`, confirming the five-migration boundary. The selection used a temporary in-memory batch object only; `config/production-migration-batches.json` was not changed and remains `[]`.
- Source review of the five SQL files and related contracts confirmed: the first migration removes the known legacy direct migrator relation/sequence ACLs; supplier classification remains nullable/unresolved until explicit owner or administrator classification and is not Trust/capability evidence; onboarding progress is account-scoped with lifecycle constraints; relationship/outcome read models are Runtime SELECT-only; and storage deletion-pending supports pending uploads while service authorization remains in the application path before the database transition.
- Exact-head CI #6066 passed the full disposable PostgreSQL migration chain and the existing intermediate/supplier checkpoints. Important scope distinction: the existing intermediate checkpoint through `20261110160000` is not a checkpoint ending exactly after the five migrations listed above. The existing `qualify-first-five-migration-prefix.mjs` tests a different five-migration set and must not be cited as qualification of this live-selected production prefix.
- This run confirms live queue selection, contiguous-prefix identity, and checksums only. It did not apply or simulate the exact five-migration batch against a disposable clone. A dedicated disposable-prefix checkpoint and review of its post-migration state remain outstanding, as do current backup/restore and rollback evidence.
- The live transaction was read-only and rolled back. Zero SQL migrations were executed; `production_execution_authorized=false`; the committed production batch manifest remains exactly `[]`. No production database write, ACL/role/credential/secret/environment change, deployment, or infrastructure change occurred. No additional paid infrastructure was created.
- PR #333 remains draft and unmerged pending the remaining exact-prefix disposable qualification and other required review evidence. Do not populate the production manifest, mark the PR ready, merge, or execute production migrations based on this selection alone.
## 2026-12-06 — exact first-five pending production-prefix disposable qualification

- Live read-only selection from the dedicated `ghm_audit_login` identity on `ghm_db` selected the exact contiguous first five pending versions and checksums recorded in the preceding section. The next pending version is `20261110160000_add_admin_capability_catalogue_governance`; it is not part of this prefix.
- PR #333 (`fix/supplier-runtime-revoke-after-v2-20261205`) now includes a separate disposable PostgreSQL database, `ghm_first_five_pending_prefix_test`, cloned from the disposable baseline. CI applied migrations only through `20261110140000` and ran `scripts/qualify-production-first-five-pending-prefix.mjs`.
- Exact-head PR CI run `47630923311` on commit `85547c0c8b626cb9a50f2b10667417ff53a0e0a9` completed successfully on 2026-12-06. The syntax check, build, disposable database creation, exact five-migration apply, post-migration assertions, full disposable migration chain, and full quality job/test suite all passed.
- The post-migration qualification verified all five ledger versions/names/checksums against source; migration six was absent; direct `ghm_migrator`/PUBLIC relation ACLs were absent; supplier classification remained nullable with no default and the intended schema-owner/runtime function grants; onboarding table ownership, lifecycle constraints and Runtime privileges; four relationship/outcome tables as Runtime SELECT-only; and storage lifecycle constraint/function ownership and Runtime execution grant.
- This is non-production CI evidence only. It does not prove current production backup restore readiness, production rollback/recovery, production migration execution authorization, or approval of a live batch. No production SQL was executed, no production role/ACL/credential/secret/environment was changed, no deployment or infrastructure change occurred, and no paid infrastructure was added. `config/production-migration-batches.json` remains `[]`.
- PR #333 remains open, draft and unmerged. Reviews and review threads were empty at this checkpoint. Do not mark ready, merge, populate the production manifest, or execute migrations until independent review and current backup/restore plus rollback/recovery evidence are complete.

### Follow-up review — supplier cutover wording

- Independent source review of the supplier migration ordering confirmed that migration `20261110260000` installs the earlier three-argument Gateway wrapper while intentionally retaining the legacy Runtime EXECUTE grant; migration `20261111060000` installs the context-bound seven-argument signed v2 wrapper, checks schema-owner ownership, pinned `search_path`, and Actor Gateway EXECUTE, then revokes the legacy Runtime grant. Updated the intermediate migration comment and function description so they no longer claim Runtime access is already revoked before the later cutover.
- The documentation-only correction is on PR #333 head `20b285f1d529c7742ec0d6df31845002c6db3496`. Exact-head CI run `47631819790` was still initializing its PostgreSQL service when this handover note was written; it must pass before treating that latest head as CI-qualified. The previously qualified exact-prefix implementation remains proven by run `47630923311` on its preceding head.
- Current Render metadata confirms the existing Frankfurt `ghm_db` PostgreSQL 18 primary is available on the existing low-cost plan. Render reports scheduled maintenance at `2026-12-09T02:40:00Z` with a pending maintenance deadline `2026-12-14T09:00:00Z`. This metadata does not establish a fresh backup or successful restore. No backup/restore or rollback rehearsal evidence was available from the read-only Render metadata interface.
- PR #333 remains draft, open and unmerged, with no submitted reviews or review threads at this checkpoint. Production migration manifest remains `[]`. No production SQL, role/ACL, credential/secret/environment, deployment, or infrastructure change was made; no new paid infrastructure was created.


## 2026-12-06 follow-up — psql read-only transaction connection interruption

- The user attempted the minimal psql command `BEGIN TRANSACTION READ ONLY; SHOW transaction_read_only; ROLLBACK;`. On two attempts, the psql client reported that the server closed the connection unexpectedly during the command, then automatically reconnected. The subsequent `SHOW transaction_read_only` returned `off` on the new session; `ROLLBACK` warned that no transaction was in progress. These results do not show that the original transaction began.
- A Render-managed read-only query succeeded against `ghm_db` and returned `transaction_read_only=on`, PostgreSQL postmaster start time `2026-10-07T00:27:57.215Z`, and current database availability. Important identity limitation: the Render query connector used `session_user=ghm_app_user`, `current_user=ghm_db_user`, not `ghm_audit_login`; it is not a substitute for the dedicated audit identity.
- Read-only catalog inspection reported `ghm_audit_login` as LOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS, INHERIT, with no role-specific timeout override. Database defaults observed through the connector were `statement_timeout=0` and `idle_in_transaction_session_timeout=0`.
- Render metrics for 2026-12-06 09:45Z–10:00Z showed low CPU/memory and one active connection after 09:54Z; no evidence of a PostgreSQL restart was found. Logs show the audit login authenticated successfully from client `10.25.211.126` at 09:53:47Z; the only related warning retrieved was `there is no transaction in progress` at 09:53:48Z, consistent with the psql reconnect/reset sequence. No matching server FATAL/PANIC or postmaster restart evidence was found. A narrow 09:54:05Z–09:54:25Z log query returned no records.
- Conclusion: PostgreSQL availability and read-only execution through Render's managed query path are confirmed, but the cause of the interactive psql disconnect is unresolved. Do not repeat the BEGIN test or ACL CTE until the client/network path is investigated. Do not claim the original psql query ran in a read-only transaction. The earlier 112/112 ACL comparison remains SELECT-only evidence executed outside an explicit read-only transaction.
- No production writes, migrations, role/ACL changes, credential/secret/environment changes, deployments, or infrastructure changes were performed. The production batch manifest remains exactly `[]`; PR #333 remains draft/open/unmerged. Render query connector calls were read-only.


## 2026-12-06 follow-up — PR #333 exact-head CI, mainline drift, and recovery path

- Rechecked PR #333 at head `20b285f1d529c7742ec0d6df31845002c6db3496`. Exact-head GitHub Actions CI run `47631819790` (run number 6075) completed with conclusion `success`. This supersedes the earlier note that the run was still initializing.
- PR #333 remains open, draft, and unmerged. The current GitHub review and review-thread lists are both empty; independent review has not occurred.
- Compared the PR head with current `main` (`17c335b09fefd2e084d755f1770d36cb54138890`). The PR is 47 commits ahead and 26 commits behind. Comparing the merge base with `main` shows the 26 mainline commits changed only `docs/HANDOVER_2026-12-04_PRODUCTION_MIGRATION_PLAN.md`; no production migration, runner, or other PR-touched source file changed on main during that interval. This reduces source-overlap risk but does not replace refreshing the branch and rerunning exact-head CI before merge.
- PR #333 changes 18 files, including the production pending-migration allowlist, migration runner ACL preflight, the first-five qualification script, and supplier cutover migrations. The separate production execution manifest `config/production-migration-batches.json` remains `[]`; do not confuse the pending-migration allowlist with an authorized execution batch.
- The user's latest `\\conninfo` output confirms the interactive session is connected to `ghm_db` as `ghm_audit_login` over TLS 1.3 to the expected Render Frankfurt host. This does not resolve the earlier disconnect when attempting `BEGIN TRANSACTION READ ONLY`; do not repeat that test or claim the earlier ACL CTE ran inside an explicit read-only transaction. The 112/112 ACL comparison remains SELECT-only evidence, with zero missing and zero unexpected entries.
- Current Render database metadata still reports the existing Frankfurt PostgreSQL 18 primary as available on plan `0.1c-256mb`; maintenance is scheduled for `2026-12-09T02:40:00Z` with deadline `2026-12-14T09:00:00Z`. The available Render connector exposes metadata and read-only query operations only; it has no backup-export, backup-listing, PITR-recovery, or restore-drill operation. Therefore no current export or successful restore rehearsal has been evidenced through the connector.
- Render's current official recovery documentation describes the Dashboard Recovery page: on paid Postgres compute, PITR creates a separate recovery database instance (billable while it exists), while a logical export can be created and downloaded as a directory-format archive. Logical exports are retained by Render for seven days. For a no-new-paid-infrastructure rehearsal, prefer creating a fresh logical export in the Dashboard and restoring it to a newly created empty local PostgreSQL database; do not restore into production or an existing data-bearing database. If the instance is Free compute, Render's dashboard export/PITR availability differs and a local `pg_dump` path is needed instead. See https://render.com/docs/postgresql-backups.
- Next safe gates: obtain a fresh backup/export and complete a non-production restore rehearsal; obtain an independent review of the complete PR diff and migration ordering; refresh PR #333 against current mainline and rerun exact-head CI. Do not mark ready, merge, change the production execution manifest, execute migrations, or alter production roles/ACLs/credentials/secrets/environment.
- No production SQL migrations, writes, role/ACL changes, credential/secret/environment changes, deployments, or infrastructure changes were performed. No additional paid infrastructure was created.


## 2026-12-06 correction — existing Render logical export already downloaded and verified

- Correction to the immediately preceding 2026-12-06 note: it incorrectly said no current export had been evidenced and asked for a fresh export. Earlier handover evidence already records that the Render logical export was downloaded and verified: 65 `.dat` files, zero zero-byte files. Do not ask the user to create or download another export merely because the Render connector cannot list or inspect dashboard exports.
- The user has now confirmed the Render Recovery dashboard entry: export ID `1`, created December 2, 2026 at 6:05 PM, archive `.dir.tar.gz`. The user states this export was downloaded last week. The dashboard indicates export files are retained for at least seven days. Treat this as the existing recovery artifact, not a missing backup.
- The remaining recovery qualification is to verify the downloaded archive's exact local path and perform/record a restore rehearsal into a separate empty local PostgreSQL database, if that rehearsal has not already been completed. Preserve the existing archive and all local data; do not re-export, overwrite, or restore into production. Reuse the earlier 65-file/zero-byte verification rather than repeating it unless archive integrity or identity requires it.
- No new export was requested or created during this correction. No production database changes, migrations, restores, role/ACL changes, deployments, or paid infrastructure changes were made.


## 2026-12-06 operating instruction and recovery-gate reconciliation

- Standing user instruction reaffirmed: before every GHM task, suggestion, or decision, read the current authoritative handover first; after every task, update the handover with the actual outcome. Do not ask the user to repeat or redo completed work. Treat this as mandatory workflow, not an optional preference.
- Reviewed the complete current handover before proceeding. Existing evidence establishes the Render logical export was downloaded and verified (65 `.dat` files, zero zero-byte files); dashboard record is export ID 1, created 2026-12-02 18:05, archive `.dir.tar.gz`. No fresh export/download is required.
- Searched the entire current handover for restore execution evidence and found no `pg_restore` invocation, restore completion record, restored-database verification, or successful restore rehearsal. Therefore the archive's structural file-count check is established, but a completed restore rehearsal is not established by the available handover. Do not claim the restore was performed or that it remains definitely outstanding outside the recorded evidence.
- Current next recovery step is narrowly scoped: locate the already-downloaded archive and inspect whether an earlier restore output/log exists before performing any restore. Do not redownload/re-export, repeat the 65-file check, create paid infrastructure, or touch production. Any rehearsal, if required, must target a newly created empty local disposable database and preserve existing local databases and files.
- Reconfirmed PR #333 remains draft/unmerged; exact-head CI run 47631819790 succeeded; no independent reviews/review threads recorded; branch is 26 commits behind main, and the intervening mainline change was only this handover file. Refresh and rerun exact-head CI before any merge consideration. Production execution manifest remains `[]`.
- No production SQL, migration, restore, role/ACL, credential/secret/environment, deployment, or infrastructure action was performed in this task.


## 2026-12-06 correction — restore rehearsal was already completed on 2026-12-02

- Correction to the prior two notes: they incorrectly stated that no restore rehearsal was evidenced. Prior conversation evidence recovered on 2026-12-06 confirms the existing Render logical export was extracted and restored successfully on 2026-12-02. Do not ask the user to locate the archive, repeat the restore, or rerun the 65-file check.
- Original downloaded archive (earlier export): `C:\Users\zaidh\Downloads\2026-11-23T15_53Z.ghm-db-recoverydir.tar.gz`. Inspection directory: `C:\Users\zaidh\Downloads\ghm-db-recovery-inspection\2026-11-23T15_53Z\ghm_db`. The user verified 65 `.dat` files, 537326 bytes, zero zero-byte files; `pg_restore --data-only --file NUL` completed with exit code 0. That November inspection by itself did not include a restore.
- Completed isolated restore rehearsal on 2026-12-02 using the then-current Render export. Extracted dump directory: `C:\Users\zaidh\Downloads\ghm-db-recovery-inspection-2026-12-02\2026-12-02T16_05Z\ghm_db`. Target was local disposable database `ghm_recovery_verify_20261202` on PostgreSQL 18 at `127.0.0.1:5433`; log: `C:\Users\zaidh\AppData\Local\Temp\ghm-recovery-restore-2026-12-02.log`.
- The restore command used `pg_restore.exe --verbose --exit-on-error --single-transaction --no-owner --no-privileges -h 127.0.0.1 -p 5433 -U postgres -d ghm_recovery_verify_20261202 <dump-directory>`; exit code 0. Log size was 121940 bytes and its final output included foreign-key, row-security, and policy creation.
- Post-restore verification passed: database size 14 MB; schemas `ghm` and `public`; 64 tables, 1 view, 53 sequences, 224 indexes, 78 functions; zero invalid indexes and zero unvalidated constraints. Recorded result was `RESTORE_TEST_PASS_WITH_PRIVILEGE_VALIDATION_PENDING`.
- Therefore the isolated logical restore rehearsal is COMPLETE. The remaining qualification is the specifically noted privilege validation, not another backup download or restore. Preserve the existing target and log; do not rerun or drop/recreate the disposable database absent a separate reason and explicit user instruction.
- This evidence relates to the Dec 2 export and local isolated restore only. It does not itself establish production cutover rollback, current backup freshness relative to any later changes, or production migration execution authorization.
- No production database operation was performed as part of recovering this historical evidence. The user should not be asked to repeat already-completed export inspection or restore work.


## 2026-12-06 follow-up — exact scope of restore privilege-validation gap recovered

- Retrieved the original 2026-12-02 restore conversation rather than inferring from the status label. The exact reason for `RESTORE_TEST_PASS_WITH_PRIVILEGE_VALIDATION_PENDING` is that the successful restore deliberately used `--no-owner --no-privileges`. It restored schema/data/object definitions but did not restore production object ownership or ACL/grant metadata. Therefore the disposable restored database cannot by itself prove production owners, grants, role memberships, schema privileges, function EXECUTE ACLs, or default privileges.
- At the time of the restore, the local PostgreSQL instance had roles `ghm_schema_owner`, `ghm_runtime`, `ghm_migrator`, and `postgres`; roles `ghm_db_user`, `ghm_actor_gateway`, `ghm_auditor`, and `ghm_app_user` were absent. This role inventory is historical and must be rechecked before any later local role/ACL test; do not create roles merely to make the restore look production-like.
- The original conversation also records that exact restored-table row counts and a read-only comparison with production were not completed. PostgreSQL 18.7 compatibility was also not tested; the local restore ran on PostgreSQL 18.6. No privilege-validation checklist, owner/grant/schema ACL/default ACL query outputs, or exact production-vs-restore row comparison were recorded as completed.
- Consequently, completed work is the successful isolated schema/data restore and structural verification only. Remaining evidence gaps are: (1) compare restored table row counts against production using read-only production queries and local restored-database queries; (2) independently verify expected production ownership/role/ACL/default-privilege contracts against current source and read-only production catalog evidence. Because restore intentionally omitted ownership and privileges, do not claim the restored database reproduces production security state. Do not add local roles or apply grants to the restored database as a substitute for production evidence.
- No production SQL, migrations, roles, grants, ACLs, credentials, secrets, deployments, or infrastructure were changed while recovering this historical context. No local database mutation was performed.


## 2026-12-06 follow-up — production read-only catalog and exact row-count snapshot

- Before this task, reread the authoritative handover (blob `219cbd9d8c0e8bd47ec1b732d95c04e5f7435526`), PR #333 state, review list, and review threads. PR #333 remains open/draft/unmerged, 47 commits ahead / 26 behind its recorded base at the previously confirmed checkpoint; reviews and threads remain empty. No PR or production execution state was changed.
- Queried Render's managed read-only route for the current production catalog. The query route reports `session_user=ghm_app_user`, `current_user=ghm_db_user`, database `ghm_db`, `transaction_read_only=on`. This is not the dedicated `ghm_audit_login` identity and must not be represented as an audit-login query.
- Production catalog snapshot: `ghm` schema owner is `ghm_schema_owner`; `public` schema owner is `ghm_db_user`. All returned `ghm` relation owners were `ghm_schema_owner`; returned legacy `public` tables/sequences were owned by `ghm_db_user`. The query also showed the current schema ACLs, relation ACLs, global/schema-specific default ACL entries, and role memberships. In particular, direct `ghm_migrator` ACLs remain on several existing commercial/country/currency/opportunity relations and sequences, consistent with the not-yet-applied first pending migration whose purpose is to revoke the exact legacy ACL fingerprint. The first migration's 16-table + all-sequences revoke remains pending; do not infer that its post-migration state is already live.
- Current role membership snapshot includes `ghm_db_user` membership/administrative grants for `ghm_schema_owner`, `ghm_migrator`, `ghm_runtime`, `ghm_payment_provider`, `ghm_actor_gateway`, `ghm_auditor`, `ghm_audit_login`, and `ghm_auth_issuer`, with differing admin/inherit/set options. These are observed catalog facts, not an approval or recommendation to change them. No membership or role attributes were modified.
- A first exact-count attempt across every `ghm`/`public` table failed read-only with permission denied on `ghm.ghm_schema_migrations`; no data changed. A second exact-count query was explicitly filtered to tables for which the managed query identity has SELECT privilege and succeeded, returning exact counts for 42 accessible tables. The inaccessible tables are excluded, so this is a partial production baseline, not a full 64-table restore comparison. The exact 42-table output was returned in the 2026-12-06 conversation; it includes, among others, account_external_identity 14, account_identity 22, authentication_session 15, business 16, business_membership 3, capability 9, commercial_payment_attempt 1, country 1, currency 1, opportunity_type 11, and public.users 2; remaining returned accessible tables were zero.
- The production catalog query also found `storage_mark_deletion_pending(bigint)` owned by `ghm_schema_owner`, pinned `search_path=pg_catalog, ghm`, Runtime EXECUTE true and PUBLIC EXECUTE false. The four other named supplier/commercial functions were not returned by that query (no matching function rows), so no conclusion about their ACLs is recorded.
- The exact-count result is now ready to compare against the existing local restored database, but the local database cannot be queried from the Render connector. It remains necessary to run a read-only local count query against `ghm_recovery_verify_20261202` and compare only matching table names. Do not repeat the production query or attempt to access restricted tables using the managed query identity. The separate production ownership/ACL/default-privilege review still needs a source-backed expected-state matrix; the raw snapshot alone is not a pass/fail.
- All queries were SELECT-only through Render's read-only managed route. No production writes, migrations, role/ACL/credential/secret/environment changes, deployment, restore, or infrastructure changes were performed. The production migration execution manifest remains `[]`.


## 2026-12-06 next-step instruction — local restored-database row-count query

- Re-read the authoritative handover before this task. The production-side exact row-count snapshot for 42 SELECT-accessible tables has already been captured via Render's read-only managed route. Do not repeat it.
- Next requested evidence is local-only: execute exact `COUNT(*)` queries against the already-restored disposable database `ghm_recovery_verify_20261202` on `127.0.0.1:5433`, PostgreSQL 18, using the existing local `postgres` role. Query all ordinary/partitioned tables in `ghm` and `public` so the returned output can be matched to the 42 production-accessible names. Use a read-only SQL statement; do not create roles, alter grants, write data, rerun restore, or drop/recreate the target.
- PowerShell command supplied in the 2026-12-06 conversation invokes the installed PostgreSQL 18 `psql.exe` with `-X -v ON_ERROR_STOP=1 -P pager=off`, and uses `query_to_xml` to obtain exact counts for each table. The user has not yet returned its output; therefore no local-vs-production row-count comparison or match result is claimed.
- After the user supplies output, compare only table names present in both datasets and record any mismatches. Production rows for tables inaccessible to the managed query identity remain unavailable; do not bypass those restrictions or call the 42-table comparison complete for all restored tables.
- No production queries, writes, migrations, restore operations, role/ACL changes, credentials/secrets/environment changes, deployment, or infrastructure changes were performed in preparing this local-only step. Production execution manifest remains `[]`.


## 2026-12-06 follow-up — local restored database exact row counts received

- User executed the requested read-only count query against the existing disposable restore `ghm_recovery_verify_20261202` on `127.0.0.1:5433`, PostgreSQL 18.6, as local `postgres`. Connection succeeded; the reported `transaction_read_only` setting was `off`, but the only SQL executed was a SELECT using `query_to_xml` and exact `count(*)` subqueries. No DDL/DML or restore operation was run.
- Local query returned 64 ordinary/partitioned tables across `ghm` and `public`. Nonzero counts included: `ghm.account_external_identity=14`, `account_identity=22`, `account_password_credential=2`, `authentication_session=15`, `business=16`, `business_external_mapping=3`, `business_membership=3`, `campaign=2`, `capability=9`, `commercial_event=1`, `commercial_payment_attempt=1`, `commercial_plan=1`, `commercial_plan_price=1`, `commercial_plan_version=1`, `commercial_subscription=1`, `country=1`, `currency=1`, `ghm_schema_migrations=105`, `opportunity_type=11`, `password_recovery_credential=1`, `quoteflow_migration_reset_enrollment=4`, `refresh_credential=37`, `storage_object=4`, and `public.users=2`. All other returned tables had zero rows.
- Local inventory totals: 64 tables (59 in `ghm`, 5 in `public`). These totals are not directly comparable to production's 42-table SELECT-accessible subset because production's first all-table count failed on permissions and the successful filtered query excluded inaccessible tables.
- The previously captured production output retained in the handover explicitly gives the same exact counts for `account_external_identity=14`, `account_identity=22`, `authentication_session=15`, `business=16`, `business_membership=3`, `capability=9`, `commercial_payment_attempt=1`, `country=1`, `currency=1`, `opportunity_type=11`, and `public.users=2`; remaining returned production-accessible tables were reported as zero. Thus these 11 named matching tables agree. The complete 42-row production result set was not preserved in the handover, so a defensible 42-of-42 comparison cannot be reconstructed from current recorded evidence. Do not rerun production counts merely to fill this documentation gap without first establishing a safe authorized route and need.
- Result: `PARTIAL_ROW_COUNT_MATCH` — 11 explicitly comparable named tables match; no mismatch identified in those comparisons. This is not a complete restore-vs-production row-count pass. Preserve the existing restored database and its contents.
- No production data, migrations, roles, grants, ACLs, credentials, secrets, environment, deployment, restore, or infrastructure were changed. Production execution manifest remains `[]`.

## 2026-12-06 follow-up — source-backed expected ownership and ACL matrix for first-five prefix

- Re-read the complete authoritative handover, objectives/working rules, PR #333 metadata, full PR patch, reviews and review threads before this task. PR #333 is still open/draft/unmerged; GitHub reports mergeable=false; 47 commits, 18 files; no reviews and no review threads. The current PR head remains 20b285f1d529c7742ec0d6df31845002c6db3496, base SHA eb57340d491b61ae044831748d554cce88287f60. Do not assume mergeability from exact-head CI alone.
- Retrieved and reviewed source SQL for the exact first five pending migrations and the two later supplier cutover migrations from the PR branch. The first-five source-backed target state is:
  1. 20261109220000_revoke_legacy_migrator_relation_acl: remove all direct privileges for ghm_migrator on the named 16 commercial/country/currency/opportunity tables and on all sequences in schema ghm. This is cleanup of the known historical ACL fingerprint, not a Runtime grant change.
  2. 20261110010000_add_business_supplier_classification: add nullable ghm.business.is_supplier; create ghm.update_business_supplier_classification(bigint,bigint,boolean) as SECURITY DEFINER owned by ghm_schema_owner, pinned search_path=pg_catalog, ghm, PUBLIC EXECUTE revoked, Runtime EXECUTE granted. Later migration 20261111060000 is responsible for revoking Runtime EXECUTE only after signed v2 Gateway wrapper prerequisites are proven.
  3. 20261110100000_create_account_onboarding_progress: create table owned by ghm_schema_owner; Runtime gets SELECT/INSERT/UPDATE only, explicitly no DELETE/TRUNCATE/REFERENCES/TRIGGER; identity sequence grants USAGE/SELECT to Runtime.
  4. 20261110120000_create_business_relationship_outcome_read_models: create relationship_type, business_relationship, outcome_type, outcome, all owned by ghm_schema_owner; revoke PUBLIC and ghm_migrator table privileges; Runtime gets SELECT only, with no write privileges.
  5. 20261110140000_allow_pending_storage_object_cleanup: preserve ghm.storage_object ownership; replace lifecycle constraint; create storage_mark_deletion_pending(bigint) SECURITY DEFINER owned by ghm_schema_owner, pinned search_path=pg_catalog, ghm, revoke PUBLIC and ghm_migrator, grant Runtime EXECUTE.
- Reviewed later supplier cutover source: migration 20261110260000 creates the legacy three-argument Gateway wrapper, owned by ghm_schema_owner, pinned search_path, Actor Gateway EXECUTE, Runtime EXECUTE revoked on the wrapper; it deliberately retains Runtime EXECUTE on the legacy direct function. Migration 20261111060000 installs the signed seven-argument context-bound wrapper, checks its owner/search_path/Gateway EXECUTE and verifies legacy Runtime EXECUTE still exists, then revokes PUBLIC and Runtime EXECUTE on the old function. This confirms the required two-stage ordering and that migration 2 must not revoke Runtime prematurely.- Queried current production via Render managed read-only route (query identity ghm_app_user / effective ghm_db_user, transaction_read_only=on) for the exact named objects and relevant functions. Observed current production state is the expected pre-first-five state: all 16 named legacy relations still carry ghm_migrator direct CRUD grants; commercial relations also have varying Runtime SELECT grants matching their pre-existing access; opportunity has Runtime SELECT/INSERT/UPDATE; no Runtime DELETE was observed on the queried tables. storage_object is owned by ghm_schema_owner with no explicit relation ACL. storage_mark_deletion_pending(bigint) is owned by ghm_schema_owner, pinned search_path, Runtime EXECUTE true, PUBLIC false. The new onboarding/relationship/outcome objects and supplier classification functions are absent from the queried production catalog, consistent with their migrations still pending.
- Important interpretation: current legacy ghm_migrator grants are NOT a deviation from the first-five postcondition; they are the precise precondition migration 1 is designed to remove. Do not manually revoke them. The production catalog output is a pre-migration baseline, not evidence that pending migrations have been applied.
- The expected-state matrix is now source-backed for objects and grants explicitly covered by these migration files. It does not yet validate every default ACL, every schema ACL, every role membership, or all 42 production row counts; those require separate scoped contracts. The restored DB's --no-owner --no-privileges option means it cannot be used to assert production ownership/ACL equality.
- No production SQL writes, migrations, role/ACL/credential/secret/environment changes, deployment, restore, or infrastructure changes were performed. All production queries used Render's managed read-only route. The production migration execution manifest remains exactly [].
## 2026-12-06 follow-up — exact production role-membership and function-default-ACL reconciliation

- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, the complete authoritative production migration handover, current main, PR #333 metadata/reviews/threads, exact PR-head CI, the production batch manifest, and the source contracts before this task. Current main at inspection: `7d983f9faa742b4a553ecc06be71b400b2451ed1`. PR #333 remains open, draft and unmerged at head `20b285f1d529c7742ec0d6df31845002c6db3496`; GitHub currently reports mergeable=true. It has no submitted reviews and no review threads. Exact-head CI run `47631819790` remains completed/success. Production manifest remains exactly `[]`.
- Queried Render `ghm-db` using the managed read-only query route. This route reports query results inside a read-only transaction; no production mutation was performed.
- Exact role memberships returned by `pg_auth_members` for the GHM roles:
  - `ghm_db_user` is a member of `ghm_schema_owner`, `ghm_migrator`, `ghm_runtime`, `ghm_payment_provider`, `ghm_actor_gateway`, `ghm_auditor`, `ghm_audit_login`, and `ghm_auth_issuer`. For all eight of these memberships, ADMIN=true, INHERIT=false, SET=false, except the additional Runtime membership below.
  - `ghm_db_user` is also a member of `ghm_runtime` with ADMIN=false, INHERIT=true, SET=true.
  - `ghm_migrator` is a member of `ghm_schema_owner` with ADMIN=false, INHERIT=false, SET=true.
  - `ghm_audit_login` is a member of `ghm_auditor` with ADMIN=false, INHERIT=true, SET=true.
  - No other memberships among these roles were returned.
- Source comparison: `src/db/migrator-principal.ts` (main blob `2d2a0705261cef9ab1bb4c91800fa5bf3b0eb25e`; PR branch blob `d101989da1eaaa11e6e6d26e230b12e01ae22227`) requires the migrator's sole direct membership to be `ghm_schema_owner` with ADMIN=false/INHERIT=false/SET=true, and no role memberships granted to `ghm_migrator`. The observed migrator membership matches those exact requirements.
- Important newly confirmed mismatch in the same source predicate: the runner also requires `schema_owner_membership_count=1`, where `src/db/migrate.ts` counts all `pg_auth_members` rows with `roleid=ghm_schema_owner`. Production currently has TWO such members: `ghm_db_user` (ADMIN=true/INHERIT=false/SET=false) and `ghm_migrator` (ADMIN=false/INHERIT=false/SET=true). Therefore the live value is 2, not the source-required 1. This means the current migration runner's preflight would reject the observed production membership shape if run unchanged. The earlier production planner's role-only preflight did not establish this runner-specific count predicate. Do not remove or alter the Render administrator membership, weaken the source predicate, or run the migration runner as a workaround. This needs a source/operational contract decision and a reviewed correction before any migration execution can be considered.
- Role attributes and effective schema/database privileges were also queried read-only. `ghm_actor_gateway` is LOGIN/NOINHERIT with no elevated flags, DB CONNECT=true/CREATE=false, `ghm` USAGE=false/CREATE=false. `ghm_schema_owner` is NOLOGIN/NOINHERIT with no elevated flags, DB CREATE=true, `ghm` USAGE/CREATE=true. `ghm_migrator` is LOGIN/NOINHERIT with no elevated flags, DB CONNECT=true/CREATE=false, `ghm` USAGE/CREATE=false. `ghm_runtime` is LOGIN/NOINHERIT with no elevated flags, DB CONNECT=true/CREATE=false, `ghm` USAGE=true/CREATE=false. `ghm_db_user` is LOGIN/INHERIT and has CREATEDB/CREATEROLE=true; these are observed Render administrator attributes, not a proposed change.
- Exact function default ACL rows for owners `ghm_schema_owner`, `ghm_db_user`, `ghm_migrator`, and `ghm_runtime`: only one row was returned, a schema-scoped `ghm_schema_owner` sequence default granting USAGE to `ghm_runtime`. There is NO global function default-ACL row for `ghm_schema_owner`. Current `src/actor-gateway/database-privileges.ts` explicitly treats absence of that global row as `unsafe_function_defaults=true`; migration `20261112050000_revoke_public_default_function_execution.sql` is the ordered source migration that creates the required global function default-ACL entry by revoking PUBLIC EXECUTE. This is a pending migration prerequisite, not permission to alter defaults manually.
- The same Actor Gateway source contract requires schema `ghm` USAGE, no schema CREATE, no direct relation privileges, the exact gateway function allow-list, no PUBLIC/Runtime execution of gateway functions, no unsafe function defaults, and all SECURITY DEFINER functions owned by `ghm_schema_owner` with pinned `search_path=pg_catalog, ghm, pg_temp`. Current production still lacks Actor Gateway schema USAGE and the gateway functions; the earlier catalog snapshot records legacy SECURITY DEFINER ownership/search_path exceptions. The global function default ACL and ordered security-definer normalizer are later migration prerequisites; do not hand-grant or hand-normalize.
- Conclusion: the observed migrator membership itself matches its exact source membership contract, but the runner's separate `schema_owner_membership_count` assertion conflicts with the extra Render administrator membership. The global function default-ACL prerequisite is also absent as expected before its pending migration. These are distinct findings and must not be conflated. No roles, memberships, grants, default ACLs, schema ACLs, functions, migrations, deployments, secrets, environment variables, data, or infrastructure were changed. No new paid infrastructure was provisioned.

## 2026-12-06 follow-up — migration runner assertion correction review

- Re-read the current authoritative handover (blob `07a4bec279a0ded1512b305ffaf44f4a45f04d5c`), GHM objectives, PR #333 metadata, its source branch, and runner/principal source before proceeding.
- PR #333 remains open, draft, and unmerged. Current head is `20b285f1d529c7742ec0d6df31845002c6db3496`; PR base SHA remains `eb57340d491b61ae044831748d554cce88287f60`. GitHub now reports `mergeable=false`. Do not edit or merge this stale branch until its base relationship is reconciled. It has 47 commits and 18 changed files; no reviews/threads were present in the immediately preceding review.
- Source inspection confirms `src/db/migrator-principal.ts` currently requires `schema_owner_membership_count: 1`. `src/db/migrate.ts` calculates this as the number of rows where `pg_auth_members.roleid = ghm_schema_owner`, i.e. the number of direct members of the schema-owner role. Production read-only evidence has two rows: the Render administrator `ghm_db_user` with ADMIN=true/INHERIT=false/SET=false, and `ghm_migrator` with ADMIN=false/INHERIT=false/SET=true.
- The same assertion separately requires `direct_membership_count: 1`, `migrator_member_count: 0`, `exact_schema_owner_membership: true`, and `schema_owner_direct_membership_count: 0`. The live migrator-specific membership values satisfy the intended least-privilege shape. The failing count is the broad schema-owner membership count, which unintentionally rejects the known Render administrator membership.
- Correct source direction is NOT to simply change the count from 1 to 2 or remove the assertion. The predicate should validate the exact permitted direct-member set of `ghm_schema_owner`: the migrator membership with ADMIN=false/INHERIT=false/SET=true, plus the Render administrator membership with ADMIN=true/INHERIT=false/SET=false; reject any additional member, duplicate/incorrect option tuple, and any extra membership granted to `ghm_migrator`. This keeps the preflight fail-closed and explicitly encodes the observed operational contract.
- No source edit was made in this task. The PR branch is not currently mergeable against its base, and the matching test file/test harness for `assertMigratorDatabaseIdentity` has not yet been positively located from the current branch tree. Editing without first locating and extending the exact existing unit tests would risk an untested security-preflight change. Next implementation step: inspect the branch tree and the current main-vs-PR diff/base relationship, locate all tests importing `assertMigratorDatabaseIdentity`, then implement the exact-membership predicate plus positive/negative tests on a properly refreshed continuation of PR #333. Preserve the current 47-commit history and all existing work; do not force-push, reset, or create a duplicate PR.
- No production role, membership, privilege, default ACL, data, migration, deployment, secret, environment variable, or infrastructure was changed. Production manifest remains exactly `[]`.

## 2026-12-06 follow-up — PR #333 base reconciliation and existing test discovery

- Re-read the authoritative handover, objectives, current PR metadata, exact PR patch, changed-file list, PR branch source and tests before acting.
- Corrected prior assumption: the exact existing unit-test files WERE present on the PR branch and are now positively located: `src/db/migrator-principal.test.ts` (blob `34226abfc3338891f9ff14a5e5ba233a771f8623`) and `src/db/migrator-principal-contract.test.ts` (blob `e608e6878463413fa4936feca829ad18db5fd2e6`). The previous statement that their harness had not been located was inaccurate.
- PR #333 branch `fix/supplier-runtime-revoke-after-v2-20261205` is at `20b285f1d529c7742ec0d6df31845002c6db3496`, 47 commits ahead and 37 commits behind current main `65e50d96742451d5fe34548a09100e68e05c2af3`. Crucially, comparing merge-base `eb57340d491b61ae044831748d554cce88287f60` to current main shows the 37 intervening main commits change ONLY `docs/HANDOVER_2026-12-04_PRODUCTION_MIGRATION_PLAN.md` (383 additions); no production source, migration, test, CI, or config files changed on main since the PR base. PR source conflict/mergeability state still reports false; do not force-push or overwrite the PR branch. Preserve all 47 commits and current branch head.
- Existing tests already cover migrator membership counts and ACL fingerprinting. The required follow-up is to change the current broad `schema_owner_membership_count=1` predicate into a fail-closed exact membership-set assertion: permit exactly `ghm_migrator` with ADMIN=false/INHERIT=false/SET=true and the observed Render `ghm_db_user` administrator membership with ADMIN=true/INHERIT=false/SET=false; reject any extra membership, duplicate, or altered option tuple. Keep separate checks for the migrator's own sole direct membership, no roles granted to migrator, no direct members of schema owner, and all role flags. Extend existing unit and contract tests with both allowed tuples and negative cases for missing/extra/wrong-option memberships. Avoid accepting an arbitrary count of two.- No source/test/CI/PR edits were made in this step. The only mainline changes since PR base are handover documentation, so a source-level refresh/rebase is not required to resolve source conflicts; GitHub's mergeable=false state still needs to be resolved by a safe non-force update/merge procedure after inspecting current refs and preserving the mainline handover. No PR branch ref was moved.
- Production manifest remains `[]`; PR remains draft/open/unmerged. No production roles, memberships, ACLs, default ACLs, data, migrations, deployments, secrets, environment variables, or infrastructure were changed.
- Handover correction: prior note saying the test harness was not positively located is superseded by this entry. The tests exist on the PR branch and are identified above.

## 2026-12-06 follow-up — PR #333 exact schema-owner membership predicate implemented

- Re-read the latest authoritative handover, GHM objectives, PR #333 metadata, branch files and existing unit/contract tests before editing. PR #333 was open/draft/unmerged at the start; preserved branch `fix/supplier-runtime-revoke-after-v2-20261205`.
- Implemented the runner correction on the existing PR branch (no new PR, no force-push/reset/rebase):
  - `src/db/migrator-principal.ts`: added `SchemaOwnerMembershipEntry`, `matchesExpectedSchemaOwnerMemberships`, and replaced the broad scalar `schema_owner_membership_count=1` assertion with exact set validation.
  - Exact allowed set: `ghm_db_user` ADMIN=true/INHERIT=false/SET=false and `ghm_migrator` ADMIN=false/INHERIT=false/SET=true. Array length and set equality reject missing, additional, duplicate and option-mutated entries.
  - `src/db/migrate.ts`: replaced the count-only SQL with a JSON aggregate of every direct member role and its ADMIN/INHERIT/SET tuple, ordered by role name. Empty membership set returns JSON [] and fails closed.
  - `src/db/migrator-principal.test.ts`: fixture updated and tests added for accepted exact set and rejected missing/additional/duplicate/wrong-option/undefined sets.
  - `src/db/migrator-principal-contract.test.ts`: verifies runner SQL captures member role and all three option fields.
- Sequential GitHub commits on the preserved PR branch:
  - `50c58eee2632f1885e5155c19c6de661c3bdb6bf` — add exact membership-set validator.
  - `8a4ac829eab0eb5e5ba8926aab2bd63110a4b763` — keep membership set out of scalar flag comparison.
  - `14fc76bf4620ae4ca9ebbc2c414398058e132e86` — query exact membership rows in migration runner.
  - `f48226b2a2d7c9036b1fab807792695fe691511f` — unit coverage.
  - `9a74b0c23ae3f115cf33ed294efbb99637c01d02` — contract coverage; current PR head at time of this entry.
- Re-fetched all four changed files from the branch. Static consistency checks found no stale `schema_owner_membership_count` references in principal contract/source, confirmed the new membership JSON query and fixture, and confirmed the package test script includes both compiled test files. These are source inspections only, not a local TypeScript build or test execution.
- Exact-head CI run `47638621020` was created for `9a74b0c23ae3f115cf33ed294efbb99637c01d02`; at handover time both `quality` and `web-quality` jobs were in progress. Do not describe CI as passed until final job conclusions are fetched.
- PR metadata after edits: open, draft, unmerged; head `9a74b0c23ae3f115cf33ed294efbb99637c01d02`; GitHub reported mergeable=true. The PR's 18-file existing scope and all prior work were preserved. No independent review or approval was added.
- Important caveat: exact allowed membership set is intentionally tied to the currently observed production Render administrator membership. Before any production migration execution, revalidate that the membership tuples remain unchanged; any legitimate future Render membership change requires reviewed source/test contract adjustment, not a runtime bypass.
- No production roles, memberships, grants, default ACLs, schema ACLs, functions, migrations, deployments, secrets, environment variables, data, or infrastructure were changed. Production migration manifest remains exactly `[]`. PR remains draft and unmerged; separate independent review, full qualification, recovery/rollback gates and explicit production execution authorization remain outstanding.

## 2026-12-06 follow-up — exact-head CI failure diagnosed and disposable role fixture corrected

- Re-read the current handover, GHM objectives, PR #333, exact-head CI jobs/logs, changed-file list, and workflow before making the next change.
- Exact-head CI run `47638621020` for prior head `9a74b0c23ae3f115cf33ed294efbb99637c01d02` completed with overall failure: `web-quality` passed; `quality` failed only at the isolated first-five-prefix migration application step. TypeScript build passed. Migration runner error was `invalid_flags=schema_owner_memberships`; all subsequent dependent migration/qualification steps were skipped. No production connection was used.
- Root cause established from `.github/workflows/ci.yml`: disposable role fixture created `ghm_db_user` but only granted it membership in `ghm_actor_gateway`; it did not create the production-observed `ghm_db_user -> ghm_schema_owner` membership. The new fail-closed validator correctly rejected that incomplete fixture. Production read-only evidence still shows the exact two-member schema-owner membership set.
- Corrected the fixture on the existing PR #333 branch by adding:
  `GRANT ghm_schema_owner TO ghm_db_user WITH ADMIN TRUE, INHERIT FALSE, SET FALSE;`
  alongside the existing migrator membership. Updated nearby comments to describe the bounded administrator membership. No other workflow fixture or role configuration was altered.
- Workflow update commit: `d32198128c59f13d1e1f7ec61858f12a2906472d`; new workflow blob `23eb3bcdc27198d595a64d6bc4e489d79b0b4eda`. Re-fetched the workflow and confirmed the grant is in the base disposable role setup before the database clone, so the exact first-five clone inherits the two memberships.
- PR #333 remains open/draft/unmerged, head now `d32198128c59f13d1e1f7ec61858f12a2906472d`. GitHub reported mergeable=false immediately after the workflow commit; do not force-push, reset, or merge. Exact-head CI had not yet appeared in the workflow-run API at the time of this entry; check again before claiming a rerun.
- No source logic changed in this follow-up. No production role/membership/ACL/default ACL, schema ACL, data, migration, deployment, secret, environment variable, or infrastructure was changed. Production manifest remains exactly `[]`.

## 2026-12-06 follow-up — corrected exact-head CI fully passed

- Re-read the current handover and GHM objectives before proceeding. PR #333 is still open, draft and unmerged; head `d32198128c59f13d1e1f7ec61858f12a2906472d`; GitHub reports mergeable=true. No reviews or review threads exist.
- Exact-head CI run `47638853013` (run number 6081) completed with overall `success` on the corrected head. Both jobs passed:
  - `quality`: passed all 163 steps. This includes TypeScript build, isolated least-privilege role creation, exact first-five pending production-prefix application and assertions, migration-15 and migration-20 supplier cutover checkpoints, complete disposable migration chain, and full test suite.
  - `web-quality`: passed all 17 steps, including web build/tests and dependency/security-sensitive toolchain checks.
- This confirms the disposable role fixture correction resolved the earlier `schema_owner_memberships` rejection. It is CI evidence only; no production migration or production permission change occurred.
- Reviewed the complete current PR changed-file list and patch (18 files). The PR includes the existing migration-ordering/ACL work plus the exact-membership runner guard, matching CI fixture, tests and first-five prefix qualification. The manifest file `config/pending-migrations.production.json` includes migration `20261109220000` as a pending allowlist entry; this is NOT the production execution manifest. The separate `config/production-migration-batches.json` remains `[]` per prior verified handover; do not confuse allowlisting with authorization to execute.
- PR description still records required gates: independent review of complete diff/migration ordering; current backup/restore evidence and rehearsed recovery/rollback; and separate explicit authorization for any production execution. No independent review has been submitted. The Render export shown by the user was created 2026-12-02 and the existing local restore DB `ghm_recovery_verify_20261202` was connected successfully on 2026-12-06 with 64 exact table counts collected; this is valuable restore evidence but it is not a fresh export as of 2026-12-06, nor a rehearsed recovery/rollback procedure. Do not ask the user to repeat the already completed restore connectivity/table-count checks.
- No PR merge, draft conversion, production execution, production role/membership/ACL/default ACL/schema/function/data change, deployment, secret/environment change or infrastructure change was performed. Production migration execution manifest remains `[]`.
- Next appropriate task is an independent, source-based review of the 18-file PR diff and migration ordering, recording any findings; keep PR draft until review and recovery gates are genuinely satisfied. No additional CI rerun is needed unless the head changes.

## 2026-12-06 follow-up — PR #333 source review and PR metadata refresh

- Re-read the authoritative handover, GHM objectives, current PR #333 metadata, full 18-file patch, relevant migration SQL, migration runner/principal guard, exact first-five qualification script, supplier checkpoint script, checksum tests, batch-contract tests, and both production migration configuration files.
- Current main has advanced 41 commits beyond PR base `eb57340d491b61ae044831748d554cce88287f60`; comparison confirms all 41 commits change only this handover document. No mainline source, migration, test, CI or configuration changes need incorporation. PR #333 head remains `d32198128c59f13d1e1f7ec61858f12a2906472d`; GitHub reports mergeable=true; open/draft/unmerged. No independent reviews or review threads exist.
- Exact-head CI run `47638853013` is fully successful: quality (163 steps) and web-quality (17 steps). The first-five disposable prefix, migration 15/20 checkpoints, full migration chain, and tests passed.
- Source review observations:
  - The new membership guard compares the exact two-member set and all ADMIN/INHERIT/SET options; the CI fixture now reproduces the observed production pair. Separate checks still enforce the migrator's sole membership and zero roles granted to migrator.
  - The first-five qualification script pins explicit non-production host/database, rejects `ghm_db` and NODE_ENV=production, verifies exact ledger versions/names/checksums, ensures migration six is absent, and asserts key ACL/supplier/onboarding/read-model/storage states.
  - Supplier migration ordering is coherent at the reviewed checkpoints: migration 15 retains legacy Runtime EXECUTE and has no signed v2 wrapper; migration 20 verifies wrapper owner, pinned search_path, Gateway EXECUTE, and only then revokes legacy Runtime EXECUTE. CI passed both checkpoint scripts.
  - Migration `20261111060000` installs context-bound v2 assertions, binds each operation context, restricts gateway functions to `ghm_actor_gateway`, and has a guarded supplier revocation. The exact-head disposable chain passed.
  - Commercial consent/document authority migrations `20261116150000` and `20261116160000` create unseeded append-only tables and constraints, add no application-role grants, and do not establish a legal approval/write workflow. Their inclusion is outside the narrowly stated supplier migration-ordering purpose and is a scope-review concern; PR body now explicitly discloses this. No application/legal activation is inferred.
  - `config/production-migration-batches.json` is exactly `[]`. `config/pending-migrations.production.json` is only a pending-migration allowlist and is not authorization to execute.
  - Existing Render export is dated 2026-12-02; user already connected local restore DB `ghm_recovery_verify_20261202` on 2026-12-06 and collected exact counts for 64 tables. This is evidence of an available restored copy, but not a fresh 2026-12-06 export or a rehearsed recovery/rollback procedure. Do not ask user to repeat completed restore connectivity/count checks.
- No independent approval exists. Source review is not a substitute for independent review. Do not merge or mark ready until independent review and recovery/rollback gates are met. User has not authorized production execution; no production mutation was performed.
- Updated PR #333 body to include the exact-head successful CI run, membership-guard correction, clear distinction between pending allowlist and execution manifest, remaining independent review/recovery gates, and explicit disclosure of the two unrelated commercial migrations. PR remains draft/open/unmerged and mergeable=true.
- No source, migration, CI or production configuration changed during this review. No production role/membership/ACL/default ACL/schema/function/data/migration/deployment/secret/environment/infrastructure change occurred. Production execution manifest remains exactly `[]`.

## 2026-12-06 follow-up — review ownership clarified with repository owner

- Repository owner explicitly clarified that this project has no separate independent reviewer: the working review is between the owner and ChatGPT. Do not continue to require an imaginary external reviewer or describe that as a blocker.
- Re-read the current handover, GHM objectives and PR #333 metadata before acting. PR remains open/draft/unmerged, head `d32198128c59f13d1e1f7ec61858f12a2906472d`, mergeable=true.
- Updated PR #333 description to accurately state that the complete 18-file diff and migration ordering were reviewed in this ChatGPT-assisted session with the repository owner; no separate independent review exists or is claimed. Review findings, including the two unrelated commercial consent/document-authority migrations, remain disclosed.
- CI and source qualification remain passed as recorded above. The only remaining pre-merge technical gate currently identified is a fresh logical export plus completion/recording of a rehearsed recovery and rollback procedure. Existing 2026-12-02 export and already-restored local database `ghm_recovery_verify_20261202` with 64 table counts are acknowledged; do not ask the user to repeat those completed checks.
- Keep PR draft until recovery evidence is completed and the owner decides to mark ready. No merge or production execution was performed. Production manifest remains `[]`; no production SQL, roles, grants, data, deployments, secrets, environment or infrastructure were changed.

## 2026-12-06 follow-up — isolated logical dump and restore rehearsal

- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, this authoritative handover, and current PR #333 metadata before recording the recovery result. PR #333 remains open, draft, unmerged and mergeable; head `d32198128c59f13d1e1f7ec61858f12a2906472d`, 18 changed files. No PR disposition or source change was made.
- Owner completed a second isolated local logical dump/restore rehearsal using the already-restored source database `ghm_recovery_verify_20261202` on local PostgreSQL 18.6 at `127.0.0.1:5433`. The dump was restored into a newly created, previously absent database `ghm_recovery_rehearsal_20261206`; the source database was not modified, and no existing database was dropped or overwritten.
- `pg_restore` output shows restoration of the GHM/public tables, sequences, defaults, data, constraints, indexes, triggers, foreign keys, row-security settings and policies. The subsequent exact table-count comparison returned 64 entries from the source and 64 from the rehearsal target, with no differences. The migration ledger count was 105 rows in each database.
- Retained artifacts:
  - Archive: `C:\\GHM-recovery-rehearsal-20261206\\ghm-recovery-rehearsal.dump`
  - Archive SHA-256: `2C31ABD13F10C3BC9016DB3612D20CF6B6FDB2A164EB11905FE8830113F89A88`
  - Restored database: `ghm_recovery_rehearsal_20261206`
- Scope and limitations: this rehearsal's dump was made from the existing local restore of the 2026-12-02 Render export, not from a new 2026-12-06 production export. The dump/restore used `--no-owner --no-acl`, so it validates logical schema/data restoration into an isolated database, not restoration of production object ownership, grants, role memberships, default privileges or the production security principal topology. Table row counts and ledger row count match; the ledger's individual version/name/checksum rows were not compared in this rehearsal. This is a repeatable local restore rehearsal, but it does not by itself complete the separate rollback-procedure rehearsal or prove recovery from a fresh production export.
- No production connection was used. No production SQL, role, membership, ACL, default ACL, migration, data, deployment, secret, environment variable, Render configuration, or infrastructure was changed. The production execution manifest remains exactly `[]`; PR #333 remains draft/unmerged.
- Next recovery evidence: obtain a fresh logical export from the current Render production database through the existing dashboard workflow, then validate that exact export in a new isolated restore target and record the verified archive hash, restore outcome, object/row/ledger comparisons and the explicit rollback steps. Do not repeat the already-completed 2026-12-02 restore connectivity/count checks or this successful local-copy rehearsal. Keep production execution unauthorized and the manifest empty.



## 2026-12-06 follow-up — Render dashboard logical export creation failed

- Owner attempted to create a fresh logical export for Render PostgreSQL resource `ghm-db` (resource ID `dpg-dag0sdtbedkc7389vi2g-a`) from its Recovery page. Render displayed: **“Failed to create export — Creating a export was unsuccessful. If this problem persists, contact support.”** The owner reported this at 2026-12-06 10:51:36Z.
- Current Render resource metadata was rechecked: database `ghm_db`, PostgreSQL 18, Frankfurt, plan `0.1c-256mb`, status `available`, not suspended. This does not establish why the export job failed.
- Render's public status page showed All Systems Operational, Frankfurt PostgreSQL Operational, and no incidents reported for 2026-12-06 when checked. This does not rule out a resource-specific export-job failure.
- Render's current Postgres backup documentation says only one export can be in progress per database; exports appear in the Recovery page when ready and are retained for seven days. The existing 2026-12-02 export and completed local restore/rehearsal remain as previously recorded. Do not repeat completed restore checks.
- No evidence currently identifies whether this failure is caused by a stale/in-progress export job, a resource-specific Render export backend failure, or another provider-side condition. No production database change, role/ACL change, migration, deployment, environment/secret change, plan upgrade, or infrastructure change was made.
- Next safe diagnostic: inspect the Recovery page's export history/status for any export still marked pending/in progress. If none is active and a retry produces the same error, open a Render support request from the dashboard, identifying resource `dpg-dag0sdtbedkc7389vi2g-a`, region Frankfurt, the exact error, and timestamp 2026-12-06 10:51:36Z; attach a screenshot with credentials/connection details redacted. Do not upgrade the plan or alter production configuration to work around this provider error.
- If Render cannot restore dashboard exports, the documented alternative is a direct `pg_dump` from a trusted local machine using the database's external connection URL, with credentials kept out of command history and logs; this is a separate backup path and should be planned with the existing audit/read-only role's actual privileges verified, not assumed.
- PR #333 remains open, draft and unmerged at `d32198128c59f13d1e1f7ec61858f12a2906472d`; production execution manifest remains exactly `[]`.

## 2026-12-06 follow-up — fresh Render logical export is now available

- Owner supplied the current Render Recovery page contents for ghm-db (dpg-dag0sdtbedkc7389vi2g-a). The Export table now shows a new entry created **December 6, 2026 at 12:50 PM GMT+2**, with a downloadable .dir.tar.gz file, alongside the earlier December 2, 2026 6:05 PM export.
- This supersedes the prior state in which the dashboard displayed “Failed to create export”. A fresh export is now visibly listed; it has not yet been downloaded, hashed, inspected or restored in an isolated target. Do not claim backup validation until those steps are completed.
- Next step: download the December 6 .dir.tar.gz export from the Recovery page and provide the archive in this conversation. Then inspect the archive, record its SHA-256, restore it into a new isolated local database (without dropping or overwriting existing restores), and compare schema/table counts and the individual migration ledger rows/checksums where feasible.
- No production database changes, role/ACL changes, migrations, deployments, environment/secret changes, plan upgrades, or infrastructure changes were made. PR #333 remains open, draft and unmerged at d32198128c59f13d1e1f7ec61858f12a2906472d; production execution manifest remains exactly [].

## 2026-12-06 follow-up — local-terminal verification path for fresh export

- Owner supplied the downloaded fresh Render export's local Windows path: `C:\Users\zaidh\Downloads\2026-12-06T10_50Z.dir.tar.gz`.
- The archive is to remain on the owner's machine. Do not ask for a chat attachment. The established workflow is to transfer only command output as text: inspect file metadata, calculate SHA-256 with `Get-FileHash`, enumerate the tar.gz contents with Windows `tar.exe -tzf`, and report the entry count, leading entries and `toc.dat` location. If the archive structure is valid, continue with a controlled extraction and `pg_restore --list`, then a restore into a new isolated local database.
- Assistant incorrectly asked the owner to attach the archive despite the established Free-plan/local-terminal workflow. Corrected: all archive inspection and restore operations are to be driven through the owner's local PowerShell terminal; only non-secret textual results are shared in chat.
- No archive inspection, extraction or restore has yet been run against the 2026-12-06 file. No production connection or mutation was made. Existing local restore databases remain untouched. PR #333 remains open/draft/unmerged at `d32198128c59f13d1e1f7ec61858f12a2906472d`; production execution manifest remains `[]`.

## 2026-12-06 follow-up — fresh Render archive integrity/listing check

- Owner ran the local PowerShell inspection against `C:\Users\zaidh\Downloads\2026-12-06T10_50Z.dir.tar.gz` (no chat upload). File exists and is 81,839 bytes.
- SHA-256: `E6228E2B3DBB24C627F195F718230C6E6F7A018444F52735AB3804CC30393A03`.
- `tar.exe -tzf` returned exit code 0 and listed 68 entries. Archive structure includes `./2026-12-06T10:50Z/ghm_db/` with `toc.dat` at `./2026-12-06T10:50Z/ghm_db/toc.dat` and numbered `.dat` members. This confirms the gzip/tar listing is readable; it does not yet validate the PostgreSQL TOC, restoreability, row counts or migration ledger.
- Next step: extract only into a newly named, previously absent local folder `C:\GHM-recovery-render-export-20261206`, verify the extracted TOC and data-file counts/zero-byte files, then run PostgreSQL 18 `pg_restore --list` against the extracted `toc.dat`. Do not overwrite an existing folder/database. If successful, restore into a new isolated database name, preserving both existing local recovery databases.
- No production connection or mutation occurred. PR #333 remains open/draft/unmerged at `d32198128c59f13d1e1f7ec61858f12a2906472d`; production execution manifest remains `[]`.

## 2026-12-06 follow-up — directory archive pg_restore invocation correction

- Owner extracted the fresh export successfully into `C:\GHM-recovery-render-export-20261206`. The single TOC is `C:\GHM-recovery-render-export-20261206\2026-12-06T10_50Z\ghm_db\toc.dat`, size 493,562 bytes. The database directory contains 65 `.dat` files and zero zero-byte files.
- The first `pg_restore --list` attempt passed the `toc.dat` file path. PostgreSQL 18 returned `expected format (1) differs from format found in file (3)`. This is consistent with passing the TOC file as though it were a standalone archive; Render's `.dir.tar.gz` export is a directory-format archive and `pg_restore` must be given the directory containing `toc.dat`, not `toc.dat` itself. Therefore this error does not establish archive corruption. No restore was attempted.
- Next step: rerun `pg_restore --list` against the directory `C:\GHM-recovery-render-export-20261206\2026-12-06T10_50Z\ghm_db` and capture output/exit status. If that succeeds, inspect TOC entries before creating a new isolated local database. Do not restore until the directory-format listing validates.
- Archive SHA-256 remains `E6228E2B3DBB24C627F195F718230C6E6F7A018444F52735AB3804CC30393A03`; original archive size 81,839 bytes; tar listing exit code 0; 68 tar entries. No production connection or mutation occurred; existing recovery databases remain untouched. PR #333 remains open/draft/unmerged at `d32198128c59f13d1e1f7ec61858f12a2906472d`; production execution manifest remains `[]`.

## 2026-12-06 follow-up — fresh Render directory archive TOC validation passed

- Owner reran PostgreSQL 18 `pg_restore --list` against the extracted directory-format archive root `C:\\GHM-recovery-render-export-20261206\\2026-12-06T10_50Z\\ghm_db` (the directory containing `toc.dat`, not the TOC file itself).
- `pg_restore --list` exited with code 0. The returned TOC lists the GHM and public schemas' objects, including table definitions, 64 table-data entries, sequence definitions and sequence states, defaults, constraints, indexes, triggers, foreign keys, comments, row-security entries and policies. This establishes that PostgreSQL 18 can read the directory-format archive TOC; it does not yet prove that the archive can be fully restored or that restored ownership/ACL topology matches production.
- The downloaded archive remains `C:\\Users\\zaidh\\Downloads\\2026-12-06T10_50Z.dir.tar.gz`, size 81,839 bytes, SHA-256 `E6228E2B3DBB24C627F195F718230C6E6F7A018444F52735AB3804CC30393A03`. The extracted database directory has 65 `.dat` files and zero zero-byte files, as previously recorded.
- Next action: restore this exact export into a new, previously absent local PostgreSQL 18 database, preserving `ghm_recovery_verify_20261202` and `ghm_recovery_rehearsal_20261206`. Use `--no-owner --no-acl` for the isolated logical schema/data restore unless a separate role-topology rehearsal is deliberately prepared; explicitly record that this does not validate production owners, grants, role memberships or default privileges. After a successful restore, compare all table counts and the individual migration ledger version/name/checksum rows with the already recorded export/production evidence where available. If restore fails, preserve the partially restored target and its logs; do not drop it or overwrite an existing database.
- No production connection or mutation was made during archive listing. No production migration, role/ACL, secret, environment, deployment, or infrastructure change occurred. The production execution manifest remains exactly `[]`; PR #333 remains open/draft/unmerged at `d32198128c59f13d1e1f7ec61858f12a2906472d`.


## 2026-12-06 follow-up — fresh Render export restore attempt did not begin

- Owner ran the PostgreSQL 18 directory-format restore against the fresh Render export using target database `ghm_recovery_render_export_20261206` on local PostgreSQL 18.6 at `127.0.0.1:5433`. The target database was confirmed absent before creation and was then created successfully. The restore command used `--no-owner --no-acl --exit-on-error --verbose`.
- The restore invocation emitted only the PowerShell `NativeCommandError` wrapper around `pg_restore: connecting to database for restore`; the reported `$LASTEXITCODE` was `-1`. This is not reliable evidence of the native process exit status because PowerShell's native-stderr handling interrupted the command pipeline. The expected Tee-Object log path `C:\\GHM-recovery-render-export-20261206\\restore-20261206.log` was checked interactively; no file metadata or log content was printed before the separately submitted `else` statement was rejected as an unrecognized command. Therefore no usable restore log has been captured.
- A subsequent successful read-only catalog query against `ghm_recovery_render_export_20261206` returned zero ordinary tables, zero sequences, zero views and zero materialized views in both `ghm` and `public`; `pg_tables` returned zero rows, and neither `ghm.ghm_schema_migrations` nor `public.ghm_schema_migrations` exists. This target is empty, not partially restored. Preserve it; do not drop or reuse it.
- The fresh archive itself remains integrity/listing-validated: SHA-256 `E6228E2B3DBB24C627F195F718230C6E6F7A018444F52735AB3804CC30393A03`, 65 extracted `.dat` files, zero zero-byte files, and `pg_restore --list` against the directory-format archive root exits 0 and lists 64 table-data entries. These checks do not prove a successful restore.
- Next step: avoid PowerShell's native-stderr pipeline conversion by invoking `pg_restore` directly with stdout and stderr redirected separately to files (no `Tee-Object` pipeline), and capture `$LASTEXITCODE` immediately. Before retrying, confirm a new, unique local database name is absent; preserve the empty target `ghm_recovery_render_export_20261206` and all prior restore databases. Use the same archive root and `--no-owner --no-acl --exit-on-error --verbose`; inspect both redirected logs and the actual exit code before treating the restore as successful. Do not claim the fresh-export recovery gate complete until all 64 table counts and individual migration-ledger version/name/checksum rows are compared. This logical restore still will not validate production ownership, grants, role memberships or default privileges.
- This was local-only. No production connection, SQL, migration, role/membership/ACL/default-ACL, data, deployment, secret/environment, Render configuration or infrastructure change occurred. `config/production-migration-batches.json` remains exactly `[]`. PR #333 remains open, draft and unmerged at head `d32198128c59f13d1e1f7ec61858f12a2906472d`; no PR disposition or source change was made.

## 2026-12-06 follow-up — fresh Render export restore and data validation

- Owner completed a successful PostgreSQL 18.6 logical restore of the fresh Render Recovery export created 2026-12-06 12:50 PM GMT+2. Archive: `C:\\Users\\zaidh\\Downloads\\2026-12-06T10_50Z.dir.tar.gz`; SHA-256: `E6228E2B3DBB24C627F195F718230C6E6F7A018444F52735AB3804CC30393A03`; extracted directory-format archive root: `C:\\GHM-recovery-render-export-20261206\\2026-12-06T10_50Z\\ghm_db`.
- Restore target `ghm_recovery_render_export_20261206_retry01` was confirmed absent before creation. The earlier empty target `ghm_recovery_render_export_20261206` was preserved and not reused. Restore used PostgreSQL 18 `pg_restore --no-owner --no-acl --exit-on-error --verbose`, with stdout/stderr redirected separately to avoid PowerShell native-stderr pipeline handling. Native `$LASTEXITCODE=0`; stderr contained 120,794 bytes of verbose progress output; stdout was empty. No existing recovery database was dropped or overwritten.
- Read-only inventory on the fresh restore returned 64 tables (59 in `ghm`, 5 in `public`), 53 sequences (48 in `ghm`, 5 in `public`), one view and zero materialized views. This matches the previously recorded 64-table logical inventory.
- The initial XML-derived count query returned blank values despite successful execution; it was not used as evidence. A corrected direct `COUNT(*)` pass then ran inside `BEGIN TRANSACTION READ ONLY` / `COMMIT`, enumerated all 64 ordinary/partitioned tables and returned native psql exit code 0. The resulting per-table distribution matches the previously recorded 2026-12-02 restored database counts for all 64 tables, including all previously recorded non-zero counts: account_external_identity 14; account_identity 22; account_password_credential 2; authentication_session 15; business 16; business_external_mapping 3; business_membership 3; campaign 2; capability 9; commercial_event 1; commercial_payment_attempt 1; commercial_plan 1; commercial_plan_price 1; commercial_plan_version 1; commercial_subscription 1; country 1; currency 1; ghm_schema_migrations 105; opportunity_type 11; password_recovery_credential 1; quoteflow_migration_reset_enrollment 4; refresh_credential 37; storage_object 4; public.users 2. All other tables returned zero. No table count discrepancy was reported against the earlier recorded inventory.
- The restored migration ledger query returned 105 rows and displayed all version/name/checksum entries. Its oldest version is `00000000000000`; newest version is `20261109210000`, consistent with the previously recorded live read-only production ledger cutoff and the prior restored database's 105-row ledger count. The complete fresh-export ledger listing is present in the owner-supplied terminal output; a byte-for-byte SQL comparison of every ledger row against the prior local restore was not performed in this step, so do not claim that exact cross-database comparison.
- Recovery conclusion: the fresh 2026-12-06 export is now restore-validated for logical schema and table data, with all 64 table counts consistent with the previously verified 2026-12-02 restore. The successful restore and read-only count/ledger queries are local-only. Because `--no-owner --no-acl` was used, this does not validate production object owners, grants, role memberships, default privileges, or production security principal topology. It also does not by itself complete the separately required rollback-procedure rehearsal or prove production runtime recovery.
- Next recovery gate: record and rehearse the explicit rollback/forward-recovery procedure required by PR #333, without executing production migrations or ACL changes. Keep `config/production-migration-batches.json` exactly `[]`. PR #333 remains open, draft and unmerged at head `d32198128c59f13d1e1f7ec61858f12a2906472d`; exact-head CI run #6081 remains passed as previously recorded. Do not mark ready or merge until the remaining recovery/rollback gate is complete and the owner explicitly decides.
- No production connection or mutation was used for this restore validation. No production SQL, migration, role/membership/ACL/default-ACL, data, credential/secret/environment, Render configuration, deployment, restart, traffic or infrastructure change occurred. No additional paid infrastructure was created.

## 2026-12-06 follow-up — production migration transaction rollback semantics

- Re-read GHM objectives, the current production migration handover, PR #333 metadata/patch, and the exact migration runner/checksum source on the existing PR branch `fix/supplier-runtime-revoke-after-v2-20261205` at PR head `d32198128c59f13d1e1f7ec61858f12a2906472d`. PR #333 remains open, draft and unmerged; no PR disposition or source change was made.
- The exact selected first-five pending prefix remains the ordered set already recorded above: `20261109220000_revoke_legacy_migrator_relation_acl`, `20261110010000_add_business_supplier_classification`, `20261110100000_create_account_onboarding_progress`, `20261110120000_create_business_relationship_outcome_read_models`, and `20261110140000_allow_pending_storage_object_cleanup`. The production execution manifest remains exactly `[]`; no batch is selected or authorized.
- Source inspection of `src/db/migrate.ts` confirms the runner sets `ghm_schema_owner`, begins one transaction, acquires the transaction-scoped advisory lock, selects/applies the entire reviewed migration prefix, inserts each ledger row, checks the final no-direct-`ghm_migrator`/PUBLIC relation-ACL invariant, and only then commits. Any caught error before COMMIT executes `ROLLBACK`. `normalizeMigrationSqlForExecution` strips each migration file's own outer BEGIN/COMMIT wrappers so the migration statements remain inside the runner-owned transaction. Thus a failed in-flight batch is transactionally rolled back as a whole, including its ledger inserts and DDL/DML/ACL changes.
- This establishes the source-level **pre-COMMIT transaction rollback mechanism**. It is not yet a rehearsal of a deliberately failed first-five batch against a disposable clone. A failure after COMMIT is not undone by that transaction; recovery then requires restoring the verified pre-batch backup and a separately approved recovery/traffic-switch procedure. Do not invent compensating GRANTs or reverse migrations.
- The fresh 2026-12-06 Render export restore recorded immediately above validates logical restore and all 64 table row counts, but used `--no-owner --no-acl`; it does not rehearse restoration of production ownership/ACL topology or an application endpoint switch. The prior 2026-12-02-based dump/restore rehearsal is also local-only. Therefore the full post-COMMIT rollback/forward-recovery rehearsal remains outstanding.
- Next safe work: define a local-only failure-injection rehearsal for the exact first-five prefix using an isolated disposable database and the repository's existing migration runner/qualification path. It must demonstrate that a controlled pre-COMMIT failure leaves the original ledger, schema, data and ACL state unchanged, and preserve the target/logs. Separately document the post-COMMIT restore/forward-recovery decision path; do not connect to production, alter `config/production-migration-batches.json`, change production roles/ACLs, deploy, or switch traffic.
- No production SQL, migration execution, role/membership/ACL/default-ACL, data, secret/environment, deployment, Render configuration, infrastructure or paid-service change occurred.

## 2026-12-06 follow-up — local restore ownership and ACL preflight

- Owner completed a read-only PostgreSQL 18.6 catalog preflight against local database `ghm_recovery_render_export_20261206_retry01` on `127.0.0.1:5433`; native psql exit code was 0. The planner worktree `C:\\GHM-pr333-planner` was clean and detached at `0eabbaaf6025f8c126b257aa3f2fb541e71ae5e3`; no repository or database changes were made by the preflight.
- The logical restore was made with `pg_restore --no-owner --no-acl`. Accordingly, schema `ghm` and all 59 tables, 48 sequences and one view in it are owned by local `postgres`; the five `public` tables and five sequences are also owned by `postgres`. The `public` schema is owned by `pg_database_owner`; `ghm` is owned by `postgres`. No default ACL entries exist in this restored target. This is expected from the restore flags and is not evidence that production has no ACL/default-ACL configuration.
- Local cluster roles present from the inspected list: `ghm_migrator`, `ghm_payment_provider`, `ghm_runtime`, and `ghm_schema_owner`. `ghm_db_user`, `ghm_actor_gateway`, and `ghm_auth_issuer` are absent. The only returned membership affecting the inspected roles is `ghm_migrator` as a member of `ghm_schema_owner` with `ADMIN FALSE, INHERIT FALSE, SET TRUE`; the required bounded `ghm_db_user` membership is absent. Thus this restored database does not reproduce the exact production ownership/role-membership/ACL topology required by the migration runner.
- Do not run the migration runner or a first-five-prefix failure injection against this database. Do not attempt to repair it by reassigning ownership, inventing grants, or adding role memberships. Preserve it as the logical schema/data restore evidence.
- Re-inspection of PR #333 at head `d32198128c59f13d1e1f7ec61858f12a2906472d` confirms it remains open, draft and unmerged. Its exact first-five prefix CI qualification is a positive-path apply/assertion only. The runner source has a transaction-owned `BEGIN`/pre-COMMIT `ROLLBACK` path but no explicit failure-injection hook. The separate compiled runner whole-batch rollback qualification already recorded in the 2026-12-03 handover remains the existing negative-path evidence; do not repeat that generic test.
- Next safe step: inspect the original archive TOC's recorded object owners and ACL entries, then prepare a *new* isolated local rehearsal target with the exact required role/ownership topology before attempting a deliberately induced failure within the first-five prefix. Keep the existing restore databases untouched. Any local role creation or restore with owner/ACL preservation must be confined to the local PostgreSQL cluster and must not be represented as production validation. If the original archive cannot support faithful ownership/ACL restoration, stop and record the specific gap rather than fabricating it.
- No production connection, SQL, migration, role/membership/ACL/default-ACL, data, secret/environment, Render configuration, deployment, restart, traffic or infrastructure change occurred. `config/production-migration-batches.json` remains exactly `[]`; PR #333 remains open/draft/unmerged and no source or PR disposition was changed.

## 2026-12-06 follow-up — original Render archive ownership and ACL TOC verified

- Owner completed a read-only inspection of the original directory-format Render export at `C:\\GHM-recovery-render-export-20261206\\2026-12-06T10_50Z\\ghm_db`. PostgreSQL 18 `pg_restore --list` exited 0 and returned 755 valid TOC entries. The earlier zero-entry result was a PowerShell parsing error; the corrected numeric-object-ID pattern counted the TOC correctly.
- The TOC contains **zero ACL or DEFAULT ACL entries**. This is a statement about what the archive records; it is not a fresh query of production ACLs or default privileges. The TOC records object owners: 698 entries reference `ghm_schema_owner` and 57 reference `ghm_db_user`; the owner summary found 315 schema/table/sequence/view/function/procedure/type/domain entries owned by `ghm_schema_owner` and 27 owned by `ghm_db_user`. No TOC owner references were found for `ghm_migrator`, `ghm_actor_gateway`, `ghm_runtime`, `ghm_auth_issuer`, `ghm_payment_provider`, or `postgres`.
- This confirms the archive carries enough object-owner names to attempt a local owner-preserving restore, provided those owner roles exist in the isolated restore cluster. The archive does not encode cluster role definitions or role memberships, and its lack of ACL TOC entries does not supply those missing facts. Do not infer role attributes, passwords, memberships or production grants from this TOC.
- Production-observed exact direct membership set for `ghm_schema_owner` remains the previously recorded pair: `ghm_db_user` ADMIN=true / INHERIT=false / SET=false, and `ghm_migrator` ADMIN=false / INHERIT=false / SET=true. This is sourced from the earlier read-only production planner evidence and PR #333's fail-closed exact-set validator; it is not archive metadata. The runner/first-five rehearsal must reproduce that exact set only inside a new disposable local PostgreSQL cluster.
- Preserve all existing local databases and the current PostgreSQL cluster at `127.0.0.1:5433`; do not repair or reuse `ghm_recovery_render_export_20261206_retry01`. Next safe step: perform a read-only local host preflight for PostgreSQL 18 `initdb`/server binaries, a new isolated data-directory path, a free loopback port, and available disk space. If suitable, prepare a separate disposable cluster, create only the minimum local role topology from verified evidence, and restore the archive with owner preservation (omit `--no-owner`; there are no ACL TOC entries). Do not run the migration runner until the isolated cluster, restored owners, exact role attributes/memberships, and required first-five dependencies have each been verified. Do not represent this local rehearsal as production validation.
- Re-read current objectives and this handover before the next task. PR #333 was rechecked at head `d32198128c59f13d1e1f7ec61858f12a2906472d`: still open, draft, unmerged, mergeable; no PR disposition or source change. The production migration manifest remains exactly `[]`.
- No production connection or mutation, production role/membership/ACL/default-ACL change, migration, secret/environment, deployment, restart, traffic switch, Render configuration or infrastructure change occurred. No existing local database or role was changed by the TOC inspection.

## 2026-12-10 follow-up — Render-managed migrator membership guard correction

The production identity audit showed one incoming membership on `ghm_migrator`: `ghm_db_user` granted by `postgres`, with `admin_option=true`, `inherit_option=false`, and `set_option=false`. Amanda's Render handover identifies this as a Render-managed role relationship; it is not to be revoked manually.

The migration runner previously rejected this exact provider-managed membership by requiring `migrator_member_count=0`. The correction is confined to the identity preflight:
- The identity query now returns every incoming `ghm_migrator` membership with member role, grantor, and all three membership options.
- The validator expects exactly the one observed Render-managed membership above; missing, additional, duplicate, wrong-grantor, or changed-option memberships remain rejected.
- The expected dedicated membership from `ghm_migrator` to `ghm_schema_owner` and all other least-privilege checks remain unchanged.
- Unit and SQL-contract tests cover the exact accepted membership and rejection cases.

Implementation files committed to the existing PR #333 branch `fix/supplier-runtime-revoke-after-v2-20261205`; this remains a draft, unmerged change. The two implementation commits from the interrupted session were verified on the branch; the missing tests were then added. Exact commit IDs and CI result are to be recorded after final verification.

No production grant, role, migration, secret, environment setting, deployment, or infrastructure was changed. Batch 1 has not been executed. The production migration manifest and existing batch approvals are unchanged. Do not run Batch 1 until the corrected branch has passed exact-head CI and the approved production preflight is rerun.

### 2026-12-10 follow-up — disposable CI fixture correction and verification state

The first CI attempt on the membership-guard change failed in the exact-first-five disposable PostgreSQL migration step, before the test suite. Its database fixture had not created the observed Render-managed `ghm_db_user → ghm_migrator` membership, so the stricter preflight correctly rejected the fixture. The CI role setup now creates that exact membership with `ADMIN TRUE, INHERIT FALSE, SET FALSE`. No production role or grant was changed.

The SQL-contract test's grantor-join regex was also corrected to match the literal SQL alias join.

Commits:
- `994462d4d5c1cd6e7ec5cd9370546fd07898609a` — membership unit tests.
- `0afdaf64d7fa42b156206c54ada4498fe86a04d8` — SQL query contract assertions.
- `ddfaca13b9b45df43a495c11fc9f94664b5f8384` — disposable CI role fixture.
- `030d8d1e5be79c9f19b2e6922a71236511e52c70` — SQL-contract regex correction.
- `cf3db0d7c61a81fe91b2d7dff6528f364392a8f2` — this handover's prior implementation record.

The run on `0afdaf6` had a failed quality job at the disposable first-five migration prefix step; web-quality passed. The failure log identified the missing fixture membership and reported `invalid_flags=migrator_member_count,migrator_memberships`. The fixture and regex corrections above were committed afterwards. No subsequent workflow run was returned for the corrected commits at the time of this entry; therefore the correction is **not yet CI-verified**. Keep PR #333 draft and unmerged. Do not execute Batch 1 or alter production state until exact-head CI and the approved live preflight both pass.

Production migration manifest remains unchanged; no production SQL, role/ACL, secret, environment, deployment, or infrastructure change was made.

### 2026-12-10 follow-up — latest PR head and CI trigger limitation

Re-read this handover before continuing. Verified PR #333 is still open, draft, unmerged, base `main`, head `9936911f0f938a15010329b08d4442ee3f667893`. The branch contains the six expected changed files for this correction: migration identity query, identity validator, unit tests, SQL-contract test, CI disposable-role fixture, and this handover.

Source inspection confirms:
- the query returns the complete incoming `ghm_migrator` membership tuple including grantor and all membership options;
- the validator accepts exactly the observed Render-managed `ghm_db_user` membership and rejects missing/extra/changed tuples;
- the unit tests include missing, duplicate, wrong member, wrong grantor, and altered option cases;
- the disposable CI role fixture creates the same observed membership;
- the contract assertion now matches the actual grantor join.

No CI run is attached to the current head. The available GitHub actions in this session can inspect runs and rerun existing failed jobs, but do not expose a workflow-dispatch action. The only failed run available is the earlier run on `0afdaf64d7fa42b156206c54ada4498fe86a04d8`, before the fixture and regex corrections; rerunning that old run would not test the latest head. Therefore do not represent the latest correction as CI-passed. A new exact-head run must be triggered through GitHub Actions for PR #333, then inspected before proceeding.

No production work was performed. Batch 1 remains unexecuted; no live role, ACL, SQL, secret, environment, deploy, or infrastructure changes were made. PR remains draft and unmerged.

### 2026-12-10 follow-up — exact-head CI retrigger

The PR branch was rechecked before this action. PR #333 remains open, draft, and unmerged. This handover-only commit is intended to trigger the existing `.github/workflows/ci.yml` pull-request workflow on the latest branch head, because the prior failed run tested an earlier commit before the disposable CI fixture correction. No application code, production configuration, migration manifest, or database state is changed by this commit. The workflow run must be matched to its actual `head_sha` before treating any result as qualification. Batch 1 remains unexecuted.

### 2026-12-10 follow-up — SQL projection contract coverage; CI still not triggered

Added explicit SQL-contract assertions for the full `migrator_memberships` JSON projection: grantor role, admin/inherit/set options, and filtering to memberships granted on `ghm_migrator`. Commit: `156b2757b00eb67d36d2b462c9ac8884c2f403e6`.

The earlier handover-only commit did not start CI because the workflow excludes Markdown/docs changes. This SQL test change is not excluded by `paths-ignore`, but GitHub's run listing did not yet show a workflow run for the latest commit at verification time. Do not assume a run exists or that it passed. PR #333 remains open/draft/unmerged; no Batch 1 production action is taken. No live database or infrastructure state changed.

### 2026-12-10 follow-up — check latest PR head and available checks

Re-read handover, then queried PR #333 and GitHub Actions for the current branch. PR #333 remains open/draft/unmerged. Current PR head is `8921faf87716e14ef660ad687957de7b07540a90` (the handover-only commit after the SQL-contract test commit `156b2757b00eb67d36d2b462c9ac8884c2f403e6`).

The SQL-contract test commit did receive a successful Cloudflare Pages preview check, but that is not the GHM quality workflow. No `ci.yml` quality run exists for the SQL-contract commit or current PR head. The only available failed quality run remains run `48538425506` on older commit `0afdaf64d7fa42b156206c54ada4498fe86a04d8`, which predates the CI fixture and regex corrections. Do not rerun or present that stale run as validating current code. The GitHub connector in this session exposes workflow-run inspection and rerun of existing jobs, but no workflow-dispatch operation; the repository's `workflow_dispatch` trigger cannot be invoked through the available connected actions.

Check-run result for `156b275`: Cloudflare Pages success only; no quality check run. No claim of full CI pass is made. PR metadata reports `mergeable=false`; keep the PR draft/unmerged and inspect mergeability/conflict state before any merge consideration.

No production database action was taken. Batch 1 remains unexecuted; no production SQL, role/ACL, secret, environment, deployment, or infrastructure change was made.

### 2026-12-10 follow-up — execution handoff to Claude

Owner requested that the remaining execution be handed to Claude because the current ChatGPT GitHub connection cannot dispatch a fresh GitHub Actions workflow. This handoff is operationally limited to finishing and qualifying the PR #333 migrator-membership guard correction.

Verified immediately before handoff:
- Repository: `zaidhqdev-sys/GHM`.
- PR: `#333`, open, draft, unmerged; base `main`.
- Branch: `fix/supplier-runtime-revoke-after-v2-20261205`.
- Exact branch head at handoff: `4b5afd0e5eaff9e5833cced5f5945e35b5fcd006`.
- PR metadata reports `mergeable=false`; inspect conflict/mergeability details before any merge consideration.
- Existing workflow: `.github/workflows/ci.yml`; it has `workflow_dispatch` and `pull_request` triggers. Markdown/docs-only commits are excluded by `paths-ignore`, but the SQL-contract test commit is eligible.
- The available ChatGPT GitHub actions do not expose workflow dispatch. The old failed run `48538425506` belongs to commit `0afdaf64d7fa42b156206c54ada4498fe86a04d8`, before the disposable fixture and SQL-contract regex corrections; it is stale and must not be represented as current qualification.
- A successful Cloudflare Pages preview on `156b275` is not the GHM quality workflow.

Claude execution request:
1. Read this complete handover and PR #333 body/diff before touching anything. Check the current branch head again; do not assume the recorded SHA is still current.
2. Inspect the worktree and preserve all dirty/untracked files. Do not reset, clean, stash, force-push, or create another PR.
3. Verify the exact membership guard change in `src/db/migrate.ts`, `src/db/migrator-principal.ts`, its unit and SQL-contract tests, and the disposable Postgres fixture in `.github/workflows/ci.yml`. Confirm the fixture grant syntax is supported by PostgreSQL 18 and reproduces the production tuple exactly: member `ghm_db_user`, granted role `ghm_migrator`, grantor `postgres`, admin true, inherit false, set false.
4. Run the relevant local tests/typecheck and the exact disposable PostgreSQL first-five migration-prefix qualification. Fix only demonstrated defects, in the existing PR branch, with focused commits. Update this handover after each completed task.
5. Trigger `.github/workflows/ci.yml` on the latest branch head using authenticated GitHub Actions/gh CLI workflow dispatch or the repository's supported CI mechanism. Verify the run's `head_sha` equals the final branch head; inspect all quality and web-quality jobs/logs. A preview deployment is not a substitute.
6. If workflow dispatch is unavailable in Claude's environment too, stop and report the exact blocker and a complete manual trigger command; do not fake a passing result.
7. Keep PR #333 draft/unmerged. Its existing pre-merge recovery gate still requires a fresh logical export plus complete, recorded recovery/rollback rehearsal. PR metadata currently reports `mergeable=false`; investigate and report why, but do not merge or force-push.
8. Do not change production database roles/ACLs, run migrations, edit production manifest, rotate/set secrets, change Render environment, deploy services, or change infrastructure as part of this handoff. Batch 1 remains unexecuted.

No production changes were made by this handoff. The handoff is not a claim that CI passed or that the products are live.


### 2026-12-10 — Claude execution: local qualification of the migrator-membership guard

Verified before changing anything: PR #333 open, draft, unmerged; branch `fix/supplier-runtime-revoke-after-v2-20261205` head was `6dbbb986e8029c7c4ebf00433b08bb4aaacd0f90`; the working tree was clean. The guard diff (`src/db/migrate.ts`, `src/db/migrator-principal.ts`, their unit and SQL-contract tests, and the `.github/workflows/ci.yml` role fixture) was reviewed; no defect was found and no code was changed.

Local results (not CI):
- `tsc --noEmit` exit 0; `npm run build` exit 0.
- Focused tests (`migrator-principal`, `migrator-principal-contract`, `migration-runner-batch-contract`, `migration-batches`): 40 tests, 40 pass, 0 fail.
- Disposable PostgreSQL 18.6 (embedded, non-production). The CI role-setup SQL was extracted verbatim from `ci.yml` and applied. It reproduces the production tuple exactly: member `ghm_db_user`, role `ghm_migrator`, grantor `postgres`, admin true, inherit false, set false. The `GRANT ... WITH ADMIN TRUE, INHERIT FALSE, SET FALSE` syntax is valid on PostgreSQL 18.
- `npm run migrate` through `20261110140000` on that fixture: exit 0. `scripts/qualify-production-first-five-pending-prefix.mjs`: PASS (five ledger identities and checksums, migration six absent, ACL/supplier/onboarding/relationship/storage contracts).
- Negative check: with the membership revoked, the runner exits 1 with `invalid_flags=migrator_member_count,migrator_memberships`, so the guard rejects a missing membership.

Mergeability: GitHub reports `mergeable=false` (`dirty`). A local `git merge-tree` of the branch with current `origin/main` (`43e195f8`) shows a single content conflict, in this handover file only; all code merges cleanly. It is not resolved here and PR #333 is not to be merged.

CI status: no `ci.yml` run has been attached to the corrected head yet. A workflow dispatch is made for the exact final head after this commit; its run and `head_sha` are recorded in the next entry. Until then this correction is not CI-verified.

No production database, role, ACL, migration, manifest, secret, Render, deployment or infrastructure change was made. Batch 1 remains unexecuted.

### 2026-12-10 — exact-head CI result for the migrator-membership guard

`.github/workflows/ci.yml` was dispatched with `workflow_dispatch` on branch `fix/supplier-runtime-revoke-after-v2-20261205`. Run `48590674530` ran on `head_sha` `24c1fad6cc2aa3f83654af72741f8be537196fd7`, which is the final code head. Result: **success**. Job `quality` passed all 85 steps and job `web-quality` passed all 11, none failed or skipped. This includes the disposable PostgreSQL 18 exact-first-five migration prefix with the Render-managed `ghm_db_user → ghm_migrator` membership fixture. Run: https://github.com/zaidhqdev-sys/GHM/actions/runs/48590674530

This handover entry is a docs-only commit after that head; it is excluded by the workflow's `paths-ignore` and changes no code, so no further run is expected. The CI-verified code head remains `24c1fad6`.

Not changed by this: PR #333 stays draft and unmerged, with `mergeable=false` from the handover-file conflict with `main` (see the entry above). Its pre-merge recovery gate (fresh logical export and a recorded recovery/rollback rehearsal) is still required. No production database, Render, deployment, secret or infrastructure change was made. Batch 1 remains unexecuted.

## 2026-12-11 — conflict resolution record: original lines superseded by mainline in-place edits

The merge of `origin/main` into PR #333 kept every entry from both sides. Mainline had rewritten the lines below in place (base commit `eb57340d`, Amanda's original text); to avoid discarding either side's record, their original wording is preserved verbatim here with its base line number. The current mainline wording remains in its original position above.

```text
803: ## 2026-12-04 follow-up — correction: Connect Supabase catalogue is not a proven GHM Runtime caller
805: ### Scope correction
1606: - Used Render's read-only Postgres query action against Render `ghm-db` / `ghm_db`. The tool wrapped each query in a read-only transaction. Its connection identity was `session_user=ghm_app_user`, `current_user=ghm_db_user`, `transaction_read_only=on`; this was **not** the dedicated `ghm_audit_login` connection.
1607: - To evaluate the actual Actor Gateway target principal rather than the tool connection, fetched the committed `src/actor-gateway/database-privileges.ts` SQL (blob `76d1aa1e97e5da061830d5aee687d2c7b2758855`) and substituted the literal target role `'ghm_actor_gateway'` for each `session_user` reference. The database executed that unchanged predicate set read-only. This proves the catalog privilege state for the named role, but does not independently prove the running Render process's connection string/session identity.
1750: ### Branch record
1751: - Branch: `fix/business-profile-runtime-cutover-batch-order-20261205`
2000: - Service ID: `srv-dc09scl9el5s73fdgj1g`; existing Free web service in Frankfurt. No new service or infrastructure.
2001: - Service tracks repository branch `main`, with `autoDeploy=no` / trigger `off`; deploys must be deliberately initiated.
2409: | Runtime-to-Gateway caller wiring | Source route-by-route review completed for the domains in this register; production route fail-closed behavior exists for protected operations | Source only |
2410: | End-to-end authenticated/public smoke | Cannot be completed against a healthy production Gateway/Resource API pair yet | BLOCKED |
2412: | Fresh independent backup and restore evidence | Must be checked immediately before any batch/cutover; no new backup evidence in this register | NOT RECONFIRMED |
2413: | Manual rollback/forward recovery | Only cutovers with explicit paired files are marked paired below; others need an approved, rehearsed recovery plan | PARTIAL |
```

### 2026-12-11 — handover conflict resolved; mergeability verified

Verified before acting: PR #333 open and draft; remote branch head `1fd24ee4`; worktree clean. `origin/main` (`43e195f8`) differs from the PR base (`eb57340d`) only in this handover file.

Resolution: `origin/main` was merged into the PR branch with a normal merge commit (`9f450b012b0f4b21292881fcde2a23019f9eb1c5`); nothing was rebased, reset or force-pushed. The single conflict hunk was resolved as a union: mainline's 2026-12-05/06 entries first, then this branch's 2026-12-10 entries, with no entry dropped. Mainline had also rewritten 12 base lines in place; their original text is preserved verbatim in the appendix "conflict resolution record" at the end of this file, and mainline's current wording stays in place.

Verification: no conflict markers remain; every non-empty line from mainline's file is present in the result; the only non-empty branch-side lines absent from the main body are those 12 rewritten base lines, which are in the appendix. Code is unchanged: `git diff 1fd24ee4 HEAD` outside `docs/` is empty, so CI-verified code head `24c1fad6` still applies. GitHub reports `mergeable=true` (state `unstable` while checks settle). PR #333 remains draft and unmerged.

### 2026-12-11 — failure-injection rollback rehearsal (disposable PostgreSQL 18.6)

Local, non-production only: embedded PostgreSQL 18.6, database `rehearsal2` cloned from the CI role fixture (including the Render-managed `ghm_db_user → ghm_migrator` membership), the existing runner `node dist/db/migrate.js` on code head `24c1fad6`. No production connection of any kind.
1. Baseline run through `20261109220000` (the first migration of `prod-batch-01`; the runner only allows the reviewed non-production prefixes): exit 0, ledger 96 rows, latest `20261109220000`, 301 relations in `ghm`.
2. A deliberate failure was injected with an event trigger that raises on the ALTER TABLE in `20261110140000` (the last migration of the batch). Run through `20261110140000`: runner exit 1, `error: rehearsal: injected failure at migration 20261110140000`.
3. After the failed run, the catalog fingerprint (md5 over relations, owners, ACLs, function definitions and ACLs, columns, default ACLs and role memberships) was identical to the baseline (`bdfac76ec6d2298690771dfa705c1354`), the ledger was still 96 rows, and the objects created by migrations 2–4 (`update_business_supplier_classification`, `account_onboarding_progress`) were absent. The whole batch rolled back, including DDL, ACLs and ledger inserts.
4. Forward recovery: the injected trigger was dropped (fingerprint still identical), then the same run was repeated: exit 0, ledger 100 rows, latest `20261110140000`, both objects present.
Logs (local): `/tmp/claude-0/-home-claude/252e92a8-1150-5a19-93cb-8dbcfc2c7b21/scratchpad/r-base.log`, `r-fail.log`, `r-retry.log`; fingerprint SQL `fp.sql` in the same directory.

Scope and limits: this rehearses a pre-COMMIT failure of four of the five batch-1 migrations (the baseline had to include migration 1 because of the prefix allow-list); it is not a run against a restored production copy. A failure after COMMIT is not undone; recovery then needs the verified export and a separately approved procedure, which is not rehearsed here.

Finding (checked, no action needed): an earlier attempt that injected the conflict into an already-applied historical migration left 71 ledger rows after the failure, so some historical migration files evidently commit mid-run. All 57 pending migrations in the 13-batch manifest were scanned after the runner's normalization (comments, strings and `$$` bodies removed) for COMMIT, BEGIN, ROLLBACK, START TRANSACTION, SAVEPOINT, END and ABORT statements: 0 hits. The pending batches are therefore fully transactional. That scan is a one-off check, not a committed test.

Side effect noted: roles are cluster-wide, so an earlier negative test that revoked the `ghm_db_user → ghm_migrator` membership affected a later run until it was re-granted. It affected only the disposable cluster, which has since been stopped.

### 2026-12-11 — fresh logical export gate: NOT satisfied

This session has no database credential and the Render tools expose no export action, so a new logical export could not be created here and none was claimed. Existing evidence only: the owner's Render export of 2026-12-06 12:50 GMT+2 (restore-validated, 64 tables, 105-row ledger, `--no-owner --no-acl`), and the 2026-12-09 20:04:58Z export recorded in the Batch 1 approval package. The PITR window and the named operator are still unconfirmed. Production has not changed since (ledger still 105 rows ending `20261109210000`, no migration executed). Next blocker: the owner creates and verifies a fresh export immediately before any batch execution and confirms the recovery window. PR #333 stays draft and unmerged; Batch 1 remains unexecuted; no production, Render, secret, deployment or infrastructure change was made.

### 2026-12-11 — PR #333 merged to `main`; post-merge verification

Authorized by the owner, including acceptance of a possible Cloudflare Pages redeploy of identical web content. Before merging: PR #333 head `703264bda75e7c4f81280204dabc0c53b43779f1`, open, `mergeable=true`, state `clean`; `quality`, `web-quality` and Cloudflare Pages all success on that head. The PR was marked ready for review and merged with a normal merge commit (merge method `merge`, guarded by the expected head SHA). No force-push, rebase or history rewrite.

Merge: PR #333 `merged=true`, 2026-12-10T22:14:13Z (2026-12-11 00:14 SAST). Merge commit on `main`: `83a7e3261cce7ab8c7503519550aa513fc63022c`; parents `43e195f89f28188da5fc29d426f7429988082284` (previous `main`) and `703264bd` (PR head). Verified an ancestor of `origin/main`. The tree of `main` at the merge commit equals the tree of `703264bd` (`9208f629`); no non-`docs/` difference from CI-verified code head `24c1fad6cc2aa3f83654af72741f8be537196fd7`.

CI evidence:
- Exact-head workflow-dispatch run `48590674530` on code head `24c1fad6`: success; `quality` 85/85 steps, `web-quality` 11/11. This includes the disposable PostgreSQL 18 first-five migration prefix with the Render-managed `ghm_db_user → ghm_migrator` membership fixture.
- Final PR head `703264bd`: `quality`, `web-quality` and Cloudflare Pages success.
- Post-merge push run `48660199873` on `83a7e326`: see the result lines appended below.

Cloudflare Pages (project `ghm`, GitHub integration). Confirmed: the check run on `83a7e326` completed with success and reported "Deploy successful" with a `*.ghm-cu1.pages.dev` URL. Unknown: whether `main` is the project's production branch, so whether this was a production or a preview deployment is not established (Cloudflare dashboard and GitHub webhook listing are not reachable from this session). The PR changed nothing under `web/`, `public/` or `workers/`, so any production redeploy rebuilt identical web content.

Merge side effects inspected beforehand: `ci.yml` is the only workflow (disposable-database tests; the Worker step is `wrangler deploy --dry-run`; no deploy step, no secrets). All seven Render services have `autoDeploy=no`, so merging cannot deploy the Auth Issuer, Actor Gateway or Runtime, and no migration runs on merge.

Recovery-gate limitations (merging did not satisfy them):
- The rollback rehearsal covered a pre-COMMIT failure of migrations 2–5 of `prod-batch-01` on disposable PostgreSQL 18.6, from a baseline that already included migration 1. It was not the complete five-migration batch and not from a production-restored baseline.
- A failure after COMMIT is not undone by the runner; recovery needs a verified export and a separately approved procedure, which is not rehearsed.
- The fresh logical export required immediately before production batch execution has not been made. Existing exports: the owner's 2026-12-06 export (restore-validated, `--no-owner --no-acl`) and the 2026-12-09 20:04:58Z export.

Batch 1 remains unexecuted and blocked on: the fresh logical export, a confirmed recovery (PITR) window, a named operator, and an authorized migrator credential. No production migration, database, role/ACL, credential, secret, Render, deployment or backend change was made.

Post-merge CI result, run `48660199873` (push, `head_sha` `83a7e3261cce7ab8c7503519550aa513fc63022c`): **success**, completed 2026-12-10T22:18:57Z. `quality` success (85/85 steps), `web-quality` success (11/11). Check runs on the merge commit: `quality` success, `web-quality` success, Cloudflare Pages success.

### 2026-12-11 — PR #334 (docs-only handover audit update) merged

PR #334, head `02cebbbea26b5307c903875c2b538690fdc4dc48` (based on `main` `83a7e326`), was verified open, `mergeable=true`, state `clean`, with a one-file diff (`docs/HANDOVER_2026-12-04_PRODUCTION_MIGRATION_PLAN.md`, 24 additions, 0 deletions; Cloudflare Pages check success) and merged by the owner's approval with a normal merge commit (guarded by the head SHA). Merge commit on `main`: `48c1fd73082eb67b0e07086726278a60f1af357e` (parents `83a7e326` and `02cebbbe`), merged 2026-12-10T22:23:02Z (2026-12-11 00:23 SAST). No force-push or history rewrite; all existing handover entries preserved. No production migration, database, credential, Render, secret, deployment or infrastructure change. Batch 1 remains unexecuted and blocked on the fresh logical export, a confirmed recovery window, a named operator and an authorized migrator credential.

### 2026-12-11 — dependency security fix: local validation (proposed in a dedicated PR; merge not yet performed)

Prepared on local branch `security/lockfile-ws-engineio-20261211` from `main` `48c1fd73082eb67b0e07086726278a60f1af357e` in a separate worktree. Change: lockfile-only. `package.json` is unchanged. `npm audit --omit=dev` on `main`'s lockfile reported 3 high-severity advisories (`engine.io`, `ws`, `socket.io-adapter`). The change bumps `engine.io` 6.6.10→6.6.13, `socket.io-adapter` 2.5.8→2.5.9 and `ws` 8.21.3→8.23.2 (and their `ws` range in the two parents from `~8.21.0` to `^8.23.0`). The lockfile also flags the local `ghm-worker-body-parser-stub` link as dev-only, matching its `devDependencies` entry; this is an npm normalization with no runtime package change.

Local validation (disposable PostgreSQL 18.6, CI role fixture and CI environment values):
- `npm ci`: exit 0 (lockfile consistent with `package.json`). `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities.
- `npx tsc --noEmit`: exit 0. `npm run typecheck:worker:actor-gateway`: exit 0.
- First `npm test` on an unmigrated database: 1,155 of 1,156 passed; the one failure was `Connect service assertion replay: live PostgreSQL qualification` (`permission denied for schema ghm`), an environment ordering effect because the database had no migrations yet. After `npm run migrate` (exit 0) on the disposable database, that test passes.
- Full `npm test` on the migrated disposable database: exit 0; 1,170 of 1,170 passed (0 failed, 0 skipped), followed by the QuoteFlow account-provisioning DB qualification, the SECURITY DEFINER audit and migration-planner script tests (8/8) and the Actor Gateway worker tests (8/8).
- Not run locally: the roughly 60 remaining disposable-PostgreSQL qualification steps of `.github/workflows/ci.yml` and the `web-quality` job; they run in CI on the PR head.

No Render, deployment, secret, credential or production change. Batch 1 remains unexecuted, blocked on the fresh logical export, a confirmed recovery window, a named operator and an authorized migrator credential. The change is delivered by the dependency-fix PR and is not merged by this entry.


## 2026-12-12 — Batch 1 preflight continuation (evidence correction)

### Current source and batch-manifest state

- Current `main` before this handover update: `046c05856b86890b1e6f6f8edc4770387da91487`.
- PR #333 is merged as `83a7e3261cce7ab8c7503519550aa513fc63022c`; its final PR head was `703264bda75e7c4f81280204dabc0c53b43779f1`.
- Current `config/production-migration-batches.json` contains 13 batch definitions, with `prod-batch-01` first. Earlier statements that the manifest was `[]` describe the pre-merge state and are historical. A batch definition is not itself production execution authorization.
- Comparing CI-qualified code head `24c1fad6cc2aa3f83654af72741f8be537196fd7` to `main` `046c05856b86890b1e6f6f8edc4770387da91487` showed 63 commits ahead, with differences limited to this handover and `package-lock.json`; no migration SQL, runner or batch-selector source changes were in that comparison.

### Evidence received in this conversation on 2026-12-12

- The operator-supplied production reconciliation returned `PASS_WITH_PENDING`, with `pending_allowlist_mismatch_count=0`, `unexplained_mismatches=[]`, `name_mismatches=[]`, and `unrecognized_extra=[]`. The pending migrations remain unapplied. No SQL was executed by that reconciliation.
- The operator-supplied read-only migrator verification confirmed `session_user=current_user=ghm_migrator`, verified TLSv1.3, the expected least-privilege role attributes, the Render-managed `ghm_db_user → ghm_migrator` membership (`ADMIN=true, INHERIT=false, SET=false`), the dedicated `ghm_migrator → ghm_schema_owner` membership (`ADMIN=false, INHERIT=false, SET=true`), and successful `SET ROLE ghm_schema_owner`. The dotenv file was loaded from the protected local path; no credential value was disclosed.
- The PostgreSQL 18.7 logical export already recorded in the approval package is `27a78c16-2026-12-09T20_02Z.dir.tar.gz`, dump timestamp `2026-12-09T20:04:58Z`, SHA-256 `042a524a37971254946c587b406db719a6d1c0913373ca2cd47b1c83a04a02cd`. Do not ask the owner to repeat the completed export/restore evidence as if it did not exist.
- The complete contents and derived checks of the separate live privilege-audit JSON were not successfully retrieved and inspected during this task. The precise audit-file path/hash and all derived-check values are therefore **not restated here**. Do not claim that the complete ACL fingerprint comparison has passed based only on the identity verification.
- No current confirmation of the PITR window, named operator/approver, or explicit Batch 1 execution authorization was established by the evidence inspected in this task. Those items remain unverified here; do not infer them.

### Current Render metadata checked read-only

- Render reports `ghm-db` available in Frankfurt, PostgreSQL major version 18, plan `0.1c-256mb`; the returned maintenance record shows the prior maintenance succeeded and the next maintenance is scheduled for `2026-12-14T09:00:00Z`.
- Auth Issuer's latest returned deploy is failed (`dep-dc8kp1c9v7es739geo3g`, 2026-12-03); Actor Gateway's latest returned deploy is failed (`dep-dc9tr4vlk1mc738et0jg`, 2026-12-05); Runtime's latest returned deploy is failed (`dep-dc8tdq2vcj2c7394pi3g`, 2026-12-03), with an older Runtime deployment recorded live. No recent service logs, request metrics or instance metrics were returned for 2026-12-11 through 2026-12-12. Current service health is not established.
- No deployment, restart, environment change, production SQL, role, grant, or data mutation was performed.

### Next safe action

- Do not rerun the reconciliation, migrator identity check, or completed export/restore work merely to reproduce evidence already obtained.
- Before any Batch 1 execution, inspect the existing complete ACL-audit artifact and its `derived_checks`, `limitations`, and TLS result; reconcile any unknowns against the exact runner preconditions. Confirm the current recovery window and the named operator/approver from existing owner/Render evidence. Do not assume these gates pass.
- The runner's own exact legacy ACL fingerprint, ledger/checksum, allowlist, membership and batch-prefix assertions remain authoritative and must be allowed to fail closed.
- No production migration has been executed in this task. No claim of Batch 1 completion or production authorization is made.


## 2026-12-17 — Batch 4 Windows read-only qualification: PASS (operator-reported)

**Evidence provenance:** This entry is based on the complete Windows console output pasted by the operator in the ChatGPT conversation. The evidence files listed below were not independently downloaded or inspected through the local operator machine. Do not overstate this as independent file-level verification. This records qualification only; it is not production execution approval.

### Qualified candidate and Windows environment

- Candidate repository: `C:\\GHM-batch4-candidate`.
- Candidate commit: `cc574e9cbacf2aee932ef0dda8d3f9540b7b2655`; parent: `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`; branch: `fix/batch4-business-profile-contract-20261215`.
- Operator output reports the approved candidate HEAD, parent, branch, three approved changed files, their blobs, manifest blob/LF SHA-256, and all five Batch 4 migration checksums matched. Candidate worktree remained clean.
- Windows 11 Home Single Language, PowerShell 5.1.26100.10248, 64-bit. Both outer and inner PowerShell parser checks reported zero errors.
- Exact pinned files passed SHA-256 and size checks:
  - Windows validation block: `c697e61de90f2ed9cba40957c002a27adf06d5b44ff8ea4a2efdb0f3fc70495f` (20,988 bytes).
  - Production runner: `595a5fa031bb9ab91f6d8d8878b1d3659cd191133fc58f258ce13d45c0cd7bb6` (91,447 bytes).
  - Read-only activity capture: `b8b69df5055077695fc27508074cb1bbe8892852e11afc09544b363009709aa4` (9,979 bytes).
- Git 2.55.0 and Node 24.18.0/npm 11.16.0 were already installed; no installation occurred. The runner and capture already existed in `C:\\GHM-operator` with the pinned hashes.
- Operator created a directory junction at `C:\\GHM-batch4-candidate\\node_modules` targeting `C:\\GHM-main-046c0585\\node_modules`. The junction target, `pg` version 8.23.0, and normalized package.json/package-lock.json equality were reported as passing. Git status remained clean.

### Production read-only qualification

- Environment gate passed; no contaminating process environment variables were reported.
- Audit and migrator environment files were distinct, parsed successfully, identified `ghm_audit_login` and `ghm_migrator` against database `ghm_db`, and shared the expected Render database hostname. Credential values were not printed.
- Read-only activity capture exited 0 over TLS to the primary. Its reported verdict passed: zero persistent foreign locks on `ghm.business`, zero waiting lock requests in sample 2, zero long visible transactions over the interval, zero prepared transactions, zero sessions with hidden state, and zero client sessions in sample 2. Reported server commits/rollbacks were 0.49/0.03 per second. This is a time-bounded observation, not a guarantee of future quiet or proof of no future blockers. The capture itself notes that pg_stat_activity visibility is limited for other users without `pg_read_all_stats`; `pg_locks` is the authoritative signal for relation locks on `ghm.business`.
- Production preflight: 12/12 gate rows true.
- Batch 3 boundary: production ledger 117 rows, ending `20261110250000`.
- Production PostgreSQL version: major 18, `server_version_num=180007`; the runner's major-version gate passed against the actual database.
- Migrator connection probe: TLS 1.3, `lock_timeout=5s`, `statement_timeout=1min`.
- Read-only runner exited 0, accepted the fresh activity-capture evidence, and reported `READ-ONLY PHASE COMPLETE`.
- Operator's final Windows summary reports all 65 gates passed and overall result PASS.

### Evidence locations and explicit non-actions

- Windows qualification evidence folder: `C:\\GHM-operator\\batch4\\windows-qualification-20261217T233142`.
- Windows validation transcript: `C:\\GHM-operator\\batch4\\windows-validation-20261217T233143.txt`.
- Read-only runner evidence folder: `C:\\GHM-operator\\batch4\\readonly-20261217T213218` (the runner's timestamp is UTC).
- Junction evidence folder: `C:\\GHM-operator\\batch4\\junction-20261217T232800`.
- The qualification did not pass `--execute`, create an execution marker, invoke `npm run migrate`, create an `execution-*` evidence folder, start a migration process, or write to the production database. Production ledger remained at 117 rows.
- Operator-side filesystem changes were limited to the verified `node_modules` junction and the already-pinned runner/capture files staged in `C:\\GHM-operator`. No candidate source, manifest, migration or Git state was changed.

### Limitations and remaining decision boundary

- The activity capture is only a snapshot; quiet conditions must be rechecked immediately before any separately authorized execution. Preserve the five-second lock timeout and fail closed if a blocker appears.
- Node 24.18.0 was already installed, so the validation block's pinned Node installer path was not exercised.
- The PGP signature for Node's `SHASUMS256.txt` remains unverified.
- Gateway runtime behaviour was not tested by this read-only qualification.
- No claim is made here that Batch 4 has been applied, that a deployment occurred, or that gateway cutover is live.
- **Batch 4 production execution remains NOT APPROVED.** A separate explicit owner authorization and final immediate pre-execution checks are required.

### Next action

Preserve this qualification as complete. Reconcile the current production execution procedure and operational timing from the latest authoritative handover and current repository/PR state. Do not repeat passed Windows or disposable-runner qualification without a specific changed input or failed gate. Do not execute Batch 4 without explicit owner authorization.


## 2026-12-17 — Batch 4 candidate published and PR opened

- After the Windows read-only qualification entry above, the operator published the exact qualified Batch 4 candidate commit to GitHub branch `fix/batch4-business-profile-contract-20261215` using a normal non-force push.
- Candidate commit: `cc574e9cbacf2aee932ef0dda8d3f9540b7b2655`; parent: `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`.
- GitHub comparison at publication: `main` was the exact parent; candidate branch was one commit ahead and zero commits behind. The candidate diff contains exactly three files: `config/production-migration-batches.json`, `database/migrations/20261110265000_reconcile_business_profile_legacy_contract.sql`, and `src/db/business-profile-presentation-fields-migration-contract.test.ts`.
- Opened PR #337: https://github.com/zaidhqdev-sys/GHM/pull/337, `fix(db): preserve business profile contract in Batch 4`. It is an isolated review request, not merged. The PR body records the Windows evidence as operator-reported and retains the production execution safety boundary.
- No production migration execution, production writes, deployment, or infrastructure changes occurred. Batch 4 remains unapplied and unapproved for production execution.
- The GitHub workflow-runs lookup immediately after PR creation returned no runs yet; CI status was therefore pending/not established at this handover update.



## 2026-12-17 — Batch 4 PR CI audit finding and local handover worktree

- The operator created an isolated local worktree at `C:\\GHM-handover-sync` from `origin/docs/batch4-windows-readonly-handover-20261217`, HEAD `4895e357f7768a944a3a6055a2dc48b536faf5f6`. The operator's console output confirms the December 12 Batch 1 evidence correction and both December 17 Batch 4 entries are present. Existing candidate and stale-main worktrees were preserved; the new worktree was detached and clean.
- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` (blob `1ec460fb070e771c485502dc7d4c65e360c7ab26`) and the latest handover branch before the CI follow-up. Main remained `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`; PR #336 and PR #337 remain open and unmerged.
- PR #337 exact head remains `cc574e9cbacf2aee932ef0dda8d3f9540b7b2655`; no candidate source or manifest files were changed in this follow-up. CI run `50165177156` / run 6095 is still in progress at this update.
- Exact-head `web-quality` job failed only at `npm audit --audit-level=moderate`. The web build and all 26 web tests passed. Audit identified Vite `6.4.5` (critical GHSA-p4f5-76q4-ffq7; fixed in `6.4.6`) and semver `6.3.1` (moderate GHSA-rfgr-cjwv-66j6; fixed in `6.3.2`). The failure is in the existing web development dependency tree, not a production database or migration failure.
- Existing PR #238 (`security(web): remediate Vite and Vitest dependency advisories`) is already merged; it fixed the advisories known at that time and passed its exact-head CI. The current findings are later advisories published after that remediation. No other open Vite/semver security PR or branch was found in the inspected repository PR/branch listing.
- No dependency files, migration SQL, production database, secrets, Render services, deployment or infrastructure were changed. No PR was merged. Batch 4 production execution remains not approved.
- Next action: prepare a separate, isolated web dependency security remediation (Vite >=6.4.6 and semver >=6.3.2), validate its lockfile/build/tests/audit on its exact head, then rerun PR #337 CI. Keep the dependency repair separate from the Batch 4 migration PR.


## 2026-12-17 — Isolated web dependency audit baseline

- Created a separate local worktree at `C:\GHM-web-security-20261217`, branch `security/web-dependency-audit-20261217`, based on `origin/main` at `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`. Existing Batch 4 candidate, main, and handover worktrees were not modified.
- Baseline `npm audit --json` in `web/` exited 1 and returned valid JSON: 2 vulnerabilities total (1 critical, 1 moderate).
- `vite` is a direct dependency at 6.4.5; advisory range includes versions below 6.4.6. `semver` is transitive at 6.3.1; advisory range includes versions below 6.3.2. Both report a fix available.
- No repository files were changed by the baseline audit; isolated worktree remained clean.
- Planned remediation is a separate security-only change, targeting the web lockfile while preserving `web/package.json`; verify exact diff, clean install, build, tests, and audit before committing or opening a PR.
- Batch 4 PR #337 remains separate. No production database, migration, Render service, deployment, secret, or infrastructure action was performed. Batch 4 production execution remains NOT APPROVED.


## 2026-12-17 — Web lockfile remediation prepared

- In isolated worktree `C:\GHM-web-security-20261217` on `security/web-dependency-audit-20261217`, ran `npm audit fix --package-lock-only --ignore-scripts`.
- The command reported 0 vulnerabilities. Diff is limited to `web/package-lock.json` (12 lines: 6 additions, 6 deletions): transitive `semver` 6.3.1 → 6.3.2 and direct `vite` 6.4.5 → 6.4.6.
- `web/package.json` SHA-256 remained exactly `201FE32739EC2246C1A6D0B6E6045F93373901CEE7FF3616EFAD74AF97D11EFD`; manifest unchanged. `git diff --check` passed.
- `npm ls vite semver --all` returned `(empty)`, so installed dependency verification is not yet established. Next step is a clean `npm ci`, followed by explicit version, audit, build, and test checks.
- No commit or PR created yet. No production database, migration, Render service, deployment, secret, or infrastructure action. Batch 4 production execution remains NOT APPROVED.


## 2026-12-17 — Clean install and dependency verification

- In isolated web security worktree, `npm ci --ignore-scripts` completed successfully, installing 95 packages; install-time audit reported 0 vulnerabilities.
- `npm ls vite semver --all` confirmed installed `vite@6.4.6` and `semver@6.3.2` (including deduped Vite consumers).
- The separate explicit `npm audit --audit-level=moderate` did not complete because the npm registry audit endpoint returned `ECONNRESET`; this is a network failure, not a vulnerability finding. The verification script stopped at this point, so build and tests were not run in that invocation.
- Lockfile-only diff remains the sole repository change; `web/package.json` was unchanged. Next: run build and tests independently, then retry explicit audit when registry connectivity is available.
- No commit or PR created. No production database, migration, Render service, deployment, secret, or infrastructure action. Batch 4 production execution remains NOT APPROVED.


## 2026-12-17 — Web build and test verification

- After successful clean install, `npm run build` passed: TypeScript check and Vite 6.4.6 production build completed.
- `npm test` passed: 4 test files, 26 tests.
- Final diff check passed; only `web/package-lock.json` is modified (6 insertions, 6 deletions); `web/package.json` has no diff.
- Installed dependency tree was verified at Vite 6.4.6 and semver 6.3.2. Install-time audit reported zero vulnerabilities. Explicit audit remains outstanding because the previous registry request failed with `ECONNRESET`.
- No commit or PR created yet. No production database, migration, Render service, deployment, secret, or infrastructure action. Batch 4 production execution remains NOT APPROVED.


## 2026-12-17 — Explicit audit retry remains blocked by npm registry

- Retried `npm audit --audit-level=moderate`; npm again failed to reach `https://registry.npmjs.org/-/npm/v1/security/advisories/bulk` with `ECONNRESET`. Exit code 1; no vulnerability report was returned.
- This is distinct from the two successful npm audit operations already recorded: `npm audit fix --package-lock-only --ignore-scripts` reported 0 vulnerabilities, and subsequent `npm ci --ignore-scripts` also reported 0 vulnerabilities.
- Clean install and installed versions verified: Vite 6.4.6, semver 6.3.2. Build passed; all 26 tests passed. Diff remains only the 12-line lockfile change; package.json unchanged; diff check passed.
- Standalone audit status is explicitly UNVERIFIED due registry connectivity; do not represent the retry as a pass. The isolated security branch is still uncommitted; no PR created.
- No production database, migration, Render service, deployment, secret, or infrastructure action. Batch 4 production execution remains NOT APPROVED.


## 2026-12-18 — Independent sandbox verification of the web lockfile fix; separate security PR #338 opened

- Executor: Claude in a cloud sandbox (no access to the Windows worktree `C:\GHM-web-security-20261217`). Everything below was reproduced from GitHub `origin/main` (`a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`) in a separate scratch/worktree copy, not in the Windows worktree.
- Branch state: `security/web-dependency-audit-20261217` exists only on the Windows machine; it was NOT found on GitHub. The handover branch `docs/batch4-windows-readonly-handover-20261217` is at `303a8066ae421d0d527aa9a7c7fc26c5ad7dbec9`; PR #337 head is still `cc574e9cbacf2aee932ef0dda8d3f9540b7b2655`.
- Reproduction: `npm audit fix --package-lock-only --ignore-scripts` on the `origin/main` web lockfile produced the same 12-line change (6+/6-): semver 6.3.1 → 6.3.2 and vite 6.4.5 → 6.4.6, with the registry integrity values for those versions. `web/package.json` unchanged (its LF blob hash is `4b2fd8ae…c46c7`; the CRLF form hashes to `201FE327…11EFD`, matching the operator-recorded Windows hash, so the file is consistent with `main`).
- Sandbox results (Node v22.23.5, npm 10.9.9): baseline audit on the main lockfile = 2 vulnerabilities (1 critical vite, 1 moderate semver); after the fix, explicit `npm audit --audit-level=moderate` = 0 vulnerabilities, exit 0; `npm ci --ignore-scripts` OK; `npm ls` = vite 6.4.6 and semver 6.3.2; `npm run build` passed; `npm test` passed (4 files, 26 tests); `git diff --check` passed; only `web/package-lock.json` modified.
- This is independent evidence that the lockfile fix clears both advisories, and that the Windows `ECONNRESET` on the audit endpoint is a transport problem on that machine, not a remaining vulnerability. A working supported audit invocation on the Windows machine has NOT been established; no TLS settings were changed.
- Published on the owner's explicit instruction (2026-12-18 00:08 local), from the sandbox, as a NEW branch: `security/web-dependency-audit-20261218`, commit `12de532207fcf55ffded1a6ad81a55987ad05bc2` (parent `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`; one file: `web/package-lock.json`, 6+/6-). Normal non-force push.
- Opened separate PR #338 against `main`: https://github.com/zaidhqdev-sys/GHM/pull/338 . Not merged; merge requires owner authorization. PR #337 and the Batch 4 candidate were not touched.
- The operator's Windows worktree `C:\GHM-web-security-20261217` (branch `security/web-dependency-audit-20261217`, uncommitted lockfile change) was NOT changed and must NOT be pushed under the old branch name; that branch does not exist on GitHub. Its content equals the published change, so it can be discarded or left as is.
- CI on the exact PR #338 head is recorded in the next entry once observed; it was not established at the time of this entry.
- No production database, migration ledger, Render service, deployment or secret was touched. Batch 4 production execution remains NOT APPROVED.



## 2026-12-18 — PR #338 merged: web dependency security lockfile fix

- Owner reviewed and explicitly authorized merge of PR #338. Merged successfully using the merge-commit method.
- PR: https://github.com/zaidhqdev-sys/GHM/pull/338
- PR head: `12de532207fcf55ffded1a6ad81a55987ad05bc2`; base before merge: `a6ced8d071c0362eb98dfc0dfc1f86c23fd4ab2e`.
- Merge commit: `df53e5385be12a9255494a9ad7c9f6672d71990f`.
- Exact-head CI on `12de532207fcf55ffded1a6ad81a55987ad05bc2` passed: `web-quality`, `quality`, and `Cloudflare Pages` (all completed with success).
- Change remains isolated to `web/package-lock.json`: Vite 6.4.5 → 6.4.6 and semver 6.3.1 → 6.3.2; `web/package.json` unchanged. Independent sandbox audit reported zero vulnerabilities; clean install, build, and 26 tests passed.
- This is a dependency/security source merge only. It does not represent a production deployment, database migration, or end-to-end product verification. No production database, migration ledger, Render service, secret, deployment or infrastructure was changed by the merge.
- PR #337 / Batch 4 remains separate and unmerged. **Batch 4 production execution remains NOT APPROVED.**

## 2026-12-18 — PR #337 refreshed against merged PR #338

- Following the merge of PR #338, refreshed PR #337 (fix/batch4-business-profile-contract-20261215) against current main without force-pushing or changing the original PR candidate files.
- New PR head: `f7d01cdfabee758e8501e77622c45dd0c08d7a5d`; two parents: original Batch 4 candidate `cc574e9cbacf2aee932ef0dda8d3f9540b7b2655` and current main / PR #338 merge commit `df53e5385be12a9255494a9ad7c9f6672d71990f`.
- GitHub confirms PR #337 remains open and unmerged, targets current main at `df53e5385be12a9255494a9ad7c9f6672d71990f`, and reports mergeable=true.
- The refreshed head triggered new CI: Actions run `50172400440` with `quality` and `web-quality`; Cloudflare Pages is also running. At handover update time, both Actions jobs were queued and Cloudflare Pages was in progress. No green result is claimed yet.
- The previous run's web audit failure was on the old synthetic merge commit based on pre-#338 main and reported Vite 6.4.5 / semver 6.3.1. The refreshed run is the authoritative check for the updated base.
- No PR merge, production database change, migration execution, Render deployment, secret change or infrastructure change was made. **Batch 4 production execution remains NOT APPROVED.**


## 2026-12-18 — PR #337 refreshed CI complete and code review

- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` and this authoritative production migration handover before the review. Inspected PR #337's exact refreshed head, base, three-file diff, migration SQL, manifest checksum entry, contract test, PR comments, review submissions and review threads.
- PR #337 remains open, unmerged and mergeable. Base is `main` at `df53e5385be12a9255494a9ad7c9f6672d71990f` (merged PR #338); refreshed head is `f7d01cdfabee758e8501e77622c45dd0c08d7a5d`.
- Exact-head GitHub Actions run `50172400440` completed successfully. Both jobs passed: `web-quality` (including web build, tests and dependency audit) and `quality` (including the disposable PostgreSQL migration-prefix rehearsals, Business Profile gateway/compatibility qualification and test suite). All reported steps in both jobs completed successfully.
- Cloudflare Pages posted a successful preview deployment for `f7d01cd` at `https://32be0b15.ghm-cu1.pages.dev`; branch preview: `https://fix-batch4-business-profile.ghm-cu1.pages.dev`.
- PR review submissions: none. Inline review threads: none. The only PR comment is the successful Cloudflare Pages preview notification. The three-file change remains limited to the production migration batch manifest checksum, migration `20261110265000_reconcile_business_profile_legacy_contract.sql`, and its contract test. The migration's explicit rejection of `yearsInBusiness: null` matches the captured production legacy contract as recorded in the candidate commit rationale.
- Code review found no additional issue requiring a code change. PR #337 is ready for owner merge decision; it has NOT been merged by this task.
- No production migration, production database write, Render deployment, secret/configuration change or infrastructure change occurred. Production Batch 3 ledger boundary remains the last recorded 117 rows. **Batch 4 production execution remains NOT APPROVED and must not be run without separate explicit owner authorization.**
- Next action: owner decides whether to merge PR #337. If merged, verify the merge commit and record it. Keep Batch 4 execution separate and unapproved.


## 2026-12-18 — PR #337 merged: Batch 4 Business Profile contract correction

- Owner explicitly authorized proceeding after the completed exact-head review. Merged PR #337 using a normal merge commit, with expected head SHA guard `f7d01cdfabee758e8501e77622c45dd0c08d7a5d`.
- PR: https://github.com/zaidhqdev-sys/GHM/pull/337
- Merged commit: `cbea67b7b55e993fa51844be3cf1cf0f4b0a68c1`.
- PR #337 was merged successfully; its Batch 4 source change is now on main. The merge includes only the reviewed three-file change: migration batch manifest checksum, migration `20261110265000_reconcile_business_profile_legacy_contract.sql`, and its contract test.
- Exact-head qualification recorded immediately before merge: Actions run `50172400440`, `quality` and `web-quality` passed; Cloudflare Pages preview for `f7d01cd` succeeded. Review found no submitted review blockers or unresolved inline threads.
- This merge is a source-code change only. It did NOT execute any production migration, write to the production database, alter the migration ledger, deploy/restart Render services, or change secrets/configuration/infrastructure.
- Batch 4 production execution remains **NOT APPROVED**. Do not run Batch 4 or any production migration as a consequence of this merge; it requires separate explicit owner authorization and the established operational gate.
- Next: verify current main and record the merged source state. Resume product-first work from current handovers; do not treat the merge or disposable PostgreSQL qualification as production application or end-to-end product verification.


## 2026-12-18 — Post-merge mainline verification for PR #337

- Re-read the governing objectives and this handover before the verification task. Queried the merged PR and merge commit, then fetched `config/production-migration-batches.json` directly from `main`.
- GitHub reports PR #337 closed with `merged=true`; merge commit is `cbea67b7b55e993fa51844be3cf1cf0f4b0a68c1`.
- Mainline manifest blob `ff43b43e9d0fbd86b3434a141610b55df39c1abf` contains migration `20261110265000`, name `reconcile_business_profile_legacy_contract`, with the merged candidate checksum `6a3486a72096efc95814f92d6e55fff9d0a50d0a96e10f7e9cdeb4d58ff40750`. This verifies the reviewed manifest correction is present on main.
- This check verifies source on GitHub only. It does not establish that main has been deployed, that any migration has been applied, or that production ledger state changed.
- No production database query/write, migration execution, Render deployment/restart, secret/configuration change or infrastructure action was performed. Batch 4 production execution remains **NOT APPROVED**.
- Next task should return to the product-first objective: inspect current Connect and QuoteFlow authoritative handovers, current main branches, open/merged PRs and preserved work before choosing the smallest concrete launch-restoration task. Do not resume Batch 4 execution without separate explicit owner authorization.


## 2026-12-18 — product-first recovery checkpoint: Render service state and product PRs

- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, this production migration handover, and the Connect GHM backend migration handover before this task. Inspected current Connect PR #77, QuoteFlow PR #29, their changed files, exact heads, available review state, and current Render service metadata/events/deploy records. This was a read-only recovery diagnosis; no production or source mutation was performed except this handover record.

### Current product repository checkpoints

- Connect PR #77 remains open, draft, mergeable, and unmerged. Head `f9e96c6cbc0504fc7e859fedb60a16d35ec401d0`, base `main` at `a1e85d0cae1f87516ae653cb04f526c6957a98f7`. Its 23-command quality workflow run `47771857076` passed on the exact head; Vercel preview reported Ready. No submitted GitHub reviews or unresolved inline review threads. It removes `lib_supabase.js` and `@supabase/supabase-js`, routes Analytics/Trust/Relationships/Outcomes/Capability admin/Commercial launch-state screens to existing GHM resource routes, and keeps trial/subscription/checkout/AI paths fail-closed. Its own handover explicitly says the GHM production Resource API is not qualified and the source merge is not a deployment. PR remains draft; do not merge/deploy as part of this diagnostic task.
- QuoteFlow PR #29 remains open, non-draft, mergeable and unmerged. Head `9f782bbb4acccea11b9be8248f110a714c464f58`, base `main` at `5019ab0726afeb9e64cc470b08a1dac809d11b9e`. It changes only `.github/workflows/android-preview.yml` and the README/handover record. The recorded workflow-dispatch run `48757639907` built and uploaded the standalone preview release APK; artifact `16511120340` was retained for seven days and its recorded expiry was 2026-12-18T10:01:09Z. It was not downloaded, hash/signature inspected, installed or device-tested. Sign-in remains unavailable until the production Auth Issuer is ready. No PR reviews or comments were returned. Do not treat this workflow change or old artifact as a usable product release.
- QuoteFlow main README still records the Android distribution pause: the old APK was withdrawn after the GHM backend switch; re-release requires a qualified live Auth Issuer and Resource API plus real-device workflow validation. QuoteFlow's operational data remains device-local. Paid-service legal acceptance is not a free early-access prerequisite.

### Read-only Render observations (workspace ZAID Technologies)

- Existing services remain on the Free plan, branch `main`, `autoDeploy=no`, and are not suspended: Auth Issuer `srv-dc3nfr59el5s73923deg`, Actor Gateway `srv-dc09scl9el5s73fdgj1g`, Internal Runtime `srv-damupsek1f9s73eq8kkg`. No new infrastructure was created.
- Auth Issuer's latest listed deploy `dep-dc8kp1c9v7es739geo3g` ended `update_failed` on 2026-12-03 11:04:10Z, after a successful build; event reason records non-zero process exit. Its deploy list also contains several earlier failed starts. Render log query for the available Dec 1–17 window returned no Auth Issuer logs, so the exact current startup exception is not independently available from Render logs in this check.
- Actor Gateway's latest listed deploy `dep-dc9tr4vlk1mc738et0jg` ended `update_failed` on 2026-12-05 09:47:36Z, after a successful build; event reason records non-zero process exit. Its available Render log query returned no logs for the recorded failure window. Do not infer the exact current exception from the event alone.
- Internal Runtime's latest failed deploy `dep-dc8tdq2vcj2c7394pi3g` ended `update_failed` on 2026-12-03 20:54:41Z after a successful build, with non-zero process exit. Its last listed live deploy remains `dep-dbpmv8jrjlhs73abkli0`, commit `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf` (2026-11-10). Runtime application logs show process startup and `GHM Core Engine listening on port 10000` on Dec 13, 16 and 17; this proves those process-start log events only, not current health or successful authenticated requests. The Dec 3 failed-deploy logs were not available in the queried window.
- All three services have health-check paths configured (`/readyz` for Issuer; `/healthz` for Gateway and Runtime). This check did not obtain a reliable live HTTP/health response, environment variable values, secret values, or running process connection identity. No Render deploy, restart, environment change, secret update, DB query/write, migration or role/ACL operation was performed.

### Recovery decision and next bounded action

- Do not trigger deployments yet. The three service start failures need source-backed, non-secret environment-key reconciliation and exact current deploy/startup evidence first. Render's missing retained logs mean the next diagnostic should use the existing service configuration and committed startup validators/diagnostic source, without exposing secret values. Keep the existing services and Free plan; no new paid infrastructure.
- Prioritize the smallest Runtime startup prerequisite correction, then Actor Gateway and Auth Issuer in dependency order, validating each service's readiness and authenticated route contract before moving to product live smoke tests. Do not bypass required security environment/attestation gates or substitute a direct database path.
- Connect PR #77 remains a source candidate, not approved for merge or production deployment. QuoteFlow PR #29 remains a preview workflow candidate; its artifact has expired and sign-in is not ready.
- Production database ledger remains at the previously recorded Batch 3 boundary (117 rows). PR #337's Batch 4 source merge did not apply migrations. Batch 4 production execution remains **NOT APPROVED**; this task grants no migration, deployment, restart, secret/configuration or infrastructure authorization.
