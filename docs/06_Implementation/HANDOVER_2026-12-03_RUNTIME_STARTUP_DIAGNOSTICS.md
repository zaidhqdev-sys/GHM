# Runtime startup stage diagnostics handover — 2026-12-03

## Purpose

Provide safe evidence for the GHM Internal Runtime's pre-listen startup failure without exposing database secrets or weakening the runtime principal guard.

## Branch and PR

- Branch: `diagnostic/runtime-startup-stage-logging-20261203`
- PR: #323 — https://github.com/zaidhqdev-sys/GHM/pull/323
- Base: `main`, checkpoint `a3872ccd0db8dd75b756d716e70fa2139994b4db`
- Current PR head at handover: `c6d320b23a3abb67e07ee784050a89ef123a8ca5`
- Files changed: `src/server.ts`, `src/db/runtime-startup-acl-contract.test.ts`

## Change

The Resource API now maintains a fixed startup stage label:
- `module_initialization`
- `database_identity_query`
- `database_identity_assertion`
- `function_privilege_query`
- `function_privilege_assertion`
- `http_listen`

Startup failures log the current fixed stage and the existing safe error name/optional code. Successful identity, function privilege, and listen stages log fixed stage labels. No identity values, query results, SQL, connection strings, credentials, raw error messages, or stack traces are emitted. The identity/ACL predicates and startup order are unchanged.

A source contract test checks stage coverage and rejects unsafe logging patterns.

## Validation status

- Source and test contents re-fetched from the PR branch and inspected.
- PR opened as draft.
- Exact-head GitHub Actions workflow-run lookup for the current head returned no runs at inspection time. CI is therefore **not yet verified**; do not treat the contract test as executed.
- No local build/test was run in this repository session.

## Deployment / production safety

No Render deployment, restart, environment change, database change, grant/role change, migration, or manifest update was performed. Do not merge or deploy until exact-head CI passes and the diff is reviewed. If approved and deployed, inspect only the fixed `startup_failed.stage` plus safe error name/code. Use that result to target the actual failing startup phase; do not weaken the principal assertion or alter production grants speculatively.

PR #322 remains independent and unmerged; the production migration batch manifest remains `[]`.
