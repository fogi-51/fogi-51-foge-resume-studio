-- Rollback-only tenant-isolation regression test.
-- Run in the Supabase SQL editor with a role that can insert into auth.users
-- and SET ROLE authenticated. All synthetic users and rows are rolled back.

BEGIN;

INSERT INTO auth.users (
  id, aud, role, email, email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data
)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
   'rls-a@example.invalid', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
   'rls-b@example.invalid', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

INSERT INTO public.career_milestones (user_id, title, description)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'RLS test account A', 'temporary rollback-only test'),
  ('22222222-2222-4222-8222-222222222222', 'RLS test account B', 'temporary rollback-only test');

SET LOCAL ROLE authenticated;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  IF (SELECT count(*) FROM public.career_milestones
      WHERE title IN ('RLS test account A', 'RLS test account B')) <> 1
     OR NOT EXISTS (SELECT 1 FROM public.career_milestones WHERE title = 'RLS test account A') THEN
    RAISE EXCEPTION 'Account A RLS isolation failed';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  IF (SELECT count(*) FROM public.career_milestones
      WHERE title IN ('RLS test account A', 'RLS test account B')) <> 1
     OR NOT EXISTS (SELECT 1 FROM public.career_milestones WHERE title = 'RLS test account B') THEN
    RAISE EXCEPTION 'Account B RLS isolation failed';
  END IF;
END $$;

SET LOCAL ROLE postgres;
ROLLBACK;
