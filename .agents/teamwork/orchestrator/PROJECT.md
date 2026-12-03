# Project: trialRoom.ai Feature Suite & Adversarial Verification

## Architecture
- **Framework**: Next.js 16.4.6 with Turbopack, React 19, TypeScript, Tailwind CSS.
- **AI Size Parser Module**: Live Google GenAI integration (`@google/genai` or `@google/generative-ai`) with 3-tier cascade (Gemini AI -> Cheerio heuristic table scraper -> Default grading mock fallback). Enhanced `/api/parse-product` accepting `{ url, text, html }`.
- **Fit Engine & Calibration Module**: `src/lib/matching-engine.ts` + `src/lib/calibration.ts`. Dynamic ease offset calculation per `(brand, garmentType)` from post-purchase ratings (`too_small`, `perfect`, `too_large`). Damped, clamped $[-3.5\text{ cm}, +3.5\text{ cm}]$ offsets integrated into target ease intervals.
- **Supabase Cloud Sync & Auth Module**: `@supabase/supabase-js` client in `src/lib/supabase.ts`, bidirectional snake_case <-> camelCase adapter in `src/lib/supabase-sync.ts`, AuthContext and AuthModal, write-through sync with resilient `localStorage` offline/disconnected fallback.
- **Chrome Extension Module**: Manifest V3 in `extension/` containing `manifest.json`, background service worker (`background.js`), DOM content script (`content.js` for Zara, ASOS, H&M + generic fallback), popup UI (`popup.html`/`popup.js`) with backend URL configuration settings (default `http://localhost:3000`). Next.js CORS configuration for `/api/match` and `/api/parse-product`.
- **Voice Fit Assistant Module**: Mount `src/components/VoiceChatModal.tsx` into main UI (`src/app/page.tsx` & `src/components/Header.tsx`) with floating action button and profile measurement update callbacks.
- **E2E Testing & Adversarial Verification Track**: Comprehensive multi-tier test harness and verification loop with challenger and forensic auditor.

---

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | Gemini AI Size Chart Parser | Extract structured `GarmentSize[]` in cm from messy/unstructured text and HTML via Gemini SDK | M1 | ORIGINAL_REQUEST R1 |
| F2 | Parser 3-Tier Fallback | Seamless fallback when `GEMINI_API_KEY` is missing/invalid or calls fail: Cheerio tables -> mock grading | M1 | ORIGINAL_REQUEST R1 |
| F3 | Multi-input Parse Endpoint | `/api/parse-product` accepts `{ url, text, html }` and CORS preflights | M1, M4 | Survey 1, Survey 3 |
| F4 | Feedback Ingestion with Garment Type | Add `garmentType` to feedback records, API, and storage matching `supabase/schema.sql` | M2 | Survey 2 |
| F5 | Brand Fit Calibration Math | Compute $\Delta$ ease offset per `(brand, garmentType)` damped by `perfect` and clamped to $\pm 3.5\text{ cm}$ | M2 | ORIGINAL_REQUEST R2 |
| F6 | Calibrated Size Matching | Apply brand calibration offset to ease target/acceptable ranges in `matchSize` and expose calibration badges | M2 | ORIGINAL_REQUEST R2 |
| F7 | Supabase Client & Config | Safe initialization with `NEXT_PUBLIC_SUPABASE_URL` / `KEY` and offline readiness | M3 | ORIGINAL_REQUEST R3 |
| F8 | Supabase Auth State | Sign-in, sign-up, sign-out, session tracking, and AuthModal UI | M3 | ORIGINAL_REQUEST R3 |
| F9 | Supabase Cloud Database Sync | Persist profiles, searches, feedback to Supabase with camelCase/snake_case mapping & UUID sanitation | M3 | ORIGINAL_REQUEST R3 |
| F10 | Resilient Offline / Guest Fallback | Complete functionality without credentials or when disconnected via localStorage write-through | M3 | ORIGINAL_REQUEST R3 |
| F11 | Manifest V3 Extension Core | `extension/manifest.json` conforming to V3 with background service worker and permissions | M4 | ORIGINAL_REQUEST R4 |
| F12 | E-commerce Content Script | Content script extracting title, brand, image, sizes for Zara, ASOS, H&M, and generic fallback | M4 | ORIGINAL_REQUEST R4 |
| F13 | Extension Popup UI & Backend Matching | Extension popup displaying extracted product, user profile, and size recommendation from API | M4 | ORIGINAL_REQUEST R4 |
| F14 | Extension Custom Backend Settings | Popup settings tab to configure custom API URL (default `http://localhost:3000`) and test connection | M4 | ORIGINAL_REQUEST R4 |
| F15 | Next.js API CORS Headers | Allow extension origin in `next.config.ts` and handle OPTIONS preflights | M4 | Survey 3 |
| F16 | Header Voice Assistant Trigger | Dedicated "Voice Assistant" button with mic icon in top navigation bar | M5 | ORIGINAL_REQUEST R5 |
| F17 | Floating Mic Action Button | Quick-access floating mic button in bottom-right corner of main app | M5 | Survey 2 |
| F18 | VoiceChatModal UI Mounting & Callbacks | Mount modal in `page.tsx` wired to `onUpdateProfileMeasurements` and `onSetFitPreference` | M5 | ORIGINAL_REQUEST R5 |
| F19 | E2E Test Suite (Tiers 1-4) | Comprehensive opaque-box test runner validating all features, fallbacks, and boundary conditions | M6 | ORIGINAL_REQUEST R6 |
| F20 | Adversarial Audit & Iterative Fix | Multi-agent challenger stress tests, forensic integrity checks, and defect remediation | M6 | ORIGINAL_REQUEST R6 |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Live Gemini AI Size Chart Parser | Install `@google/genai` or `@google/generative-ai`, build `src/lib/gemini-parser.ts`, upgrade `/api/parse-product`, test 3-tier fallback | none | IN_PROGRESS |
| M2 | Brand Fit Calibration Ease Offsets | Create `src/lib/calibration.ts`, update `src/types/index.ts`, update `src/lib/matching-engine.ts`, update `/api/feedback` & `/api/match`, update UI | none | IN_PROGRESS |
| M3 | Supabase Cloud Sync & Authentication | Install `@supabase/supabase-js`, create safe client, data mapper, AuthContext, AuthModal, localStorage fallback | none | IN_PROGRESS |
| M4 | Manifest V3 Chrome Extension | Create `extension/` (manifest, background, content script for Zara/ASOS/H&M, popup UI with settings), add Next.js CORS | M1, M2 | IN_PROGRESS |
| M5 | Voice Fit Assistant UI Integration | Mount `VoiceChatModal` in `src/app/page.tsx` & `src/components/Header.tsx`, connect callbacks, verify build | none | IN_PROGRESS |
| M6 | E2E Test Pass & Adversarial Audit Fix Loop | Run E2E test suite (Tiers 1-4), adversarial challenger stress testing (Tier 5), forensic integrity verification, iteratively fix all issues | M1, M2, M3, M4, M5 | PLANNED |

