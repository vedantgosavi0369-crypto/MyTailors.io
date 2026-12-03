## 2026-11-12T06:23:02Z
You are the Worker for Milestone 3 (Supabase Cloud Sync & Authentication).
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m3_1\
Parent conversation ID: 677e706e-4019-4c67-996e-51911ec2753f

MANDATORY DOCUMENTS TO READ FIRST:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m3_supabase\SCOPE.md
- Supabase Schema: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\supabase\schema.sql
- Supabase Skill: C:\Users\vedan\.gemini\config\plugins\supabase\skills\supabase\SKILL.md
- Supabase Best Practices Skill: C:\Users\vedan\.gemini\config\plugins\supabase\skills\supabase-postgres-best-practices\SKILL.md

TASKS TO EXECUTE:
1. Install `@supabase/supabase-js` (e.g. `npm install @supabase/supabase-js`).
2. Implement `src/lib/supabase.ts`:
   - Create a safe client with `isSupabaseConfigured()`.
   - Safely read `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - If missing, empty, or placeholder, gracefully return null / mock-safe client without throwing unhandled exceptions.
3. Implement `src/lib/supabase-sync.ts`:
   - Implement functions for syncing profiles (`user_profiles`), search history (`searches`), and feedback (`feedback`).
   - Map between frontend camelCase TypeScript interfaces and Postgres snake_case table columns per `supabase/schema.sql`.
   - Ensure ID sanitization: convert local IDs (e.g., timestamps or random strings) to valid RFC 4122 v4 UUIDs before sending to Supabase so Postgres `uuid` columns do not throw syntax errors.
4. Implement `src/context/AuthContext.tsx` and `src/components/AuthModal.tsx`:
   - AuthContext: provide `user`, `session`, `loading`, `signInWithPassword`, `signUpWithPassword`, `signOut`. Handle auth state change subscriptions cleanly.
   - If Supabase is unconfigured, provide clear informative notices/guest mode without crashing.
   - AuthModal: clean, accessible modal dialog for email/password sign-in and sign-up with validation and error display.
   - Integrate AuthProvider in `src/app/layout.tsx` (or root provider) if not already present.
5. Update `src/lib/storage.ts`:
   - Implement write-through sync cache: operations write to `localStorage` immediately (for offline/guest resilience), and asynchronously attempt cloud sync if Supabase is configured and user is authenticated.
   - When offline or unconfigured, all operations succeed via localStorage with zero unhandled promise rejections.
6. Update `src/components/Header.tsx`:
   - Include an auth trigger / user profile indicator button in the header so users can open the AuthModal or view current sign-in status.
7. Create test script in `scripts/test-supabase.ts`:
   - Test offline/unconfigured behavior: verifies storage operations, UUID helper, and safe client behave correctly without throwing errors.
   - Test schema mapping and data translation logic.
8. Verification:
   - Run `npx tsc --noEmit` to verify zero TypeScript errors.
   - Run the test script (`npx tsx scripts/test-supabase.ts` or `node`).
   - Run `npm run build` or Next.js build check if appropriate.
