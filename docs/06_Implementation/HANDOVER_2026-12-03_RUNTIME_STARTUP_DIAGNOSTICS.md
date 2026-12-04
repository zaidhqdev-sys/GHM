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


## Exact-head CI and PR state refresh — 2026-12-03 20:49Z

Rechecked PR #323 directly:
- PR remains open, draft, unmerged; base `main`; current head `8133f8edd6c7d4b8942fa639631904b371580999`.
- Exact-head workflow run #5980 (`47197155470`) completed successfully.
- Both `quality` and `web-quality` jobs completed successfully. The quality job includes the repository test suite; web-quality completed its build, tests, and dependency/security checks.
- The source diff was reviewed: only fixed stage labels and existing safe error metadata are added; identity and ACL predicates/order remain unchanged. The contract test checks stage presence and rejects obvious raw error/connection-string logging patterns.
- The previous handover's statement that exact-head CI was not yet verified referred to the earlier head `c6d320b...` and is superseded by this update.

The PR remains draft pending review and explicit approval for a controlled diagnostic deployment. No merge, Render deploy/restart, environment change, database change, role/grant change, or migration execution occurred. PR #322 remains separate and unmerged; production migration batch manifest remains `[]`.


## Controlled Render diagnostic deployment result — 2026-12-03 20:54Z

The user manually deployed exact commit `8133f8edd6c7d4b8942fa639631904b371580999` to the existing `GHM-Internal-Runtime` Render service (`srv-damupsek1f9s73eq8kkg`). Render deployment `dep-dc8tdq2vcj2c7394pi3g` ended `update_failed` at 20:54:41Z. The build itself succeeded (TypeScript build completed and Render reported “Build successful”).

The process failed during application construction in `src/http/app.ts` because production storage configuration is present while `GHM_ACTOR_GATEWAY_URL` is absent:
`GHM_ACTOR_GATEWAY_URL is required when production storage is enabled`.
The source guard is at `src/http/app.ts` around lines 430–431: `config.isProduction && config.storage && !config.actorGatewayUrl`. This is an application configuration prerequisite, not a database identity or function-privilege assertion failure. No database check result was obtained from this failed process.

Render subsequently logged a restarted instance reaching “GHM Core Engine listening on port 10000” at 20:54:59Z, but the deployment record remains `update_failed`; do not treat that log line as proof the failed deployment recovered or passed the configured health check.

The existing Actor Gateway service is `https://ghm-actor-gateway.onrender.com` (`srv-dc09scl9el5s73fdgj1g`), but its latest recorded deployment (20 Nov 2026) is `update_failed`; all four recorded attempts are failed. Therefore do not set `GHM_ACTOR_GATEWAY_URL` merely to silence the startup guard: the dependency is not yet verified healthy. Do not change Runtime environment variables or weaken/remove the production storage guard. Next work is to establish the Actor Gateway's own startup failure and deployment readiness, then configure the Runtime URL only when the gateway is operational and its required contract/authentication is confirmed.

No environment variable, database, role, grant, migration, manifest, or service configuration was changed in this investigation. PR #323 remains open, draft, and unmerged; the production migration batch manifest remains `[]`.
