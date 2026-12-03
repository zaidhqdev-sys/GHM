# GHM Handover — 2026-12-03 Pending Migration Runtime RPC Grant Remediation

## Scope and boundary

This is a source-only security remediation proposal for three pending migrations in the strict contiguous production migration queue. It removes direct execution grants to the shared `ghm_runtime` principal from legacy SECURITY DEFINER write RPCs whose application write paths are already routed through the isolated Actor Gateway.

- Repository: `zaidhqdev-sys/GHM`
- Branch: `fix/pending-migration-runtime-rpc-grants`
- Base: `main` at `a3872ccd0db8dd75b756d716e70fa2139994b4db`
- Current branch head at planner refresh: `637933b877f51f891a1ca6688e3758f2dad72ba0` (documentation-only child of the CI-qualified code head `d341ed90a814c96cbf0ea206a7b3c5751a2ece5f`)
- Status: source remediation and explicit first-five disposable migration ledger/checksum + runtime ACL qualification passed in exact-head CI run #5969; the dedicated read-only production planner was refreshed on the current branch source on 2026-12-03 19:52Z
- Production batch manifest remains `[]`
- No production SQL, grants, role changes, data changes, Render deployment, or migration execution performed

## Changes

The following pending migrations now revoke execution from PUBLIC, `ghm_runtime`, and `ghm_migrator`, without granting the legacy function to the shared runtime principal:

1. `20261110010000_add_business_supplier_classification.sql` — `ghm.update_business_supplier_classification(bigint,bigint,boolean)`
2. `20261110140000_allow_pending_storage_object_cleanup.sql` — `ghm.storage_mark_deletion_pending(bigint)`
3. `20261110160000_add_admin_capability_catalogue_governance.sql` — `ghm.create_capability_draft`, `ghm.update_capability_draft`, and `ghm.transition_capability_lifecycle`

Their existing gateway delegation paths were inspected:

- Supplier classification is delegated by the gateway wrapper introduced in `20261110260000_gateway_supplier_classification_cutover.sql`, and the signed actor assertion path is introduced in `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql`.
- Storage deletion-pending is delegated by the signed Actor Gateway wrapper in `20261112140000_add_signed_storage_metadata_actor_gateway.sql`.
- Capability governance wrappers are introduced in `20261110250000_add_gateway_capability_governance.sql`; signed assertion binding follows in `20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql`.

The wrappers are SECURITY DEFINER functions owned by `ghm_schema_owner`. The underlying legacy SECURITY DEFINER functions are also assigned to `ghm_schema_owner`, so delegation executes with the trusted owner context rather than requiring a direct `ghm_runtime` grant. The gateway wrappers independently enforce gateway identity/authorization; the signed wrappers bind the actor assertion.

## CI follow-up and runtime ACL model

The exact-head CI run for commit `bdb65b57025a12ee10ff945078f3671c7c742eac` completed successfully: workflow run `47167489221`, run #5962, with both `quality` and `web-quality` passing. The quality job ran the fixture-backed `scripts/qualify-storage-persistence.mjs` against `ghm_disposable_test` using the explicit disposable-mutation opt-in. It observed `ghm_runtime` has no EXECUTE on `storage_mark_deletion_pending(bigint)`, confirmed direct runtime deletion requests fail with SQLSTATE `42501`, and confirmed the object remains in `available` state. The signed Actor Gateway/provider dual-proof workflow qualification also passed, including the legitimate actor-asserted create/read/deletion/provider-completion path. The dedicated storage metadata runtime grant-revocation/rollback qualification passed in the same job. This qualifies the revised storage ACL behavior in CI's disposable PostgreSQL fixture; it does not yet constitute the separate end-to-end execution of the exact first-five production pending migration prefix with refreshed production ledger/checksum evidence.

The first PR CI run exposed an expected integration gap: the exact runtime SECURITY DEFINER EXECUTE allowlist still modeled the legacy capability and storage functions as present before their later manual cutovers. The isolated Actor Gateway principal qualification therefore failed before later qualification steps could run. The web-quality job passed. These stale expectations were corrected in the branch, and the latest exact-head run now passes both CI jobs.

The branch now removes the four no-longer-runtime-executable signatures from the reviewed pre-cutover runtime baseline, removes the capability-governance group from the manual-cutover stage model, and removes the deletion-pending function from the later storage metadata cutover group. This keeps the staged runtime allowlist aligned with the new initial-migration ACLs rather than treating these already-revoked functions as future revocations. The corresponding 10-group / 1,024-stage model and tests have been updated. This reconciliation was confirmed by exact-head CI run #5967.

## Tests changed

The existing migration contract tests now assert that the three legacy RPC sets are explicitly revoked from `ghm_runtime` and that no replacement direct runtime EXECUTE grants are present:

