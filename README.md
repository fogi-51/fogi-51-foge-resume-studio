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
- CI checks for ESLint, production dependency audit, TypeScript and production build

**Important limitations:** Cloud sync requires the configured Supabase Auth email flow and the Vercel environment variables. Existing browser-only drafts remain local until opened and saved while signed in. The export action uses the browser print dialog; dedicated PDF generation and automated visual/export testing remain future quality gates. AI writing, ATS analysis and career modules are not yet implemented. The Auth security advisor still flags leaked-password protection as disabled; this setting must be enabled in the Supabase Auth dashboard before public account registration is treated as fully production-hardened.

## Database

The Supabase migrations are in `supabase/migrations/`. Migration `0007_resume_builder.sql` creates the account-owned `public.resumes` table with RLS. Migration `0008_lock_down_public_table_grants.sql` removes excessive table privileges from `anon` and limits authenticated access to CRUD on the 14 user-owned workspace tables. All 14 public tables were verified to have RLS enabled.

## Release safety

Development is performed on `feat/foge-resume-studio-foundation`. Do not merge into `main` or promote a preview to production until CI, auth redirect configuration, cloud CRUD, mobile layout, PDF output and security checks pass.
