# FOGE Resume Studio subscriptions

## Required server-only environment variables

- `SUPABASE_SERVICE_ROLE_KEY`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `RAZORPAY_PRO_PLAN_ID`
- `RAZORPAY_PREMIUM_PLAN_ID`

Never prefix secrets with `NEXT_PUBLIC_`. Configure the two Razorpay plans in Dashboard using a monthly interval and set their IDs in the deployment environment. Pricing is intentionally not hardcoded.

## Razorpay Dashboard

Configure the webhook URL as `/api/subscription/webhook` and subscribe to:
`subscription.authenticated`, `subscription.activated`, `subscription.charged`,
`subscription.pending`, `subscription.halted`, `subscription.paused`,
`subscription.resumed`, `subscription.cancelled`, `subscription.completed`.

Use the same webhook secret in the Dashboard and `RAZORPAY_WEBHOOK_SECRET`.
Test with Razorpay Test Mode before configuring live credentials.

## Database rollout

Apply migrations in order:
1. `20261222120000_subscription_entitlements.sql`
2. `20261222130000_subscription_template_guard.sql`

The migration files are committed to the feature branch. Do not apply them to production until preview validation and release approval.

## Flow

The authenticated server creates a Razorpay subscription using the server-owned plan ID. Checkout returns a subscription ID and payment ID; the server verifies the HMAC using the subscription ID stored for the authenticated user. Webhooks are independently verified against the raw request body and deduplicated by Razorpay event ID. The database trigger blocks users from saving a template above their current entitlement.

A successful Checkout authorization is not treated as a fully activated subscription until the lifecycle webhook confirms it.
