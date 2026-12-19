-- Least-privilege grants for user-owned career workspace tables.
-- RLS policies remain the row-level ownership boundary.
do $$
declare
  item record;
begin
  for item in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format(
      'revoke all privileges on table public.%I from anon, authenticated, public',
      item.tablename
    );
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated',
      item.tablename
    );
  end loop;
end
$$;
