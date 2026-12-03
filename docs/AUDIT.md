# MyTailors.io Repository Audit

Date: 2026-12-03

## What exists

- A Next.js 16 App Router application with TypeScript, Tailwind, Supabase client auth, local-storage fallback, profile management, manual chart entry, history, feedback, voice assistant, outfit search, and a browser extension.
- Existing business logic in `src/lib/`, including a deterministic matching engine, calibration logic, HTML scraping, Gemini parsing, and Supabase synchronization.
- API routes for product parsing, matching, feedback, outfit search, and voice assistance.
- A Supabase schema draft and a large custom E2E harness under `tests/e2e/`, plus standalone scripts under `scripts/`.
- The extension is already Manifest V3 and contains a popup, background worker, content script, and local API configuration.

## Missing or inconsistent

- The product is still branded as `trialroom-ai`, `trialRoom.ai`, and `VÉLORÉ`; repository/product naming is not consistently `MyTailors`.
- There is no `.env.example`, centralized Zod environment validation, Vitest configuration, `npm run test`, or `npm run typecheck` script.
- The README is still the Create Next App starter document and does not describe the product, architecture, environment, extension, or limitations.
- `supabase/schema.sql` is a permissive draft: profiles and searches allow null ownership, garments allow direct client inserts, feedback policies are public, and the required `brand_adjustments`, export, deletion, and migration structure are absent.
- Scraping falls back to synthetic standard sizes when extraction fails. That conflicts with the requirement never to invent measurements and prevents a typed manual-entry outcome.
- The matcher keeps garment rules inside `matching-engine.ts`, uses loose dynamic access, and does not consistently model measurement basis, completeness, or confidence from data source.
- API routes do not share a consistent Zod request/error contract, server-side auth guard, or rate limiter. There is no health route or baseline security-header policy.
- Product parsing is duplicated between `scraper.ts` and `gemini-parser.ts`; URL normalization, SSRF protection, response-size limits, redirect controls, structured-data parsing, and short-lived failure caching are not centralized.
- The extension has broad all-site content-script matches and hard-coded site permissions instead of modular supported-site adapters. It must remain free of server secrets.
- Existing tests are mostly custom scripts and harness scenarios rather than a standard unit/pipeline test suite with fixtures and CI.

## Risks found

- Personal measurement and history data can be stored locally and synchronized through client code; RLS must be tightened before relying on cloud persistence.
- `src/lib/scraper.ts` catches arbitrary errors and returns fabricated sizes, which can silently produce a misleading recommendation.
- Environment variables are read ad hoc in multiple modules, making missing configuration and accidental client exposure harder to detect.
- The repository currently includes extensive agent-workflow artifacts under `.agents/`; these are project-local files and will be left intact unless explicitly removed.

## Upgrade plan

1. Foundation: align branding, centralize environment validation, add docs, Zod/Vitest/typecheck scripts, and isolate outfit search behind a default-off flag.
2. Data security: replace the schema draft with versioned migrations, strict ownership RLS, shared garment read access, and deletion/export primitives.
3. Pipeline: centralize URL normalization, safe fetching, structured/HTML extraction, validated Gemini/manual fallbacks, cache metadata, and typed outcomes.
4. Engine: move garment configuration and matching/confidence functions into pure modules with explicit measurement basis and unit behavior.
5. Product UX: preserve existing screens while adding authenticated/profile-aware flows, manual/screenshot fallback states, privacy controls, and visible confidence warnings.
6. Reliability: add request validation, auth/rate-limit helpers, SSRF protections, security headers, health checks, and safer extension adapters.
7. Learning: add brand adjustment aggregation with caps and user-visible explanations.
8. Verification: add unit, pipeline, RLS/manual-check documentation, extension checks, and GitHub Actions CI.

## Phase 1 estimate

Expected files: `package.json`, `package-lock.json`, `.env.example`, `src/lib/env.ts`, `src/app/layout.tsx`, `extension/manifest.json`, `README.md`, `docs/AUDIT.md`, `docs/DECISIONS.md`, and Vitest config/tests. Existing product behavior remains available during this phase.