- `src/db/business-supplier-classification-migration-contract.test.ts`
- `src/db/storage-pending-cleanup-migration-contract.test.ts`
- `src/db/capability-governance-migration-contract.test.ts`
- `src/db/runtime-database-privileges.ts`
- `src/db/runtime-database-privileges.test.ts`

The initial exact-head CI run failed at the Actor Gateway principal qualification because the runtime allowlist still expected the removed signatures. The allowlist and stage tests have since been corrected; exact-head CI run #5967 is green. The CI suite includes disposable PostgreSQL storage persistence, signed provider workflow, and storage ACL revocation/rollback qualification. The explicit first-five disposable migration ledger/checksum and ACL qualification passed in exact-head CI run #5967 on commit `7ccac019a2049b3b853cf16d650e94c21c2072d5`. The handover was subsequently updated on the same PR branch; the current head is `79beb50835f37bf5a46d48370aba24bf20f22ad3`.

## Explicit first-five disposable migration qualification

The existing CI workflow applies the full ordered migration set to the isolated `ghm_disposable_test` database using the actual `npm run migrate` runner. To make the reviewed first-five batch's result explicit rather than infer it from full migration completion, the branch adds `scripts/qualify-initial-runtime-rpc-grant-remediation-postgres.mjs` and runs it immediately after the migration step.

The qualification is restricted to the disposable database and checks the first five exact migration version/name/checksum ledger rows against the branch source, then verifies that all five reviewed legacy SECURITY DEFINER functions are owned by `ghm_schema_owner` and are not executable by `ghm_runtime`. It uses the isolated `ghm_migrator` login with `SET ROLE ghm_schema_owner` in a read-only transaction. It does not execute or mutate production SQL. Added in commits `86a687a`, `7eb3d14`, and CI wiring `0ad434e`; passed in exact-head CI run #5967. The job confirmed migrator session identity, schema-owner role, read-only transaction, all five ledger names/checksums, and all five function ownership/SECURITY DEFINER/runtime EXECUTE denials.

## Migration and production implications

These are pending source migrations, not migrations recorded as applied in the last read-only production snapshot. Editing them changes their source checksums. Before any production batch can be considered:

1. Refresh the read-only production ledger and ACL evidence against the then-current main.
2. Recompute the complete pending migration checksum/allowlist plan from the revised source.
3. Confirm the revised first five remain the exact contiguous prefix and satisfy the planner's maximum-five selector.
4. Re-review all security dependencies and the exposure window, including later signed cutovers.
5. Keep the batch manifest empty until a separately reviewed and explicitly approved batch and fresh restore-verified backup/rollback evidence exist.

The previously recorded production plan was non-executable and showed no authorized batch. That snapshot must not be represented as refreshed by this source change.

### Source-prefix reconciliation performed 2026-12-03

The current `main` still contains the pre-remediation versions of the three edited migrations; PR #322 is intentionally unmerged. The remediation branch is based on the current main SHA above. Direct repository inspection of the branch's `config/pending-migrations.production.json` confirms 55 allowlisted pending entries and that the first five are exactly, in order: `20261110010000`, `20261110100000`, `20261110120000`, `20261110140000`, `20261110160000`. These match the five migration versions explicitly qualified in CI run #5967. The branch's `config/production-migration-batches.json` remains `[]`.

This is a source/allowlist prefix check only. The production planner has not yet been rerun because it requires the existing dedicated `ghm_audit_login` connection with verified TLS, database `ghm_db`, and the explicit Render host. Do not substitute the Render generic read-only SQL connector or another database principal: the planner asserts exact `current_user=session_user=ghm_audit_login` and a read-only transaction. Run the planner from a clean worktree of this remediation branch using the user's existing ignored `.env` audit configuration; do not copy or print credentials into GitHub or chat.

## Explicit non-actions

- No production migration or SQL was executed.
- No production grants, roles, memberships, schema, or data were changed.
- No manifest entries were added.
- No changes were made directly to `main`.
- No Render service or product routing was changed.
- Exact-head CI run #5967 passed `quality` and `web-quality`; the explicit first-five disposable migration ledger/checksum/ACL qualification passed. This is not production ledger/ACL evidence.

## Next step

Refresh read-only production ledger/ACL evidence against current main, recompute the complete pending migration checksum/allowlist plan from revised source, and confirm the revised first five remain the exact contiguous prefix. Production batch selection remains a separate approval decision; do not merge, populate the manifest, or execute production migrations as part of this evidence refresh.


## Latest exact-head CI reconciliation — 2026-12-03 19:49Z

