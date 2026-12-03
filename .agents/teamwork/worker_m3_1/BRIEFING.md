# BRIEFING — 2026-11-12T06:25:00Z

## Mission
Implement Milestone 3: Supabase Cloud Sync & Authentication with offline/guest resilience, RFC 4122 v4 UUID sanitization, safe unconfigured client handling, write-through localStorage cache, AuthModal/Context, and test suite.

## 🔒 My Identity
- Archetype: worker
- Roles: implementer, qa, specialist
- Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
- State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m3_1\
- Original parent: 677e706e-4019-4c67-996e-51911ec2753f
- Milestone: Milestone 3 (Supabase Cloud Sync & Authentication)

## 🔒 Key Constraints
- Never fail or crash when Supabase environment variables are missing or invalid; graceful fallback to offline/guest mode.
- Write-through sync cache: all operations write to localStorage first, then sync asynchronously.
- Sanitize all IDs to valid RFC 4122 v4 UUIDs before sending to Supabase Postgres `uuid` columns.
- Map camelCase TypeScript frontend models to snake_case Postgres columns per `supabase/schema.sql`.
- Strictly adhere to Integrity Mandate: genuine implementation, no dummy mocks, no hardcoded strings.
- Pass TypeScript compilation (`npx tsc --noEmit`) and build without regressions.

## Current Parent
- Conversation ID: 677e706e-4019-4c67-996e-51911ec2753f
- Updated: 2026-11-12T06:25:00Z

## Task Summary
- **What to build**: `@supabase/supabase-js` installation, `src/lib/supabase.ts`, `src/lib/supabase-sync.ts`, `src/context/AuthContext.tsx`, `src/components/AuthModal.tsx`, `src/lib/storage.ts` write-through sync, `src/components/Header.tsx` auth button integration, and `scripts/test-supabase.ts`.
- **Success criteria**: Full guest/offline resilience, zero unhandled errors, clean auth state handling, UUID sanitization, 0 TypeScript errors, passing test script.
- **Interface contracts**: `supabase/schema.sql`, `src/types/index.ts`.
- **Code layout**: Next.js App Router project under `src/`.

## Key Decisions Made
- [TBD - will update during execution]

## Artifact Index
- `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\supabase\schema.sql` — Supabase database schema
- `src/lib/supabase.ts` — Safe Supabase client initializer
- `src/lib/supabase-sync.ts` — Cloud sync operations & camelCase <-> snake_case mappers
- `src/context/AuthContext.tsx` — Supabase Auth Provider & hook
- `src/components/AuthModal.tsx` — Modal UI for sign-in / sign-up
- `src/lib/storage.ts` — Storage service with write-through cloud sync
- `scripts/test-supabase.ts` — Verification test suite

## Change Tracker
- **Files modified**: None yet
- **Build status**: Untested
- **Pending issues**: None

## Quality Status
- **Build/test result**: Not yet executed
- **Lint status**: Not yet executed
- **Tests added/modified**: `scripts/test-supabase.ts` (planned)

## Loaded Skills
- **Source**: C:\Users\vedan\.gemini\config\plugins\supabase\skills\supabase\SKILL.md
  - **Local copy**: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m3_1\skills\supabase_SKILL.md
  - **Core methodology**: Safe client initialization, auth lifecycle handling, RLS and API key security best practices.
- **Source**: C:\Users\vedan\.gemini\config\plugins\supabase\skills\supabase-postgres-best-practices\SKILL.md
  - **Local copy**: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m3_1\skills\supabase-postgres-best-practices_SKILL.md
  - **Core methodology**: Schema adherence, UUID type discipline, secure query access patterns.
