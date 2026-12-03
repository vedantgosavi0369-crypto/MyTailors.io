# SCOPE: Milestone 3 — Supabase Cloud Sync & Authentication

## Mission
Connect Supabase authentication (sign-in, sign-up, sign-out, session management) and database sync for user profiles, search history, and feedback based on `supabase/schema.sql`. The application must operate cleanly with graceful local and offline fallbacks when unauthenticated or disconnected.

## Features Owned
- F7: Supabase Client & Config (`src/lib/supabase.ts` checking environment variables safely)
- F8: Supabase Auth State (`src/context/AuthContext.tsx` and `src/components/AuthModal.tsx`)
- F9: Supabase Cloud Database Sync (`src/lib/supabase-sync.ts` with snake_case <-> camelCase mapping and valid UUID generation)
- F10: Resilient Offline / Guest Fallback (`src/lib/storage.ts` write-through cache, offline graceful fallback without unhandled exceptions)

## Write Ownership
- `src/lib/supabase.ts`
- `src/lib/supabase-sync.ts`
- `src/context/AuthContext.tsx`
- `src/components/AuthModal.tsx`
- `src/lib/storage.ts`
- `src/components/Header.tsx` (Sign-in / user profile button)
- `package.json` (installing `@supabase/supabase-js`)
- Dedicated tests: `scripts/test-supabase.ts`

## Mandatory Constraints & Requirements
- `@supabase/supabase-js` must be installed.
- Safe client: If `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are absent, empty, or invalid, do NOT crash. Return `null` client and set `isConfigured: false`.
- Resilient fallback: All data (profiles, history, feedback) must continue working seamlessly via `localStorage` when offline or unconfigured.
- Schema conformity: Map strictly to `supabase/schema.sql` (UUIDs, snake_case columns).
- Zero unhandled network promise rejections.
- All implementations must be genuine. DO NOT CHEAT. DO NOT hardcode test results.
