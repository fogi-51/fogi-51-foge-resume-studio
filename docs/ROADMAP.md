# FOGE Resume Studio — Delivery Roadmap

## Product scope

Option C: deliver a focused Resume Studio first, then expand it into a connected career platform.

## Delivery status

### 0. Repository foundation and preservation — complete
- Original `main` branch remains untouched.
- Development is isolated on `feat/foge-resume-studio-foundation`.
- Architecture, migrations and delivery gates are documented.

### 1. Product foundation — complete
- Responsive FOGE design system and reusable workspace layout.
- Landing page, navigation, empty states and responsive styles.

### 2. Dashboard — complete
- Resume list, create, search, duplicate and delete flows.
- Account-aware workspace status and sign-out.

### 3. Template library — implemented
- Six distinct resume templates and category filters.
- Live template previews and selection.
- Visual review across real browsers and devices remains a release gate.

### 4. Resume builder — core implemented
- Structured profile, experience, education and skills.
- Repeatable experience and education entries.
- Reorderable and hideable sections.
- Local autosave, Supabase cloud sync and live A4 preview.
- Browser print-to-PDF is available; dedicated PDF generation and cross-browser export validation remain open.

### 5. AI resume intelligence — integration prepared
- FOGE AI Writer UI and authenticated server endpoint.
- Summary, experience, skills and cover-letter writing tasks.
- FreeLLMAPI gateway uses automatic model routing.
- Per-account daily quota is enforced server-side.
- Generation is gated until the server-only `AI_API_KEY` is configured in Vercel; no API secret is committed or exposed to the browser.

### 6. ATS and job matching — first release implemented
- Rule-based keyword coverage, section, length and measurable-evidence analysis.
- Explainable score and recommendations.
- This is a match estimate, not a third-party ATS score or hiring guarantee.
- Automated job-description ingestion and deeper matching remain future work.

### 7. Export and document management — partial
- Resume drafts, duplicate/delete and cover-letter library.
- Browser print workflow.
- Dedicated PDF generation, version history and browser print validation remain open.

### 8. Career platform expansion — first modules implemented
- Job application tracker with stages, follow-ups and notes.
- Interview planner and reusable answer bank.
- Career milestones, progress and in-app reminders.
- Email, push and background reminder notifications are not enabled.

### 9. Production readiness — in progress
- Supabase Auth sign-in, sign-up, password recovery and protected workspace routes.
- Account-owned resume storage with Row Level Security.
- Public table grants hardened; anon table access removed.
- Private AI usage table and server-side daily quota.
- Security-definer quota implementation isolated in a non-exposed schema; public RPC wrapper uses invoker rights.
- Supabase security advisor no longer flags the authenticated SECURITY DEFINER function; authenticated quota RPC smoke test passed.
- Security-definer quota implementation isolated in a non-exposed schema; public RPC wrapper uses invoker rights.
- Supabase security advisor no longer flags the authenticated SECURITY DEFINER function.
- CI enforces ESLint, production dependency audit, TypeScript and production build.
- Preview deployment is built from the feature branch.
- Remaining release gates: configure Supabase Auth redirect allowlist, enable leaked-password protection, add the FreeLLMAPI server key, verify authenticated flows and CRUD in the protected preview, perform mobile/accessibility/performance QA, and approve production promotion.

## Non-negotiable quality gates

- No placeholder controls presented as working features.
- No secret values committed to Git or exposed to client bundles.
- No destructive database changes without a reviewed migration.
- No production deployment before preview QA and explicit release approval.
- Every phase ends with a verified build and a concise change log.
