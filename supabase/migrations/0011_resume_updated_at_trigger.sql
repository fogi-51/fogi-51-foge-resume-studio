-- Keep account-backed resume timestamps authoritative on the database.
-- The trigger is additive and does not alter existing resume rows or policies.

create or replace function public.set_resume_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_resume_updated_at() from public, anon, authenticated;

drop trigger if exists set_resumes_updated_at on public.resumes;
create trigger set_resumes_updated_at
before update on public.resumes
for each row
execute function public.set_resume_updated_at();
