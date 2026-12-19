# FOGE Resume Studio — Production QA Audit & Delivery Roadmap

**Audit date:** 2026-12-19  
**Latest development commit:** `bdc207ff8c576d36bd797de0727ba1ef8cbc82b9`
**Repository:** `fogi-51/fogi-51-foge-resume-studio`  
**Development branch:** `feat/foge-resume-studio-foundation`  
**Audited commit:** `e77f95fab49003d366e2e2c11cfe92a610afba85`

## Product scope

Deliver a focused Resume Studio first, with architecture that can later expand into a connected Career Platform. Preserve existing work and keep all current development isolated from `main`.

## 1. Current verified test results

### GitHub Actions — current expanded suite

- The expanded production-server suite includes Chromium, mobile Chromium, Firefox and WebKit projects, mocked Auth signup/recovery/error requests, callback failure, cron authorization, keyboard focus and PDF multi-page checks.
- One prior expanded run failed with 8 failures: the rejected-credential test's route mock did not match consistently, and the builder exposed two unnamed repeatable-entry textareas. The test route matcher was broadened and the two textareas now have accessible names; the subsequent CI run is rechecking these fixes.
- Keyboard focus-visible styling and reduced-motion CSS are now included. The latest CI run should be checked before treating these additions as passing.

### GitHub Actions — Run #169 (baseline) and current expanded suite

- Run #169 passed on the previous test revision, including `next start` production-server E2E.
- The expanded cross-browser/auth/PDF suite is being revalidated after follow-up test-source fixes; do not treat the earlier green run as evidence for the expanded suite.
- Latest CI status: check the branch Actions page for the commit currently at the top.

### GitHub Actions — Run #158

- **Result:** success
- **Commit:** `e77f95fab49003d366e2e2c11cfe92a610afba85`
- ESLint: passed
- Production dependency audit (`npm audit --omit=dev --audit-level=high`): passed
- TypeScript validation: passed
- Next.js production build: passed
- Playwright: 94 test cases scheduled across desktop Chromium and mobile Chromium; **93 passed, 1 skipped**.
- The skipped case is the desktop copy of a mobile-only navigation test; that test passed in the mobile Chromium project.

Run: https://github.com/fogi-51/fogi-51-foge-resume-studio/actions/runs/50491247703

### What the current browser suite actually verifies

- Homepage primary heading and navigation.
- Mobile navigation expanded/collapsed state.
- Six template cards and category filtering.
- Unauthenticated dashboard redirect.
- Guest resume builder live preview.
- Repeatable work-experience entry.
- Local autosave, reload restoration and malformed-localStorage recovery.
- Resume section hide/show behavior.
- Six template preview variants.
- A4 print layout and valid non-empty PDF output.
- Login, account-creation and password-reset screen modes (UI state only).
- ATS scoring helper edge cases.
- AI request validation and AI gateway parsing/completion helper behavior.
- Local/cloud resume mapping and account-tagged local-draft isolation helpers.

**Important test boundary:** CI now starts the built app through `next start` when `PLAYWRIGHT_USE_PRODUCTION=1`. Run #169 passed this path. The latest expanded Firefox/WebKit and auth-request test suite needs a green run on the current feature SHA before release.

## 2. Database and security audit findings

### Supabase

- 15 public tables were found; RLS is enabled on all 15.
- 14 user-owned workspace tables have an `ALL` policy that checks `auth.uid() = user_id` for both row visibility and writes.
- The `ai_usage` table has RLS enabled, no client-facing policy, and no direct `anon` or `authenticated` table grants. This is intentional; quota access goes through the controlled RPC.
- No `anon` table grants were found on the public workspace tables.
- The `career-documents` Storage bucket is private and has owner-folder scoped SELECT, INSERT, UPDATE and DELETE policies.
- The `resumes.updated_at` trigger migration is recorded in the live database; the trigger and security invariant checks were verified.
- The existing `security_invariants.sql` checks completed without exceptions.

### Remaining database/security verification

- A rollback-only two-identity RLS test was executed against the live database: synthetic Account A and Account B auth identities were inserted inside a transaction, each identity could read exactly its own test milestone under the `authenticated` role, and the transaction was rolled back. No test users or rows were retained. The repeatable script is stored at `supabase/tests/rls-tenant-isolation.sql`. This verifies row SELECT isolation on a representative tenant-owned table, not full CRUD/storage isolation across every table.
- All 14 user-owned tables currently have `ALL` policies with matching `USING` and `WITH CHECK` expressions against `auth.uid() = user_id`.
- Supabase reports **Leaked Password Protection Disabled**. The linked Supabase organization is on the **Free** plan; Supabase documents leaked-password protection as Pro-plan-and-above. Enabling it therefore requires a paid plan change and explicit billing approval. Do not silently upgrade.
- Six indexes are currently reported as unused informational findings. Review query plans and real usage before deciding whether to retain or remove them; do not drop them just to silence the advisor.

