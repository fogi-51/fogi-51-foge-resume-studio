-- Enforce one canonical subscription row per account for checkout upserts.
create unique index if not exists user_subscriptions_user_id_uidx on public.user_subscriptions(user_id);
