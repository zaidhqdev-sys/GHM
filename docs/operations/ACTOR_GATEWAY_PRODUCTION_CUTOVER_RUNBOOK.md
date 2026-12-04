# Actor Gateway Production Migration and Cutover Runbook

**Status: CONTROLLED DRAFT — NOT AUTHORIZATION TO EXECUTE**

This runbook defines the release gates and operator evidence for moving GHM production callers from legacy Runtime database access to the Actor Gateway. It is deliberately not an automatic runner. It does not authorize a migration, manual cutover, grant, deployment, traffic change, or production database operation.

## 1. Current production position

As of 2026-12-04:

- The read-only production migration planner connected as `ghm_audit_login` to `ghm_db` over verified TLS in a read-only transaction.
- Planner result: `READ_ONLY_PLAN_ONLY`; 150 source migrations, 105 ledger rows, 95 current-source applied, 10 ledger-only historical entries, 55 pending migrations, zero checksum/name mismatches.
- The committed production migration batch manifest is empty (`config/production-migration-batches.json = []`). No batch is selected or authorized.
- The live Actor Gateway principal attributes/membership passed the principal preflight, but the live principal lacks `USAGE` on schema `ghm`. The 2026-12-04 read-only ACL audit also did not show the expected Gateway function EXECUTE grants.
- Actor Gateway Render service has no successful deployment in the inspected deployment history; the latest available deployment evidence is failed and its historical logs were unavailable.
- Runtime production startup is independently blocked because production storage mode requires a valid `GHM_ACTOR_GATEWAY_URL`; no healthy, approved Gateway origin/network path has been qualified.
- PR #322 and PR #323 were open/draft/unmerged at the last reviewed heads. Their CI results are not production database or deployment qualification.

**Result:** No migration batch or manual cutover is currently eligible. Keep the manifest empty. Do not create a Gateway URL workaround, hand-grant schema/function privileges, or deploy against the incomplete live ACL contract.

## 2. Scope and separation

This runbook covers Actor Gateway-related migrations and manual cutovers only.

Authentication Issuer cutovers under `database/cutovers/20261112010000_*` and `2026120101*` / `2026120103*` are a separate release and rollback track. They must use their own Auth Issuer handover/runbook and must not be mixed into this Actor Gateway cutover window.

The automatic migration command is `npm run migrate`. The production planner command `npm run plan:migrations:production` is read-only and never executes SQL. No general manual-cutover runner is defined in the reviewed `package.json`. Cutover SQL files must remain outside `database/migrations`.

## 3. Authority and connection rules

### Read-only audit

Use only the dedicated `ghm_audit_login` connection for pre/postflight catalog inspection. Before every audit query, verify and record:

- `session_user = ghm_audit_login`
- `current_user = ghm_audit_login`
- `current_database() = ghm_db`
- `transaction_read_only = on`
- TLS certificate verification is enabled.

The migration planner enforces these checks. An audit performed through the Render SQL console as `ghm_app_user` / `ghm_db_user` is not a substitute for the dedicated audit identity.

### Migration and manual cutover authority

Do not use the audit identity, Runtime identity, Auth Issuer identity, or Actor Gateway identity to apply migrations/cutovers.

Where a cutover contains an operator guard, the expected identity is explicitly:

- `session_user = ghm_migrator`
- `current_user = ghm_schema_owner`

Verify both values in the same psql session immediately before the operation. A session showing `ghm_app_user`, `ghm_db_user`, `ghm_audit_login`, or any other identity is a hard stop. Do not try to fix role identity by issuing ad hoc `SET ROLE` commands unless the reviewed role design and cutover instructions explicitly authorize it.

Some older cutover files do not include an in-file operator guard. That absence does not relax the authority requirement: do not execute them until their operator identity, ownership and rollback procedure have been formally reviewed and added to the release checklist.

## 4. Mandatory release gates

Every gate below must have affirmative, timestamped evidence. A failed, missing, stale, or ambiguous result is a STOP.

### Gate A — source and migration integrity

