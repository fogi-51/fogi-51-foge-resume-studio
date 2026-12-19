# Production Readiness Operations

This document separates automated evidence from checks that require real provider access. No step here authorizes a production deployment.

## Authentication lifecycle

Automated Playwright coverage exercises:
- Signup request and confirmation-email UI using a mocked Supabase Auth response.
- Password recovery request and privacy-safe response using a mocked Auth response.
- Invalid credential handling.
- Missing/invalid callback handling.

These are integration-contract tests, not proof that real email delivery works. Before release, use two controlled test mailboxes in the Supabase Auth dashboard and verify:
1. Signup sends a confirmation message from the configured sender.
2. The confirmation link returns to the correct canonical site and establishes a session.
3. Sign-in succeeds only after the configured confirmation policy is met.
4. Password recovery sends a one-time link.
5. The link establishes a recovery session, accepts a new password, and the old password stops working.
6. Sign-out clears the session and protected routes redirect to sign-in.
7. Session refresh survives a full browser restart.

Do not commit test credentials, auth tokens, email links, or browser storage state.

## Supabase password protection

Leaked Password Protection is an Auth security setting that depends on the Supabase project plan. The connected organization is currently on Free. Do not change billing automatically. Upgrade only after the account owner approves the recurring cost, then enable the control in Supabase Auth settings and verify the security advisor no longer reports it disabled.

## Notification delivery

The feature branch now contains:
- Per-user email/push preference schema with RLS.
- A private delivery ledger for idempotency.
- An authenticated preference API.
- A cron-only email reminder endpoint using Resend.
- A daily Vercel Cron schedule.
- Email is opt-in by default; no existing user is opted in automatically.

The additive migration `0012_notification_delivery` has been applied successfully to the connected Supabase project and verified in migration history. The `dispatch-push` Edge Function has also been deployed and reports ACTIVE. No notification delivery has been enabled yet because the provider and cron secrets are not configured. To activate email delivery, an administrator must:
1. Confirm the already-applied migration is present in the intended Supabase environment.
2. Configure the server-side Supabase service key, Resend API key, verified sender address and cron authorization secret in Vercel's protected environment settings. Never put these in source code or browser-visible variables.
3. Confirm the Vercel plan supports the configured daily Cron schedule.
4. Create a test reminder in the past for an account that explicitly opted in.
5. Invoke the cron endpoint through the scheduled job and verify one email plus one `sent` delivery-ledger row.
6. Invoke it again and verify the same reminder is not emailed twice.
7. Test provider failure and retry behavior.

Push groundwork is implemented: browser permission/subscription UI, authenticated subscription storage, service-worker display/click handling, and the VAPID-backed Supabase Edge Function are deployed. The database migration is applied. It is not live yet because VAPID and cron secrets are not configured; configure them privately and test on real devices before claiming push delivery works.

## Vercel Preview and live route QA

The latest feature branch needs a fresh Preview deployment. Earlier Vercel deployment API attempts were rate-limited by the daily deployment quota. Once the quota resets:
1. Deploy only `feat/foge-resume-studio-foundation` as Preview.
2. Verify deployment SHA matches the latest feature branch SHA.
3. Keep Preview SSO protection enabled.
4. Use an authorized browser session to verify public routes, guest redirects, signup, sign-in, reset, dashboard, career tools, builder, PDF export and sign-out.
5. Inspect function logs for runtime errors.
6. Do not promote or merge to Production as part of Preview QA.

## PDF quality

Automated checks now verify A4 dimensions, valid PDF bytes and multi-page output from long resume content. Remaining release checks:
- Inspect PDF pages visually for clipped text, orphan headings and broken page breaks.
- Verify links and selectable text.
- Check all six templates at desktop and mobile browser sizes.
- Test Chrome and Edge print output; Firefox/WebKit browser print behavior separately.
- Confirm the exported PDF contains the current saved version and not stale state.

## Accessibility

Automated smoke coverage checks landmarks, headings, accessible names, keyboard focus visibility and reduced-motion support. The builder's repeatable experience and education textareas now have explicit accessible names.

Still required before claiming WCAG conformance:
- Run axe or an equivalent WCAG 2.2 AA audit on every major route.
- Manually test keyboard-only navigation, focus order, dialogs, error announcements and escape behavior.
- Test with NVDA + Firefox/Chrome and VoiceOver + Safari.
- Verify contrast for text, controls, disabled states and focus indicators.
- Check 200% zoom, reflow, reduced motion and touch target sizes.

## Release gate

A production release is blocked until:
- Expanded CI is green on the latest feature commit.
- Live Preview route QA passes on the exact tested SHA.
- Real Auth email flows pass.
- Notification migration and provider setup are applied and verified, or notifications are explicitly removed from release scope.
- PDF visual review and WCAG AA audit are signed off.
- The owner explicitly approves merge and production deployment.


## Current live execution status (2026-12-19)
- Supabase project: additive migration `0012_notification_delivery` applied; migration history confirms it.
- Supabase tables: notification preferences, push subscriptions and delivery ledger exist; all three have RLS enabled.
- Supabase Edge Function: `dispatch-push` deployed and ACTIVE. Its custom cron secret and VAPID credentials are not configured, so it is not yet able to deliver.
- Vercel: a Preview deployment for commit `c2e338ff88668601d6cb877f92987172b3d24472` reached READY. It is older than the current feature branch SHA, so it is not valid as the latest-commit Preview QA.
- Vercel environment audit found only the four pre-existing AI/Supabase public configuration keys. No Resend API key, verified sender, service-role secret or cron secret is configured.
- A new Preview deployment request for the latest fix commit was rejected with Vercel's daily free deployment API quota (402; retry after 24 hours). Do not claim latest-commit Preview QA passed.
- The Gmail connector did not return a connected mailbox profile; no real signup/recovery email can be verified from the current connection.
- Auth leaked-password protection remains disabled and is plan-gated on the connected Free project.
