# GHM Current State â€” Authoritative Documentation Reconciliation

**Status:** CURRENT / AUTHORITATIVE DOCUMENTATION INDEX â€” mainline verified through merge commit `193668598084200a61eb0a55427e2749d4b69d7a` (PR #296, 2026-12-01). Historical status sections below are retained as provenance; later dated reconciliation entries supersede earlier status claims.
**Repository authority:** consolidated `main`
**Reconciliation history:** the PR #125 baseline (`01bd40dabe0b0f02bb30d2f78267a0414d3d8356`) was followed by PR #126 (`aef8ecdeee241d31827f6fc42730f9a61f1ddea4`), PR #127 (`6afb428d452012d9860ca50c2b0066f0768b184c`), PR #128 (`671c41be0b2446dd5c56c709c4aa3cb2e15e7d81`), PR #129 (`9af7901b0baecbdc4b307f3a0a93e1643f006ca6`), and PR #130 (`14c805cfd749ed50493523972fdd0a7c359bbfce`), all merged on 2026-10-13. These SHAs identify historical reconciliation milestones, not live pointers to deployed Render code or database state. The earlier `1f2b10d0850095311614c5b5f9531eb8b7cce860` checksum-normalization commit is historical provenance. PR #130 subsequently merged into `main` as `14c805cfd749ed50493523972fdd0a7c359bbfce`; pre-merge checkpoint language retained below is historical only.

## Authentication Issuer / Actor Gateway integration status â€” 2026-11-12

The isolated Authentication Issuer implementation is being developed on the dependent branch `construction/auth-issuer-isolation-20261112`, stacked directly on `integration/capability-gateway-qualification-20261110` (PR #272). It is not mainline, deployed, or production-enabled. PR #272 remains open and unmerged; do not merge it independently underneath the dependent issuer branch.

The issuer database boundary is designed around an exact ten-function issuer allow-list, zero direct GHM table/view/sequence privileges, schema USAGE without CREATE, safe schema-owner future-function defaults, and a separately verified **two-function** Resource API auth-function allow-list (`auth_lookup_external_identity` and `auth_lookup_business_external_mapping`). Connect Business creation/mapping now runs through the signed `business.connect.provision` Actor Gateway operation introduced by migration `20261112080000_signed_connect_business_provisioning_gateway.sql`; direct runtime/application execution of `auth_link_business_external_mapping` is revoked. The manual issuer cutover and database-only rollback remain disposable-PostgreSQL-only. The latest dependent branch head must pass its own exact-head CI before this updated qualification is considered complete. The rollback does not restore binaries, signing keys, token pepper, secrets, routing, or deployments.

Latest startup ACL regression checkpoint: head `8c6502a9faf8e31e66ca3afd07eb262c97f74d5c` failed the final issuer lifecycle qualification because the verifier counted trigger-returning functions as ordinary callable functions. The diagnostic showed the expected ten issuer functions and fourteen trigger functions; schema, relation, default ACL, and Resource API runtime checks were otherwise correct. The query now excludes trigger-returning functions and a source-contract regression protects that distinction. Fix commits are `c2ddd18d793b61fe20a017f26bfade8cdb0394a1` and `fe3b765e2e265817655359c9fd96977a3dca9179`; the handover-only follow-up is tracked in the current branch. Exact-head CI for the corrected head is pending and must be checked before any qualification claim.

Recovery-token delivery remains unavailable: generic password-recovery and QuoteFlow migration-reset request routes return 503 until an approved delivery adapter exists. Do not add a paid provider without approval. Connect and QuoteFlow issuer-origin work remains on dependent, unmerged product branches; Connect encoded-path proxy bypass tests passed on its documented head, and QuoteFlow Gate A remains explicitly disabled by default. Neither product branch is deployed or cut over.

Production issuer deployment/cutover remains blocked by the Render PostgreSQL role/ownership resolution, a fresh independently verified production backup (the last known backup is 4 November 2026), reviewed role/network/TLS topology, recovery delivery decision, exact-head qualification, and separately approved deployment/routing/cutover/rollback sequencing. No production database, credentials, secrets, service, deployment, or product routing was changed by this construction work. No paid infrastructure was introduced.

## Current execution checkpoint — 2026-12-03 (supersedes earlier dated status below)

**Verified main:** `43f965427c7990588630c379db3f4b26ba613766` at the time this entry was written. This is a documentation-only reconciliation after PR #321.

### Recently merged work

- **PR #321** comment-aware migration transaction-wrapper normalization merged as `50e86338cf5600fe686f59b91d55f0e19ffe0432`. Final exact-head `quality`, `web-quality`, and Cloudflare Pages checks passed. The actual compiled `dist/db/migrate.js` was qualified on disposable local PostgreSQL 18.6 for comment-prefixed success, ledger-insert rollback, and whole-batch rollback. Full evidence: [migration wrapper qualification handover](06_Implementation/HANDOVER_2026-12-03_MIGRATION_WRAPPER_QUALIFICATION.md).
- **PR #320** preserves supplier classification as three-state TRUE/FALSE/NULL; all 16 Supabase-era businesses in the recovery snapshot remain unresolved NULL, and new businesses also remain NULL until explicit owner/admin choice. No backfill or contractor inference. The legacy 16 rows are not a GHM go-live blocker. Connect owner UI is a post-launch workflow requirement, not a database/startup gate.
- **PR #319** enforces the five-migration production batch ceiling; merged as `55ff229533d447579b3c5ce59404ce384288e35d`.
- **PR #305** production migration batch guard is merged as `bdbc6af93197c26f6a34549177025c4806f51745`.

### Current production boundary

- `config/production-migration-batches.json` remains `[]`. PR #321's runner qualification does not authorize production migration execution.
- The actual-runner qualification proves wrapper/transaction/ledger atomicity on a disposable local database only. It does not qualify the semantic/security behavior of the proposed first five real migrations or establish current production ledger state.
- The latest recorded production Auth Issuer inventory still shows a mismatch between the live runtime's executable auth functions and the staged issuer cutover's expected overlap. The Stage 1/Stage 2 cutover artifacts must not be run until the exact pending migration sequence, runtime ACL reconciliation, backup/restore evidence, and cutover rollback are reconciled.
- No production SQL, role, grant, credential, secret, Render service, deployment, or traffic change was made by PRs #319–#321 or this documentation reconciliation.

### Open PR disposition from current GitHub inventory

- **#243** supplier-classification predecessor is a historical stacked PR; the consolidated Actor Gateway path was merged via #272, with current NULL semantics subsequently merged via #320. Do not merge #243 independently.
- **#285** production batch execution predecessor is historical/superseded by merged #305/#319. Preserve it; do not merge independently.
- **#286** storage metadata runtime ACL cutover model remains an old draft based on an obsolete main checkpoint. Do not merge or deploy it without a fresh source/production reconciliation.
- **#233** PayFast ITN timestamp change remains parked because provider timezone semantics are unverified; payments remain out of active scope.
- **#201** QuoteFlow legal acceptance is a later legal-document capability, not a prerequisite for the free early-access Connect/QuoteFlow launch. Preserve the draft; do not let it gate launch.

### Next actionable work

Continue with the product-first GHM launch path: refresh the read-only production migration/ACL planner against the current merged mainline and authoritative migrator ledger evidence, then reconcile the exact contiguous first batch and its security exposure window. Keep the batch manifest empty until the proposed batch and backup/rollback evidence are reviewed and separately authorized. In parallel, do not treat the 16 unresolved supplier classifications or later legal acceptance as launch blockers.

## Purpose

This document is the current navigation point for GHM construction state. It reconciles the living architecture/evidence record against the consolidated mainline and explicitly separates qualified construction capability from remaining production-replacement work.

## Reconciled implementation status â€” 2026-10-13

- **Migration checksums:** the current runner canonicalizes SQL line endings and supports a legacy CRLF checksum only when it matches the same SQL content. This is a compatibility correction; it does not rewrite the live ledger or erase the historical provenance exceptions.
- **PayFast:** checkout/redirect, ITN callback, provider-specific verification, and server-to-server ITN confirmation are implemented and merged. Deterministic local qualification is passing. Real PayFast sandbox end-to-end/runtime qualification remains open; production credentials and live enablement remain separately gated.
- **Connect payment preparation:** canonical Business mapping resolution has been merged and sandbox payment-preparation qualification is recorded. This is not a Connect production cutover.
- **Runtime mapping access:** direct access by ghm_runtime to ghm.business_external_mapping has been revoked by the merged migration. This does not authorize legacy/bootstrap role cleanup.
- **Storage:** metadata/lifecycle and the Cloudflare R2 provider data path have qualification evidence. Broader service-level tenant/resource authorization, recovery/orphan handling, production configuration, and product exposure remain open.
- **Product replacement:** Connect and QuoteFlow remain on their existing production paths until product-specific migration, shadow qualification, recovery/rollback, and founder-authorized cutover gates are completed.

## Core platform foundation

- Authentication foundation: bounded GHM ES256 issuance/session/identity construction is qualified. Founder approval for canonical `sub` representation and Â±60-second clock skew, as well as the ES256 key environment names, `kid` format, and key-overlap minimum, is recorded in the Gate 3B implementation-parameter gate. Remaining items include token-pepper approval, explicit Founder approval status for `last_seen_at` session-activity updates, previous-key retirement timing, independent `iat` presence/future-time validation qualification, and production secret provisioning. Product session migration and production cutover remain separately gated.
- Durable tenant isolation: **qualified 2026-10-05**. Tenant authority derives from authenticated account identity plus active membership in an active Business; caller-supplied Business identifiers cannot establish authority.
- Authorization/transaction boundary: qualified construction primitives.
- Database authority: canonical GHM schema/runtime/migrator separation remains the governing model; legacy role/object retirement remains evidence-gated.
- Resource API / HTTP transport: bounded construction surfaces exist; route exposure remains per-resource and separately qualified.

## Qualified Business-domain capabilities

Current mainline contains qualified construction boundaries for Business Identity/Profile, Business Category, Business Capability, Business Hours, Business Offering, Opportunity Core, Opportunity Capability Requirements, Opportunity Participant, Project (private owner-bound resource and separately qualified public disclosure projection), Project Quote, Enquiry, Customer, Quote, Review/aggregate, Trust, Saved Business, Notification persistence, Support Request, public Business read, Directory v1, and related bounded capability seams. The Campaign root and Founder-locked bounded HTTP resource are implemented on mainline; this does not authorize a KBM adapter, child resources, broader HTTP expansion, or production cutover. Public Business read and Directory v1 construction/runtime qualification was merged in PR #10; this does not authorize production product cutover. Notification persistence qualification does not imply full notification delivery/event transport or public HTTP workflow qualification.

The recent tenant-adoption sequence is complete for:

1. Business Offering
2. Business Profile
3. Business Category
4. Business Capability
5. Business Hours
6. Opportunity Participant
7. Opportunity Capability Requirements

Each was qualified without broad resource refactoring or caller-controlled tenant rebinding.

## Commercial

The Commercial domain has a constructed/qualified trial boundary and qualified country/currency reference-data dependency. Internal commercial events and external commercial-provider events are distinct existing ledgers; no second generic event ledger is authorized merely for audit convenience.

The PayFast provider-specific implementation (HTTP checkout/ITN boundary, verification, and server-to-server confirmation) is merged on `main`; deterministic local qualification has passed. Post-merge local verification passed at 557/557 tests. The local sandbox-only qualification runner (`npm run qualify:payfast-runtime`) passed its build and 22 focused tests (0 failures, 0 skips); the runner stubs provider HTTP and does not call PayFast, access a database, or require live credentials. Real PayFast sandbox end-to-end/runtime qualification, production credentials, live enablement, and production cutover remain separately gated.

## Storage

GHM storage is **not missing**. The current foundation includes:

- `ghm.storage_object` metadata schema;
- narrow lifecycle persistence functions;
- runtime direct-DML denial;
- provider-neutral storage service/repository contracts;
- provider factory/configuration/key boundaries;
- persistence qualification;
- live S3-compatible provider data-path qualification against Cloudflare R2 (signed PUT/HEAD/GET/DELETE and payload integrity).

Qualified storage boundary: metadata persistence/lifecycle authority plus live concrete-provider data-path evidence.

Still open: application composition-root wiring, grant expiry/enforcement, broader provider error mapping, full service-level tenant/resource authorization qualification, HTTP/product exposure, recovery/backup, orphan/reconciliation processing, deployment-managed production configuration, and production provider enablement.

## Connect integration

Bounded construction-qualified seams include Connect service trust/request context, governed operation resolution, authorization binding, resource dispatch, service HTTP read boundary, assertion replay protection, **Connect-side** Business provisioning/linking, identity integration foundation, and selected resource adapters. These are not production migrations. Do not confuse Connect-side Business provisioning/linking with **QuoteFlow legacy organization â†’ GHM Business creation**, whose reconciliation contract is qualified but whose separate Business-provisioning implementation is still not qualified (`QUOTEFLOW_MIGRATION_BUSINESS_PROVISIONING_CONTRACT.md`).

## QuoteFlow

GHM contains historical/provenance and migration-boundary work for QuoteFlow. Existing legacy identity/data migration remains evidence-gated. The earlier attestation verifier and persistence-free identity-link flow are historical/superseded. The dual-confirmation authority note is migration-ceremony provenance only, not permanent runtime identity authority. The current migration authority is the GHM account-onboarding/migration boundary and its exact `(provider=supabase, sourceSubject)` provenance mapping, not a separate permanent identity-link table. GHM construction must not infer remote storage or data ownership solely from the presence of Supabase client code.

## Legacy PostgreSQL authority

Legacy roles/objects remain preserve-and-audit until dependency, data provenance, ownership, disposition, and least-privilege end-state evidence is complete. No legacy role retirement is implied by this index.

## Explicit non-authority / historical records

Historical handovers, source audits, founder decision records, and superseded gate contracts remain valuable provenance. They must not be read as current implementation status when a current qualified contract/evidence record supersedes them.

Known stale roadmap examples were reconciled rather than treated as current authority, including older capability-gap language that predates the storage foundation and older tenant-adoption documents that predate the 2026-10-05 qualification sequence.

## Remaining production-replacement gates

The existence of qualified construction slices does **not** mean GHM has replaced Connect or QuoteFlow in production. Remaining work includes product workflow/adapters where not yet qualified, production configuration/secrets, provider enablement, migration/cutover rehearsal, recovery/rollback, observability/operational readiness, and founder authorization for production replacement.

The Issue #1 production-foundation roll-up was reconciled on 2026-10-13 to remove stale blanket gaps for schema/migration authority and bounded runtime/tenant-authorization slices. Issue #1 remains open pending reconciliation of the complete acceptance criteria, including remaining authentication-parameter decisions, production configuration, and independently evidenced operational acceptance.

## Rule

**Code, migrations, qualification evidence, and current living contracts outrank historical roadmap language. When a document conflicts with current mainline evidence, the document is stale and must be reconciled before it is used to authorize new construction.**



## Supplemental whole-repository status reconciliation â€” 2026-10-13

Following the PR #126 documentation follow-up, the tracked Markdown inventory was re-enumerated on consolidated `main` (209 `.md` files) and status/authorization claims were rechecked against the current-state index, governed remaining-work register, current capability contracts, and qualification evidence. This pass found additional conflicts that were not corrected by the prior follow-up; they are reconciled in PR #127:

- GHM-04 incorrectly described public Business read and Directory v1 as unbuilt/unauthorized, despite their qualification and merge in PR #10. The remaining-work register and Connect readiness register now distinguish those closed narrow slices from broader Connect-parity work that remains gated.
- The Customer operation contract still said qualification was pending, contrary to the qualified Customer schema/resource status. Its gate is now recorded as satisfied for the bounded construction slice.
- The Issue #1 roll-up described the checksum-normalization SHA as a current-main audit anchor; it is clarified as historical provenance, not current `main` HEAD.
- The historical Connect readiness audit and operation inventory had baseline wording that could be mistaken for a current repository pointer; both now label those comparisons as historical snapshots.
- The QuoteFlow dual-confirmation record still presented its old identity-link proposal as the next construction gate. That sequence is explicitly superseded by the GHM-owned account-onboarding/migration boundary; no permanent runtime identity-link table or attestation-based bridge is authorized by that historical record.

PR #127 was documentation-only and merged as `6afb428d452012d9860ca50c2b0066f0768b184c` after its supplemental status reconciliation, final diff review, and required CI passed. It did not change code, migrations, local checkout state, deployed services, credentials, production routing, or cutover authorization. Historical source audits and decision records remain preserved as provenance.

## Supplemental whole-repository status reconciliation â€” follow-up, 2026-10-13

A further status/authorization sweep re-enumerated the 209 tracked Markdown files after PR #127 and compared living contracts, qualification evidence, the remaining-work register, and dated provenance records. It found additional stale statements in the current index and a small set of living architecture/database/QuoteFlow contracts; the following corrections are recorded together so later work does not restart completed steps:

- Corrected this index's stale post-merge statement that PR #127 was still unmerged, and clarified that reconciliation SHAs are historical provenance rather than current branch/deployment pointers.
- Updated the governed construction sequence and its cross-references to reflect that multiple resource/adaptor slices are already qualified; shadow qualification and production cutover remain open.
- Marked the Opportunity Participation build sequence as completed historical provenance, not a current next-step list.
- Reconciled QuoteFlow identity authority/mapping wording to the qualified GHM account-onboarding/migration boundary. No permanent runtime identity-link table or attestation-based identity bridge is authorized; remaining QuoteFlow account, ceremony, Business-provisioning, product-integration, and cutover gates stay explicit.
- Replaced stale â€œnext construction sliceâ€ language in the QuoteFlow snapshot-validator and enrollment-lookup records with the current qualified/unqualified boundary.
- Updated the database README's first-migration prerequisite to reflect that initial schema reconciliation has occurred and that each later migration still requires current catalog/ledger/contract reconciliation.
- Reconciled the 2026-09-10 migrator record's old â€œremaining workâ€ list against later dedicated-schema/default-privilege and TEMP-privilege decisions, while preserving bootstrap cleanup and legacy authority retirement as open.
- Clarified that the error-semantics contract does not authorize a platform-wide taxonomy/versioning runtime refactor, without implying that the separately qualified authentication foundation is unimplemented.

This follow-up was documentation-only. It did not modify application code, migrations, credentials, deployed services, production routing, live database state, or product cutover authorization. Dated source audits and gate decisions remain preserved as historical evidence; unresolved production and product-migration gates remain governed by this index, the remaining-work register, and the current capability-specific qualification records.

## Further whole-repository documentation reconciliation â€” 2026-10-13

After the PR #128 follow-up, the 209 tracked Markdown files were re-enumerated and reviewed against the current state index, governed remaining-work register, capability contracts, implementation/qualification records, and historical provenance. This pass found and corrected additional status ambiguity in the Review HTTP boundary, Campaign HTTP/authentication wording and encoding, Enquiry construction-versus-product-parity wording, QuoteFlow reset/re-enrollment status, QuoteFlow legal-acceptance sequencing, migration-provenance exception counts, and reconciliation-milestone references. It also corrected a stale terminal status in the Business Capability tenant-adoption contract. All 209 Markdown files were also checked for broken relative/local Markdown link targets; no broken local targets were found.

These corrections do not close any production, provider, legacy-role, QuoteFlow account/Business provisioning, full migration-ceremony, product-adapter, shadow-qualification, or cutover gate. In particular, the two known QuoteFlow accounts remain founder-owned and must be handled individually; the full user-facing reset/re-enrollment ceremony and migration-only organization-to-Business provisioning remain unqualified. This is documentation-only and changes no code, migrations, credentials, local checkout, deployed service, live database, product routing, or traffic.

## Historical documentation reconciliation record â€” second pass, 2026-10-05

This paragraph records the outcome of the 2026-10-05 pass and is retained as provenance; the current reconciliation status and audit anchor are stated at the top of this document. The first reconciliation merge was followed by a document-by-document living-status cleanup. Current qualified resources are no longer described as open construction gaps in their living contracts. Historical source audits and gate snapshots remain historical and are explicitly treated as provenance. The remaining production gap register is `docs/GHM_REMAINING_WORK_REGISTER_2026-10-05.md`. It is the current planning authority for open work; it explicitly separates GHM-core construction, product integration, provider/configuration, migration/provenance, and production cutover.

## Repository-wide documentation reconciliation follow-up â€” 2026-10-13

**Audit base:** `main` at `01bd40dabe0b0f02bb30d2f78267a0414d3d8356` (the PR #125 merge commit).

- The repository tree contained 664 tracked files, including 209 documentation-like files under the repository-wide documentation inventory.
- PR #125 changed 102 of those documentation-like files; the remaining 107 were reviewed against current mainline code, qualification evidence, and the authoritative state/remaining-work records.
- Local Markdown link targets were checked across the 209-file documentation inventory; no broken local file targets were found.
- This follow-up corrects stale current-status or branch-provenance statements in the Project resource, public Business/Directory, Customer/Quote adapters, Campaign/Project/Saved Business frozen contracts, database/storage README guidance, schema decision, and qualification/evidence records.
- The follow-up is documentation-only. It does not change application code, migrations, credentials, deployed services, or production product routing. Production cutover remains separately gated.


## Supplemental contradiction audit â€” 2026-10-13

The continuing documentation-only review found and reconciled further stale or ambiguous status statements across living contracts and historical source evidence:

- Opportunity Participation and Business Profile source audits now explicitly identify their construction-authorization wording as historical: both bounded slices are already qualified, and neither audit is an active construction gate.

- **Shared platform and storage:** the original global storage prohibition is historical. GHM storage metadata/persistence and the controlled Cloudflare R2 provider path are qualified; product-facing authorization, recovery/orphan handling, production enablement, and cutover remain gated. Realtime, generic jobs, Campaign generation jobs, and Campaign-specific storage children remain outside the qualified scope.
- **Connect source evidence:** the readiness matrix, referenced-object classifications, atomic-workflow payment gaps, and source-audit implementation observations are now clearly historical snapshots. They must not be mistaken for current GHM capability inventories or instructions to create resources. Product workflow parity, realtime, provider enablement, and cutover remain separately gated.
- **Connect readiness counts:** the production-readiness gap register now labels its 48-dependency/54-row classification totals as historical audit counts, not current capability-coverage measurements. Its current blocker states must be read with the living current-state and per-capability qualification records.
- **Latest changed-file scan:** all 30 Markdown files in PR #130 were re-read at the current head. The stale-status phrase sweep found no remaining instances of the targeted contradictions (old unqualified/current-state claims, stale payment-operations status, or unscoped historical authorization statements). All 14 inline local Markdown links in the changed files resolve to 9 existing target documents. This is a targeted changed-file check, not a fresh scan of all 209 tracked Markdown files.
- **Commercial/payment:** the product-backend inventory distinguishes the merged/local-qualified PayFast checkout, ITN, and server-confirmation implementation from open real PayFast sandbox/runtime qualification, production credentials/enablement, broader product workflow parity, and any additional provider adapters. PayFast approval is not conflated with Paystack status.
- **Identity and migration:** routine QuoteFlow migration-only external identity resolution uses the qualified `(provider=supabase, sourceSubject) â†’ ghm.account_identity.id` mapping. Historical dual confirmation is limited to exceptional legacy-conflict ceremonies. QuoteFlow session/product migration, role/membership reconciliation, the legacy organization-to-GHM-Business crosswalk/provisioning, the complete reset/re-enrollment ceremony, and cutover remain gated.
- **Historical implementation evidence:** the error-semantics/versioning contract now dates route/error observations to its historical `0a9a9f7` baseline rather than presenting them as a current exhaustive route inventory. Platform-wide semantic error taxonomy and compatibility/versioning implementation remain unauthorized by that contract. Campaign and Enquiry contracts now distinguish completed bounded construction from still-gated broader product work and Enquiry source/workflow parity.
- **Source-of-truth records:** the current-state index and remaining-work register were updated alongside these corrections. The targeted cross-check also revisited storage qualification/evidence, authentication and transport decisions, PostgreSQL authority/legacy-role gates, and selected resource and QuoteFlow migration contracts.

At this checkpoint, the prior full inventory comprised 209 tracked Markdown files and passed a repository-wide local-link scan. A fresh link check of the then-current changed-file set also found no broken local targets. The statement that no further contradiction was identified applied only to that reviewed subset and checkpoint; subsequent passes found and corrected additional issues in the qualification sequence, dated handovers, and QuoteFlow migration contracts. This reconciliation remains documentation-only: no application code, migrations, credentials, deployments, database state, local checkout, product routing, or production cutover was changed or authorized. At that checkpoint, PR #130 had not yet merged; it subsequently merged into `main` as `14c805cfd749ed50493523972fdd0a7c359bbfce`. This is a historical audit checkpoint, not current merge status.


The authentication parameter gate now distinguishes the bounded construction authorization recorded on 2026-09-30 from per-parameter Founder decisions: implementation of a bounded value does not close rows marked approval required/open. The `last_seen_at` refresh-only behavior is implemented/evidenced, but its explicit Founder approval remains open; the final gate wording now reflects that distinction.

The qualification-sequence contract has also been clarified: it records gate order and summarized construction evidence, not a live deployment/CI dashboard. Use current mainline workflow evidence for present CI status and capability-specific contracts for current qualification; historical branch pointers do not identify the deployed Render SHA. Shadow qualification, recovery, production readiness, and cutover remain separate gates.

Historical handover review found branch-specific merge prohibitions that could be misread as current instructions despite the dated-snapshot banners. The 2026-09-09 through 2026-09-16 handovers now explicitly scope those instructions to their historical workflow and direct readers to the current founder-agreed documentation-reconciliation and PR gates. Preserve the handovers as provenance; do not use them as current merge policy.

The QuoteFlow migration pass also reconciled stale checklist framing: the existing-user migration boundary now marks the reset/re-enrollment ceremony and organization-to-Business reconciliation contracts as defined, while preserving the genuinely open gates for integrated ceremony qualification, live Business provisioning/membership reconciliation, local-data scope transition, product session client, and end-to-end cutover. The superseded dual-confirmation identity-link contract now explicitly labels its fail-closed list as historical proposal rules, not a live gate that can reopen the qualified migration-only external-identity mapping.

## Historical pre-merge documentation checkpoint â€” PR #130, 2026-10-13 (superseded by merge)

This section records the current documentation-only reconciliation branch; it is not evidence that the branch has merged or that deployed/runtime state changed. The review revisited the current-state index, governed remaining-work register, qualification sequence, Issue #1 roll-up, authentication parameter gate, Connect readiness records, QuoteFlow migration/identity contracts, shared-platform boundary audit, and dated September handovers.

- Dated handover instructions and old â€œcurrent stateâ€ headings are explicitly scoped to their historical checkpoints; they do not override the living status index or current founder-agreed merge gates.
- Authentication roll-ups now list the actual unresolved parameter decisions and distinguish bounded implementation authorization from explicit Founder approval.
- QuoteFlow account identity/account provisioning is distinguished from the still-unqualified organization-to-Business and membership provisioning, reset/re-enrollment ceremony, product-session migration, and cutover.
- Connect readiness totals are labeled historical audit counts. PayFast local checkout/ITN/server-confirmation qualification is distinct from real sandbox/runtime qualification and production enablement; PayFast is not conflated with PayStack.
- Issue #1 remains open until all acceptance criteria are reconciled and independently closed. Product workflow parity, recovery/rollback, operational acceptance, shadow qualification, and production cutover remain gated.

This paragraph records the historical documentation PR that merged into `main` as `14c805cfd749ed50493523972fdd0a7c359bbfce`; it is not a status statement about current migration PR #133. That earlier PR changed Markdown under `docs/` only and did not authorize code, migration, credential, deployment, database, routing, or cutover changes. The current Connect migration documentation is tracked separately in draft PR #133 and must not be treated as merged.



## Current Connect backend migration authority â€” 2026-10-13

The Connect migration handover is the durable product-specific resume point: `docs/architecture/CONNECT_GHM_MIGRATION_HANDOVER_2026-10-13.md`. Read it together with `docs/architecture/GHM_CONNECT_PRODUCTION_READINESS_GAP_REGISTER.md`, `docs/architecture/CONNECT_BACKEND_OPERATION_INVENTORY.md`, and the per-capability contracts. The operation-level migration overlay records Connect caller evidence, provisional reuse/extend/build/legacy classification, and acceptance gates.

Do not infer Connect readiness from the existence of a GHM resource or from the previously qualified narrow identity, directory, storage or payment slices. Current blockers include the Supabase-only Connect identity provider binding, browser-safe authenticated transport, broader active Connect contract parity, missing HTTP exposure for storage/business-hours mutation, and active product journeys not yet represented by GHM APIs. Keep all payment and AI activation gates unchanged. This audit is documentation-only; no implementation, merge or cutover is authorized by it.

## Identity-provider provenance versus runtime authority â€” explicit reconciliation, 2026-10-13

The existing `(provider, subject) â†’ ghm.account_identity.id` mapping foundation and QuoteFlow migration-provenance records are bounded identity/migration capabilities, **not a declaration that Supabase remains a valid provider in the target Connect runtime**. In particular, `(provider=supabase, sourceSubject)` may be retained as historical source provenance needed to reconcile already-migrated legacy records; it must not be used as the target Connect session issuer, ongoing authentication dependency, or requirement for normal Connect API calls.

For the Connect no-Supabase migration, the target caller identity must be established by GHM-native authentication/session credentials, then resolve the active canonical GHM account and current membership/resource permissions. The currently qualified Connect identity adapter and authorization-binding slice still require `provider=supabase` and therefore are **not target-runtime qualified**. This is a known gap, not a contradiction to hide: preserve their narrow historical qualification evidence, but do not reuse their Supabase-provider assumption as the final product identity contract. No existing identity or migration record authorizes bootstrap, automatic account linking, or production cutover.

## Storage and qualification database checkpoint â€” 2026-10-26

- The qualification-database migration run completed locally with exit code 0 against `ghm_payfast_sandbox_db`. The historical QuoteFlow migration checksum mismatch was resolved by restoring the exact previously applied SQL bytes in commit [`5229b37700f2e21ac4caf2d4c5547bb929ab2de8`](https://github.com/zaidhqdev-sys/GHM/commit/5229b37700f2e21ac4caf2d4c5547bb929ab2de8); no ledger rewrite was used. This is not evidence that production was migrated.
- Read-only database catalog checks confirmed the account-scoped `ghm.storage_get_object(bigint,bigint)` function, absence of the legacy one-argument overload, owner-controlled `SECURITY DEFINER` lifecycle functions, runtime execute grants, and no direct runtime table DML grant.
- The authenticated storage API, scoped metadata lookup, migration safeguards, and disposable PostgreSQL lifecycle/tenant authorization qualification are merged to `main` in PR #184, commit `43450e42e902594493bdab4ba2c689b0c4099912`.
- `npm run qualify:storage-live-provider` returned `QUALIFIED` on 2026-10-26. Build, signed upload, provider HEAD/metadata match, signed download, payload integrity, deletion, and deleted-object absence all passed. Evidence: `docs/evidence/STORAGE_LIVE_PROVIDER_QUALIFICATION_2026-10-26.md`.
- The only bucket created so far is named `zaid-ghm-production`; a successful provider-path test does not establish a dedicated non-production bucket. The test object was confirmed deleted. Avoid further mutating qualification runs against that bucket by default.
- Remaining storage gates: verify main-head CI, deployed authenticated application/API end-to-end testing, runtime/composition-root wiring, production migration-ledger/DDL reconciliation, recovery/orphan reconciliation, backup/recovery, and explicit production enablement/cutover. Keep production database and `GHM-Internal-Runtime` untouched.


## Mainline delivery checkpoint â€” 2026-10-26

Qualified, independently applicable slices have been merged and exact-head main CI passed:
- Storage API, scoped metadata lookup, migration safeguards, and disposable PostgreSQL lifecycle/tenant authorization qualification: PR #184, commit `43450e42e902594493bdab4ba2c689b0c4099912`, CI [#40407751688](https://github.com/zaidhqdev-sys/GHM/actions/runs/40407751688).
- Consolidated handover and dated provider qualification evidence: PR #152, commit `e2e2183b37d020b119e26b71a72ddfdfd4f7d29e`, CI [#40409249775](https://github.com/zaidhqdev-sys/GHM/actions/runs/40409249775).
- Connect target-runtime contract corrections: PR #135, commit `8285ff4e5aaa49c5d0d3210246c78db7c385e45a`, CI [#40409671620](https://github.com/zaidhqdev-sys/GHM/actions/runs/40409671620).
- Shared auth persistence for reset and lazy session issuance: PR #187, commit `2e5484531e98a5a29df1d61eb2fe4dcb75e664a5`, CI [#40409715942](https://github.com/zaidhqdev-sys/GHM/actions/runs/40409715942).

Only two PRs remain open: #142 is a broad, divergent identity integration candidate and is not safe to merge wholesale; #183 is stacked on that candidate for its candidate-dependent reset HTTP harness. Keep production DB, Render settings/credentials, and cutover unchanged until their distinct gates pass.


## Production storage permission correction â€” 2026-10-28

- PR #189 is merged at `60814931bd3905c4be95a2366ea4b16957b48cb1`; Render service `GHM-Internal-Runtime` is deployed from the mainline and its service metadata shows the update at 2026-10-28 00:27:22 UTC.
- The user applied `GRANT ghm_runtime TO ghm_db_user;` on the primary `ghm_db` database. The user's follow-up SQL returned `schema_usage=t` and `scoped_getter_execute=t`.
- Independent read-only catalog verification confirmed `ghm_db_user` is a member of `ghm_runtime`, has USAGE on schema `ghm`, can EXECUTE `ghm.storage_get_object(bigint,bigint)`, and the scoped function exists.
- The Render query interface cannot SELECT from `ghm.ghm_schema_migrations` using its current read-only role, so production migration-ledger state remains unverified. Do not infer migration success from the function existing alone and do not rerun migrations just to address the now-fixed role membership.
- A live application-level request invoking the getter is still required to close end-to-end verification. The generic web fetch did not access the service URL or `/healthz`; this tool limitation is not evidence of app failure. No relevant app logs were returned for the short interval inspected.
- Detailed current-session resume steps and evidence are recorded in [the 2026-10-28 storage permission handover](HANDOVER_2026-10-28_STORAGE_PERMISSION_FIX.md).


- Follow-up direct function invocation through the Render read-only query connection attempted a lookup using a deliberately nonexistent bigint object ID. The scoped getter returned its expected generic `storage object does not exist` exception (`P0001`), not a permission-denied error. This verifies function invocation under that connection's effective role but is not an application HTTP end-to-end test.


- Further runtime verification at 2026-10-28 00:52 UTC: source defines `GET /healthz` and startup readiness `GET /readyz`; Render's configured health path is `/healthz`. The available web/network environment could not resolve/reach the service hostname. Render request logs were empty for 00:40â€“01:00 UTC and HTTP-count metrics returned no points; neither result proves service failure or success. The authenticated app-level storage call remains pending. See [detailed handover](HANDOVER_2026-10-28_STORAGE_PERMISSION_FIX.md).


- Render application logs were queried through 00:55 UTC and confirm the deployed `60814931bd3905c4be95a2366ea4b16957b48cb1` process started with `npm start`, logged `GHM Core Engine listening on port 10000` at 00:27:16.997 UTC, and Render marked the service live at 00:27:22.664 UTC. This proves startup/live status at deployment time, not an end-to-end storage request after the permission grant. See [the detailed handover](HANDOVER_2026-10-28_STORAGE_PERMISSION_FIX.md).


- Final DB diagnostic (2026-10-28 00:56 UTC): Render read-only query session reports `session_user=ghm_app_user`, `current_user=ghm_db_user`, and effective membership in `ghm_runtime=true`. The schema ledger `ghm.ghm_schema_migrations` exists, but the query role lacks SELECT; the public ledger does not exist. Do not grant app-role SELECT solely for diagnosis.
- The current checking environment cannot resolve/reach the Render hostname, so live HTTP smoke test instructions are recorded in [the storage handover](HANDOVER_2026-10-28_STORAGE_PERMISSION_FIX.md). Authenticated storage lookup and exact migration-ledger row remain unverified.


- User's PowerShell health checks at 00:57 UTC failed: `/healthz` connection closed unexpectedly; `/readyz` timed out. Render diagnostics show a docs-only commit triggered deploy `dep-dbgkginb9u1s73cu2qo0` from 00:56:42 to 00:57:25 UTC, with the new process listening on port 10000 and Render marking it live at 00:57:26. The requests were close to the restart window; transient routing is plausible, not proven. Source confirms `/healthz` is static and `/readyz` waits on successful startup DB `SELECT 1`. No HTTP count metrics or request logs were available. Follow the TLS 1.2 plus `curl.exe -v` diagnostic in [the detailed handover](HANDOVER_2026-10-28_STORAGE_PERMISSION_FIX.md); no migration/code changes are indicated yet.


## Browser-auth mainline consolidation checkpoint â€” 2026-11-06

- GHM PR #217 merged to main at `96575838319cc319e328443289bee379c9947ac2`. It adds the GHM-owned browser-auth cookie endpoints; exact-head CI passed. Mainline quality CI run [42136446662](https://github.com/zaidhqdev-sys/GHM/actions/runs/42136446662) and Cloudflare Pages check passed for this commit.
- Connect PR #57 merged to main at `929bb12ef15ceb17099d8a650bbe403a0fdb3b9a`. It adds the same-origin BFF and memory-only access-token browser client; exact-head CI passed. Connect main quality CI [42137358073](https://github.com/zaidhqdev-sys/zaid-connect/actions/runs/42137358073) passed on main commit `3d9afeb1d9795e5984c699e62a031f3c35590885`.
- These are merged source-code changes, **not an activated or qualified browser-auth runtime**. Connect's `VITE_GHM_WEB_AUTH_ENABLED` remains disabled by default. GHM's three browser-auth settings are not configured on a runtime. Do not claim HttpOnly browser-session protection is active.
- Next gate is a separately approved isolated non-production setup: canonical Connect Preview origin, server-only BFF upstream to the approved GHM qualification runtime, GHM exact Origin and cookie configuration, and the Connect flag enabled only for that Preview build. Execute the documented browser E2E matrix (register/login, access-only response, cookie attributes, refresh rotation/replay, logout/revocation, Origin denial, preview alias, bearer forwarding without cookie leakage). Record evidence and revert the flag if any gate fails.
- No environment variables were changed, no runtime deployed, no database migration/data mutation occurred, and no production configuration or cutover was authorized in this checkpoint. GHM internal-runtime auto-deploy remains disabled.

## Dependency security refresh candidate â€” 2026-11-06 (not yet merged)

A narrowly scoped dependency security refresh has been validated on a dedicated branch based on the fetched mainline commit `1f23d88b`. The implementation commit is `e36a930b` on `integration/ghm-dependency-security-refresh`; it changes only `package.json` and `package-lock.json`.

- The manifest Node engine minimum is `>=20.0.0`, matching the declared engine requirement of the installed AWS SDK packages.
- The lockfile refresh updates `body-parser` 1.20.6 â†’ 1.20.9, `express` 4.22.2 â†’ 4.22.3, `proxy-addr` 2.0.7 â†’ 2.0.8, and `qs` 6.15.3 â†’ 6.16.2.
- Validation on the integration branch: 651 tests passed, 0 failed, 2 skipped; `npm audit` reported 0 vulnerabilities.
- The branch was pushed to `origin`. At the time of this note, PR creation/review is the next step; the change is **not merged to main and not deployed**.
- The original construction branch and its separate remote-only documentation history were left untouched. Only the dependency commit was cherry-picked onto the new mainline-based integration branch.
- No production secrets, runtime configuration, migrations, database state, or application data were changed.

See [the 2026-11-06 dependency security handover](HANDOVER_2026-11-06_DEPENDENCY_SECURITY_REFRESH.md) for the full command/history/validation record. This is a dependency-maintenance candidate only; it does not close or alter any product, operational, production-readiness, or cutover gate.

## Dependency refresh PR publication follow-up â€” 2026-11-06

PR [#222](https://github.com/zaidhqdev-sys/GHM/pull/222) is open from `integration/ghm-dependency-security-refresh` to `main`, with head `8ddbb4376b3ade89c7e852dd43e1c9865ca8304f` and base `1f23d88b23a2f54c9d77742b4f47c980b3823e65`. GitHub reports it as mergeable and not merged. Cloudflare Pages automatically completed a branch-preview build at [the integration preview URL](https://integration-ghm-dependency-s.ghm-cu1.pages.dev); this is not a production deployment. GitHub Actions `quality` was still running at the time recorded. Local validation remains 651 passed, 0 failed, 2 skipped, and `npm audit` 0 vulnerabilities. See the detailed handover for the exact publication and validation record.



## 2026-11-08 post-merge runtime and migration checkpoint

- GHM main is `69bb0c832273c49552fe6f6f97d2e56e21c60222`; exact-main quality and Cloudflare checks passed.
- PR #232 is merged. Its schema reconciliation migration is in source main, but has NOT been applied to production.
- `GHM-Internal-Runtime` remains live on `0e2c7c2`, Render auto-deploy disabled. No new deploy or migration was triggered.
- Production migration remains blocked: protected migration ledger has not been reconciled; the production role graph has a material privilege-boundary issue. Read-only catalog shows `ghm_app_user` can SET ROLE `ghm_db_user`; `ghm_db_user` has CREATEDB/CREATEROLE and ADMIN OPTION on `ghm_migrator`, `ghm_schema_owner`, `ghm_payment_provider` and `ghm_runtime`. Although `ghm_migrator` can SET ROLE `ghm_schema_owner` structurally, no approved credential path or successful ledger audit has been verified. No role change was made.
- Do not apply migration, alter grants, activate PayFast callbacks or deploy until the role graph is reviewed/remediated, the complete forensic migration audit passes under the approved migration identity, and owner authorization is recorded.
- Integrated detailed record: [HANDOVER_2026-11-08_INTERNAL_RUNTIME_RECONCILIATION.md](HANDOVER_2026-11-08_INTERNAL_RUNTIME_RECONCILIATION.md), Sections 18â€“20.
- The previous documentation PR #234 is stale relative to the new mainline. A fresh documentation-only branch `docs/handover-2026-11-08-mainline-reconciled` has been cut from the current main commit; do not merge PR #234 as-is.


## Core release-readiness handover â€” 2026-11-10

The active engineering handover is [HANDOVER_2026-11-10_CORE_RELEASE_READINESS.md](HANDOVER_2026-11-10_CORE_RELEASE_READINESS.md). It records the verified main/runtime baseline, founder scope decisions, the shared token-issuer/database actor-authentication prerequisite, affected PR gates, merge/deployment policy, and the next non-deferred work sequence.

Owner scope decisions recorded 2026-11-10: pause all PayFast work until working sandbox access is restored; defer approved legal-document/QuoteFlow legal-acceptance work until core systems are running smoothly and the owner resumes it. Existing implementation and historical evidence are preserved. Neither item is a current workstream or release prerequisite.


## Release queue checkpoint â€” 2026-11-10 19:52 UTC

- PR #253 merged as `8bb3a764275703d26be93385854290d5672995e3`; exact-head quality, web-quality and Cloudflare Pages checks passed.
- PR #254 merged as `c5238f3d45d05009e2b28d5fa38ebd8ee61a0a33`; exact-head quality, web-quality and Cloudflare Pages checks passed. It adds the source/DDL actor-auth surface inventory at [GHM_ACTOR_AUTH_SURFACE_INVENTORY_2026-11-10.md](security/GHM_ACTOR_AUTH_SURFACE_INVENTORY_2026-11-10.md).
- PR #236 was closed as superseded, not merged. A fresh comparison against main showed only two remaining changed files, both stale handover documents; its substantive code/migration changes are already present on main. Its remaining documentation incorrectly said Render auto-deploy was enabled, while the verified live service setting is disabled.
- The shared actor-authentication blocker now explicitly includes #244's direct engagement-event INSERT attribution surface as well as the SECURITY DEFINER RPCs and auth/session mutation functions. See the inventory and draft architecture proposal PR #251.
- No production migration/query/write, role/grant/secret change, new service provisioning, or runtime deployment was performed in this checkpoint.


## ADR-001 approval and first implementation slice â€” 2026-11-10 20:03 UTC

- Owner approved the isolated GHM authentication issuer + separately credentialed typed database actor gateway architecture on 2026-11-10.
- ADR-001 and implementation/qualification plan merged through PR #256 at `d40fd88d34e4d6f8242b5b6e1485c2498a1fd7b9`. The approval covers isolated implementation and disposable qualification only. It does not authorize production credentials, grants, migrations, service provisioning or deployment.
- First implementation slice is PR #257: public-key-only ES256 access-token verification and public-only key loading. It preserves ES256, `iss=ghm-auth`, `aud=ghm-api`, `kid`, 900-second lifetime, opaque refresh contract, and does not expose private signing material to the verifier. CI is pending at checkpoint.
- Exact DB actor-context proof mechanism remains a design spike; plain caller-writable GUC/temp-table/account-ID argument is prohibited. Must test the actual `ghm_runtime` login, gateway login, issuer login, replay, transaction pooling, rollback, cancellation and connection reuse on disposable PostgreSQL.
- PR #251 remains draft/reference material and links to ADR-001; it is no longer the undecided architecture source.
- No production DB access/mutation, grant, credential, service provisioning, Render configuration or runtime deployment was performed.


## Actor gateway principal guard and public-only JWT verifier â€” 2026-11-10 20:16 UTC

- PR #257 merged as `e49beff5d87e708906c2077219c839dc7ee9914a`: public-key-only ES256 verifier and public-only key loader. The signer now emits the intended `iat` claim (the previous `noTimestamp: true` option removed it); legacy no-`iat` access tokens remain accepted only within the 900-second lifetime plus 60-second skew window. Full quality, web-quality and Cloudflare Pages passed.
- PR #259 merged as `a2da35a6c8f2ffc8e0c8b48728b36c8bc3c7b940`: additive `ghm.assert_actor_gateway(bigint)` primitive and disposable PostgreSQL principal qualification. Full quality, web-quality and Cloudflare Pages passed, including the full migration chain, the new gateway principal test, full unit/integration test suite, migration audit and runtime boundary verification.
- Chosen DB trust mechanism for the first implementation: dedicated `ghm_actor_gateway` LOGIN NOINHERIT principal with no role memberships or elevated attributes; protected SECURITY DEFINER operations verify `session_user='ghm_actor_gateway'` via the helper. The gateway independently verifies ES256 bearer JWTs and derives the actor ID from `sub`; it passes that ID only through a closed typed operation map. No caller-writable GUC, temp table or DB-side JWT crypto is used. A compromise of the gateway process/credential is within the trusted gateway threat boundary and must be mitigated by service isolation, network restrictions, credential custody/rotation, and audit.
- The new migration is additive and not yet wired into feature RPCs; it does not revoke any current `ghm_runtime` privileges. The new role must be provisioned out-of-band before applying the migration; migration fails closed if absent/unsafe. No production role, credential, grant or migration action has occurred.
- Next: build isolated gateway service and typed operation registry; migrate one representative read RPC; add DB-side `assert_actor_gateway` checks to actor-sensitive functions and direct engagement-event write path; then adversarially qualify spoof/positive cases before any runtime privilege transition.


## Actor gateway first vertical slice merged â€” 2026-11-10 20:23 UTC

- PR #261 merged as `1250ec141b540d59eecd80eb2e6a57e02b2bc633`.
- Added separate `src/actor-gateway/server.ts` entrypoint, public-only ES256 verifier, isolated `GHM_ACTOR_GATEWAY_DATABASE_URL`, typed `GET /v1/actor/me` operation, and Postgres reader calling only `ghm.gateway_get_actor_identity(bigint)` inside a transaction.
- SQL function invokes `ghm.assert_actor_gateway`, returns only the verified actor's own active identity, and grants EXECUTE only to `ghm_actor_gateway`; no generic SQL/RPC endpoint or caller-selected account ID exists.
- CI passed exact head across quality, web-quality and Cloudflare Pages. Quality included complete disposable migration chain, gateway role/function qualification, HTTP app tests, full suite, migration audit and runtime boundary checks.
- This is a self-read proof slice only. Existing resource API still retains current auth signing and existing runtime DB privileges; issuer isolation and migration of feature RPCs remain unfinished. No Render service, production environment variable, credential, role, grant or deployment was changed.
- Next: route one existing actor-sensitive low-risk feature operation through the gateway and make its DB function require `assert_actor_gateway`; then expand to all inventoried RPCs and engagement-event writes. Only after full caller migration should production privilege changes be planned separately.


## Resource API â†’ Actor Gateway registration read integration (PR #265) â€” 2026-11-10

- PR #265 adds an HTTPS-only typed HTTP client from the existing resource API to the isolated Actor Gateway registration identity read.
- When optional `GHM_ACTOR_GATEWAY_URL` is configured, the existing GET route forwards the original bearer access token to the gateway. The resource API continues its existing authentication and operation authorization; the gateway independently verifies the token and rechecks actor/business membership.
- Gateway errors fail closed (404 for access denial/not-found, 503 for unavailable/invalid gateway responses); no legacy database fallback occurs in gateway mode. When the variable is absent, current legacy behavior remains for controlled rollout.
- Added tests for original token forwarding, no legacy call in gateway mode, gateway outage without fallback, HTTPS-only origin, typed response validation and config validation; included gateway-client tests in the full suite.
- PR #265 is open and CI is pending at this handover update. No production gateway URL, service, credential, environment variable, role, grant, migration execution or deployment has been changed.
- Do not configure production until the separate gateway service is deployed with gateway-only DB credentials and public ES256 verification keys, and end-to-end HTTP/database qualification passes. Do not revoke legacy runtime read grant until the API is demonstrably using the gateway in the approved deployment sequence.
- Next: exact-head CI, then extend disposable PostgreSQL qualification through the HTTP boundary and plan the separately approved Render gateway service setup. Registration writes and other feature RPCs remain un-migrated.


## Business registration identity write gateway slice (PR #266) â€” 2026-11-10

- PR #266 adds `ghm.gateway_update_business_registration_identity(bigint,bigint,text,text,text)`, guarded by `ghm.assert_actor_gateway` and EXECUTE granted only to `ghm_actor_gateway`.
- Adds typed gateway PUT route and Postgres writer. Actor ID is derived only from the verified JWT subject; only the three declared registration fields are accepted.
- Resource API gateway client now supports PUT and forwards the original bearer token. With `GHM_ACTOR_GATEWAY_URL` configured, existing registration GET and PUT both route through gateway. With URL unset, legacy path remains for controlled rollout. Gateway-mode errors fail closed without fallback.
- Disposable PostgreSQL qualification is extended for successful update, disabled actor denial, cross-business write denial and ordinary runtime cannot execute gateway write. HTTP tests cover actor binding, malformed payload and membership denial; API tests cover token pass-through and no legacy fallback.
- PR #266 open; exact-head CI pending. No production URL, credentials, Render service, database role/grant change, migration execution or deployment has occurred. Legacy `ghm_runtime` write EXECUTE remains until separately reviewed post-rollout cutover.
- Next: exact-head CI; then complete end-to-end gateway/API deployment plan. Issuer isolation and remaining feature RPCs remain separate milestones.


PR #266 qualification note: the first disposable PostgreSQL run exposed an ambiguous output-column reference in the new write wrapper. The wrapper now explicitly qualifies each returned column through the delegated function alias; the exact-head CI run must be repeated before merge. This was caught before any production migration or deployment.


PR #266 qualification correction: follow-up logs pinpointed the ambiguity inside the pre-existing `ghm.update_business_registration_identity` implementation (`ON CONFLICT (business_id)` conflicts with its RETURNS TABLE output variable), not the gateway wrapper. The additive migration now replaces that function using the named `business_registration_identity_pkey` constraint, preserves its existing `ghm_runtime` EXECUTE grant, and keeps the gateway-only wrapper grant isolated. This fix and the positive/negative write qualification must pass on the final exact head before merge.


## Registration identity gateway GET + PUT merged â€” 2026-11-10

- PR #266 merged as `a2c734348c3132396121c74d232eafb2794541d1`.
- Gateway-only registration identity read and write operations are now both exposed as typed HTTP endpoints. The resource API's existing GET and PUT route can use the gateway when `GHM_ACTOR_GATEWAY_URL` is configured, forwarding the original bearer token and failing closed without legacy fallback.
- The new write wrapper checks `ghm.assert_actor_gateway`, delegates to the membership-checked update function, and grants EXECUTE only to `ghm_actor_gateway`. The additive migration also fixes the pre-existing upsert ambiguity by using the named `business_registration_identity_pkey` conflict constraint; the original `ghm_runtime` EXECUTE grant is preserved pending cutover.
- Exact-head CI passed quality, web-quality and Cloudflare Pages. Quality included build, full test suite, full disposable migration chain, gateway principal qualification, positive/negative gateway write/read tests, migration audit and runtime boundary verification.
- No production URL, Render gateway service, credentials, role/grant cutover or deployment changed. The legacy runtime write grant remains until gateway deployment and end-to-end verification are separately completed.
- Next: provision isolated gateway service only after dedicated gateway DB credentials and public ES256 verification keys are securely available; deploy gateway before setting resource API URL; verify end-to-end GET/PUT and only then plan legacy grant revocation separately. Continue actor-bound migration for other RPCs.

## Unified Actor Gateway security integration â€” 2026-11-11

Draft integration PR #272 consolidates the capability governance stack (#250/#268/#269), supplier-classification stack (#243/#270), and Business profile stack (#237/#271). It now preserves the latest main-branch Actor Gateway foundation, including registration identity read/write and HTTP routing through the gateway client, while wiring capability governance, supplier classification and Business profile readers into the same gateway process.

The migration chain includes the dedicated gateway principal and identity/registration wrappers, capability governance wrappers, supplier-classification cutover, Business profile compatibility reconciliation at 20261110265000, and Business profile gateway cutover at 20261110270000. The compatibility reconciliation is deliberately ordered after 20261109100000 because that earlier presentation migration replaced the legacy profile function and dropped category/supplier/alias compatibility.

The main-base reconciled branch passed exact-head CI run #42919101125 on commit 48cde68566196903b44655c71dc5e2a800e5fc17: build, all migrations, full tests, actor-gateway-principal qualification, capability/supplier/profile PostgreSQL authorization qualifications, registration identity qualification, migration audit, runtime boundary verification, web-quality and Cloudflare Pages.

Capability governance remains staged: its original three SECURITY DEFINER RPCs still grant EXECUTE to ghm_runtime. Do not revoke those grants until the Actor Gateway is deployed/configured and capability routes are verified. A separate capability cutover migration with direct runtime-denial tests remains required.

No production migrations, grant/role changes, Render service/environment changes, deployments, data mutations or catalogue activation occurred. PayFast remains paused; legal-document work remains parked. See [HANDOVER_2026-11-10_ACTOR_GATEWAY_INTEGRATION.md](HANDOVER_2026-11-10_ACTOR_GATEWAY_INTEGRATION.md).

## Capability legacy-RPC cutover qualification added
A separate disposable-only qualification now applies `database/cutovers/20261111010000_revoke_legacy_capability_governance_runtime.sql` using the schema-owner role, then verifies direct legacy RPC calls are denied to both `ghm_runtime` and `ghm_actor_gateway`, runtime cannot execute gateway wrappers, and the isolated gateway can still list and create capabilities through gateway wrappers. It is wired as `npm run qualify:capability-governance-cutover` in CI after the pre-cutover capability qualification. The script refuses to run unless the qualification database is `ghm_disposable_test` on `localhost`. This is test-only application; the cutover file remains outside the migration directory and is not production-applied.

Latest exact-head checkpoint: unified Actor Gateway branch commit `fbee5509ea197d277e9d2fbc9d997bb61a6c66d9` passed GitHub Actions run #42923701476 (`quality` and `web-quality`). The disposable-only capability cutover qualification passed direct runtime/gateway legacy create/update/transition denials and positive gateway list/create/update/transition checks. No production cutover was applied. Full details: `HANDOVER_2026-11-10_ACTOR_GATEWAY_INTEGRATION.md`.

2026-11-11: Capability administration is now fail-closed when `GHM_ACTOR_GATEWAY_URL` is missing. Admin list/create/update/transition routes return 503 and never invoke the legacy CapabilityService; regression tests cover all four operations. Latest exact-head CI is pending. See `HANDOVER_2026-11-10_ACTOR_GATEWAY_INTEGRATION.md`.

## 2026-11-11 database-verifiable capability actor assertions
A review of `20261110210000_add_actor_gateway_principal_guard.sql` and the existing disposable qualification exposed a genuine trust gap: `ghm.assert_actor_gateway(bigint)` proved only that the SQL session used the isolated gateway login and that the supplied account was active. It did not prove that the account ID came from the ES256-verified JWT. A direct holder of the gateway DB credential could therefore claim another active account (subject to feature authorization).

A forward-only migration, `20261111020000_bind_capability_gateway_actor_to_signed_assertion.sql`, now introduces a capability-specific HMAC assertion boundary:
- The gateway signs a short-lived assertion over actor ID, exact capability operation, issue time and one-use nonce using a dedicated 32-byte secret.
- PostgreSQL verifies HMAC-SHA256, a 60-second time window, active account status, and one-use nonce replay protection.
- The HMAC secret table is owned by `ghm_schema_owner` and revoked from PUBLIC, runtime, gateway and migrator roles; the isolated gateway login cannot read the signing key.
- Capability list/create/update/transition wrappers each bind the signed assertion to their own operation. Old unsigned gateway wrapper signatures are dropped.
- The Actor Gateway process now requires `GHM_ACTOR_GATEWAY_CAPABILITY_ASSERTION_SECRET`; the reader creates unique signed assertions for each operation.
- Disposable PostgreSQL qualification provisions only its test key and tests valid admin access, non-admin denial, forged-signature denial, replay denial and cross-operation assertion denial.

The signing key must be independently generated and provisioned to the gateway secret store and the protected database secret table through a controlled owner-only process. Never commit or reuse the CI test key. This change currently hardens **capability governance wrappers only**; the other gateway feature wrappers still need an equivalent independent database assertion review before their own production cutovers.

The new migration and qualification passed exact-head CI run #42934869090 on commit `637d29219dfbfc910f5c2dcf8db0713c3d28c929`; both quality and web-quality passed. No production migration, secret provisioning, role/grant change, Render service/environment change or deployment has occurred. The CI key is disposable-test-only.

## Signed capability actor assertion exact-head CI result
The first signed-assertion implementation passed exact-head GitHub Actions run #42934869090 on commit `637d29219dfbfc910f5c2dcf8db0713c3d28c929`. Both `quality` and `web-quality` passed. The disposable PostgreSQL qualification explicitly passed forged-HMAC denial, replay denial, cross-operation assertion denial, valid admin list/create/update/transition, non-admin denial, and the existing manual legacy RPC cutover denial/gateway-positive checks. Full migration chain, build, complete test suite, supplier classification, Business profile, commercial settlement, migration audit and runtime boundary also passed. The CI signing key is test-only and publicly defined for disposable qualification; it is not a production secret.

The CI result covers capability governance assertions only. The current gateway database assertion model for supplier classification, Business profile and registration identity has not yet been upgraded to the same database-verifiable actor proof. Their own production legacy access cutovers remain blocked pending equivalent analysis and qualification. No production key was generated or provisioned, no production migration/role/grant change was applied, and no Render service/environment or deployment was changed.

## Supplier classification actor assertion hardening â€” 2026-11-11
The supplier classification wrapper had the same database trust gap as capability governance: it checked the gateway login and accepted a caller-supplied active actor ID. A new forward-only migration `20261111030000_bind_supplier_gateway_actor_to_signed_assertion.sql` reuses the protected 32-byte HMAC key and one-use nonce store, binds the assertion to `supplier.classification.update`, replaces the unsigned wrapper signature, and denies runtime/migrator/public execution. The gateway reader signs the verified JWT subject for every supplier update. Disposable PostgreSQL qualification provisions the test key, verifies the runtime cannot execute the new wrapper, rejects forged signatures, and preserves owner/member authorization tests. Exact-head CI for this supplier extension is pending. The secret remains test-only in CI; no production secret, database migration, Render environment or deployment has been changed.


## Signed supplier actor assertion exact-head CI result
The supplier signed-assertion extension passed exact-head GitHub Actions run #42935773452 on commit `37b8d5527d9338bd239177e453d740e8ab968619`. Both `quality` and `web-quality` passed. The full disposable PostgreSQL migration chain, TypeScript build, complete test suite, capability signed-assertion qualification, capability legacy cutover qualification, supplier classification qualification (including the new signed wrapper and forged-signature denial), Business profile qualification, commercial settlement qualification, migration audit and runtime boundary verification all passed. No production secret was generated/provisioned; no production migration, grant/role change, Render environment/service change or deployment occurred.

The remaining gateway wrappers for Business profile, registration identity and actor self-identity still use the earlier gateway-login-plus-caller-ID assertion and need the same independent database proof review before those paths can be considered closed for production. Do not apply their legacy access cutovers until that work and deployment verification are complete.

## Business profile actor assertion hardening â€” 2026-11-11
Business profile updates had the same caller-supplied actor gap. New forward-only migration `20261111040000_bind_business_profile_gateway_actor_to_signed_assertion.sql` binds the database wrapper to `business.profile.update` using the protected HMAC secret, 60-second validity and one-use nonce verifier. The gateway reader signs the verified JWT subject; the unsigned wrapper signature is removed. Disposable qualification provisions only the CI test key, checks runtime execute denial, forged assertion denial, and preserves legacy field/alias compatibility and membership authorization coverage. Exact-head CI is pending. Registration identity and actor self-identity still use the older assertion and remain open security gates. No production secret or infrastructure change has been made.

## Registration identity and actor self-read assertion hardening â€” 2026-11-11
The Business registration identity GET/PUT wrappers and actor self-identity wrapper also relied on the gateway login plus caller-supplied actor ID. A new forward-only migration `20261111050000_bind_registration_and_self_identity_to_signed_gateway_actor.sql` replaces all three unsigned wrapper signatures. Each now requires a one-use HMAC assertion bound to its exact operation (`business.registration.read`, `business.registration.update`, `actor.identity.read`). The readers sign only the account ID derived from the verified ES256 JWT. The disposable actor-gateway principal qualification now provisions the CI-only key, checks valid self/read/write and cross-business/disabled-actor denials, forged self-read assertion denial and runtime EXECUTE denial. Exact-head CI is pending. This is not a production key or production migration.

## Unified signed actor assertion exact-head validation â€” 2026-11-11
The final unified database-verifiable actor assertion implementation passed exact-head GitHub Actions run #42937910774 on commit `d53f3dbda81a30d0c865586763b09da77d68f354`. Both `quality` and `web-quality` passed. The disposable migration chain and full test suite passed. PostgreSQL qualifications passed for:
- Capability list/create/update/transition: valid admin assertions; forged signature, replay, cross-operation and non-admin denials; legacy cutover runtime/gateway denials and gateway wrapper positives.
- Supplier classification: valid owner update, member denial, invalid value denial, runtime direct/wrapper denial and forged signature denial.
- Business profile: runtime direct/wrapper denial, forged assertion denial, current snake_case and historical camelCase compatibility, alias/coordinate validation and member authorization.
- Actor self-identity and Business registration identity GET/PUT: valid operations, forged assertion denial, disabled actor and cross-business denials, runtime wrapper execution denial.
- Migration audit and runtime boundary checks.

All gateway feature wrappers now use a one-use HMAC-SHA256 assertion bound to the exact operation, account ID, issue time and nonce. PostgreSQL verifies the signature using a protected 32-byte secret unavailable to `ghm_actor_gateway`, enforces a 60-second window, active actor, and replay prevention. The gateway signs only the actor ID obtained from its verified ES256 token. A qualification bug caused by PostgreSQL evaluating a composite-returning function multiple times through `(function()).*` was corrected by selecting from the function in `FROM`, so each signed mutation consumes exactly one assertion.

This is still **disposable qualification only**. No production signing key was generated/provisioned, no production migration or grant/role change occurred, no Render service/environment was changed, and no deployment or production cutover was performed. Production readiness still requires secret custody/rotation design, dedicated gateway service and private networking, deployment, end-to-end checks, and separately authorized legacy grant cutovers. PR #272 remains open and unmerged.

## Current Actor Gateway integration and production-readiness status â€” 2026-11-11

This section supersedes earlier dated Actor Gateway progress notes below wherever they describe pending CI, incomplete signed assertions, optional production gateway fallback, or an older PR/draft state. Those entries remain historical checkpoints, not current instructions.

- **Current integration:** [PR #272 â€” Unified Actor Gateway](https://github.com/zaidhqdev-sys/GHM/pull/272), branch `integration/capability-gateway-qualification-20261110`, is open, ready for review (not draft), unmerged, and based on `main`. It consolidates the capability-governance stack (#250/#268/#269), supplier-classification stack (#243/#270), Business-profile stack (#237/#271), and the already-merged registration identity foundation. The stacked predecessor PRs remain open/unmerged; do not merge them independently while #272 is the consolidated candidate.
- **Latest exact-head validation:** branch head `3f0602a59b3ef1e0af485156c22994159d970c26` passed both `quality` and `web-quality` in [GitHub Actions run #43057033042](https://github.com/zaidhqdev-sys/GHM/actions/runs/43057033042). The run includes build, complete tests, disposable PostgreSQL migration and authorization qualifications, gateway principal qualification, and web quality. This is CI/disposable qualification, not production qualification.
- **Signed actor assertions:** all current gateway feature wrappers (capability governance, supplier classification, Business profile, registration identity, and actor self-identity) require one-use HMAC-SHA256 assertions bound to account ID, exact operation, issue time, and nonce. The gateway signs only the actor ID obtained from its ES256-verified GHM access token. The protected database secret remains unprovisioned in production; CI keys are disposable only.
- **Fail-closed routing:** capability administration, supplier classification, Business profile writes, and Business registration identity GET/PUT use the Actor Gateway boundary. In production, missing gateway configuration must fail closed; registration identity has an explicit non-overridable production requirement. Do not restore a legacy direct-database fallback.
- **Critical live database blocker:** read-only inspection found broad CREATEROLE/ADMIN OPTION authority associated with the effective production application role and a PostgreSQL 18 automatic postgres-granted ADMIN membership on `ghm_actor_gateway`. Keep migration guards strict. Render human support has been contacted and the response is pending; no production role/grant change is authorized or performed.
- **Backup protection:** no 10 November pre-role-change recovery point has been verified. The only identified Render backup and readable local archive are dated 4 November; neither is an adequate recovery point for subsequent work. Do not perform production role, privilege, migration, or deployment changes until a fresh current backup is obtained and its integrity/recoverability is verified.
- **Cost constraint:** no paid Render services, upgrades, or recurring infrastructure spend until product revenue can fund them. If free-tier hosting cannot meet security and availability requirements, keep production rollout blocked rather than weakening controls.
- **Production status:** no Actor Gateway service deployment, production HMAC secret provisioning, production migration, manual legacy grant cutover, or PR merge has occurred. Existing legacy access grants remain untouched pending a proven gateway path and separate authorization.

The detailed operational evidence, support escalation, backup warning, and next-step sequence are maintained in [HANDOVER_2026-11-11_ACTOR_GATEWAY_PRODUCTION_READINESS.md](./HANDOVER_2026-11-11_ACTOR_GATEWAY_PRODUCTION_READINESS.md). This PR branch is not yet mainline authority; the above records the current candidate and must not be read as proof that production is migrated.


## 2026-11-11 â€” v2 request-context-bound Actor Gateway assertions

This section supersedes the earlier dated notes above that describe the database assertion as binding only the actor ID, operation, issue time and nonce. That was the previous design; it is no longer the current PR candidate.

The source review identified that an otherwise valid, unused one-use assertion could be presented with a different business ID, capability ID or payload because the HMAC did not include those arguments. The wrapper's own authorization checks still applied, but the signed proof was not tied to the exact request. This was corrected in forward-only migration `20261111060000_bind_gateway_assertions_to_request_context.sql` and the matching gateway readers:

- Assertions now use version `ghm-actor-gateway:v2` and sign actor ID, exact operation, issue time, nonce, and the UTF-8 bytes of a serialized request-context object.
- Each database wrapper recomputes the expected JSONB context from its actual SQL arguments and rejects a mismatch before performing the operation. This binds capability IDs and draft/transition fields, supplier business ID and boolean, Business profile business ID and full patch, registration business ID and all registration fields, and the empty context for self-identity/list operations.
- The database verifier enforces an explicit nine-operation allowlist, rejects a null operation, caps context size at 32 KiB, retains the 60-second validity window, checks the full 32-byte HMAC before branching, and retains one-use nonce replay protection.
- The gateway readers create the assertion context and pass it with the signature in the same database transaction. The serialized context is signed exactly as sent; PostgreSQL's JSONB comparison verifies semantic equality with the actual arguments.
- The Business profile database wrapper now rejects both `isSupplier` and `is_supplier`. Supplier classification can only use its dedicated signed operation, not the profile wrapper.
- Disposable qualifications now explicitly attempt capability argument substitution, registration target substitution, registration payload substitution, profile patch substitution, and supplier boolean substitution. Those mismatches must fail with SQLSTATE 42501 before the mutation.
- The actor-principal, capability catalogue, legacy capability cutover, supplier-classification and Business profile qualification scripts have all been updated to call the v2 signatures. The CI qualification does not retain old wrapper signatures as a compatibility escape hatch.

**Validation:** exact code head `5a846df7f8d107eb1c2c99654b11c344bd7ed06a` passed both `quality` and `web-quality` in [GitHub Actions run #43065388570](https://github.com/zaidhqdev-sys/GHM/actions/runs/43065388570). This run applied the complete migration chain to disposable PostgreSQL 18, built the project, passed the full test suite, gateway-principal qualification, capability catalogue qualification, disposable legacy cutover qualification, supplier classification qualification, Business profile qualification, commercial settlement qualification, migration audit and runtime boundary verification.

**Scope and remaining blockers:** this is repository code and disposable CI only. No production migration, HMAC secret provisioning, role/grant change, Render service/environment change, deployment, or manual legacy grant cutover has occurred. The live production role model remains blocked on Render's response. No verified 10 November backup exists; the 4 November recovery point is stale and must not be used as a rollback point for later work. No paid infrastructure is permitted until revenue can fund it. PR #272 remains open and unmerged.


## 2026-11-11 â€” nonce retention boundary and HMAC rotation review

A further review found that the nonce row expiry had been calculated as `issued_at + 60 seconds`, while the verifier accepts assertions within a 60-second clock-skew window. Near the end of that acceptance window, cleanup could therefore consider a nonce expired before the assertion itself was fully outside the accepted window. The nonce expiry is now calculated as `GREATEST(clock_timestamp(), to_timestamp(issued_at)) + interval '60 seconds'`, so the nonce remains stored for at least 60 seconds after first acceptance, including for assertions whose issue time is near the edge of the accepted past/future window.

- Applied the corrected retention expression in all four ordered migrations that define the v1 assertion verifier and in the final v2 request-context migration. This keeps intermediate migration states safe if a later migration fails.
- Added an index on `ghm.actor_gateway_capability_assertion_nonce(expires_at)` so expiry cleanup does not require a full table scan as request volume grows.
- Added migration-contract checks across all four earlier definitions and the final v2 definition.
- Extended the disposable actor-gateway qualification: it signs an assertion with an issue time 30 seconds in the past, executes it, and verifies the nonce remains stored for more than 58 seconds from the time of the check. This distinguishes the corrected retention from the old issue-time-based expiry.

**Validation:** current code head `7213dcc280da652d8913944136e3b312fb7e0638` passed both `quality` and `web-quality` in [GitHub Actions run #43067027027](https://github.com/zaidhqdev-sys/GHM/actions/runs/43067027027). The run applied the complete PostgreSQL 18 migration chain, passed the full test suite and all actor-gateway, capability, supplier, Business profile, registration, cutover and runtime-boundary qualifications.

### HMAC assertion-key rotation limitation

The current HMAC verifier uses one protected singleton secret row and one gateway environment secret; unlike the ES256 verifier, it has no key ID or previous-key overlap. A rotation is therefore currently a coordinated maintenance-window operation: stop the gateway, update the protected database secret and gateway environment secret as a matched pair, restart, then verify the signed path before restoring traffic. Do not rotate one side while the gateway is serving requests. Before production provisioning, the rotation and rollback procedure must be documented and the previous secret held in approved secure custody; alternatively, add key IDs and dual-key verification before production if no-downtime rotation is required. No production HMAC secret has been generated or provisioned, so this is a design gate, not a live outage.

No production migration, role/grant change, secret provisioning, Render service/environment change, deployment, or manual legacy cutover occurred. PR #272 remains open and unmerged. The production database privilege issue and missing fresh backup remain blockers; no paid infrastructure is permitted until revenue can fund it.


## Actor Gateway request-context substitution qualification â€” 2026-11-11

The v2 signed request-context implementation is present in migration `20261111060000_bind_gateway_assertions_to_request_context.sql`. Its database wrappers compare signed context against actual SQL arguments. The disposable qualification scripts have been extended with independent negative cases for capability update target and payload substitution, capability lifecycle target and transition-payload substitution, supplier Business-ID substitution, and Business-profile Business-ID substitution. Existing capability-create, supplier-boolean, and profile-patch substitution checks remain.

These newly added negative cases are pending exact-head CI and must not be described as passed until the full disposable PostgreSQL qualification and both CI jobs succeed on the latest PR head. Production remains blocked on Render's supported role-model resolution and a fresh verified backup; the 4 November backup is not a valid pre-change recovery point for the 10 November role work. PR #272 remains open and unmerged. No production state or paid infrastructure was changed.


## Actor Gateway request-context substitution qualification â€” exact-head pass (2026-11-11)

Exact PR head `b7f3f2f2d8a9d18a023af86bf7a88f7e40016c6d` passed GitHub Actions run #2862 (`43071811499`): both `quality` and `web-quality` succeeded. The disposable PostgreSQL qualification included the new capability update target/payload, capability lifecycle target/status, supplier Business-ID, and Business profile Business-ID substitution negative tests, alongside the existing creation-payload, supplier-boolean, and profile-patch substitution cases. Full build, migrations, test suite, capability governance/lifecycle, supplier, Business profile, payment settlement, migration policy, and runtime-boundary checks passed.

This is bounded evidence for the exercised code and disposable database fixtures, not a declaration of overall production readiness. PR #272 remains open and unmerged. Render role-model resolution and a fresh verified backup remain production blockers; the 4 November backup is not a valid pre-change recovery point for the 10 November role work. No production state or paid infrastructure was changed.


## Actor Gateway qualification extension â€” registration update target substitution (2026-11-11, CI pending)

The disposable actor-gateway principal qualification now also signs a Business registration update for one fixture Business and attempts to invoke it against a second fixture Business ID. The expected result is SQLSTATE `42501`. Existing registration read target-transplant and registration update payload-substitution cases remain. This new negative case is pending exact-head CI and is not yet reported as passing. No production state or paid infrastructure was changed.


## Actor Gateway registration update target substitution â€” exact-head pass (2026-11-11)

The new registration update target-substitution negative case passed on exact PR head `cd591533b5130b560c58ffefc268fe416bbfa59c`, GitHub Actions run #2870 (`43074793542`). Both `quality` and `web-quality` succeeded. The disposable actor-gateway principal qualification rejected an update assertion signed for one Business when invoked with a second Business ID (SQLSTATE `42501`). Existing registration read target-transplant and update payload-substitution cases also passed.

This is evidence for the tested path, not a blanket production-readiness claim. PR #272 remains open and unmerged. Production role-model resolution from Render and a fresh verified backup remain blockers. No production state or paid infrastructure was changed.


## 2026-11-11 â€” Cloudflare Pages pull-request preview status

The Cloudflare Pages integration has reported a successful **pull-request preview deployment** for commit `29d95abb600fbaa341fd0e08c17dd7bbd2e91fd7`, preview URL: https://16db3a85.ghm-cu1.pages.dev. This is a PR preview, not evidence of a production-domain deployment or production traffic cutover. The preview is an externally hosted build generated by the repository's Cloudflare Pages integration; distinguish it from Render Actor Gateway service deployment and from a production release.

At this check, PR #272 remained open and unmerged. Exact-head GitHub Actions run #2873 (`43075067314`) was still in progress: `web-quality` had passed and `quality` was progressing through disposable PostgreSQL qualifications. No production migration, role/grant change, secret provisioning, Render service change, or paid infrastructure was introduced.


## Actor Gateway registration legacy RPC cutover â€” added, CI pending (2026-11-11)

Read-only source review found that `ghm.read_business_registration_identity` and `ghm.update_business_registration_identity` remained executable by `ghm_runtime` despite the new signed gateway wrappers. The production HTTP route fails closed, but direct database EXECUTE would remain a bypass for a compromised runtime process.

Added manual cutover `database/cutovers/20261111020000_revoke_legacy_registration_identity_runtime.sql` to revoke direct legacy function execution from PUBLIC, runtime, migrator and gateway roles while preserving gateway wrapper execution as `ghm_actor_gateway`. Disposable qualification now applies the cutover and checks that runtime direct calls are denied while signed gateway calls remain functional. The migration-contract test guards the cutover contents.

New cutover qualification is pending exact-head CI. The SQL is manual-only and has not been applied to production. Production remains blocked on Render role-model resolution and a fresh verified backup. No production state or paid infrastructure changed.


## Registration legacy RPC cutover â€” exact-head qualification passed (2026-11-11)

Exact code/test head `9f69d17ef362cc01e45fe151609101893104747a` passed GitHub Actions run #2891 (`43076550978`), with both `quality` and `web-quality` successful. The disposable Actor Gateway principal qualification applied `database/cutovers/20261111020000_revoke_legacy_registration_identity_runtime.sql`, denied direct legacy registration read/write execution to `ghm_runtime`, and confirmed signed gateway registration read/write still worked. Full build, migrations, test suite, all other PostgreSQL qualifications, migration policy and runtime-boundary checks passed.

Cloudflare Pages reported a successful PR preview for this commit at https://7d9a60be.ghm-cu1.pages.dev. Preview only; no production release. PR #272 remains open and unmerged. The manual cutover has not been applied to production. Render role-model resolution and a fresh verified backup remain release blockers. No production state or paid infrastructure changed.


## 2026-11-11 â€” follow-on legacy RPC actor-binding gaps remain open

At the time of this source audit, three remaining SECURITY DEFINER functions were executable by `ghm_runtime` and trusted a caller-supplied actor/verifier ID:
- `ghm.replace_business_capability_assertions(bigint,bigint,jsonb)`
- `ghm.transition_business_capability_verification(bigint,text,text,bigint,text)`
- `ghm.transition_business_capability_evidence(bigint,text,bigint,text)`

Their membership/admin/self-verification rules are meaningful, but do not cryptographically prove that the supplied ID is the authenticated caller if the runtime database credential is compromised. Existing HTTP routes do check the verified JWT context and service role; direct database EXECUTE bypasses those checks. Evidence submission's direct runtime INSERT with `submitted_by=context.userId` was a separate path identified in that same audit; it is now included in the signed gateway implementation and manual cutover qualified below. Founder directory review remains deliberately disabled and its runtime review EXECUTE grants are revoked.

Remediation required signed gateway operations, bearer-token forwarding from existing routes, fail-closed clients, exact-context assertions, disposable PostgreSQL negative tests and a manual-only privilege cutover. That implementation and its exact-head disposable qualification are now complete; the earlier statement that no implementation existed is superseded by the status below. The manual-only cutover remains unapplied in production. See `docs/HANDOVER_2026-11-11_ACTOR_GATEWAY_PRODUCTION_READINESS.md` for full details. Production remains untouched; Render role-model resolution and a fresh verified backup remain release blockers.


## 2026-11-11 â€” Business Capability mutation Actor Gateway qualification passed

Latest qualification head `ccb194905d320602c476e54808ce1985b901f39d` passed GitHub Actions run #3013 (`43087190865`) with both `quality` and `web-quality` successful.

The branch now implements signed gateway wrappers and authenticated Actor Gateway routes for Business Capability assertion replacement, administrator verification, evidence review and evidence submission. The gateway derives actor/verifier/submitted_by identity from the verified JWT actor and binds the full operation payload to the v2 HMAC assertion context. Evidence DTOs are returned by the SECURITY DEFINER gateway wrappers; the Actor Gateway database principal does not need direct evidence-table SELECT.

The exact-head checks passed:
- TypeScript build, full migration application and complete test suite.
- Resource API tests for bearer-token forwarding to all four signed gateway operations, role checks and fail-closed behavior when the gateway is required but unavailable.
- Disposable PostgreSQL manual cutover qualification: runtime cannot execute the legacy mutation RPCs or any of the four new signed gateway wrapper functions, insert evidence rows directly, or access the evidence sequence.
- Signed gateway replacement, administrator verification, evidence submission and administrator evidence review remain successful after the cutover.
- Payload/target substitution, replay, non-management membership, non-admin verification and non-admin evidence review denials.
- Actor provenance, evidence DTO compatibility and post-cutover role privilege matrix.
- Migration audit policy and runtime boundary verification.

The disposable qualification applies `database/cutovers/20261111030000_revoke_legacy_business_capability_runtime_mutations.sql` only to the CI disposable database. It has not been applied to production.

Production remains untouched. PR #272 remains open and unmerged. Render role-model support and a fresh verified production backup remain release blockers. No paid infrastructure was introduced.


## 2026-11-11 â€” broader migration security inventory in progress

A full recursive repository-tree inventory was started on PR #272. At audited source head `ee753ba8c6cb4a48c3ff1d46c1fe9fde6eaadbf2`, the tree contained 115 SQL migration files. A first-pass scan across the full migration directory identified additional actor-ID SECURITY DEFINER candidates outside the already qualified Actor Gateway batch: Business Hours replacement, Saved Business create/delete, Campaign create/update and Trust Score calculation. Their current application repositories pass the authenticated `AuthContext.userId`, but the legacy SQL functions accept that ID as a caller-supplied argument and still require effective ACL/cutover reconciliation.

The scan also identified direct runtime SELECT/INSERT/UPDATE grants on `ghm.account_onboarding_progress`; its current repository derives account_id from AuthContext, but the database ACL does not enforce per-account ownership. Storage deletion's SECURITY DEFINER persistence function is currently called only after actor-scoped metadata retrieval and application authorization; all callers and the direct-runtime threat model still need reconciliation. Auth lifecycle functions are also under review; preserve login, registration, refresh and recovery flows while tracing server-only call paths.

Detailed evidence and next steps are recorded in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`. This is a first-pass inventory, not a completed audit or proof of effective final ACLs. No production changes or manual cutovers were performed. PR #272 remains open and unmerged; the handover update is on its branch. Earlier CI results are not assumed to qualify the new documentation head. Production still requires Render role-model resolution and a fresh independently verified backup. PayFast and approved legal-document work remain parked.


## 2026-11-11 â€” Saved Business database actor-provenance qualification corrected

A security re-review found that the historical Saved Business PASS proves the tested application path, not database-level tenant isolation. `ghm_runtime` can directly SELECT `ghm.saved_business` across accounts and can execute legacy SECURITY DEFINER create/delete functions that trust caller-supplied account IDs. Existing cross-account tests use another AuthContext through the repository and do not exercise direct runtime SQL. `docs/architecture/SAVED_BUSINESS_QUALIFICATION.md` now marks database actor provenance OPEN / NOT QUALIFIED while preserving the historical application-path PASS.

The next implementation batch is specified in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`: authenticated Actor Gateway list/get/create/delete; signed v2 assertions binding actor, operation and full context; gateway-only SECURITY DEFINER wrappers; production fail-closed Resource API forwarding; manual-only cutover revoking direct runtime SELECT and legacy function execution; disposable PostgreSQL negative/positive qualification. The existing Saved Business contract, eligibility, duplicate semantics, DTOs and ordering must remain unchanged. No code implementation or production cutover is claimed yet.

Latest handover commit: `e6fe13f5ba939a6219a56255e99b9c6c10cf5e19`. PR #272 remains open and unmerged. Recheck exact-head CI before treating this documentation head as qualified. Production remains blocked on Render role-model resolution and a fresh independently verified backup.


## 2026-11-11 â€” Saved Business signed Actor Gateway implementation in progress

The database actor-provenance remediation is no longer design-only. PR #272 now contains the signed v2 HMAC migration wrappers for Saved Business list/get/create/delete, the separate manual-only runtime cutover, Actor Gateway reader/routes, Resource API bearer-forwarding client/router integration, route/client and SQL contract tests, and a disposable PostgreSQL cutover qualification script wired into CI. The gateway derives the actor from the verified ES256 access-token subject; callers cannot submit an account ID. The manual cutover revokes direct runtime table reads and legacy mutation function execution but remains unapplied outside disposable CI.

Status is IMPLEMENTED / QUALIFICATION PENDING. No successful exact-head CI or new disposable PostgreSQL qualification result has yet been observed at this checkpoint. Saved Business's historic application-path PASS is retained, but database actor provenance remains OPEN until exact-head CI and disposable PostgreSQL positive/negative tests pass. Details: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md` and corrected `docs/architecture/SAVED_BUSINESS_QUALIFICATION.md`.

No production database permissions, migration, secrets, services or application data were changed. PR #272 remains open and unmerged. Production remains blocked on Render role-model resolution and a fresh independently verified backup.


## 2026-11-11 â€” Saved Business gateway cutover qualification runner wired into CI

The new disposable PostgreSQL runner is now included in CI. It verifies runtime, gateway and migrator identity separation; applies the manual Saved Business cutover only to disposable PostgreSQL; denies runtime direct table SELECT (including column-level SELECT), legacy create/delete function execution and sequence access; verifies gateway-only wrapper privileges; and exercises signed list/get/create/delete, cross-account isolation, actor substitution, payload/target substitution and replay denial. Latest implementation/test/CI wiring commit is `b51e12bc684ed8e88b34815dbd128f51ec4c18e4`; exact-head GitHub Actions run #3067 (`43089884203`) was in progress at the time of this note. No qualification pass is claimed until the full run succeeds.

Production remains untouched. Manual cutover is not authorized for production. PR #272 remains open and unmerged.


## 2026-11-11 â€” Saved Business qualification harness failure and correction

The first Saved Business cutover qualification attempt failed in its catalog inspection after the manual cutover had successfully denied runtime direct table reads, legacy mutation RPCs and sequence access. The inspection query ran as `ghm_migrator` after `SET ROLE ghm_schema_owner` had ended, so PostgreSQL denied schema resolution. This was a harness failure, not a security pass. The runner was corrected to perform table/column/function privilege introspection through the schema-owner role, strip nested BEGIN/COMMIT when applying the manual cutover inside its controlled test transaction, and use a separate eligible Business fixture for nonce replay tests so the uniqueness constraint cannot mask replay validation.

Latest runner fix: `55665af44e741829ff72f07580b73119339d3f53`; exact-head GitHub Actions run #3083 (`43090261075`) was in progress at this checkpoint. Await the new Saved Business cutover qualification step; no pass is claimed. Full detail: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-11 â€” Saved Business database actor gateway qualified

Implementation head `55665af44e741829ff72f07580b73119339d3f53` passed GitHub Actions run #3083 (`43090261075`): both `quality` and `web-quality` succeeded. The full build/test suite and new disposable PostgreSQL Saved Business cutover qualification passed. The qualification applied the manual cutover only to disposable PostgreSQL and proved runtime direct table/column SELECT, legacy create/delete RPC execution and sequence access denied; signed gateway list/get/create/delete succeeded; cross-account isolation held; actor substitution, assertion replay and request-target substitution were denied. Resource API tests cover bearer forwarding and fail-closed behavior.

Saved Business database actor provenance is now IMPLEMENTED / QUALIFIED. Its qualification record is `docs/architecture/SAVED_BUSINESS_QUALIFICATION.md`; full evidence and the earlier harness correction are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`. The production cutover remains unapplied and separately gated by Render role-model resolution, a fresh independently verified production backup and explicit approval. No production changes were made. PR #272 remains open and unmerged.


## 2026-11-11 â€” Follow-on database actor-provenance findings

Source audit at the current PR head confirmed runtime-callable SECURITY DEFINER functions still trust caller-supplied `p_account_id` for Business Hours replacement, Trust Score calculation, Campaign create/update and Business Logo binding. Runtime also has direct SELECT on Business Hours, Trust Score and Campaign tables, bypassing application membership/public-projection filters when the database credential is used directly. These are OPEN database-boundary findings; existing resource qualification proves application paths, not forged-actor resistance or row-scoped database reads. Full evidence and exact migration/source paths: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

No implementation or production privilege change was made for these findings. Next work is a bounded gateway migration beginning with one resource family, then matching direct-read revocation only after its authorized read projection is implemented and qualified. Campaign contract wording also needs reconciliation: current HTTP router exists despite a stale historical 'no HTTP routes' sentence. Business Logo full upload/replace/clear lifecycle remains unqualified. No production cutover, no merge.


## 2026-11-11 â€” Business Hours signed replacement gateway implementation

The first bounded follow-on remediation now routes Business Hours replacement through a JWT-authenticated Actor Gateway and signed v2 database assertion. The new gateway wrapper binds the authenticated actor, target Business ID and exact schedule payload; it delegates to the existing domain function with the verified actor. Production fails closed if the gateway is unavailable/unconfigured. The separate manual cutover revokes legacy runtime execution only after qualification and approval. A disposable PostgreSQL runner and CI step have been added, but exact-head qualification is still pending.

The Business Hours direct table SELECT grant has intentionally not been revoked yet because authorized member and public reads still use the Resource API repository. This remains an OPEN read-boundary finding pending a separate projection/gateway design. No production changes, no merge. Full implementation details and qualification criteria: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-11 â€” Business Hours signed replacement gateway qualified

Business Hours mutation actor provenance passed on implementation head `b4663cb95e90b5f6633c871356b8c818c7a86814`, GitHub Actions run #3134 (`43092443886`): `quality` and `web-quality` both passed, including the full test suite and disposable PostgreSQL cutover qualification. Logs explicitly confirm legacy runtime replacement denied, signed replacement and actor provenance passed, actor/target substitution and nonce replay denied, runtime cannot execute the gateway wrapper, and the post-cutover function ACL is correct. Manual cutover ran only on disposable localhost PostgreSQL. Full evidence: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

Business Hours replacement is IMPLEMENTED / QUALIFIED. Direct runtime SELECT remains OPEN and intentionally unchanged because member/public read paths still require a gateway projection. Current branch head advanced to `b24c820e` for an additional reader HMAC test and npm test inclusion; exact-head CI is pending. No production changes, no production cutover, no merge.


### Business Hours exact-head CI confirmation

Follow-up head `b24c820e3221e06aa85cbf9bf43a24dba6ccba35`, including the reader HMAC/context/rollback tests in `npm test`, passed exact-head GitHub Actions run #3136 (`43092456034`): both `quality` and `web-quality` succeeded. The Business Hours replacement mutation remains IMPLEMENTED / QUALIFIED. Direct runtime table SELECT remains OPEN pending a separately qualified member/public read projection. Production remains untouched.


## 2026-11-11 â€” Business Hours database boundary fully qualified

Business Hours signed replacement, authenticated member read and approved public read projection are now IMPLEMENTED / QUALIFIED on exact head `67d7049ec2f8fa8727475158558fb23f8724ab0d`, GitHub Actions run #3166 (`43093547768`): both quality jobs, full test suite, migration chain and disposable PostgreSQL qualification passed. The qualification proved runtime direct table SELECT, sequence access and legacy replacement EXECUTE denied; signed mutation/member read succeeded; cross-account read, actor substitution, target substitution and assertion replay were denied; approved public schedule projection remained available; and runtime could not execute gateway-only wrappers.

Manual cutover revokes runtime direct table SELECT, sequence access and legacy replacement EXECUTE but was applied only to disposable CI PostgreSQL. It remains unapplied in production. Production remains blocked on Render role-model resolution, a fresh independently verified backup and explicit approval. Detailed evidence: `docs/architecture/BUSINESS_HOURS_QUALIFICATION.md` and `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

No production changes and no merge.


## 2026-11-11 â€” Trust Score signed calculation gateway implementation

Trust Score calculation now has a signed Actor Gateway path: `trust.score.calculate` assertion, gateway-only SQL wrapper binding verified actor + exact Business ID, JWT-derived Actor Gateway route, Resource API bearer-forwarding client, production fail-closed behavior, manual-only legacy EXECUTE revocation, and disposable PostgreSQL qualification script/CI wiring. Migration contract and reader HMAC/rollback tests are included in `npm test`.

Status: IMPLEMENTED / QUALIFICATION PENDING on head `34172a7057a56ed027a0baead9640a3a835f7b59`, GitHub Actions run #3198 pending. Do not close until exact-head CI and disposable PostgreSQL qualification pass. Direct runtime SELECT on `ghm.trust_score` remains OPEN and unchanged pending safe public/member read projections. No production changes or merge.


## 2026-11-11 â€” Campaign contract HTTP wording reconciled

Corrected stale contradictory wording in `docs/architecture/CAMPAIGN_OPERATION_CONTRACT.md`: the bounded authenticated Campaign `read` / `create` / `update` HTTP routes are separately approved and implemented, despite older section 12/14 language claiming no HTTP routes. The contract now preserves no public/anonymous read and prohibits additional routes beyond the approved bounded surface. No runtime code changed.


## 2026-11-11 â€” Trust Score calculation actor gateway qualified

Trust Score calculation passed exact-head GitHub Actions run #3198 (`43094248583`) on implementation head `34172a7057a56ed027a0baead9640a3a835f7b59`. Both quality jobs, full test suite, complete migration chain and disposable PostgreSQL cutover qualification passed. The logs confirm legacy runtime calculation EXECUTE denied, signed calculation + actor provenance passed, actor/target substitution and assertion replay denied, runtime gateway-wrapper EXECUTE denied, and post-cutover function ACL passed. Manual cutover was applied only to disposable CI PostgreSQL.

Trust Score calculation mutation is IMPLEMENTED / QUALIFIED. Direct runtime SELECT on `ghm.trust_score` remains OPEN pending public/member read projections. Evidence: `docs/architecture/TRUST_SCORE_QUALIFICATION.md` and the full security handover. Production remains untouched; no merge.


## 2026-11-11 â€” Business Logo binding gateway implementation

Audit confirmed active Business Logo PUT/DELETE routes call the SECURITY DEFINER `ghm.set_business_logo_object` directly with `context.userId` from the Resource API runtime. A signed Actor Gateway path now binds the verified actor, Business ID and nullable storage object ID; the original bearer token is forwarded, production fails closed, and the existing object validation / cleanup flow remains in place. A separate manual-only cutover revokes runtime EXECUTE on the legacy binding function; the approved public logo getter remains available.

Status: IMPLEMENTED / QUALIFICATION PENDING. Disposable PostgreSQL runner and CI step are wired; wait for exact-head test suite and qualification pass. No production changes or merge.


## 2026-11-11 â€” Trust Score read-boundary implementation in progress

Trust Score direct-read replacement is now implemented but not yet qualified. Signed `trust.score.read` gateway get/list operations preserve active + verified + approved public visibility and active owner/administrator member visibility. Public runtime reads use SECURITY DEFINER `get_public_trust_score` / `list_public_trust_scores` projections. The manual cutover now revokes runtime direct SELECT and sequence access as well as legacy calculation EXECUTE. Resource API authenticated GET routes forward the bearer token through the Actor Gateway and fail closed in production. Disposable qualification now checks private member visibility, unrelated-account denial, public projections, and direct runtime SELECT/sequence denial.

Status: IMPLEMENTED / QUALIFICATION PENDING; exact-head CI pending. The earlier Trust Score calculation mutation-only qualification remains passed but does not cover this new read boundary. No production changes or cutover. Full evidence: `docs/architecture/TRUST_SCORE_QUALIFICATION.md` and `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-11 â€” Shared storage metadata actor boundary identified

The active storage metadata layer still relies on the shared runtime credential being trusted. `storage_get_object(bigint,bigint)` accepts caller-supplied account ID; `storage_create_pending` accepts caller-supplied tenant/resource identity; and `storage_mark_available`, `storage_mark_deletion_pending`, `storage_mark_deleted` accept object IDs without a signed actor assertion. The application enforces tenant/membership checks before invoking them, but direct runtime callers can bypass those checks. Existing storage qualification does not test forged actor or direct cross-tenant lifecycle calls. This is a separate OPEN workstream and is NOT closed by the Business Logo binding gateway. Full source evidence and next steps: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

Do not revoke current storage lifecycle function EXECUTE until the complete upload/complete/access/delete flows have signed gateway replacements and disposable PostgreSQL qualification. No production changes.


## Saved Business product semantics

Saved Business is the user's personal favourites/bookmarks feature: users save a Business for quick access later. The signed gateway implementation preserves save/remove/list/retrieve for the user's own favourites and does not turn it into a Business-owned or administrative feature. Full handover clarification is in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-11 â€” Full migration security inventory checkpoint

Recursive branch inventory at the 2026-11-11 22:55 UTC checkpoint: 125 migration SQL files + 7 manual cutover SQL files (the additional migration restricts runtime execution of QuoteFlow migration-only account provisioning). Source marker scan identified open groups beyond the signed gateway batches: (1) storage metadata lifecycle SECURITY DEFINER functions still runtime-executable and dependent on app authorization; (2) Campaign create/update SECURITY DEFINER functions accept caller-supplied account IDs and Campaign table SELECT is runtime granted, though the live router derives actor from AuthContext; (3) internal authentication SECURITY DEFINER functions accept account/session IDs but serve pre-JWT login/registration/refresh/recovery flows and require a separate internal-auth authority review, not a blind Actor Gateway conversion. Historical directory/capability grants must be reconciled with later cutovers and actual role memberships. Provider/payment settlement and Connect integration final ACLs also need effective-grant verification.

This is a migration-source marker inventory, NOT a completed effective ACL audit. Production grants, PUBLIC inheritance, role memberships, default privileges, function ownership and runtime call reachability remain to be reconciled against disposable PostgreSQL. Proposed storage signed gateway migration/cutover failed to commit because GitHub returned a retriable write error; no storage implementation is present on the branch. Full details: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-11 â€” Internal authentication authority audit: QuoteFlow migration provisioning

The full migration-security handover now records a source-traced authority finding: `auth_provision_migration_account(text,text,text,text)` is explicitly migration-only, but earlier migrations and the later external-identity table ACL migration granted it to `ghm_runtime`. The only concrete direct caller found was the disposable database qualification script; no production HTTP route or concrete application migration-store wiring was found in the inspected source tree. The TypeScript migration service is an abstraction, not proof of a live production caller.

A bounded migration now revokes PUBLIC and runtime EXECUTE while preserving the `ghm_schema_owner`-owned function for controlled migrator use. The DB qualification runner has been changed to require runtime denial and perform provisioning through a migrator connection with `SET LOCAL ROLE ghm_schema_owner`. This preserves idempotency, provider validation, concurrency and rollback checks without exposing the migration primitive to the application role.

**Status: IMPLEMENTED ON OPEN PR BRANCH / EXACT-HEAD QUALIFICATION PENDING.** PR #272 remains open and unmerged. The current code/test head before this handover-only documentation commit is `1478452aad96dc42bce3fc8d95c4fe832b51e19e`; that head had no workflow run returned by the commit-run lookup. The earlier success run #43105997182 belongs to the previous head and does not qualify this change. No production ACL, database, role, deployment, secret or data was changed.

`auth_bootstrap_external_identity` and `auth_link_external_identity` remain separate open questions. Connect authorization binding explicitly sets `allowBootstrap:false`; migration reconciliation remains an abstraction without concrete production store wiring found in the inspected source tree, while existing persistence DB tests exercise external linking through runtime. Do not revoke either function until their intended callers and effective ACLs are reconciled. Continue the full auth ACL review without breaking login, registration, refresh, logout, password recovery or QuoteFlow reset.

Detailed caller evidence, exact migration/script paths, commit SHAs and next actions are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`. The 125/7 count is the PR branch inventory, not a claim that all effective ACLs or all repository documentation are fully reconciled.



## 2026-11-11 â€” Correction: migration provisioning qualification is now part of npm test

The earlier checkpoint's claim that CI already invoked the migration provisioning DB qualifier was incorrect. The command existed in `package.json` but was not called by `.github/workflows/ci.yml`. This has now been corrected by appending a syntax check and the DB qualifier to the existing `npm test` command, which CI already runs after applying migrations. The qualifier accepts the workflow's `GHM_QUALIFICATION_DATABASE_URL` as its runtime URL and skips only when both DB URLs are absent locally. Cleanup uses separate parameterized statements.

Latest code/test head: `942203c53c94e81dabdef76895ac2220d48dbb25`. Exact-head workflow run #43115856824 was queued at the checkpoint; no pass is claimed. Earlier successful branch runs predate the qualification wiring. Full correction and exact commits are in the migration-security handover. No production changes.



## 2026-11-11 â€” Internal-auth call-path audit and provisioning qualification correction

The detailed handover now maps the live pre-JWT callers for account registration, password lookup/rehash, session creation, refresh rotation, recovery issuance/redemption, logout and QuoteFlow migration reset. Several functions still accept account/session identifiers even though their legitimate application callers derive those values only after password verification, token possession or enrollment lookup. Preserve these flows; do not blanket-revoke the remaining auth RPCs. A dedicated internal-auth authority design and database qualification are still required.

The first CI run after adding the migration-provisioning DB qualifier passed the normal test suite (884/884) but the new script failed because it expected `ghm_db` while CI correctly uses `ghm_disposable_test`. Corrected to use the configured qualification/migration database name in commit `c71f795d92a5a500fd544420dad1845553d9a5f9`. Exact-head runs #43116108337 and #43116117596 were still in progress at the checkpoint; no qualification pass is claimed. See the full security handover for call paths and exact evidence.



## 2026-11-11 â€” QuoteFlow migration provisioning DB qualifier passed inside npm test

The bounded runtime EXECUTE revocation for `auth_provision_migration_account` is now covered by the integrated database qualification. On code/test head `c71f795d92a5a500fd544420dad1845553d9a5f9`, run #43116117596 completed the `Test suite` step successfully. The npm test command now runs the normal 884-test suite, syntax-checks the dedicated provisioning DB qualifier, and executes it using CI's disposable runtime/migrator URLs. The overall workflow remains in progress in later qualification steps; do not treat the whole PR as fully qualified yet. Subsequent documentation-only commits advanced PR head to `cd7eff3a907e5b68621c46f85aea7c89873328a5`. Full detail is in the security handover.



## 2026-11-11 â€” QuoteFlow migration provisioning runtime ACL remediation qualified

The new migration-only account provisioning privilege boundary passed exact-head GitHub Actions PR run #43116117596 on code/test head `c71f795d92a5a500fd544420dad1845553d9a5f9`. Both `quality` and `web-quality` succeeded, including the complete disposable migration chain, full 884-test suite, and the new DB qualification integrated into `npm test`. The qualification proves runtime EXECUTE denial and direct-call rejection while the migrator/owner path retains account+mapping creation, idempotency, provider validation, concurrency and rollback.

Status: IMPLEMENTED / DISPOSABLE QUALIFICATION PASS; PRODUCTION CUTOVER NOT PERFORMED. PR #272 remains open and unmerged. This evidence is for code/test head `c71f795d`; subsequent commits were documentation-only and require their own CI check. No production roles, grants, database, secrets, deployment or data changed. Full evidence: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.



## 2026-11-11 â€” External identity linking moved to migrator authority

A separate source-traced finding showed `auth_link_external_identity(provider, subject, account_id)` accepts a caller-selected account ID and has no active Connect authorization-binding caller. The active Connect path performs identity lookup and sets `allowBootstrap:false`; QuoteFlow migration reconciliation currently exposes only a store abstraction, with no concrete production store wiring found. The general runtime AuthPersistence interface/method and its DB tests were the concrete runtime call path.

A new migration revokes PUBLIC and runtime EXECUTE. The runtime AuthPersistence link method has been removed; database tests now call the SQL function using the migrator connection after `SET LOCAL ROLE ghm_schema_owner`, preserve all existing link semantics, and assert runtime direct calls are denied. Obsolete test mocks were removed.

Current code/test head `6c6e20ca7d276c1153e2775968472d13a3d0ea08`: build, 126-migration disposable apply, full test suite, and web-quality all passed in run #43116910520; later disposable qualification steps were still running at this checkpoint. Inventory: 126 SQL migrations + 7 manual cutover SQL files. PR #272 remains open/unmerged. No production changes. The full handover records exact paths, commits and remaining bootstrap/internal-auth work.



## 2026-11-11 â€” External identity link runtime ACL remediation qualified

The runtime EXECUTE revocation for `auth_link_external_identity(text,text,bigint)` and removal from the general runtime AuthPersistence interface passed exact code/test head `6c6e20ca7d276c1153e2775968472d13a3d0ea08`, GitHub Actions run #43116918303. Both quality jobs passed, including all 126 migrations on disposable PostgreSQL, the full test suite, and existing disposable gateway qualifications. DB tests prove runtime direct invocation denied and migrator/owner linking still succeeds with all prior linking semantics retained.

Status: IMPLEMENTED / DISPOSABLE QUALIFICATION PASS; PRODUCTION CUTOVER NOT PERFORMED. The subsequent documentation-only PR head is `aff86bd0e05b41cfbb4a8496c4ff1b69bd29cd77`; its exact-head CI was still in progress. PR #272 remains open/unmerged. No production changes. Full evidence is in the security handover.



## 2026-11-12 â€” External identity bootstrap runtime authority removed

The active Connect authorization route requires an existing external identity mapping and does not bootstrap accounts. Removed the unused bootstrap method from AuthPersistence/PostgresAuthPersistence and the Connect identity adapter; identity resolution is now lookup-only. Added migration `20261111260000_revoke_runtime_external_identity_bootstrap.sql` to revoke PUBLIC and `ghm_runtime` EXECUTE while preserving controlled schema-owner/migrator provisioning. Database ACL tests assert runtime cannot execute or directly invoke the function. No accounts/mappings, production ACLs or data were changed. PR #272 head `be08e9db8ac7fcf8602f2d6988518ae021597bfb` awaits exact-head CI; prior run #3441 applies only to its parent head. Current recursive tree count: 127 SQL migrations + 7 manual cutovers. Full source evidence and qualification gate are recorded in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## Security audit checkpoint â€” internal authentication issuer (2026-11-12)

- PR #272 remains the active, unmerged Actor Gateway/security integration. Its internal-auth follow-up is recorded in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.
- Confirmed callers: registration and login create sessions after account creation or successful password verification; password rehash uses the verified credential lookup; recovery issuance follows normalized-email lookup and active-status checks; password reset and QuoteFlow migration reset derive the account from redeemed token records.
- Confirmed remaining database authority gap: `ghm_runtime` retains EXECUTE on `auth_set_password`, `auth_create_session_with_refresh`, and `auth_issue_recovery`, whose account-ID arguments do not independently prove those upstream checks occurred.
- ADR-001 is the governing approved design: isolated authentication issuer with dedicated DB principal and signing/pepper custody, separate typed actor gateway, no caller-writable GUC/temp-table proof and no generic SQL proxy. ADR approval covers isolated design/qualification only; it does not authorize production provisioning or changes.
- No blind revocation: replacement issuer path and disposable-PostgreSQL positive/negative qualification must precede privilege changes.
- No production changes, migrations, grants, secrets, deployments or data changes were made in this checkpoint.
- Exact-head CI #3464/#3465 passed on predecessor head `6c25c96`; documentation has since advanced the branch to commit `2cd3f791ec850d60031047fd40d62d9ddbdfd3ec`. Recheck exact-head CI before any merge decision. Branch still requires reconciliation against the two commits newly on main.


## Auth issuer follow-up â€” expanded scope (2026-11-12)

The security handover now records the full initial runtime EXECUTE history, not only the three obvious account-ID writes. The issuer boundary must also account for password-hash lookup, account registration, refresh rotation, logout, recovery redemption/reset and QuoteFlow migration reset. External identity lookup/linking remains a separate call-path decision. Historical account/session admin grants and external identity link/bootstrap/QuoteFlow provisioning revocations already present in later migrations must be preserved and checked against the final catalog.

A further contract test is required for password reset: HTTP currently accepts a recovery token plus an email value, and the persistence path uses that submitted email when updating the password credential. Confirm whether reset is allowed to change login email or must retain/bind the existing email; no behavior change has been made.

Detailed caller trace, source paths, grant history, and next implementation sequence: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

Latest documentation-only branch commit at this update: `0812d0afea2e0b737ee524edcb05289cdcabdb78`. Earlier exact-head runs #3468/#3469 do not validate this newer commit. Recheck exact-head CI before any merge decision. No production changes or issuer provisioning are authorized by this checkpoint.


## Proposed internal auth issuer implementation boundary (2026-11-12)

The detailed security handover now records the proposed isolation shape and typed database-operation direction. Current auth routes are still registered inside the ordinary Resource API process and use its normal runtime persistence pool; therefore ADR-001's isolated issuer is not yet implemented. The intended boundary is a separate issuer process with its own `ghm_auth_issuer` NOINHERIT login, exact EXECUTE allow-list, ES256 private key and refresh pepper. None of those credentials belong in the ordinary Resource API.

The boundary covers account/credential creation and lookup, password mutation/rehash, session creation, refresh rotation, logout, recovery issuance/redemption/reset and QuoteFlow migration reset. Keep Actor Gateway credentials separate. Preserve external identity lookup contracts. Prefer token/credential-derived SQL targets over caller-supplied account IDs; reset must not silently replace login email through the generic password setter.

This is a proposed construction design only. No issuer service, database role, migration, grants, production secrets or deployment have been created. Effective ACL reconciliation and disposable-PostgreSQL issuer/runtime positive-negative qualification are required before privilege changes.

Detailed source trace and proposed operation matrix: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## Auth issuer source/entrypoint audit (2026-11-12)

The latest pass confirms the issue is both database authority and process/secret isolation. The ordinary Resource API's `src/server.ts` launches `createApp()`; `src/http/app.ts` registers auth routes and constructs `PostgresAuthPersistence()`; the auth router lazily creates the service whose default factory loads the ES256 private key. Persistence defaults to loading the refresh/recovery token pepper. The ordinary API therefore owns code paths for credential verification, refresh/recovery token protection and JWT signing.

The Actor Gateway already has the correct separate-process pattern: dedicated entrypoint, dedicated DB URL/principal, startup identity assertion and public-key-only JWT verification. Reuse its public-key verifier/key loader in the Resource API; do not introduce a new token format.

No auth issuer entrypoint, issuer-specific DB URL, issuer role assertion, or issuer start script exists yet. Also, production `src/server.ts` currently calls `createApp()` without injecting password recovery delivery or QuoteFlow migration-reset services; determine intended deployment wiring before moving those routes. No new email provider or route behavior is assumed.

Latest handover contains the process/dependency graph, source evidence, unresolved route-delivery question and implementation gate. CI runs #3478/#3479 passed both quality and web-quality on predecessor head `6a95966`; subsequent handover commits still need exact-head CI confirmation. No production or database privilege changes.


## Corrected auth grant matrix (2026-11-12)

A migration-by-migration review corrected the initial runtime grant summary. `auth_create_account` was separately granted in `20261004020000`; QuoteFlow enrollment lookup and atomic reset completion were separately granted in `20261004181000` and `20261004190000`; the external identity table lockdown migration `20261111210000` re-granted several helper functions, and later migrations revoked operator-only provisioning/link/bootstrap. Token-bound recovery redemption wrappers remain runtime-executable today, as do password-hash lookup, refresh, logout, account-ID session creation, account-ID recovery issuance, QuoteFlow reset lookup/completion. These are all issuer cutover targets.

Retain runtime-only `auth_lookup_external_identity` for Connect's lookup-only adapter unless a replacement contract is qualified. Preserve the already-revoked operator/admin functions. Detailed corrected matrix and migration provenance are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

CI run #3485 targets predecessor handover head `b9a35a5`: web-quality passed; quality was still in progress at the last check (Build step running). The latest matrix documentation commit will trigger a new exact-head run. No database grants have been changed.


## Auth issuer topology and route availability correction (2026-11-12)

ADR-001's default is **two distinct internal services**, not merely separate processes in one deployment. A process-only alternative requires demonstrable equivalent process, credential, network and deployment isolation plus architecture approval. No service provisioning is authorized.

Current route composition is now confirmed precisely:
- Resource API constructs `PostgresAuthPersistence` by default, immediately loading `GHM_AUTH_TOKEN_PEPPER`.
- Register/login/refresh/logout lazily load the ES256 private signing key through the default auth-service factory.
- Password reset is enabled by default.
- Password-recovery request and both QuoteFlow migration-reset routes return 503 unless their explicit services are injected; the default server injects none, and no recovery delivery adapter is configured in the default composition.

The issuer extraction must preserve current route availability and response behavior; it must not silently enable recovery or QuoteFlow routes. It must also move native and browser-cookie auth endpoints, rate limits, cookie policy, anti-enumeration and signing/token custody. Details and source evidence are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.

No code, production config, secrets, grants, routes or services were changed.


## External auth route/deployment contract (2026-11-12)

The web client currently sends auth and resource requests to one API origin (`VITE_GHM_API_BASE_URL`, defaulting to GHM Internal Runtime). Auth paths include native JSON and browser-cookie variants; cookies use the existing same-origin `/api/ghm` path. Issuer extraction must preserve these public paths and browser cookie/CORS behavior through a separately designed edge/reverse-proxy routing layer or equivalent same-origin topology. A direct browser-visible second origin is not an acceptable unreviewed shortcut.

No Render Blueprint, Dockerfile or deployment manifest is present in the GHM repository tree, so current service start/build commands, proxy/routing capability and network exposure cannot be inferred from source. Obtain the actual service configuration/inventory before specifying deployment. No Render changes or new services.

Latest handover adds the full client route contract, cookie behavior, deployment evidence gap and compatibility test requirements. CI #3493 was still running its test suite and subsequent PostgreSQL qualification at the previous documentation head; the new handover commit will require exact-head CI recheck.


## Product auth consumer inventory (2026-11-12)

Issuer cutover is cross-repository:
- GHM web uses one `VITE_GHM_API_BASE_URL` for resource and native auth traffic.
- Connect native auth currently uses `VITE_GHM_API_BASE_URL` direct to GHM Runtime. Optional browser-cookie auth is feature-flagged off by default and uses a same-origin Vercel BFF with one `GHM_INTERNAL_RUNTIME_URL` upstream.
- QuoteFlow's GHM Gate A adapter is disabled by default. If enabled, `EXPO_PUBLIC_GHM_AUTH_BASE_URL` currently serves both auth endpoints and `/api/v1/identity`.

Before GHM removes auth routes from Resource API, add separate auth issuer/resource base URLs in clients, split Connect's BFF issuer upstream from its resource upstream, preserve the optional browser mode's default-off behavior, and test all cross-repository contracts. No product repo, flag, environment or deployment was changed. Full paths and required compatibility sequence are in the security handover.


## Latest predecessor CI result (2026-11-12)

CI run #3493 completed successfully on predecessor commit `0f9349a`: both `quality` and `web-quality` passed, including the full build, migrations, tests and configured disposable PostgreSQL qualifications. Cross-product consumer-inventory commits were added afterward and are not covered by #3493. Current branch head therefore still needs exact-head CI confirmation.


## Isolated auth issuer construction status (2026-11-12)

Construction branch: `construction/auth-issuer-isolation-20261112`.

An initial separate issuer process/app now exists under `src/auth-issuer/`, with a dedicated DB URL/pool, strict startup role assertion (`ghm_auth_issuer`), explicit production DB SSL mode, issuer-only signing/pepper construction, existing auth router contract, and health endpoint. Added principal/SSL/app tests, a `start:auth-issuer` script, CI-only disposable role creation and issuer environment placeholders.

This is not a cutover: Resource API still registers auth routes and retains its signing/pepper code path. The issuer DB login has no auth function grants yet; no privilege migration, deployment or product-client changes. Cross-product auth/resource URL separation and Connect BFF issuer upstream split remain required. Recovery delivery and QuoteFlow reset services remain unavailable by default.

CI runs #3508â€“#3510 are still in progress / superseded while commits were being added. The latest run against the exact current head must complete successfully before claiming build/test qualification. Detailed implementation and remaining security gates are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## Disposable auth issuer cutover qualification passed (2026-11-12)

CI #3521 passed both quality and web-quality on `76adba8`. A real disposable `ghm_auth_issuer` login was proven locked before grants, then granted an exact 12-function auth allow-list in a CI-only SQL fixture. The real `ghm_runtime` login was denied on all 12 issuer-only functions (42501), while its Connect lookup-only `auth_lookup_external_identity` operation remained available. The issuer had no direct credential/session/identity table privileges.

Positive issuer flows passed: registration, login, refresh rotation, logout, one-time recovery issuance/redemption, password reset, replay rejection, old-password rejection and new-password login. The disposable fixture is applied after the existing runtime tests/qualifications; no existing test assumptions were weakened.

Still outstanding: positive QuoteFlow migration-reset enrollment/completion with a real issuer login; forced password-rehash qualification; recovery-token/email mismatch contract resolution; exact-head CI for the later CORS and environment-documentation commits; actual separate-service deployment and cross-product URL/proxy migration. Resource API still owns current auth routes and secrets. No production role/grant/secret/service/deployment changes.


## Extended issuer lifecycle qualification passed (2026-11-12)

CI #3528 passed quality + web-quality. The disposable issuer test now also forces password rehash-on-login and proves a subsequent normal login verifies the replacement hash. It exercises the full QuoteFlow migration reset using a credentialless active account, approved enrollment and matching Supabase external identity mapping; the issuer performs enrollment lookup, issues/consumes the token-bound recovery credential, completes reset once, rejects replay, transitions enrollment out of `reset_required`, and successfully logs in with the new password.

Final output: 12 issuer-only functions, zero issuer direct secret-table privileges, 12 runtime permission denials, Connect lookup preserved, registration/login/forced rehash/refresh/logout passed, recovery replay/session revocation passed, QuoteFlow migration reset passed. Fixture setup uses the migrator with `SET ROLE ghm_schema_owner`; issuer operations use the real issuer login.

CORS allow-list validation and explicit production proxy-hop configuration were added after #3528. CI against those later commits is pending; see the security handover. No production changes.


## Cross-product auth issuer origin construction (2026-11-12)

Optional issuer-origin separation has been added on construction branches:
- GHM web: `VITE_GHM_AUTH_ISSUER_BASE_URL`; auth requests use issuer, resource requests remain on `VITE_GHM_API_BASE_URL`; fallback preserves current behavior.
- ZAID Connect: `VITE_GHM_AUTH_ISSUER_BASE_URL` for native auth; optional server-only `GHM_AUTH_ISSUER_URL` for its existing browser-auth BFF; resource proxy remains on `GHM_INTERNAL_RUNTIME_URL`. Browser auth remains default-off.
- QuoteFlow: `EXPO_PUBLIC_GHM_AUTH_ISSUER_URL`; auth calls use issuer while identity calls remain on `EXPO_PUBLIC_GHM_AUTH_BASE_URL`. Gate A remains disabled and Supabase coexistence is unchanged.

Connect CI #292 and QuoteFlow CI #220 passed on their workflow-triggering commits; later final branch test commits still need exact-head rechecks. Full source paths, CI evidence and remaining end-to-end/deployment gates are in the security handover. No production URLs, environment variables, flags, deployments, secrets or service routing changed.


## Render topology verified read-only (2026-11-12)

Render inventory confirms the current `GHM-Internal-Runtime` service is a Free Frankfurt web service on `main`, build `npm ci && npm run build`, start `npm start`, health `/healthz`, auto-deploy disabled, public edge allow-list `0.0.0.0/0`. No dedicated Actor Gateway service appears in the current five-service inventory; only its source entrypoint/process contract is verified. Do not describe it as separately deployed until an actual service is found/created and qualified.

Private service networking, trusted proxy chain, and an additional free service allocation remain unverified. Do not create services or change routing/secrets before these are confirmed. Detailed service inventory and next gates are in the security handover. No Render configuration was changed.


## Issuer readiness and expanded ACL qualification (2026-11-12)

The issuer now has separate liveness `/healthz` and DB-backed readiness `/readyz`; readiness returns 503 without a successful `SELECT 1` on its dedicated pool. Tests cover fail-closed and ready cases.

The issuer ACL checks now inspect every GHM table/partition/view/materialized view/foreign table for direct privileges, not just credential tables. A variable rename regression caused #3544/#3545 to fail in the pre-grant qualification script; fixed in `f254435`. CI #3549 passed build, all migrations and the strengthened baseline; full suite and post-cutover issuer tests were still running at that checkpoint. Latest readiness and handover commits need exact-head CI.


## Guarded issuer cutover SQL and minimal allow-list (2026-11-12)

Added `database/cutovers/20261112010000_authentication_issuer_privilege_cutover.sql` as a manual-only cutover artifact. It preflights the dedicated issuer role, removes direct issuer relation/function privileges, revokes auth lifecycle functions from PUBLIC/runtime and grants the reviewed allow-list. CI #3553/#3554 passed the disposable qualification using this actual cutover SQL.

A caller audit found `auth_validate_session` had no active production caller and was used only by database tests. Removed its persistence API method and issuer grant; database tests now call it under the schema-owner role. Runtime denial remains explicitly tested. The allow-list is reduced from 12 to 11 functions. CI #3557/#3558 are validating this reduced list and owner-only test path; wait for exact-head success before marking it qualified. The cutover SQL remains manual only and has not been applied to any live database.


## Token-bound password reset correction (2026-11-12)

Added migration `20261112020000_add_token_bound_password_recovery_reset.sql` with a one-time recovery-token-bound reset operation. It verifies the submitted normalized email matches the token's active account, refuses QuoteFlow migration-enrolled accounts, updates only password hash/Argon2 parameters (not login email), consumes the token and revokes all sessions atomically.

Persistence now calls this single function. The email field remains in the HTTP contract as an account-binding check, not an email-change instruction. Standalone `redeemRecovery` was removed from the production persistence interface after caller audit found no active app caller; database tests invoke the legacy wrapper under schema-owner test credentials only.

The issuer allow-list is now 10 functions: registration, password lookup, password set/rehash, session creation, refresh, logout, recovery issuance, token-bound password reset, QuoteFlow enrollment lookup and QuoteFlow completion. Legacy redemption wrappers are excluded and revoked at manual cutover. Exact-head CI #3571â€“#3573 is validating the migration, persistence changes, and reduced allow-list; prior runs found stale test mocks/Buffer typing, now corrected.


## Conditional password rehash and stale-login race protection (2026-11-12)

Added migration `20261112030000_add_conditional_password_rehash.sql`. Login rehash now uses `auth_rehash_password_if_unchanged`, which updates only if the stored active credential hash still equals the hash verified by that login. If another reset wins the race, the issuer re-reads and re-verifies the current credential before issuing a session. This prevents stale login from restoring an old password.

Removed general `setPassword` from the production persistence API; `auth_set_password` remains an owner-internal operation for the distinct QuoteFlow migration-reset function and is not granted to the issuer. Manual cutover grants conditional rehash instead. The disposable issuer script now includes an interleaved concurrent-reset/rehash adversarial scenario. CI #3588 is validating the corrected reset migration, rehash migration, test suite and manual cutover.


## 10-function auth issuer cutover qualification passed (2026-11-12)

CI #3588 passed both quality and web-quality on code commit `68b5713`. The full test suite passed 894/894, all migrations and runtime-boundary checks passed, and the guarded manual cutover SQL succeeded in disposable PostgreSQL.

Post-cutover output: exact 10-function issuer allow-list; zero direct GHM relation privileges; 14 tested runtime issuer/legacy-function denials; Connect lookup preserved; registration/login/conditional rehash/concurrent-reset protection/refresh/logout passed; token-bound recovery email mismatch/replay/session revocation passed; QuoteFlow migration reset passed.

Final allow-list: account creation, password-hash lookup, conditional password rehash, session creation, refresh rotation, refresh-token logout, recovery issuance, token-bound email-preserving password reset, QuoteFlow enrollment lookup and QuoteFlow reset completion. General `auth_set_password` is not granted to issuer; only the QuoteFlow SECURITY DEFINER owner path uses it. Old redemption wrappers and unused session validation are excluded.

The cutover SQL ran only on disposable CI PostgreSQL after all ordinary runtime tests. No production grants, roles, secrets, services, routing or deployments were changed. Current construction branch documentation commits are later than #3588 and require exact-head CI confirmation. Deployment/routing and product production env cutover remain outstanding.


## 2026-11-12 â€” Authentication issuer isolation: Resource API no longer owns issuance routes

Exact current construction head: 1cc09f83c236f9061e89dcf332c048845fd83185; GitHub Actions #3597 passed both quality and web-quality. Quality result: 896 tests passed, 0 failed; full migrations, all disposable PostgreSQL qualification steps, runtime boundary checks and the guarded manual issuer cutover/lifecycle qualification passed.

The production Resource API entrypoint explicitly disables authentication issuer routes. With those routes disabled, the app does not construct auth persistence and does not load the refresh/recovery token pepper. Its bearer verifier loads public ES256 verification keys only. The isolated issuer is the only process expected to hold the signing private key, token pepper and dedicated issuer DB URL. Regression test: all eight issuer lifecycle/recovery/QuoteFlow reset routes return 404 on a Resource API instance with issuer routes disabled.

Cross-product split-origin clients are implemented and exact-head CI passed:
- GHM web: optional VITE_GHM_AUTH_ISSUER_BASE_URL for auth; VITE_GHM_API_BASE_URL for resources.
- ZAID Connect: branch head 5b564c09148948b7a854bc73dbe920844b4b16ce, CI #293 passed. Native auth uses optional issuer URL; resources use the resource API URL. The server-only same-origin BFF routes only four browser auth operations to optional GHM_AUTH_ISSUER_URL; browser auth remains disabled by default.
- Historical main-based QuoteFlow branch head 321eb8d8322fcc1d07ce576d382bb4b34af1573f passed CI #221; superseded by the PR #25-based dependent branch. Supabase coexistence described current main only, not the PR #25 stack.

No client environment flags or issuer URLs have been enabled. Render issuer hosting/private networking remains unverified. Password recovery and QuoteFlow migration-reset delivery services are not wired into the issuer yet; their request routes remain unavailable (503), as before. End-to-end non-production service routing is the next gate. The guarded issuer privilege cutover remains manual-only and was applied only in disposable CI PostgreSQL. No production state was changed.


## 2026-11-12 â€” Render Free networking verified; issuer deployment remains non-production gated

Read-only Render inventory confirms five web services. GHM-Internal-Runtime is Free/Frankfurt/main with auto-deploy disabled. ghm-identity-qualification is also Free/Frankfurt but is an active service on integration/ghm-identity-merge-candidate-20261018, auto-deploy enabled, last live deploy 2026-11-04 (ee91f42503e064571d57e87ed0d5cd1e9d5badd5), and no Render health-check path. It is not an unused allocation; do not repurpose it before its current purpose, credentials and DB boundary are verified. No dedicated issuer service exists.

Official Render docs now resolve the network limitation: same-workspace/same-region services share a private network, but Free web services can send and cannot receive private-network traffic. This applies to the Free Resource API and any Free issuer. Free web services can receive public HTTPS, but spin down after 15 minutes idle, take about one minute to cold-start, and Render says Free instances are not for production. Sources: https://render.com/docs/private-network and https://render.com/docs/free.

The three product clients do not need issuer-to-resource private calls: only login/refresh/logout go to the issuer; resource/identity calls remain on the Resource API. Therefore a public HTTPS issuer endpoint could be evaluated for non-production, with exact GHM web CORS origins, explicit measured proxy hops, TLS, isolated DB identity, and tested rate limits. CORS is not an authorization boundary. express-rate-limit is process-local and resets on process restart; do not claim distributed abuse protection.

No Render resources, service settings, secrets, database grants, deployments or product environment values were changed. The existing identity qualification service has not been repointed or redeployed. Do not use the live GHM database for a non-production issuer. A verified isolated non-production DB principal and safe service allocation are prerequisites. No paid service/database may be created. Free Render is not a production availability solution for auth.

End-to-end non-production routing remains blocked until an isolated DB and safe service allocation are independently verified. Production cutover additionally requires fresh independently verified backup, approved role provisioning, successful non-production end-to-end routing, and explicit approval. PayFast remains paused; approved legal documents remain parked.


### 2026-11-12 â€” Render Postgres inventory: no free isolated issuer database available

Read-only Render inventory returned three databases:
- ghm-db / ghm_db: production primary, available, paid 0.1c-256mb. Not a non-production target.
- ghm-payfast-sandbox-db / ghm_payfast_sandbox_db: Free, but billing-suspended and expired 2026-11-08. Do not repurpose; it is reserved for PayFast sandbox qualification.
- ghm-identity-qualification-20261018 / ghm_identity_qualification_20261018: available paid basic_256mb, 15 GB disk. Dedicated qualification DB, but ownership/consumers/roles/data contract not yet audited for issuer suitability.

No available Free Postgres DB exists in the workspace. Hosted non-production issuer deployment is blocked unless an already-paid qualification DB is first audited and explicitly approved for reuse, or a free isolated DB becomes available. Do not connect issuer to production ghm_db, repurpose the identity qualification DB without approval, or create paid infrastructure. Continue disposable PostgreSQL CI qualification. No DB connection/query or mutation, grants, service settings or environment variables were changed in this inventory.


### PR #272 / Authentication Issuer branch ancestry (2026-11-12)

PR #272 remains open/unmerged with green current checks. The issuer construction branch is 140 commits ahead and 0 behind PR #272's head, so the issuer work is layered directly on the Actor Gateway integration stack. Do not merge PR #272 independently underneath this branch or create a duplicate integration. Preserve the separate construction branch until issuer routing, deployment constraints, documentation and exact-head CI are fully reconciled.


The existing paid identity-qualification database could not be audited through the read-only Render Postgres connector because its IP allow-list is empty. No allow-list change was made. Its schema, roles, migration state, data and service consumers remain unknown; do not assume it is reusable or empty.


## 2026-11-12 â€” Issuer CORS and rate-limit tests passed

Code/test head `51e1faa9836d09c8cf8f6eae4b97a06e82467115`, GitHub Actions #3606: quality and web-quality passed; 898 tests passed, 0 failed, plus 15 additional qualification checks passed. New HTTP regressions verify exact allowed CORS preflight origin, no CORS grant to an unlisted origin, and 10 successful login requests followed by 429 on request 11. Existing test verifies rate limiting uses the rightmost trusted forwarded client IP.

Current per-process auth route limits: register/login 10 per 15 minutes; password recovery and QuoteFlow migration-reset recovery request/completion 5 per 15 minutes; refresh 60 per 15 minutes; browser-cookie logout 60 per 15 minutes. These are process-local, not distributed or edge abuse controls. CORS is not authentication/authorization. Do not claim deployed proxy behavior until hop count is measured on the actual issuer ingress.

This is the qualified code/test head, not the latest documentation head. The latest handover/state commit still requires exact-head CI.


### Issuer database transport / temporary Free Postgres caveats

Render Free Postgres is 1 GB, expires after 30 days, and only one Free Postgres database can be active per workspace. It could only serve as a temporary disposable qualification target, not durable issuer storage or a backup. None was available in the inventory; no new database was created.

The issuer's production database SSL mode must be explicit. Current `external` mode encrypts with `rejectUnauthorized: false` and therefore does not authenticate the server certificate. `internal` mode disables TLS and is only appropriate after verifying a same-region Render private-network route. No production mode or deployment topology has been selected.


### Production remains unchanged â€” issuer separation is not deployed

Render's GHM-Internal-Runtime service still points to `main`, auto-deploy is disabled, and the latest live deployment inventory entry is `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf` (2026-11-10). The issuer-isolation branch and its split-origin clients have not been deployed. Production still uses its existing Resource API authentication arrangement. Do not remove current Resource API signing/token secrets or revoke current auth grants until an approved coordinated issuer cutover. No issuer service, production issuer role, env var or routing change has occurred.


## 2026-11-12 â€” Issuer cutover/rollback hardening and recovery wiring

Found and closed an overlooked runtime privilege: `ghm.auth_register_quoteflow_migration_reset_enrollment(bigint, text, text, text, text, text)` was still executable by `ghm_runtime`. Added migration `20261112040000_revoke_runtime_quoteflow_reset_enrollment_registration.sql`, manual issuer-cutover revocation for both runtime and issuer, disposable denial qualification, and a migration-contract regression. Enrollment creation remains a migrator/`ghm_schema_owner` operation.

The issuer manual cutover now explicitly revokes schema `ghm` CREATE from `ghm_auth_issuer`. Qualification checks direct table/view and sequence privileges, schema CREATE, the exact issuer function allow-list, and runtime denials.

Added `database/cutovers/20261112020000_authentication_issuer_privilege_rollback.sql`. It removes issuer auth-function/schema access and restores only the documented pre-cutover runtime auth-function allow-list. It does not restore migration-only functions or direct table/sequence privileges. Qualification executes this rollback only on disposable PostgreSQL and checks both role ACLs. It does not qualify service, secret, key, pepper or client-routing rollback.

The issuer now wires QuoteFlow migration-reset completion and has an HTTP test that verifies approved email is used for post-completion login. Both generic password-recovery request and QuoteFlow migration-reset request remain 503 because no delivery adapter exists. Recovery delivery is therefore still a go-live blocker.

Full sequence, exact limitations and rollback prerequisites: `docs/architecture/AUTH_ISSUER_CUTOVER_AND_ROLLBACK_RUNBOOK.md`. Design-only; no production changes authorized.

Issuer branch ancestry is 140 commits ahead and 0 behind `integration/capability-gateway-qualification-20261110`. PR #272 remains the upstream Actor Gateway integration; do not merge it independently underneath this dependent construction branch. Latest exact-head CI is pending; production remains unchanged.


### 2026-11-12 â€” Future GHM function default ACL

Added migration `20261112050000_revoke_public_default_function_execution.sql` to revoke PostgreSQL's default PUBLIC EXECUTE privilege for all future functions created by `ghm_schema_owner`. A disposable PostgreSQL probe function verifies PUBLIC, `ghm_runtime` and `ghm_auth_issuer` receive no implicit EXECUTE, then drops the function. This does not change existing function ACLs; existing functions remain governed by their explicit migrations/cutover.

Issuer server wires QuoteFlow migration-reset completion; the reset request and generic recovery request remain unavailable (503) until a delivery adapter is configured. This is a go-live blocker, not a passing recovery delivery flow.

### 2026-11-12 â€” Exact issuer qualification passed

Construction branch exact head f678ea8d3a6f36556bd768318919134fa3241634, GitHub Actions #3648: quality and web-quality passed; 900/900 main tests and 15/15 additional disposable PostgreSQL qualification checks passed.

Coverage includes issuer principal baseline, future-function default ACL probe (PUBLIC/runtime/issuer all denied), issuer ten-function allow-list, zero direct table/view/sequence grants, no schema CREATE, guarded cutover, runtime denials, QuoteFlow migration-reset completion and fail-closed request, plus disposable rollback restoring the documented runtime function allow-list.

Run #3647 was an assertion-shape failure: diagnostic metadata was included in a deep equality comparison; actual ACL booleans were all false. The assertion was corrected to compare only those booleans. #3648 passed on the exact corrected head.

This remains construction/disposable qualification. No production service, secret, DB grant, migration, routing or deployment changed. Generic recovery and QuoteFlow reset request delivery remain 503 until an approved delivery adapter is configured.


## 2026-11-12 â€” Cross-product issuer integration and PR stack snapshot

Client-origin changes are now stacked on the actual open product PR heads:
- Connect dependent branch: `construction/ghm-auth-issuer-origin-connect-20261112`, based on PR #68, 9 ahead / 0 behind. Code CI #296 and documentation-head CI #298 passed. The BFF now blocks encoded/case-variant native auth paths.
- QuoteFlow dependent branch: `construction/ghm-auth-issuer-origin-quoteflow-20261112`, based on PR #25, 10 ahead / 0 behind. CI #224 passed (8 suites, 55 tests). Auth and resource origins are separated; Gate A is opt-in and defaults false. PR #25 itself hard-coded Gate A true and must not be merged/released as-is.
No client changes were deployed or merged.

GHM open PR review:
- #272 is the unified Actor Gateway integration (open, non-draft, mergeable); exact head 0eda4ea has green quality, web-quality and Cloudflare Pages checks. Still do not merge until all GHM docs are fully reconciled.
- #250, #268, #269 are ancestors already included in #272 (0 behind); do not merge separately.
- #271 and #270 are divergent older drafts with overlapping profile/supplier gateway work; review unique diffs before closing/superseding.
- #243/#244 form a separate supplier/analytics stack and contain additional work not all in #272; preserve dependency.
- #237 older Business-profile compatibility branch diverges; compare SQL before superseding.
- #264 docs-only checkpoint has mergeability conflict; reconcile with current #272 handovers.
- #233 PayFast remains parked pending sandbox availability.
- #201 QuoteFlow legal acceptance remains parked pending the founder's instruction to defer legal work.

Earlier standalone Connect/QuoteFlow branches based on main are superseded by the stacked branches. No branch-delete operation is exposed in this session, so they remain but must not be used. No merges or production changes occurred.


### External issuer ingress requirement

QuoteFlow's native mobile app calls the issuer URL directly from outside Render, so a private-only issuer is not reachable. A future deployment needs reviewed public HTTPS ingress or an approved public gateway. Connect's native browser bearer flow also calls the issuer origin directly and requires exact CORS; its optional browser-cookie mode uses the same-origin Vercel BFF. Public issuer ingress does not justify public database exposure.


### Issuer startup ACL enforcement added

The issuer now verifies database ACLs before opening its HTTP listener. Startup fails closed unless schema USAGE exists, schema CREATE is absent, no direct table/view/foreign-table/sequence privileges exist, the executable function set exactly matches the ten-function allow-list, future function defaults are safe, and ghm_runtime has no issuer lifecycle function execution grants.

Added a pure privilege verifier, unit tests, and a source contract test that verification occurs before server.listen. Exact-head CI pending. No production deployment or grants changed.


Historical checkpoint: the Resource API runtime previously had a three-function auth allow-list. The signed Connect Business gateway migration below supersedes that state and leaves only the two lookup functions executable by runtime.


### 2026-11-12 â€” Signed Connect Business provisioning gateway

The runtime's provider-business mapping mutation has been moved behind `ghm.gateway_provision_connect_business`, a signed Actor Gateway operation. Migration `20261112080000_signed_connect_business_provisioning_gateway.sql` adds operation `business.connect.provision`, creates Business + owner membership + external mapping atomically, and resolves existing mappings only for an active member or system admin. It serializes by provider/external ID and locks actor/membership rows.

The old `auth_link_business_external_mapping` SECURITY DEFINER function is now schema-owner-only; PUBLIC, runtime, migrator, Actor Gateway, issuer and payment-provider EXECUTE are revoked. Runtime's exact auth-function allow-list is now two lookups. Actor Gateway's exact signed/typed allow-list is now 25 functions: the 24 previously qualified signed/typed operations plus the new signed Connect Business provisioning operation.

`ConnectBusinessAdapter` now calls the signed gateway HTTP client, and the Actor Gateway route, client tests, route tests, migration contract and live disposable PostgreSQL qualification are added. The adapter is not yet mounted in the main Connect service router; full product API wiring remains a separate integration gate. The new DB operation denies resolving an existing mapped Business without active membership (unless system admin), correcting the previous cross-business disclosure behavior.

No production grants or data were changed. The current exact branch still requires a fresh full CI run after these changes.




### 2026-11-12 â€” Actor Gateway exact database ACL guard

Actor Gateway startup previously asserted its database login identity but did not verify its complete effective GHM function/relation ACL. Added a verifier for the exact 25-function signed-operation allow-list, zero direct table/view/sequence privileges, schema USAGE without CREATE, no PUBLIC EXECUTE on its executable functions, no runtime EXECUTE on gateway-specific functions, and safe future-function defaults. The verifier is wired before the HTTP listener; disposable qualification now calls the same verifier and unit/source-contract regressions cover the boundary. The issuer's future-default check also treats grants to `ghm_actor_gateway` as unsafe.

This is an enforcement/qualification change, not a grant change. Exact-head CI and disposable PostgreSQL Actor Gateway qualification are pending; do not claim the 25-function boundary qualified until they pass.


### 2026-11-12 â€” Revoke unsigned Actor Gateway entry points

Source review confirmed that the current pre-cleanup gateway ACL included 25 functions: 24 signed/typed operations plus the surviving unsigned `assert_actor_gateway(bigint)` helper. The three later signed read projections cover business hours and trust-score reads. Nine older overloads had already been explicitly dropped by earlier signed-assertion migrations. The surviving helper was not used by current gateway code; migration `20261112070000_revoke_legacy_unsigned_actor_gateway_overloads.sql` revokes PUBLIC, runtime, migrator and gateway execution from that one helper. The exact gateway allow-list is now 25 signed/typed operations, and disposable qualification requires SQLSTATE 42501 for the unsigned helper. Exact-head CI and disposable PostgreSQL qualification remain pending.



### Superseding authentication issuer / Connect provisioning qualification â€” 2026-11-12

The previous three-function Resource API allow-list note is historical and superseded. Migration `20261112080000_signed_connect_business_provisioning_gateway.sql` moved Connect Business creation, owner membership and external mapping into one signed Actor Gateway SECURITY DEFINER transaction. The gateway binds the verified actor, exact operation and canonical request context; enforces an active business/admin actor and existing-mapping membership; serializes by external Business ID; and performs canonical Business + owner membership + mapping creation atomically. The gateway operation is granted only to `ghm_actor_gateway`; the internal `auth_link_business_external_mapping` helper is revoked from PUBLIC and all application roles including runtime, migrator, Actor Gateway, issuer and payment provider.

The current Resource API runtime auth-function allow-list is exactly two functions: external person-identity lookup and external business-mapping lookup. The manual issuer cutover revokes direct runtime execution of the mapping-link helper. The disposable issuer cutover script expects those two functions after cutover and after database-only rollback, and continues to assert that runtime cannot call the mapping-link helper. The runbook and manual cutover comment have been reconciled to the signed gateway architecture.

The previous green exact-head CI was run on `4abb42e029f774ec11b90705b59222d042ee5584` before the signed Connect provisioning gateway was added. It is historical evidence only and does not qualify the newer gateway/cutover integration. The initial follow-up commit `a650c699ba6e7a4c800b80b5ec18c87c6992b490` incorrectly assumed the older three-function architecture and was superseded before qualification. Do not use its intermediate state as evidence.

Current dependent branch: `construction/auth-issuer-isolation-20261112`. Exact-head CI for the corrected two-function qualification and reconciled documentation is pending; refresh the exact SHA and run before any qualification claim. PR #272 and the dependent issuer branch remain unmerged. No production grants, data, secrets, services, deployments, routing or paid resources were changed.

### 2026-11-12 â€” exact-head issuer / Actor Gateway qualification

Exact candidate `0f12703108b1b42f6efcd8fe49970f5c28dd052f` passed run `43159174319` (`quality`, `web-quality`, Cloudflare Pages). The run completed the full build, test suite, migration chain, Actor Gateway 25-function ACL, signed Connect Business provisioning membership/atomicity/rollback, all existing signed gateway qualifications, runtime boundary checks, and disposable Authentication Issuer cutover/lifecycle/rollback.

The issuer qualification reported an exact ten-function issuer allow-list, zero direct issuer relation privileges, 16 expected Resource API runtime denials, the exact two-function Resource API auth lookup allow-list, safe default function privileges, successful startup ACL verification and successful disposable database-only rollback. The PostgreSQL array-literal trailing commas in the startup verifier and qualification runner were corrected before this green exact-head run.

This does not authorize production mutation. PR #272 remains open/unmerged; the issuer branch is dependent on it. Fresh independently verified production backup, Render role/ownership resolution, reviewed network/TLS topology, recovery-delivery readiness, client/service compatibility, and separate founder approvals remain blocking. No production resources or paid services were changed.
### 2026-11-12 â€” current exact-head qualification and migrator role gate

Latest exact candidate `465b8e034243c80bf7efe6cc6ea8b27705176760` passed run `43160050121` (`quality`, `web-quality`, Cloudflare Pages). The migration runner now validates the exact `ghm_migrator` â†’ `ghm_schema_owner` SET-only membership and both role attribute sets before applying migrations. Disposable migration, full suite, Connect Business signed provisioning, Actor Gateway qualification, issuer cutover/lifecycle/rollback all passed.

Production Render role flags and membership options still require independent inspection against the new gate before any live migration. PR #272 remains open/unmerged; no production changes or paid services.
### 2026-11-12 â€” migrator direct privilege qualification

Latest candidate `5a1b26ab65c69bab654ba3b1c4fc8610123481cd` passed run `43160516327` (`quality`, `web-quality`, Cloudflare Pages). The migration runner now verifies before `SET ROLE` that `ghm_migrator` has database CONNECT only, no database CREATE, no GHM schema USAGE/CREATE, and no direct GHM table/view/sequence privileges, in addition to the exact single non-inheritable SET membership to the NOLOGIN schema owner. Full migration chain, test suite, Actor Gateway and issuer cutover/lifecycle/rollback qualifications passed.

Live Render role and ACL inspection remains a production gate. No production changes or paid services.
## Exact database principal matrix â€” disposable qualification (2026-11-12)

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

## 2026-11-12 â€” manual issuer SQL operator identity guard

The manual Authentication Issuer cutover and rollback scripts now independently require `session_user=ghm_migrator` and `current_user=ghm_schema_owner` before changing privileges. The previous CI harness used a controlled role for rollback but the cutover step ran as disposable PostgreSQL superuser; the SQL artifacts themselves did not enforce the operator identity. Both scripts now fail closed on an unexpected caller.

The migration-contract test covers both scripts. CI invokes the cutover through the dedicated migrator login, performs `SET ROLE ghm_schema_owner`, includes the manual SQL in the same psql session, and resets role afterward.

The prior green run `43161326835` at `2b2014afff8dc605ab427a15256a41f89c70adab` predates this change and must not be used as qualification evidence for it. Latest known branch commit at this documentation update: `7569ea12d8261eff341fe06feae95e3aa7e11dba`; exact-head CI remains required. No production operation was performed.


## 2026-11-12 â€” startup default-function ACL coverage correction

Security review found that the Authentication Issuer and Actor Gateway startup ACL queries checked only global function default ACLs and a hard-coded list of known application-role grantees. They now inspect both global and GHM-schema-specific function defaults and reject EXECUTE grants to every non-owner grantee, including PUBLIC and unexpected roles. Regression source-contract checks cover both verifiers. Exact-head PostgreSQL 18 qualification is still required to validate catalog behavior against actual default-ACL fixtures.

Manual issuer cutover and rollback SQL now fail closed unless the session login is `ghm_migrator` and the effective role is `ghm_schema_owner`. CI invokes cutover through that restricted identity in one psql session. Issuer allow-list: ten functions. Rollback Resource API authentication allow-list: fourteen functions; QuoteFlow migration-reset enrollment registration remains excluded.

The issuer branch is separate from open/unmerged upstream PR #272. A live comparison during this audit reported 411 commits ahead and 0 behind the integration base; this is diagnostic only and is not merge readiness. The available GitHub workflow-run view did not expose push-triggered runs for this branch, so exact-head CI status is unverified. Previous green run `43161326835` predates these changes and is historical only.

Latest source/test correction before this documentation update: `419dd4470268b5811dd9197ba36c9e40b87f4b1b`. Production remains untouched; no paid resource was created.


## 2026-11-12 â€” schema-specific default-ACL adversarial qualification added

The issuer cutover qualification now installs a temporary GHM-schema-specific function default EXECUTE grant for the unexpected non-owner role `postgres`, proves both Authentication Issuer and Actor Gateway startup verifiers reject it, revokes the probe grant through the restricted migrator/schema-owner path, and proves both return to a safe baseline. The fixture is confined to the guarded disposable `ghm_disposable_test` database and is covered by static source-contract tests. Exact-head PostgreSQL 18 CI remains unverified and is required before calling this qualified.

Latest qualification-source/test commit before this state update: `c2e345440978716bc221cbf8aa486dd9d8d173a6`. No production changes or paid resources.


## 2026-11-12 â€” SECURITY DEFINER owner and search_path enforcement

Added manual-free migration `20261112090000_pin_security_definer_search_path.sql`. It fails closed if any GHM SECURITY DEFINER function is not owned by `ghm_schema_owner`, then pins every GHM SECURITY DEFINER function to `pg_catalog, ghm, pg_temp` so caller temporary objects cannot shadow trusted objects. Both issuer and Actor Gateway startup ACL verifiers now fail closed on any SECURITY DEFINER function with unexpected ownership or search_path; unit/source-contract tests and disposable qualification assertions were added.

This is source-level hardening awaiting exact-head PostgreSQL 18 CI. The inspected commit status endpoint returned no status checks; do not claim qualification passed. Production remains untouched.


## 2026-11-12 â€” SECURITY DEFINER metadata exact-head qualification passed

Exact HEAD `b0711ccebc4adb82fc24256a40a812d0335f8702` passed CI run `43178029417` (`quality` and `web-quality`). PostgreSQL 18.6 applied the full migration chain, including the SECURITY DEFINER owner/search_path migration; issuer and Actor Gateway principal qualification, full test suite, migration policy, runtime boundary, guarded disposable issuer cutover, issuer lifecycle/runtime-denial and database-only rollback all passed. The issuer cutover dollar-quote guard and revised temporary-safe path expectations are included.

This is disposable qualification only. No production changes or paid resources. Upstream PR #272 remains open/unmerged; issuer branch remains dependent and is not independently mergeable.


## 2026-11-12 â€” complete direct function-grantee enforcement passed

Issuer and Actor Gateway startup ACL verifiers now reject direct EXECUTE grants to every non-owner principal except their respective dedicated login. Disposable PostgreSQL qualification temporarily grants issuer and gateway functions to `ghm_payment_provider`, proves both verifiers detect the grants, revokes them through the restricted migrator/schema-owner path, and confirms clean baselines.

Exact source HEAD `1db5f78b8a0f0405586fc9ae2675f16732e9374e` passed CI run `43179755317` (`quality` and `web-quality`), including PostgreSQL 18.6 full migrations, principal checks, full suite, runtime boundary, guarded issuer cutover, lifecycle, runtime denials and database-only rollback. Disposable evidence only; production untouched and no paid resources.


## 2026-11-12 â€” PUBLIC execution denied for every GHM SECURITY DEFINER function

Authentication Issuer and Actor Gateway startup privilege verifiers now independently enumerate PUBLIC EXECUTE grants across every SECURITY DEFINER function in schema `ghm`, not merely the service's callable allow-list. Both reject any result. Tests cover assertion rejection, and disposable PostgreSQL qualification temporarily grants PUBLIC EXECUTE on one function from each service, proves detection, revokes the grants and verifies a clean baseline. This is still awaiting exact-head PostgreSQL 18 CI evidence.

The audit remains scoped to GHM-schema SECURITY DEFINER functions; other schemas/extensions and function-body/dynamic-SQL safety need separate review. Latest code/test commit before this state update: `e4a644825824b61db0692c479a71edbdc23b2ebf`. Production untouched.


## 2026-11-12 â€” pre-cutover runtime grant snapshot and rollback proof passed

The CI now verifies the exact pre-issuer Resource API runtime auth-function set before applying manual issuer cutover. It requires the documented 16 functions, rejects unexpected direct grants, and explicitly preserves the documented `ghm_migrator` grant on `auth_lookup_business_external_mapping`. The subsequent disposable rollback test verifies those exact runtime grants are restored and issuer grants are removed.

Both issuer and Actor Gateway default-ACL verifiers now require the global schema-owner function default ACL row to exist, while checking both global and schema-specific rows for non-owner grants.

Exact HEAD `405a220d408cb3c2f176131173fedb9200f62635` passed CI run `43181545588` (`quality` and `web-quality`), including PostgreSQL 18.6 full migration, all tests, principal checks, pre-cutover snapshot, manual cutover, issuer lifecycle/runtime denials and database rollback. Disposable evidence only; production remains untouched.


## 2026-11-12 â€” SECURITY DEFINER audit scope and CI status

The source-body pass found the GHM profile function's dynamic SQL uses fixed identifier fragments and parameter-bound values; the signed profile wrapper rejects supplier classification fields. Founder directory review functions remain disabled and runtime-revoked. Issuer/Actor Gateway role checks reject memberships and elevated attributes.

**Qualification correction:** CI run `43181545588` passed at `405a220d408cb3c2f176131173fedb9200f62635`, but later PUBLIC-definer verifier and adversarial-test commits followed. Latest code/test SHA `e4a644825824b61db0692c479a71edbdc23b2ebf` has no verified exact-head CI run/status. Current issuer branch HEAD is `1095dc5619c013d8efe53fb416e846bad842a3e4`; PR #272 remains separate, open and unmerged.

**Open coverage gaps:** PUBLIC EXECUTE is now checked across all GHM SECURITY DEFINER functions, but direct non-owner grants are not yet inventoried across every GHM SECURITY DEFINER function; the current direct-grantee checks remain service-allow-list scoped. Ownership/search_path/PUBLIC scans also remain GHM-schema scoped. A whole-database non-system SECURITY DEFINER inventory, extension/legacy schema review, and explicit function-to-role EXECUTE exception matrix are required before the security audit can be called complete. No production changes or cutover.

Full evidence and next steps: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-12 â€” Whole-database SECURITY DEFINER inventory tooling

Added read-only `scripts/audit-security-definer-authority.mjs`, its contract test, and `npm run audit:security-definer-authority`. It is restricted to local `ghm_disposable_test`, and inventories SECURITY DEFINER functions/procedures across all non-system schemas, including owner, definition, search_path/settings, extension membership, direct ACL grantor/grantee/grant-option entries, effective EXECUTE roles, role memberships and function default ACLs. It makes no changes and reports `REVIEW_REQUIRED_NO_AUTOMATIC_APPROVAL`.

**Not yet qualified:** the inventory has not been executed against disposable PostgreSQL in this session. No actual grant matrix or cross-schema findings are claimed. The contract test is included in `npm test`; exact-head CI and database execution remain pending. Do not merge or cut over. Full next steps are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


Inventory runner refinement: full catalog JSON is saved to `tmp/security-definer-authority-audit.json` by default; terminal output is a compact summary. It reads `GHM_SECURITY_DEFINER_AUDIT_DATABASE_URL` or local `GHM_MIGRATOR_DATABASE_URL`, but rejects anything other than localhost `ghm_disposable_test`. Not yet executed; no findings claimed.


## 2026-11-12 â€” Whole-database security inventory integrated into PostgreSQL 18 CI

The read-only SECURITY DEFINER inventory now also reports role attributes, all non-system schema owners/ACL/effective privileges, current database owner/ACL/effective privileges, trusted/untrusted languages, extensions, membership options and function default ACLs. CI runs the inventory after migrations on PostgreSQL 18 and uploads `security-definer-authority-inventory` for 14 days. It uses the disposable CI database only and makes no database changes. Preliminary findings remain manual-review items, not automatic failures or approvals.

Latest observed pre-documentation CI commit: `c9a599a19e3590de4f29ef243e7138b85e0da881`, run `43220323598` queued; earlier per-commit runs were still in progress. No exact-head pass or inventory result has yet been verified. Inspect the latest Actions run and artifact, then build the exact function/role permission matrix. Production untouched; no merge or cutover. Full detail: `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`.


## 2026-11-12 â€” Corrected cross-service PUBLIC-definer probe expectation

An early Actions run failed at `scripts/qualify-auth-issuer-cutover.mjs:186`: its probe explicitly grants PUBLIC EXECUTE to both `auth_create_account` and `gateway_provision_connect_business`, but the old expected array listed only the issuer function. The issuer verifier correctly returned both functions because the new scan is intentionally global across all GHM SECURITY DEFINER functions. Updated both issuer and Actor Gateway expectations to require both signatures, then verify both arrays clear after cleanup. This is a qualification-test expectation correction; do not weaken the global verifier. Earlier failures predate the correction and do not qualify the current head.

The prior failed workflow also predated the inventory step in CI, so it says nothing about inventory execution. Await the exact-head CI run that executes the new report and uploads the artifact. No production change, merge or cutover.


The inventory also flags every non-owner role with effective EXECUTE on each SECURITY DEFINER function, separately from direct ACL grants, so inherited membership paths are explicit review findings.


## 2026-11-12 â€” First PostgreSQL 18 SECURITY DEFINER inventory reviewed

Exact-head CI run `43220670560` passed both jobs on `d0bf47c13114dcfe477ed45dd28173e6d4a552bd`. The inventory artifact was retrieved. It describes the disposable PostgreSQL 18.6 post-migration/pre-manual-issuer-cutover state: 97 SECURITY DEFINER routines, all in `ghm`, all owned by `ghm_schema_owner`, all pinned to `pg_catalog, ghm, pg_temp`, all in trusted SQL/PLpgSQL; no PUBLIC EXECUTE; only application-role membership is migrator SET-only membership to schema owner. The first 97 findings were inflated because superuser `postgres` was counted as an ordinary effective grantee. Inventory code now distinguishes and excludes superusers from ordinary non-owner EXECUTE findings while reporting them separately; corrected artifact is pending.

Direct ACL principals in the baseline: Actor Gateway 25 functions, Resource API runtime 43, payment provider 2, migrator 1. These remain to be justified signature-by-signature; migrator's one grant is the explicit read-only business external mapping lookup. Dynamic SQL exists in `ghm.update_business_profile`; it uses fixed SQL fragments and parameterized values, while its signed gateway wrapper rejects supplier-classification fields. Full review and next gates are in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`. No production changes, merge or cutover.


## 2026-11-12 â€” Open finding: storage SECURITY DEFINER operations trust supplied identifiers

Caller-ID review confirmed the legacy saved-favourite functions accept caller-supplied account IDs; their signed Actor Gateway replacement and manual cutover exist and are qualified on disposable PostgreSQL, but production cutover remains pending. Preserve Saved Business as user favourites/bookmarks.

More importantly, five `ghm_runtime`-executable SECURITY DEFINER storage functions do not establish caller identity/tenant authorization in the database: `storage_create_pending` trusts a supplied tenant Business ID; `storage_get_object` trusts a supplied account ID for membership lookup; `storage_mark_available`, `storage_mark_deletion_pending` and `storage_mark_deleted` mutate by object ID/state only. Current app storage service checks authorization before calling them, but a runtime-credential holder can invoke them directly. Public logo lookup is separately constrained to active, verified, approved public logos. This is an open database-boundary finding. Trace callers/provider verification and design a signed storage operation assertion or dedicated least-privilege storage principal/gateway before changing grants. Do not break current storage functionality or revoke grants without replacement qualification.

Only SECURITY DEFINER routine with dynamic SQL is `ghm.update_business_profile`; its SQL template/fragments are code-authored and values parameterized. Signed profile wrapper checks context and rejects supplier classification fields. Full details and required adversarial qualification are in the full security handover.


### Corrected whole-database inventory result

Corrected superuser-aware inventory passed exact code/test HEAD `df7aba60df7eaf1a01a5b7b6811f5d4a5d9afe6e`, Actions run `43221800807` (both jobs passed; 55/55 quality steps). Retrieved artifact SHA-256 `ac619dc8b558ad7b828aaf50770c73f34b2d9973f2d51f8cb580af75557e47a1`: 97 SECURITY DEFINER routines, 70 findings after excluding PostgreSQL superuser bypass, zero PUBLIC EXECUTE grants. All 97 are owned by `ghm_schema_owner`, in `ghm`, pinned and trusted. Direct grants by role: Actor Gateway 25, runtime 43, payment provider 2, migrator 1. These 70 exact-signature grants still require purpose-by-purpose review. This supersedes the first report's inflated 97 findings. The current docs-only HEAD has a separate exact-head CI run pending.


### Direct EXECUTE grant matrix reconciliation

The 71 pre-cutover application-role grants reconcile to Actor Gateway 25, runtime 43, payment provider 2, migrator 1. Planned manual issuer/gateway cutovers account for 27 runtime grants: 14 auth, 3 capability catalogue, 2 registration identity, 3 Business Capability mutations, 2 Saved Business favourites, 1 Business Hours, 1 Trust Score and 1 Business Logo binding. The remaining 16 runtime grants are two auth mapping lookups, Connect replay consumption, two campaign operations, five public/directory reads, and six storage functions. Five non-public storage functions remain an open finding because database routines trust caller-supplied account/business/object identifiers or do not enforce tenant/provider authorization. Do not apply production cutovers until the release gates are satisfied; see full handover for the complete residual list and rationale.


Branch clarification: active inventory/security work is on `construction/auth-issuer-isolation-20261112`, with no PR currently attached. PR #272 is separate and remains on `integration/capability-gateway-qualification-20261110` (head `0eda4ea8e232c98264fe83c7aecc3c85f71a5596`), open/unmerged and reported not mergeable. Do not conflate their CI or commits; no merge is authorized.


### Function-body identity review

All 24 signed Actor Gateway wrappers independently compare signed request context to actual target/payload arguments and call the verifier that requires the Actor Gateway DB login, active actor, short-lived one-use nonce and full HMAC comparison. Saved Business remains favourites/bookmarks: creation may save an eligible public Business without membership; reads/deletes are scoped to the signed actor. Legacy campaign/profile/hours/trust/registration/capability operations enforce membership/admin checks in their function bodies, with old runtime grants removed only by their manual cutovers. Evidence review legacy functions rely on admin role without checking active status themselves; signed gateway wrappers add the active-account assertion, and runtime legacy grants remain a cutover gate. The five storage functions remain the open direct-runtime identity/tenant boundary finding.


Latest exact-head validation: branch HEAD `36fd0f63ec094a0603c3d3c272e04a456b2078a5` passed both CI jobs in run `43222978930` (55/55 quality steps). Its own inventory artifact (SHA-256 `504617d724670704e673ed22f4841069d02a19aceeca2674e9b6de9cdb73e64d`, captured 13:00:08 UTC) confirms 97 routines, 70 direct-grant findings, zero PUBLIC EXECUTE, and direct grants runtime 43 / gateway 25 / payment provider 2 / migrator 1. All routines are ghm-schema-owned, pinned and trusted. This supersedes the prior pending exact-head note.


### 12 November 2026 continuation â€” latest grant-authority checkpoint

The detailed current grant review and Campaign/directory-review remediation are maintained in [HANDOVER_2026-11-12_DATABASE_GRANT_AUTHORITY_REVIEW.md](./HANDOVER_2026-11-12_DATABASE_GRANT_AUTHORITY_REVIEW.md). Use that handover for the current branch and evidence; older grant counts and open-finding statements in this historical current-state document are retained for audit history and are superseded where the newer handover says so.

At the new construction checkpoint:
- Campaign create/update and owner directory-review presentation are moved behind signed Actor Gateway database wrappers.
- Their three legacy runtime EXECUTE grants are revoked by a forward-only migration.
- Disposable PostgreSQL 18 qualification covers active actor binding, cross-business denial, actor/target substitution, replay and disabled-account denial.
- Resource API has a 43/40 exact SECURITY DEFINER EXECUTE allow-list for the inventoried pre/post migration states. Production enforcement remains gated until the production catalog is independently reconciled.
- Production remains untouched; the migration is not approved for production application.

Do not use the older 36fd0f63 checkpoint as the current branch HEAD. The linked November 12 grant-authority handover records the later source SHA, CI runs and remaining production gates.

---

## 2026-11-12 â€” Render support resolution and current database connection inventory

Render support representative Amanda explicitly confirmed that normal application execution should use SQL-created login role(s) outside the Dashboard-managed credential list, while Dashboard-managed default credentials remain for controlled administration. The original `ghm_actor_gateway` role-creation/membership issue and complete support exchange are recorded in `docs/security/RENDER_ACTOR_GATEWAY_ROLE_SEPARATION_HANDOVER_2026-11-12.md` on the documentation handover branch and summarized in `docs/HANDOVER_2026-11-12_DATABASE_GRANT_AUTHORITY_REVIEW.md` on this construction branch.

The active security construction branch is `construction/auth-issuer-isolation-20261112`; it contains the isolated Auth Issuer, Actor Gateway, Resource API runtime, migrator and storage metadata work. PR #272 remains a separate older integration branch and is not the current working source. Do not merge or conflate them.

Source-level database connection inventory:
- Resource API: `GHM_RUNTIME_DATABASE_URL` â†’ `ghm_runtime` (production); `DATABASE_URL` is non-production fallback only.
- Auth Issuer: `GHM_AUTH_ISSUER_DATABASE_URL` â†’ `ghm_auth_issuer`.
- Actor Gateway: `GHM_ACTOR_GATEWAY_DATABASE_URL` â†’ `ghm_actor_gateway`.
- Migration runner: `GHM_MIGRATOR_DATABASE_URL` â†’ `ghm_migrator`, then explicit `SET ROLE ghm_schema_owner`.
- PayFast callback: `PAYFAST_CALLBACK_DATABASE_URL` â†’ `ghm_payment_provider`; PayFast remains paused and this is inventory-only.
- Resource API feature repositories and storage share the Resource API runtime pool; storage provider credentials are object-storage credentials, not separate PostgreSQL identities.

The active Resource API server composes `createApp({ authRoutesEnabled: false })`; the isolated Auth Issuer has its own server, pool and authentication persistence. This is implementation source evidence only, not proof of Render deployment, environment configuration or client routing cutover. Cross-product route compatibility, recovery delivery, live ACL reconciliation and deployment topology remain gates.

A stale read-only legacy-role qualification harness was corrected to align with the production `GHM_RUNTIME_DATABASE_URL` requirement, and `.env.example` now distinguishes production runtime credentials from the non-production `DATABASE_URL` fallback. The Campaign/directory-review manual cutover's malformed DO-block delimiter was also corrected after exact-head CI exposed PostgreSQL syntax error 42601 in disposable qualification. The exact-head CI run after these corrections must pass both jobs before qualification is claimed.

**Production remains unchanged and blocked:** Render role transition has not happened; no production SQL/privilege change, credential rotation, secret/environment update, migration, deployment, service provisioning, or traffic cutover occurred. A fresh independently verified production backup, actual live Render role/ownership/ACL inspection, TLS/network decision, and separately approved staged cutover/rollback remain required. PayFast and legal-document work remain parked.

### Runtime login contract clarification

Use the existing SQL-created `ghm_runtime` LOGIN directly for Resource API connections unless the architecture and startup verifier are deliberately changed. The current production config requires `GHM_RUNTIME_DATABASE_URL`, and Resource API startup requires `session_user=current_user=ghm_runtime` with no role memberships. Amanda's illustrative `ghm_app_user IN ROLE ghm_runtime` example would not pass that existing contract; do not copy it verbatim or weaken the verifier implicitly. Provision/rotate the existing `ghm_runtime` credential only through a separately qualified and approved process. No production credential or role change has occurred.

### 2026-11-12 â€” Render live role graph and trusted administrator membership contract

Fresh read-only production catalog queries reconfirmed `session_user=ghm_app_user`, `current_user=ghm_db_user`, the `role=ghm_db_user` setting on `ghm_app_user`, and the administrator's ADMIN OPTION memberships. `ghm_runtime` and `ghm_actor_gateway` are SQL-created restricted logins. The administrator is a member of both; `ghm_runtime` cannot SET ROLE `ghm_actor_gateway`, while `ghm_db_user` can SET ROLE `ghm_runtime`. `ghm_auth_issuer` is not yet present in the production role catalog.

Render's current service inventory has only `ghm-internal-runtime` as the production GHM web service. There is no separately deployed production Auth Issuer or Actor Gateway service yet. The old qualification and PayFast sandbox services remain non-target; PayFast stays paused.

The old `no_role_memberships` startup checks rejected Render's trusted administrator membership and would have blocked real production service startup. Resource API runtime, Actor Gateway and Auth Issuer checks now enforce `no_untrusted_role_memberships`: service login cannot be a member of other roles; only `ghm_db_user` may be a member of the service role; any other member is rejected. Migrator now separately verifies that only `ghm_db_user` may be a member of `ghm_migrator`, and only `ghm_db_user`/`ghm_migrator` may be members of `ghm_schema_owner`.

The Resource API runtime function EXECUTE verifier now recognises 41/38/27/24 function states across the Campaign/review and Authentication Issuer cutovers. The issuer qualification verifies the combined 24-function runtime state. The Campaign manual cutover duplicate transaction body and nested COMMIT were removed; its qualification now checks migrator/schema-owner identity and schema authority.

Exact-head CI after these changes remains pending; see `docs/HANDOVER_2026-11-12_DATABASE_GRANT_AUTHORITY_REVIEW.md` for the detailed live catalog evidence, prior CI failures, exact corrections and latest CI checkpoint. Production remains unchanged: no role/grant/credential/env/deployment/service/data changes, no fresh verified backup, and no issuer/gateway service cutover. Retain Dashboard admin for controlled administration and use existing SQL-created `ghm_runtime` directly for the Resource API only after all remaining gates pass.

## 2026-11-12 23:30 UTC â€” issuer qualification continuation

Latest construction branch checkpoint and exact-head CI correction are recorded in `docs/HANDOVER_2026-11-11_FULL_MIGRATION_SECURITY_AUDIT.md`. Branch HEAD before the correction was `c7b59ee93d954aa51311b79143ed961a7250302d`; a malformed Actor Gateway startup ACL source-contract test caused TypeScript build failure in run `43325617355`. Corrected in `95f0feb3f2419c3a1daac500f81e3e815bc85b82`; exact-head run `43328569213` was queued/in progress at the time of this note. Do not claim exact-head qualification until both required jobs pass.

PR #272 live state is OPEN/DRAFT/UNMERGED and currently mergeable, based on main `ad4fea43f2eb7bf959042b9db77a9f86e6bb531b`, head `c81e2bf2534febef9c5e49b39f60f85415f04ff1`. It remains separate from the active construction branch. Current branch/main comparison reports 1,566 ahead / 6 behind with an unusual merge base; do not blindly merge/rebase.

Connect issuer-origin branch exists at `e016f4e8fa241b65ec7f89330e88c18fd7f2d482`; QuoteFlow issuer-origin branch exists at `d2c9b48dc58e48e11e597c57204900c08c9d63fc`. Their previous branch CI is not evidence of integration atop current product migration PRs. See full handover for the required dependency-aware integration sequence. No production mutation, deployment, merge, secret change or paid resource change occurred.


## 2026-11-12 23:26 UTC â€” startup ACL contract syntax correction

Exact-head run `43328641760` failed in TypeScript build because the Actor Gateway startup ACL contract test had over-escaped regular-expression literals (TS1005 at lines 29â€“31 and 78). Web quality and Cloudflare preview passed; all database migration/inventory/qualification steps were skipped. Corrected the regex literals without weakening assertions in commit `acae5ea856fd8c695912d1990e4c8a27b0430c25`. New exact-head CI is pending. Full evidence is in the security handover. No production changes or merges.


## 2026-11-12 23:29 UTC â€” Authentication Issuer qualification milestone

Construction branch exact-head run `43328832429` passed `quality` and `web-quality` on `70671a19ae2f8f5d5f82121ed7d9d67f05b63e4b`, including PostgreSQL 18.7 disposable migrations, SECURITY DEFINER inventory, principal qualifications, guarded disposable issuer cutover, issuer lifecycle/runtime denial checks and full test suite. CI inventory artifact contained 103 SECURITY DEFINER routines and 75 preliminary non-owner EXECUTE findings (43 runtime, 30 Actor Gateway, 2 payment provider), with no PUBLIC execution, unsafe search_path, owner or language findings. These are inventory findings requiring exact signature-to-role reconciliation, not 75 automatically confirmed vulnerabilities. Artifact is pre-cutover only.

Updated CI workflow in commit `89fb0461ddac3763d721d0bf8cb04c34457ff355` to capture a second whole-database inventory after the disposable issuer cutover; new run `43329351747` is pending at this note. See full security handover for evidence, interpretation and next comparison. No production mutation, deployment, secret change or merge.


## 2026-11-12 23:30 UTC â€” product PR dependency refresh

Current Connect PR #68 head is `2eadf761400bb5a644b5907e670aacb68526c81f` (draft core GHM workflow migration); PR #69 is handover documentation and PR #33 is the disabled PayFast bridge. Current QuoteFlow PR #25 head is `065225304f3a19c97050aa237ebbfe578f649a43` (draft GHM-native identity cutover); PRs #20, #21 and #23 are separate identity adapter/storage migration dependencies. The prior issuer-origin branches are not integrated proof against these product PR heads. Full dependency note added to security handover. No branch rewrites or merges.


## 2026-11-13 â€” five-principal security review checkpoint

Source-level reconciliation documented in the full security handover. Resource API runtime has 43 pre-cutover SECURITY DEFINER signatures and exact 512 reviewed manual-cutover combinations; issuer has an exact 10-function allow-list and permits only two runtime external-identity lookup functions; Actor Gateway has an exact 33-function signed-wrapper allow-list; migrator is limited to its controlled schema-owner SET path; payment provider qualification proves PayFast-only settlement and no direct table privileges. Payment callback startup currently checks identity but not the complete function ACL; this is a pre-reactivation hardening gate while PayFast remains paused, and no PayFast code was changed.

Run `43329488561` on `0e986e448028a1a78e733b33b893b49721b2a8f4`: web-quality passed; quality is still in progress after the disposable manual issuer cutover, with issuer lifecycle and post-cutover whole-database inventory pending. No post-cutover report/artifact has yet been retrieved. No production change, merge, deployment, secret or routing change.


## 2026-11-13 â€” post-cutover inventory ordering defect corrected

Run `43329488561` passed both CI jobs, but inspection of its artifact found that the purported post-cutover inventory was captured after the qualification script had exercised rollback and left disposable PostgreSQL rolled back. Its 27 runtime direct grants (including 16 auth functions) and zero issuer grants therefore did not prove post-cutover state. Do not use the old comparison as cutover evidence.

Updated the qualification script to reapply the guarded issuer cutover after rollback checks and fixture cleanup, verify the exact runtime and issuer allow-lists, and leave disposable PostgreSQL in cutover state for the subsequent inventory step. Added a source-contract regression test and corrected the final issuer allow-list SQL escape. Exact-head run `43330073708` on `6778b015b388f782c2d1bf9e77cbb03a65254fbe` is queued/in progress. Full evidence in security handover. No production changes or merges.


## 2026-11-13 â€” qualification syntax failure corrected

Run `43330073708` failed at `node --check scripts/qualify-auth-issuer-cutover.mjs` because literal backslash-n characters had been inserted into the JSON summary object. The failure occurred before disposable migration/cutover/inventory steps; no production impact. Corrected with commit `2fe38cb56ca560cb57d145d8bcc37a574ac15a7a`; exact-head run `43330297297` is queued for quality and web-quality. See full security handover. No production changes, merge or deployment.


## 2026-11-13 â€” issuer lifecycle qualification SQL escape corrected

Exact-head run [43330297297](https://github.com/zaidhqdev-sys/GHM/actions/runs/43330297297) passed both source syntax checks, migration/build, preceding disposable database qualifications and web-quality, but failed at step 58, `Qualify isolated auth issuer lifecycle and runtime denials on disposable PostgreSQL`. The failure was not an ACL assertion: PostgreSQL rejected the final issuer allow-list query with SQLSTATE 22025 (`invalid escape string`) because the query used `LIKE 'auth\\_%' ESCAPE '\\\\'`; PostgreSQL's standard-conforming string handling treated the ESCAPE literal as two characters. The same query's intended purpose is simply to select function names with the literal `auth_` prefix.

Corrected the query to the equivalent, simpler predicate `left(p.proname, 5) = 'auth_'`. The first matching occurrence was updated in commit `0246ef0fea21dc41b28303741424fa98640fb787`; a follow-up scan found the final-state assertion still contained the invalid predicate, so it was corrected in commit `e48e7e34d26f2d609fb63e0d3abaeeb22d39cc4d`. A complete scan of the qualification script now shows all auth-prefix checks use `left(p.proname, 5) = 'auth_'` and no remaining `p.proname LIKE` escape predicate.

**Validation status:** the original failure log is conclusive for the SQL escape defect. The two correction commits are on `construction/auth-issuer-isolation-20261112`; exact-head CI for `e48e7e34d26f2d609fb63e0d3abaeeb22d39cc4d` has not yet been observed in the available workflow-run query. Do not claim the issuer lifecycle qualification or post-cutover inventory has passed until the new run completes, the lifecycle step succeeds, and both pre/post inventory artifacts are retrieved and reconciled by exact function signature, owner, direct/effective grantee, PUBLIC ACL and default ACL.

No production database, role, grant, credential, secret, Render environment, deployment, routing, traffic, backup or paid infrastructure was changed. No PR was merged. PayFast and legal-document publication remain paused.

### Next checkpoint

1. Confirm exact-head CI on `e48e7e34d26f2d609fb63e0d3abaeeb22d39cc4d` and inspect the issuer lifecycle step.
2. If it passes, retrieve both inventory JSON reports and verify the actual post-cutover runtime/issuer/gateway/payment-provider authority sets; do not rely on counts alone.
3. Add/retain a regression assertion that the qualification's auth-function filters avoid PostgreSQL multi-character ESCAPE literals, then update this handover with exact run and artifact evidence.
4. Continue the five-principal and cross-product dependency review only after this disposable qualification is green.


## 2026-11-13 â€” baseline SECURITY DEFINER artifact inspected

Retrieved the only artifact attached to failed run [43330297297](https://github.com/zaidhqdev-sys/GHM/actions/runs/43330297297): `security-definer-authority-inventory` (artifact ID `13994833038`, ZIP SHA-256 `7738ddd13fdfcb6a796164cdf707cd84aace174713004051e6c901477a591aa7`). The contained JSON SHA-256 is `00ff3198ee9e885d66ee4736c10a741c87f455866e48b947ecdda015ddcde9ce`. It was captured at `2026-11-12T23:37:17.658Z`, before the failed lifecycle step, from the explicitly disposable `ghm_disposable_test` database as `session_user=current_user=ghm_migrator`, PostgreSQL 18.7. It is a baseline/pre-cutover artifact, not a post-cutover inventory and not production evidence. The artifact decision is `REVIEW_REQUIRED_NO_AUTOMATIC_APPROVAL`; mutation is false.

Baseline catalog observations (103 SECURITY DEFINER functions):
- Direct EXECUTE grants: `ghm_schema_owner` 103, `ghm_runtime` 43, `ghm_actor_gateway` 30, `ghm_payment_provider` 2; no PUBLIC EXECUTE grants were found in this catalog snapshot.
- `ghm_auth_issuer` had zero direct SECURITY DEFINER EXECUTE grants before the manual cutover rehearsal, as expected for the pre-cutover state.
- Runtime's 43 include the auth lifecycle functions that the manual cutover is designed to remove, plus non-issuer functions. The auth set observed includes create-account, password lookup/set/rehash, session create/validate, refresh rotate/revoke, recovery issue/redeem/reset, QuoteFlow migration reset, external-identity lookup and Connect business mapping lookup. This inventory alone does not decide which read-only identity lookups should remain with Resource API; they require caller/route review.
- Actor Gateway had 30 direct gateway EXECUTE grants; payment provider had the two PayFast functions. No direct SECURITY DEFINER EXECUTE was granted to `ghm_migrator` in the captured catalog.
- Function default ACL snapshot showed global function EXECUTE default only for `ghm_schema_owner`; no PUBLIC default grant was present. The cutover qualification separately probes global and schema-scoped default ACL behavior.
- Role graph showed `ghm_db_user` as administrator member of the five application principals plus `ghm_schema_owner`, each with ADMIN=true, INHERIT=false, SET=false in this disposable setup; `ghm_migrator` has SET=true membership in `ghm_schema_owner`. This is a constructed CI role graph and must not be represented as a fresh production catalog.

**Artifact completeness limitation:** only one artifact was attached to failed run 43330297297. No second post-cutover authority inventory was produced by that failed run. Do not compare the baseline against a presumed final state or infer that the issuer received the intended ten-function allow-list. The next successful exact-head run must retain and publish both before/after (or otherwise independently captured pre/post) inventories and compare full signatures, owners, direct ACLs, effective role reachability, PUBLIC, global/schema default ACLs, table/column/sequence privileges and memberships.

The qualification script's allow-list currently names ten issuer functions. The manual cutover file is explicitly non-migration and documents that it must not be applied until issuer routes, service, private ingress, client configuration, credentials and rollback gates are ready. This remains disposable qualification only; production remains untouched. No merge/deploy/production role or grant changes were made. PayFast and legal publication remain paused.


## 2026-11-23 â€” standing GHM objectives and mandatory operating rules

The governing product direction is now documented in `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` on main (commit `03d7b6ccf35771c13ed4c0f024bb46fa6a7c793c`).

Standing objective: move ZAID Technologies products onto GHM; implement genuine capabilities the products require; continuously improve GHM through real product use. Connect and QuoteFlow are the immediate integration priorities. Supabase is legacy to remove, not a target dependency.

Mandatory workflow for every GHM task:
1. Read the objectives and the relevant current handover.
2. Inspect current main, relevant repositories, branches, PRs, existing implementation and exact-head validation.
3. Reuse existing work; do not create duplicate branches/PRs or requalify unchanged commits.
4. Make the smallest change that advances a real product workflow.
5. After each completed task, update the existing authoritative handover with exact changes, commit/PR, validation, production impact and next action.

This is the governing direction, not a substitute for detailed handovers. No production operation is authorized by this documentation.

## 2026-11-24 â€” QuoteFlow local-first boundary applied to GHM PR #306

- Re-read `docs/GHM_OBJECTIVES_AND_WORKING_RULES.md` and reconciled the GHM work against QuoteFlow's owner-confirmed architecture in QuoteFlow `docs/architecture/QUOTEFLOW_GHM_NATIVE_REBUILD.md`.
- QuoteFlow operational records (Customers, Items, Quotes, Invoices, line items, business preferences and reminder state) remain local-first. GHM is used for authentication/session lifecycle, canonical account identity, Business membership/role/selected Business context, onboarding, legal acceptance and authoritative entitlements when supported.
- GHM PR #306 (`feat/quoteflow-business-scoped-customers-quotes`, head `5b9a5d5b502b46008d5e2d8f46ad3a8d05853f6d`) adds Business-scoped Customer/Quote schema, migrations and APIs. Its proposed QuoteFlow Business Offering linkage conflicts with the owner's explicit no-cloud-operational-data decision. Do not merge, deploy, execute its migrations, or integrate those endpoints into QuoteFlow. Preserve the draft PR/branch for historical review; no branch deletion or PR disposition change is part of this record.
- QuoteFlow PR #25 remains the identity/control-plane cutover path. Its latest corrected source head `4ce8789f5da330d1ead1ffa374411e1fea76bc8a` passed typecheck/tests in run `45287025364`; Android preview run `45287025421` failed in the artifact workflow and is not a source-test failure. This does not establish production runtime/device/release verification.
- No production database, schema, migration, operational record, local storage, deployment, payment, secret, Render/Vercel setting, paid infrastructure or schedule was changed.
- Next product work: verify the GHM identity/session and Business membership path for QuoteFlow on the existing PR #25 branch. Do not add operational Customer/Item/Quote/Invoice persistence to GHM.

## 2026-11-24 â€” Project/Opportunity Connect cutover scope reconciliation

- Connect PR #70 (`feat/ghm-project-opportunity-cutover`, head `1ece6f54b1445f87b6dc1fd5fe624a2e46c7b5d1`) is the narrow existing Project/Opportunity caller cutover path. Exact-head Connect quality run `45290272778` passed.
- Connect PR #68 (`feat/ghm-opportunity-runtime-migration-20261110`, head `60f612ed50ba8af78a81824dd2fd9a9c4546b017`) is a broad, overlapping migration batch covering many additional workflows; exact-head Connect quality run `45277620881` passed, but it is not interchangeable with PR #70 and must not be merged alongside overlapping callers without reconciliation.
- Existing GHM main already registers Project list/create/detail/update routes. GHM PR #299 is not a clean dependency: it is 103 commits behind main and includes unrelated capability-governance migration/privilege changes in addition to Project route edits. Do not merge that stale branch wholesale.
- A separate assistant-created PR #307 added customer-only guards to Project create/detail/update routes. It is still draft and not qualified; it is not evidence of an agreed product requirement and must not be treated as a prerequisite to Connect cutover. Reconcile its route-role assumptions against the actual Connect authenticated actor contract before any promotion.
- Do not expand this into new Project APIs, data models, migrations or infrastructure. The product objective is to route the existing Connect workflow through the already implemented GHM API, preserving UI behavior and existing authorization.
- No production database, migration, deployment, runtime config, customer data, payment action, or paid infrastructure changed in this reconciliation.

### Cleanup â€” assistant-created Project authorization detour removed (2026-11-24)

- PR #307 was created by the assistant during the previous continuation without a demonstrated requirement from the Connect migration contract. The route-role change was unnecessary scope expansion.
- Restored `src/http/app.ts` and `src/http/app.test.ts` on its branch byte-for-byte to current GHM main (verified identical at blobs `28e159f0d687d8e7133cacba5583d941ea06b689` and `4289384d68a7ee2b4bbd8df93227121fbbbed385`). No Project authorization behavior remains changed by that branch.
- PR #307 is being closed as assistant-generated, unneeded work; it is not a product dependency. Its branch is preserved and not deleted.
- This cleanup does not alter GHM main application source, production database, migrations, deployment, runtime settings, customer data, payment state or infrastructure.




## 2026-11-25 â€” controlling product backend-transition baseline

The owner has confirmed the engineering objective: transition the already-built Zaid Connect and QuoteFlow products from their previous backend to GHM while preserving existing product functionality and user experience. This is backend replacement, not product reconstruction, redesign, scope reduction, or a new approval/qualification programme. Payment activation remains outside this work and PayFast remains paused. Do not make legal/counsel work, paid entitlements, checkout, AI, or unrelated GHM subsystems prerequisites to migrating workflows that do not depend on them.

The pre-GHM history boundary is the last product state before the first GHM production-replacement foundation commit, `83d66e6f7362649e2580a61189c6a460baf82a87` (2026-09-09 13:25 SAST). The 2026-09-10 construction handover confirms both products remained on Supabase and no product adapters/cutover had begun.

Baseline candidates recovered from repository commit history:
- Zaid Connect: code-bearing candidate `c32b4c6e824598908e9612a782c1217fb1a4cb5b` and latest pre-GHM documentation snapshot `abcffa73f893602c25310a58946bebb91fd7eeb5` (2026-09-03 SAST).
- QuoteFlow: code-bearing candidate `a2912bfacde704745a9d424fe4192cf528f603d7` and latest pre-GHM README snapshot `dbcf165978aa0456350fcb2aa995e2ec6436e892` (2026-09-02 SAST).

The baseline-to-current comparisons show the existing products and migration branches must be reconciled rather than rebuilt:
- Connect current main is 151 commits beyond the recovered snapshot; existing PR #70 is the narrow Project/Quote/Opportunity caller transition, while PR #68 carries additional distinct workflow migrations and overlaps #70. Preserve both branches; do not merge them together or substitute either wholesale. Reconcile only the unique active callers and use GHM APIs already present on main wherever possible.
- QuoteFlow current main is 11 commits beyond its recovered snapshot; existing PR #25 is 263 commits beyond that snapshot and contains the GHM identity/control-plane adapter. Preserve QuoteFlow's local-first operational records (customers, catalogue/items, quotes, invoices, quote lines, Business preferences and reminder state). GHM owns account identity/authentication/session lifecycle and Business membership/creation/selection/authorization only.

Known actual integration dependency: QuoteFlow's Authentication Issuer implementation exists in GHM main, but the current Render inventory has no separately deployed Authentication Issuer or verified HTTPS origin. The existing `ghm-actor-gateway` is a different service and is not a substitute. Continue independent Connect integration work while resolving the issuer through the existing hosting decision; do not create paid infrastructure or weaken the established trust boundary.

The current GitHub Free Actions allowance is exhausted for the November cycle; recent workflow attempts failed before job steps with no source diagnostics. Do not blindly rerun until the allowance resets. Reuse recorded local exact-source validation where the source SHA is unchanged, and perform only the smallest local validation needed for changed code. Do not report a workflow as failed due to code when no runner/steps ran.

This section supersedes historical September/October construction handovers wherever they imposed product-adapter prohibitions, broad shadow-qualification programmes, or blanket cutover gates that conflict with this owner-confirmed backend-transition objective. Existing security, tenant-isolation, authentication, and data-integrity requirements that are directly necessary for a working GHM backend remain in scope; do not expand them into unrelated platform programmes.

No application source, production database, role/ACL, credential, secret, runtime configuration, deployment, product routing, customer data, or payment state changed during this documentation reconciliation.


## 2026-11-25 â€” Authentication Issuer deployment feasibility confirmed

The isolated Authentication Issuer implementation is present on GHM main following merged PR #276. This does not mean a production issuer service is deployed.

Evidence checked on 2026-11-25:
- Merged PR #276 explicitly records that production issuer deployment remains blocked under the current $0 constraint because the Cloudflare Workers Free Argon2id feasibility test exceeded the existing CPU budget. The benchmark preserves the existing Argon2id profile `m=65536,t=3,p=1` and tests native/WASM PHC interoperability; the Worker Free CPU budget in the benchmark is 10 ms. Do not weaken the password hash profile or claim the Worker Free runtime is qualified.
- Current Render service inventory (including preview services) contains `GHM-Internal-Runtime`, `ghm-actor-gateway`, and old sandbox/qualification services, but no separately deployed Authentication Issuer.
- `ghm-identity-qualification` belongs to the old sandbox environment `evm-db43vk4s728c739fn460`, on branch `integration/ghm-identity-merge-candidate-20261018`. It is not the production issuer and must not be revived or repurposed as a shortcut.
- `ghm-actor-gateway` is a distinct service with a different trust responsibility; it is not the issuer.
- The existing GHM Internal Runtime remains a separate Resource API process on main, auto-deploy OFF. Do not co-host issuer secrets in the Resource API process or weaken ADR-001 isolation.
- ADR-001 permits distinct internal services or isolated processes only when process, credential, network and deployment isolation are demonstrably equivalent. It also states no Render services are to be created until a separate provisioning plan is reviewed and authorized.

Therefore the QuoteFlow GHM-native identity source transition can be prepared and tested at contract level, but live registration/login/refresh/logout cannot be declared operational until a zero-additional-cost hosting path meets ADR-001 and preserves the Argon2id profile. This dependency does not stop independent Connect source migration work. No new Render service, Worker, database, credential, secret, environment, production role/grant, deployment or payment state was changed during this inspection.


## 2026-12-01 â€” GHM mainline merge checkpoint

The following source integrations are now merged to `main` and have exact-head CI evidence:

- **PR #303** â€” manual Business Capability column-level INSERT/sequence privilege cutover source and disposable-PostgreSQL qualification. Merge commit `8d993117ca2680ab95165f978c3125262ddcf552`; exact-head run `45242302305` passed `quality` and `web-quality`. The production manual cutover was not executed.
- **PR #308** â€” public Directory supplier/contractor filter compatibility, protected featured ordering projection, and Business engagement analytics API. Merge commit `b387f5eb3480ba816cdf5ed5d4d0f8c2b1537dfe`; exact-head run `452` evidence and the dedicated analytics PostgreSQL qualification are recorded in `docs/06_Implementation/HANDOVER_2026-11-25_PUBLIC_DIRECTORY_FILTER_COMPATIBILITY.md`. Backend merge does not complete the Connect anonymous engagement caller fix.
- **PR #305** â€” fail-closed production migration batch selector/planner, exact contiguous-prefix/checksum guard, and read-only planner. Merge commit `bdbc6af93197c26f6a34549177025c4806f51745`; exact merged source head `98722838d8211a266f944dc4d7133aedc86cf3e1`; exact-head runs `#5815` and `#5816` both passed `quality` and `web-quality`.

After PR #305 merged, `config/production-migration-batches.json` was re-read from `main` and remains exactly `[]`. No production migration or manual cutover was executed. No production database, role/ACL, credential, secret, Render service/configuration, deployment, restart, payment action or paid resource was changed by these merges.

**Product-first next work:** continue the already-existing Connect Project/Opportunity caller cutover and the anonymous engagement caller correction against the now-merged GHM APIs. Keep QuoteFlow's Customers, catalogue/items, quotes, invoices, quote lines, preferences and reminder state local-first; do not revive PR #306's cloud operational-data model. QuoteFlow's GHM identity/session path still requires a compliant, separately deployed Authentication Issuer origin; Actor Gateway is not a substitute. Do not create paid infrastructure or weaken Argon2id/ADR-001 isolation. Preserve the existing local worktrees and use the active product PRs/handovers rather than opening overlapping work.


## 2026-12-01 â€” Product source merges and Render deployment reconciliation

**Merged and exact-head qualified source:**
- GHM #303 â€” manual Business Capability column-level INSERT/sequence privilege cutover source. Merge `8d993117ca2680ab95165f978c3125262ddcf552`; exact-head Actions passed. The manual production cutover has not been executed.
- GHM #308 â€” public Directory supplier/contractor filter compatibility, protected featured ordering projection and Business engagement analytics API. Merge `b387f5eb3480ba816cdf5ed5d4d0f8c2b1537dfe`; exact-head CI and dedicated disposable PostgreSQL analytics qualification passed.
- GHM #305 â€” guarded contiguous production migration batch planner/selector. Merge `bdbc6af93197c26f6a34549177025c4806f51745`; exact-head `quality` and `web-quality` passed twice after the mainline/test reconciliation. The production manifest remains exactly `[]`.
- QuoteFlow #25 â€” GHM identity/Business-control source merged as `79acd9e5b26bf6afd09b5551178705030daeca81`; exact-head typecheck/tests and Android preview build passed. Operational QuoteFlow data remains local-first. No production APK has been locally built, installed, or manually uploaded.
- Connect #70 â€” supported Project/Opportunity/Project Quote caller cutover merged as `0a10cc4faf9a200bd53a9c35bad620a7ea920c12`; exact-head Connect quality and Vercel preview checks passed. Project deletion remains fail-closed.

**Connect follow-on:** the broader existing Connect PR #68 remains open/draft and is not to be merged wholesale. Its current exact head `61ec51cebbb2f1c21a35ba899e327afff428c780` has successful Connect quality run #380, including the anonymous engagement transport regression tests. The branch is 32 commits behind current main and overlaps the now-merged #70 Project/Opportunity work. Reconcile unique callers only; preserve its existing branch and do not duplicate #70.

**Render inventory correction:** the 1-Dec read-only workspace inventory found an existing `ghm-auth-issuer` service (created 26-Nov) at `https://ghm-auth-issuer.onrender.com`, Free, Frankfurt, auto-deploy OFF. Its only deploy failed at build because `npm ci` omitted dev TypeScript declarations (`pg`, `jsonwebtoken`, `express`, etc.). Its URL is not a verified live issuer origin. The existing `ghm-actor-gateway` service remains Free/auto-deploy OFF and has historical startup failures `PORT must be a valid TCP port`. The Resource API has not deployed the newly merged #303/#308/#305 source; its last successful live deploy remains 10-Nov `c7cf1ebaf4db5912983bfa45bd42747c0854cfaf`.

**Deployment and production boundary:** source merges do not execute production migrations, the manual issuer cutover, or PR #303's manual ACL cutover. The production manifest is `[]`; the live ledger handover still records 52 pending migrations, and the new PR #308 migrations are additional to that older snapshot until reconciled. Do not deploy API/gateway/issuer code against an assumed schema or credentials. The issuer still requires the separately qualified `ghm_auth_issuer` principal, exact ACL allow-list, approved TLS/network topology, fresh verified backup, secret custody and separate operational approval. The Actor Gateway needs its own exact production DB ACL preflight and corrected startup port. Render Free's cold-start/private-network constraints remain relevant; do not add paid services or weaken TLS/ADR-001.

No production migration, manual cutover, role/ACL, credential/secret, Render environment, service setting, deployment, restart, payment action, paid infrastructure, or customer/device data was changed during these source merges and inventory reconciliation.


### Connect onboarding caller source merged (2026-12-01)

Connect PR #71 is now merged to Connect main as `ecf59e16f7f3d1ca133cf4cdc0ae529c81aae9db`. Its reconciled exact head `8b6da6b2a87bf8044a46084a570f28bcb54b8101` passed Connect Actions run #384 (all 24 quality steps) and Vercel Preview Comments. The existing OnboardingPanel now uses the authenticated GHM onboarding read/start/complete/dismiss routes without changing its UX. The matching GHM migration `20261110100000_create_account_onboarding_progress.sql` remains pending in production, so the source merge is not a live runtime cutover.

Connect PR #70 Project/Opportunity and PR #71 onboarding are both merged. Broad PR #68 remains open/draft and must be reconciled caller-by-caller; do not merge it wholesale or reintroduce those already-merged callers.


### Connect Marketplace and Business Engagement caller source merged (2026-12-01)

Connect PR #68 was narrowed to the supported Marketplace Directory and Business Engagement slice and squash-merged to Connect main as `41a1f1e6ac6253b5040b6ed849c7997e94b82147`. Its exact source head `68e6a1e08576c1b8c1d6447bc6e772b0d81b2a57` passed Connect Actions #388 (27 quality steps) and Vercel Preview Comments. Marketplace now uses GHM public Directory with supplier/contractor filters and featured-first projection. The anonymous engagement client is restricted to the one public event POST, sends no credentials/bearer or actor ID, and signed-in calls retain authenticated GHM transport.

The Analytics dashboard UI/read switch was deliberately excluded because historical Supabase analytics have not been imported. Trust Score, Business logo, Capability/admin-commercial, Notifications and Relationships/Outcomes were also excluded pending their distinct runtime/data/authority requirements. The prior broad PR #68 branch history is preserved; only the narrowed diff was merged.

The Connect Marketplace/engagement source is not yet live: GHM PR #308's new schema/API migrations are not applied and the Resource API is not deployed at the merged source head. Do not roll out Connect against the older Resource API. Complete the separately approved GHM production migration/credential/network and deployment process first, then verify the live Directory/engagement routes before Connect rollout.


### Auth Issuer Render deployment qualification update (2026-12-01)

The existing `ghm-auth-issuer` Render Free service's build issue was corrected with the non-secret build setting `NPM_CONFIG_PRODUCTION=false`. Deploy `dep-dc75tdh5efls73fc8llg` on GHM main commit `b3ef6481f51367ff2a34eb9b28952733d6774632` completed `npm ci` (167 packages) and `npm run build`/TypeScript successfully. Render reported one high-severity npm audit finding that still needs exact advisory identification; do not run `npm audit fix` blindly.

The process then failed closed at startup because `GHM_RUNTIME_DATABASE_URL` is missing. The deploy ended `update_failed`; `/readyz` has not passed. No DB URL, secret, signing key, issuer role, ACL, migration or TLS configuration was changed. The service must use the dedicated `ghm_auth_issuer` login and approved network/TLS topology, not Resource API `ghm_runtime` credentials. The build-only environment setting remains, and auto-deploy remains off.


## 2026-12-01 â€” Superseded PR cleanup and Auth Issuer isolation fix in progress

- GHM PR #244 (older separate Analytics/Engagement router/schema) is closed as superseded by merged PR #308's consolidated `business-analytics-router`, current event migration and disposable PostgreSQL qualification. Its branch is preserved.
- GHM PR #306 (cloud Customer/Quote operational-data model) is closed under the explicit QuoteFlow local-first boundary. Customer/catalogue/quote/invoice/quote-line/Business preference/reminder state stays on-device; GHM remains identity and Business-control plane. Its branch is preserved.
- GHM PR #299 was narrowed to tests, then closed without merge after exact-head CI showed three added tests incorrectly expected blanket business/admin denial on Project routes. Current authorization intentionally grants the `project` resource to all account roles and enforces account-scoped ownership. No Project implementation was changed by #299.
- GHM PR #243 remains open/draft. Supplier-classification schema and signed Actor Gateway update route are already on main; PR #308 supplies the current Directory read/featured behavior. Its remaining storage/commercial/identity work is broad and must not be merged wholesale.
- GHM PR #309, `fix(auth): isolate issuer transactions from Resource API pool config`, is in qualification. It addresses the actual Auth Issuer Render startup failure: `PostgresAuthPersistence` imports `withTransaction`, which previously statically imported the Resource API global pool and required `GHM_RUNTIME_DATABASE_URL` even though the issuer passes its own dedicated pool. The fix lazily resolves the shared pool only when no pool is supplied and adds a child-process regression test with `GHM_RUNTIME_DATABASE_URL` absent. Do not work around this code defect by copying Resource API credentials into the issuer.


### Auth Issuer shared-pool isolation bug fixed in source (2026-12-01)

GHM PR #309 merged to main as `1f052bfd6e2ea2db48a1cfbcee44057809a24ff0`. Exact-head Actions #5819 passed `web-quality` and all 75 `quality` steps, including disposable PostgreSQL Auth Issuer lifecycle/runtime-denial qualification. The Auth Issuer had failed startup because `src/db/transaction.ts` eagerly imported the Resource API global pool, which required `GHM_RUNTIME_DATABASE_URL` even when Auth Issuer supplied its own pool. The shared pool is now lazy-loaded only when callers omit an explicit pool; a child-process regression test verifies issuer persistence works with the shared Resource API URL absent.

No follow-up Render deploy was triggered. The previous issuer deploy remains failed; a new deploy still requires a verified dedicated `ghm_auth_issuer` DB URL/role and ACL, approved TLS/network topology, and identification/remediation of the one high-severity npm audit finding. Do not set or reuse Resource API `GHM_RUNTIME_DATABASE_URL` on the issuer.


### Auth Issuer Render re-check after PR #309 merge (2026-12-01 06:23Z)

A read-only Render reconciliation confirms the existing `ghm-auth-issuer` service remains Free/Frankfurt, tracks GHM `main`, and has auto-deploy disabled. No manual deploy is required from the owner at this point.

The latest observed deploy `dep-dc75tdh5efls73fc8llg` was triggered at 05:44Z against the pre-PR-#309 commit `b3ef6481f51367ff2a34eb9b28952733d6774632`, before PR #309 was merged. It completed dependency installation (167 packages) and TypeScript build, then failed at startup with `Missing required environment variable: GHM_RUNTIME_DATABASE_URL` through the old eager Resource API pool import. This is not evidence against the merged PR #309 fix; it is a deployment of the older source. The latest merged source now reads `GHM_AUTH_ISSUER_DATABASE_URL` in `src/auth-issuer/server.ts` and the shared transaction module resolves the Resource API pool lazily only when no explicit pool is supplied.

The Render inventory still contains only the existing primary `ghm-db` PostgreSQL instance (database `ghm_db`, Frankfurt, PostgreSQL 18); no separate database resource was created. The Auth Issuer must use the dedicated `ghm_auth_issuer` login within the approved GHM database topology, not `ghm_runtime`. Its startup enforces principal identity, a strict least-privilege role profile, exact issuer function grants and TLS mode (`GHM_AUTH_ISSUER_DATABASE_SSL_MODE=internal|external` in production). The source contract and disposable-PostgreSQL qualification passed on PR #309, but the production role/ACL, URL/secret custody, and approved network/TLS preflight have not been demonstrated by the Render inventory. Do not set a URL or change environment variables until those checks and the current secret source are verified.

The same deploy reported one high-severity npm audit finding; its package/advisory identity remains unverified. Do not run `npm audit fix` blindly. The service remains unready; `/readyz` has not passed. No Render environment variable, service setting, database role/ACL, credential, secret, production migration, deployment after PR #309, or restart was changed during this re-check.

**Next action:** complete the existing dedicated issuer principal/ACL and network/TLS preflight against `ghm_db`, verify the already-authorized secret source and resolve the exact npm advisory. Only then deploy the merged `main` source to the existing service and verify startup plus `/readyz`. Auto-deploy remains off, so a deploy must be deliberately triggered; the owner does not need to manually deploy at this stage.


### Auth Issuer production principal/ACL read-only preflight (2026-12-01 06:24Z)

A read-only query against the existing Render PostgreSQL `ghm-db` / `ghm_db` confirms `ghm_auth_issuer` already exists. Its observed role flags are consistent with the source's intended isolated login: LOGIN=true, INHERIT=false, SUPERUSER/CREATEDB/CREATEROLE/REPLICATION/BYPASSRLS=false. It is not a member of `ghm_db_user`.

The production ACL is **not yet provisioned for issuer startup**:
- `CONNECT` on the database is present.
- `USAGE` on schema `ghm` is absent.
- `CREATE` on the database and schema is absent (correct).
- Direct table and sequence privileges are absent (correct).
- Of the 10 exact function signatures required by current `src/auth-issuer/database-privileges.ts`, only 8 exist in the live database and none is executable by `ghm_auth_issuer`. The absent signatures are `ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer)` and `ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer)`.
- The live `ghm_runtime` role currently has a broader set of auth function EXECUTE privileges than the Auth Issuer's desired two-function runtime allow-list. This is a separate production privilege reconciliation, not something to silently change as part of issuer startup.

This confirms the issuer is not deploy-ready even after the PR #309 source fix. Do not trigger a deploy, set environment variables, or grant privileges based on this query alone. First reconcile the exact production migration ledger and intended issuer ACL/cutover scripts against the current mainline source, confirm the missing auth lifecycle functions' migration source and compatibility, and obtain the explicit operational approval required for any production migration or ACL mutation. No production SQL mutation was performed; all queries were read-only. The existing Resource API `GHM_RUNTIME_DATABASE_URL` remains untouched.


The current mainline's guarded manual cutover is `database/cutovers/20261112010000_authentication_issuer_privilege_cutover.sql`; it is explicitly not an automatic migration. It requires `session_user=ghm_migrator` and `current_user=ghm_schema_owner`, grants schema USAGE plus the exact issuer function allow-list, and removes Resource API runtime authentication lifecycle grants. Its own header warns that applying it before all auth routes are moved to the isolated issuer will break registration/login/refresh/logout/password reset on Resource API. The production migration batch manifest remains exactly `[]`.

The two missing issuer function signatures map to migrations `20261112020000_add_token_bound_password_recovery_reset.sql` and `20261112030000_add_conditional_password_rehash.sql`. Their existence in mainline does not prove they are applied in production. A read-only attempt to inspect `ghm.ghm_schema_migrations` through Render's read-only query connection was denied (`permission denied for table ghm_schema_migrations`); therefore the live ledger state for those versions remains unverified in this session. Do not bypass this with the application login or run the manual cutover. Use the established `ghm_migrator` forensic audit path and exact approved pre-cutover qualification when continuing.


### Production pending-migration allowlist reconciliation â€” 2026-12-01

The read-only production forensic reconciliation against `ghm_db` (session/current principal `ghm_migrator`, with the guarded temporary `ghm_schema_owner` role) returned `INVESTIGATE` solely because two merged PR #308 migrations were absent from `config/pending-migrations.production.json` while both were absent from the live migration ledger:
- `20261125010000_add_protected_business_featured_directory_order.sql`
- `20261125020000_add_business_engagement_analytics.sql`

The comparison showed 52 expected pending entries and 54 actual missing entries; the other 52 matched exactly. `unexplained_mismatches` and `name_mismatches` were both zero, and the 10 retained historical ledger entries were verified against registered history. PR #308 is merged to `main` as `b387f5eb3480ba816cdf5ed5d4d0f8c2b1537dfe`; its exact-head CI and disposable PostgreSQL analytics qualification passed. The two migration source files were inspected: the first adds the protected featured-order projection; the second adds Business engagement event/dedupe storage, profile-view counting and the bounded runtime grants described in PR #308.

The production pending allowlist has now been reconciled to include those two exact migration version/name pairs (54 entries total) in commit `6c4d6b91dde7d3b00f63202e21f84954591289f6`. This is an allowlist/documentation change only. The production batch manifest remains exactly `[]`. No production migration, database object, ACL, service configuration, deployment, or product rollout was changed. **Required next check:** rerun `node scripts/forensic-migration-reconciliation.mjs --allow-pending` from the established `C:\\GHM-migration-audit` worktree after syncing this updated allowlist, and record the resulting verdict. Do not treat the earlier `INVESTIGATE` result as a pass, and do not apply either migration as part of this reconciliation.


### Production forensic migration reconciliation â€” final verification 2026-12-01

After reconciling the two PR #308 migrations into `config/pending-migrations.production.json`, the forensic audit was rerun from `C:\\GHM-migration-audit` against production `ghm_db` using `node scripts/forensic-migration-reconciliation.mjs --allow-pending`.

Final result: **`PASS_WITH_PENDING`**. The report confirms:
- Authority check passed; `expected_database=ghm_db`; `read_only_transaction=true`; initial principal `ghm_migrator`; guarded role transition to `ghm_schema_owner` succeeded.
- `pending_allowlist_mismatch_count=0`.
- `unexplained_mismatches=[]`; `name_mismatches=[]`; `unrecognized_extra=[]`.
- All 10 retained historical ledger entries are `VERIFIED_RETAINED_HISTORY`.
- The 54 pending migration entries match the production allowlist exactly, including PR #308 migrations `20261125010000` and `20261125020000`.

Interpretation: repository-to-ledger forensic reconciliation is clean with 54 explicitly allowlisted pending migrations. This is not a production migration approval or execution. No migrations were applied; production schema and data were not changed; `config/production-migration-batches.json` remains exactly `[]`. Keep the pending list as an explicit record of unapplied migrations until separately reviewed and approved.


## 2026-12-01 â€” PR #296 pending migration fixture reconciliation

PR #296's first exact-head CI run `#5821` (source head `05d2362c6029f914acd2cf2375779917131e081e`) had `web-quality` pass and `quality` fail only in two migration-audit checksum tests. The failure was a stale hard-coded `EXPECTED_PRODUCTION_PENDING_MIGRATIONS` fixture: it omitted the PR's own `20261116200000_narrow_business_identity_runtime_insert` entry. The disposable PostgreSQL qualification had already passed, including the new Business Identity column-INSERT allow/deny checks and the rest of the migration chain.

The PR branch's pending allowlist was then reconciled to the current mainline list (54 entries) plus its own migration, for 55 exact pending entries. The hard-coded migration-audit fixture was updated with the same exact version/name pair. The production pending allowlist on main remains 54 entries until this PR is merged; the production batch manifest remains exactly `[]`.

The two branch updates are commits `84b1e70a7097853d679f94e907574d84caba87c6` (pending allowlist) and `88e1ff5d9f1b4495ea0f82e4742844e282bee4a3` (test fixture). PR #296 remains draft and unmerged. New exact-head CI run `#5823` (`46593287574`) was automatically triggered against `88e1ff5d9f1b4495ea0f82e4742844e282bee4a3`; at handover update time, both `quality` and `web-quality` were still running. Do not merge or apply the migration until that exact-head CI passes and the PR's mainline divergence is reconciled. No production database, role/ACL, deployment, service configuration, credential, secret, or live data was changed.


### PR #296 â€” second exact-head CI failure and fixture correction (2026-12-01 06:52Z)

Exact-head CI run `#5823` (`46593287574`) completed with `web-quality=success` and `quality=failure`. The only failed step was `Migration audit policy tests`; both failures were the duplicated test named `production pending allowance is pinned to the reviewed pending migration set` (test locations around lines 304 and 344 in `scripts/migration-audit-checksum.test.mjs`). The actual production pending list had two additional current-main entries not represented in the branch's hard-coded `EXPECTED_PRODUCTION_PENDING_MIGRATIONS` fixture:
- `20261125010000_add_protected_business_featured_directory_order`
- `20261125020000_add_business_engagement_analytics`

Added both exact version/name pairs to the expected fixture. Commit: `50fbe778aea1238e585bdfce2104c55529adf2a7`. Branch pending allowlist remains 55 entries: current main's 54 plus this PR's `20261116200000_narrow_business_identity_runtime_insert`. PR #296 remains draft. The new head has been confirmed as `50fbe778aea1238e585bdfce2104c55529adf2a7`; a CI run for that head was not yet visible at the time of this handover update, so do not claim it has passed or merge. The production pending allowlist on main remains 54 entries until merge, and `config/production-migration-batches.json` remains exactly `[]`. No production DB, ACL, deployment, service setting, credential, secret, or live data was changed.


## 2026-12-01 â€” PR #296 CI pass and mainline reconciliation

PR #296's corrected exact-head CI run #5824 passed both `quality` and `web-quality` on commit `50fbe778aea1238e585bdfce2104c55529adf2a7`. The branch was reconciled with current `main` using merge commit `d2d6264126140f5b2f391c9e36658392bd7a0093`, with parents `46058fe29d786169e5e99013e3380810977f3756` (current main) and `50fbe778aea1238e585bdfce2104c55529adf2a7` (PR head). Comparison confirms the branch is 14 commits ahead and 0 behind main; the PR diff remains the seven intended files. The PR branch pending allowlist is 55 exact entries (main's 54 plus its migration), while main's production pending allowlist remains 54 until merge. New exact-head CI run #5825 (`46594386467`) was queued against merge commit `d2d6264126140f5b2f391c9e36658392bd7a0093`; its result is pending. PR #296 remains draft. Production batch manifest remains exactly `[]`; no production migration, ACL/grant, deployment, service configuration, credential, secret, or live data was changed.


PR #296 merge-head CI run #5825 follow-up: `web-quality=success`; `quality=in_progress` as of 2026-12-01 06:55Z, executing the disposable PostgreSQL Business Capability lifecycle/two-session assertion replacement qualification. No failed steps were reported at this check. Keep PR draft and do not merge until the complete `quality` job succeeds.


### PR #296 â€” merge-head CI #5825 passed; latest mainline delta identified (2026-12-01 08:59 +02:00)

Exact merge-head Actions run #5825 (46594386467) completed successfully on PR head d2d6264126140f5b2f391c9e36658392bd7a0093: both quality and web-quality passed. The full quality job completed all steps, including disposable PostgreSQL migration application, Business Analytics qualification, Business Identity supplier/column-INSERT allow/deny qualification, the complete test suite, and migration audit policy tests. The web build, tests, dependency audit and toolchain checks also passed.

A fresh comparison against current main shows the PR head is 14 commits ahead and 2 commits behind, not 0 behind as the earlier handover entry stated. The two commits added to main after merge base 46058fe29d786169e5e99013e3380810977f3756 modify only docs/GHM_CURRENT_STATE.md; no source/migration/config files changed in that delta. The PR diff currently has eight changed files: the seven functional/migration/test files plus docs/HANDOVER_2026-11-16_ACTOR_GATEWAY_HOSTING_AND_CREDENTIALS.md. Preserve that existing handover update; do not discard it. Before merge, bring the PR branch forward to the latest main and rerun exact-head CI on the resulting head. PR #296 remains draft and unmerged.

Production remains untouched: main's production pending allowlist remains 54 entries (PR branch has 55 including its migration), config/production-migration-batches.json remains exactly [], and no production migration, ACL/grant, deployment, service configuration, credential, secret, or live data was changed.

### GHM Windows worktree inventory and preservation rules â€” 2026-12-01

A dedicated PR #296 reconciliation worktree was created at `C:\GHM-pr296-reconcile` because the existing `C:\GHM-main` and `C:\GHM` worktrees contain unrelated in-progress work. The PR #296 branch was reconciled with `origin/main` using merge commit `887e09bacd2b922f0f8788c1a22b60836a86de51`, with parents `a09b4703f5d51d316420d0d1e34227a6bda7fde8` and `183252d2eaf49a4e9ca7aa49795af525a6f753cf`. The merge completed cleanly. The resulting PR diff is seven files: the production pending allowlist, the Business Identity INSERT migration, the Actor Gateway hosting/credentials handover, `package.json`, the migration checksum test, the PostgreSQL supplier-classification qualification, and the Business Identity migration contract test. The branch was 16 commits ahead and zero behind `origin/main` immediately after the merge. Exact-head CI for this merge commit has not yet been observed; push the branch and verify both required jobs before considering the PR ready.

The following Windows worktree inventory was refreshed from `git worktree list --porcelain` and per-worktree read-only status checks at 2026-12-01 07:29:31Z. It is an inventory, not authorization to clean, reset, switch, remove, or repurpose any worktree:

| Path | Observed HEAD / branch | Observed purpose or preservation note |
|---|---|---|
| `C:\GHM` | `2f74aa7e`, detached | Dirty: three tracked business-capability contract/service/test files modified; six untracked files (two `.env` backups, two read-only audit scripts, production ledger CSV and migration-audit TXT). Preserve all. |
| `C:\GHM-audit-pr140` | `607d2e76`, detached | PR #140 audit checkout. |
| `C:\GHM-checksum-validation` | `1da850d2`, `integration/ghm-dependency-security-refresh` | One untracked `npm-audit-fix-dry-run.json`; preserve. |
| `C:\GHM-identity-qualification` | `284972b3`, detached | Identity qualification checkout. |
| `C:\GHM-main` | `69e1e03b`, `feat/actor-gateway-production-migration-batches` (behind own remote by 6) | Dirty staged/unstaged changes across Actor Gateway, migrations, qualification scripts, enquiry repository and handovers; untracked storage migration backup, scan output and `scripts/lib/` qualification guard files. Unfinished merge `MERGE_HEAD=93ff3c774ce225760b0e3e2cf99a770b38e8a097`. Preserve everything; do not abort, quit, reset, switch, stash or commit. |
| `C:\GHM-migration-audit` | `9a77bddc`, detached | Staged modification to `config/pending-migrations.production.json` (8 insertions) and untracked `.env.before-target-correction.bak`; preserve. |
| `C:\GHM-pr296-reconcile` | `05bc0593`, `main` | Clean and synchronized with `origin/main` (`0 0`). |
| `C:\GHM-pr298-github-continuation` | `b6b96c44`, `feat/pr298-github-continuation-20261122` (behind own remote by 128) | Clean; historical PR #298 continuation checkout. Do not update without reviewing PR/branch intent. |
| `C:\GHM-pr298-validation` | `5d090283`, detached | PR #298 validation checkout. |
| `C:\GHM-pr303` | `d74ce848`, `fix/business-capability-column-privilege-audit` | PR #303 merged checkout; fast-forwarded to its own remote branch on 2026-12-01, clean and synchronized. |
| `C:\GHM-pr305-ci-20261123` | `a0aa50b5`, detached | PR #305 CI checkout. |
| `C:\GHM-prod-migration-audit` | `63db9dde`, detached | Production migration audit checkout. |

Before any future GHM task, inspect `git worktree list` and the target worktree's status before creating or switching worktrees. This snapshot must be refreshed when worktrees are intentionally added or removed. Do not remove a worktree merely because its branch is detached or its task appears complete; first verify its purpose, status, untracked files and handover references. No existing worktree was cleaned or removed during PR #296 reconciliation.



### Local main checkout synchronization â€” 2026-12-01

The existing checkout at `C:\\GHM-pr296-reconcile` is the clean local-main checkout. The latest read-only inventory at 2026-12-01 07:29:31Z verified:
- Branch: `main`
- HEAD: `05bc0593ce6a5abd943ec5c08f4687e25905d910`
- `git status --short --branch`: `## main...origin/main` (clean)
- `git rev-list --left-right --count main...origin/main`: previously verified `0 0`; current inventory still shows synchronized branch status.

This is a Git checkout synchronization only. It did not run migrations, change production database state, change service configuration, deploy services, or alter product routing. The production migration batch manifest remains exactly `[]`.

The 2026-12-01 07:29:31Z inventory refreshed every registered worktree. It confirms `C:\\GHM-main` remains dirty with its unfinished merge and behind its own remote by six commits; `C:\\GHM` and `C:\\GHM-migration-audit` also contain preserved changes. The PR #303 checkout is clean and synchronized with its own remote. No worktree was modified, removed, switched, stashed, reset or cleaned during this inventory. Treat the table above as the current observed snapshot, and refresh it again before any future branch/worktree operation.


### PR #303 local branch reconciliation â€” 2026-12-01

After confirming PR #303 was merged into `main` at `8d993117ca2680ab95165f978c3125262ddcf552` and its exact-head CI run `45242302305` passed both `quality` and `web-quality`, the existing Windows worktree `C:\GHM-pr303` was reconciled against its own remote branch, not against `main`.

Before the fast-forward, the worktree was clean at `3af71a78`, one commit behind `origin/fix/business-capability-column-privilege-audit`. The local HEAD was verified as an ancestor of that remote branch. A fast-forward-only update completed successfully to `d74ce8488a0be8d5f243eff1ed0d88b738b85f08` (`docs: record column privilege cutover CI qualification`). The resulting worktree is clean and synchronized with its own remote branch (`0 0` ahead/behind). The update contained only an eight-line addition to `docs/HANDOVER_2026-11-20_SIGNED_BUSINESS_CAPABILITY_CREATE.md`.

This is a local Git checkout reconciliation only. It did not merge/rebase the branch onto current `main`, execute PR #303's manual production ACL cutover, apply migrations, alter production database state, deploy services, or change product routing. PR #303's merge does not authorize its manual cutover.

The broader Windows worktree inventory above remains a historical snapshot except for the updated `C:\GHM-pr303` row and the separately recorded local-main synchronization. Refresh `git worktree list` and every worktree's branch/status before any further branch or worktree operation. Preserve the in-progress merge and all staged, unstaged, and untracked work in `C:\GHM-main`.


## Open GHM PR reconciliation snapshot â€” 2026-12-01

Compared the seven currently open GHM pull requests against current `main` at `551eec95dd21a7f829b3321c548913743870ce54`. This is a source/PR disposition snapshot; no PR was merged, closed, rebased, marked ready, or otherwise mutated by this review.

| PR | Current head | State / CI evidence | Current disposition |
|---|---|---|---|
| #304 â€” five-product early-access readiness audit | `273792177458803b7626497b9b079913344c428f` | Draft; docs-only (two files); no Actions run associated with this head. 18 ahead / 162 behind current main. | Keep draft while its older 24-Nov free owner-led early-access framing is reconciled with the controlling 25-Nov owner correction in its own handover: the actual objective is full existing Connect + QuoteFlow backend replacement, not a reduced pilot/directory-only release or new gates. |
| #286 â€” storage metadata runtime ACL cutover model | `a1981c15e56ebbc8f5ddc61de38749f33ccd6d6a` | Draft; exact-head CI run `43851565492` / #5113 passed. Eight changed files; 42 ahead / 312 behind current main. | Selected as the next focused branch reconciliation because it adds the five-function `storageMetadata` manual cutover/rollback and runtime ACL stage. Integration must preserve current main's separate `registrationIdentityWrite` and `registrationIdentityRead` groups, add storage as an eleventh group (2,048 modeled combinations), and retain the exact current 43-function baseline. Do not replace main's newer ACL model with the older PR file. Manual production cutover remains unauthorized. |
| #285 â€” bounded incremental production migration execution | `1bde56b93b00408b3bd18093390ec221fd2f72fe` | Draft; CI completed successfully on the current PR head. 19 changed files; 152 ahead / 312 behind. | Keep draft; do not merge wholesale. PR #305 has since merged the current guarded contiguous-batch planner/selector and current pending inventory/manifest boundary. #285 has unique preflight, drift-classifier and qualification files that require individual comparison against current main before reuse. |
| #264 â€” gateway registration identity milestone | `b2f7f1d514dd380db1579c907cf06efa9ff48fa1` | Open, non-draft; docs-only (three files); CI successful on its head; 3 ahead / 852 behind. | Historical documentation checkpoint. Do not merge stale docs wholesale or use it as an implementation source; current mainline and current-state handover supersede its old next-step sequence. |
| #243 â€” supplier classification / Marketplace integration | `1246ed74a81b3fc607e6f65f3cd8036bc081ab1b` | Draft; CI run #2362 passed on the recorded head; broad/old branch (38 ahead / 864 behind). | Keep open/draft and preserve. Supplier schema/update route and current Directory/engagement slices are already merged through later mainline PRs (#308 and Connect #68). The original branch also carries unrelated storage, Business Identity and commercial work; do not merge wholesale or activate paid workflows. |
| #233 â€” PayFast ITN payment-date timezone | `ea028a20967b686e90ea0fbe451a8e4b9dee57ef` | Draft; CI successful on its head; two changed files; 2 ahead / 881 behind. | Parked under the owner's payment-scope direction. No payment activation or provider callback changes as part of current backend replacement. |
| #201 â€” QuoteFlow legal acceptance | `dd0cfb5bb5564b0d7fb560530533fd77a4573d5a` | Draft; CI successful on its recorded head; six changed files; 13 ahead / 1,109 behind. | Parked/deferred by owner direction; not a GHM backend-replacement prerequisite. Preserve the recorded database actor-binding concern; do not merge, deploy, seed or activate. |

Closed PR #298 remains closed/unmerged (closed 2026-11-23); its old migration-batch workstream is not an open PR. PR #305 is merged at `bdbc6af93197c26f6a34549177025c4806f51745`; PRs #303, #308 and #309 are also merged as recorded above. Do not revive closed/superseded PRs merely to synchronize their historical worktrees.

### Next branch task

Reconcile PR #286's storage metadata runtime ACL stage against current main in an existing clean historical worktree, without touching the unfinished `C:\\GHM-main` merge or other preserved dirty worktrees. The PR's historical CI pass is not a current-main integration pass. Preserve all current main ACL groups and qualify the integrated 11-group/2,048-stage model plus the exact storage cutover/rollback SQL on disposable PostgreSQL only. Keep the production cutover, migration, service deployment and live ACL changes out of scope absent separate explicit authorization.


## PR #310 storage metadata ACL integration merged â€” 2026-12-01

PR #310 (`fix(db): integrate storage metadata ACL cutover stage on current main`) was merged by squash to `main` at `ead0872b2d074c3860c962c302fe7fa1739d5522`. The merged PR head was `dbed6624a719c0d533b75f2e9f4b4bc47a96fbbc`; the PR is closed and merged. Exact-head CI run `46606257902` completed successfully: both `quality` and `web-quality` passed. The preceding exact-head run `46599834587` also passed both jobs. No reviews or unresolved inline review threads were present at merge time; GitHub reported the PR mergeable.

The integration preserves the current 43-function baseline and all existing manual ACL groups, adds storage metadata as the eleventh group, models 2,048 combinations, and retains eight functions after all modeled cutovers, including `ghm.storage_get_public_business_logo(bigint)`. It adds guarded manual cutover and rollback SQL under `database/cutovers/` (not migrations), plus disposable PostgreSQL qualification that executes those exact artifacts, verifies denials and Actor Gateway wrapper access, and verifies rollback.

**Scope boundary:** this merge changes source, tests, manual SQL artifacts and handover documentation only. It does not authorize or perform the production storage ACL cutover. No production migration, grant/ACL, role, credential, secret, Render setting, deployment, bucket, object, or traffic was changed. The production cutover remains separately gated on deployed and qualified Resource API/Actor Gateway, isolated principal checks, provider lifecycle dual-proof, role administration, fresh verified backup/recovery, and explicit owner authorization.

The PR #286 historical branch remains unchanged and open/draft; its storage-specific work has been integrated through PR #310 on current main. Refresh the full Windows worktree inventory before any subsequent branch/worktree operation. Preserve the unfinished merge and all staged, unstaged, and untracked work in `C:\\GHM-main`.


## PR #285 production migration execution branch disposition â€” 2026-12-01

PR #285 (`feat: add bounded incremental production migration execution`) was reviewed after PR #310 merged. It remains open/draft at head `1bde56b93b00408b3bd18093390ec221fd2f72fe`, 152 commits ahead and 315 behind current main; its branch diverges from main at `61cd1121a1fb30e3b28c250b7b6812707f1c9109`. It is not safe to merge or rebase wholesale.

The bounded production migration batch selector/runner work from this historical branch was superseded and integrated through PR #305, merged at `bdbc6af93197c26f6a34549177025c4806f51745`. Current main has the guarded contiguous-prefix runner; `config/production-migration-batches.json` was verified as exactly `[]`. No production execution is authorized.

PR #285's remaining unique files include a read-only preflight hard-coded to the historical first four pending migrations, a disposable qualification for that same old prefix, an earlier batch-guard qualification, and a storage migration drift classifier. The first-four scripts are tied to an obsolete queue and are not candidates for wholesale reuse against the current pending inventory. The drift classifier is an isolated historical artifact not present on main; it has not been shown to be required by the current production audit or migration runner. No unique PR #285 code was copied or merged during this review.

**Disposition:** preserve PR #285 open/draft as historical source for now; do not rebase, merge, cherry-pick or revive its first-four migration assumptions. Any later reuse of an isolated helper must first be justified against the current live ledger, pending queue and current main migration/qualification contracts. Keep the production batch manifest exactly empty and do not run production migrations. No production database, role, ACL, secret, Render setting, deployment or migration state was changed.


## PR #304 product-readiness audit disposition â€” 2026-12-01

PR #304 (`docs: audit five products for early-access readiness`) was reconciled against its controlling source handover, `docs/HANDOVER_2026-11-22_PRODUCT_EARLY_ACCESS_READINESS_AUDIT.md`, and current main. The PR is documentation-only (two files: this current-state index and the five-product audit), 18 commits ahead / 166 behind main, and diverged from main at `93ff3c774ce225760b0e3e2cf99a770b38e8a097`. It is not a safe candidate for wholesale merge; its current-state index addition duplicates existing product-audit references and has become stale.

The audit's 25-November section `SUPERSEDING OWNER SCOPE: GHM BACKEND REPLACEMENT ONLY` is the controlling owner instruction. It explicitly supersedes the earlier 22â€“24 November audit recommendations and the earlier 25-November process-incident wording where those describe owner-led pilot/free-only/directory-only phases or add release gates. The binding objective is to replace the previous backend with GHM for the existing full Zaid Connect and QuoteFlow products while preserving their intended functionality. Do not redesign, reduce, disable or defer existing non-payment product workflows to fit a pilot. Payment activation remains outside the immediate backend-replacement task; the owner will arrange legal documents after the GHM migration and then proceed to full release with the payment architecture. No counsel review or PR #201 legal acceptance is an engineering prerequisite.

**Duplicate-work decision:** do not merge PR #304. Its only proposed changes are documentation; the current-state index duplicates information already present on main, while its audit includes historical portfolio conclusions and superseded recommendations. Preserve the complete audit and its provenance on its existing branch for historical reference, but close PR #304 unmerged as superseded. Do not cherry-pick its stale index update or copy the historical audit wholesale into main. The controlling 25-November owner scope remains recorded in the branch's audit and must be applied in all Connect/QuoteFlow work.

No product source, GHM backend, production database, deployment, payment configuration, legal package or service setting was changed in this reconciliation. No production action was taken. Next engineering work remains the actual Connect and QuoteFlow GHM backend replacement and parity, not another readiness programme.


## PR #264 gateway registration identity documentation disposition â€” 2026-12-01

PR #264 (`docs: record gateway registration identity milestone`) was checked against current main. It is documentation-only (three files, 32 insertions), with three commits ahead / 857 behind main and merge base `d521fab2030e20176541e0709245a5aedb52236e`. Its changes are historical checkpoint notes describing PR #263 and the then-next API-client cutover step.

Those facts are already recorded in the mainline core release handover and ADR-001, including subsequent registration identity GET/PUT integration (PR #266), Actor Gateway and Auth Issuer integration history, later production-readiness constraints and current migration status. The proposed additions do not contribute a unique current implementation or required decision; merging the old current-state index and stale next-step text would duplicate and potentially misstate current status.

**Disposition:** close PR #264 unmerged as superseded documentation. Do not cherry-pick or copy its three documentation changes. The underlying gateway registration identity implementation was already merged through PRs #263 and #266 and remains on main; this close does not revert or alter that implementation. No source code, production database, ACL, credentials, deployment, or service configuration changed.


## Remaining legacy PR reconciliation â€” 2026-12-01 (#243, #233, #201)

### PR #243 â€” supplier classification / broad Marketplace integration

Keep open/draft and do not merge wholesale. The PR head is `1246ed74a81b3fc607e6f65f3cd8036bc081ab1b`, 44 commits / 52 files, based on an old mainline checkpoint. Its supplier-classification implementation and public Directory filtering are superseded by mainline supplier classification, PR #308 protected featured ordering/analytics, and Connect PR #68 Directory integration. Its onboarding-progress migration/repository and business-relationship outcome read-model migration/repository are already byte-identical to current main (verified exact blob SHAs for migrations and repositories). The old storage cleanup migration differs from current main and must not be copied over the newer mainline version. Remaining Business Identity, Commercial, storage service and other qualification differences are substantial and not demonstrated to be needed for current Connect/QuoteFlow backend replacement; some contain older commercial workflows which must remain frozen. Preserve branch and handover for provenance; any useful unique capability must be evaluated individually against current main, product scope and current security boundary before reuse. No wholesale merge or cherry-pick.

### PR #233 â€” PayFast ITN payment-date timezone

Keep open/draft and parked; do not merge or cherry-pick during the current backend replacement. The branch is 2 commits ahead / 887 behind main and diverged at `0e2c7c2181d457265a671a6f857140dd17faee97`. Its only two changes are `src/resources/commercial/payfast.ts` and its unit test. This is a payment-processing behavior change, and the branch itself explicitly says the provider's timezone convention must be confirmed before live payment activation. Payment activation remains frozen during Connect/QuoteFlow GHM backend replacement. Revisit only when payment activation is explicitly in scope and PayFast timestamp semantics have been confirmed. No code copied.

### PR #201 â€” QuoteFlow legal document acceptance

Keep open/draft and parked; do not merge, deploy or seed. It remains an optional future capability for the later paid-service legal-document release. Owner instruction defers paid-service agreements, software licensing, subscriptions, checkout, provider activation and counsel review until paid release preparation; this capability is not a prerequisite to current GHM backend replacement or early-access testing. The empty legal catalogue's fail-closed behavior must not be imposed as a current engineering gate. The branch is 13 commits ahead / 1,115 behind main and diverged at `22602ee26f3f79c3e93e76486adc8bf96af998b2`. Preserve the draft and source for later legal/owner review; do not import its migration, route or acceptance gate into current products now.

**Cross-PR duplicate protection:** no code from #243, #233 or #201 was merged or cherry-picked in this reconciliation. Existing merged source remains intact. Their open/draft status reflects deferred or individually unqualified work, not a request to integrate. The immediate product objective remains full GHM backend replacement for existing Connect and QuoteFlow functionality; preserve QuoteFlow local-first data boundaries. No production migration, database/ACL change, deployment, payment activation, legal seed, or service configuration was performed.

## 2026-12-01 — local merged-branch cleanup

A read-only local inventory was completed before cleanup. The following local-only branch references were verified as ancestors of `origin/main` and safely deleted with `git branch -d`:
- `ci/pr305-trigger-20261123`
- `feat/signed-business-capability-create`
- `hardening/business-identity-insert-column-acl`

No remote branches were deleted. No worktree directories or files were removed.

All worktrees containing dirty, staged, untracked, active-merge, qualification, or forensic material remain preserved. In particular, `C:\GHM-main`, `C:\GHM`, `C:\GHM-migration-audit`, `C:\GHM-checksum-validation`, `C:\GHM-audit-pr140`, and `C:\GHM-pr305-ci-20261123` were not modified or removed. The PR #305 validation checkout is retained because it was used for the recorded production read-only planner run.

The remaining clean historical worktrees require individual provenance review before any removal. No production migration, database, ACL, credential, secret, Render service, deployment, payment, or paid resource was changed.

## Local branch and worktree cleanup — 2026-12-01 (final disposition)

The verified cleanup removed only the three local branches whose commits were
already reachable from origin/main:
- ci/pr305-trigger-20261123
- feat/signed-business-capability-create
- hardening/business-identity-insert-column-acl

The following local-only branches were inspected and retained:
- construction/ghm-dependency-security-refresh — unique package.json and
  package-lock.json security dependency update; no upstream configured.
- feat/production-migration-batch-execution-20261115 — historical PR #285;
  superseded by merged PR #305; preserve as evidence, do not merge.
- feat/project-detail-update-api — distinct Project API implementation and
  qualification history; preserve pending separate review.
- fix/payfast-payment-date-timezone-20261108 — parked PR #233; preserve for
  later PayFast provider timestamp review.
- test/actor-gateway-assertion-replay-boundaries-20261115 — preserve pending
  separate PR/handover disposition.

All other registered worktrees were retained, including active or dirty
worktrees, detached production/audit/validation evidence, and historical PR
continuations. No worktree directories, user files, remote branches, production
database objects, or deployment settings were deleted or changed.

`git worktree prune --dry-run` reported no stale registrations. No further
branch or worktree deletion is authorized by this cleanup record.

## PR #233 PayFast timestamp follow-up — 2026-12-01

PR #233 remains open and draft at exact head `ea028a20967b686e90ea0fbe451a8e4b9dee57ef`. It is two commits ahead / 891 behind current `main`, with merge base `0e2c7c2181d457265a671a6f857140dd17faee97`. Its only changed files are `src/resources/commercial/payfast.ts` and `src/resources/commercial/payfast.test.ts` (33 additions, one deletion). Exact-head GitHub Actions CI run #2136 completed successfully.

The branch normalizes a timezone-less `payment_date` by appending `Z` (UTC), while preserving explicit offsets. The unit tests prove the implementation is deterministic, not that UTC is PayFast's actual convention for this ITN field. Current official PayFast ITN documentation does not specify a timezone convention for `payment_date` (and the documented ITN payload field list does not establish this field's semantics). The separate PayFast API request-timestamp documentation says an omitted offset defaults to GMT+2, but that is a different field and must not be extrapolated to ITN `payment_date`.

**Disposition:** keep PR #233 open/draft and parked. Do not merge, cherry-pick, deploy, change callbacks, or activate payments as part of the Connect/QuoteFlow GHM backend replacement. The timestamp behavior remains unverified with the provider. Revisit only when payment work is explicitly in scope and PayFast confirms the ITN `payment_date` timezone semantics (or authoritative provider documentation establishes them). A successful CI run does not qualify the provider-specific behavior. No source code, payment configuration, credentials, production service, or live payment flow was changed in this review.

## PR #284 Actor Gateway assertion replay branch disposition — 2026-12-01

PR #284 (`test: qualify Actor Gateway assertion replay and timestamp boundaries`) is closed and merged. Its exact head is `b6b5443607938943086a17db4ea52070c70f7551`; merge commit is `11f4e492d86a4c632c72c8ad6cb49401f56601de`. Exact-head GitHub Actions CI run #5120 completed successfully. The historical branch compares as five commits ahead / 320 behind current `main`, with merge base `7b3c047e8c356b3c63059a181cce900fcd109627`. The two changed files were the disposable Actor Gateway principal qualification and its migration contract test.

The branch added explicit database-boundary rejection checks for reusing the same signed assertion, an expired assertion, and a future-dated assertion; it also pinned the 60-second timestamp acceptance window in the migration contract. Current `main` already contains the replay, expired and future-dated qualification checks in `scripts/qualify-actor-gateway-principal.mjs`; the current migration contract test file is byte-identical to the branch version. No missing implementation or qualification change remains to integrate.

**Disposition:** treat the remote branch as historical evidence for merged PR #284. Do not merge, cherry-pick, rebase, or recreate its changes. Preserve the remote branch and any local evidence; the earlier local branch/worktree cleanup record authorizes no further deletion. No production database, migration, role/grant, secret, Render/Cloudflare setting, Worker deployment, or live traffic was changed during this reconciliation.


### 2026-12-01 PR #314 CI run #5888 — disposable Stage 2 issuer fixture corrected

- Exact head before correction: `2f43006f53061370f282b3c193d24cfff1c8c434`; run #5888. Full test suite and preceding disposable PostgreSQL qualification steps passed. The 25-minute `quality` job was cancelled during staged issuer cutover qualification; `web-quality` passed.
- The PostgreSQL server log captured Stage 2's exact guard failure: `issuer must have exactly ten auth function grants before runtime retirement`. This was caused by the qualification fixture, not the production SQL: after validating the issuer's exact ten-function allow-list, the fixture seeded three legacy authority functions with grants to `ghm_migrator`, `ghm_actor_gateway`, `ghm_auth_issuer`, and `ghm_payment_provider`. That deliberately gave the issuer three additional direct EXECUTE grants, invalidating the ten-function invariant before Stage 2.
- Corrected only the disposable fixture: legacy grants now go to migrator, Actor Gateway, and payment provider, excluding the Auth Issuer; Actor Gateway's expected unsafe non-allowlisted grantee count is six (two per each of three legacy functions). Commit `059bf6c2d877977f0b0f59a0abc65a9de2e2d203`. Issuer ACL verifier, Stage 1/2 SQL and production ACLs were not weakened or changed.
- Fresh exact-head CI must still complete the staged disposable PostgreSQL qualification, including Stage 1, Stage 2, both stage rollbacks and final inventories. The 25-minute cancellation remains unresolved; do not increase the limit until the corrected run confirms where the time is spent.
- No production database, migration ledger, ACL, role, Render setting, deployment, secret or client route changed. Production migration manifest remains exactly `[]`.

## 2026-12-01 — product Auth Issuer route integration follow-up

### Source status

- GHM PR #314 staged Auth Issuer ACL enablement/retirement and rollback artifacts are merged to `main` (merge `87d9397bd1d88e3a69a8d6ae413da0a84909d19e`). Their exact-head disposable PostgreSQL qualification passed in the final run. These are manual-only production cutover artifacts; none has been executed against production.
- Connect PR #72 is merged to `zaidhqdev-sys/zaid-connect` `main` (merge `ae6eb6c4b8138ce3c63c865a1b504fcc2befdf69`). Native auth lifecycle now targets the separately configured `VITE_GHM_AUTH_ISSUER_BASE_URL`; its optional same-origin browser-auth BFF targets server-only `GHM_AUTH_ISSUER_URL`; governed resource requests remain on the GHM Internal Runtime. Missing issuer origin fails closed. Exact-head Connect CI run #392 and Vercel Preview completed successfully.
- QuoteFlow PR #25 is merged. Its current client already routes auth lifecycle requests to `EXPO_PUBLIC_GHM_AUTH_ISSUER_BASE_URL` and managed-Business identity/resource requests to `EXPO_PUBLIC_GHM_RESOURCE_API_BASE_URL`. The issuer origin is intentionally unset by default, so GHM auth remains disabled until explicit app build configuration is supplied. QuoteFlow catalogue/items/invoices/customers remain device-local.
- QuoteFlow PR #26 is a documentation-only handover correction; no source code, APK, device data or production setting is changed by it.
- GHM PR #313 was closed unmerged as superseded by PR #314. The four staged SQL artifacts and original combined cutover file were already identical to current `main`; its differing docs and qualification script are older than the merged, corrected PR #314 versions. No unique implementation was copied from #313.

### Remaining production readiness requirements

- Production is still pre-cutover. The two required Auth Issuer functions introduced by migrations `20261112020000` and `20261112030000` remain absent from the previously captured production inventory. Reconcile the authoritative migration ledger and apply only the individually approved required migrations when the production migration gate is satisfied; the production batch manifest must remain exactly `[]` until separately authorized.
- Stage 1 issuer enablement and Stage 2 runtime auth retirement remain unapplied. Preserve the exact 16-function runtime overlap until issuer startup, product routing and rollback readiness are verified.
- The 2026-11-23 export (65 `.dat` files, no zero-byte files) is file-integrity evidence, not proof of a successful restore. Obtain a fresh backup and independently verify restore before production DDL/ACL changes.
- Confirm Auth Issuer public HTTPS ingress, database TLS/network path and issuer-specific credentials through the existing approved Render service; do not copy the Internal Runtime database URL to the issuer.
- Configure exact Connect/QuoteFlow issuer origins and browser-cookie origin/cookie-path settings only after production issuer prerequisites are met. No wildcard preview origins.
- Password-recovery delivery remains unavailable and returns 503. Do not advertise end-to-end recovery readiness.

### No-action record

No production migration, SQL, ACL/grant, role, membership, secret, Render/Vercel environment variable, service setting, deployment, restart, DNS/origin, app build, APK upload or product release was changed during this route-integration source work. The current changes establish source routing and handover accuracy only; they do not constitute production cutover authorization.

## 2026-12-01 — live production Auth Issuer ACL and migration-prerequisite recheck

A fresh Render SQL connector inspection was performed in a read-only transaction against `ghm_db`. The connection identity was `session_user=ghm_app_user`, `current_user=ghm_db_user`, with `transaction_read_only=on`. This connector can inspect PostgreSQL catalogs but does **not** have SELECT on `ghm.ghm_schema_migrations`; do not treat it as an authoritative migration-ledger reader. The established forensic reconciliation through `C:\GHM-migration-audit` remains the ledger/checksum authority.

### Auth Issuer principal and function state

- `ghm_auth_issuer` still has no `ghm` schema USAGE or CREATE privilege. `ghm_runtime` has schema USAGE and no CREATE.
- Of the exact ten Auth Issuer functions in `src/auth-issuer/database-privileges.ts`, eight exist and zero are executable by `ghm_auth_issuer`. The two absent functions are:
  - `ghm.auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)` — migration `20261112030000_add_conditional_password_rehash.sql`.
  - `ghm.auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)` — migration `20261112020000_add_token_bound_password_recovery_reset.sql`.
- The token-bound Resource API recovery-count function `ghm.auth_redeem_recovery_with_count(bytea)` is also absent; it is created by migration `20261111230000_add_token_bound_recovery_revocation_result.sql` and is part of the documented 16-function runtime overlap allow-list.

### Runtime overlap mismatch — do not execute either staged cutover

The live catalog reports **24** functions executable by `ghm_runtime`, whereas PR #314 Stage 1 and Stage 2 require the exact **16-function** overlap allow-list. The live comparison shows 11 extra executable functions and three missing expected functions.

Extra runtime functions observed:
- `auth_bootstrap_external_identity(text,text,text,text)`
- `auth_change_password(bigint,bigint,text,text,text,integer,integer,integer)`
- `auth_disable_account(bigint)`
- `auth_link_business_external_mapping(text,text,bigint)`
- `auth_link_external_identity(text,text,bigint)`
- `auth_provision_migration_account(text,text,text,text)`
- `auth_read_account_email(bigint)`
- `auth_read_connect_identity_authority(bigint)`
- `auth_register_quoteflow_migration_reset_enrollment(bigint,text,text,text,text,text)`
- `auth_revoke_all_sessions_for_account(bigint,text)`
- `auth_revoke_session(bigint,text)`

Missing expected runtime functions:
- `auth_redeem_recovery_with_count(bytea)`
- `auth_rehash_password_if_unchanged(bigint,text,text,integer,integer,integer)`
- `auth_reset_password_with_recovery(bytea,text,text,integer,integer,integer)`

The observed extra grants align with pending least-privilege migrations `20261111220000`, `20261111230000`, `20261111240000`, `20261111250000`, `20261111260000`, `20261112040000`, and `20261112080000`. Read-only object checks also show the signed Connect Business gateway function from `20261112080000` is absent and the runtime can still execute QuoteFlow reset-enrollment registration from `20261112040000`.

**Additional staged-cutover design mismatch:** after those migrations create the three missing functions and revoke the nine extra functions they cover, the two legacy readers `auth_read_account_email(bigint)` and `auth_read_connect_identity_authority(bigint)` remain executable by `ghm_runtime`. PR #314 Stage 1's precondition requires exactly 16 runtime functions before it runs, while its Stage 1 SQL does not revoke runtime execution on those two readers; Stage 2 revokes them only after its own exact-16 precondition. Therefore the current merged Stage 1/Stage 2 artifacts cannot pass against the observed production ACL state without a separately qualified reconciliation of those two grants and matching rollback/qualification updates. Do not execute the current cutover scripts on production.

### Other issuer prerequisites observed

- `ghm_schema_owner` has no global function default-privilege ACL row. The only observed default ACL entry is a schema-scoped sequence USAGE grant. Migration `20261112050000_revoke_public_default_function_execution.sql` remains required before relying on safe future-function defaults.
- There are 63 GHM SECURITY DEFINER functions; all 63 are owned by `ghm_schema_owner`, but 58 do not have the required pinned `search_path=pg_catalog, ghm, pg_temp`. Migration `20261112090000_pin_security_definer_search_path.sql` remains required before issuer/Actor Gateway cutover.
- The unsigned `ghm.assert_actor_gateway(bigint)` overload is absent. The signed Connect Business gateway function is absent.
- The Auth Issuer Render service remains on Free, auto-deploy off. Its latest recorded deploy is `dep-dc7ap540916s73f4bf80` on pre-PR #314 commit `f231830a027e40c475efc1a62eb84a10bdffb9d8`, status `update_failed`. No deployment of merged PR #314 was triggered or performed.

### Required next engineering work

1. Reconcile the full exact pending migration set through the established `ghm_migrator` forensic path; do not infer the ledger from the restricted Render connector.
2. Build and qualify the exact prerequisite migration batch for the issuer and the existing Connect/QuoteFlow runtime boundary; do not run all 54 pending migrations.
3. Correct Stage 1/Stage 2 and both rollback artifacts to account for the two observed legacy reader grants, with disposable PostgreSQL qualification of the exact 18-function post-prerequisite pre-stage-one state, the 16-function issuer/runtime overlap state, final state and both rollback paths.
4. Re-run exact-head CI and a fresh authoritative ledger/backup preflight. `config/production-migration-batches.json` remains exactly `[]`.

No production migration, SQL, grant, ACL, role, membership, secret, Render setting, deployment, route, app build or user data was changed during this inspection.