- Confirm the release commit and branch are the intended reviewed mainline.
- Reconcile the complete migration ledger and checksums with the current source using the read-only planner.
- Resolve all checksum/name mismatches, unknown ledger-only entries, retained-history exceptions and orphaned provenance exceptions.
- Review the exact pending contiguous prefix and every migration's SQL, dependencies, rollback/forward compatibility and batch limit.
- Confirm the production batch manifest contains only the explicitly reviewed contiguous batch. It is currently `[]`; do not populate it as part of this runbook.
- Reconcile PR #322 changes against all later replacement wrappers and application caller changes. Passing CI alone is insufficient.

### Gate B — recovery point

Immediately before any production mutation:

- Capture a fresh production recovery point using the approved Render backup/export procedure.
- Record backup identifier, database, region, timestamp, completion status, retention, and operator.
- Independently verify that the backup is readable/restorable using the approved restore rehearsal or verification evidence.
- Confirm the restore procedure, expected recovery time, and data-loss window with the release owner.
- A backup that merely started, an unverified export, or an old handover reference is not sufficient.

No cutover may proceed without a fresh verified recovery point.

### Gate C — production principals and ACL baseline

Using the dedicated read-only audit session, capture the full baseline:

- Gateway role attributes and exact membership edge/options.
- Database CONNECT and CREATE.
- Schema `ghm` USAGE and CREATE.
- Direct table/view/foreign-table privileges.
- Column-level INSERT/UPDATE/REFERENCES.
- Sequence USAGE/SELECT/UPDATE.
- Effective EXECUTE privileges for every expected Gateway signature.
- PUBLIC and `ghm_runtime` execution of Gateway wrappers.
- Function owner, SECURITY DEFINER flag, pinned search_path, and default function ACLs.
- Legacy Runtime grants that each planned cutover will remove.

The baseline must match the expected pre-cutover state encoded in the relevant SQL guards. Do not hand-grant missing privileges to make a cutover pass.

### Gate D — healthy Actor Gateway and network path

Before setting `GHM_ACTOR_GATEWAY_URL` or moving production traffic:

- Deploy the reviewed Actor Gateway source to the intended Render service.
- Verify the service is healthy and `/healthz` succeeds from the intended caller network.
- Confirm the production process uses the dedicated `GHM_ACTOR_GATEWAY_DATABASE_URL`, strict TLS settings, the expected Gateway role, ES256 public key/kid, and capability assertion secret configuration without exposing secret values.
- Prove the actual production-mode app composition registers and constructs every required reader/route. TypeScript client or route source presence is not proof.
- Qualify the real network path. A public Render URL, placeholder Cloudflare Worker/Hyperdrive configuration, or a passing local/disposable test is not evidence of an approved private/controlled production origin.
- Confirm no old or unhealthy Gateway instance receives traffic.

Current state does not pass this gate.

### Gate E — Runtime and Connect caller qualification

Before any legacy permission is revoked:

- Deploy the reviewed Runtime build with the real, healthy Gateway URL and required credentials.
- Verify Runtime startup and health with production storage mode enabled.
- Verify every route that calls the Gateway against the deployed service and production database.
- Verify Connect service assertions, actor resolution, signed request context, nonce/replay handling, tenant/business scoping, and failure behavior.
- Verify storage provider attestation separately from the user/actor assertion.
- Exercise both success and denial cases, including unauthorized actor, wrong business, replay, expired assertion, malformed context, missing wrapper, Gateway timeout and Gateway unavailable.
- Verify all old Resource API instances that can call the legacy RPCs have been drained before cutovers whose SQL requires this.

### Gate F — cutover-specific prerequisites and rollback

- Check the exact migration versions and function signatures required by the cutover.
- Check the in-file operator guard and required principal identity.
- Check the exact paired rollback file. If no paired rollback exists, the cutover is **not executable** until a reviewed rollback is authored, tested on disposable PostgreSQL, and committed.
- Verify rollback is compatible with the post-cutover schema and does not re-enable PUBLIC, migrator, or Gateway access accidentally.
- Confirm the caller/traffic reversal order before restoring legacy grants.

### Gate G — approvals