## 3. Deployment and branch status

- The feature branch has advanced with additive auth, accessibility and notification work. Check the branch head for the exact current SHA.
- `main` remains at `631029f37c2ca06e4b075075d91743cc101ce395`; it has not been updated.
- No pull request is currently open.
- Vercel project access is now readable. The project has SSO protection enabled for non-custom domains. An older Preview deployment is `READY` but points to commit `1a61c5c`, not the current feature head.
- A Preview deployment for the current commit could not be created because Vercel returned **402 `api-deployments-free-per-day`**, with a 24-hour retry window. The current Preview is therefore not deployed.
- Direct browser access to the existing protected Preview could not be verified through the available browser path. Do not claim live route smoke tests passed.
- Production promotion and merge remain blocked pending explicit release approval.

## 4. Product areas that still need real end-to-end coverage

The repository contains these routes/modules: Dashboard, Resume Builder, Templates, Login/Reset Password, AI Writer, ATS, Cover Letters, Jobs, Interview and Career.

Current E2E coverage is concentrated on public pages, guest builder flows and utility/helper functions. The following authenticated workflows are not yet proven end-to-end:

1. Real sign-up, email verification, sign-in, sign-out, session refresh and password recovery through Supabase. Current Playwright tests mock Auth HTTP responses and do not verify real mailbox delivery.
2. Dashboard create/search/duplicate/delete using a real authenticated account and cloud persistence.
3. Resume cloud create/read/update/delete, conflict handling and local-to-cloud migration.
4. Jobs tracker create/edit/stage-change/follow-up/delete and reload persistence.
5. Interview planner and answer-bank CRUD.
6. Career profile, milestones, reminders and settings persistence.
7. Cover-letter create/edit/delete and private document upload/download/delete.
8. ATS page form submission, result rendering, validation and empty/error states.
9. AI Writer UI-to-API integration, daily quota behavior, unavailable-key state and real gateway response.
10. Reset-password token flow and protected-route behavior with real auth cookies.
11. Error, loading and not-found boundaries under real failures.

## 5. Step-by-step completion roadmap

### Phase 0 — Audit baseline and preservation — complete

- [x] Inspect repository structure and current delivery roadmap.
- [x] Verify the latest CI run and inspect the Playwright result summary.
- [x] Inspect live Supabase RLS policies, grants and Storage policies.
- [x] Confirm the feature branch and that `main` is unchanged.
- [x] Record current limitations and release blockers.

### Phase 1 — Restore preview deployment visibility — partially complete / blocked

- [x] Restore read access to Vercel project and deployment metadata.
- [x] Inspect the linked Git repository and preview protection settings.
- [ ] Deploy the current feature SHA to Preview (blocked by Vercel daily deployment API quota).
- [ ] Obtain authorized browser access to the protected Preview and run route-by-route smoke tests.
- [x] Confirm the existing deployment is Preview, not Production; project SSO protection is enabled for non-custom domains.

**Exit gate:** a verified preview URL, deployment commit SHA and successful live smoke-test report. Do not infer deployment success from GitHub CI.

### Phase 2 — Authentication and account lifecycle

- [ ] Configure Supabase Auth redirect allowlist for the verified preview origin and final production origin.
- [ ] Enable leaked-password protection (requires Supabase Pro plan and billing approval).
- [x] Add automated UI-to-Auth API request tests for sign-up and password-reset requests using mocked Supabase Auth responses.
- [x] Add invalid-credential error handling coverage.
- [ ] Test real email verification, sign-in, sign-out, session refresh and reset-token completion against the live Auth service using controlled mailboxes.
- [ ] Verify protected routes redirect correctly and preserve safe same-origin return paths.
- [ ] Verify expired, missing and invalid sessions fail safely.

**Exit gate:** complete authenticated lifecycle tested in the preview without exposing credentials or relying on UI-only mocks.

### Phase 3 — Cloud data integrity and tenant isolation

- [ ] Add authenticated integration tests for CRUD on all user-owned workspace tables.
- [x] Run a rollback-only two-identity test proving cross-account SELECT isolation on `career_milestones`.
- [ ] Extend live isolation tests to INSERT/UPDATE/DELETE across all tenant-owned tables and Storage objects.
- [ ] Test local guest draft migration into the correct signed-in account.
- [ ] Test cloud/local conflict resolution, retries and offline recovery.
- [ ] Verify AI quota cannot be read or changed directly by client roles.