The branch advanced after the earlier #5967 qualification with a handover/source-prefix documentation commit. I checked the current PR and branch refs directly: PR #322 remains open, draft, unmerged; current head is `d341ed90a814c96cbf0ea206a7b3c5751a2ece5f`; base remains `a3872ccd0db8dd75b756d716e70fa2139994b4db). Exact-head CI run #5969 (`47171871871`) on that current head completed successfully. Both `quality` and `web-quality` passed. The quality job explicitly completed the disposable PostgreSQL step `Qualify exact first-five migration ledger and legacy RPC ACLs` successfully, as well as the broader test and gateway qualification steps. This removes the previous exact-head-CI uncertainty; it does not refresh production ledger/ACL evidence or authorize production execution.

The current branch's `config/production-migration-batches.json` remains exactly `[]`. The mainline manifest also remains `[]`. The Render generic read-only SQL connector still reports the wrong database identity for this audit (`session_user=ghm_app_user`, `current_user=ghm_db_user`), so it is not used as production audit evidence. The next outstanding evidence step remains the read-only planner run from the existing local planner worktree using its ignored `.env` and dedicated `ghm_audit_login` URL. No production SQL or migrations were executed.


## Refreshed read-only production planner — 2026-12-03 19:52Z

The planner was rerun from the clean detached worktree at branch head `637933b877f51f891a1ca6688e3758f2dad72ba0`, retaining the existing ignored local `.env` configuration. The planner dependencies were already present; no packages were installed and no credentials were displayed or committed.

The live connection passed all authority checks:
- `current_user=session_user=ghm_audit_login`
- database `ghm_db`
- `transaction_read_only=on`
- PostgreSQL `180006` (18.6)
- verified TLS

Production Actor Gateway principal preflight passed: the role is login-capable, NOINHERIT, and has no superuser, database-creation, role-creation, replication, or BYPASSRLS attributes. The only membership row is `ghm_db_user -> ghm_actor_gateway`, with admin option true, inherit false, set false.

The refreshed source/ledger reconciliation reports:
- repository migration source: 150
- production ledger rows: 105
- current source migrations applied: 95
- verified ledger-only retained history: 10/10
- checksum matches: 24 canonical, 62 legacy CRLF, 9 registered historical exceptions
- checksum mismatches: 0
- migration-name mismatches: 0
- retained-history failures, unrecognized ledger-only rows, redundant exceptions, and orphaned exceptions: none
- pending migrations: 55
- production pending allowlist: 55, complete; invalid entries 0; omitted pending entries 0

The exact first five pending migrations remain the qualified contiguous prefix:
1. `20261110010000_add_business_supplier_classification`
2. `20261110100000_create_account_onboarding_progress`
3. `20261110120000_create_business_relationship_outcome_read_models`
4. `20261110140000_allow_pending_storage_object_cleanup`
5. `20261110160000_add_admin_capability_catalogue_governance`

The committed production batch manifest remains `[]`; planner result is `NO_AUTHORIZED_BATCH`. The final verdict is `PLAN_ONLY_NOT_EXECUTABLE`, with `reviewed_batch_selectable=false` and `production_execution_authorized=false`. Exit code 2 is the planner's expected non-executable-plan result, not an unexpected runtime failure. The report explicitly confirms `execution_performed=false` and `sql_migrations_executed=0`.

This refresh closes the outstanding dedicated read-only production ledger/checksum/allowlist evidence step for the current PR branch source. It does not authorize production execution, select a batch, establish fresh restore-verified backup/rollback evidence, or replace the separate security/exposure-window review. PR #322 remains open, draft, and unmerged. No production migration, grant, role, membership, schema, or data was changed. No Render deployment was performed.

## Next step

Complete the separate security/exposure-window review and confirm fresh restore-verified backup/rollback evidence before considering any production batch. Keep the manifest empty and do not merge PR #322 or execute production migrations until those reviews and explicit approval are complete.

## Security exposure-window and backup/rollback review — 2026-12-03

### Scope and source review

Reviewed the three changed initial migrations and the later gateway/cutover migrations on the current PR branch head `d37f2fecf4728d13a58917a6eca8fb5ef6e7728e`, against `main` at `a3872ccd0db8dd75b756d716e70fa2139994b4db`. PR #322 remains open, draft, and unmerged. The production batch manifest was read directly and remains exactly `[]`.

The five initial migrations revoke direct execution of the legacy SECURITY DEFINER RPCs from `PUBLIC`, `ghm_runtime`, and `ghm_migrator`; the functions are owned by `ghm_schema_owner`. The intended Actor Gateway replacement paths are later in the strict pending queue:

