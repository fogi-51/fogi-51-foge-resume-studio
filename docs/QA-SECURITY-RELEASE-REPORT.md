# FOGE Resume Studio — QA and Release Record

## Release policy

This branch is a release candidate only. Do not merge or promote to the production branch until all required checks pass and the protected preview has been manually reviewed. The production branch and its deployment must remain unchanged during this QA cycle.

## Scope exclusions

The owner has explicitly excluded Supabase Pro-plan-dependent email/auth work from this release: Resend delivery, signup verification, password recovery, redirect allowlist changes, and leaked-password protection. Do not modify Auth settings or request email credentials as part of this scope.

Real browser push delivery is also not considered enabled until the owner supplies/configures VAPID public/private keys and the CRON secret through the appropriate secret managers. Never commit or expose these values.

## Automated QA

- ESLint, dependency audit, TypeScript, Edge Function typecheck, and production build are required CI gates.
- Playwright must pass across configured Chromium, Firefox, WebKit, and mobile projects.
- Axe checks cover WCAG 2.1 A/AA and best-practice tags on the public routes.
- Responsive checks cover 390px, 768px, and 1440px widths.
- PDF review captures all six templates and attaches generated A4 PDFs. Long-form fixtures must paginate to more than one page.
- Automated checks do not replace human screen-reader testing with NVDA/VoiceOver.

## Push notification release gate

- Edge Function deployment and authenticated subscription endpoints are present.
- Confirm Vercel `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and Supabase Edge Function VAPID public/private keys are configured before enabling browser subscription.
- Configure the matching `CRON_SECRET` for the scheduled delivery endpoint and function environment.
- Verify browser permission, persisted subscription, real delivery, and 404/410 expired endpoint cleanup before describing push as production-ready.
- If secrets are not configured, keep push subscription UI disabled or clearly marked unavailable; do not silently report delivery success.

## Cron and runtime verification

The Vercel schedule currently declares `/api/cron/reminders` at `30 3 * * *` (daily at 03:30 UTC). A declaration in `vercel.json` is not proof of an executed cron invocation. Confirm a real invocation and inspect its status and runtime logs before release.

## Production smoke checks

After release approval only:
1. Verify the deployment SHA, target branch, build state, and alias.
2. Check the home, templates, login, builder, and authenticated dashboard routes.
3. Create/edit/save a test resume and verify ownership isolation.
4. Export a sample A4 PDF and inspect pagination.
5. Verify unauthenticated APIs reject requests and authenticated data remains scoped to its owner.
6. Inspect runtime errors and cron logs.

## Rollback plan

1. Stop promotion; do not overwrite or delete the last known-good production deployment.
2. Identify the last known-good production deployment ID and commit SHA before release.
3. Use Vercel's rollback/promote action to restore that exact deployment if smoke checks fail.
4. Re-run the smoke checks against the restored alias.
5. Keep the failed release candidate and its CI artifacts for diagnosis; fix on the feature branch and repeat QA.
6. For any database migration, prepare and review a forward-fix before release. Do not assume reverting application code automatically reverses a migration.

## Current evidence status

Update this section only with evidence from completed CI runs, artifact inspection, actual runtime events, and human verification. A queued/ready deployment is not a passing QA result.