**Exit gate:** two-account isolation and cloud persistence pass against the real Supabase project or a production-equivalent test project.

### Phase 4 — Complete module-level UI journeys

- [ ] Dashboard: create, search, duplicate, rename, delete, empty and error states.
- [ ] Resume Builder: all fields, repeatable sections, ordering, visibility, validation and save recovery.
- [ ] Cover Letters: editor, persistence, deletion and document handling.
- [ ] Jobs: create, edit, stage changes, follow-up dates and persistence.
- [ ] Interview: session planner and reusable answer-bank CRUD.
- [ ] Career: profile, milestones, reminders, settings and progress.
- [ ] ATS: form validation, analysis results, missing keywords and failure states.
- [ ] AI Writer: each task, output application, retry, quota exhaustion and unavailable gateway.
- [ ] Add navigation/back-button and direct-route regression tests.

**Exit gate:** every shipped module has at least one complete happy-path E2E test and coverage for its critical failure/empty states.

### Phase 5 — AI and ATS reliability

- [ ] Test the complete authenticated AI API route, not only isolated helper functions.
- [ ] Verify quota is consumed only for eligible requests and cannot be bypassed by parallel requests.
- [ ] Verify timeout, upstream errors, malformed output and missing server credential behavior in the UI.
- [ ] Confirm secrets never appear in client bundles, logs or API responses.
- [ ] Validate ATS scoring against a curated set of realistic resumes and job descriptions.
- [ ] Keep ATS wording honest: an explainable estimate, not a hiring guarantee or third-party ATS score.

**Exit gate:** route-level tests, quota concurrency tests and user-facing failure behavior pass.

### Phase 6 — Resume PDF and document quality

- [ ] Test the actual Save as PDF user action and resulting downloaded file.
- [ ] Validate A4 page dimensions, text extraction, font rendering and background graphics.
- [x] Add automated long-resume multi-page A4 PDF generation coverage (pending expanded-suite CI confirmation).
- [ ] Validate page breaks, orphaned headings, clipped content and empty sections from extracted PDF content and visual review.
- [ ] Verify all six templates in desktop and mobile print workflows.
- [ ] Test supported browsers and document upload limits/MIME validation.
- [ ] Decide and implement a dedicated PDF renderer if browser printing cannot meet the required consistency.
- [x] Implement account-backed manual resume version snapshots and restore in the builder (authenticated UI verification still required).

**Exit gate:** representative short, medium and long resumes export cleanly with no missing or clipped content.

### Phase 7 — Responsive, accessibility and browser QA

- [ ] Test 360px, 390px, 768px, 1024px and 1440px viewports.
- [x] Add Chromium, mobile Chromium, Firefox and WebKit Playwright projects (pending expanded-suite CI confirmation).
- [x] Add basic automated checks for main landmarks, page headings and named form controls (pending expanded-suite CI confirmation).
- [x] Add global visible keyboard focus and reduced-motion support.
- [x] Add basic keyboard-focus E2E coverage and accessible names for repeatable builder textareas (expanded CI confirmation pending).
- [ ] Add full WCAG/axe checks for contrast, focus order, keyboard navigation and screen-reader behavior.
- [ ] Verify dialogs, dropdowns, forms, navigation and error messages with keyboard-only use.
- [ ] Check touch target sizes, horizontal overflow and sticky/scrolling panels.
- [ ] Perform a manual screen-reader pass on login, builder and dashboard.

**Exit gate:** no critical accessibility issue, no horizontal overflow in supported viewports and no broken primary workflow in the browser matrix.

### Phase 8 — Production runtime, performance and security hardening

- [x] Configure Playwright to run against `next start` using the production build. The previous Run #169 passed this path; the latest expanded run is still being validated.
- [ ] Add production smoke tests for every public and protected route.
- [ ] Check Core Web Vitals, bundle size, image/font loading and slow-network behavior.
- [ ] Review security headers, redirect safety, input handling, rate limits and error logging.
- [ ] Review dependency advisories for production and development dependencies separately.
- [ ] Add branch protection and required CI checks to `main`.
- [ ] Verify backups, migration order, monitoring and rollback procedure.
- [x] Add additive notification-preference and private delivery-ledger migration (`0012_notification_delivery.sql`).
- [x] Add per-account email opt-in and timezone settings UI/API. Email remains disabled by default.
- [x] Add an authenticated cron endpoint for idempotent Resend reminder delivery and a daily Vercel Cron schedule. Provider credentials and migration are not yet configured/applied.
- [x] Add browser subscription capture, VAPID-backed Edge Function dispatch, service-worker notification display and click handling.
- [ ] Apply migration, deploy Edge Function, configure VAPID secrets and run real device delivery/expiry tests.