- Supplier classification: legacy direct RPC grant is removed in `20261110010000`; the gateway wrapper is introduced in `20261110260000` (12th pending migration), and signed assertion binding follows in `20261111030000` (16th).
- Capability governance: the three legacy direct RPC grants are removed in `20261110160000` (5th); gateway wrappers are introduced in `20261110250000` (11th), and signed assertion binding follows in `20261111020000` (15th).
- Storage deletion-pending: the legacy direct RPC grant is removed in `20261110140000` (4th); the signed storage metadata gateway wrapper is introduced in `20261112140000` (40th).

### Exposure and cutover finding

The source establishes a sequencing gap between removal of the legacy shared-runtime grants and availability of the replacement gateway SQL functions in the production database. The first-five prefix removes direct execution for all five legacy functions, while the corresponding wrappers/assertion paths are later migrations. Therefore, applying only the first five as a production batch would close the direct-RPC access path before all three replacement gateway paths exist in the database. That is a potential **availability/cutover gap**, not evidence that the gateway wrappers are already live in production.

The planner's refreshed ledger confirms these migrations remain pending; it does not inventory the live ACLs of the five functions or prove which deployed application route is currently invoking them. Consequently:
- Do not describe the current production exposure as closed by PR #322; its SQL is unmerged and unapplied.
- Do not select or execute the first-five batch as a standalone product cutover without reconciling the live ACLs and proving the deployed callers are compatible with the intermediate migration states.
- Before any batch selection, map each affected deployed route to its exact migration dependency and decide whether the intermediate state is safely unavailable/feature-gated or whether a different approved contiguous batch sequence is required. The maximum-five selector and strict contiguous order still apply; do not skip migrations to reach later wrappers.
- The disposable PostgreSQL qualification proves the ACL state of the first five after application, not production caller compatibility or production ACL state.

### Production backup and rollback evidence

Read the current Render resource metadata for production `ghm-db` (`dpg-dag0sdtbedkc7389vi2g-a`): Frankfurt, PostgreSQL 18, status available, 1 GB disk, plan `0.1c-256mb`. The metadata endpoint exposes no backup inventory, restore point, restore-test result, or PITR evidence. No Render backup/restore operation was performed.

The previously recorded 2026-11-23 export (65 `.dat` files, zero zero-byte files) is an export-integrity check only; it is not fresh backup evidence and does not prove a successful restore. No restore-verified backup or rollback evidence has therefore been established for this review. The disposable migration-runner rollback qualification remains useful test evidence but is not a substitute for restoring the production backup.

### Current decision

Security source review is **not sufficient to authorize a production batch** because of the identified intermediate cutover gap and missing live ACL/caller compatibility evidence. Fresh restore-verified production backup evidence is also outstanding. Keep `config/production-migration-batches.json` empty, do not merge PR #322, and do not execute production migrations.

### Next evidence required

1. Using the dedicated read-only `ghm_audit_login` session on `ghm_db`, capture the current owner, SECURITY DEFINER flag, and effective EXECUTE grantees for the five exact legacy function signatures. Verify the session identity and `transaction_read_only=on` first; do not use the Render generic SQL connector, which has previously connected as the application principals.
2. Reconcile those live ACLs with the actual deployed Connect/Actor Gateway callers and the intermediate states created by the strict migration order. Identify any feature route that would be unavailable between the initial revocation and later wrapper/assertion migrations.
3. Obtain a fresh production backup/snapshot through the Render dashboard or supported Render workflow, record its timestamp and retention/restore-point details, then perform a restore verification to an isolated target without touching production. Record the restored database identity, schema/ledger checks, and application-level smoke checks. Do not create a new paid database or change the production plan as part of this review.
4. Only after those findings are reviewed should a separately approved migration batch be considered. The manifest remains empty pending explicit owner approval.


## Live production storage ACL audit — 2026-12-03 20:12Z

The dedicated production psql audit session was verified as `current_user=session_user=ghm_audit_login`, database `ghm_db`, with both `transaction_read_only=on` and `default_transaction_read_only=on`. A connection drop/reconnect reset both settings to `off`; no catalogue query was run in that state. Read-only mode was explicitly restored and re-verified before continuing.

Four live legacy storage RPCs were checked individually using `to_regprocedure` against their exact signatures and effective EXECUTE privileges:

| Legacy function | Owner | SECURITY DEFINER | `ghm_runtime` EXECUTE | `ghm_actor_gateway` EXECUTE |
|---|---|---:|---:|---:|
| `ghm.storage_mark_deletion_pending(bigint)` | `ghm_schema_owner` | yes | yes | no |
| `ghm.storage_get_object(bigint,bigint)` | `ghm_schema_owner` | yes | yes | no |
| `ghm.storage_mark_available(bigint,text)` | `ghm_schema_owner` | yes | yes | no |
| `ghm.storage_mark_deleted(bigint)` | `ghm_schema_owner` | yes | yes | no |