Obtain explicit written approval from the database owner and release owner for:
- The exact migration batch and commit.
- Each individual manual cutover file.
- The backup/recovery point.
- The deployment/traffic window.
- The rollback decision owner and stop conditions.

Approval for one migration batch is not approval for manual cutover SQL.

## 5. Required ordering

Use this order; do not skip or reorder steps:

1. Complete source/PR review and migration checksum/provenance reconciliation.
2. Review the exact contiguous migration batch and its disposable-PostgreSQL qualification.
3. Capture and independently verify a fresh production recovery point.
4. Apply only the explicitly approved automatic migration batch through the reviewed migration process, with the exact migrator authority and captured output.
5. Verify the migration ledger and all resulting schema/function definitions with the read-only audit identity.
6. Complete the Gateway role/schema/function provisioning through the reviewed migration sequence. Do not hand-grant missing privileges.
7. Deploy and qualify the Actor Gateway against the actual production database and approved network path.
8. Deploy and qualify Runtime/Connect callers using the real Gateway URL; confirm all required operations and denial paths.
9. Drain old Resource API/Runtime instances wherever the cutover SQL requires them out of traffic.
10. Apply one manual cutover at a time, only after its own preconditions and rollback are checked. Never bundle unrelated cutovers into one opaque SQL session.
11. Capture the cutover SQL output and immediately perform a fresh read-only ACL/postcondition audit.
12. Run production smoke tests for the exact affected feature and verify no legacy caller remains.
13. Continue to the next cutover only after the previous one has passed its postconditions and evidence has been reviewed.

If any step fails, stop. Do not continue to later cutovers to “complete the batch”.

## 6. Cutover inventory and rollback status

All listed files are manual operations, not automatic migrations. A missing paired rollback is a release blocker, not permission to improvise grants during an incident.

| Cutover file | Main effect / mandatory precondition | Paired rollback in repository |
|---|---|---|
| `20261111010000_revoke_legacy_capability_governance_runtime.sql` | Revokes three legacy capability governance RPCs; requires deployed Gateway, configured URL and capability administration routes E2E-qualified | **None identified** |
| `20261111020000_revoke_legacy_registration_identity_runtime.sql` | Revokes legacy registration identity read/write RPCs after signed Gateway routes E2E-qualified | **None identified** |
| `20261111030000_revoke_legacy_business_capability_runtime_mutations.sql` | Revokes evidence INSERT/table/column/sequence and three legacy mutation RPC grants; requires signed routes, resolved Render role model and fresh verified backup | **None identified** |
| `20261111110000_revoke_legacy_saved_business_runtime.sql` | Revokes direct saved-business table/sequence and legacy function access; requires Resource API and Gateway routes qualified and fresh backup | **None identified** |
| `20261111130000_revoke_legacy_business_hours_runtime.sql` | Revokes legacy business-hours function/table/sequence access; requires Gateway routes, verified identities and fresh backup | **None identified** |
| `20261111150000_revoke_legacy_trust_score_runtime.sql` | Revokes legacy trust-score function/table/sequence access; requires Gateway routes, verified identities and fresh backup | **None identified** |
| `20261111160000_revoke_legacy_business_logo_runtime.sql` | Revokes legacy business-logo setter; requires Gateway routes, verified identities and fresh backup | **None identified** |
| `20261112160000_campaign_directory_review_actor_gateway.sql` | Creates/grants three Gateway wrappers, extends capability assertion operations, revokes legacy Runtime RPCs; requires `ghm_migrator` / `ghm_schema_owner` and old Resource API instances drained | `20261112161000_campaign_directory_review_actor_gateway_rollback.sql` |
| `20261116010000_revoke_legacy_storage_metadata_runtime.sql` | Revokes five legacy storage metadata RPCs after checking all five Gateway wrappers and pre-cutover ACL/function properties; requires exact migrator/schema-owner identity, qualified callers and verified recovery point | `20261116010000_restore_legacy_storage_metadata_runtime.sql` |
| `20261120012000_revoke_legacy_business_capability_runtime_create.sql` | Revokes table/column/sequence INSERT for Business Capability after signed create route, Gateway principal, role model and backup are qualified | **None identified** |

