# GHM Production Migration Reconciliation — Actor Gateway Continuation

**Audit evidence date:** 2026-11-15 16:43 UTC  
**Repository reviewed:** `zaidhqdev-sys/GHM`, current `main` at `a81f61959aadbc1c5b017d3cb80bcae0854f3ef0`  
**Production target:** Render `ghm-db` / `ghm_db`, PostgreSQL 18, Frankfurt  
**Status:** INVESTIGATE — exact pending inventory recorded; production execution remains blocked  
**Scope:** Read-only source/PR/branch review and handover only. No migration, role, grant, credential, secret, deployment, environment or data mutation.

## 1. Latest supplied production audit

The user's exact production audit reported:

| Field | Result |
|---|---:|
| Repository migrations | 137 |
| Live production ledger rows | 105 |
| Pending migrations | 42 |
| Pending allowlist matches | false |
| Pending allowlist mismatch count | 1 |
| Unexplained checksum mismatch count | 0 |
| Name mismatch count | 0 |
| Unrecognized extra count | 0 |
| Orphaned historical exception count | 0 |
| Invalid retained-history count | 0 |
| Verdict | `INVESTIGATE` |

The latest applied migration reported for the production ledger was `20261109210000_deactivate_unrecognized_public_directory_records`. All 42 pending versions are later than that version in the supplied audit.

This remains the latest authoritative full-ledger audit in this handover. A subsequent Render connector read-only SQL query ran as `session_user=ghm_app_user`, `current_user=ghm_db_user`; that identity was denied SELECT on `ghm.ghm_schema_migrations`. No attempt was made to SET ROLE, bypass the ACL, or use a different credential. Therefore that connector query did not refresh the ledger audit.

## 2. Exact 42-item pending inventory from the supplied audit

### 2026-11-10 (14)

1. `20261110010000_add_business_supplier_classification`
2. `20261110100000_create_account_onboarding_progress`
3. `20261110120000_create_business_relationship_outcome_read_models`
4. `20261110140000_allow_pending_storage_object_cleanup`
5. `20261110160000_add_admin_capability_catalogue_governance`
6. `20261110210000_add_actor_gateway_principal_guard`
7. `20261110220000_add_actor_gateway_self_identity_read`
8. `20261110230000_add_gateway_business_registration_identity_read`
9. `20261110233000_add_gateway_business_registration_identity_write`
10. `20261110240000_enforce_capability_catalogue_cross_row_invariants`
11. `20261110250000_add_gateway_capability_governance`
12. `20261110260000_gateway_supplier_classification_cutover`
13. `20261110265000_reconcile_business_profile_legacy_contract`
14. `20261110270000_gateway_business_profile_update`

### 2026-11-11 (18)

15. `20261111020000_bind_capability_gateway_actor_to_signed_assertion`
16. `20261111030000_bind_supplier_gateway_actor_to_signed_assertion`
17. `20261111040000_bind_business_profile_gateway_actor_to_signed_assertion`
18. `20261111050000_bind_registration_and_self_identity_to_signed_gateway_actor`
19. `20261111060000_bind_gateway_assertions_to_request_context`
20. `20261111070000_add_signed_business_capability_mutations`
21. `20261111100000_add_signed_saved_business_gateway`
22. `20261111130000_add_signed_business_hours_gateway`
23. `20261111140000_add_business_hours_read_projections`
24. `20261111150000_add_signed_trust_score_gateway`
25. `20261111160000_add_signed_business_logo_gateway`
26. `20261111170000_add_trust_score_read_projections`
27. `20261111210000_revoke_runtime_account_external_identity_table_access`
28. `20261111220000_revoke_unused_auth_runtime_entry_points`
29. `20261111230000_add_token_bound_recovery_revocation_result`
30. `20261111240000_revoke_runtime_quoteflow_migration_provisioning`
31. `20261111250000_revoke_runtime_external_identity_link`
32. `20261111260000_revoke_runtime_external_identity_bootstrap`

### 2026-11-12 (10)

33. `20261112020000_add_token_bound_password_recovery_reset`
34. `20261112030000_add_conditional_password_rehash`
35. `20261112040000_revoke_runtime_quoteflow_reset_enrollment_registration`
36. `20261112050000_revoke_public_default_function_execution`
37. `20261112070000_revoke_legacy_unsigned_actor_gateway_overloads`
38. `20261112080000_signed_connect_business_provisioning_gateway`
39. `20261112090000_pin_security_definer_search_path`
40. `20261112140000_add_signed_storage_metadata_actor_gateway`
41. `20261112150000_add_storage_provider_workflow_attestation`
42. `20261112170000_revoke_redundant_migrator_business_mapping_lookup`

## 3. Exact allowlist mismatch

Current `main` has seven entries in `config/pending-migrations.production.json`:

- `20261110100000_create_account_onboarding_progress`
- `20261110120000_create_business_relationship_outcome_read_models`
- `20261110140000_allow_pending_storage_object_cleanup`
- `20261110210000_add_actor_gateway_principal_guard`
- `20261110220000_add_actor_gateway_self_identity_read`
- `20261110230000_add_gateway_business_registration_identity_read`
- `20261110233000_add_gateway_business_registration_identity_write`

All seven are members of the supplied 42-item production pending set. The file omits the other 35 pending migrations. The audit's mismatch count of one is the failed set comparison; it is not one individual missing migration.

**Do not simply replace the seven entries with all 42.** The current production migration runner imports this file, checks the pending set against it, then iterates every repository migration and executes every not-yet-applied migration inside one transaction. It has no batch/through-version execution boundary. Replacing the file with all 42 would authorize all 42 to run in one production migration invocation.

Relevant current source:
- `src/db/migrate.ts`
- `src/db/production-pending-migration-allowlist.ts`
- `scripts/forensic-migration-reconciliation.mjs`
- `config/pending-migrations.production.json`

The forensic audit's `npm run audit:migrations:predeploy` is read-only. Do not confuse it with `npm run migrate`, which executes pending SQL.

## 4. Why the 42 migrations must not be applied as one batch yet

The queue is not a single additive Actor Gateway installation. It combines onboarding and relationship read models, capability governance, Actor Gateway operations, authentication/identity privilege changes, QuoteFlow migration revocations, global function default-privilege hardening, Connect business provisioning and storage metadata/provider workflows.

Source review of representative current-main migrations found production-impacting cutovers and revocations, including:

- `20261110260000_gateway_supplier_classification_cutover` revokes `ghm_runtime` execution on the legacy supplier-classification function and grants the gateway wrapper.
- `20261110270000_gateway_business_profile_update` revokes `ghm_runtime` execution on the legacy Business profile update function and grants the gateway wrapper.
- `20261111220000_revoke_unused_auth_runtime_entry_points` removes runtime execution on auth session/password/account administration functions.
- `20261111240000`, `20261111250000`, and `20261111260000` remove runtime execution on QuoteFlow migration provisioning and external-identity linking/bootstrap functions.
- `20261112050000_revoke_public_default_function_execution` changes global default privileges for functions created by `ghm_schema_owner`.
- `20261112070000_revoke_legacy_unsigned_actor_gateway_overloads` removes execution on the old unsigned gateway assertion helper.
- `20261112080000_signed_connect_business_provisioning_gateway` moves Connect business provisioning and mapping into a signed gateway operation and revokes the old mapping helper.
- `20261112140000_add_signed_storage_metadata_actor_gateway` creates gateway storage operations and revokes legacy runtime execution on those operations.
- `20261112150000_add_storage_provider_workflow_attestation` introduces a separate provider-workflow attestation secret/nonce boundary and gateway-only transitions.

These are deliberate security changes, but applying them before the corresponding gateway/auth service and client paths are live and qualified risks breaking active production workflows. The latest production GHM runtime deployment is still the older live commit `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`; a later deployment failed startup because production storage requires `GHM_ACTOR_GATEWAY_URL`. The production Actor Gateway has not been deployed or smoke-tested.

The assertion migration `20261111020000_bind_capability_gateway_actor_to_signed_assertion` creates the protected assertion secret table and nonce table but does not provision the secret row. Secret provisioning is a separate controlled step and must not be assumed complete after applying migrations.

## 5. Production Actor Gateway prerequisite evidence

Read-only production checks recorded on 2026-11-15:

- `ghm_actor_gateway` exists as LOGIN / NOINHERIT with SUPERUSER, CREATEDB, CREATEROLE, REPLICATION and BYPASSRLS all false.
- Its observed sole membership relationship is the Render administrator `ghm_db_user` as a member of `ghm_actor_gateway`, with ADMIN OPTION=true, INHERIT=false and SET=false. The gateway role itself has no outgoing memberships.
- Current migration `20261110210000_add_actor_gateway_principal_guard.sql` intentionally allows exactly this one bounded `ghm_db_user` membership and rejects all other membership relationships/options. Older handover wording that says the guard rejects every membership involving the gateway is superseded.
- `ghm_db_user` still has CREATEROLE/CREATEDB and ADMIN OPTION over protected roles. This is the separate role-authority issue covered by Amanda's Render support conversation and `docs/security/RENDER_ACTOR_GATEWAY_ROLE_SEPARATION_HANDOVER_2026-11-12.md`. Do not improvise grants or role changes.
- The prior read-only production catalog query found zero `ghm.gateway_*` and zero `ghm.assert_actor_gateway*` functions installed. The 42 pending migrations include the function installation chain.
- A fresh verified production backup/recovery point remains unconfirmed; the last identified archive was 4 November, before the 10 November role work.
- No production Actor Gateway DB credential or assertion secret has been provisioned/verified for a dedicated service.

## 6. Repository / PR / branch reconciliation

Current `main` was `a81f61959aadbc1c5b017d3cb80bcae0854f3ef0` at the time of this review. Open PR inventory was rechecked before documenting:

- PR #284 — Actor Gateway assertion replay/timestamp qualification; open draft, head `4c5710f50bc61a611e07f5ef904d319019bf1782`, exact-head CI run `43752492009` passed. Test-only; no production migration.
- PR #264 — gateway registration identity milestone; open, documentation-only, head `b2f7f1d514dd380db1579c907cf06efa9ff48fa1`.
- PR #243 — supplier classification / Connect Marketplace; open draft, head `1246ed74a81b3fc607e6f65f3cd8036bc081ab1b`.
- PR #244 — Business engagement/Analytics API; open draft, head `f418407bface1146e4cf0147424fb91bff81328a`.
- PR #233 PayFast and PR #201 QuoteFlow legal acceptance remain separate; do not bring PayFast or paused legal work into this Actor Gateway migration task.

Migration-related branches were also checked:
- `fix/exact-production-pending-migration-allowlist` at `9ea0de17bf029ed78b2b856c8576dbf9ee6d885f` is 559 commits behind current main and contains an obsolete one-entry allowlist; do not reuse.
- `fix/migration-runner-strict-tls-20261115` at `a90a7873407b3f1f3fe942ed1b572c3c85f15740` is diverged (16 ahead / 56 behind) and changes migration-runner/principal/checksum code; do not merge or cherry-pick without a full reconciliation.
- `fix/migration-audit-ssl-url-override-20261115` and `fix/production-migration-audit-tls-verification-20261115` are stale behind main with no remaining diff against current main.
- No open production migration-runner PR was found.

## 7. Safe next implementation sequence

1. Refresh the exact read-only production audit from the user's existing `C:\GHM-main` checkout using the strict-TLS forensic audit. Preserve the exact 42-list and summary as evidence; do not run `npm run migrate`.
2. Complete a file-by-file migration dependency and effective-ACL review of all 42 pending migrations, including the API/client route state and any existing manual cutovers.
3. Design a staged production migration mechanism. Separate the exact pending inventory snapshot from explicit execution-batch approval. Require a named batch and exact ordered version/name list; enforce a contiguous prefix of pending migrations and refuse gaps/out-of-order application. Add disposable PostgreSQL 18 tests for prefix application, refusal of unapproved entries, refusal of a skipped earlier migration, rollback, and repeat-run behavior.
4. Do not make `config/pending-migrations.production.json` authorize all 42 until the staged runner is implemented and qualified.
5. Clear the independent production gates before any DDL/role/secret/cutover: Amanda/Render role-administration remediation, fresh verified backup/recovery point, dedicated Actor Gateway DB login/secret handling, gateway service deployment and authenticated smoke tests.
6. Only after the staged plan and all production gates pass should an explicit production migration execution be scheduled and authorized.

## 8. Change record

This handover records source review and the user's supplied read-only audit. It does not claim a new production audit was run. No production SQL, migration, role/grant, secret, environment variable, Render service, Cloudflare resource, deployment or application data was changed.

## 9. Follow-up inventory reconciliation — 2026-11-26

A read-only exact-set comparison was completed between the 50-entry pending inventory in the user's `C:\\GHM-main` worktree (branch `feat/actor-gateway-production-migration-batches`) and the 52-entry inventory on this PR #305 branch (`feat/production-migration-batches-mainline-20261123`, HEAD `a0aa50b593aea887487c1eb1b0529e0c5776507f`).

Results:
- PR #305 inventory: 52 entries.
- Comparison inventory in `C:\\GHM-main`: 50 entries.
- Entries in PR #305 but absent from the 50-entry comparison: exactly two:
  - `20261120010000_add_signed_business_capability_create`
  - `20261120011000_allow_signed_business_capability_create_assertion`
- Entries in the 50-entry comparison but absent from PR #305: zero.
- The two migration files were independently inspected in both worktrees; their SHA-256 hashes match exactly:
  - `20261120010000_add_signed_business_capability_create.sql`: `E4AD9EDAF9C0CC8320099EAE0BC7D5A91FAC969A40ACA5B91CDCFB36F9E266D0`
  - `20261120011000_allow_signed_business_capability_create_assertion.sql`: `A5E21E71AAFE6B0A2DF41CB55E2926D1132B08B8F5377ADE38A5972E7346CF8C`

Conclusion: the two-entry difference is explained by the later signed Business Capability create migration pair. The PR #305 52-entry pending inventory is the complete candidate inventory for its audited source/ledger state; the 50-entry comparison inventory is missing those two entries. This comparison did not change either inventory or any migration file.

PR #305 remains open and draft, based on main commit `93ff3c774ce225760b0e3e2cf99a770b38e8a097`, with head `a0aa50b593aea887487c1eb1b0529e0c5776507f`; GitHub reported `mergeable=false` at the time of inspection. The production execution manifest remains exactly `[]`. No batch is authorized, and no production SQL or migration was executed.

**Do not repeat:** the 105-row production ledger/checksum reconciliation, the 52-entry allowlist reconciliation on PR #305, the PR #300 signed Business Capability migration checksum comparison, or this 50-vs-52 set comparison unless a specific new source/ledger/head change invalidates the recorded evidence. Next work should first inspect the reason PR #305 is reported non-mergeable and compare current base/head state; do not rerun production audit or migration qualification merely to revisit these completed checks.

## 10. PR #305 synchronization inspection — 2026-11-26

Following the 50-vs-52 inventory comparison, the next read-only task was to identify why PR #305 is currently non-mergeable and compare its head with current `main`.

Verified repository state:
- Current `main`: `8be9deaa8e007cdc1bbed0bbce95838fa45571a4`.
- PR #305 branch: `feat/production-migration-batches-mainline-20261123`.
- PR #305 head at start of this inspection: `64b7d8b1ca30e8e7d26e0703abe63452f8cbe070`.
- PR #305 base remains `main`, recorded base SHA `93ff3c774ce225760b0e3e2cf99a770b38e8a097`.
- Compare result: 86 commits ahead / 8 commits behind; merge-base is the recorded base SHA.
- The eight mainline commits since the merge-base are documentation-only changes to `docs/GHM_CURRENT_STATE.md`, `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md`, and `docs/HANDOVER_2026-11-16_ACTOR_GATEWAY_HOSTING_AND_CREDENTIALS.md`. No migration source or batch-runner code changed in those eight commits.
- The objectives file has identical blob SHA `1ec460fb070e771c485502dc7d4c65e360c7ab26` on `main` and the PR branch.
- The Actor Gateway hosting handover differs between branches. Both versions share the original 1,864-line base content, then append different content at the same end-of-file location: `main` adds the 25 November Render service/PORT reconciliation, while PR #305 carries its longer staged-startup implementation and qualification history. This is a likely textual merge-conflict area; exact GitHub conflict diagnostics were not available from the metadata response, so do not label it conclusively as the sole cause.
- The latest PR #305 check-run query shows a successful Cloudflare Pages preview for documentation commit `64b7d8b`. No quality/web-quality check run is attached to that documentation-only commit. Existing exact-head CI evidence for the unchanged implementation remains recorded in this handover; do not rerun it solely for this documentation commit.
- PR #305 has no submitted reviews or inline review threads at inspection.

Related PR status rechecked:
- PR #285 remains open/draft and non-mergeable; it is the separate bounded incremental migration-execution proposal and is not to be merged into PR #305 or revived as a competing implementation.
- PR #303 remains open/draft and non-mergeable; it is the separate manual Business Capability column-privilege cutover.
- PR #300 is closed and merged; its signed Business Capability create work is mainline.
- PRs #297 and #298 remain closed unmerged; their branches are preserved and are not to be reactivated.

No rebase, merge, force-push, branch update, local worktree change, migration, production SQL, database/role/ACL/credential/secret change, Render setting, deployment, payment action or paid resource was performed in this inspection.

**Next safe step:** before synchronizing PR #305 with `main`, inspect the owner's existing local PR #305 worktree and preserve any dirty/untracked work. Then reconcile the two append-only hosting-handover additions without dropping either history, incorporate the mainline documentation-only commits on the existing branch, and verify GitHub mergeability. Do not rebase/force-push, merge the PR, change its draft status, run migrations, or alter the empty production batch manifest as part of that synchronization.


## 2026-11-26 — mainline documentation reconciliation into PR #305

Read the existing PR #305 worktree inspection and compared the current `main` documentation against the existing PR branch before making this documentation-only synchronization. The PR branch tip before synchronization was `6e9c53528909030b7dfc36126ce5d02bc911e974`; the local worktree inspection showed a clean detached checkout at `a0aa50b593aea887487c1eb1b0529e0c5776507f`. No local worktree contents were changed.

- Replaced `docs/GHM_CURRENT_STATE.md` on this existing PR branch with the exact current `main` version. This carries forward the 23–25 November standing objectives, QuoteFlow local-first boundary, Connect Project/Opportunity migration scope, owner-confirmed product backend-transition baseline, and Authentication Issuer deployment-feasibility findings.
- Confirmed `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` has the same blob on `main` and the PR branch (`1ec460fb070e771c485502dc7d4c65e360c7ab26`); no redundant update was made.
- Reconciled the append-only hosting handover without replacing either branch's history. Preserved the PR branch's staged Gateway startup, migration dependency/transaction-boundary analysis, and source-backed rejection of legacy compatibility regrants; appended the separate 25 November mainline Render inventory/startup reconciliation. The Render section records the existing Free `ghm-actor-gateway` service and its observed `PORT must be a valid TCP port` startup error, keeps the Authentication Issuer distinct, and does not authorize a deployment or configuration change.
- The earlier proposed legacy runtime compatibility grants remain withdrawn; no legacy regrant migration is to be introduced. The migration transaction/deploy/verify boundary remains unresolved. `config/production-migration-batches.json` remains exactly `[]`.
- PR #305 remains open/draft. This synchronization does not merge or rebase the PR, change PR disposition, alter migration source/allowlists/manifest, run CI, execute production SQL, or change production database/roles/ACLs/credentials/secrets, Render/Cloudflare settings, services, deployments, payments, or paid resources.

This is documentation-only synchronization on the existing PR #305 branch. No new branch/worktree was created; no existing branch was force-updated.


### Synchronization commit and branch-state verification

The documentation synchronization was committed directly to the existing PR branch in three sequential commits:

- Current-state document: `56e8e84579ed3ff099414cd6d08985dd892463f5` (blob `ede5a4f719a5c85d5ae2e8e43c13ab1f128af52a`).
- Hosting handover reconciliation: `af3f2e779bb4a3b0ef2728999fb85ef4dfce5bcb` (blob `84d3c9c35baef80b7a2a9797ddc2a16a5a9e5075`).
- This handover update: `5f15ac5cbb098012310c580f8ca8ad2abb16878e` (blob `699fe0a57e1b4dc66c2ac080adcf2a46f5ee6a61`).

