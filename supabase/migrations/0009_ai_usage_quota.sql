-- Per-user daily request quota for the FOGE AI writing endpoint.
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

alter table public.ai_usage enable row level security;
revoke all privileges on table public.ai_usage from anon, authenticated, public;

create or replace function public.consume_ai_request(max_per_day integer default 20)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    return false;
  end if;

  insert into public.ai_usage (user_id, usage_date, request_count)
  values (current_user_id, current_date, 1)
  on conflict (user_id, usage_date)
  do update set
    request_count = public.ai_usage.request_count + 1,
    updated_at = pg_catalog.now()
  where public.ai_usage.request_count < pg_catalog.greatest(1, pg_catalog.least(max_per_day, 100));

  return found;
end;
$$;

revoke all privileges on function public.consume_ai_request(integer) from public, anon;
grant execute on function public.consume_ai_request(integer) to authenticated;
