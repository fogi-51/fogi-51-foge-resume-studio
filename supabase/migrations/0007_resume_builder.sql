-- FOGE Resume Studio: account-backed resume drafts.
-- Additive migration. Existing career workspace tables are left unchanged.

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Untitled resume',
  target_role text not null default '',
  template text not null default 'atlas',
  data jsonb not null default '{}'::jsonb,
  section_order jsonb not null default '["summary","experience","education","skills"]'::jsonb,
  hidden_sections jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resumes_user_updated_idx
  on public.resumes (user_id, updated_at desc);

alter table public.resumes enable row level security;

revoke all on public.resumes from anon;
grant select, insert, update, delete on public.resumes to authenticated;

create policy "Users manage own resumes"
  on public.resumes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