Post-write reads confirmed the two new current-state sections, both historical and mainline hosting-handover additions, the objectives document's unchanged blob, and the exact production batch manifest content `[]`. PR #305 remains open and draft. GitHub reports it is not currently mergeable; comparison against `main` reports a diverged history, 90 commits ahead and 8 behind. This task synchronized the relevant documentation content only; it did not merge `main` into the branch, rebase, force-update, merge PR #305, or resolve the remaining branch-history divergence. No CI was run for these documentation-only commits. No production or infrastructure state changed.


### Mainline history merge completed — 26 November 2026

Correction to the earlier synchronization note: the documentation synchronization was subsequently followed by a non-force, two-parent merge commit to reconcile the eight commits that had landed on `main`.

- Merge commit: `4b476873070d97b3e6f51f6ecbc4133cc06fb2d6`.
- First parent (PR branch immediately before merge): `51c7cff801b94ebe6e767e346308d0cb626f313f`.
- Second parent (then-current `main`): `8be9deaa8e007cdc1bbed0bbce95838fa45571a4`.
- The merge reused the already-reviewed PR branch tree `d79d3606b6b586d8218487024b1c7fea92ff2d0b`; the exact mainline current-state/objectives/hosting content had already been synchronized and verified in that tree.
- The branch ref update used expected-head protection against `51c7cff801b94ebe6e767e346308d0cb626f313f` and did not force-update.
- Post-merge GitHub comparison reports `main` is an ancestor of the PR branch (92 commits ahead, 0 behind); PR #305 is still open/draft and GitHub now reports it mergeable.
- Post-merge reads confirm `config/production-migration-batches.json` is exactly `[]`, the current-state/objectives blobs remain the synchronized versions, and the hosting handover retains both the PR historical section and the mainline Render section.

This was a Git-history reconciliation using the existing reviewed tree, not a migration implementation change. No migration SQL, pending allowlist, production manifest, production database, roles/ACLs, credentials, secrets, Render configuration, services, deployments, payments, or paid resources were changed. No CI was manually triggered as part of this merge; any automatically triggered check status must be read from the merge commit before relying on qualification.


## 2026-12-01 — PR #303 integration and migration-gate requalification

Owner confirmed the Actions allowance hold is lifted; merge readiness is now based on exact-head CI and source review.

- PR #303 was merged to GHM main as `8d993117ca2680ab95165f978c3125262ddcf552`. It adds the signed Business Capability manual cutover, including revocation of the historical column-level INSERT grant as well as table-level INSERT.
- PR #305 was based on the pre-#303 main commit `8be9deaa8e007cdc1bbed0bbce95838fa45571a4`. The merge conflict was confined to `src/actor-gateway/database-privileges.ts` and `src/actor-gateway/database-privileges.test.ts`; both files have now been reconciled on the existing PR #305 branch, preserving PR #303's `runtime_column_insert_privileges` inspection and PR #305's staged startup contract. No other overlapping source files were reported by the base/main/PR-head comparison.
- The combined Gateway privilege assertion retains the staged `pre_business_capability_create` default and explicit `full` mode, while preserving the three reviewed Campaign pre/post-migration function-set allowance. The informational runtime column-INSERT result is surfaced without incorrectly blocking the pre-cutover stage.
- Added a regression test asserting the manual Business Capability cutover contains both column-level and table-level INSERT revocations, remains outside `database/migrations`, and the production batch manifest remains exactly `[]`.
- PR #305 exact source head for the combined code/test change: `75ee3750ea3f726716e1ed06145c3c949061b4b7`. Exact-head CI run #5809 is pending; do not mark ready or merge until both quality jobs pass and GitHub reports the PR mergeable after conflict recalculation.
- Production planner remains read-only. Production manifest remains `[]`; no production SQL, migration, role, grant, credential, secret, Render setting, deployment, restart, payment state or paid resource was changed.


## 2026-12-01 — PR #305 exact-head CI result and remaining mergeability check

- PR #305 current head: `23b47e1bd87daf5083c83a85d6e3931331137da9`.
- Exact-head Actions run #5814 (`46581087994`) completed successfully: both `web-quality` and `quality` passed. The quality job completed its disposable PostgreSQL migration chain, Actor Gateway checks, and full test suite.
- The preceding run #5813 (`46580631060`) failed in the newly added migration-cutover contract test because the test regex was double-escaped and therefore matched literal backslashes. Corrected the regex in the current head; #5814 is the confirming green run.
- GitHub currently reports PR #305 `mergeable=false`, `mergeable_state=dirty`, despite the PR branch containing the current mainline commit and exact-head CI passing. Do not merge while GitHub reports this state. Reconcile the PR mergeability/conflict state first, then rerun exact-head CI if the head changes.
- No production migrations were applied; `config/production-migration-batches.json` remains `[]`. No Render service, production role, secret, credential, deployment, restart, or paid resource was changed.


## 2026-12-01 — PR #305 synchronized, fully qualified and merged

PR #305, **Gate production migrations behind reviewed contiguous batches**, was synchronized with current `main`, exact-head qualified, marked ready for review, and merged.

- Pre-merge PR head: `98722838d8211a266f944dc4d7133aedc86cf3e1`.
- Merge commit on `main`: `bdbc6af93197c26f6a34549177025c4806f51745`.
- Merge completed: 2026-12-01 05:22:49 UTC.
- The branch had been 2 commits behind current `main`; the reconciliation used a non-force two-parent merge. Only two paths overlapped between the PR work and the intervening mainline changes: `.github/workflows/ci.yml` and `package.json`. Both were manually reconciled to preserve the PR's migration-batch tests/planner and Worker startup-stage qualification while also preserving mainline Business Analytics qualification and tests.
- PR branch after synchronization: 103 commits ahead, 0 behind; GitHub reported `mergeable=true`.
- Exact-head Actions runs `#5815` (`46581967114`) and `#5816` (`46581973198`) both completed successfully on the same exact head. Both `quality` and `web-quality` passed in both runs. The run included the disposable PostgreSQL 18 migration chain, Actor Gateway qualification, Business Analytics qualification, and full test suite.
- Cloudflare Pages check for the exact head completed successfully.
- Post-merge verification confirms PR #305 is closed/merged and `config/production-migration-batches.json` on `main` remains exactly `[]`.

**Production boundary unchanged:** merging PR #305 merges the guarded migration-batch selector/planner implementation only. It does not authorize or execute any production migration. No production SQL, ledger, database role/ACL, secret, credential, Render service/configuration, deployment, restart, payment action, or paid resource was changed. No production batch is selected; the execution manifest remains empty. The read-only planner's historical production audit evidence remains as recorded above and must not be misrepresented as a fresh production execution or deployment check.

PR #303 remains a separate manual Business Capability column-privilege cutover and was not merged or modified by this action. Its own source, operational preconditions, and qualification remain separate.


### Correction — PR #303 had already merged before PR #305

The preceding paragraph saying PR #303 remained separate/unmerged is superseded. PR #303 was already merged into `main` on 2026-12-01 at 04:37:12 UTC:

- PR #303 exact head: `d74ce8488a0be8d5f243eff1ed0d88b738b85f08`.
- Merge commit: `8d993117ca2680ab95165f978c3125262ddcf552`.
- Exact-head Actions run `45242302305` passed both `quality` and `web-quality`; Cloudflare Pages check also succeeded.
- PR #303 installs the guarded manual Business Capability column-level INSERT/sequence privilege cutover and its qualification code. It did **not** execute that cutover in production.
- PR #303's manual cutover remains a separately authorized operational action with its own preconditions. Its merge is not production execution authorization.

PR #305 was subsequently synchronized with that mainline merge, qualified at its own exact head, and merged as recorded above. Neither merge altered production state.


## 2026-12-02 — refreshed authoritative migration audit and bounded-batch review

The owner supplied the complete output of the established forensic reconciliation run from `C:\\GHM-migration-audit`, using the guarded `ghm_migrator` → `ghm_schema_owner` audit path. The run was read-only; it did not apply migrations.

Verified summary from the supplied result:
- Production ledger name/checksum reconciliation: no unexplained checksum mismatches, no name mismatches, no unrecognized extra ledger entries.
- All 10 approved retained historical entries were verified.
- All 9 documented historical provenance exceptions remained correctly classified.
- `pending_allowlist_mismatch_count: 0`.
- Verdict: `PASS_WITH_PENDING`.
- The supplied pending inventory contains 54 migrations, including the two Auth Issuer function migrations `20261112020000` and `20261112030000`.
- The 54-item inventory is still pending work; this is not a clean/no-pending verdict and does not authorize execution.

This supersedes the older 42-entry/52-entry pending-inventory counts recorded in earlier sections. Those are historical audit snapshots and must not be used as the current pending count. The restricted Render SQL connector remains unsuitable as a substitute for the authoritative migration-ledger audit.

### Current runner and candidate first batch

Re-read on `main`:
- `src/db/migrate.ts` imports the exact pending inventory and the reviewed batch manifest, checks the allowlist against the live pending set, and selects a batch by `GHM_MIGRATION_BATCH_ID`.
- `src/db/migration-batches.ts` requires an exact contiguous prefix, validates the migration identity and SHA-256 checksum against repository source, and enforces the signed-replacement dependencies for the supplier/profile runtime cutovers and the paired Business Capability create migrations.
- `config/production-migration-batches.json` remains exactly `[]`.
- **Review finding:** the current `selectProductionMigrationBatch` implementation does not itself enforce a maximum batch length. The old open draft PR #285 proposes a five-migration cap, but it is based on an obsolete 42-entry audit and an older `GHM_PRODUCTION_MIGRATION_BATCH` JSON interface; its branch is 152 commits ahead of its old base and is not a safe patch source. Do not revive or merge PR #285. Before creating any execution batch, add and qualify a five-entry maximum in the current batch-ID/checksum-based selector and its tests on a fresh branch from current main.

The exact first five entries of the supplied 54-item pending queue, in repository order, are:
1. `20261110010000_add_business_supplier_classification` — SHA-256 `9074a317e4418da01842e1e82577a8681abc3b55b8638b0ed877952151e72578`.
2. `20261110100000_create_account_onboarding_progress` — SHA-256 `02d83b812370a03a0783c0207ce82bd5d059b42e613ebb877e4e8753a772b2e0`.
3. `20261110120000_create_business_relationship_outcome_read_models` — SHA-256 `55de138511485a741197a728285c086645c9650c23e947bf4f97674e6ac24f6c`.
4. `20261110140000_allow_pending_storage_object_cleanup` — SHA-256 `3f53a312a073782f154f13d722f97f216ceba789115637748a747dd93bc1425c`.
5. `20261110160000_add_admin_capability_catalogue_governance` — SHA-256 `6906d22533c73ed1132a9bc2afb194369efc817ca6a2f7779154f1ec25f23b70`.

These are only the first five pending entries, not an approved batch. Source review confirms they are not a narrow Auth Issuer-only batch: they add supplier classification, onboarding progress, relationship/outcome read models, storage deletion lifecycle support, and administrative capability governance. The first migration creates a runtime-executable SECURITY DEFINER mutation; the second grants runtime SELECT/INSERT/UPDATE on its new table and sequence; the third adds relationship/outcome read models and seeds lookup types; the fourth changes storage lifecycle constraint/function behavior and grants the runtime function; the fifth adds three SECURITY DEFINER capability-governance functions executable by `ghm_runtime`. These effects require their own dependency/effective-privilege review and exact rollback qualification before they can be proposed for production execution.

The current mainline migration selector also has no explicit maximum batch length despite the older PR #285 design note. This is an engineering guard gap to correct before any batch manifest is populated. No batch was added, and no production execution was attempted.

### Backup / restore and production boundary

The 2026-11-23 export record (65 `.dat` files, no zero-byte files) remains file-integrity evidence only. No independently restored copy has been verified in the evidence reviewed here. Render Hobby PITR retention remains recorded as three days. A fresh backup plus isolated independent restore verification remains required before any production DDL/ACL cutover.

No production migration, SQL, role, membership, ACL/grant, secret, Render setting, deployment, restart, route, or user data changed. `config/production-migration-batches.json` remains exactly `[]`.


### 2026-12-02 — five-migration hard ceiling implemented for review

Created fresh branch `fix/production-migration-batch-size-cap` from the verified handover commit `54667f2609495eec9ce9053447f21522d70c50ba` (current main at branch creation).

Source changes:
- `src/db/migration-batches.ts` exports `MAX_PRODUCTION_MIGRATIONS_PER_BATCH = 5`.
- Every manifest entry is rejected unless it contains between one and five migrations. The validation occurs while validating the manifest, before batch ID selection, pending-prefix matching, or any execution path.
- Existing exact contiguous-prefix, repository identity, SHA-256 checksum, and signed-cutover dependency checks remain unchanged.
- `src/db/migration-batches.test.ts` adds tests for the exported constant, acceptance of exactly five migrations, and rejection of six migrations.
- Confirmed the normal `npm test` command already includes `dist/db/migration-batches.test.js`; no test-script adjustment was needed.
- Re-read `config/production-migration-batches.json`; it remains exactly `[]`.

Commits on the branch:
- `748b21415a122170bbad1aa55caa216ac17a2ce4` — selector hard cap.
- `e2dea7098848a1e96d3634e367c4a096a862eb01` — boundary tests.

This is a source-level implementation only. No local build/test execution or GitHub Actions result is claimed here; exact-head CI and review remain required. No production batch was created or executed, and no database, ACL, role, secret, Render setting, deployment, route or user data changed.


### 2026-12-02 — exact-head CI result for the five-migration ceiling

GitHub Actions run #5916 (run ID `46859426052`) completed successfully for PR #319 head `30d2d524b26907319a558651a1ce4ed9d74c5b53`:
- `quality`: success.
- `web-quality`: success.

The PR remains open and draft. No review submissions or inline review threads were present at the time of this check. CI success verifies the source/test workflow on this exact head; it does not approve a production batch, prove production database state, or establish backup/restore readiness.

No production migration was added to the manifest or executed. `config/production-migration-batches.json` remains exactly `[]`. No production database, ACL, role, membership, secret, Render setting, deployment, restart, route or user data changed.


### 2026-12-02 — source review of the first five pending migrations (not an execution batch)

Read the five SQL files in repository order from `main`, matching the owner-supplied 54-entry read-only production audit. The new five-entry selector ceiling does not make these migrations an automatically safe or coherent unit.

1. `20261110010000_add_business_supplier_classification`
   - Adds/normalizes `ghm.business.is_supplier` and creates a SECURITY DEFINER update function executable by `ghm_runtime`.
   - Rollback is not a simple drop-column operation after use: preserve and reconcile any owner-entered supplier classifications first. Capture the prior column state and exact function/ACL metadata if this migration is ever proposed.
2. `20261110100000_create_account_onboarding_progress`
   - Creates an account-linked table and grants runtime SELECT/INSERT/UPDATE plus sequence USAGE/SELECT.
   - Dropping it on rollback destroys onboarding progress; retain/export rows and establish an explicit data-retention decision first.
3. `20261110120000_create_business_relationship_outcome_read_models`
   - Creates four tables, indexes, read-only runtime table grants, and seeds relationship/outcome taxonomy rows.
   - Dropping the tables destroys relationship/outcome data. Seed rows may also be referenced after rollout. A rollback needs a data-preservation/retention plan, not just DROP statements.
4. `20261110140000_allow_pending_storage_object_cleanup`
   - Replaces the storage lifecycle check and `ghm.storage_mark_deletion_pending(bigint)` SECURITY DEFINER implementation/ACL.
   - Existing `deletion_pending` rows or pending-upload deletion requests may make restoring the old constraint invalid or semantically unsafe. Snapshot lifecycle rows and reconcile provider/object state before any reversal.
5. `20261110160000_add_admin_capability_catalogue_governance`
   - Replaces three SECURITY DEFINER capability functions, their owners/search_path and runtime EXECUTE ACLs.
   - A safe rollback requires exact pre-change `pg_get_functiondef`, owner, configuration/search_path and ACL snapshots for all three overloads, plus review of any capability state changed using them.

All five SQL files wrap their DDL in transactions, which protects each migration from partial application but does not provide a post-commit rollback. The first five are therefore a broad product-schema batch spanning marketplace classification, onboarding, relationship/outcome records, storage lifecycle and admin capability governance. They are not a narrow Auth Issuer prerequisite set.

The runner only selects a contiguous prefix of the pending queue. Consequently, later Auth Issuer function migrations cannot be selected ahead of these first five pending entries without changing the migration-order/runner model; do not bypass that guard. Before proposing even a five-entry first batch, obtain current production object/data/privilege baselines, review the first-five dependency graph and runtime call paths, prepare migration-specific compensating SQL and rollback qualification, and verify a fresh independent backup restore. The 2026-11-23 export's 65 nonempty `.dat` files is not restore evidence.

Current decision: no production manifest entry is created. `config/production-migration-batches.json` remains exactly `[]`. No production SQL, migration, ACL/grant, role, membership, secret, Render setting, deployment, restart, client route or user data changed.


### 2026-12-02 — fresh Render read-only Auth Issuer ACL baseline after PR #317

Workspace and database were resolved explicitly:
- Render workspace: `ZAID Technologies` (workspace ID `tea-d9svua6417fc73bhcutg`).
- PostgreSQL resource: `ghm-db` / database `ghm_db`, Frankfurt, available.
- All SQL below was executed through the Render read-only query interface. The observed identity was `session_user=ghm_app_user`, `current_user=ghm_db_user`, `transaction_read_only=on`. This is not the guarded `ghm_migrator` forensic connection and must not replace the authoritative migration-ledger audit.

Live Auth Issuer baseline:
- `ghm_auth_issuer` has no `ghm` schema USAGE or CREATE.
- It has zero direct EXECUTE grants on GHM auth functions and zero direct table/view/sequence privileges.
- The ten-function issuer allow-list is not yet grantable as-is: nine functions exist, but `ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)` is absent.
- `ghm_runtime` currently has EXECUTE on 24 auth functions, not the 18-function post-prerequisite state required by merged PR #317.
- Relative to the documented 16-function overlap, the live runtime ACL has 11 extra functions and three missing functions: `auth_rehash_password_if_unchanged`, `auth_redeem_recovery_with_count`, and `auth_reset_password_with_recovery`. The two legacy readers `auth_read_account_email` and `auth_read_connect_identity_authority` are among the 11 extras and are intentionally retained in PR #317's 18-function pre-Stage-1 baseline after the nine other excess grants are removed.
- The 63-function SECURITY DEFINER inventory has only five functions with exact `search_path=pg_catalog, ghm, pg_temp`; 58 remain outside that exact pinned state. No schema-scoped function default ACL row was returned by this connector query.
- Role membership output continues to show the controlled `ghm_db_user` memberships and the `ghm_migrator` membership in `ghm_schema_owner`; this inspection made no membership or role changes.

PR #317 status:
- PR #317 is merged at `98ebe44be441c2c447b3dc10e2a06fcc742defef`, head `50c22916ce5a15615815e8cdaa327e3e15ce5bb8`.
- Exact-head CI run #5912 (ID `46812498598`) completed successfully: `quality` and `web-quality` both passed. The quality job's staged issuer enablement/retirement/rollback qualification on disposable PostgreSQL also passed.
- PR #317's source/runbook correction is now the current staged-cutover design: exact 18-function post-prerequisite baseline, Stage 1 removes the two unused legacy readers and leaves 16, Stage 1 rollback restores 18. This disposable qualification does not prove that production is already in the 18-function state.

Disposition:
- Production is not ready for Stage 1. The live state remains 24 runtime auth grants, the three expected prerequisite functions are absent, the 58 SECURITY DEFINER search paths are not in the exact pinned form, and issuer schema/function grants remain absent.
- The 54-entry authoritative migration audit remains `PASS_WITH_PENDING`; only the guarded `ghm_migrator` path can establish the exact migration ledger. The restricted Render connector cannot do that.
- Do not grant issuer privileges or execute the staged cutover. First qualify the exact contiguous prerequisite migration prefix and its rollback/data effects, complete fresh backup plus independent restore verification, and then repeat the guarded read-only production preflight.
- `config/production-migration-batches.json` remains exactly `[]`. No production migration, SQL, ACL/grant, role, membership, secret, Render setting, deployment, restart, route, or user data changed during this inspection.


