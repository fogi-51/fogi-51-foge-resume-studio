# FOGE Resume Studio — Delivery Roadmap

## Product scope

Option C: deliver a focused Resume Studio first, then expand it into a connected career platform.

## Phases and acceptance gates

### 0. Repository foundation and preservation
- Keep the original main branch and initial commit intact.
- Build on a dedicated feature branch.
- Record architecture, risks and delivery gates.

### 1. Product foundation
- Responsive design system and brand system.
- App routing, navigation and reusable layout.
- Accessibility, error and empty states.

### 2. Dashboard
- Resume list, create flow and recent activity.
- Account-aware data model once auth is integrated.

### 3. Template library
- Six distinct templates with real layout variations.
- Category filters, previews and template selection.
- ATS-friendly structure for appropriate templates.

### 4. Resume builder
- Structured sections and validation.
- Live A4 preview, autosave and versioning.
- Reliable print/PDF export.

### 5. AI resume intelligence
- Summary and bullet rewriting.
- Tone control and user approval before applying changes.
- Secure server-side provider integration.

### 6. ATS and job matching
- Job description parsing and keyword coverage.
- Transparent scoring with explainable recommendations.
- No fabricated guarantees about ATS outcomes.

### 7. Export and document management
- Consistent PDF output, versions, duplicate and delete flows.
- Cross-browser print validation.

### 8. Career platform expansion
- Job application tracker.
- Interview preparation.
- Career goals and progress insights.
- Career assistant.

### 9. Production readiness
- Supabase Auth, database and Row Level Security.
- Server-side validation and rate limiting.
- Automated build, lint and functional tests.
- Mobile, accessibility, performance and security checks.
- Vercel preview verification before production promotion.

## Non-negotiable quality gates

- No placeholder controls presented as working features.
- No secret values committed to Git.
- No destructive database changes without a reviewed migration.
- No production deployment before preview QA and explicit release approval.
- Every phase ends with a verified build and a concise change log.
