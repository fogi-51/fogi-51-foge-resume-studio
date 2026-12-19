-- FOGE Resume Studio security invariant checks.
-- Run in the Supabase SQL Editor after applying migrations 0007-0011.
-- This validates deployed catalog configuration; it does not replace a two-user
-- authenticated integration test of row visibility.

do $$
declare
  resumes_rls boolean;
  ai_usage_rls boolean;
  resumes_policy_count integer;
  public_quota_is_invoker boolean;
  private_quota_is_definer boolean;
  resume_updated_at_trigger boolean;
begin
  select c.relrowsecurity into resumes_rls
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'resumes';

  if resumes_rls is distinct from true then
    raise exception 'SECURITY CHECK FAILED: public.resumes must have RLS enabled';
  end if;

  select c.relrowsecurity into ai_usage_rls
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ai_usage';

  if ai_usage_rls is distinct from true then
    raise exception 'SECURITY CHECK FAILED: public.ai_usage must have RLS enabled';
  end if;

  select count(*) into resumes_policy_count
  from pg_catalog.pg_policies
  where schemaname = 'public'
    and tablename = 'resumes'
    and policyname = 'Users manage own resumes'
    and 'authenticated' = any(roles)
    and cmd = 'ALL'
    and qual like '%auth.uid()%user_id%'
    and with_check like '%auth.uid()%user_id%';

  if resumes_policy_count <> 1 then
    raise exception 'SECURITY CHECK FAILED: resumes owner-only ALL policy is missing or incorrect';
  end if;

  select exists (
    select 1
    from pg_catalog.pg_trigger t
    join pg_catalog.pg_class c on c.oid = t.tgrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'resumes'
      and t.tgname = 'set_resumes_updated_at'
      and not t.tgisinternal
  ) into resume_updated_at_trigger;

  if resume_updated_at_trigger is distinct from true then
    raise exception 'SECURITY CHECK FAILED: resumes updated_at trigger is missing';
  end if;

  if has_table_privilege('anon', 'public.resumes', 'SELECT')
     or has_table_privilege('anon', 'public.resumes', 'INSERT')
     or has_table_privilege('anon', 'public.resumes', 'UPDATE')
     or has_table_privilege('anon', 'public.resumes', 'DELETE') then
    raise exception 'SECURITY CHECK FAILED: anon must not access public.resumes';
  end if;

  if has_table_privilege('anon', 'public.ai_usage', 'SELECT')
     or has_table_privilege('authenticated', 'public.ai_usage', 'SELECT') then
    raise exception 'SECURITY CHECK FAILED: direct ai_usage table access must remain revoked';
  end if;

  select not p.prosecdef into public_quota_is_invoker
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'consume_ai_request';

  if public_quota_is_invoker is distinct from true then
    raise exception 'SECURITY CHECK FAILED: public.consume_ai_request must be SECURITY INVOKER';
  end if;

  select p.prosecdef into private_quota_is_definer
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname = 'consume_ai_request';

  if private_quota_is_definer is distinct from true then
    raise exception 'SECURITY CHECK FAILED: private.consume_ai_request must be SECURITY DEFINER';
  end if;

  raise notice 'FOGE security invariants passed: RLS, owner policy, anon restrictions and quota function boundaries.';
end;
$$;
