# SCOPE: E2E Testing Track

## Mission
Design and implement the comprehensive E2E test suite for trialRoom.ai covering Tiers 1-4 per the 4-tier methodology (Category-Partition, Boundary Value Analysis, Pairwise Combinatorial Testing, Real-World Workloads). Publish TEST_INFRA.md and TEST_READY.md at project root.

## Feature Inventory Under Test
| # | Feature | Description | Target T1 (≥5) | Target T2 (≥5) | Target T3 | Target T4 |
|---|---------|-------------|:--------------:|:--------------:|:---------:|:---------:|
| F1 | Gemini AI Size Chart Parser | Extract GarmentSize[] in cm from messy/unstructured text and HTML | 5 | 5 | ✓ | ✓ |
| F2 | Parser 3-Tier Fallback | Seamless fallback when GEMINI_API_KEY missing/invalid: Cheerio -> Mock | 5 | 5 | ✓ | ✓ |
| F3 | Multi-input Parse Endpoint | `/api/parse-product` accepts { url, text, html }, CORS preflights | 5 | 5 | ✓ | ✓ |
| F4 | Feedback Ingestion with Garment Type | garmentType in feedback records, API, and storage | 5 | 5 | ✓ | ✓ |
| F5 | Brand Fit Calibration Math | Compute ease offset per (brand, garmentType) clamped to [-3.5, +3.5] cm | 5 | 5 | ✓ | ✓ |
| F6 | Calibrated Size Matching | Apply brand calibration offset to target/acceptable ease ranges | 5 | 5 | ✓ | ✓ |
| F7 | Supabase Client & Config | Safe initialization with NEXT_PUBLIC_SUPABASE_URL/KEY, offline readiness | 5 | 5 | ✓ | ✓ |
| F8 | Supabase Auth State | Sign-in, sign-up, sign-out, session tracking, AuthModal UI | 5 | 5 | ✓ | ✓ |
| F9 | Supabase Cloud Database Sync | Persist profiles, searches, feedback with camelCase/snake_case mapping | 5 | 5 | ✓ | ✓ |
| F10 | Resilient Offline / Guest Fallback | Complete operation without credentials or when disconnected via localStorage | 5 | 5 | ✓ | ✓ |
| F11 | Manifest V3 Extension Core | `extension/manifest.json` conforming to V3, service worker, permissions | 5 | 5 | ✓ | ✓ |
| F12 | E-commerce Content Script | Content script for Zara, ASOS, H&M, and generic scraping | 5 | 5 | ✓ | ✓ |
| F13 | Extension Popup UI & Matching | Popup displaying product, user profile, and size recommendation | 5 | 5 | ✓ | ✓ |
| F14 | Extension Custom Backend Settings | Popup settings to configure custom API URL (default http://localhost:3000) | 5 | 5 | ✓ | ✓ |
| F15 | Next.js API CORS Headers | Allow extension origin and OPTIONS preflight on `/api/match`, `/api/parse-product` | 5 | 5 | ✓ | ✓ |
| F16 | Header Voice Assistant Trigger | Dedicated "Voice Assistant" button with mic icon in top navigation | 5 | 5 | ✓ | ✓ |
| F17 | Floating Mic Action Button | Quick-access floating mic button in bottom-right corner | 5 | 5 | ✓ | ✓ |
| F18 | VoiceChatModal UI Mounting & Callbacks | Mount modal wired to onUpdateProfileMeasurements and onSetFitPreference | 5 | 5 | ✓ | ✓ |

## Minimum Coverage Thresholds
- **Tier 1 (Feature Coverage)**: ≥ 90 test cases (≥5 per feature for F1-F18).
- **Tier 2 (Boundary & Corner Cases)**: ≥ 90 test cases (≥5 per feature: empty inputs, extreme measurements, invalid formats, missing API keys/offline fallbacks).
- **Tier 3 (Cross-Feature Combinations)**: ≥ 18 test cases (pairwise combinations across features).
- **Tier 4 (Real-World Workloads)**: ≥ 9 realistic multi-step e-commerce scenarios across Zara, ASOS, H&M, brand adaptation, offline guest journeys, etc.
- **Total Minimum**: ≥ 207 test cases.

## Test Suite Deliverables
1. `tests/e2e/tier1-features.test.ts` (or equivalent organized test suites)
2. `tests/e2e/tier2-boundary.test.ts`
3. `tests/e2e/tier3-cross-feature.test.ts`
4. `tests/e2e/tier4-scenarios.test.ts`
5. `scripts/test-e2e-all.ts` (executable standalone runner)
6. `TEST_INFRA.md` at project root
7. `TEST_READY.md` at project root