### 2026-12-02 — source-to-live mapping of missing Auth Issuer prerequisite functions

Reviewed the exact main-branch migration sources against the live read-only catalog inventory. This refines the earlier summary that referred to two missing Auth Issuer migrations: there are three relevant absent functions across three migrations, not just the two migrations highlighted previously.

- `20261111230000_add_token_bound_recovery_revocation_result.sql` creates `ghm.auth_redeem_recovery_with_count(bytea)` (plus its internal token-bound implementation) and revokes the broad account-ID session-revocation runtime entry point. The public wrapper `auth_redeem_recovery_with_count(bytea)` is absent in production.
- `20261112020000_add_token_bound_password_recovery_reset.sql` creates `ghm.auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)`. This function is absent in production.
- `20261112030000_add_conditional_password_rehash.sql` creates `ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)`. This function is absent in production.
- `20261112090000_pin_security_definer_search_path.sql` normalizes every GHM SECURITY DEFINER function to `pg_catalog, ghm, pg_temp`. The live catalog baseline showed only 5 of 63 at that exact setting, so this migration is a material prerequisite for the target privileged-function boundary, not cosmetic cleanup.
- `20261112050000_revoke_public_default_function_execution.sql` changes default privileges for future functions owned by `ghm_schema_owner`; it does not by itself repair existing function ACLs.

The first three source files contain transactional DDL and function replacement/creation, but successful transaction execution is not a post-commit rollback plan. In particular, the recovery changes affect token consumption, password credential updates, and session revocation; their production data and concurrent-call implications require explicit review and a restore/compensation plan.

The current 24-function `ghm_runtime` ACL cannot be treated as an exact pre-Stage-1 baseline. PR #317's 18-function baseline is a post-prerequisite target after required migrations and exact excess-grant cleanup. No migration can be cherry-picked out of order: production runner and audit enforce a contiguous prefix.

No production changes were made. The authoritative migration audit remains the source for the complete pending prefix and must be rerun through the guarded `ghm_migrator` connection before any execution plan. Do not add these migrations to `config/production-migration-batches.json`; it remains exactly `[]`.


### 2026-12-02 — first-five contiguous-prefix live baseline and exact-head CI follow-up

The latest PR #319 exact head before this handover entry was `17ef14218e83cae599c011802a70b2030c1a97e3`. Its workflow run #5920 (ID `46869043362`) has now completed successfully: both `quality` and `web-quality` passed. PR #319 remains draft and unmerged.

Additional read-only checks of the first five pending migrations against the live `ghm_db` catalog/data (restricted Render connector identity `ghm_app_user` / `ghm_db_user`, transaction read-only) found:

1. Supplier classification: `ghm.business` has 16 rows; all 16 have `is_supplier IS NULL`. The column exists but is nullable with no default. `ghm.update_business_supplier_classification(bigint,bigint,boolean)` does not exist. Migration 1 would normalize all 16 current rows to false, enforce NOT NULL/default false, and create the owner/administrator-authorized SECURITY DEFINER update function. The live row baseline must be preserved for reconciliation, although current null-to-false normalization is the intended migration semantics.
2. Account onboarding: `ghm.account_onboarding_progress` does not exist. Migration 2 creates it with account FK cascade, unique account/journey/step, lifecycle constraints, runtime SELECT/INSERT/UPDATE, and sequence USAGE/SELECT. A table/sequence drop would be destructive if onboarding state is later written.
3. Relationships/outcomes: all four tables (`relationship_type`, `business_relationship`, `outcome_type`, `outcome`) are absent. Migration 3 creates them, adds restrictive business/opportunity/account relationships, indexes, runtime SELECT-only access, and seeds five relationship types and six outcome types. Reversal after use requires preserving business relationship/outcome rows and taxonomy references.
4. Storage cleanup: live `storage_object_lifecycle_check` still requires `available_at IS NOT NULL` for `deletion_pending`. The live `storage_mark_deletion_pending(bigint)` implementation only transitions `status='available'`; the migration broadens this to pending and available. Its ACL is currently owned by `ghm_schema_owner`, executable by `ghm_runtime`, and search path is `pg_catalog, ghm`. The migration changes lifecycle semantics and function body. Direct reads of `ghm.storage_object` are denied to the restricted Render connector, so no row counts or pending-object impact have been asserted. A separately authorised audit through the guarded audit connection is required before proposing execution or rollback.
5. Capability governance: the three functions `create_capability_draft`, `update_capability_draft`, and `transition_capability_lifecycle` are absent. `ghm.capability` currently has nine rows, zero active and zero draft. Migration 5 replaces/creates three SECURITY DEFINER functions and changes their owners, search paths and ACLs to `ghm_runtime`. Capture exact function definitions, owners and ACLs before any future application; no function data state was changed by inspection.

The attempted combined storage-row query failed with permission denied on `ghm.storage_object`; it was narrowed to accessible catalog-only checks. Do not treat missing visibility as zero rows or zero risk. No user data, schema, function, ACL, role, membership, migration ledger, or production configuration was changed.

Disposition remains unchanged: the contiguous prefix cannot be skipped to reach Auth Issuer prerequisites. Do not apply these five migrations or create production batch entries until the storage lifecycle state is audited with suitable authority, business classification semantics are owner-confirmed where needed, new-table retention/rollback is specified, function definitions/ACLs are snapshotted, and a fresh independent backup restore is verified. `config/production-migration-batches.json` remains exactly `[]`.


### 2026-12-02 — PR #319 exact-head CI completion and contiguous-prefix order confirmation

PR #319 exact head `c39c080cb5097ffabf3473c63b79deb732945f84` has completed workflow run #5921 (ID `46877242403`) successfully:
- `quality`: success
- `web-quality`: success
PR remains open, draft, unmerged, and reported mergeable. This qualifies the current draft branch's checks only; it does not authorise merging or production migration execution.

The main-branch migration filename order confirms the Auth Issuer prerequisite functions are separated by multiple intervening product/security migrations:
- First five pending prefix migrations: 20261110010000 through 20261110160000 (supplier classification, onboarding, relationship/outcome read models, storage pending cleanup, capability catalogue governance).
- Subsequent prefix includes Actor Gateway principal/self-identity/business registration identity read/write and capability governance, cross-row invariants, supplier/profile cutovers, signed gateway actor bindings, business capability/saved-business/hours/trust-score/logo gateway migrations, projections, and account/external-identity access revocations.
- Only after these does the sequence reach `20261111230000_add_token_bound_recovery_revocation_result.sql`, followed by `20261112020000_add_token_bound_password_recovery_reset.sql` and `20261112030000_add_conditional_password_rehash.sql`. Further runtime revocations and signed provisioning gateway changes follow, before `20261112090000_pin_security_definer_search_path.sql`.
This confirms the Auth Issuer prerequisite migrations cannot be safely isolated into a short production batch while the migration runner enforces a contiguous pending prefix. Any proposal must assess the full intervening prefix, not only the three function migrations.

No production action was taken. `config/production-migration-batches.json` remains `[]`. The exact-head CI run executed disposable PostgreSQL qualification only. Backup restore evidence and an appropriately authorised storage-object lifecycle audit remain outstanding.


### 2026-12-02 — storage-object audit access boundary recheck

A further read-only catalog query was run against Render `ghm-db` in the confirmed `ZAID Technologies` workspace. The connector still runs as `ghm_app_user` / `ghm_db_user` in a read-only transaction.

For `ghm.storage_object`, PostgreSQL reports:
- owner: `ghm_schema_owner`;
- `has_table_privilege(current_user, ..., 'SELECT') = false`;
- row-level security disabled;
- `pg_class.reltuples = -1` (no planner row estimate available).

This confirms the earlier direct-read denial is an ordinary table privilege boundary, not an RLS filter. The catalog does not expose the row-level lifecycle state, and the negative planner estimate must not be interpreted as an empty table. No object count, pending/deletion_pending count, provider reconciliation status, or rollback impact can be asserted from this connection.

Disposition: do not attempt privilege escalation or use a security-definer application function as an audit bypass. The storage lifecycle audit must be performed through an already-authorized, explicitly read-only database identity with SELECT on `ghm.storage_object`, or by an owner-approved, narrowly scoped audit query. Capture grouped lifecycle counts and the minimum identifying metadata needed to reconcile pending/deletion_pending objects with provider state; do not export file contents or credentials. No grant, role, function, migration, database row, Render setting, or deployment was changed. Production migration manifest remains exactly `[]`.

### 2026-12-02 — independent local restore verification of fresh Render backup

A fresh Render `ghm_db` directory-format backup was downloaded and independently restored to an isolated local PostgreSQL database. This closes the earlier handover statement that an independent restore had not yet been verified, subject to the limitations below.

#### Backup archive and structural checks

- Archive: `C:\\Users\\zaidh\\Downloads\\2026-12-02T16_05Z.dir.tar.gz`
- SHA-256: `79BE7E6B7ECE242F27571B7E40A926F1F1BD467696323C97EDAC462BB167943F`
- Archive size: 81,836 bytes; `tar -tzf` completed with exit code 0 and listed 68 entries.
- Extracted inspection directory: `C:\\Users\\zaidh\\Downloads\\ghm-db-recovery-inspection-2026-12-02\\2026-12-02T16_05Z\\ghm_db`
- Directory dump contains `toc.dat` (493,562 bytes) and 65 numbered `.dat` payload files. No numbered payload file was zero bytes; their combined size was 537,326 bytes.
- `pg_restore --list` completed with exit code 0. Dump metadata identifies PostgreSQL/pg_dump 18.7, directory format, and 760 TOC entries (755 visible restore-list entries).

#### Comparison with the 2026-11-23 export

The 2026-12-02 extracted directory was compared with the previously inspected 2026-11-23 export:

- Both contain 65 numbered `.dat` files.
- All 64 numbered payload files included in the hash comparison were byte-for-byte identical.
- `toc.dat` was the only file that changed.
- Both restore lists contain 755 visible entries, with no added or removed TOC entries.

This means the new archive is structurally readable, but the numbered payloads do not show byte-level changes from the 2026-11-23 export. The TOC change alone is not evidence that underlying table data changed.

#### Isolated restore and post-restore checks

The archive was restored locally using PostgreSQL 18.6, on port 5433, into the newly created isolated database `ghm_recovery_verify_20261202`. Existing local databases were not used as targets or modified.

- The target was checked empty before the successful restore (zero tables and zero routines).
- An initial invocation did not run to completion because PowerShell treated native `pg_restore` stderr as a terminating error; the log was empty and the target remained empty.
- The retry used adjusted PowerShell native-command error handling and `pg_restore --verbose --exit-on-error --single-transaction --no-owner --no-privileges`.
- Retry exit code: 0.
- Restore log: `C:\\Users\\zaidh\\AppData\\Local\\Temp\\ghm-recovery-restore-2026-12-02.log` (121,940 bytes).
- Post-restore inspection reported approximately 14 MB; schemas `ghm` and `public`; 64 tables (59 in `ghm`, 5 in `public`); 1 view; 53 sequences; 224 indexes; and 78 functions.
- The inspection reported zero invalid/not-ready indexes and zero unvalidated constraints.
- Table row estimates showed populated relations, including estimates of 105 migration-history rows, 22 account identities, 16 businesses, 37 refresh credentials, and 4 storage objects. These are planner estimates, not exact counts.

#### Result, limitations and production boundary

**Restore test result: `RESTORE_TEST_PASS_WITH_PRIVILEGE_VALIDATION_PENDING`.**

The directory-format backup was accepted by PostgreSQL 18.6 and restored successfully into an isolated local database. This is independent logical-restore evidence and supersedes the earlier statement that no independently restored copy had been verified.

The restore used `--no-owner --no-privileges`; production object ownership, grants, role memberships, and application connectivity were therefore not validated. The source dump was produced by PostgreSQL 18.7 and restored with PostgreSQL 18.6. No exact row-by-row comparison with the live Render database was performed. The matching numbered payloads versus 2026-11-23 also mean this result does not establish freshness of the underlying table data relative to that earlier export.

No Render database was modified. No production migration or SQL was executed. No production role, membership, ACL/grant, secret, Render setting, deployment, restart, route, or user data changed. Preserve the downloaded archive, extracted inspection directory, restore log, and isolated local verification database. This result is a logical restore test, not proof that a full production disaster-recovery exercise or privilege-preserving restore has passed.

### 2026-12-03 — live Render service and Auth Issuer privilege recheck

A focused read-only recheck was performed against current GHM main and the existing ZAID Technologies Render workspace to resume the production go-live sequence.

#### Source and service deployment state

- GHM `main` remains at `54667f2609495eec9ce9053447f21522d70c50ba`. The migration batch manifest on main remains `[]`; the authoritative 2026-12-02 ledger audit recorded 54 pending migrations with no allowlist mismatch.
- Render workspace `ZAID Technologies` (Frankfurt):
  - `ghm-auth-issuer` (`srv-dc3nfr59el5s73923deg`) exists on Free, branch `main`, auto-deploy off, health path `/readyz`. Latest deploy `dep-dc7ap540916s73f4bf80`, commit `f231830a027e40c475efc1a62eb84a10bdffb9d8`, built successfully but ended `update_failed`.
  - The 2026-12-01 issuer logs show database identity, identity assertion, and privilege-inventory stages passed; `database_privilege_assertion` failed. The listener therefore did not start. No later successful issuer deploy was found.
  - `ghm-actor-gateway` (`srv-dc09scl9el5s73fdgj1g`) exists on Free, branch `main`, auto-deploy off. Its latest recorded deployment `dep-dc0b5lbm8hqs73dh2ds0` used older commit `0dc1b27c2b7de71c77d071966a9f374e13075e2b` and ended `update_failed`; no successful/live deployment was found.
  - `GHM-Internal-Runtime` (`srv-damupsek1f9s73eq8kkg`) exists on Free, branch `main`, auto-deploy off. Its latest successful/live deployment record is from 2026-11-10 at commit `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`, which predates the current main head. Do not treat that older deployment as current-main release evidence.
- These are existing Free services; no new service, plan, deployment, restart, or environment change was made.

#### Fresh read-only production ACL snapshot

A new Render Postgres read-only query was executed on 2026-12-03 against `ghm_db`. The observed identity was `session_user=ghm_app_user`, `current_user=ghm_db_user`, with `transaction_read_only=on`.

- `ghm_auth_issuer`: schema USAGE=false; schema CREATE=false; zero executable GHM functions; zero direct relation privilege entries.
- `ghm_runtime`: 24 auth functions remain executable.
- SECURITY DEFINER inventory: 63 total, only 5 pinned to the required `pg_catalog, ghm, pg_temp` search path under `ghm_schema_owner`.
- Global function default ACL rows for `ghm_schema_owner`: zero.
- This confirms the current source verifier's failure is substantive and expected against the current production ACL state. It is not a missing `GHM_RUNTIME_DATABASE_URL` issue and is not resolved by restarting or redeploying the issuer.

#### Required sequence and safety disposition

- The issuer verifier requires an exact ten-function issuer allow-list, no direct relation privileges, safe function defaults and SECURITY DEFINER ownership/search-path state, and an exact allowed Resource API runtime auth-function set.
- Production does not currently meet those preconditions. The 24 runtime grants, three missing expected runtime functions, nine excess grants, absent issuer schema/function grants, and unpinned SECURITY DEFINER inventory are documented in the preceding 2026-12-02 live ACL delta section.
- The ordered production migration queue is still 54 pending entries from the 2026-12-02 authoritative audit. It is not safe to jump directly to the later Auth Issuer migrations: the runner accepts only a checksum-verified contiguous pending prefix. The first five entries have broad supplier classification, onboarding, relationship/outcome, storage lifecycle, and capability-governance effects; they are not an Auth-only batch.
- Do not bypass the migration runner, populate the production batch manifest, grant issuer privileges manually, regrant legacy runtime functions, or weaken the startup verifier to make the service green. Any production migration execution must be an explicitly reviewed, checksum-verified contiguous batch with its data effects, compensating/rollback plan, and recovery evidence approved first.
- The 2026-12-02 backup has since passed an isolated logical restore test, recorded above. Limitations remain: all 64 compared numbered payload files match the 2026-11-23 export; only `toc.dat` changed; restore used `--no-owner --no-privileges`; production ownership/grants and exact live row equality were not validated.
- Amanda's Render role-separation guidance remains in force: keep the Dashboard-managed default user as controlled administrator; normal application execution uses dedicated SQL-created logins, and `ghm_db_user` is not a PostgreSQL superuser. Do not turn the issuer into an administrator or use the app identity to bypass owner-controlled ACLs.

No production migration, SQL write, role/membership/ACL/grant, secret, Render environment setting, deployment, restart, DNS, client route, application build, APK upload, payment action, or user data changed during this recheck.

### 2026-12-03 — launch infrastructure cost constraint and interim hosting decision

The user confirmed the current infrastructure spend is limited to the existing Render database. ZAID Technologies does not currently pay for a VPS, always-on compute host, or other application hosting. Additional paid services/plans are explicitly deferred until the products are generating revenue.

This is a hard launch constraint, not an open purchasing decision:

- Do not recommend or provision paid Render web services, paid plans, VPS instances, or other paid compute before product revenue.
- Use the existing Render Free application services where technically and security-wise viable; accept and clearly disclose their cold-start/sleep limitations for the early-access launch rather than treating paid always-on hosting as a prerequisite.
- Do not weaken GHM authentication, database role separation, privilege assertions, or migration controls to accommodate Free-tier constraints.
- If a specific service cannot safely operate on the existing Free tier, document that exact blocker and a no-cost alternative or a staged limitation. Do not silently convert it into a request for paid infrastructure.
- Revisit paid hosting only after Connect and QuoteFlow are live and generating revenue, with an explicit business decision.

The immediate go-live objective remains GHM, Connect, and QuoteFlow working on the existing paid database plus existing Free application services. No infrastructure plan was upgraded or new paid resource created by recording this decision.

### 2026-12-03 — PR #319 merged; refreshed first-five production-prefix baseline

PR #319, `fix(db): enforce five-migration production batch ceiling`, was moved from draft to ready after exact-head checks passed and was squash-merged on 2026-12-03.

- PR: https://github.com/zaidhqdev-sys/GHM/pull/319
- Merged commit: `55ff229533d447579b3c5ce59404ce384288e35d`
- Exact merged head: `839d89eb3865bd4dde8c6ca5b78019d20991bd05`
- Pre-merge exact-head CI run #47070139229 passed both `quality` and `web-quality`.
- Post-merge CI run #47071470275 was still in progress at this handover update: `web-quality` passed; `quality` remained in the test suite with no reported failures. Record its terminal result separately when complete.
- Main now exports `MAX_PRODUCTION_MIGRATIONS_PER_BATCH = 5`; manifest validation rejects any reviewed batch over five before selection/execution.
- `config/production-migration-batches.json` on main was read back as exactly `[]`. The merge authorizes the five-entry ceiling only; it does not authorize a production batch or migration execution.

#### 2026-12-03 read-only recheck of the first five pending migrations

A new read-only catalog/data query was run against Render `ghm_db` through the existing restricted connector identity. The following observed state still matches the 2026-12-02 first-five baseline:

1. Supplier classification: 16 business rows; all 16 still have `is_supplier IS NULL`; the column remains nullable without a default; `ghm.update_business_supplier_classification(bigint,bigint,boolean)` remains absent.
2. Account onboarding: `ghm.account_onboarding_progress` remains absent.
3. Relationship/outcome read models: `ghm.relationship_type`, `ghm.business_relationship`, `ghm.outcome_type`, and `ghm.outcome` remain absent.
4. Storage cleanup: `ghm.storage_object` exists; its current lifecycle constraint still requires `available_at IS NOT NULL` for `deletion_pending`. The current `ghm.storage_mark_deletion_pending(bigint)` function only transitions `status='available'`. The restricted connector cannot SELECT storage-object rows, so live pending/deletion_pending row counts and provider-state reconciliation remain unknown.
5. Capability governance: `ghm.capability` still has 9 rows (0 active, 0 draft); the three capability governance functions remain absent.

The query was read-only. It did not inspect storage-object row contents, because the current connector lacks SELECT on that table. Do not infer zero storage rows or zero lifecycle risk.

#### Go-live disposition after PR #319

