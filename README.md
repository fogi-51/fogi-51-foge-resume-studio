# FOGE Resume Studio

A resume-building workspace designed as the first module of an expandable career platform.

## Product direction

**Option C: Resume Studio + Expandable Career Platform.** The first release focuses on resume creation, template selection and a live editor. Later phases expand into AI writing, ATS analysis, job matching, application tracking and interview preparation.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Custom responsive CSS
- Supabase integration planned for authentication and cloud persistence

## Development

```bash
npm install
npm run dev
```

## Current implementation status

- Marketing landing page
- Workspace dashboard
- Six resume template previews and category filters
- Resume editor with live preview
- Repeatable work experience and education entries with add/remove controls
- Backward-compatible loading of older single-textarea drafts
- Browser-local autosave for resume drafts
- Resume library search, duplicate and delete actions
- Browser print-to-PDF export workflow

**Important:** The current browser-local persistence is an early development foundation, not multi-device or account-backed storage. Print-to-PDF uses the browser print dialog; dedicated PDF rendering is a later quality gate. Authentication, Supabase persistence, AI services, ATS analysis, PDF export and career modules are planned phases and are not represented as complete.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).