---

## Interface Contracts

### M1 (Gemini Parser) ↔ API & Extension
- `/api/parse-product`:
  - Request: `POST { url?: string, text?: string, html?: string }`
  - Response: `{ success: boolean, product: GarmentProduct, source: 'ai_extracted' | 'scraped' | 'cached' }`
- Standard unit: Centimeters (`cm`), rounded to 1 decimal place.

### M2 (Calibration Engine) ↔ Matching Engine & Storage
- `calculateBrandCalibrationOffset(brand: string, garmentType?: GarmentType, feedbacks?: FitFeedback[]): { offset: number, sampleCount: number, note: string }`
- `matchSize(profile: UserProfile, garment: GarmentProduct, overrideFitPreference?: FitPreference, calibrationEaseOffset?: number): MatchResult`
- Clamped offset range: `[-3.5, +3.5]` cm.

### M3 (Supabase Sync) ↔ Storage & Auth
- `isSupabaseConfigured(): boolean`
- `fetchCloudProfiles(userId: string): Promise<UserProfile[]>`
- `saveCloudProfile(userId: string, profile: UserProfile): Promise<void>`
- `saveCloudFeedback(feedback: FitFeedback): Promise<void>`
- Offline guarantee: Never throw unhandled network exceptions; always fall back to `localStorage`.

### M4 (Chrome Extension) ↔ Next.js Backend
- `POST ${apiUrl}/api/parse-product` and `POST ${apiUrl}/api/match` must accept requests with `Origin: chrome-extension://...` and respond with appropriate CORS headers (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`).

### M5 (Voice Assistant) ↔ Main Page
- `VoiceChatModalProps`:
  - `isOpen: boolean`
  - `onClose: () => void`
  - `activeProfile: UserProfile`
  - `onUpdateProfileMeasurements: (measurements: Partial<UserProfile['measurements']>) => void`
  - `currentProduct: GarmentProduct | null`
  - `currentResult: MatchResult | null`
  - `unit: Unit`
  - `onSetFitPreference: (fit: 'slim' | 'regular' | 'loose') => void`

---

## Code Layout
- `src/lib/gemini-parser.ts` — Gemini SDK client, schema prompting, normalization
- `src/lib/calibration.ts` — Brand fit calibration ease offset math
- `src/lib/matching-engine.ts` — Size recommendation engine with ease offsets
- `src/lib/supabase.ts` — Safe Supabase client initialization
- `src/lib/supabase-sync.ts` — Supabase database sync adapter and UUID/snake_case mappers
- `src/context/AuthContext.tsx` — Supabase session and auth state provider
- `src/components/AuthModal.tsx` — Email/password login & registration modal
- `src/components/Header.tsx` — Header with Voice Assistant and Auth buttons
- `src/app/page.tsx` — Main UI with Voice Assistant integration and calibrated matching
- `extension/` — Chrome extension root directory
  - `extension/manifest.json` — Manifest V3 definition
  - `extension/scripts/background.js` — Service worker
  - `extension/scripts/content.js` — Content script for Zara, ASOS, H&M
  - `extension/popup/` — Popup HTML, CSS, JS with size recommendation & settings
- `tests/` or `scripts/` — Automated test harnesses and verification scripts