- The five-migration ceiling is now on main and its exact-head CI passed before merge.
- The first five pending migrations remain the exact contiguous production prefix identified in the 2026-12-02 audit. The production manifest remains empty.
- The first five are not an Auth-only batch. Their supplier classification, onboarding, relationship/outcome, storage lifecycle and capability governance effects must be qualified together as a contiguous prefix.
- Before any production execution, rerun the authoritative migration audit using `ghm_audit_login` with verified TLS and read-only transaction; verify the pending prefix and checksums against current main; obtain a suitable read-only storage lifecycle inventory; retain the business classification null-to-false impact evidence; qualify new-table and function rollback/compensation; and review the exact five-entry batch manifest and execution plan.
- The successful isolated restore remains a logical restore only. It used `--no-owner --no-privileges`, and the 2026-12-02 numbered data payloads matched the 2026-11-23 export. It does not replace the current live ledger audit or storage-row inventory.
- No production migration, SQL write, role, membership, ACL, grant, Render setting, secret, deployment, restart, DNS, Connect route, QuoteFlow backend, APK, payment action, or user data changed during this PR merge and read-only recheck.

### 2026-12-03 — migration-ledger access boundary during post-merge preflight

After PR #319 was merged, a read-only attempt to query `ghm.ghm_schema_migrations` through the Render Postgres query connector returned `permission denied for table ghm_schema_migrations`. The connector's effective identity remains the restricted `ghm_app_user` / `ghm_db_user`, not `ghm_audit_login`.

This is an access boundary, not an empty ledger and not evidence of a ledger failure. No privilege escalation, role switch, grant, or alternate application identity was attempted. The authoritative fresh ledger/checksum/pending-prefix audit must use the already-provisioned `ghm_audit_login` with verified TLS and a read-only transaction, using the repository's `scripts/plan-production-migrations.mjs` audit path. Until that audit is available, do not populate the production batch manifest or execute a migration.

At the time of this note, post-merge CI run #47071470275 on main commit `55ff229533d447579b3c5ce59404ce384288e35d` had `web-quality` passed and `quality` still running its test suite, with no failure reported. The exact-head pre-merge CI run #47070139229 had both jobs passed.

### 2026-12-03 — post-merge CI passed; first-five SQL source qualification

#### PR #319 post-merge CI terminal result

The post-merge GitHub Actions run #5926 (run ID `47071470275`) on main commit `55ff229533d447579b3c5ce59404ce384288e35d` completed successfully at 2026-12-03 09:03:08 UTC.

- `quality`: success.
- `web-quality`: success.
- Run: https://github.com/zaidhqdev-sys/GHM/actions/runs/47071470275
- PR #319 changed only the handover, `src/db/migration-batches.ts`, and `src/db/migration-batches.test.ts`; it changed no migration SQL, pending-migration allowlist, historical provenance registry, or retained-history registry.
- Consequently, the authoritative 2026-12-02 54-entry `PASS_WITH_PENDING` ledger audit and its exact first-five SHA-256 identities remain source-current after this merge. They are still an audit snapshot, not production execution authorization.
- The production batch manifest remains exactly `[]`.

#### First-five source and effect qualification

Re-read all five exact pending migration SQL files and their five migration contract tests from current main. The exact order and SHA-256 values remain those recorded in the 2026-12-02 authoritative audit:

1. `20261110010000_add_business_supplier_classification` — `9074a317e4418da01842e1e82577a8681abc3b55b8638b0ed877952151e72578`.
   - Adds `ghm.business.is_supplier boolean NOT NULL DEFAULT false`; normalizes existing NULL values to false; creates a SECURITY DEFINER owner/administrator-authorized mutation function, owned by `ghm_schema_owner`, pinned search path, PUBLIC revoked, and runtime execute granted.
   - Live baseline: 16 business rows, all 16 currently NULL. Expected data effect is exactly 16 NULL-to-false normalizations; existing non-NULL values are preserved.
2. `20261110100000_create_account_onboarding_progress` — `02d83b812370a03a0783c0207ce82bd5d059b42e613ebb877e4e8753a772b2e0`.
   - Creates account-owned onboarding progress with unique account/journey/step identity, constrained status/timestamps, runtime SELECT/INSERT/UPDATE and sequence usage. No existing table was present in the live baseline. If progress rows are written after application, rollback by dropping the table would destroy user state.
3. `20261110120000_create_business_relationship_outcome_read_models` — `55de138511485a741197a728285c086645c9650c23e947bf4f97674e6ac24f6c`.
   - Creates four relationship/outcome tables, restrictive FKs, indexes, runtime SELECT-only access, five relationship-type seeds and six outcome-type seeds. All four tables were absent in the live baseline. Rollback after use must preserve relationship/outcome data and taxonomy references.
4. `20261110140000_allow_pending_storage_object_cleanup` — `3f53a312a073782f154f13d722f97f216ceba789115637748a747dd93bc1425c`.
   - Replaces the storage lifecycle constraint to allow both pending and available objects to become deletion_pending without rewriting `available_at`; updates the SECURITY DEFINER cleanup function to accept `pending` and `available` states. The table exists and current function only accepts `available`. Actual live row counts and provider reconciliation remain unknown because the restricted connector cannot SELECT storage rows. This is the outstanding data-safety qualification for the prefix.
5. `20261110160000_add_admin_capability_catalogue_governance` — `6906d22533c73ed1132a9bc2afb194369efc817ca6a2f7779154f1ec25f23b70`.
   - Creates three SECURITY DEFINER capability governance functions, each independently checking an active system administrator, with `ghm_schema_owner` ownership, pinned search path, PUBLIC/migrator revoked and runtime execute granted. Live baseline: 9 capability rows, 0 active, 0 draft; all three functions absent.

All five corresponding source contract tests were re-read. They assert the source-level data/authorization invariants described above. These contract tests do not replace production-state checks or an execution/rollback rehearsal.

#### Remaining pre-execution gates

- Obtain an authoritative current read-only planner report using `scripts/plan-production-migrations.mjs` with exact `GHM_MIGRATION_AUDIT_DATABASE_URL`, `GHM_MIGRATION_AUDIT_DATABASE=ghm_db`, `GHM_MIGRATION_AUDIT_HOST`, and `DATABASE_SSL=true`. The script itself rejects any identity except both `current_user` and `session_user` equal to `ghm_audit_login`, database `ghm_db`, verified TLS, and `transaction_read_only=on`; it executes `BEGIN READ ONLY` and rolls back.
- Use the already-authorized audit identity for a minimal storage lifecycle inventory: grouped status counts and only the identifiers/metadata required to reconcile pending/deletion_pending rows to provider state. Do not export object contents, credentials, or unrelated personal data. If `ghm_audit_login` lacks SELECT on the storage table, stop and obtain an owner-approved read-only audit path; do not grant access from the application identity.
- Preserve the 16-row supplier-classification baseline and verify no unexpected new business rows or non-NULL classifications before planning execution.
- Complete an explicit compensating/rollback plan for the two new-table migrations and the storage function/constraint change; snapshot existing function definitions/owners/ACLs before any proposed cutover.
- Only after these gates pass may a five-entry batch manifest be proposed for review. PR #319's ceiling does not authorize migration execution. No migration or manifest entry has been applied.

No production SQL write, migration, role/membership/ACL/grant, Render setting, secret, deployment, restart, DNS, application route, APK, payment action, or user data changed during this source qualification and CI review.


### 2026-12-03 — local audit preflight stopped: audit URL not configured

The user supplied the output from a local PowerShell preflight in `C:\\GHM-migration-audit` on 2026-12-03.

- `scripts/plan-production-migrations.mjs` exited 1 at its configuration guard because `GHM_MIGRATION_AUDIT_DATABASE_URL` was absent from the Node process environment.
- The accompanying read-only storage lifecycle script, which loads `dotenv/config`, independently stopped because the same variable was not configured.
- Neither command reached `client.connect()` or established a database session. Therefore this attempt did not verify the audit identity, TLS, database, transaction read-only state, migration ledger, checksums, pending prefix, storage SELECT permission, or storage lifecycle rows.
- No migration, SQL statement, database role/ACL, credential, secret, Render setting, deployment, or application data was changed.
- This is a local audit-environment configuration issue, not evidence that the production ledger is empty or that the audit login lacks privileges. Do not substitute `GHM_RUNTIME_DATABASE_URL`, the migrator URL, or the application URL.
- Next safe action: locate the existing dedicated audit connection configuration without printing secret values; verify only whether `GHM_MIGRATION_AUDIT_DATABASE_URL` is present and whether its source is the approved `ghm_audit_login` credential. Configure it in the local audit checkout/process, then rerun the read-only planner and storage inventory. Keep the production batch manifest empty until the fresh authoritative report and storage inventory are available.


### 2026-12-03 — audit credential location checks: local scopes and Render inventory

The user checked the known local audit configuration locations and Windows environment scopes on 2026-12-03:

- `C:\\GHM-migration-audit\\.env` has no `GHM_MIGRATION_AUDIT_DATABASE_URL` entry.
- The previously checked `C:\\GHM-pr305-ci-20261123\\.env`, `C:\\GHM-pr305-ci-20261123\\.env.local`, and `C:\\GHM-main\\.env` also had no dedicated audit URL entry.
- Process, User, and Machine environment scopes all report the variable absent. The related non-secret settings `GHM_MIGRATION_AUDIT_DATABASE`, `GHM_MIGRATION_AUDIT_HOST`, and `DATABASE_SSL` are also absent from the current process environment.
- The connected Render workspace inventory confirms the existing Auth Issuer, Actor Gateway, and GHM Internal Runtime services are present on Free plans. The Render service-detail response exposes service configuration but not environment-variable names or values; it therefore cannot establish whether a dedicated audit URL is stored in a service environment. No Render environment was changed.
- A repository search for the literal `GHM_MIGRATION_AUDIT_DATABASE_URL` and `ghm_audit_login` returned no indexed source matches; this does not establish that the credential was never configured outside source control.

No credential value was requested, displayed, copied, reset, or changed. No database connection, migration, SQL write, role/ACL change, Render environment update, deployment, or application data change occurred. The audit remains stopped pending recovery of the already-authorized `ghm_audit_login` connection configuration from its original secure source. Do not substitute runtime, migrator, or application credentials.
## 2026-12-03 — dedicated read-only audit planner refresh

A fresh production read-only planner was run from the user's local `C:\\GHM-migration-audit` checkout on 2026-12-03. The dedicated audit credential was loaded into that PowerShell process without displaying or committing the URL. The planner completed successfully and reported:

- Mode: `READ_ONLY_PLAN_ONLY`; `execution_performed=false`; `sql_migrations_executed=0`.
- Identity: `current_user=session_user=ghm_audit_login`; database `ghm_db`; `transaction_read_only=on`; PostgreSQL `180006`; verified TLS true.
- Actor Gateway principal preflight: pass. Role is LOGIN/NOINHERIT with all elevated attributes false. Exact observed membership remains `ghm_db_user` -> `ghm_actor_gateway`, ADMIN OPTION=true, INHERIT=false, SET=false.
- Source migrations: 149. Ledger rows: 105; current source applied: 95; registered ledger-only history: 10.
- Checksums: 24 canonical, 62 legacy-CRLF, 9 registered historical exceptions; zero checksum mismatches and zero name mismatches.
- Retained history: 10/10 verified; no unrecognized ledger-only rows, redundant exceptions, or orphaned exceptions.
- Pending migrations: 54. The planner saw a 54-entry matching pending allowlist and reported no invalid or omitted entries.
- Batch manifest: empty; `NO_AUTHORIZED_BATCH`. Release gate `reviewed_batch_selectable=false`; `production_execution_authorized=false`. Final verdict: `PLAN_ONLY_NOT_EXECUTABLE`.

**Important checkout provenance:** the local checkout reported `HEAD (no branch)` at `9a77bddc`, with `config/pending-migrations.production.json` modified and `.env.before-target-correction.bak` untracked. The 54-entry allowlist pass is therefore evidence about that modified local working tree, not proof that the same allowlist is committed to `main`. Both local changes were left untouched. The production batch manifest on `main` remains empty. No production SQL, migration, grant, role, credential, environment, or deployment change was made.

**Next safe step:** inspect the first-five migration data effects, beginning with a read-only storage-object lifecycle inventory for migration `20261110140000_allow_pending_storage_object_cleanup`. First confirm the audit login has SELECT on `ghm.storage_object`; if not, stop and obtain an approved read-only evidence path. Do not grant access or use the app/migrator identity as a substitute.


### 2026-12-03 — storage audit SELECT boundary

The dedicated production audit login was checked in a `BEGIN READ ONLY` transaction on 2026-12-03. Observed identity was `current_user=session_user=ghm_audit_login`, database `ghm_db`, and `transaction_read_only=on`. PostgreSQL returned `has_table_privilege(current_user, 'ghm.storage_object', 'SELECT') = false`. The transaction was rolled back.

Therefore the dedicated audit login cannot directly inventory production `ghm.storage_object` rows. No query against the table was attempted, and no grants, role changes, credential substitutions, production data changes, or migrations were made. Do not grant SELECT merely to complete this audit. Next evidence path to assess: use the already verified isolated 2026-12-02 local recovery restore for read-only storage lifecycle counts, clearly labelling it as point-in-time backup evidence rather than a live production count; alternatively obtain an explicitly approved read-only production evidence route from the database owner. The storage migration remains unqualified for production batch selection until row-state/data-effect evidence and backup freshness implications are reviewed.


### 2026-12-03 — isolated recovery storage lifecycle inventory

The user completed the read-only storage lifecycle inventory against the isolated local recovery database on 2026-12-03.

- Correct local target: PostgreSQL 18.6 on port 5433, database `ghm_recovery_verify_20261202`. The initial attempt used port 5432, which belongs to the separate PostgreSQL 17 service; that attempt failed password authentication and did not execute the inventory.
- Confirmed inventory session identity: `current_user=session_user=postgres`; `transaction_read_only=on`; relation `ghm.storage_object` resolved successfully.
- Grouped result: `deleted` = 2 rows, with both `available_at` and `deleted_at` set; `pending` = 2 rows, with both timestamps NULL.
- Total rows inspected: 4.
- Rows violating the proposed lifecycle constraint from migration `20261110140000_allow_pending_storage_object_cleanup`: 0.
- Transaction completed with explicit `ROLLBACK`.

This is evidence only for the isolated 2026-12-02 recovery snapshot. It does not establish current production row counts, prove that no later production changes occurred, or reconcile provider-side object state. It is not a live production inventory and does not independently authorize selection or execution of the storage migration.

No Render database query against `ghm.storage_object`, production SQL write, migration, role/grant/ACL change, credential change, deployment, or application-data change occurred during this local inventory. The production migration manifest remains empty; no production migration has been executed.

**Next safe step:** retain this backup-time inventory as supporting evidence, then determine whether a minimally scoped, owner-approved read-only production inventory can be provided without granting the audit login broad table access. Until current production state and provider reconciliation are qualified, keep the storage migration out of any execution batch.

### 2026-12-03 — production storage inventory surface inspection

Following the isolated recovery inventory, a read-only catalog inspection was performed against the existing Render `ghm-db` / `ghm_db` using the Render Postgres query connector. The connector's established identity is the restricted `ghm_app_user` / `ghm_db_user`; the query tool wraps statements in a read-only transaction.

- The catalog search found no `ghm` view or materialized view whose name or definition provides a storage-object inventory surface.
- It found the existing storage-related SECURITY DEFINER functions: `set_business_logo_object`, `storage_create_pending`, `storage_get_object`, `storage_get_public_business_logo`, `storage_mark_available`, `storage_mark_deleted`, and `storage_mark_deletion_pending`.
- These functions are owned by `ghm_schema_owner` and their observed ACLs grant EXECUTE to `ghm_runtime`. They are application workflow operations, not an aggregate audit interface. In particular, the object getter is tenant/account-scoped and the mark functions mutate lifecycle state; none is suitable as a substitute for a read-only inventory.
- The catalog inspection did not read rows from `ghm.storage_object`. The previously verified production audit login still has no SELECT privilege on that table. No grants, role changes, application identity substitutions, production data reads from the protected table, or writes were attempted.
- Relevant current PR state was checked: PR #286 (storage metadata runtime ACL cutover model) remains OPEN / DRAFT at head `a1981c15e56ebbc8f5ddc61de38749f33ccd6d6a`; its description explicitly limits it to modeling a future ACL state and does not authorize or implement the production storage grant cutover. PR #285 (bounded incremental production migration execution) remains OPEN / DRAFT at head `1bde56b93b00408b3bd18093390ec221fd2f72fe`. Neither PR provides an approved production row-inventory route. The production batch manifest remains empty.
- Amanda/Render support guidance was rechecked in `docs/security/RENDER_ACTOR_GATEWAY_ROLE_SEPARATION_HANDOVER_2026-11-12.md`: retain the Dashboard-managed credential for controlled administration; use SQL-created restricted identities for normal execution; keep `ghm_runtime` and `ghm_migrator` separate; preserve the SET-only schema-owner path; do not improvise grants.

**Disposition:** no existing minimally scoped, owner-approved production storage inventory surface was identified in the current database catalog. Do not call the application SECURITY DEFINER functions for audit, and do not grant the audit login table SELECT just to obtain counts. The isolated recovery inventory (4 rows, 0 proposed-constraint violations) remains backup-time evidence only.

**Next safe action:** obtain explicit database-owner approval for a narrowly scoped read-only production evidence mechanism (for example, a reviewed aggregate-only view/function with a defined owner, caller and output contract) or use an independently approved administrative read-only session under the existing Dashboard-managed administration process. Do not implement, grant, or invoke a new production audit surface without that approval. Keep migration `20261110140000_allow_pending_storage_object_cleanup` out of any execution batch until live row state and provider-side reconciliation are qualified.

No production migration, SQL data query against `ghm.storage_object`, role/ACL/grant/credential change, secret, Render setting, deployment, or application-data change occurred during this catalog inspection.

### 2026-12-03 — first-five non-storage migration precondition review

A bounded read-only production catalog/data precondition review was performed through the existing Render Postgres query connector against `ghm-db / ghm_db`. Each successful query ran with `current_user=ghm_db_user`, `session_user=ghm_app_user`, and `transaction_read_only=on`. One initial multi-statement connector call was rejected by the connector's prepared-statement interface before execution; the same read-only checks were then run individually.

#### Production observations

- `ghm.business` exists and contains 16 rows. The existing `is_supplier` column exists but is nullable and has no default; all 16 rows currently have `is_supplier IS NULL`, with zero true and zero false values. Migration `20261110010000_add_business_supplier_classification` deterministically normalizes those 16 NULLs to false, sets DEFAULT false and NOT NULL, and adds an owner/administrator membership-checked write function. This is a known 16-row data update, not a schema-only migration.
- The source contract explicitly describes `is_supplier` as owner-managed Marketplace classification, not a verified capability or Trust signal. The later source migration `20261110260000_gateway_supplier_classification_cutover` removes direct `ghm_runtime` EXECUTE on the legacy caller-supplied-account-ID RPC and restricts its gateway wrapper to `ghm_actor_gateway`. Current HTTP source routes writes through the authenticated Actor Gateway client. Therefore the supplier field migration must not be treated as a standalone production release: its dependent gateway cutover, exact function signature/ACL, gateway deployment, and authenticated write path must be qualified as one ordered release sequence before activating writes.
- `ghm.account_identity`, `ghm.business`, `ghm.opportunity`, and the supporting base relations used by the relationship migration exist. The four target relations created by `20261110120000_create_business_relationship_outcome_read_models` are all absent: `ghm.relationship_type`, `ghm.business_relationship`, `ghm.outcome_type`, and `ghm.outcome`. Its effects are additive table/index/constraint creation plus deterministic taxonomy seed inserts (5 relationship types and 6 outcome types); no existing target-table rows require backfill because the relations are absent. The migration grants runtime SELECT only on these new tables, not direct DML.
- `ghm.account_onboarding_progress` is absent. Its referenced `ghm.account_identity(id)` exists. Migration `20261110100000_create_account_onboarding_progress` is additive table/index/identity-sequence creation with a unique (account, journey, step) key, status/lifecycle/time checks, account-scoped runtime SELECT/INSERT/UPDATE, and no runtime DELETE/TRUNCATE. No existing target rows require backfill because the relation is absent.
- `ghm.capability` exists with the columns and checks used by migration `20261110160000_add_admin_capability_catalogue_governance`. Aggregate row inventory: 9 total, all 9 deprecated; 0 draft, 0 active, 0 retired. The three legacy governance functions added by that migration are currently absent. The migration creates SECURITY DEFINER functions and grants EXECUTE to `ghm_runtime`; each function accepts an actor account ID parameter and checks the referenced active administrator. Current HTTP admin routes are guarded by authenticated admin authorization and route mutations through the Actor Gateway client, not the direct legacy repository calls. Later source migrations add gateway wrappers and a subsequent signed-assertion cutover revokes the legacy direct runtime function grants. Do not expose or deploy the legacy caller-supplied-ID functions as a standalone runtime interface; qualify the complete signed gateway chain, deployed gateway, and ACL cutover before admin mutation activation.