For each row, the corresponding gateway wrapper was also looked up using the exact expected signature from the source migration. No matching wrapper row was returned for any of those four signatures. This is an exact-signature finding; it does not rule out a wrapper under a different signature or schema. The live definition of `ghm.storage_mark_deletion_pending(bigint)` was also read: it is SECURITY DEFINER, has fixed search_path `pg_catalog, ghm`, and changes an available storage object to `deletion_pending` or raises if no eligible row is found.

A separate initial discovery query over the five legacy function names changed by PR #322 found only `storage_mark_deletion_pending` among those five in schema `ghm`; the other four names were not found there. This must not be interpreted as proof that their revocation migrations have been applied: PR #322 remains unmerged and the planner still reports the five migrations pending.

### Impact

The live production evidence now confirms that the four checked legacy storage functions remain directly executable by `ghm_runtime`, while `ghm_actor_gateway` lacks direct EXECUTE on those legacy functions and the expected gateway wrapper signatures were not found. This supports the earlier finding that the production storage gateway cutover is not established. It does not prove which deployed application build or route is currently invoking each function.

Do not merge PR #322, populate the production batch manifest, or execute the initial revocation migrations in isolation. Continue to reconcile live function inventory/signatures with the actual deployed Actor Gateway and application callers, including the later storage wrapper migration at pending position 40. The fresh restore-verified backup/restore evidence remains outstanding. The production batch manifest remains exactly `[]`.

No production SQL mutation, grant, role, membership, schema, data, deployment, or migration execution was performed during this audit. All catalogue checks were SELECT-only in the verified read-only audit session.


## Deployed caller and Actor Gateway deployment reconciliation — 2026-12-03 20:14Z

### Source-level call graph

Inspected the current PR branch source and the source at the exact commit currently reported as live by Render for `GHM-Internal-Runtime`.

