# FOGE Resume Studio

A resume-building workspace designed as the first module of an expandable career platform.

## Product direction

**Option C: Resume Studio + Expandable Career Platform.** The first release focuses on resume creation, template selection, account-backed drafts and a live editor. Later phases expand into AI writing, ATS analysis, job matching, application tracking and interview preparation.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Supabase Auth with cookie-based SSR sessions
- Supabase Postgres with per-user Row Level Security
- Custom responsive CSS

## Development

```bash
npm install
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local environment. Never add secret or service-role keys to client code.

## Current implementation status

- Marketing landing page and workspace dashboard
- Six resume template previews and category filters
- Resume editor with live A4 preview
- Repeatable work experience and education entries
- Reorderable and hideable resume sections
- Browser-local autosave plus authenticated Supabase cloud sync
- Supabase email/password sign-in and account creation
- Protected dashboard and builder routes
- Resume library search, duplicate and delete actions
- Browser print-to-PDF workflow
- Database migration with per-user RLS for resume records
- CI checks for TypeScript and production build

**Important limitations:** Cloud sync requires the configured Supabase Auth email flow and the Vercel environment variables. Existing browser-only drafts remain local until opened and saved while signed in. The export action uses the browser print dialog; dedicated PDF generation and automated visual/export testing remain future quality gates. AI writing, ATS analysis and career modules are not yet implemented.

## Database

The Supabase migration for the resume store is in `supabase/migrations/0007_resume_builder.sql`. It creates an account-owned `public.resumes` table, enables RLS, and grants access only to authenticated users whose `auth.uid()` matches the row owner.

## Release safety

Development is performed on `feat/foge-resume-studio-foundation`. Do not merge into `main` or promote a preview to production until CI, auth redirect configuration, cloud CRUD, mobile layout, PDF output and security checks pass.
