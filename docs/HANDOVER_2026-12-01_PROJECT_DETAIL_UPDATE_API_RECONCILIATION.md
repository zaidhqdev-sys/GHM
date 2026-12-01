# Project detail/update API branch reconciliation — 2026-12-01

## Scope and source state

Reviewed the retained `feat/project-detail-update-api` branch after fetching current remote refs from the existing clean audit worktree `C:\\GHM-checksum-validation`. The local branch ref was stale at `b6877b28bf532873a150632c46445400489d632d`; the fetched remote branch is `79c91db9139a1446bdd9bd5bc76c8c5e3fa3ff56`.

The remote branch is based on current main at `b3ef6481f51367ff2a34eb9b28952733d6774632`. Its current diff against main contains only:
- `src/http/app.test.ts`
- `src/http/project-list-router.test.ts`

The diff is 159 insertions and no deletions. There are no differences in the Project route implementation, database migrations, runtime privilege model, or capability-governance qualification files. The Project detail and update handlers are already present on main.

## PR #299 disposition

PR #299 (`test(project): cover authenticated detail and update routes`) is closed and unmerged. Its exact head is `79c91db9139a1446bdd9bd5bc76c8c5e3fa3ff56`; GitHub records it as closed at 2026-12-01 05:54:21 UTC, with `merged=false`.

The PR description records that exact-head quality run #5818 failed because three added tests asserted that business and administrator roles must be denied Project create/detail/update operations. That expectation conflicts with current main's authorization matrix, which grants all three account roles the `project` resource; the handlers enforce account-scoped ownership through the Project service. In particular, tests that mock an owned Project for those roles cannot validly expect blanket 403 responses.

The branch also contains positive customer detail/update tests and a not-found test, but current main's existing Project route implementation and supported customer-flow tests are already in place. No demonstrated missing implementation or required test change remains from this branch.

## Decision

- Do not merge, rebase, cherry-pick, or revive PR #299.
- Do not add a blanket customer-only role restriction without a separate product/authorization decision.
- Preserve the local and remote historical branch and its qualification evidence. This record does not authorize branch or worktree deletion.
- No source, migration, production database, ACL, secret, deployment, service setting, or payment configuration was changed.
- The local untracked `npm-audit-fix-dry-run.json` in `C:\\GHM-checksum-validation` was preserved.

## Follow-on

Continue the existing retained-branch reconciliation sequence. Keep `C:\\GHM-main` and all active/dirty/audit worktrees untouched. Any future Project API authorization change requires an explicit product/authorization decision and its own focused qualification.