**Exit gate:** production-build browser suite passes, no unresolved critical/high security issue, and rollback is documented.

### Phase 9 — Release candidate and production approval

- [ ] Freeze feature scope and produce a release candidate.
- [ ] Run the full CI suite and preview smoke suite on the exact release commit.
- [ ] Review the QA report, known limitations and migration checklist.
- [ ] Confirm required server-side integrations are configured without sharing secret values in chat or source control.
- [ ] Obtain explicit approval before merging to `main` or promoting to production.
- [ ] Deploy, verify health and key flows, and keep a rollback target ready.

**Exit gate:** explicit release approval plus verified production deployment and post-deployment smoke tests.

## 6. Product scope still intentionally partial

- Server-side PDF generation is not implemented; browser-generated A4 PDF export exists. Account-backed manual resume version snapshots have now been implemented on the feature branch and need authenticated UI verification.
- Automated job-description ingestion and deeper job matching are future work.
- Email, push and background reminders are not enabled; reminders are currently stored and displayed in-app. Outbound delivery requires an email provider, verified sender/domain, push VAPID keys, user consent/preferences and scheduled delivery infrastructure.
- AI generation remains dependent on server-side gateway configuration.
- ATS output is a rule-based estimate.

## 7. Non-negotiable release rules

- No placeholder controls presented as working features.
- No secrets committed to Git or exposed to client bundles.
- No destructive database changes without a reviewed migration.
- No production deployment before preview QA and explicit release approval.
- Every implementation phase ends with a verified build, test evidence and a concise change log.
- Preserve existing work and keep development on the feature branch until release approval.


## 6. Latest implementation additions and remaining external gates

### Authentication
- Signup, recovery and invalid-credential UI requests are covered with mocked Auth responses. Missing callback codes return safely to login.
- Real Supabase email delivery, verification link, session refresh and reset-token completion still require controlled mailboxes and a verified Preview origin.

### Notifications
- Added migration `0012_notification_delivery.sql` for user-owned preferences, push subscription storage and a service-role-only delivery ledger.
- Added an authenticated preference API and Career page opt-in controls for reminder email and timezone.
- Added a cron-only Resend email delivery endpoint with idempotency tracking and per-user timezone formatting.
- Added a daily Vercel Cron definition. The migration has NOT been applied to the live database; the Resend sender/API credentials and cron secret have NOT been configured.
- [x] Add per-device browser push registration, authenticated subscription storage, service-worker display/click behavior, and a VAPID-backed Supabase Edge Function with expired endpoint cleanup and idempotent delivery tracking.
- [ ] Apply migration, deploy the Edge Function, configure VAPID/cron secrets privately, and verify real device delivery. Do not call push live until this gate passes.

### Accessibility and PDF
- Repeatable experience and education fields now have explicit accessible names.
- Global keyboard focus styling and reduced-motion support are included.
- Automated tests check landmarks, headings, control names and focus visibility. Full WCAG 2.2 AA / axe and screen-reader review remain open.
- Multi-page A4 PDF generation is tested at the byte/page-count level. Visual inspection for clipping, orphan headings and page-break quality remains open.

### External gates that cannot be completed safely in code alone
- Supabase Leaked Password Protection: linked organization is Free; a plan upgrade and billing approval are required.
- Vercel Preview: daily deployment API quota previously returned 402; wait for quota reset, deploy current feature SHA, then run protected live smoke tests.
- Real Auth email lifecycle: requires live email inbox access and an authorized Preview origin.
- Notification delivery: requires applying the reviewed additive migration and configuring provider credentials privately in Vercel.


## Live operations update — 2026-12-19
- [x] Applied Supabase migration `0012_notification_delivery` to project `wpxuyhuykqkxwxmsyzrb`; verified migration history and all three RLS-enabled tables.
- [x] Deployed Supabase Edge Function `dispatch-push`; status ACTIVE.
- [x] Created a Vercel Preview deployment for SHA `c2e338ff88668601d6cb877f92987172b3d24472`; it reached READY but is not the current feature branch head.
- [ ] Latest feature SHA Preview is blocked by Vercel 402 daily deployment API quota (retry after 24 hours).
- [ ] Vercel project currently has no Resend API key, verified sender, service-role key or cron secret configured.
- [ ] Supabase Edge Function still needs VAPID and matching cron secret configuration.
- [ ] Real signup/recovery email verification blocked because no test mailbox is connected/confirmed.
- [ ] Full PDF visual and screen-reader QA remains outstanding; current CI has automated PDF generation/page-count and semantic/keyboard smoke checks only.