### Rollback constraints

- Campaign/review rollback explicitly requires Gateway routes out of traffic and Resource API rolled back to a version calling the legacy functions. It restores the three legacy Runtime function grants and revokes Gateway EXECUTE on the three wrappers. It does not reverse migration history or drop wrapper code.
- Storage rollback explicitly requires the same migrator/schema-owner identity, validates the reviewed post-cutover ACL state and all five Gateway wrappers, then restores only the five reviewed `ghm_runtime` EXECUTE grants. PUBLIC, migrator and Gateway remain denied.
- For the other seven cutovers, no paired rollback file was found in the current-main cutover tree. Do not invent a rollback by copying GRANT statements from memory or applying broad grants. Add and qualify a narrowly scoped paired rollback before scheduling each such cutover.

## 7. Post-cutover verification

Immediately after each manual cutover, use a new read-only audit transaction and record:

- Exact audit identity and read-only state.
- The target legacy function/table/column/sequence grants are absent for the intended principals.
- Gateway wrappers exist with exact signatures, expected owner and SECURITY DEFINER/search_path properties.
- Gateway has EXECUTE only on the exact intended allowlist.
- PUBLIC and `ghm_runtime` cannot execute Gateway-only functions.
- No unintended grant was added to `ghm_migrator`, `ghm_actor_gateway`, or other roles.
- The function default ACLs remain safe.
- Runtime and Connect smoke tests succeed through the Gateway; legacy code paths are not receiving production traffic.
- The migration ledger has not been altered by manual cutover SQL.

If postconditions fail, stop traffic changes and follow only the pre-reviewed rollback. If no reviewed rollback exists, keep the feature out of traffic and escalate to the database/release owners; do not improvise SQL.

## 8. Evidence record template

Create one immutable evidence record per migration batch and one per manual cutover. Include:

- Change/PR/commit and exact source file hashes.
- Operator and approvers.
- Start/end timestamps with timezone.
- Database, region, exact `session_user`, `current_user`, and transaction read-only state where applicable.
- Backup/recovery-point identifier and independent verification evidence.
- Migration planner JSON and migration runner output (redact credentials).
- Gateway/Runtime deployment identifiers and health evidence.
- Route test matrix, including success and denial results.
- Old-instance traffic drain confirmation.
- Exact SQL file name/hash and execution output.
- Before/after ACL audit output.
- Rollback file/hash and rollback rehearsal evidence.
- Final decision: pass, stop, or rolled back.

Never place connection strings, passwords, private keys, assertion secrets, bearer tokens or other credentials in the evidence record.

## 9. Explicit stop conditions

Stop and do not proceed if any of the following occurs:

- Planner identity, TLS, read-only, checksum, provenance, allowlist or batch gate fails.
- Batch manifest is empty or does not contain the explicitly approved batch.
- Backup is missing, stale, unverified or cannot be restored.
- Any expected Gateway schema/function privilege is missing or broader than expected.
- Gateway or Runtime health/network path is unqualified.
- Any required route is not registered or fails production end-to-end qualification.
- Any old Resource API instance can still call the legacy path when the cutover requires it drained.
- The exact operator identity does not match the SQL guard.
- A paired rollback is absent or unqualified.
- Post-cutover ACL verification or smoke tests fail.
- A requested change would enable paid checkout/entitlements contrary to the current early-launch scope.

## 10. Current next actions

1. Finish the exact 40-signature/function-to-migration-to-caller matrix and reconcile PR #322's early legacy revocations with their replacement routes.
2. Resolve the Gateway schema USAGE and function allowlist through the reviewed migration chain; do not hand-grant.
3. Qualify the Gateway production service and approved network topology.
4. Qualify Runtime startup and actual production-mode caller composition.
5. Author and disposable-PostgreSQL-qualify paired rollback scripts for the seven one-way cutovers before any of them can be scheduled.
6. Re-run the read-only planner and obtain explicit release approval before selecting any contiguous migration batch.

**Until all relevant gates pass, the correct production action is no action.** Keep `config/production-migration-batches.json` as `[]`. No migration or cutover is authorized by this document.
