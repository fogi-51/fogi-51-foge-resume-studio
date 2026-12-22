create table if not exists public.api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, bucket)
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from public, anon, authenticated;
grant all on table public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(p_bucket text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer;
  v_window_seconds integer;
  v_count integer;
begin
  if v_user_id is null then
    return false;
  end if;

  if p_bucket = 'ats_extract' then
    v_limit := 6;
    v_window_seconds := 600;
  else
    return false;
  end if;

  insert into public.api_rate_limits (user_id, bucket, window_started_at, request_count)
  values (v_user_id, p_bucket, now(), 1)
  on conflict (user_id, bucket) do update
  set
    request_count = case
      when public.api_rate_limits.window_started_at <= now() - make_interval(secs => v_window_seconds) then 1
      else public.api_rate_limits.request_count + 1
    end,
    window_started_at = case
      when public.api_rate_limits.window_started_at <= now() - make_interval(secs => v_window_seconds) then now()
      else public.api_rate_limits.window_started_at
    end
  returning request_count into v_count;

  delete from public.api_rate_limits
  where window_started_at < now() - interval '1 day';

  return v_count <= v_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text) from public, anon;
grant execute on function public.consume_api_rate_limit(text) to authenticated;