#### Decision and scope

- The storage migration `20261110140000_allow_pending_storage_object_cleanup` remains excluded pending an approved current-production storage inventory/provider reconciliation route.
- These observations establish production schema/data preconditions only. They do not authorize migration execution, batch manifest changes, or runtime feature activation.
- No production rows were modified; no migration, grant, role, secret, Render setting, deployment, or application traffic change occurred. The production migration manifest remains empty.

#### Next safe sequence

1. Keep the first candidate business-classification migration paired with its complete Actor Gateway cutover/deployment and authenticated smoke-test prerequisites; reconcile the exact gateway SQL function signature against the deployed reader before any execution plan.
2. Qualify the onboarding and relationship/outcome additive migrations against their current mainline contract tests, runtime route wiring, schema grants and dependency order. They are the clearest schema-only candidates among this group, but still require the bounded batch runner's exact pending-prefix checks and explicit production authorization.
3. Treat capability governance as a staged signed-Actor-Gateway cutover, not as an isolated function-creation migration. Review the full signed assertion migration chain and production gateway readiness before considering it.
4. Re-run the exact production migration planner against the approved current source checkout before any future batch selection. Keep `config/production-migration-batches.json` empty until a separately authorized, reviewed execution decision is made.

### 2026-12-03 — onboarding and relationship migration runtime qualification

Follow-up qualification of the two additive candidates was performed against current `main` source and the production catalog.

#### Source and CI qualification