The live Render runtime deploy is reported as:
- Service: `GHM-Internal-Runtime` (`srv-damupsek1f9s73eq8kkg`)
- Branch: `main`
- Latest successful/live deploy: `dep-dbpmv8jrjlhs73abkli0`
- Deployed source commit: `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`
- Deploy status: `live` (Render's deploy record updated 2026-12-02)

At that exact deployed commit:
- `src/http/app.ts` imports and registers storage routes without passing the Actor Gateway metadata client/factory or the `storageMetadataGatewayRequired` flag.
- `src/storage/repository.ts` uses the legacy direct RPCs for create, get, mark-available, mark-deletion-pending, and mark-deleted:
  - `ghm.storage_create_pending(...)`
  - `ghm.storage_get_object(...)`
  - `ghm.storage_mark_available(...)`
  - `ghm.storage_mark_deletion_pending(...)`
  - `ghm.storage_mark_deleted(...)`

Therefore, the currently reported live GHM Internal Runtime build has the direct legacy storage repository path and does not wire the newer HTTP Actor Gateway metadata client into `registerStorageRoutes`. This is direct source-at-deployed-commit evidence, not an inference from current branch source.

### Newer source path (not evidence of deployment)

The PR branch source contains the intended HTTP delegation:
- `src/http/app.ts` makes the storage gateway mandatory in production and requires `GHM_ACTOR_GATEWAY_URL` plus `GHM_STORAGE_PROVIDER_WORKFLOW_ATTESTATION_SECRET` when production storage is enabled.
- `src/http/storage-router.ts` uses the injected metadata gateway factory; when gateway mode is required but no factory is available, it fails closed with a 503 rather than falling back to direct PostgreSQL storage metadata.
- `src/http/storage-metadata-gateway-client.ts` calls the Actor Gateway endpoints `/v1/storage/metadata`, `/:objectId`, `/deletion-pending`, `/available`, and `/deleted`.
- `src/actor-gateway/app.ts` defines those HTTP routes. `src/actor-gateway/storage-metadata-reader.ts` uses signed Actor Gateway assertions and calls `ghm.gateway_storage_create_pending`, `ghm.gateway_storage_get_object`, `ghm.gateway_storage_mark_deletion_pending`, `ghm.gateway_storage_mark_available`, and `ghm.gateway_storage_mark_deleted`.

The reader's deletion-pending wrapper call is the six-argument signature `ghm.gateway_storage_mark_deletion_pending(bigint,bigint,uuid,text,text,bigint)`, matching the exact live lookup attempted in the psql audit. The other wrapper call signatures are likewise defined by the reader source. This newer source path is not yet proven deployed to either Render service.

### Render Actor Gateway service state

Render service metadata for `ghm-actor-gateway`:
- Service ID: `srv-dc09scl9el5s73fdgj1g`
- Linked repository/branch: `zaidhqdev-sys/GHM` / `main`
- Start command: `npm run start:actor-gateway`
- Auto-deploy: disabled (`autoDeploy=no`, trigger `off`)
- Created 2026-11-20

The Render deploy history returned four deployment attempts, all with failure status (`update_failed`); the newest is `dep-dc0b5lbm8hqs73dh2ds0` at commit `0dc1b27c2b7de71c77d071966a9f374e13075e2b`, dated 2026-11-20. No successful/live Actor Gateway deploy appears in the returned complete history (the next page was empty). Thus the service configuration exists, but available Render deployment evidence does not show a successful Actor Gateway deployment. Do not describe the Actor Gateway storage routes or SQL wrapper path as live.

### Caller compatibility conclusion

The actual deployed GHM Internal Runtime source still directly invokes all five legacy storage RPCs, including the four audited live functions whose `ghm_runtime` EXECUTE grants remain present. The newer gateway implementation exists in source but is not established as deployed; the Actor Gateway Render service has no successful deployment in the inspected history.

This resolves the immediate caller question: **the currently deployed runtime is not yet compatible with revoking its legacy storage RPC grants**. Applying the first-five revocation prefix now would break storage metadata operations in the live runtime unless the newer runtime and Actor Gateway are successfully deployed and validated first. The exact production feature impact depends on whether storage is enabled/configured in the live runtime, which was not established from service metadata in this inspection; do not infer that every route is actively used.

### Decision and next sequence

- Keep PR #322 open/draft/unmerged.
- Keep `config/production-migration-batches.json` exactly `[]`.
- Do not execute any of the first-five revocations or other production SQL.
- First resolve the Actor Gateway deployment failure using its existing Render service configuration; do not create another service or change plans.
- Then deploy/validate the runtime build that requires and uses the Actor Gateway metadata client in production, and validate the Actor Gateway's storage HTTP endpoints and live SQL wrapper dependencies against production without applying the pending revocation prefix prematurely.
- Only after deployed caller compatibility is demonstrated, re-evaluate a contiguous migration batch sequence, and separately obtain fresh restore-verified backup evidence.

No deployment was triggered, no environment variables were read or changed, no production SQL or migration was run, and no database state was changed during this source/Render inspection.


## Correction — GHM Internal Runtime current Render status — 2026-12-03 20:17Z

The prior section's phrase "currently reported live GHM Internal Runtime build" was imprecise and is superseded by this correction.

The user's current Render dashboard explicitly displays the service `GHM-Internal-Runtime` as **Failed deploy**, last updated 23 days ago. The Render service metadata endpoint does not expose a current service status field. Deployment history contains:
- Last successful historical deploy: `dep-dbpmv8jrjlhs73abkli0`, commit `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`, created 2026-11-10, recorded deploy status `live`.
- Newer deployment: `dep-dbsv8cuk1f9s73ada3ig`, commit `8f3ee5748679c736aaefc7bcf9f6716b5453314a`, created 2026-11-15, status `build_failed`.
- Latest deployment attempt: `dep-dbsva6c9v7es73bordlg`, commit `fe5a82d856f8733d0094e7d4599733da93537719`, created 2026-11-15 18:08Z, status `update_failed`.
- Auto-deploy is disabled; service plan is Free; service is not suspended.

The historical successful deployment record identifies source commit `c7cf1eb...`, and source inspection at that commit showed direct legacy storage RPC calls. This establishes the code associated with that historical successful deploy only. It does **not** establish that the service is currently running, healthy, receiving traffic, or that this is the active deployment now. The user's dashboard status is Failed deploy and must be treated as the current operational status.

A Render log query for the latest failed deployment window (2026-11-15 18:07–18:10Z) returned no build or app log entries. The deployment detail record only confirms `update_failed`; the underlying failure cause is not yet established. No redeploy, restart, service configuration change, or environment-variable change was performed.

### Updated caller compatibility wording

The source-at-historical-successful-deploy shows that the last known successfully deployed runtime version used direct legacy storage RPCs. The latest service state is Failed deploy, so current traffic/instance behavior is unknown. Do not assert that the runtime is currently live or that it is actively invoking those functions. The live database ACL evidence remains valid independently: four legacy storage functions still grant EXECUTE to `ghm_runtime`.

### Next investigation

Diagnose the 2026-11-15 failed deployment `dep-dbsva6c9v7es73bordlg` and preceding build failure `dep-dbsv8cuk1f9s73ada3ig` from Render's available event/build details or the dashboard's deploy log view. The Render logs API query returned no entries for the latest failed window, so obtain the exact failure reason before changing source, configuration, or triggering another deployment. Keep Actor Gateway deployment blocked until its own failure cause is similarly established. No deploy should be triggered merely to refresh status.


## Follow-up — classify the 2026-11-15 Runtime deploy failure — 2026-12-03

Further Render event inspection refined the earlier failure record:

- Event `evt-dbsv8fjo00dc73clb5lg`: the 2026-11-15 18:04:45Z build for `dep-dbsv8cuk1f9s73ada3ig` failed with non-zero exit 2. The existing 2026-11-15 build handover records TypeScript missing declaration errors because the build command omitted devDependencies.
- Event `evt-dbsvab19aqoc73ac97gg`: the later build for `dep-dbsva6c9v7es73bordlg` succeeded at 18:08:44Z.
- Event `evt-dbsvaenj5k9c73f58d20`: that later deployment ended failed at 18:08:58Z with `failure.nonZeroExit=1`, `evicted=false`. This is a post-build process/startup failure, not another TypeScript build failure.
- Current Render service metadata reports Build Command `npm ci --include=dev && npm run build` and Start Command `npm start` (which resolves in the checked source's `package.json` to `node dist/server.js`). This confirms the dev-dependency build-command correction is currently reflected in service configuration; it does not resolve the later startup exit.
- The 2026-11-15 deployment commit `fe5a82d...` changed only the handover document, not runtime source. At that source revision, `src/server.ts` performs startup checks in this order: database connection/query, strict runtime principal assertion (both session_user and current_user must be `ghm_runtime`, with least-privilege flags and no untrusted memberships), then—only when non-production or `GHM_RUNTIME_FUNCTION_ALLOWLIST_ENFORCED=true`—the exact SECURITY DEFINER EXECUTE allow-list assertion; it then listens on the configured port. Module initialization also requires production `GHM_RUNTIME_DATABASE_URL`, `INVITE_CODE`, `CORS_ORIGINS`, and `DATABASE_SSL=true`.
- These are source-level candidate failure points only. Render's event reason reports only non-zero exit 1. The Render logs API returned no application/build log records for the 18:08:35–18:09:30Z window, and no event exposes the thrown startup message. Therefore the exact cause is still unconfirmed; do not select one candidate as the cause or change production environment/DB privileges speculatively.
- No redeploy, restart, environment change, database mutation, migration execution, or service configuration change was made during this investigation.

### Next diagnostic gate

Obtain the exact application startup output for deploy `dep-dbsva6c9v7es73bordlg` from the Render dashboard's deploy/runtime log view. The safe error handler in this source intentionally logs only error name and optional code, not the exception message; the startup event itself may therefore remain insufficient even if recovered. If the dashboard exposes only the same sanitized event, use a reviewed diagnostic change that reports a safe, non-secret startup stage and stable error code (never connection strings, credentials, SQL parameters, or raw error messages) before another controlled deploy is considered. Keep PR #322 open/draft, production batch manifest empty, and no migrations authorized.


## Follow-up — isolate new Runtime startup guard introduced before failed deploys — 2026-12-03

Compared the actual last-known-successful Runtime source (`c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`) with the source used by both failed 2026-11-15 attempts (`8f3ee5748679c736aaefc7bcf9f6716b5453314a` and `fe5a82d856f8733d0094e7d4599733da93537719`).

Verified file-content SHA-256 identifiers from GitHub file metadata:
- `src/server.ts`: historical successful `a289d198444621cbb05fe9b9c3f4797652163ccd`; failed-deploy source `bdc0103cd5146f47a1827be69194f7c9c560702a`.
- `src/config.ts`: historical successful `2b5f17f31cec6ba2d159d906ed890f3034070dda`; failed-deploy source `f2d096d23cf3fe38e9919e13eed4368ef5f28efb`.
- `src/runtime-principal.ts` and `src/db/runtime-database-privileges.ts` did not exist at the historical successful commit; both exist in the failed-deploy source.
- The two failed-deploy commits are documentation-only commits relative to one another; their `src/server.ts`, `src/config.ts`, and runtime guard file hashes are identical. Both deployment triggers reported `envUpdated=false`.

The historical successful `src/server.ts` performed a simple `SELECT 1` database connectivity check before listening. The failed-deploy source instead queries the database identity and unconditionally calls `assertRuntimeDatabaseIdentity` before listening. That assertion requires:
- `session_user = current_user = ghm_runtime`;
- database CONNECT true / CREATE false;
- schema `ghm` USAGE true / CREATE false;
- login true, INHERIT false, and no superuser, createdb, createrole, replication, or bypass-RLS attributes;
- no untrusted role memberships under the source's exact membership predicate.

The function EXECUTE allow-list check is conditional in production and runs only if `GHM_RUNTIME_FUNCTION_ALLOWLIST_ENFORCED=true`; it is not the unconditional first new guard. Production config also changed from `DATABASE_URL` to required `GHM_RUNTIME_DATABASE_URL`, alongside required `INVITE_CODE`, `CORS_ORIGINS`, and `DATABASE_SSL=true`. The user has previously confirmed that `GHM_RUNTIME_DATABASE_URL` is configured for the dedicated runtime login; its secret value was not read or exposed.

**Leading code-level hypothesis:** the newly introduced runtime identity assertion is the first clear startup behavior change between the last known successful deploy and the failed deploys, and is therefore the leading candidate for the exit-1 startup failure. This is not yet proven: Render's failure event exposes only non-zero exit 1, and its log API returned no application logs. Configuration validation or database connectivity remain alternative causes. Do not change the guard or database grants based only on this hypothesis.

### Required read-only production verification

Use the existing dedicated `ghm_audit_login` psql terminal, first verify both transaction read-only settings are `on`, then inspect the exact runtime principal identity/attributes/memberships and the effective privileges that the startup assertion evaluates. Do not use Render's generic SQL connector for this: it connects as `ghm_app_user`/`ghm_db_user`, not `ghm_runtime`. Do not change any role, grant, environment variable, or deploy until the identity evidence is compared with the assertion's exact predicate.

No deployment, restart, environment change, database mutation, or migration execution occurred in this follow-up. PR #322 remains open/draft/unmerged; production batch manifest remains empty.


## Runtime principal audit follow-up — 2026-12-03 20:28Z

The dedicated production psql terminal was re-verified before the activity query:
- `current_user=session_user=ghm_audit_login`, database `ghm_db`.
- `transaction_read_only=on` and `default_transaction_read_only=on`.

The exact `ghm_runtime` role catalog query returned:
- LOGIN true; INHERIT, SUPERUSER, CREATEDB, CREATEROLE, REPLICATION, and BYPASSRLS all false.
- Database CONNECT true / CREATE false.
- Schema `ghm` USAGE true / CREATE false.

The membership query returned two rows with `ghm_db_user` as the member of `ghm_runtime`; neither row showed `ghm_runtime` as a member of another role. Both rows are permitted by the current `src/db/runtime-principal.ts` membership predicate, which allows `ghm_db_user` as the only role member of `ghm_runtime`. The role attributes and privilege predicates therefore match the source's expected role-level conditions.

The subsequent `pg_stat_activity` query returned zero rows for `ghm_runtime`, `ghm_db_user`, and `ghm_app_user`. A visibility check then showed `pg_read_all_stats=false`, one visible database session, and one visible username (the audit session). Therefore the empty result is **not evidence that no Runtime connection exists**; the audit login cannot see other users' activity. The audit terminal's identity is not the Runtime connection identity.

No production roles, grants, memberships, settings, environment variables, services, or deployments were changed. No SQL mutations or migrations were executed.

### Current diagnostic conclusion

The source at failed deployment commit `fe5a82d856f8733d0094e7d4599733da93537719` unconditionally calls `assertRuntimeDatabaseIdentity` after its first database query and before listening. The role-level attributes and privilege predicates pass the read-only catalog inspection, but the decisive condition `session_user=current_user='ghm_runtime'` has not been observed on an actual Runtime connection. The latest failed deployment remains a post-build process exit 1; Render's deployment detail does not expose the thrown startup message, and the prior log query returned no entries.

Consequently the identity assertion remains a plausible startup failure point, but it is not confirmed. Do not alter the assertion, grant `pg_read_all_stats`, change the Runtime login, or redeploy speculatively. The next useful evidence must come from an approved, secret-safe startup diagnostic or an authorized way to observe the actual Runtime connection identity. The production batch manifest remains `[]`; PR #322 remains open/draft/unmerged.


## Exact-head CI and PR state refresh — 2026-12-03 20:49Z

Rechecked PR #322 directly after the Cloudflare/browser concern:
- PR remains open, draft, unmerged; base `main`; current head `21e256f9a48ee23a53097b3bce9c8e70f9986c30`.
- Exact-head workflow run #5978 (`47196713686`) completed successfully.
- Both `quality` and `web-quality` jobs completed successfully.
- The quality job completed the explicit `Qualify exact first-five migration ledger and legacy RPC ACLs` disposable PostgreSQL qualification and the broader test/security qualification steps.
- The web-quality job completed its build, tests, and dependency/security checks.
- Browser/Cloudflare challenge is therefore separate from CI execution; it is not a CI failure.

The latest handover update is documentation-only. Production batch manifest remains `[]`. The migration-prefix/exposure-window and fresh restore-verified backup requirements remain separate production gates. No merge, deployment, production SQL, grant change, or migration execution was performed.
