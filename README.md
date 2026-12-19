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

# Browser QA (after installing Playwright Chromium)
npx playwright install chromium
npm run test:e2e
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
- Job application tracker with stages and follow-up dates
- Interview session planner and reusable answer bank
- Career milestone and in-app reminder planner
- Cover letter editor and private document library
- Rule-based ATS match estimate with transparent scoring
- FOGE AI Writer endpoint wired to the FreeLLMAPI gateway, with a per-account daily quota and server-only credentials
- Database migration with per-user RLS for resume records
- CI checks for ESLint, production dependency audit, TypeScript, production build, and Playwright desktop/mobile browser smoke tests (latest run passed)

**Important limitations:** Cloud sync requires the configured Supabase Auth email flow and the Vercel environment variables. Existing browser-only drafts remain local until opened and saved while signed in. The export action uses the browser's native print-to-PDF flow. In the print dialog, choose “Save as PDF” and enable background graphics for the closest template match. A dedicated PDF renderer, generated-file validation, and automated visual/export tests remain future quality gates. The AI Writer UI and authenticated server endpoint are implemented, but generation remains disabled until the FreeLLMAPI unified key (from its Keys page) is added to Vercel as the server-side `AI_API_KEY`. AI generation is limited to 20 requests per account per day. The quota implementation uses a non-exposed `private` schema; only an invoker wrapper is exposed through the Data API. The ATS analyzer is a rule-based estimate, not a third-party ATS score. The Auth security advisor still flags leaked-password protection as disabled; this setting must be enabled in the Supabase Auth dashboard before public account registration is treated as fully production-hardened. The Supabase Auth redirect allowlist must also include the active Vercel preview and final production origins.

## Database

The Supabase migrations are in `supabase/migrations/`. Migration `0007_resume_builder.sql` creates the account-owned `public.resumes` table with RLS. Migration `0008_lock_down_public_table_grants.sql` removes excessive table privileges from `anon` and limits authenticated access to CRUD on the 14 user-owned workspace tables. Migration `0009_ai_usage_quota.sql` adds a private usage table and a controlled daily-quota function for AI generation. Migration `0010_harden_ai_quota_function.sql` moves the `SECURITY DEFINER` implementation into a non-exposed `private` schema and leaves only a `SECURITY INVOKER` RPC wrapper in `public`. All 14 original workspace tables were verified to have RLS enabled; the AI usage table also has RLS and no direct client table grants.

## Resume export

The builder's **Save as PDF** action opens the browser print dialog. Select **Save as PDF** as the destination. The resume preview is formatted for A4 printing; browser print settings and font availability can affect the final file. This is a client-side export flow, not a server-generated PDF.

## Release safety

Development is performed on `feat/foge-resume-studio-foundation`. Do not merge into `main` or promote a preview to production until CI, auth redirect configuration, cloud CRUD, mobile layout, PDF output and security checks pass.
