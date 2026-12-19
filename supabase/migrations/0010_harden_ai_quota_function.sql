-- Keep the SECURITY DEFINER implementation outside the exposed Data API schema.
-- The public RPC is SECURITY INVOKER and only delegates to the private function.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.consume_ai_request(max_per_day integer default 20)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then return false; end if;
  insert into public.ai_usage (user_id, usage_date, request_count)
  values (current_user_id, current_date, 1)
  on conflict (user_id, usage_date)
  do update set request_count = public.ai_usage.request_count + 1, updated_at = pg_catalog.now()
  where public.ai_usage.request_count < pg_catalog.greatest(1, pg_catalog.least(max_per_day, 100));
  return found;
end;
$$;

revoke all on function private.consume_ai_request(integer) from public, anon;
grant execute on function private.consume_ai_request(integer) to authenticated;

create or replace function public.consume_ai_request(max_per_day integer default 20)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.consume_ai_request(max_per_day); $$;

revoke all on function public.consume_ai_request(integer) from public, anon;
grant execute on function public.consume_ai_request(integer) to authenticated;
