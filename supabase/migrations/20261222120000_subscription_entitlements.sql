-- Subscription entitlements for FOGE Resume Studio. Feature branch migration only.
create table if not exists public.user_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 tier text not null default 'free' check(tier in ('free','pro','premium')),
 status text not null default 'inactive' check(status in ('created','authenticated','active','pending','halted','cancelled','completed','expired','inactive')),
 billing_period text not null default 'monthly' check(billing_period='monthly'),
 razorpay_plan_id text,
 razorpay_subscription_id text unique,
 current_start timestamptz,
 current_end timestamptz,
 cancel_at_cycle_end boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists user_subscriptions_user_status_idx on public.user_subscriptions(user_id,status);
alter table public.user_subscriptions enable row level security;
drop policy if exists "Users can view their own subscription" on public.user_subscriptions;
create policy "Users can view their own subscription" on public.user_subscriptions for select to authenticated using((select auth.uid())=user_id);
revoke all on public.user_subscriptions from anon,authenticated;
grant select on public.user_subscriptions to authenticated;
create table if not exists public.razorpay_webhook_events(event_id text primary key,event_type text not null,processed_at timestamptz not null default now());
alter table public.razorpay_webhook_events enable row level security;
revoke all on public.razorpay_webhook_events from anon,authenticated;
