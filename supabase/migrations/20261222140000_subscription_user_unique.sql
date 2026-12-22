-- Multiple subscription records per user are intentional: keep historical and pending
-- Razorpay subscriptions while entitlement is granted only from the newest active row.
drop index if exists public.user_subscriptions_user_id_uidx;