- Current main before this documentation-only update was `55ff229533d447579b3c5ce59404ce384288e35d` (PR #319, five-migration batch ceiling). CI run `47071470275` completed successfully on that exact source commit: `quality=success`, `web-quality=success`. The workflow applies all repository migrations to disposable PostgreSQL 18 and runs the full test command.
- `package.json` includes both migrations' contract tests, repository tests, service tests and HTTP route tests in `npm test`; the same workflow also builds and applies all migrations to a disposable PostgreSQL database. This is CI qualification only, not production migration execution or a live authenticated production smoke test.
- Resource API wiring exists in `src/http/app.ts`: default Postgres repositories/services are constructed and both route registrars are mounted. Resource registry grants onboarding read/create/update and relationship/outcome read operations.
- Onboarding HTTP tests cover authentication, derive account identity from the GHM auth context, reject client-supplied account IDs, and validate journey/step identifiers. Repository tests verify account_id scoping, idempotent start, and mutually exclusive completed/dismissed timestamps. The migration grants runtime SELECT/INSERT/UPDATE and sequence USAGE/SELECT, while revoking DELETE/TRUNCATE/REFERENCES/TRIGGER.
- Relationship/outcome HTTP/service/repository tests cover authentication, positive business IDs, bounded result limits, allowed lifecycle filters, membership checks, and non-member denial. The migration grants runtime SELECT only on the four new relations and explicitly revokes runtime DML. The migration seeds 5 relationship types and 6 outcome types.
- Production base-key type check: `ghm.account_identity.id`, `ghm.business.id`, `ghm.opportunity.id`, and the `ghm.business_membership.business_id/account_id` columns are all NOT NULL bigint; `membership_status` is NOT NULL text. This matches the candidate migrations' bigint foreign-key columns and the current repository membership lookup.

#### Qualification caveat — relationship/outcome visibility semantics

The relationship/outcome model includes `visibility` values `private`, `participants`, `authenticated`, and `public`. The current repository read queries enforce active membership in the requested business, but do not add a visibility predicate; current repository tests also do not assert visibility behavior. The intended access semantics for those four values are not defined in the inspected source contracts/tests. Do not describe the read path as fully visibility-qualified or enable populated relationship/outcome reads until the policy is explicitly defined and enforced (including tests for source/target business membership, private records, and public/authenticated visibility). This is a source/runtime policy gap to resolve; it does not prevent the two tables from being created as schema-only objects, but it must be resolved before those read APIs are treated as production-ready.

#### Production ordering and disposition

- Current main's `config/pending-migrations.production.json` begins with `20261110010000_add_business_supplier_classification`, then onboarding `20261110100000`, then relationships/outcomes `20261110120000`, then storage `20261110140000`, then capability governance `20261110160000`.
- The production batch selector requires an exact contiguous prefix of the live pending queue and a maximum of five migrations. Therefore onboarding and relationships/outcomes cannot be selected as a standalone pair while supplier classification remains the first pending migration. Any later execution plan must reconcile the supplier migration's 16-row NULL-to-false normalization and its gateway/security cutover/deployment sequence before selecting a prefix that reaches onboarding and relationship/outcome migrations.
- No batch was added to `config/production-migration-batches.json`; it remains `[]`. No production migration or production data mutation was performed. Existing production schema/data observations remain those previously recorded; this follow-up only queried base-key column metadata.

**Next safe action:** define and test the relationship/outcome visibility policy; independently complete the supplier-classification gateway cutover/deployment readiness review; then refresh the exact production migration planner on the current approved mainline checkout and assess a bounded prefix. Do not populate the manifest or execute migrations without separate explicit authorization.

### 2026-12-03 — Render Actor Gateway and Auth Issuer deployment diagnosis

Read-only Render inspection was performed in the ZAID Technologies workspace. No deployment was triggered, no environment variables were read or changed, and no database setting or credential was changed.

#### Existing service configuration confirmed

- Existing ghm-actor-gateway: service srv-dc09scl9el5s73fdgj1g, Frankfurt, Free plan, branch main, auto-deploy disabled, build npm ci --include=dev && npm run build, start npm run start:actor-gateway, health path /healthz, public URL https://ghm-actor-gateway.onrender.com.
- Existing ghm-auth-issuer: service srv-dc3nfr59el5s73923deg, Frankfurt, Free plan, branch main, auto-deploy disabled, build npm ci && npm run build, start npm run start:auth-issuer, health path /readyz, public URL https://ghm-auth-issuer.onrender.com.
- Both service configurations currently allow inbound traffic from 0.0.0.0/0. This is a configuration observation, not an endorsement that the public ingress policy is appropriate. Review required before production exposure.
- Render's service listing does not expose environment variable values or a safe key-presence inventory in this inspection. No secret values were requested or displayed; environment-variable completeness is therefore not established.

#### Actor Gateway deploy history

- Four recorded deploy attempts on 20 November 2026 were returned; each ended update_failed / non-zero process exit. The latest is dep-dc0b5lbm8hqs73dh2ds0, source commit 0dc1b27c2b7de71c77d071966a9f374e13075e2b (Diagnose Actor Gateway startup failure safely).
- The latest build completed successfully, but the service deploy failed. Render's event history reports a non-zero exit, not an eviction.
- Render log retrieval for the exact latest deploy window returned no application logs. Therefore the failing startup stage and exact cause are not established from available Render evidence.
- Current main source src/actor-gateway/server.ts requires GHM_ACTOR_GATEWAY_DATABASE_URL, GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET, and ES256 verification keys; it then checks the database principal and an exact database function/privilege allow-list before listening. The database identity must be ghm_actor_gateway for both session/current user, with NOINHERIT and no elevated role flags or untrusted role memberships. The privilege assertion also requires no direct schema relation privileges, no runtime direct gateway-function execution, no PUBLIC function execution, and exact expected gateway signatures. These are source-defined gates, not proof that Render's configured environment or production database currently meets them.
- Because no app logs were returned for the gateway deploy, do not claim a missing variable or a particular database ACL mismatch as its root cause. The next diagnostic must surface only safe startup stage/category and non-secret PostgreSQL error code, and must not print connection strings, assertion secrets, JWT material, or detailed environment values.

#### Auth Issuer failure stage independently reconfirmed

- Latest recorded deploy remains dep-dc7ap540916s73f4bf80, commit f231830a027e40c475efc1a62eb84a10bdffb9d8. Its build succeeded; the service exited non-zero.
- Available app logs show successful startup checks for database_identity, database_identity_assertion, and database_privileges, followed by failure at database_privilege_assertion. The current source src/auth-issuer/database-privileges.ts compares exact issuer executable-function allow-lists, direct table/sequence privileges, SECURITY DEFINER ownership/search_path, PUBLIC execute grants, unsafe grantees, and the expected ghm_runtime auth-function allow-list.
- The logged failure intentionally suppresses the assertion's detailed failure labels; only the stage and generic error name are visible. Thus the failing assertion is confirmed, but the specific mismatch is not. Do not infer that GHM_AUTH_ISSUER_DATABASE_URL is missing: the successful database identity and privilege-query stages show the configured database connection was established and the privilege query completed.
- A safe next diagnostic should report the assertion's fixed failure labels (which are non-secret structural metadata) while retaining suppression of SQL text, credential values, JWT/private key material and other secrets. Then reconcile only the failing expected-vs-actual privilege categories through an approved read-only inspection path.

#### Disposition and next action

- No redeploy, environment update, service setting update, SQL mutation, permission change, credential rotation, or production migration occurred.
- Do not redeploy either service yet. First add/verify safe diagnostic output for the gateway startup stage and issuer privilege assertion, qualify the exact source with CI, then reconcile production ACL state using the dedicated identities and approved read-only access.
- The gateway's public ingress allowlist and both services' Free-plan cold-start implications should be reviewed before treating either URL as production-ready.
- Production migration batch manifest remains empty; no production migration has run.


### 2026-12-03 — Safe startup diagnostics committed for Render recovery

Following the read-only Render diagnosis, two source changes were committed directly to main (auto-deploy is disabled on both Render services, so these commits did not trigger a Render deployment):

- Auth Issuer now emits an allow-listed `failure_categories` array only when the database privilege assertion throws one of its fixed, known assertion labels. Unknown messages produce no category output. It does not log SQL, credentials, environment values, JWT material, or arbitrary error messages. A source contract test guards the allow-list behavior.
- Actor Gateway startup diagnostics now include the non-secret PostgreSQL error `code` when present, alongside its existing fixed startup `stage` and `category`. It does not log arbitrary error messages or connection details. A source contract test guards the safe output.

Commits: `b9bb057133313da10f8a36940f598f30edc7bd6a` (Auth Issuer server), `02c8e5d5503f864a208726eb1779de7d0be64667` (Auth Issuer contract test), `6a8597afbbaa2a178d4729955839cd485a5d1b8c` (Actor Gateway server), and `0d3a2dbb4a18c8028ada494ba1771e853c838a96` (Actor Gateway contract test).

The four commits were pushed sequentially to main. Earlier per-commit CI runs were cancelled as subsequent commits arrived; the final commit's push-triggered CI run was still in progress at the time of this handover entry. Therefore the source edits are committed and fetched back for verification, but CI qualification is not yet confirmed. Do not redeploy either Render service until the final CI run completes successfully and the precise Auth Issuer failure categories are inspected. Actor Gateway root cause remains unestablished because its previous failed deploy returned no app logs.

No Render deployment, environment change, secret read/write, database permission change, SQL mutation, or production migration occurred. The production migration manifest remains empty.


### 2026-12-03 — Auth Issuer diagnostic deployment triggered after CI success

- Push-triggered GitHub Actions CI run #5930 for final diagnostic source commit `0d3a2dbb4a18c8028ada494ba1771e853c838a96` completed successfully.
- Because the existing Auth Issuer Render service has auto-deploy disabled, a manual deployment was triggered: `dep-dc8kp1c9v7es739geo3g`, source commit `7c815926bbfdb5bd7dc6a18d935fb847978e4f8a` (the handover-only commit atop the diagnostic source commits).
- Render confirmed deployment and build start at 2026-12-03 11:03:33Z. Build logs show repository checkout, Node.js 26.14.0 selection, successful `npm ci` (167 packages installed), and TypeScript build command `tsc` started. Render still reported `build_in_progress` on the latest status poll; no runtime startup logs or diagnostic failure categories are available yet.
- Build output also reported 3 high-severity npm audit vulnerabilities. This is recorded as a dependency-security follow-up; no `npm audit fix` or dependency upgrade was run because that would be a separate change requiring review and CI.
- Do not trigger another deployment while this one is in progress. After it reaches a terminal status, inspect its runtime logs for the safe Auth Issuer `failure_categories`. Do not change database grants based on inference; use the exact emitted categories and approved read-only verification first.
- No environment variables, secrets, database permissions, or production data were changed. No production migrations were executed; migration manifest remains empty.


### 2026-12-03 — Auth Issuer diagnostic deploy failure categories retrieved

- Diagnostic deployment `dep-dc8kp1c9v7es739geo3g` (source commit `7c815926bbfdb5bd7dc6a18d935fb847978e4f8a`) finished `update_failed` at 2026-12-03 11:04:10Z. Render reports build succeeded and process exited non-zero (not an eviction).
- Application logs confirm startup checks `database_identity`, `database_identity_assertion`, and `database_privileges` passed. The `database_privilege_assertion` failed on each observed restart.
- The new safe diagnostic emitted exactly these fixed allow-listed categories: `schema_usage_missing`, `issuer_function_allow_list_mismatch`, `unsafe_future_function_defaults`, `unsafe_security_definer_functions`, and `resource_runtime_auth_function_allow_list_mismatch`.
- This confirms the configured issuer database connection works and the privilege metadata query completed. The root issue is a mismatch between the live production ACL/function state and the Auth Issuer's expected least-privilege contract. The categories are broad; they do not establish exact object names, grants, signatures, owners, or defaults.
- Do not grant schema usage or execute privileges speculatively, alter default privileges, change function owners/search_path, or modify Resource Runtime grants based only on these category labels. Next step is source-to-catalog reconciliation: fetch the exact expected function allow-lists and query definitions, then perform narrow read-only catalog inspection using approved identities. Compare expected vs actual schema USAGE, issuer function signatures/grants, default ACLs, SECURITY DEFINER owner/search_path and executable grantees, and Resource Runtime auth function grants. Keep secret values and connection strings out of logs and handover.
- No Render environment change, secret change, SQL mutation, grant, role alteration, or production migration occurred during this diagnosis. The Auth Issuer remains failed; do not treat its public URL as ready. Production migration manifest remains empty.


### 2026-12-03 — Auth Issuer production catalog inspection completed (read-only)

A read-only catalog inspection was successfully run against the Render production database `ghm_db` using the dedicated `ghm_auth_issuer` login. The transaction began with `BEGIN READ ONLY` and ended with `ROLLBACK`; no production data, ACLs, roles, function definitions, or configuration were changed.

Observed identity and schema state:

- `session_user=current_user=ghm_auth_issuer`, database `ghm_db`, transaction read-only.
- Database CONNECT is true; database CREATE is false.
- Schema `ghm` USAGE is false and CREATE is false. This directly confirms the Auth Issuer cannot resolve/use the schema under its current login.
- The catalog query returned the GHM function inventory without requiring schema USAGE. Every returned function is owned by `ghm_schema_owner`.

Function/ACL observations:

- The inspection returned 143 function EXECUTE ACL rows. The displayed grantees include `ghm_schema_owner`, `ghm_runtime`, and `ghm_payment_provider`, as well as PUBLIC on several non-SECURITY-DEFINER trigger functions. No `ghm_auth_issuer` grantee appeared in the returned ACL rows.
- The Resource Runtime check returned 24 executable `auth_*` functions. This confirms a broad runtime auth-function execution surface exists and needs comparison against the source allow-list; it must not be narrowed or expanded speculatively.
- The expected-issuer-signature query returned zero matches for all ten expected entries. Important query limitation: its join compared strings produced by `pg_get_function_identity_arguments()` (which includes argument names in this server output) with expected signatures containing types only. Therefore these ten `function_exists=false` results are not reliable evidence that the functions are absent. Reconcile by function name plus normalized type identity, or by OID/catalog argument metadata, before deciding anything about the allow-list.
- The query of `pg_default_acl` for function defaults owned by `ghm_schema_owner` returned zero rows. This means no explicit function default ACL entry was present in that scope; PostgreSQL's built-in default function EXECUTE behavior must be compared with the repository's exact verifier contract before classifying or changing it.
- The inventory exposed SECURITY DEFINER functions with differing `search_path` settings, including some that do not match the required pinned `pg_catalog, ghm, pg_temp` form. Reconcile the exact affected OIDs and expected exceptions against current source before proposing a controlled change. Do not bulk alter function settings.

Disposition:

- The schema USAGE failure is confirmed. Other startup categories (issuer function allow-list mismatch, unsafe future function defaults, unsafe SECURITY DEFINER functions, and Resource Runtime auth-function allow-list mismatch) now have supporting catalog evidence, but exact function-level reconciliation is not yet complete.
- Do not apply grants, default-privilege changes, function owner/search_path changes, or Resource Runtime ACL changes from this partial comparison. The ten-function existence check must first be corrected to avoid false negatives caused by argument-name formatting.
- No Render redeploy, environment/secret change, production migration, or SQL mutation occurred. Auth Issuer remains failed and its public URL is not production-ready. Production migration batch manifest remains empty.

### 2026-12-03 — Auth Issuer exact production function/ACL reconciliation (read-only)

The user completed the corrected read-only catalog inspection against Render production database `ghm_db` using `ghm_auth_issuer`. The SQL transaction began with `BEGIN` in read-only mode and ended with `ROLLBACK`; no production mutation occurred.

#### Exact issuer function findings

The corrected comparison distinguishes function existence from EXECUTE privilege:

- Of the ten source-required Auth Issuer functions, eight exist in `ghm` and are owned by `ghm_schema_owner`.
- The two functions absent from the production catalog are:
  - `ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)`
  - `ghm.auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)`
- None of the eight existing functions is executable by `ghm_auth_issuer`. Their returned EXECUTE ACL entries show `ghm_runtime` and `ghm_schema_owner`; no `ghm_auth_issuer` grantee was present.
- The schema `ghm` still has USAGE=false and CREATE=false for the issuer login. Database CONNECT=true and CREATE=false.
- The earlier statement that the ten-function existence query was unreliable because of argument-name formatting is superseded by this corrected output. The corrected catalog result explicitly shows eight matching function objects and two missing objects. The separate `actually_executable=false` values mean the issuer role lacks EXECUTE; they do not mean those eight functions are absent.

#### Resource Runtime and function hardening findings

- `ghm_runtime` can execute 24 `auth_*` functions. The actual list includes the eight existing issuer functions, the two expected runtime lookup functions, and 14 additional auth functions. It is not the exact 16-function pre-cutover overlap baseline or the exact two-function final state.
- The two expected runtime lookup functions are present: `auth_lookup_external_identity(text,text)` and `auth_lookup_business_external_mapping(text,text)`.
- The 58-row SECURITY DEFINER inventory reports `search_path_not_pinned` for every listed function. The current Auth Issuer verifier requires the exact per-function setting `search_path=pg_catalog, ghm, pg_temp`; the live settings shown in the inventory differ, including `pg_catalog, ghm`, `ghm, pg_temp`, and `pg_catalog, ghm` with spacing/setting normalization to be checked before any change. All listed functions are owned by `ghm_schema_owner`.
- No SECURITY DEFINER function executable by PUBLIC was returned.
- No explicit `pg_default_acl` row for `ghm_schema_owner` function defaults was returned. The current source verifier treats absence of the global function default-ACL entry as unsafe; do not infer that built-in PostgreSQL defaults satisfy the verifier. Reconcile the exact migration and rollback contract before changing default privileges.

#### Source contract and disposition

Current `src/auth-issuer/database-privileges.ts` requires: database CONNECT; no database CREATE; schema USAGE but no schema CREATE; no direct relation privileges; exact ten-function issuer EXECUTE allow-list; safe function defaults; SECURITY DEFINER owner/search_path hardening; no PUBLIC EXECUTE on SECURITY DEFINER functions; no unexpected executable grantees on the issuer functions; and Resource Runtime auth EXECUTE matching either the exact 16-function overlap baseline or exact two-function final state.

The live production state fails multiple independent parts of that contract. Do not repair this with ad hoc grants or broad ACL changes. In particular:

1. The two missing issuer functions must be reconciled with their owning source migrations and the authoritative production migration ledger. The repository's pending migration history previously showed the password-reset and conditional-rehash migrations as pending; do not assume they have since been applied.
2. The issuer's exact schema/function grants must be derived from the staged Auth Issuer cutover migration, not manually improvised.
3. The 24-function runtime state must be compared with the corrected 18-function live baseline and the Stage 1 transition/rollback contract in merged PR #317. Do not revoke runtime functions until the prerequisite functions exist and a fresh backup/restore gate is satisfied.
4. SECURITY DEFINER search_path and global function default-ACL changes must follow the reviewed migration definitions and tests; do not bulk ALTER FUNCTION or ALTER DEFAULT PRIVILEGES from this inventory.

No grants, role changes, function definitions, default ACLs, search_path settings, migrations, Render configuration, environment variables, secrets, deployments, or application data were changed. Auth Issuer remains failed and is not ready for redeployment. The production migration batch manifest remains empty.

**Next safe step:** inspect the exact source migrations for the two missing functions, the default-function ACL hardening, and SECURITY DEFINER search_path pinning; then reconcile their versions against the latest authoritative production migration ledger and the PR #317 staged-cutover guard. Do not execute any migration or ACL cutover during this source/ledger reconciliation.

### 2026-12-03 — Auth Issuer missing-function and hardening migration source reconciliation

Current `main` source and `config/pending-migrations.production.json` were inspected after the exact production catalog output. This was a repository/source review only; no production database access or mutation was performed in this step.

#### Two absent functions are defined by pending migrations

- `database/migrations/20261112020000_add_token_bound_password_recovery_reset.sql` creates `ghm.auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)`, owned by `ghm_schema_owner`, revokes PUBLIC EXECUTE, and grants EXECUTE to `ghm_runtime`.
- `database/migrations/20261112030000_add_conditional_password_rehash.sql` creates `ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)`, owned by `ghm_schema_owner`, revokes PUBLIC EXECUTE, and grants EXECUTE to `ghm_runtime`.
- Both versions are present in the current main production pending-migration allowlist, in that order. Their absence in the production catalog is therefore consistent with the recorded pending migration state; it is not evidence of a missing or broken source definition.
- These functions are required by the Auth Issuer's ten-function allow-list. The issuer enablement cutover cannot be run until both functions exist.

#### Default ACL and SECURITY DEFINER hardening are also pending

- `database/migrations/20261112050000_revoke_public_default_function_execution.sql` runs `ALTER DEFAULT PRIVILEGES FOR ROLE ghm_schema_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`. The migration comment explains that a per-schema default-privilege REVOKE cannot cancel PostgreSQL's global default PUBLIC function EXECUTE grant. The production pending allowlist contains this version. Thus the absence of a `pg_default_acl` entry and the verifier's `unsafe_future_function_defaults` result are consistent with this migration not yet being applied. Do not hand-create a different default ACL.
- `database/migrations/20261112090000_pin_security_definer_search_path.sql` first asserts that every SECURITY DEFINER function in schema `ghm` is owned by `ghm_schema_owner`, then sets every such function's path to `pg_catalog, ghm, pg_temp`. The production pending allowlist contains this version. The 58 live path mismatches are therefore consistent with this hardening migration remaining unapplied. Do not bulk ALTER FUNCTION manually.
- The source migration is global across all current GHM SECURITY DEFINER functions, not just the Auth Issuer ten-function list. Its preflight and full affected-function scope must be retained in any future execution review.

#### Queue ordering and staged-cutover dependency

The current main `config/pending-migrations.production.json` has 54 entries and places these Auth-related prerequisites after the earlier Actor Gateway and other migration work:

- Position 33: `20261112020000_add_token_bound_password_recovery_reset`
- Position 34: `20261112030000_add_conditional_password_rehash`
- Position 36: `20261112050000_revoke_public_default_function_execution`
- Position 39: `20261112090000_pin_security_definer_search_path`

The production batch manifest remains `[]`. The bounded batch runner only authorizes an exact contiguous prefix of the pending queue (maximum five per batch); these later migrations cannot be cherry-picked into an early standalone production batch. The earlier pending migrations and their Actor Gateway/service/ACL dependencies must be qualified in order. The latest planner evidence recorded elsewhere in this handover reports 54 pending migrations and no authorized batch; its local checkout provenance caveat still applies, so refresh the authoritative planner against the approved current `main` checkout before selecting any batch.

#### Correct manual cutover files

- `database/cutovers/20261112010000_authentication_issuer_privilege_cutover.sql` is explicitly deprecated and marked DO NOT USE for new cutovers. It is retained as historical qualification reference only.
- The current Stage 1 manual cutover is `database/cutovers/20261201010000_authentication_issuer_enablement.sql`. It requires the exact 18-function post-prerequisite Resource Runtime baseline (the 16-function overlap plus the two historical account-ID readers), removes those two readers, enables schema USAGE and the exact issuer function grants, and leaves Resource Runtime's 16-function overlap intact. It also requires the approved operator identity `session_user=ghm_migrator` and `current_user=ghm_schema_owner`.
- Stage 1 must not run against the observed 24-function runtime state. Its guard is designed to fail closed unless the exact 18-function baseline exists.
- Stage 2 is separate: `database/cutovers/20261201020000_authentication_runtime_auth_retirement.sql`. It requires the issuer to have exactly ten function grants, runtime to have exactly the 16-function overlap, issuer schema USAGE/no CREATE, successful issuer and product-route qualification, rollback readiness, a fresh restore-verified backup, and explicit owner approval. It then retires Resource Runtime auth lifecycle execution.
- Do not use the deprecated combined cutover, bypass the Stage 1/Stage 2 guards, or manually approximate their grants/revocations.

#### Disposition

The production failures now map to known, ordered source prerequisites: two absent functions are in pending migrations; the missing global default-ACL hardening and SECURITY DEFINER search-path pinning are also in pending migrations; the issuer schema/function ACLs belong to the later Stage 1 manual cutover; and the Resource Runtime's 24-function state must first reach the exact 18-function prerequisite baseline through the ordered migration/cutover process.

No production SQL, migration, role/grant/default-ACL change, function definition, search_path change, secret, Render configuration, deployment, or application data was changed. The production batch manifest remains empty and Auth Issuer remains not ready for redeployment.

**Next safe step:** reconcile the full 54-entry current-main pending queue against a fresh read-only production ledger/checksum planner run from a clean, approved current-main checkout. Then continue the already documented contiguous-prefix qualification; do not cherry-pick the Auth migrations or execute either manual issuer cutover ahead of its guards.


### 2026-12-03 — Fresh current-main production migration planner (read-only)

A fresh planner run was completed from a clean detached worktree at current `main` commit `53d6dbfe6bc999eac8d0a73900a6333a29eadc60`, using lockfile-exact dependencies installed with `npm ci`. The run used the dedicated Render production audit connection; the connection string was entered through a hidden PowerShell prompt and was not recorded in this handover.

#### Verified production planner evidence

- Mode: `READ_ONLY_PLAN_ONLY`; `execution_performed=false`; `sql_migrations_executed=0`.
- Authority passed: `current_user=session_user=ghm_audit_login`, database `ghm_db`, `transaction_read_only=on`, PostgreSQL `180006`, verified TLS.
- Source migrations: 150. Production ledger rows: 105, comprising 95 current-source applied migrations and 10 ledger-only retained-history rows.
- Checksum reconciliation: 24 canonical matches, 62 legacy-CRLF matches, 9 registered historical-exception matches; zero checksum mismatches and zero name mismatches.
- Retained history: 10 registered and 10 verified; no retained failures, unrecognized ledger-only rows, redundant exceptions, or orphaned exceptions.
- Pending queue: 55 migrations. The 55-entry production pending allowlist is complete and valid; zero invalid or omitted entries.
- Actor Gateway principal preflight passed: role attributes match the required non-elevated login profile and the sole membership is `ghm_db_user -> ghm_actor_gateway` with admin=true, inherit=false, set=false. This is only the pre-migration principal check; it does not assert the post-migration schema/function grants exist.
- Production batch manifest `config/production-migration-batches.json` is still an empty array. Planner result: `NO_AUTHORIZED_BATCH`; release gate `reviewed_batch_selectable=false`; verdict `PLAN_ONLY_NOT_EXECUTABLE`.

#### Source review of the first five pending migrations

The committed batch selector in `src/db/migration-batches.ts` permits only an exact contiguous prefix of the live pending queue, requires a committed batch ID, checks exact SHA-256 checksums, and caps a batch at five migrations. It also enforces signed replacement dependencies for later runtime revocations and the paired 20261120010000/20261120011000 migrations.

The first five pending migrations are, in order:

1. `20261110010000_add_business_supplier_classification`: adds and normalizes the supplier classification column and creates a SECURITY DEFINER business update function; its data and existing-object preconditions still need read-only production verification.
2. `20261110100000_create_account_onboarding_progress`: creates an onboarding progress table and grants the runtime SELECT/INSERT/UPDATE plus sequence usage; existing schema/object and runtime contract preconditions still need verification.
3. `20261110120000_create_business_relationship_outcome_read_models`: creates four read-model/catalogue tables and seeds relationship/outcome types; visibility semantics and consuming API qualification remain a known review requirement.
4. `20261110140000_allow_pending_storage_object_cleanup`: changes the storage lifecycle constraint and deletion-pending function; production storage state has not been freshly verified, so this must not be assumed safe from backup-time inspection alone.
5. `20261110160000_add_admin_capability_catalogue_governance`: creates three SECURITY DEFINER capability-governance functions and changes their ownership/ACLs; runtime/API contract and existing-object preconditions require qualification.

No batch has been selected or committed. Do not populate the manifest merely to make the planner pass. Next safe action is a narrowly scoped read-only production preflight for the first pending migration(s), including existing column/function/table state and affected row/lifecycle conditions, followed by source/test/API dependency qualification. In particular, do not include the storage lifecycle migration until current production storage rows and constraint compatibility are verified. Select only a reviewed contiguous prefix of at most five migrations, with exact source checksums, after those gates pass.

The planner process exited with code 2 because its designed verdict was `PLAN_ONLY_NOT_EXECUTABLE`; the TypeScript build itself succeeded. The three high-severity npm audit findings and the `argon2` install-script approval warning from `npm ci` were recorded; no dependency fixes or script approvals were made. The isolated worktree remained clean at the audited commit. No production SQL, migration, role, grant, secret, environment, Render deployment, or application data was changed.


### 2026-12-03 — Supplier classification partial-schema discovery (read-only)

A targeted production preflight was run against Render `ghm_db` using `ghm_audit_login`, verified TLS, and `BEGIN READ ONLY` / `ROLLBACK`. No production mutation occurred.

Observed catalog state:

- `ghm.business.is_supplier` already exists as nullable `boolean`, with no default.
- Its live column comment is: `Nullable compatibility filter for Connect supplier/contractor discovery. NULL means unresolved; do not infer contractor status.`
- The table owner is `ghm_schema_owner`.
- `ghm_runtime` has column/table SELECT and INSERT privileges but no UPDATE privilege on `ghm.business`; it has column-level INSERT on `is_supplier`.
- `ghm_audit_login` has no SELECT privilege on `ghm.business`. A separate attempted row-count/value query was denied and stopped; no grants were added and no data was read.
- The exact expected function `ghm.update_business_supplier_classification(bigint,bigint,boolean)` is absent from `pg_proc`.
- The catalog-only query completed successfully in read-only mode. The isolated planner worktree remained clean at `53d6dbfe6bc999eac8d0a73900a6333a29eadc60`.

#### Critical source/live semantic conflict

Current `main` migration `database/migrations/20261110010000_add_business_supplier_classification.sql` says existing NULL values normalize to contractor (`false`), updates all NULLs to false, then sets the column DEFAULT false and NOT NULL. It also replaces/creates the SECURITY DEFINER update function, assigns it to `ghm_schema_owner`, pins its search_path, revokes PUBLIC EXECUTE and grants EXECUTE to `ghm_runtime`.

The live column comment has a materially different semantic contract: NULL means unresolved and must not be inferred to mean contractor. The live nullable/no-default definition and absence of the function show a partial pre-existing state that does not match the migration's completed state. The row-count/value inspection could not proceed because the audit identity lacks table SELECT.

**Disposition:** Do not execute `20261110010000`, populate a batch manifest containing it, change the live column comment, backfill NULLs, set NOT NULL/default, create the function, or alter privileges until the origin/ownership and intended meaning of the pre-existing column are established. In particular, blindly applying the migration would collapse unresolved values into contractor classifications and contradict the live column's explicit compatibility semantics. Do not grant SELECT to the audit login to work around this. Determine whether this column/comment came from an earlier Connect compatibility rollout or another approved schema change, then reconcile the migration source and product contract through a reviewed code change if needed.

The production planner remains `PLAN_ONLY_NOT_EXECUTABLE`; its pending allowlist is complete, but the committed production batch manifest remains empty. No production SQL, migration, role/grant, secret, environment, Render setting, deployment, or application data was changed.

**Next safe step:** inspect current-main history, related PRs, and Connect's supplier/contractor read/write contract to identify the provenance and intended semantics of the live nullable column. Keep migration execution blocked until the conflict is resolved.


### 2026-12-03 — Supplier classification source-history and Connect contract trace

A source-history and current Connect contract review followed the production catalog discovery. This was repository-only review; no production database access or mutation occurred.

#### Feature provenance and intended contract

- GHM PR #243, `feat(directory): add governed supplier classification for Connect Marketplace`, introduced the canonical Business `is_supplier` field and Marketplace supplier/contractor filtering.
- PR #243's documented intended semantics were: preserve existing non-NULL values and normalize NULL legacy values to contractor (`false`). It explicitly identified production-like compatibility review of pre-existing `is_supplier` data and migration behavior as an open merge gate. Its validation was disposable PostgreSQL CI, not production qualification.
- PR #243's own history records that the original SECURITY DEFINER update RPC accepted caller-supplied `p_account_id`, which allowed a shared `ghm_runtime` caller to spoof another active owner/admin. This was not accepted as the final security boundary.
- The supplier implementation was consolidated into GHM PR #272. The approved source design routes supplier writes through the signed-assertion Actor Gateway; direct runtime execution of the legacy supplier RPC is not the intended final route. PR #272 also records that production gateway deployment, DB role/schema grants, fresh backup and migration/cutover authorization were not completed by that source work.
- Current Connect `main` Marketplace reads use the GHM public Directory client and pass `businessType=suppliers|contractors`. Connect maps `isSupplier === true` to supplier and other values to its legacy false-shaped compatibility field. This reinforces that the meaning of a NULL value must be explicitly settled at the GHM API/data contract, not silently guessed in production.

#### What this does and does not establish

The PR history establishes the feature's intended product semantics and security evolution. It does **not** establish the provenance of the existing production column or its comment. PR #243 explicitly says no production database migration/data change was performed and leaves production compatibility review open. The observed live nullable column/comment therefore remains unexplained by the reviewed, approved source history. Do not assume it was created by PR #243, by Connect, or by a manual change without additional evidence.

#### Disposition and next investigation

- Keep migration `20261110010000_add_business_supplier_classification` out of every production batch.
- Do not convert NULL values to false, change the column comment, set NOT NULL/default, create the legacy RPC, or alter ACLs to force migration convergence.
- Do not merge or revive PR #243/#270 as independent paths; PR #272 is the consolidated historical integration, and current `main` migration/cutover source remains the authority to review.
- The next useful evidence is a pre-existing approved schema-change record, backup/catalog snapshot from before the column appeared, or an existing migration/DDL record outside the current 105-row ledger. If no such provenance exists, resolve the semantic contract through a reviewed migration/source change and product decision before production reconciliation. Do not grant SELECT to `ghm_audit_login` merely to inspect row values; use an already-approved read-only operator path only if row-level values become necessary.

No production SQL, data, role, grant, secret, environment, Render service, deployment, or application state was changed. The planner remains `PLAN_ONLY_NOT_EXECUTABLE`, and the production batch manifest remains empty.


### 2026-12-03 — Legacy supplier column provenance narrowed by PR #237

Further repository review found a material earlier provenance clue:

- GHM PR #237, **Draft: reconcile Business profile SQL compatibility contract**, records that its first disposable-PostgreSQL CI run exposed production-only legacy `category` and `is_supplier` columns that were absent from the canonical migration-built CI schema.
- PR #237 added conditional dynamic SQL to preserve the legacy `category` and `isSupplier` behavior only when those production-only columns exist. Its own qualification note says the conditional path still required a restored production-like clone test; the PR explicitly states it was not applied to a restored production clone or Render `ghm_db`.
- PR #237 was subsequently superseded by the compatibility migration `20261110265000_reconcile_business_profile_legacy_contract.sql`. That migration conditionally checks for the legacy `is_supplier` column before using it in the profile update function; it does not create, normalize, constrain, or change the comment/default/nullability of that legacy column.
- The current supplier feature migration `20261110010000_add_business_supplier_classification.sql` later assumes canonical ownership of the field and performs NULL-to-false backfill plus DEFAULT false / NOT NULL and a replacement comment. This is not safe to apply blindly to the pre-existing production-only legacy field.
- The production catalog comment currently says NULL means unresolved and must not be inferred as contractor. That exact comment's origin is still not identified in the reviewed source history.

#### Provenance conclusion

The field itself is confirmed to have existed as a production-only legacy column before the new supplier-classification feature migration. Its original DDL/change record and the source of its current compatibility comment remain unlocated. PR #237 is evidence of pre-existing production-only state, not evidence that PR #237 created the field or comment.

#### Disposition

Keep `20261110010000_add_business_supplier_classification` excluded from all production batches. Do not normalize NULLs, set NOT NULL/default, overwrite the live comment, create the legacy function, or change privileges. The compatibility migration `20261110265000` does not resolve the schema/data ownership conflict.

**Next evidence step:** inspect the already restored isolated recovery database `ghm_recovery_verify_20261202` (local PostgreSQL port 5433) using catalog-only read-only queries for `ghm.business.is_supplier`: existence, type, nullability, default, comment, and any related functions. Compare that restored snapshot with the live Render catalog result. Do not read business rows or alter the restored database. If the snapshot predates the supplier migration and carries the same comment/nullability, it establishes that the compatibility semantics were present in the recovery point as well; it still does not by itself identify the original author/change record.

No production SQL, data, role, grant, secret, Render setting, deployment, or application state was changed. The production planner remains `PLAN_ONLY_NOT_EXECUTABLE`; the batch manifest remains empty.


### 2026-12-03 — Recovery snapshot confirms legacy supplier compatibility state

The user ran a catalog-only inspection against the already restored isolated PostgreSQL database `ghm_recovery_verify_20261202` on local port 5433. The command set `default_transaction_read_only=on`, began `BEGIN READ ONLY`, inspected catalogs only, and rolled back.

Observed recovery snapshot state:

- Identity: `current_user=postgres`, `session_user=postgres`, database `ghm_recovery_verify_20261202`, `transaction_read_only=on`.
- `ghm.business.is_supplier` exists as nullable `boolean`, with no default.
- Its exact comment matches the live Render catalog: `Nullable compatibility filter for Connect supplier/contractor discovery. NULL means unresolved; do not infer contractor status.`
- No `ghm.update_business_supplier_classification` function exists in the recovery snapshot.
- Transaction ended with `ROLLBACK`; no database mutation occurred.

This independently confirms that the nullable/unresolved legacy field state was present in the 2026-12-02 recovery snapshot as well as the live production catalog inspection. It does not identify the original DDL author or timestamp, and it does not establish individual row values.

#### Current decision

Keep `20261110010000_add_business_supplier_classification` excluded from production batches. Do not backfill NULL to false, set NOT NULL/default, overwrite the live comment, create the function, or alter grants. The recovery snapshot is now a stable reference point for the pre-migration legacy schema semantics.

#### Next safe evidence step

On the isolated recovery database only, obtain aggregate counts of total businesses, `is_supplier IS TRUE`, `is_supplier IS FALSE`, and `is_supplier IS NULL`, within a read-only transaction. Do not output business identifiers or row-level records. This measures the impact of the proposed NULL-to-false backfill without granting the audit login access to production data. The aggregate is recovery-point evidence only and must not be represented as a current production count.

No production SQL, data, role, grant, secret, Render setting, deployment, or application state was changed. The planner remains `PLAN_ONLY_NOT_EXECUTABLE`; the production batch manifest remains empty.


### 2026-12-03 — Recovery aggregate confirms all legacy supplier values unresolved

The user ran the requested aggregate-only query on isolated recovery database `ghm_recovery_verify_20261202`, inside `BEGIN READ ONLY`, with `transaction_read_only=on`, followed by `ROLLBACK`.

Result for the recovery snapshot:

| Metric | Count |
|---|---:|
| Total businesses | 16 |
| `is_supplier IS TRUE` | 0 |
| `is_supplier IS FALSE` | 0 |
| `is_supplier IS NULL` | 16 |

Therefore the currently committed migration `20261110010000_add_business_supplier_classification.sql` would convert every one of the 16 recovery-snapshot businesses from unresolved to contractor via its `UPDATE ... WHERE is_supplier IS NULL SET is_supplier = false`, then enforce `NOT NULL`. There is no value-level evidence in the recovery snapshot supporting that reclassification. These are recovery-point counts, not a verified current-production count.

#### Additional source-contract inconsistency found

The later migration `20261110265000_reconcile_business_profile_legacy_contract.sql` explicitly accepts JSON `isSupplier: null` and writes SQL NULL to the legacy `ghm.business.is_supplier` column when the caller supplies it. It conditionally handles the column because it is production-only legacy state.

By contrast, `20261110010000_add_business_supplier_classification.sql` normalizes all NULLs to false, sets NOT NULL, and its dedicated classification function rejects `p_is_supplier IS NULL`. The two migrations therefore encode conflicting nullability/semantics for the same field. The live and recovery catalog comment agrees with the nullable/unresolved compatibility interpretation, not the forced boolean interpretation.

#### Disposition and next design review

Do not execute or batch `20261110010000`. Do not backfill the 16 unresolved recovery records, set NOT NULL, or change the comment. Do not use the aggregate as authorization to classify any business.

Before any source change, review the full supplier migration/cutover chain and current public Directory repository filters so that the final API contract deliberately handles unresolved NULL values. A plausible compatibility-safe design is to preserve NULL for existing legacy rows, use `DEFAULT false` only for newly created rows, and let an owner/administrator explicitly set true/false; however, that is a proposed design, not an approved change. It must be checked against all public filter semantics, gateway authorization, and fresh-schema CI before implementation. The dedicated classification operation may remain strict boolean if clearing to unresolved is intentionally handled only through the owner-managed profile contract; this distinction must be explicit and tested.

No production or recovery database data/schema/permission was changed. No migration was executed. The planner remains `PLAN_ONLY_NOT_EXECUTABLE` and the production batch manifest remains empty.


### 2026-12-03 — Preserve unresolved supplier classification pending owner verification

The owner explicitly approved preserving all 16 businesses in the 2026-12-02 recovery snapshot as unresolved and requiring the Business account owner/administrator to verify supplier versus contractor classification. This is a product/data decision: no automatic contractor inference from NULL is permitted.

#### Source correction on branch `fix/preserve-unresolved-supplier-classification-20261203`

- Updated pending migration `20261110010000_add_business_supplier_classification.sql` to add the column as nullable `boolean` with **no default**, no NULL-to-false backfill, and no `NOT NULL` constraint. Existing and new businesses remain NULL until an owner/administrator explicitly classifies them.
- Updated the column comment to define `TRUE=supplier`, `FALSE=contractor`, and `NULL=unresolved pending owner/administrator verification`.
- Kept the dedicated supplier classification operation strict boolean. An owner/administrator must explicitly choose true or false through the signed Actor Gateway; ordinary members and direct runtime SQL do not gain a write path.
- Updated authenticated Business Identity and public Business/Directory contracts to represent `isSupplier` as `boolean | null`, and updated PostgreSQL row mappers to preserve SQL NULL instead of silently mapping it to false.
- The Directory repository's existing exact predicate `b.is_supplier = $n` is intentionally unchanged. NULL records are therefore excluded from both supplier and contractor Marketplace filters until an owner/administrator classifies them.
- Extended the disposable PostgreSQL qualification so its newly inserted Business has no explicit classification and is asserted to remain NULL; it separately verifies explicit owner supplier/contractor changes, member denial, NULL rejection, and direct-runtime denial.
- Replaced migration contract tests to assert nullable/default semantics, null-preserving API mappings, exact supplier/contractor filter behavior, and the existing Actor Gateway authorization boundary.

#### Validation and rollout boundary

- These are source/test changes only on the feature branch. Exact-head GitHub Actions CI and review are still required.
- The migration remains pending and must not be placed in a production batch until its new exact checksum is reconciled through the approved planner flow.
- Do not execute the migration against Render or the recovery database, do not alter any of the 16 unresolved recovery records, and do not change roles, grants, secrets, Render settings or deployments as part of this PR.
- The recovery snapshot's aggregate (16 total, 16 NULL, zero true, zero false) is evidence for the 2026-12-02 recovery point only, not a current-production row count.
- Connect owner-facing classification selection is a coordinated application follow-up: expose the unresolved state to Business owners/admins, require an explicit supplier/contractor choice before directory submission, and retain the current free/early-access scope. Until that UI ships with this backend contract, unresolved businesses stay out of the supplier and contractor filtered lists.

No production or recovery data/schema was changed by this source work. The production batch manifest remains empty; the planner remains non-executable until separately reviewed migrations are selected.


### 2026-12-03 — Draft PR #320 opened for owner-verified supplier classification

- Draft review PR: https://github.com/zaidhqdev-sys/GHM/pull/320
- Branch: `fix/preserve-unresolved-supplier-classification-20261203`.
- The PR changes only the pending supplier migration, GHM supplier contracts/mappers, supplier migration contract test, disposable supplier qualification, and this handover.
- The branch was compared with main: 10 commits ahead, 0 behind at the initial PR head; nine files changed. PR #320 is draft and unmerged.
- Exact-head GitHub Actions was queried for initial head `9cc604cfda32fd8995380452070441e446fc15af`; no workflow run/status was returned at the time of this entry. Do not claim CI pass. A follow-up test-only commit simplifies a static boundary assertion; CI must qualify the final PR head.
- The Connect owner-facing explicit selection UI is not part of PR #320. It remains a separate coordinated change: owners/admins must see an unresolved state and explicitly choose supplier or contractor before directory submission. Until then, NULL rows remain excluded from both filtered lists.
- No PR merge, production migration, recovery DB mutation, production data change, permission change, Render/Vercel setting change or deployment occurred.


### 2026-12-03 — Final supplier decision: all businesses require explicit owner classification

The owner clarified that **new businesses must also remain unresolved until the account owner/administrator explicitly chooses a classification**. The earlier draft proposal to set `DEFAULT false` for new rows is superseded and is not the final design.

- Final `is_supplier` column contract: nullable boolean, with no default. `TRUE=supplier`, `FALSE=contractor`, `NULL=unresolved`.
- The pending migration adds the column as nullable with no default, performs no data backfill, and does not set NOT NULL. Existing and new businesses remain NULL until an explicit owner/administrator choice.
- The dedicated classification function remains strict boolean; it rejects NULL and checks active `owner`/`administrator` membership. Signed Actor Gateway remains the only application write path.
- Business Identity and public Directory contracts/mappers preserve NULL. Exact supplier and contractor filters exclude NULL.
- Disposable PostgreSQL qualification now verifies that a newly inserted business without an explicit classification returns `is_supplier IS NULL`; the same qualification verifies explicit owner supplier/contractor changes and denial of unauthorized/member/direct runtime writes.
- This supersedes the earlier branch-handover bullets that described `DEFAULT false` for new rows or a separate NULL fixture. The final migration has no default and the new-business fixture itself is unresolved.
- PR #320 remains draft/unmerged; CI must qualify the latest head. The production manifest remains empty. No production or recovery data/schema/permissions were changed.


### 2026-12-03 — GHM CI correction for unresolved supplier profile compatibility

- Exact-head CI run #5940 failed only in the pre-existing disposable Business Profile qualification script: two legacy-column assertions expected `is_supplier=false` after ordinary profile updates.
- Under the owner-approved three-state contract, the disposable fixture is inserted without a classification and must remain `NULL`; ordinary profile updates must preserve that unresolved value. Both stale assertions were changed to expect `NULL`.
- The separate supplier-classification qualification continues to test explicit owner/admin boolean changes through the signed Actor Gateway. This correction does not weaken authorization or alter the migration.
- Connect exact-head quality run #409 passed. GHM exact-head CI requires a new run after this correction; no pass is claimed yet.
- Production and recovery databases remain unchanged; no PR merged and no migration executed.


### 2026-12-03 — Supplier classification backend PR #320 merged

- PR #320 was squash-merged to `main` at merge commit `08217726a3adbc2cc429dad165ab6c16411b8b09` (source head `a0b577ba9a2d9ef5e3cbda32f8db71d0314cacd9`).
- Exact-head CI before merge passed: quality and web-quality. The merge contains the owner-approved three-state supplier classification contract: `TRUE=supplier`, `FALSE=contractor`, `NULL=unresolved`; no default, no backfill, no NOT NULL.
- The migration remains pending and has **not** been executed. The production batch manifest remains empty. Do not infer that merging source deploys the database migration or Actor Gateway cutover.
- Production database and the 16 unresolved recovery snapshot businesses remain unchanged. No Render settings, secrets, roles, grants, or deployment settings were changed.
- Coordinated Connect PR #76 is ready for review and its quality checks passed, but remains unmerged until the GHM API/Actor Gateway deployment and production migration/cutover are separately qualified. Do not merge/deploy Connect against an unavailable supplier classification endpoint.


### 2026-12-03 — Current supplier PR and deployment disposition

This entry supersedes earlier historical draft-status notes in this handover:

- GHM PR #320 is **merged** to main at `08217726a3adbc2cc429dad165ab6c16411b8b09`; exact-head quality and web-quality both passed in run #5944.
- The coordinated Connect PR #76 is **ready for review, unmerged**; exact-head quality passed in run #409. It remains intentionally unmerged because the GHM Actor Gateway migration/cutover and service deployment have not been completed and verified.
- The production migration batch manifest remains `[]`. The revised supplier migration is still pending. No Render database SQL has been executed.
- Render services `GHM-Internal-Runtime`, `ghm-actor-gateway`, and `ghm-auth-issuer` are configured with auto-deploy off. Their last known deployments do not include the supplier PR merge; GHM-Internal-Runtime's most recent listed deploy is a failed update from 2026-11-15, Actor Gateway's listed deployments are failed updates from 2026-11-20, and Auth Issuer's latest listed deploy failed on 2026-12-03.
- Therefore a source merge must not be represented as a live backend rollout. Do not merge Connect or claim production readiness until the approved contiguous migration/cutover plan is reconciled, the required GHM services are manually deployed and healthy, and the supplier endpoint is qualified end to end.
- Next action is to refresh the clean detached production-planner worktree to the fetched current `origin/main` (preserving all other worktrees), rerun the read-only production planner using `ghm_audit_login`, and review the exact pending migration chain. Do not populate the production batch manifest or execute SQL without separate review/authorization.


### 2026-12-03 — Refreshed production planner and migration-batch safety review

- Clean isolated planner worktree `C:\\GHM-production-planner-20261203` was advanced to current `origin/main` commit `b6a8aa85`; `npm ci` and TypeScript build passed. Worktree remained clean.
- Read-only production planner connected as `ghm_audit_login` to `ghm_db` over verified TLS, with transaction read-only on. Result: 150 source migrations; ledger 105 (95 current-source applied, 10 ledger-only); 55 pending; 24 canonical, 62 legacy-CRLF, 9 registered historical matches; zero checksum/name mismatches; retained history 10/10; complete 55/55 pending allowlist; Actor Gateway principal preflight passed. No SQL migrations executed. Verdict remains `PLAN_ONLY_NOT_EXECUTABLE` because manifest is empty.
- Supplier migration `20261110010000_add_business_supplier_classification` checksum on current main is `f93653f3d4a1781f35857e51bb3e03e2ba4854572f3c80dd919183f08839518f`. It preserves `TRUE=supplier`, `FALSE=contractor`, `NULL=unresolved`; no default, no backfill, no NOT NULL. The 16-business recovery snapshot had all 16 classifications NULL; owner decision is to keep them unresolved pending account-owner verification.
- Production catalog evidence still shows the pre-existing nullable `ghm.business.is_supplier` column, no default, no NOT NULL, no supplier classification function, and runtime table UPDATE privilege false. The audit login has no SELECT on `ghm.business`; no row data was accessed and no privileges were changed.
- Batch selector permits at most five migrations and requires exact contiguous prefixes. Supplier cutover `20261110260000` requires signed assertion replacement `20261111030000` in the same selected batch; given the current pending order, that dependency pair is positions 12–16. The production manifest remains empty.
- Source review identified a pre-production security/transaction review item: the supplier migration grants `EXECUTE` on its SECURITY DEFINER function to `ghm_runtime`, while the signed Actor Gateway cutover is later in the pending chain. The earlier capability-governance migration also grants runtime execution to caller-account-ID SECURITY DEFINER functions before its gateway cutover. Do not execute these earlier migrations until the complete contiguous sequence and exposure window are explicitly reviewed; do not bypass the batch selector.
- The migration runner opens an outer transaction, but individual migration files contain their own explicit `BEGIN`/`COMMIT` boundaries (including the first pending migrations). Therefore do not assume the selected five-migration batch is one atomic database transaction. This transaction behavior requires a focused runner qualification before production migration execution.
- No Render database changes, grants, role changes, service deployments, or Connect merges were made during this review. Connect PR #76 remains unmerged pending a live, qualified GHM endpoint.



### 2026-12-03 — Owner clarification: legacy Supabase businesses are not a GHM launch blocker

The owner clarified that the 16 businesses in the 2026-12-02 recovery snapshot originally registered while Connect was live on Supabase. Their supplier/contractor classification is not a prerequisite for GHM launch.

- Preserve their existing `is_supplier IS NULL` values during migration. Do not infer supplier or contractor status, backfill NULL, or require the 16 owners to classify before GHM goes live.
- Once Connect is live on GHM, each Business account owner/administrator can explicitly choose Supplier or Contractor in the owner-facing profile flow.
- Unresolved businesses may remain excluded from supplier/contractor-filtered Marketplace results until their owners verify the classification. This is expected product behavior, not a platform/database release blocker.
- New businesses also remain NULL until explicit owner/administrator choice, as implemented by merged GHM PR #320.
- The coordinated Connect owner UI in PR #76 remains necessary for the intended post-launch owner workflow, but the historical 16 unresolved rows do not block migration or GHM service startup.
- Keep separate technical release gates intact: the production migration runner's handling of transaction boundaries must be qualified/fixed; the selected contiguous migration batch and supplier security cutover sequence must be reviewed; required GHM services must be manually deployed and health/route qualified. Do not use the legacy NULL population as a reason to delay launch.
- Production batch manifest remains empty. No production SQL, row data, role, grant, secret, Render setting, or deployment was changed by this clarification.



### 2026-12-03 — Migration runner transaction-boundary review (source inspection)

A focused source review confirmed that the first five pending migrations (supplier classification, account onboarding progress, relationship/outcome read models, pending storage cleanup, and capability governance) each contain explicit outer SQL `BEGIN;` and `COMMIT;` statements.

The production runner in `src/db/migrate.ts` currently:
1. issues a separate outer `BEGIN` and advisory transaction lock;
2. sends each entire migration SQL file through `client.query(normalizeMigrationSqlForExecution(...))`;
3. inserts the corresponding ledger row in a subsequent query; and
4. issues one final outer `COMMIT`.

Because the migration SQL files themselves contain transaction-control statements, the explicit inner `COMMIT` can terminate the runner's outer transaction before the ledger insert. The runner must not be assumed to provide one atomic transaction across the selected batch, nor atomic SQL-plus-ledger recording per migration, until this is corrected and qualified against disposable PostgreSQL.

The existing `src/db/migration-runner-batch-contract.test.ts` only statically verifies batch selection ordering and ledger identity checks; it does not qualify transaction-boundary behavior. `src/db/migration-batches.ts` enforces a five-migration maximum and signed supplier/Business Profile cutover dependencies, but that does not solve the SQL transaction-boundary issue.

#### Required source fix and qualification

- Implement a safe, tested way to execute each migration and insert its ledger row in the same database transaction. Handle legacy migration files with explicit top-level transaction wrappers without stripping `BEGIN` tokens inside PL/pgSQL function bodies, comments, quoted strings, or dollar-quoted bodies.
- Preserve the migration advisory lock and exact contiguous reviewed batch selection. Explicitly define whether the batch is atomic as a whole or each migration is atomic individually; do not claim batch atomicity unless demonstrated.
- Add disposable PostgreSQL tests that prove: successful migration SQL and ledger insert commit together; a failure before ledger insert rolls back the migration's schema/data effects; an inner/legacy transaction wrapper cannot commit around the ledger write; and a multi-migration batch failure has the documented partial/whole-batch behavior.
- Keep supplier runtime revocation and signed assertion replacement paired by the existing batch dependency. Do not weaken grants or move the security cutover into a separate unsafe deployment window.
- No production migration, database, role, grant, Render service, secret, or deployment was changed during this source review.

#### Owner clarification remains in force

The 16 legacy businesses that registered while Connect was Supabase-backed are not a GHM launch blocker. Preserve their NULL classification through migration; owners/admins can choose Supplier or Contractor after GHM-backed Connect is live. No pre-launch classification action is required from those owners.



### 2026-12-03 — Correction: migration runner already strips outer transaction wrappers

A deeper source recheck supersedes the preceding preliminary warning that inner migration `COMMIT` statements can commit the runner's outer transaction.

Verified on current `main`:
- `src/db/migration-checksum.ts` exports `normalizeMigrationSqlForExecution`, which removes a leading UTF-8 BOM, strips only a leading outer `BEGIN;` and trailing outer `COMMIT;`, and leaves the migration body intact.
- `src/db/migrate.ts` executes the normalized migration SQL and inserts its ledger row before the runner's final `COMMIT`, all within the same transaction opened before the advisory transaction lock.
- `src/db/migration-checksum.test.ts` already tests that a top-level wrapper is stripped and that transaction keywords inside SQL string literals are not stripped.
- `src/db/migration-runner-batch-contract.test.ts` checks that production batch selection precedes SQL execution and that ledger identity is verified before selection.

Therefore the current runner's intended semantics are **one transaction for the selected batch**, not per-migration commits. A failure in a migration or its ledger insert should roll back the entire selected batch, provided the SQL has no other transaction-control statements that escape the leading/trailing wrapper convention. The earlier proposed per-migration transaction refactor is not justified by the inspected source and must not be implemented on the basis of that incorrect diagnosis.

Remaining qualification is narrower: run the existing TypeScript build and focused migration checksum/batch tests on the dedicated branch; inspect all SQL in the intended first batch for transaction-control statements outside the supported outer wrapper; and, if any such statements exist, qualify their behavior on disposable PostgreSQL before production authorization. Do not change production runner semantics without a demonstrated failing test.

The dedicated branch `fix/migration-runner-per-migration-transactions-20261203` was created for investigation but contains no source changes at this checkpoint. Do not merge it or open a PR unless a real defect is demonstrated.

Owner clarification remains unchanged: the 16 Supabase-era businesses stay NULL and do not block GHM launch; owners choose Supplier or Contractor after GHM-backed Connect is live. No production database, migration, role, grant, secret, Render service, or deployment was changed.



### 2026-12-03 — Confirmed transaction-wrapper bypass in first pending migration

The preceding conclusion that the existing leading/trailing wrapper normalizer safely covers the first pending migration was incomplete. Inspection of the exact SQL file and the normalizer found a concrete bypass:

- `database/migrations/20261110010000_add_business_supplier_classification.sql` begins with SQL comment lines before its top-level `BEGIN;` (BEGIN is line 4).
- `normalizeMigrationSqlForExecution` currently matches `BEGIN;` only after leading whitespace. It does not skip SQL line/block comments, so it leaves this migration's top-level `BEGIN;` in the SQL sent to node-postgres.
- The migration ends with a top-level `COMMIT;`. The normalizer strips that trailing wrapper, but the unstripped leading `BEGIN;` still starts a nested transaction boundary inside the runner's already-open transaction. PostgreSQL's explicit transaction command can therefore end/replace the runner's transaction boundary before the ledger insert, invalidating the assumed atomic SQL-plus-ledger behavior for this migration.
- The other first-five candidate files inspected start with `BEGIN;` at the first non-whitespace position and end with `COMMIT;`; the first supplier migration is the confirmed comment-prefixed exception in this inspected set.
- Existing tests cover plain leading `BEGIN;` and keywords in string literals, but not SQL comments preceding the wrapper. No build or runtime test is claimed from this remote source inspection.

Required next step: add a regression test for leading line comments and block comments before a wrapper; implement SQL-lexer-aware detection of the first and last top-level transaction-wrapper statements (respect nested block comments, quoted strings/identifiers, and dollar-quoted PL/pgSQL bodies); preserve checksum bytes; then run the actual build and focused tests in CI or a local checkout. Do not use a broad regex that can remove tokens from function bodies or comments. If the normalizer cannot safely classify a file, fail closed rather than execute uncertain transaction control.

This finding supersedes the immediately preceding statement that the first pending migration is already safely normalized. The production migration batch manifest remains empty, so no batch is authorized. Do not run production migrations or create/approve a batch until the fix and transaction behavior are tested. No production database or service was changed.



### 2026-12-03 — Comment-aware leading transaction-wrapper fix prepared on investigation branch

Following the confirmed comment-prefixed wrapper defect in the first pending supplier migration, a narrow source correction and regression tests were prepared on branch \`fix/migration-runner-per-migration-transactions-20261203\`.

- \`src/db/migration-checksum.ts\`: leading SQL trivia scanner now skips whitespace, line comments, and nested block comments before identifying the first SQL token. It removes a leading \`BEGIN;\` after that trivia, preserves the comments, strips the trailing outer \`COMMIT;\`, and leaves checksum calculation based on the original SQL.
- \`src/db/migration-checksum.test.ts\`: added regression cases for line comments and nested block comments before the wrapper.
- The first pending migration's source was rechecked: its leading comment header precedes \`BEGIN;\`; applying the corrected prefix handling removes the leading transaction wrapper and trailing commit in the local logic simulation.
- Branch source and test files were fetched back after writes. Branch is five commits ahead and two commits behind current \`main\` because handover corrections were added to main during this investigation; compare reports only the two intended source/test files changed. No PR has been opened.
- **Not yet qualified:** no TypeScript build, Node test execution, or disposable PostgreSQL transaction test has been run. The source-only simulation is not a substitute for those checks. In particular, review edge cases such as trailing comments after COMMIT, SQL escape-string literals, and wrapper syntax variants before considering the fix production-ready.
- Next validation: run \`npm run build\` and the focused compiled \`dist/db/migration-checksum.test.js\` test from a clean checkout of the branch, then add/run a disposable PostgreSQL test proving migration effects and ledger insertion share the intended transaction. Only after those pass should the branch be rebased/updated against current main and a PR be considered.
- The production batch manifest remains \`[]\`; no production SQL was executed. No production database, roles, grants, secrets, Render services, or deployments were changed.



### 2026-12-03 — Rebased migration-wrapper fix onto current main

The prior investigation branch had diverged because handover-only commits were added to \`main\` while the source correction was being prepared. To avoid merging stale history, a fresh branch \`fix/comment-aware-migration-wrapper-20261203\` was created directly from current \`main\`. Only the intended normalizer change and two regression tests were reapplied.

- Fresh branch created from current \`main\`; updated \`src/db/migration-checksum.ts\` and \`src/db/migration-checksum.test.ts\` on that branch.
- Normalizer change is limited to skipping leading whitespace, SQL line comments, and nested block comments before recognizing a leading \`BEGIN;\`; existing trailing \`COMMIT;\` stripping remains.
- Added regression tests for line-comment and nested block-comment headers.
- GitHub fetch-back is still required after this write checkpoint; no build, test, or PostgreSQL qualification is claimed yet.
- The earlier diverged branch \`fix/migration-runner-per-migration-transactions-20261203\` remains an investigation artifact and must not be merged. The fresh branch is the only candidate for further qualification.
- Next: fetch both changed files and compare the fresh branch with current \`main\`; then use repository CI (not a paid hosted runner) for build and focused tests if an existing workflow can be triggered safely. Do not add paid infrastructure or run production migrations.
- Production migration batch manifest remains \`[]\`; no production SQL, role, grant, secret, Render service, or deployment was changed.



### 2026-12-03 — Draft PR #321 opened for comment-aware migration wrapper fix

- Opened draft PR #321: \`fix(db): strip transaction wrapper after leading SQL comments\`, head \`fix/comment-aware-migration-wrapper-20261203\`, head SHA \`b7428e3ec9651b19f9f6a8c7a505d249af145820\`.
- PR contains exactly two files: \`src/db/migration-checksum.ts\` and \`src/db/migration-checksum.test.ts\`; 41 additions and 8 deletions.
- GitHub Actions checks \`quality\` and \`web-quality\` were in progress at last inspection; Cloudflare Pages preview deployment completed successfully. These statuses are not test pass evidence yet.
- PR remains draft. Do not merge until the actual build, focused tests, and disposable PostgreSQL transaction-boundary qualification pass. The source adjustment only handles leading comments; trailing-comment/wrapper variants still need explicit consideration.
- No production batch was authorized or executed; no production database, role, grant, secret, Render service, or deployment was changed.



### 2026-12-03 — PR #321 CI progress update

Latest observed GitHub Actions state for head \`b7428e3ec9651b19f9f6a8c7a505d249af145820\`:
- \`web-quality\`: success.
- Cloudflare Pages preview: success.
- \`quality\`: still in progress at last poll; not a completed green result.
- Within \`quality\`, completed successfully: Node build; all repository migrations applied to disposable PostgreSQL; isolated Auth Issuer principal qualification; isolated Actor Gateway principal qualification; Actor Gateway local Workers runtime smoke test; Argon2id WASM/native PHC interoperability; provider attestation provisioning; storage dual-proof transitions; and legacy storage metadata grant revocation/rollback.
- The job was currently executing signed Connect Business provisioning, membership isolation, and rollback qualification. The overall test suite and remaining later steps had not yet been reached at last inspection.
- A workflow job log download attempt returned a storage 404, so no log-derived claims are made.
- PR #321 remains draft and must remain unmerged until \`quality\` finishes successfully and the focused wrapper tests are confirmed to have run. Disposable PostgreSQL migration application is useful integration evidence but is not a substitute for checking the specific new regression tests and the transaction-boundary assertion.
- No production batch, production SQL, role, grant, secret, Render service, or deployment was changed.



### 2026-12-03 — Clean follow-up branch for comment-prefixed wrapper correction

To avoid carrying the earlier investigation branch's divergent handover-only commits, the correction was reapplied cleanly on a new branch created directly from current \`main\`:

- Branch: \`fix/comment-prefixed-migration-wrapper-20261203\`
- \`src/db/migration-checksum.ts\`: leading trivia scanner skips whitespace, SQL line comments, and nested block comments before detecting/removing a leading \`BEGIN;\`; trailing outer \`COMMIT;\` remains stripped. Original SQL is still used for checksums.
- \`src/db/migration-checksum.test.ts\`: two tests added for line-comment and nested block-comment headers.
- Both changed files were fetched back from this branch and verified. Latest test-file commit: \`353289b515b0ae7f4ee6326b67cd7d9f5d51a0f8\`.
- No GitHub Actions run was found for that commit. No CI was triggered manually because this is a private repository and Actions usage is a constrained cost; no local checkout/build runner is available in this connector-only step. Therefore build/test status remains **unverified**, not passed.
- The previous investigation branch \`fix/migration-runner-per-migration-transactions-20261203\` remains unmerged and should be considered superseded by this clean branch; no PR opened.
- Before merge: run \`npm ci\`, \`npm run build\`, and \`node --test dist/db/migration-checksum.test.js\` in a local checkout; then qualify transaction + ledger atomicity on disposable PostgreSQL. Check trailing-comment wrapper syntax and verify actual normalized output from the exact first pending supplier migration.
- Production batch manifest remains empty. No production SQL, database state, permissions, secrets, Render service, or deployment was changed.



### 2026-12-03 — Exact first-migration wrapper and local validation handoff

Re-fetched the clean branch source and exact first pending migration after the prior handover entry:

- \`database/migrations/20261110010000_add_business_supplier_classification.sql\` is confirmed to have three leading SQL comment lines, a blank line, then \`BEGIN;\`; it ends with a standalone \`COMMIT;\` followed by a newline.
- The branch normalizer's leading-trivia scanner skips the line-comment header, detects the wrapper, and the trailing wrapper expression matches this file's final \`COMMIT;\`. No SQL body is intended to be removed.
- Branch comparison against \`main\`: exactly two source/test files changed; branch is two commits ahead and one behind because the handover itself advanced on main. No unrelated code changes are in the branch diff.
- The branch has no build/test result yet. The remaining validation must be run in a separate local worktree, not the user's existing possibly dirty \`C:\\GHM-main\` worktree. Suggested isolated worktree: \`C:\\GHM-comment-wrapper-20261203\`.
- Safe local validation sequence: inspect \`git status --short --branch\` and \`git worktree list\` in \`C:\\GHM-main\`; fetch the named branch; add the isolated worktree only if that path does not already exist; run \`npm ci\`, \`npm run build\`, and \`node --test dist/db/migration-checksum.test.js\`. Do not run \`npm run migrate\`, \`npm run plan:migrations:production\`, or any production DB command for this code-only qualification.
- If tests pass, next add a disposable PostgreSQL integration test for atomic migration effects + ledger insert, then update branch against current main and open a PR. Until those are complete, no production authorization.
- No production database, migration, role, grant, secret, Render service, or deployment was changed.



### 2026-12-03 — Local validation preflight received; dirty worktrees preserved

User supplied the PowerShell preflight from \`C:\\GHM-main\`:

- \`C:\\GHM-main\` is on \`feat/actor-gateway-production-migration-batches\`, behind \`origin\` by 6, with numerous staged, unstaged, and untracked changes, including Actor Gateway migration/cutover work, package files, tests, scripts, a backup artifact, and other files.
- Other existing worktrees are present, including \`C:\\GHM-pr296-reconcile\` on \`main\` and \`C:\\GHM-production-planner-20261203\`; none are to be altered for this validation.
- Dedicated path \`C:\\GHM-comment-wrapper-20261203\` does not exist and is available.
- Do not stash, reset, clean, switch, pull, or otherwise modify \`C:\\GHM-main\` or the other existing worktrees. Create a detached validation worktree at the available path from the fetched clean wrapper-fix branch.
- Next local-only actions: fetch the exact branch, add detached worktree, confirm branch and clean status, run \`npm ci\`, \`npm run build\`, and \`node --test dist/db/migration-checksum.test.js\`. Stop on first failure and report exact output. No migration runner, planner, production DB connection, or deployment commands.
- No repository-local worktree or user file was modified by the preflight; this handover note records the preservation boundary.



### 2026-12-03 — Isolated local validation worktree created

User ran the approved PowerShell sequence successfully:

- Fetched \`origin/fix/comment-prefixed-migration-wrapper-20261203\`.
- Created \`C:\\GHM-comment-wrapper-20261203\` as a detached worktree at commit \`353289b5\`.
- Verified clean status (\`## HEAD (no branch)\`), expected source scanner \`findFirstSqlToken\`, and both new comment-prefixed wrapper tests.
- Existing dirty \`C:\\GHM-main\` and all other worktrees were left untouched.
- Next step is to run \`npm ci\`, \`npm run build\`, then \`node --test dist/db/migration-checksum.test.js\` from the isolated worktree only. Stop on first failure. Do not run migrations/planner/production DB commands.
- No source changes, production database operations, or deployments occurred during worktree creation.



### 2026-12-03 — Comment-prefixed wrapper fix passes build and focused tests

User ran validation in the isolated clean worktree \`C:\\GHM-comment-wrapper-20261203\` at commit \`353289b5\`:

- \`npm ci\`: passed; 167 packages installed. npm reported 3 high-severity audit findings and an \`argon2@0.41.1\` install-script approval warning. No \`npm audit fix\` or install-script approval was run.
- \`npm run build\`: passed (\`tsc\`).
- \`node --test dist/db/migration-checksum.test.js\`: 17 tests passed, 0 failed, including both new leading line-comment and nested block-comment wrapper regressions.
- Final git status remained clean (\`## HEAD (no branch)\`).
- This establishes build and unit-test qualification for the current code snapshot only. It does not yet establish database-level atomicity between migration effects and ledger insertion.
- Next: inspect available existing disposable-PostgreSQL qualification harnesses and run a transaction/ledger rollback proof against a disposable local database only. Do not use Render production, recovery, or audit databases. If no safe disposable database is available, request a local isolated PostgreSQL test target and do not infer atomicity.
- No migration execution against production, no production schema/permission changes, no Render deployments, and no dependency remediation were performed.


### 2026-12-03 — Disposable PostgreSQL 18 transaction/ledger qualification

User created a new isolated local database `ghm_runner_qualification_20261203` on PostgreSQL 18.6 at `127.0.0.1:5433`, authenticated as local `postgres`. The database was verified writable and initially contained zero user tables. The existing recovery database `ghm_recovery_verify_20261202` and all other pre-existing databases were left untouched.

A temporary Node.js qualification harness was run against only the new database. It imported the compiled branch normalizer from `dist/db/migration-checksum.js` and exercised the same outer transaction/advisory-lock/normalized-migration/ledger-write ordering used by the runner. Results supplied by the user:

- Comment-prefixed migration wrapper: passed; migration schema effect and ledger row committed together.
- Forced duplicate ledger insert: failed as intended; the migration's preceding DDL was rolled back.
- Two-migration batch with deliberate failure in the second migration: failed as intended; both migrations' schema effects and ledger rows were absent after rollback.
- Final result: `ALL THREE TRANSACTION CHECKS PASSED`.
- Temporary qualification script was removed. No repository source files were modified by the test.

**Qualification boundary:** this proves PostgreSQL 18 transaction behavior for the tested normalized SQL and transaction sequence. It is not an invocation of the full production `src/db/migrate.ts` runner, does not qualify every migration in the proposed production batch, and does not authorize production execution. The comment-aware normalizer's focused 17-test suite and TypeScript build were separately reported passing in the clean local worktree at `353289b5`.

Next safe work: inspect the exact full diff and current CI state for PR #321 / branch `fix/comment-prefixed-migration-wrapper-20261203`; confirm the source change and focused tests are the intended ones; then add a reproducible repository-owned PostgreSQL qualification test or harness that directly exercises the production runner path (with safe local/disposable target guards). Keep the production batch manifest empty and do not run Render migrations until the actual runner path and the exact first batch migration chain are qualified and reviewed.

No production SQL or migration was executed. No production database, role, grant, credential, secret, Render service, deployment, or existing local database was changed.


### 2026-12-03 — PostgreSQL 18 transaction/ledger qualification completed

The owner ran the disposable qualification against the newly created local database `ghm_runner_qualification_20261203` on PostgreSQL 18.6 at `127.0.0.1:5433`. The test authenticated as local `postgres`, verified the expected database identity and writable mode, and did not connect to Render or any existing local database.

The temporary Node.js harness imported the compiled `normalizeMigrationSqlForExecution` from the isolated wrapper-fix worktree and exercised the runner's outer transaction, advisory transaction lock, normalized migration SQL, and ledger-write ordering:

- Comment-prefixed transaction wrapper: passed; the schema effect and ledger row committed together.
- Forced duplicate ledger insert: failed as intended; the migration DDL was rolled back.
- Two-migration test batch with a deliberate failure in migration two: passed; schema effects and ledger rows from both test migrations were rolled back.
- Final result supplied by the owner: `ALL THREE TRANSACTION CHECKS PASSED`.
- The temporary qualification script was removed; repository source files were not changed by the test.

The exact first five production-pending migrations were also rechecked on current `main`. All five have standalone top-level `BEGIN;` and trailing `COMMIT;` wrappers. The first supplier-classification migration has three leading SQL line comments before `BEGIN;`; the other four begin with `BEGIN;` on their first line. No other first-five transaction-wrapper placement was identified in this inspection.

**Qualification boundary:** the PostgreSQL test exercises the real compiled normalizer and PostgreSQL transaction mechanics using the same outer transaction/advisory-lock/normalized-SQL/ledger ordering as the runner. It does not invoke the full `src/db/migrate.ts` entry point, does not use the real `ghm_migrator`/`ghm_schema_owner` identities or GHM ledger, and does not qualify the semantic/security behavior of the five real migrations. It must not be described as an end-to-end production runner test or as authorization to execute migrations.

PR #321 remains open and draft at head `b7428e3ec9651b19f9f6a8c7a505d249af145820`; it has the two intended source/test files. The local isolated worktree build and focused test run at `353289b5` passed earlier (TypeScript build; 17 focused tests). Keep the PR draft pending a reproducible repository-owned qualification that exercises the actual runner path safely, plus final review of the exact proposed migration batch and its security cutover ordering. Do not merge or execute production migrations on the strength of the harness alone.

The local qualification database `ghm_runner_qualification_20261203` is intentionally left in place; do not drop it or modify the pre-existing `ghm_recovery_verify_20261202`, `ghm_restore_20261116`, or `ghm_payfast_qualification` databases. The production batch manifest remains empty. No production SQL, database, role, grant, secret, Render service, or deployment was changed.


### 2026-12-03 — PR #321 actual compiled-runner qualification and merge (supersedes earlier qualification boundary above)

The earlier same-day notes correctly described the initial normalizer-only/transaction-harness evidence at that point in time. They are superseded by the completed actual-runner qualification below; retain them as chronological history, not as the current status.

- PR #321, `fix(db): strip transaction wrapper after leading SQL comments`, was merged to `main` after all final-head checks passed.
- Squash merge commit: `50e86338cf5600fe686f59b91d55f0e19ffe0432`.
- GitHub final-head checks on `3d5ac79a9840f7ce67fcea99f89ea78df79cf5f9`: `quality` PASS, `web-quality` PASS, Cloudflare Pages PASS.
- Post-merge GitHub verification: PR #321 is closed/merged and `main` resolves to the merge commit.
- The full compiled entry point `dist/db/migrate.js` was invoked against the disposable local PostgreSQL 18.6 database `ghm_runner_qualification_20261203` using the local `ghm_migrator` / `ghm_schema_owner` role model. This is stronger than the earlier normalizer-only harness and does exercise the actual runner.
- Actual runner success path: bootstrap plus a migration with three leading SQL comments before `BEGIN;`; both ledger entries/checksums and the fixture row were verified.
- Actual runner ledger-insert rejection path: failed as intended; migration-created table, trigger function, trigger and ledger row were absent after rollback.
- Actual runner multi-migration failure path: failed as intended; earlier and failing migration DDL and new ledger entries were rolled back. Two baseline ledger rows remained.
- All three actual-runner assertions passed. The detailed evidence and exact boundaries are recorded in `docs/06_Implementation/HANDOVER_2026-12-03_MIGRATION_WRAPPER_QUALIFICATION.md`.

**Current boundary:** this qualifies the runner's transaction/wrapper/ledger atomicity behavior on a disposable local database. It does not qualify the semantics/security of the first five real production migrations, does not verify current production migration ledger state, and does not authorize production execution. `config/production-migration-batches.json` remains `[]`. The local qualification database is intentionally retained; do not drop it. No Render/production database, role, grant, secret, service, deployment or data was changed.

**Next action:** continue with a read-only, exact migration-batch reconciliation against the current mainline and authoritative production ledger evidence. Resolve the existing Auth Issuer/runtime ACL prerequisite and backup/restore gates before proposing any batch. Do not execute production migrations or populate the manifest without separate explicit authorization.
