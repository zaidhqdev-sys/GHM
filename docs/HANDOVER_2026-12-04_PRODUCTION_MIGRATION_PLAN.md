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
