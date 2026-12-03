# GHM Handover — 2026-12-03 Pending Migration Runtime RPC Grant Remediation

## Scope and boundary

This is a source-only security remediation proposal for three pending migrations in the strict contiguous production migration queue. It removes direct execution grants to the shared `ghm_runtime` principal from legacy SECURITY DEFINER write RPCs whose application write paths are already routed through the isolated Actor Gateway.

- Repository: `zaidhqdev-sys/GHM`
- Branch: `fix/pending-migration-runtime-rpc-grants`
- Base: current `main` at branch creation
- Status: implementation committed; CI has exposed and corrected multiple stale runtime ACL expectations; latest failure is in the broader storage persistence qualification, now corrected; exact-head rerun pending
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

The latest exact-head CI run (commit 0563711) passed the isolated Actor Gateway principal qualification and the dedicated storage metadata grant-revocation/rollback qualification, but failed later in `scripts/qualify-storage-persistence.mjs`. That broader fixture-backed test still required runtime EXECUTE on `storage_mark_deletion_pending(bigint)` and attempted direct runtime deletion transitions. The script now asserts that this function is not executable by `ghm_runtime`, expects direct calls to fail with insufficient privilege, and verifies that the object remains available rather than falsely claiming to have qualified deletion completion. The signed Actor Gateway/provider dual-proof workflow qualification remains the positive path for deletion-request and provider-completion behavior. Commit `be28534` contains this test correction; exact-head CI is required to validate it.

The first PR CI run exposed an expected integration gap: the exact runtime SECURITY DEFINER EXECUTE allowlist still modeled the legacy capability and storage functions as present before their later manual cutovers. The isolated Actor Gateway principal qualification therefore failed before later qualification steps could run. The web-quality job passed.

The branch now removes the four no-longer-runtime-executable signatures from the reviewed pre-cutover runtime baseline, removes the capability-governance group from the manual-cutover stage model, and removes the deletion-pending function from the later storage metadata cutover group. This keeps the staged runtime allowlist aligned with the new initial-migration ACLs rather than treating these already-revoked functions as future revocations. The corresponding 10-group / 1,024-stage model and tests have been updated. Exact-head CI must confirm this reconciliation.

## Tests changed

The existing migration contract tests now assert that the three legacy RPC sets are explicitly revoked from `ghm_runtime` and that no replacement direct runtime EXECUTE grants are present:

- `src/db/business-supplier-classification-migration-contract.test.ts`
- `src/db/storage-pending-cleanup-migration-contract.test.ts`
- `src/db/capability-governance-migration-contract.test.ts`
- `src/db/runtime-database-privileges.ts`
- `src/db/runtime-database-privileges.test.ts`

The initial exact-head CI run failed at the Actor Gateway principal qualification because the runtime allowlist still expected the removed signatures. The allowlist and stage tests have since been corrected; the rerun is pending. The full test suite and disposable PostgreSQL migration qualification remain outstanding until exact-head CI confirms them.

## Migration and production implications

These are pending source migrations, not migrations recorded as applied in the last read-only production snapshot. Editing them changes their source checksums. Before any production batch can be considered:

1. Refresh the read-only production ledger and ACL evidence against the then-current main.
2. Recompute the complete pending migration checksum/allowlist plan from the revised source.
3. Confirm the revised first five remain the exact contiguous prefix and satisfy the planner's maximum-five selector.
4. Re-review all security dependencies and the exposure window, including later signed cutovers.
5. Keep the batch manifest empty until a separately reviewed and explicitly approved batch and fresh restore-verified backup/rollback evidence exist.

The previously recorded production plan was non-executable and showed no authorized batch. That snapshot must not be represented as refreshed by this source change.

## Explicit non-actions

- No production migration or SQL was executed.
- No production grants, roles, memberships, schema, or data were changed.
- No manifest entries were added.
- No changes were made directly to `main`.
- No Render service or product routing was changed.
- No claim is made that the full test suite or disposable PostgreSQL semantic qualification has passed for this branch.

## Next step

Review the PR and require exact-head CI. If checks pass, perform focused disposable-PostgreSQL qualification of the first-five migration batch using the revised checksums, then update the production read-only planner evidence before any batch selection discussion.
