# Handoff Report: E2E Requirements Specification Mining (F1-F18)

**Agent**: `spec_miner_e2e_1` (E2E Requirements Spec Miner)  
**State Folder**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\spec_miner_e2e_1\`  
**Working Directory**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai`  
**Parent Agent ID**: `8acf7b61-8866-4a43-afaa-a4e420365e44`  
**Date**: 2026-11-11  

---

## 1. Observation

### 1.1 Authoritative Requirement Sources
1. **`ORIGINAL_REQUEST.md`**:
   - R1 (lines 12–14): Live Gemini AI size chart parser using `@google/genai` or `@google/generative-ai` to parse unstructured/messy charts from URLs or raw text, with graceful fallback to heuristic parser or mock data when `GEMINI_API_KEY` is missing or API fails.
   - R2 (lines 15–17): Brand fit calibration dynamically calculating ease offsets per brand and garment type using post-purchase feedback (`too_small`, `perfect`, `too_large`), adjusting future size recommendations.
   - R3 (lines 18–20): Supabase cloud sync & auth for profiles, search history, and feedback based on `supabase/schema.sql`, with graceful local and offline fallbacks when unauthenticated or disconnected.
   - R4 (lines 21–23): Chrome browser extension (Manifest V3) in `extension/` extracting product info from Zara, ASOS, H&M, querying backend (`http://localhost:3000` default or user-configured URL) to display recommended sizes.
   - R5 (lines 24–26): Voice Fit Assistant UI integration mounting `VoiceChatModal.tsx` into main UI.
   - R6 (lines 27–29): Adversarial audit and iterative fix loop across all features.
2. **`PROJECT.md` & `SCOPE.md`**:
   - Inventories 18 core functional features (F1 through F18) across 5 feature clusters.
   - Mandates testing thresholds: Tier 1 (≥5 feature tests per feature = 90 tests) and Tier 2 (≥5 boundary/corner cases per feature = 90 tests).

### 1.2 Existing Codebase Observations
1. **AI Parser (`src/lib/scraper.ts`, `src/app/api/parse-product/route.ts`)**:
   - `src/app/api/parse-product/route.ts` (lines 4–16): Only handles `{ url }` in `POST` request. Does not accept `{ text, html }` and lacks CORS headers or `OPTIONS` handling.
   - `src/lib/scraper.ts` (lines 44–182): Cheerio-based table scraper with fallback to `generateFallbackSizes(garmentType)` setting `dataSource: 'cached'`.
   - `package.json`: Neither `@google/genai` nor `@google/generative-ai` was originally present.
2. **Calibration Engine (`src/lib/matching-engine.ts`, `src/types/index.ts`, `src/app/api/feedback/route.ts`)**:
   - `src/lib/matching-engine.ts` (lines 196–200): `matchSize(profile, garment, overrideFitPreference)` originally lacked calibration ease offset parameter.
   - `src/types/index.ts` (lines 104–117): `FitFeedback` originally omitted `garmentType?: GarmentType`, though `supabase/schema.sql` (line 105) explicitly includes `garment_type text`.
   - `src/app/api/feedback/route.ts` (lines 4–5): Uses transient in-memory array `inMemoryFeedbackDb: FitFeedback[] = []`.
3. **Supabase Schema & Storage (`supabase/schema.sql`, `src/lib/storage.ts`)**:
   - `supabase/schema.sql` (lines 9–121): Declares `public.profiles`, `public.garments`, `public.searches`, and `public.feedback` tables with `uuid` primary keys and foreign keys.
   - `src/lib/storage.ts` (lines 4–8): Stores data in 5 `localStorage` keys with string IDs like `profile-me`.
   - Discrepancy observed: UUID generation and camelCase <-> snake_case field mapping are mandatory for cloud sync.
4. **Chrome Extension (`extension/`)**:
   - `extension/` directory is being established with `manifest.json` (V3), `scripts/background.js`, `scripts/content.js` (Zara, ASOS, H&M), and `popup/`.
   - Cross-origin communication from `chrome-extension://` requires Next.js CORS support.
5. **Voice Assistant (`src/components/VoiceChatModal.tsx`, `src/components/Header.tsx`, `src/app/page.tsx`)**:
   - `VoiceChatModal.tsx` (lines 1–677): Implements SpeechRecognition, SpeechSynthesis, guided measuring, and plain-language explanation generation.
   - Previously unmounted in `src/app/page.tsx` and unreferenced in `src/components/Header.tsx`.

---

## 2. Logic Chain

1. **Feature Specification Derivation**:
   - From R1–R5 and technical surveys 1, 2, and 3, all 18 features (F1–F18) are decomposed into exact input types, execution logic, output contracts, and failure modes.
2. **Error Recovery Architecture**:
   - For F1–F3: A 3-tier cascade (Gemini AI -> Cheerio Scraper -> Mock Grading) guarantees zero unhandled crashes even with network timeouts or missing keys.
   - For F4–F6: Brand calibration offsets must be mathematically bounded to $[-3.5\text{ cm}, +3.5\text{ cm}]$ to prevent recommendations from erratically jumping across multiple sizes.
   - For F7–F10: Supabase integration must provide transparent write-through caching with `localStorage`, operating with 100% functionality when offline or unconfigured.
   - For F11–F15: Manifest V3 forbids inline scripts and remote code; content scripts extract DOM data and message popup/background; Next.js must handle CORS `OPTIONS` and return `Access-Control-Allow-Origin: *`.
   - For F16–F18: Voice modal callbacks genuinely update active profile measurements and fit preferences, triggering instantaneous size re-matching.
3. **Test Specification Partitioning**:
   - Tier 1 tests partition standard feature capabilities (5 concrete tests per feature $\times$ 18 features = 90 tests).
   - Tier 2 tests probe boundary values, extreme measurements, malformed inputs, timeouts, offline fallbacks, and schema violations (5 concrete tests per feature $\times$ 18 features = 90 tests).
   - Total test specification covers 180 independent, executable test cases.

---

## 3. Features Discovered (F1 to F18 Specification Matrix)

| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|----------|---------|-------------|--------|---------|----------------|----------------|
| F1 | AI Parser | Gemini AI Size Chart Parser | Extracts structured `GarmentSize[]` in cm from unstructured text and HTML via Google GenAI SDK | `text?: string`, `html?: string`, `url?: string` | `GarmentProduct` with `dataSource: 'ai_extracted'`, `hasPublishedMeasurements: true` | Falls back to Tier 2 on API error, timeout, or invalid key | ORIGINAL_REQUEST R1, Survey 1 |
| F2 | AI Parser | Parser 3-Tier Fallback | Resilient cascade: Tier 1 Gemini AI -> Tier 2 Cheerio table scraper -> Tier 3 Mock grading fallback | Any parse input under varying network/API key states | Valid `GarmentProduct` with appropriate `dataSource` (`'ai_extracted'`, `'scraped'`, `'cached'`) | Never throws unhandled exception; logs warning and steps down | ORIGINAL_REQUEST R1, PROJECT.md |
| F3 | API / Ingestion | Multi-input Parse Endpoint | Next.js API route `POST /api/parse-product` accepting multi-modal body `{ url, text, html }` and CORS preflights | `POST /api/parse-product` with `{ url?, text?, html? }` or `OPTIONS` | Status 200 `{ success: true, product, source }` + CORS headers | Status 400 on empty payload `{}` or malformed JSON | Survey 1, Survey 3, PROJECT.md |
| F4 | Fit Engine | Feedback Ingestion with Garment Type | Ingest post-purchase fit feedback with `garmentType` matching `supabase/schema.sql` | `POST /api/feedback` with `FitFeedback` object including `garmentType` | Status 200 `{ success: true, feedback, currentBrandOffset? }` | Status 400 on missing required fields or invalid rating | Survey 2, schema.sql |
| F5 | Fit Engine | Brand Fit Calibration Math | Computes ease calibration offset per `(brand, garmentType)` damped by `perfect` and clamped to $[-3.5, +3.5]$ cm | `brand: string`, `garmentType?: GarmentType`, `feedbacks?: FitFeedback[]` | `BrandCalibrationResult`: `{ offset, sampleCount, confidence, note }` | Empty brand/feedbacks returns offset 0 cm and confidence 'none' | ORIGINAL_REQUEST R2, Survey 2 |
| F6 | Fit Engine | Calibrated Size Matching | Applies brand calibration offset to target/acceptable ease ranges in `matchSize` and exposes calibration badges | `profile: UserProfile`, `garment: GarmentProduct`, `fitPref?`, `calibrationOffset?` | `MatchResult` with `calibrationOffset` and calibrated `recommendedSize` | Extreme offsets clamped to $\pm 3.5\text{ cm}$; missing dims gracefully skipped | ORIGINAL_REQUEST R2, Survey 2 |
| F7 | Supabase | Supabase Client & Config | Safe initialization with `NEXT_PUBLIC_SUPABASE_URL` and `ANON_KEY`, offline readiness | Environment variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client instance or `null`, `isSupabaseConfigured(): boolean` | Unset or malformed env vars return `null`/`false` without crashing | ORIGINAL_REQUEST R3, Survey 3 |
| F8 | Supabase | Supabase Auth State | Sign-in, sign-up, sign-out, session tracking, and AuthModal UI | User email & password credentials, auth triggers | Active `session`, `user` object, updated Header UI | Clean error messages on invalid credentials; guest dismissal | ORIGINAL_REQUEST R3, Survey 3 |
| F9 | Supabase | Supabase Cloud Database Sync | Persists profiles, searches, feedback to Supabase with camelCase/snake_case mapping & UUID sanitation | `UserProfile`, `SearchHistoryItem`, `FitFeedback` | Rows inserted/upserted in Supabase tables; mapped TS objects on read | Foreign key safety (`garment_id: null`); network failures caught | ORIGINAL_REQUEST R3, schema.sql |
| F10 | Storage | Resilient Offline / Guest Fallback | Complete functionality without credentials or when disconnected via `localStorage` write-through | Disconnected network, missing credentials, anonymous browsing | Local storage CRUD, client-side size matching, offline feedback queue | QuotaExceeded catches prune old history; zero UI crashes | ORIGINAL_REQUEST R3, Survey 3 |
| F11 | Chrome Ext | Manifest V3 Extension Core | Manifest V3 compliant extension layout in `extension/` with service worker and permissions | Chrome extension loader (`manifest.json`) | Valid V3 extension registration with `activeTab`, `storage` | Zero V2 deprecation warnings; no inline scripts | ORIGINAL_REQUEST R4, Survey 3 |
| F12 | Chrome Ext | E-commerce Content Script | Content script extracting title, brand, image, and sizes for Zara, ASOS, H&M, and generic fallback | Shopping page DOM on `zara.com`, `asos.com`, `hm.com`, or other e-commerce | Extracted `{ title, brand, url, imageUrl, sizes, garmentType }` | Unsupported page returns safe fallback object without crashing | ORIGINAL_REQUEST R4, Survey 3 |
| F13 | Chrome Ext | Extension Popup UI & Matching | Popup displaying extracted product, user profile selector, and size recommendation from API | Tab DOM message, profile selection, "Get My Size" button click | Rendered recommendation card with size, score, confidence, ease | Displays friendly server unreachable message if API down | ORIGINAL_REQUEST R4, Survey 3 |
| F14 | Chrome Ext | Extension Custom Backend Settings | Popup settings tab to configure custom API URL (default `http://localhost:3000`) and test connection | Custom URL string, "Test Connection" button click | Saved `apiUrl` in `chrome.storage`, connection status badge | Invalid URL shows validation warning; 404/refusal displays alert | ORIGINAL_REQUEST R4, Survey 3 |
| F15 | API / Security | Next.js API CORS Headers | Allow extension origin in `next.config.ts` and handle `OPTIONS` preflights on `/api/*` | HTTP `OPTIONS` / `POST` with `Origin: chrome-extension://...` | Status 200 with `Access-Control-Allow-Origin: *`, `Methods`, `Headers` | CORS headers returned even on error responses (400/500) | Survey 3, PROJECT.md |
| F16 | Voice UI | Header Voice Assistant Trigger | Dedicated "Voice Assistant" button with mic icon in top navigation bar (`Header.tsx`) | User click on top navigation button | Calls `onOpenVoiceAssistant()`, opens `VoiceChatModal` | Safely handles undefined prop; responsive hide on small screens | ORIGINAL_REQUEST R5, Survey 2 |
| F17 | Voice UI | Floating Mic Action Button | Quick-access floating mic button in bottom-right corner of main app (`page.tsx`) | User click on floating action button | Sets `isVoiceModalOpen(true)`, opens modal | Fixed positioning above footer; does not overlap content | Survey 2, PROJECT.md |
| F18 | Voice UI | VoiceChatModal UI Mounting & Callbacks | Mount modal in `page.tsx` wired to `onUpdateProfileMeasurements` and `onSetFitPreference` | Voice speech recognition events or guided measurement inputs | Updates `activeProfile` in state/storage, triggers size re-match | Web Speech missing shows manual text fallback prompts | ORIGINAL_REQUEST R5, Survey 2 |

---

## 4. Edge Cases Discovered

| # | Feature | Input | Observed Behavior |
|---|---------|-------|-------------------|
| E01 | F1 | Text input > 100KB with raw HTML | Strips scripts/styles and truncates safely to prevent token exhaustion |
| E02 | F1 | Sizing chart with mixed inches and cm (`"Chest 40 in, Waist 82 cm"`) | Normalizes inches to cm ($40 \times 2.54 = 101.6\text{ cm}$) and keeps cm intact |
| E03 | F1 | Range measurements (`"Chest 96-102 cm"`) | Extracts midpoint ($99.0\text{ cm}$) for sizing engine evaluation |
| E04 | F2 | Corrupted HTML with unclosed `<table>` and mismatched `<td>` tags | Cheerio parses forgivingly; steps down to Tier 3 mock grading without throwing |
| E05 | F2 | 8-second Gemini API timeout via AbortController | Aborts Gemini request cleanly; cascades to Tier 2 Cheerio table scraper |
| E06 | F3 | Empty JSON payload `{}` sent to `POST /api/parse-product` | Returns HTTP 400 `{ error: 'Missing input: url, text, or html must be provided' }` |
| E07 | F4 | Feedback submitted with rating `"somewhat_tight"` (invalid enum) | Returns HTTP 400 Bad Request with allowed values `'too_small' \| 'perfect' \| 'too_large'` |
| E08 | F5 | 50 consecutive `too_small` ratings for same brand | Offset climbs and clamps strictly at $+3.5\text{ cm}$ (no multi-size runaway) |
| E09 | F5 | 50 consecutive `too_large` ratings for same brand | Offset decreases and clamps strictly at $-3.5\text{ cm}$ |
| E10 | F5 | 10 `perfect` ratings combined with 1 `too_small` rating | Damping factor ($1 + 0.5 \times 10 = 6$) reduces offset to $+0.25\text{ cm}$ |
| E11 | F5 | Brand casing differences (`"  zArA  "` vs `"Zara"`) | Case-insensitive and trimmed string matching links feedback correctly |
| E12 | F6 | User body chest exactly at boundary between sizes | Applying $+1.5\text{ cm}$ offset shifts recommendation to larger size cleanly |
| E13 | F6 | Garment with single size `"One Size"` | Matching engine evaluates fit score without altering sizeLabel |
| E14 | F7 | `NEXT_PUBLIC_SUPABASE_URL` set to invalid string `"not-a-url"` | Client constructor catches error, logs warning, returns `null`, app continues |
| E15 | F8 | Sign in with unregistered email address | Displays error message in AuthModal; does not corrupt session state |
| E16 | F9 | User profile with non-UUID legacy ID `"profile-me"` | UUID converter assigns valid RFC4122 UUID before upserting into Postgres |
| E17 | F9 | Search item inserted before garment is persisted | Sets `garment_id: null` to prevent Postgres foreign key constraint violation |
| E18 | F10 | `localStorage` throws `QuotaExceededError` | Catches quota error; automatically evicts oldest search history items |
| E19 | F10 | User runs app in private browsing with `localStorage` disabled | Falls back to in-memory state; recommendation calculations work in memory |
| E20 | F11 | Background service worker goes idle in Manifest V3 | State rehydrates from `chrome.storage.local` upon waking |
| E21 | F12 | Zara product page with sold-out sizes marked with strikethrough | Content script skips sold-out sizes or flags availability in size array |
| E22 | F13 | Backend server at `http://localhost:3000` is offline | Popup UI displays clear diagnostic alert with settings link; no uncaught error |
| E23 | F14 | User enters custom URL with trailing slash (`http://localhost:3000/`) | Trims trailing slash automatically to avoid double slashes in API calls |
| E24 | F15 | `OPTIONS` preflight request with `Origin: chrome-extension://abcdef...` | Returns 200 OK with `Access-Control-Allow-Origin: *` and allowable methods |
| E25 | F18 | User speaks non-numeric value (`"my chest is very big"`) in voice modal | Voice assistant detects absence of number and politely prompts for numeric value |

---

## 5. Concrete Test Case Specifications

### 5.1 Tier 1: Feature Coverage (90 Test Cases: 5 per Feature F1–F18)

#### F1: Gemini AI Size Chart Parser
- **`T1-F01-01` Standard Shirt Table Text Parsing**:
  - *Input*: Plain text table: `"Size S: Chest 92cm, Waist 80cm | Size M: Chest 100cm, Waist 88cm | Size L: Chest 108cm, Waist 96cm"`.
  - *Expected*: Returns `GarmentProduct` with 3 sizes (`S`, `M`, `L`), `chest` and `waist` numeric values in cm, `dataSource: 'ai_extracted'`, `hasPublishedMeasurements: true`.
- **`T1-F01-02` Imperial Inch-to-Cm Conversion**:
  - *Input*: Text with inches: `"Size M: Chest 40 inches, Waist 34 inches, Length 29 in"`.
  - *Expected*: Sizes have `chest: 101.6`, `waist: 86.4`, `length: 73.7` (rounded to 1 decimal place).
- **`T1-F01-03` Messy HTML Snippet Parsing**:
  - *Input*: HTML string `"<div class='size-info'><span>Medium</span><ul><li>Chest: 104 cm</li><li>Sleeve: 65 cm</li></ul></div>"`.
  - *Expected*: Returns `GarmentProduct` with size `Medium`, `chest: 104`, `sleeve: 65`.
- **`T1-F01-04` Bottom Wear Parsing (Jeans/Trousers)**:
  - *Input*: Text: `"Size 32: Waist 82cm, Hip 102cm, Inseam 81cm"`.
  - *Expected*: `garmentType: 'jeans'` or `'trouser'`, size `32` with `waist: 82`, `hip: 102`, `inseam: 81`.
- **`T1-F01-05` Metadata Extraction from Product Context**:
  - *Input*: Text: `"Zara Men's Slim Fit Linen Shirt - Sizing: S 94cm, M 102cm, L 110cm chest"`.
  - *Expected*: `brand: 'Zara'`, `title` contains `"Linen Shirt"`, `garmentType: 'shirt'`, sizes populated.

#### F2: Parser 3-Tier Fallback
- **`T1-F02-01` Missing API Key Fallback to Cheerio**:
  - *Input*: Parse request with HTML table containing sizes, `GEMINI_API_KEY` unset.
  - *Expected*: Cheerio table scraper executes successfully, returns `dataSource: 'scraped'`, `hasPublishedMeasurements: true`.
- **`T1-F02-02` Gemini API 500 / Network Error Fallback**:
  - *Input*: Parse request where Gemini SDK throws API error (`500 Internal Error`), HTML table present.
  - *Expected*: Catches error, invokes Tier 2 Cheerio scraper, returns valid product with `dataSource: 'scraped'`.
- **`T1-F02-03` Gemini Timeout Fallback**:
  - *Input*: Gemini request exceeds timeout (8s), HTML table present.
  - *Expected*: Request aborted cleanly; Cheerio extracts table without process hanging.
- **`T1-F02-04` Cheerio Table Failure Fallback to Mock Grading**:
  - *Input*: Parse request with no Gemini key and HTML containing no tables (e.g. `"<p>No size chart</p>"`).
  - *Expected*: Cascades to Tier 3 standard grading fallback (`generateFallbackSizes`), returns `dataSource: 'cached'`, `hasPublishedMeasurements: false`.
- **`T1-F02-05` Cascade Data Source Tagging Integrity**:
  - *Input*: Three distinct inputs representing Tier 1 (AI), Tier 2 (Scraped), Tier 3 (Mock).
  - *Expected*: Output `dataSource` strictly equals `'ai_extracted'`, `'scraped'`, and `'cached'` respectively.

#### F3: Multi-input Parse Endpoint (`/api/parse-product`)
- **`T1-F03-01` Parse by URL**:
  - *Input*: `POST /api/parse-product` with `{"url": "https://example.com/item/zara-shirt"}`.
  - *Expected*: HTTP 200, `{ success: true, product: { title, brand, availableSizes, ... } }`.
- **`T1-F03-02` Parse by Raw Text**:
  - *Input*: `POST /api/parse-product` with `{"text": "Size S: Chest 90cm\nSize M: Chest 98cm"}`.
  - *Expected*: HTTP 200, `{ success: true, product: { availableSizes: [...] } }`.
- **`T1-F03-03` Parse by HTML Snippet**:
  - *Input*: `POST /api/parse-product` with `{"html": "<table><tr><th>Size</th><th>Chest</th></tr><tr><td>M</td><td>100</td></tr></table>"}`.
  - *Expected*: HTTP 200, `{ success: true, product: { ... } }`.
- **`T1-F03-04` Reject Empty Request Body**:
  - *Input*: `POST /api/parse-product` with `{}`.
  - *Expected*: HTTP 400 Bad Request, `{ error: "Missing input: url, text, or html must be provided" }`.
- **`T1-F03-05` OPTIONS CORS Preflight**:
  - *Input*: `OPTIONS /api/parse-product` with header `Origin: chrome-extension://dummy-id`.
  - *Expected*: HTTP 200 OK with `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Methods: GET, POST, OPTIONS`.

#### F4: Feedback Ingestion with Garment Type
- **`T1-F04-01` Ingest Feedback with `garmentType: 'shirt'`**:
  - *Input*: `POST /api/feedback` with `{ brand: 'Zara', garmentType: 'shirt', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' }`.
  - *Expected*: HTTP 200, returns stored feedback containing `garmentType: 'shirt'`.
- **`T1-F04-02` Ingest Feedback for Bottom Wear (`'jeans'`)**:
  - *Input*: `POST /api/feedback` with `{ brand: "Levi's", garmentType: 'jeans', sizePurchased: '32', recommendedSize: '32', rating: 'too_large' }`.
  - *Expected*: HTTP 200, feedback stored with `garmentType: 'jeans'`.
- **`T1-F04-03` Backward Compatibility for Feedback Without `garmentType`**:
  - *Input*: `POST /api/feedback` without `garmentType` field.
  - *Expected*: HTTP 200, accepted without validation error (garmentType is optional or undefined).
- **`T1-F04-04` Feedback Modal Garment Type Propagation**:
  - *Input*: Render `FeedbackModal` for product with `garmentType: 'jacket'`, user submits rating.
  - *Expected*: `onSubmit` payload includes `garmentType: 'jacket'`.
- **`T1-F04-05` Retrieve Stored Feedback History**:
  - *Input*: Query feedback store after inserting multiple items with different `garmentType`s.
  - *Expected*: All retrieved records retain their respective `garmentType` values.

#### F5: Brand Fit Calibration Math
- **`T1-F05-01` Single `too_small` Offset Calculation**:
  - *Input*: 1 feedback for "Zara" with `rating: 'too_small'`.
  - *Expected*: Offset is $+1.5\text{ cm}$, sampleCount = 1, confidence = 'low'.
- **`T1-F05-02` Single `too_large` Offset Calculation**:
  - *Input*: 1 feedback for "ASOS" with `rating: 'too_large'`.
  - *Expected*: Offset is $-1.5\text{ cm}$, sampleCount = 1, confidence = 'low'.
- **`T1-F05-03` Damped Offset Calculation with `perfect`**:
  - *Input*: 1 `too_small` (+1.5 cm) and 1 `perfect` rating for "Zara".
  - *Expected*: Damping factor reduces net offset toward 0: calculated offset = $+1.0\text{ cm}$.
- **`T1-F05-04` Clamping Upper Bound at $+3.5\text{ cm}$**:
  - *Input*: 5 `too_small` ratings for "Zara".
  - *Expected*: Net raw offset $(5 \times 1.5 = 7.5\text{ cm})$ is clamped strictly to $+3.5\text{ cm}$.
- **`T1-F05-05` Brand Isolation**:
  - *Input*: 3 `too_small` ratings for "Zara"; 0 ratings for "H&M".
  - *Expected*: "Zara" offset is $+3.5\text{ cm}$ (or $>0$); "H&M" offset is exactly $0.0\text{ cm}$ with confidence 'none'.

#### F6: Calibrated Size Matching
- **`T1-F06-01` Positive Offset Shifts Recommendation Upward**:
  - *Input*: User Alex (chest 98 cm), Zara Shirt (M: 106 cm, L: 112 cm), regular fit. Calibration offset = $+1.5\text{ cm}$.
  - *Expected*: Recommended size shifts from `M` (baseline) to `L` (calibrated).
- **`T1-F06-02` Negative Offset Shifts Recommendation Downward**:
  - *Input*: User (waist 84 cm), Jeans (31W: 82.5 cm, 32W: 85 cm), regular fit. Calibration offset = $-1.5\text{ cm}$.
  - *Expected*: Recommended size shifts from `32W` to `31W`.
- **`T1-F06-03` MatchResult Exposes Calibration Offset**:
  - *Input*: Call `matchSize` with `calibrationEaseOffset = 1.5`.
  - *Expected*: Returned `MatchResult.calibrationOffset === 1.5`.
- **`T1-F06-04` Recommendation Explanation Transparency**:
  - *Input*: Run calibrated match with non-zero offset.
  - *Expected*: `MatchResult.explanation` contains calibration notice mentioning the applied ease offset.
- **`T1-F06-05` UI Badge Rendering**:
  - *Input*: Render `RecommendationCard` with `result.calibrationOffset = 1.5`.
  - *Expected*: Badge element with text `"Brand Fit Calibrated: +1.5 cm"` or similar is rendered.

#### F7: Supabase Client & Config
- **`T1-F07-01` Unconfigured Mode Default**:
  - *Input*: Unset `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  - *Expected*: `isSupabaseConfigured()` returns `false`, `supabase` is `null`, zero errors thrown.
- **`T1-F07-02` Valid Config Mode**:
  - *Input*: Set `NEXT_PUBLIC_SUPABASE_URL = "https://mock.supabase.co"` and valid anon key.
  - *Expected*: `isSupabaseConfigured()` returns `true`, `supabase` is initialized object.
- **`T1-F07-03` SSR Import Safety**:
  - *Input*: Import `src/lib/supabase.ts` in Node.js server environment without browser window.
  - *Expected*: Module loads cleanly without reference errors (`window is not defined`).
- **`T1-F07-04` Missing Key Partial Configuration**:
  - *Input*: Set URL but leave key undefined.
  - *Expected*: `isSupabaseConfigured()` returns `false`, gracefully disabling cloud features.
- **`T1-F07-05` Offline Readiness**:
  - *Input*: Configured client attempted while network is offline.
  - *Expected*: Queries catch network errors and return `{ error, data: null }` without unhandled crashes.

#### F8: Supabase Auth State
- **`T1-F08-01` Initial Guest Auth State**:
  - *Input*: Mount `AuthContext` without existing session.
  - *Expected*: `user === null`, `session === null`, `loading === false`.
- **`T1-F08-02` Sign-in Execution**:
  - *Input*: `signIn("user@test.com", "validPass123")` with mock auth response.
  - *Expected*: Calls `supabase.auth.signInWithPassword`, updates `user` and `session` state.
- **`T1-F08-03` Sign-up Execution**:
  - *Input*: `signUp("newuser@test.com", "validPass123")`.
  - *Expected*: Calls `supabase.auth.signUp`, returns user registration state.
- **`T1-F08-04` Sign-out Execution**:
  - *Input*: Call `signOut()` when authenticated.
  - *Expected*: Calls `supabase.auth.signOut`, clears `user` and `session` back to `null`.
- **`T1-F08-05` Header Auth UI State Transitions**:
  - *Input*: Header rendered in guest mode vs authenticated mode.
  - *Expected*: Guest shows "Sign In" button; authenticated shows user avatar/email and "Sign Out".

#### F9: Supabase Cloud Database Sync
- **`T1-F09-01` Profile Schema Mapping (camelCase to snake_case)**:
  - *Input*: `saveCloudProfile("user-1", { avatarColor: "from-blue-600", defaultFitPreference: "slim", ... })`.
  - *Expected*: Upsert payload has `avatar_color: "from-blue-600"`, `default_fit_preference: "slim"`.
- **`T1-F09-02` UUID Sanitation for String IDs**:
  - *Input*: Profile with legacy ID `"profile-me"`.
  - *Expected*: Transformed to a valid RFC4122 UUID before insertion into Postgres `profiles` table.
- **`T1-F09-03` Foreign Key Nullification on Unsaved Garment**:
  - *Input*: `saveCloudSearch("user-1", searchItem)` where `garmentId` is not in database.
  - *Expected*: Inserts row with `garment_id: null` to avoid foreign key violation.
- **`T1-F09-04` Feedback Table Persistence**:
  - *Input*: `saveCloudFeedback(feedbackItem)`.
  - *Expected*: Inserts row into `public.feedback` with `brand`, `garment_type`, `rating`, `size_purchased`.
- **`T1-F09-05` Fetch and Reverse Map Cloud Profiles**:
  - *Input*: DB row `{ id: "uuid", avatar_color: "color", default_fit_preference: "regular", measurements: {} }`.
  - *Expected*: Returned object has `avatarColor: "color"`, `defaultFitPreference: "regular"`.

#### F10: Resilient Offline / Guest Fallback
- **`T1-F10-01` Guest Profile Persistence in localStorage**:
  - *Input*: Create and edit user profile when Supabase is unconfigured.
  - *Expected*: Data saved to `trialroom_profiles_v1` in `localStorage`; available on page reload.
- **`T1-F10-02` Offline Search History Storage**:
  - *Input*: Perform size match in guest/offline mode.
  - *Expected*: Appends result to `trialroom_search_history_v1` in `localStorage`.
- **`T1-F10-03` Offline Feedback Storage**:
  - *Input*: Submit fit feedback when disconnected.
  - *Expected*: Appends feedback to `trialroom_fit_feedback_v1` in `localStorage`.
- **`T1-F10-04` 100% Offline Matching Capability**:
  - *Input*: Execute `matchSize` with network disabled.
  - *Expected*: Size recommendation, score, and ease breakdown compute fully in JavaScript with 0 network calls.
- **`T1-F10-05` Cloud Sync on Subsequent Login**:
  - *Input*: User has 2 local profiles; signs in to Supabase.
  - *Expected*: Local profiles sync/upload to Supabase cloud account without data loss.

#### F11: Manifest V3 Extension Core
- **`T1-F11-01` Manifest Version Declaration**:
  - *Input*: Inspect `extension/manifest.json`.
  - *Expected*: `"manifest_version": 3`.
- **`T1-F11-02` Mandatory Permissions**:
  - *Input*: Inspect `permissions` array in `manifest.json`.
  - *Expected*: Contains `"activeTab"` and `"storage"`.
- **`T1-F11-03` Host Permissions**:
  - *Input*: Inspect `host_permissions` in `manifest.json`.
  - *Expected*: Contains `"http://localhost:3000/*"`, `"*://*.zara.com/*"`, `"*://*.asos.com/*"`, `"*://*.hm.com/*"`.
- **`T1-F11-04` Service Worker Registration**:
  - *Input*: Inspect `background` object in `manifest.json`.
  - *Expected*: `"service_worker": "scripts/background.js"` (no legacy `scripts` array).
- **`T1-F11-05` Action Popup and Icons**:
  - *Input*: Inspect `action` and `icons` in `manifest.json`.
  - *Expected*: `"default_popup": "popup/popup.html"` and icons (16, 48, 128) properly mapped.

#### F12: E-commerce Content Script
- **`T1-F12-01` Zara Product Extraction**:
  - *Input*: Run content script on simulated Zara PDP with `h1.product-detail-view__name` and size buttons.
  - *Expected*: Returns `{ brand: "Zara", title: "...", sizes: ["S", "M", "L", "XL"], garmentType: "..." }`.
- **`T1-F12-02` ASOS Product Extraction**:
  - *Input*: Run content script on simulated ASOS PDP with `h1[data-testid="product-title"]` and variant select options.
  - *Expected*: Returns `{ brand: "ASOS", title: "...", sizes: ["US 4", "US 6", "US 8"] }`.
- **`T1-F12-03` H&M Product Extraction**:
  - *Input*: Run content script on simulated H&M PDP with `h1.product-item-headline` and picker buttons.
  - *Expected*: Returns `{ brand: "H&M", title: "...", sizes: ["XS", "S", "M", "L"] }`.
- **`T1-F12-04` Generic E-commerce Fallback Extraction**:
  - *Input*: Run content script on generic store reading OpenGraph meta tags and standard size buttons.
  - *Expected*: Returns extracted title from `og:title`, brand from `og:site_name`, and parsed sizes.
- **`T1-F12-05` Extension Message Listener**:
  - *Input*: Send `{ action: "EXTRACT_PRODUCT" }` to content script.
  - *Expected*: Content script sends response containing extracted product payload.

#### F13: Extension Popup UI & Matching
- **`T1-F13-01` Extracted Product Display in Popup**:
  - *Input*: Popup loads with product data from active tab.
  - *Expected*: Displays product title, brand badge, and list of available sizes.
- **`T1-F13-02` Profile Selection & Measurement Input**:
  - *Input*: User selects active profile (or enters chest/waist) in popup UI.
  - *Expected*: Measurements bind to active state ready for matching.
- **`T1-F13-03` Recommendation Query Execution**:
  - *Input*: Click "Get Recommended Size" button in popup.
  - *Expected*: Sends `POST` to `${apiUrl}/api/match` and receives match result.
- **`T1-F13-04` Size Recommendation Card Rendering**:
  - *Input*: Popup receives match result: `{ recommendedSize: "M", fitScore: 88, confidence: "High" }`.
  - *Expected*: Popup displays recommended size "M", fit score 88%, and High confidence badge.
- **`T1-F13-05` Fit Preference Switcher in Popup**:
  - *Input*: User toggles fit preference to "Slim" in popup.
  - *Expected*: Re-sends match request with `fitPreference: 'slim'` and updates recommendation.

#### F14: Extension Custom Backend Settings
- **`T1-F14-01` Default Backend API URL**:
  - *Input*: Initial launch of extension popup settings.
  - *Expected*: API URL input displays `http://localhost:3000`.
- **`T1-F14-02` Custom API URL Persistence**:
  - *Input*: User inputs `http://127.0.0.1:3000` and clicks Save.
  - *Expected*: Persists to `chrome.storage.local` / `sync`; reloads with new URL.
- **`T1-F14-03` Test Connection Ping**:
  - *Input*: Click "Test Connection" with running backend server.
  - *Expected*: Sends ping to `${apiUrl}/api/parse-product` or `/api/feedback`.
- **`T1-F14-04` Connection Success State**:
  - *Input*: Backend responds to ping with 200 OK.
  - *Expected*: Green status indicator with text `"Connected successfully"`.
- **`T1-F14-05` Connection Failure State**:
  - *Input*: Backend is offline or invalid host entered.
  - *Expected*: Red warning indicator with text `"Unable to connect to trialRoom server"`.

#### F15: Next.js API CORS Headers
- **`T1-F15-01` OPTIONS Preflight on `/api/match`**:
  - *Input*: `OPTIONS` request to `/api/match` with `Origin: chrome-extension://test`.
  - *Expected*: Status 200, `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`.
- **`T1-F15-02` OPTIONS Preflight on `/api/parse-product`**:
  - *Input*: `OPTIONS` request to `/api/parse-product`.
  - *Expected*: Status 200 with matching CORS allow headers.
- **`T1-F15-03` POST `/api/match` with Extension Origin**:
  - *Input*: `POST` to `/api/match` with header `Origin: chrome-extension://...`.
  - *Expected*: Response contains header `Access-Control-Allow-Origin: *`.
- **`T1-F15-04` POST `/api/parse-product` with Extension Origin**:
  - *Input*: `POST` to `/api/parse-product` with header `Origin: chrome-extension://...`.
  - *Expected*: Response contains header `Access-Control-Allow-Origin: *`.
- **`T1-F15-05` CORS Headers in `next.config.ts`**:
  - *Input*: Inspect `next.config.ts` headers definition.
  - *Expected*: Defines headers rule matching `/api/:path*` with `Access-Control-Allow-Origin: *`.

#### F16: Header Voice Assistant Trigger
- **`T1-F16-01` Voice Assistant Button Presence**:
  - *Input*: Render `Header.tsx`.
  - *Expected*: Button with text "Voice Assistant" is present in DOM.
- **`T1-F16-02` Mic Icon Rendering**:
  - *Input*: Inspect Header Voice Assistant button children.
  - *Expected*: Contains Lucide `Mic` SVG icon.
- **`T1-F16-03` Click Event Callback Trigger**:
  - *Input*: Click Header Voice Assistant button.
  - *Expected*: Calls `onOpenVoiceAssistant` prop callback.
- **`T1-F16-04` Responsive Visibility**:
  - *Input*: Render at desktop (1024px) vs mobile (400px) viewport.
  - *Expected*: Icon remains visible across all viewports; text adapts responsively.
- **`T1-F16-05` Tooltip and Accessibility**:
  - *Input*: Inspect button attributes.
  - *Expected*: Contains `title="Hands-free Voice Fit Assistant"` or accessible `aria-label`.

#### F17: Floating Mic Action Button
- **`T1-F17-01` Fixed Position Anchoring**:
  - *Input*: Inspect floating mic button element in `src/app/page.tsx`.
  - *Expected*: Styled with `fixed bottom-6 right-6` and `z-40` (or higher).
- **`T1-F17-02` Click Opens Voice Modal**:
  - *Input*: Click floating mic button.
  - *Expected*: Updates state `isVoiceModalOpen` to `true`.
- **`T1-F17-03` Visual Styling and Icon**:
  - *Input*: Inspect floating action button DOM.
  - *Expected*: Circular button with gradient styling and white `Mic` icon.
- **`T1-F17-04` Persistent Viewport Availability**:
  - *Input*: Scroll down main page through long size chart.
  - *Expected*: Floating mic remains fixed in viewport, accessible at all scroll offsets.
- **`T1-F17-05` Keyboard Accessibility**:
  - *Input*: Focus floating mic button via Tab and press Enter.
  - *Expected*: Triggers click and opens VoiceChatModal.

#### F18: VoiceChatModal UI Mounting & Callbacks
- **`T1-F18-01` Modal Mounting Controlled by State**:
  - *Input*: Set `isVoiceModalOpen = true` in `page.tsx`.
  - *Expected*: `VoiceChatModal` renders in DOM with backdrop and active dialog.
- **`T1-F18-02` Modal Close Callback**:
  - *Input*: Click modal close (X) button or backdrop.
  - *Expected*: Calls `onClose()`, sets `isVoiceModalOpen` to `false`.
- **`T1-F18-03` Measurement Update Callback Wiring**:
  - *Input*: Modal fires `onUpdateProfileMeasurements({ chest: 102, waist: 86 })`.
  - *Expected*: Updates `activeProfile.measurements` in `page.tsx` state and persists to storage.
- **`T1-F18-04` Fit Preference Update Callback Wiring**:
  - *Input*: Modal fires `onSetFitPreference('slim')`.
  - *Expected*: Updates `activeProfile.defaultFitPreference` and triggers size re-match.
- **`T1-F18-05` Conversational Context Passing**:
  - *Input*: Mount modal while a product and match result are active on page.
  - *Expected*: Modal receives `currentProduct` and `currentResult` props, enabling "Why this size?" queries.

---

### 5.2 Tier 2: Boundary & Corner Cases (90 Test Cases: 5 per Feature F1–F18)

#### F1: Gemini AI Size Chart Parser
- **`T2-F01-01` Oversized Payload Protection**:
  - *Input*: Raw text > 150KB (e.g. bloated HTML dump).
  - *Expected*: Sanitizer truncates input or extracts candidate table before SDK call; no memory leak or crash.
- **`T2-F01-02` Empty / Whitespace Input**:
  - *Input*: `text: "   \n\t   "`.
  - *Expected*: Immediate validation check prevents API call; steps down to fallback cleanly.
- **`T2-F01-03` Mixed Imperial and Metric Measurements**:
  - *Input*: `"Chest: 38 inches, Waist: 80 cm, Sleeve: 33 in"`.
  - *Expected*: Accurately converts inches ($38 \to 96.5$, $33 \to 83.8$) while preserving cm ($80 \to 80.0$).
- **`T2-F01-04` Circumference Range Sizing**:
  - *Input*: `"Size M: Chest 96 - 104 cm, Waist 82 - 88 cm"`.
  - *Expected*: Extracts midpoints (`chest: 100`, `waist: 85`) or returns valid numeric bounds.
- **`T2-F01-05` Irrelevant Non-Sizing Text**:
  - *Input*: Blog article or recipe text with zero garment measurements.
  - *Expected*: Parser identifies lack of sizing specs and cascades cleanly to Tier 3 mock grading without throwing.

#### F2: Parser 3-Tier Fallback
- **`T2-F02-01` Malformed Gemini Model JSON**:
  - *Input*: Gemini model returns non-JSON string or truncated JSON syntax error.
  - *Expected*: Catches JSON parse error; immediately steps down to Tier 2 Cheerio scraper.
- **`T2-F02-02` Corrupt HTML Table Hierarchy**:
  - *Input*: HTML with mismatched tags `<table><tr><td>Chest<th>M<tr><td>100</table>`.
  - *Expected*: Cheerio parses robustly without throw; if unrecoverable, cascades to Tier 3 mock grading.
- **`T2-F02-03` AbortController Timeout Cancellation**:
  - *Input*: Network hang simulated during Gemini fetch call.
  - *Expected*: AbortController aborts after timeout threshold (8s); execution proceeds to fallback.
- **`T2-F02-04` HTTP 403 / 404 URL Fetch Failure**:
  - *Input*: URL that returns 403 Forbidden (anti-bot) or 404 Not Found.
  - *Expected*: Scraper catches HTTP error; generates synthetic product with mock grading sizes without 500 crash.
- **`T2-F02-05` Completely Empty HTML Snippet**:
  - *Input*: `html: ""`.
  - *Expected*: Cascades through Tier 2 to Tier 3 mock grading; returns valid `GarmentProduct` with `dataSource: 'cached'`.

#### F3: Multi-input Parse Endpoint (`/api/parse-product`)
- **`T2-F03-01` Malformed JSON Body**:
  - *Input*: `POST /api/parse-product` with malformed raw body `{"url": "http...` (unclosed brace).
  - *Expected*: Returns HTTP 400 Bad Request with `{ error: "Invalid JSON in request body" }`.
- **`T2-F03-02` Conflicting Multi-Input Payload**:
  - *Input*: `POST` containing both `url` and `text` (e.g. extension sending extracted text + page URL).
  - *Expected*: Prioritizes direct `text`/`html` extraction or parses appropriately without crashing.
- **`T2-F03-03` Gigantic Payload Rejection**:
  - *Input*: `POST` with 10MB HTML string.
  - *Expected*: Body parser enforces size limit or truncates safely; returns 413 or handled error.
- **`T2-F03-04` Unsupported HTTP Method**:
  - *Input*: `DELETE /api/parse-product` or `PUT /api/parse-product`.
  - *Expected*: Returns HTTP 405 Method Not Allowed or clean 400 error.
- **`T2-F03-05` Malformed URL String**:
  - *Input*: `POST` with `{"url": "htp:/invalid..url"}`.
  - *Expected*: Catches URL parsing exception; returns clean 400 error or fallback product.

#### F4: Feedback Ingestion with Garment Type
- **`T2-F04-01` Invalid Rating Value**:
  - *Input*: `POST /api/feedback` with `rating: "medium_tight"`.
  - *Expected*: Returns HTTP 400 Bad Request rejecting invalid rating enum.
- **`T2-F04-02` Empty Brand String**:
  - *Input*: `POST /api/feedback` with `brand: ""`.
  - *Expected*: Returns HTTP 400 Bad Request requiring brand identifier.
- **`T2-F04-03` Extremely Long User Notes**:
  - *Input*: `FitFeedback` with 2,000-character user note.
  - *Expected*: Stores note without string truncation crash; persists cleanly.
- **`T2-F04-04` Non-existent Search ID**:
  - *Input*: Feedback submitted with `searchId: "non-existent-search-123"`.
  - *Expected*: Accepted; sets `search_id: null` in cloud sync without foreign key crash.
- **`T2-F04-05` Rapid Duplicate Submissions**:
  - *Input*: User double-clicks submit feedback (2 identical requests in 10ms).
  - *Expected*: Handled idempotently; calibration offset updates stably without double-counting.

#### F5: Brand Fit Calibration Math
- **`T2-F05-01` Clamping at Extreme Positive Upper Bound**:
  - *Input*: 100 `too_small` ratings for "Brand X".
  - *Expected*: Computed offset is strictly clamped at $+3.5\text{ cm}$.
- **`T2-F05-02` Clamping at Extreme Negative Lower Bound**:
  - *Input*: 100 `too_large` ratings for "Brand Y".
  - *Expected*: Computed offset is strictly clamped at $-3.5\text{ cm}$.
- **`T2-F05-03` Perfect Feedback High Damping**:
  - *Input*: 20 `perfect` ratings and 1 `too_small` rating.
  - *Expected*: Offset is dampened to $< +0.2\text{ cm}$, preventing single outliers from skewing stable brands.
- **`T2-F05-04` Equal Balanced Opposing Ratings**:
  - *Input*: 5 `too_small` and 5 `too_large` ratings.
  - *Expected*: Net offset cancels out to exactly $0.0\text{ cm}$.
- **`T2-F05-05` Brand String Normalization**:
  - *Input*: Feedbacks with `"  ZARA  "`, `"zara"`, and `"Zara"`.
  - *Expected*: All group under the same brand key; offset calculation is unified.

#### F6: Calibrated Size Matching
- **`T2-F06-01` Boundary Threshold Size Shift**:
  - *Input*: User body ease is at $7.9\text{ cm}$ (just below regular target $[8, 14]$). Apply $+0.5\text{ cm}$ offset.
  - *Expected*: Calibrated target shifts to $[8.5, 14.5]$, tipping recommendation to the next size up.
- **`T2-F06-02` Maximum Clamped Offset (+3.5 cm) Recommendation Stability**:
  - *Input*: Run size match with $+3.5\text{ cm}$ offset on standard 3-size chart (S, M, L).
  - *Expected*: Recommendation shifts at most 1 size grade; never jumps to an undefined size.
- **`T2-F06-03` Single-Size ("One Size") Garment**:
  - *Input*: Garment with only `"OS"` or `"One Size"` available, calibration offset $+2.0\text{ cm}$.
  - *Expected*: Recommended size remains `"One Size"`; fit score adjusts based on calibrated ease.
- **`T2-F06-04` Missing Dimension in User Profile**:
  - *Input*: User profile has `chest: 96` but `waist: undefined`; garment is a shirt.
  - *Expected*: Calibrated matching evaluates chest; skips waist without `NaN` or unhandled error.
- **`T2-F06-05` Non-Circumference Dimension Immunity**:
  - *Input*: Apply $+2.0\text{ cm}$ calibration offset to a shirt.
  - *Expected*: Offset adjusts circumference targets (`chest`, `waist`); sleeve and shoulder targets remain unaffected.

#### F7: Supabase Client & Config
- **`T2-F07-01` Invalid Protocol in Supabase URL**:
  - *Input*: `NEXT_PUBLIC_SUPABASE_URL = "ftp://invalid-url"`.
  - *Expected*: Client initialization catches URL error; returns `null`; app functions in offline mode.
- **`T2-F07-02` Whitespace-only Config Strings**:
  - *Input*: `NEXT_PUBLIC_SUPABASE_URL = "   "`.
  - *Expected*: Treated as unconfigured (`isSupabaseConfigured() === false`).
- **`T2-F07-03` Singleton Re-use**:
  - *Input*: Call `getSupabaseClient()` 50 times in rapid succession.
  - *Expected*: Returns the exact same client instance without re-instantiating connections.
- **`T2-F07-04` Network Offline During Configured Query**:
  - *Input*: Supabase is configured but device has no internet connection.
  - *Expected*: Query catches fetch failure; falls back to local storage without throwing unhandled rejection.
- **`T2-F07-05` Mid-Session Disconnect**:
  - *Input*: Network drops during active user session.
  - *Expected*: Auth state provider retains cached user info; subsequent reads use local cache.

#### F8: Supabase Auth State
- **`T2-F08-01` Invalid Email Syntax in Sign-In**:
  - *Input*: `signIn("not-an-email", "password123")`.
  - *Expected*: Rejects with validation error without sending unhandled network request.
- **`T2-F08-02` Incorrect Password Handling**:
  - *Input*: `signIn("user@test.com", "wrong-password")`.
  - *Expected*: Displays `"Invalid login credentials"` in AuthModal UI; loading spinner stops.
- **`T2-F08-03` Double-Click Form Submission**:
  - *Input*: User clicks Submit twice within 50ms.
  - *Expected*: Button is disabled during loading; prevents duplicate auth calls.
- **`T2-F08-04` Redundant Sign-Out Call**:
  - *Input*: Call `signOut()` when already logged out.
  - *Expected*: No-op; resolves cleanly without errors.
- **`T2-F08-05` Corrupted Local Session Token**:
  - *Input*: Local storage auth token contains corrupted string.
  - *Expected*: Auth listener catches error, clears token, falls back cleanly to guest mode.

#### F9: Supabase Cloud Database Sync
- **`T2-F09-01` Non-UUID Profile ID Sanitization**:
  - *Input*: Upsert profile with `id = "profile-partner"`.
  - *Expected*: Generates and persists valid UUID string (e.g. `"550e8400-e29b-41d4-a716-446655440000"`).
- **`T2-F09-02` Nullable Foreign Keys on Search Insert**:
  - *Input*: Search record has `profileId: "uuid-1"`, but `garmentId: undefined`.
  - *Expected*: Inserts row with `garment_id = null`; avoids Postgres FK error.
- **`T2-F09-03` Malformed Measurements JSONB**:
  - *Input*: Profile measurements contain `NaN` or circular references.
  - *Expected*: Sanitizes measurements object before JSON serialization; prevents DB write error.
- **`T2-F09-04` Supabase 503 Service Unavailable**:
  - *Input*: Supabase returns HTTP 503 during cloud sync.
  - *Expected*: Catches error, logs warning, saves to `localStorage` write-through buffer.
- **`T2-F09-05` High-Frequency Concurrent Upserts**:
  - *Input*: Rapidly update profile measurements 5 times in 200ms.
  - *Expected*: Handles concurrent updates with proper async resolution without corrupted state.

#### F10: Resilient Offline / Guest Fallback
- **`T2-F10-01` LocalStorage Quota Exceeded**:
  - *Input*: Browser throws `QuotaExceededError` when adding search history.
  - *Expected*: Catches quota exception, purges oldest 20 search records, successfully saves newest item.
- **`T2-F10-02` Private Browsing Storage Restriction**:
  - *Input*: `localStorage` access throws SecurityError (blocked cookies/storage).
  - *Expected*: Falls back to in-memory dictionary storage; user can continue trialRoom session.
- **`T2-F10-03` Corrupted JSON in LocalStorage Key**:
  - *Input*: User's `trialroom_profiles_v1` key contains malformed string `"{bad-json"`.
  - *Expected*: Safe JSON parse catches error, resets to `DEFAULT_PROFILES`, logs warning without crashing UI.
- **`T2-F10-04` Offline Profile Switch**:
  - *Input*: Switch active profile from "Me" to "Partner" while offline.
  - *Expected*: Immediately updates active profile ID in storage and re-renders UI.
- **`T2-F10-05` Offline Size Preference Toggle**:
  - *Input*: Toggle fit preference ('loose') while offline.
  - *Expected*: Re-computes size match locally in < 5ms without network latency.

#### F11: Manifest V3 Extension Core
- **`T1-F11-01` Prohibition of Deprecated Manifest V2 Keys**:
  - *Input*: Validate `extension/manifest.json`.
  - *Expected*: Contains zero instances of `manifest_version: 2`, `browser_action`, or `background.scripts`.
- **`T2-F11-02` Broad Subdomain Pattern Matching**:
  - *Input*: Match pattern against international domains: `https://www.zara.com/us/en/`, `https://www.asos.com/pl/`.
  - *Expected*: `*://*.zara.com/*` and `*://*.asos.com/*` match successfully.
- **`T2-F11-03` Background Service Worker Rehydration**:
  - *Input*: Service worker terminates after inactivity; wakes on new message.
  - *Expected*: Re-reads custom API URL from `chrome.storage.local` without losing user configuration.
- **`T2-F11-04` Popup Opened on Unsupported Domain**:
  - *Input*: User opens extension popup on `chrome://extensions` or `https://google.com`.
  - *Expected*: Displays "Navigate to a product page on Zara, ASOS, H&M, or supported store" without crashing.
- **`T2-F11-05` Extension Icons File Integrity**:
  - *Input*: Verify files `extension/icons/icon16.png`, `icon48.png`, `icon128.png`.
  - *Expected*: Files exist, are valid PNG format, and have correct pixel dimensions.

#### F12: E-commerce Content Script
- **`T2-F12-01` Out-of-Stock Size Attributes**:
  - *Input*: Product page with size "S" disabled (`disabled`, `aria-disabled="true"`, or `class="out-of-stock"`).
  - *Expected*: Content script flags size as out of stock or filters it appropriately.
- **`T2-F12-02` SPA Client-Side Hydration Delay**:
  - *Input*: Size buttons render 500ms after initial DOM load (React/Vue SPA).
  - *Expected*: Content script uses MutationObserver or retry interval to capture rendered sizes.
- **`T2-F12-03` Missing Product Title Fallback**:
  - *Input*: E-commerce page missing `h1` title element.
  - *Expected*: Falls back to `document.title` or OpenGraph `og:title` without throwing exception.
- **`T2-F12-04` Completely Unsupported Website**:
  - *Input*: Injected into Wikipedia or news website.
  - *Expected*: Generic extractor returns `{ isProduct: false }` or null; no errors thrown.
- **`T2-F12-05` Corrupted Sizing Labels**:
  - *Input*: Size selector contains weird text (`"Select your size"`, `"Size guide"`).
  - *Expected*: Filters out non-size header labels; retains valid sizes (`S`, `M`, `L`, `32`).

#### F13: Extension Popup UI & Matching
- **`T2-F13-01` Zero Configured Measurements Prompt**:
  - *Input*: Popup loaded with empty body measurements (all 0).
  - *Expected*: Shows gentle prompt: `"Please enter your body measurements or select a profile to find your fit."`.
- **`T2-F13-02` Backend Server Unreachable Error**:
  - *Input*: Backend server offline when "Get My Size" is clicked.
  - *Expected*: Shows user-friendly alert with "Retry" button and link to Settings tab.
- **`T2-F13-03` Large Number of Sizes (20+ Variants)**:
  - *Input*: Jeans with 24 waist/inseam combinations (`28x30` through `38x34`).
  - *Expected*: Popup UI renders scrollable container without breaking popup window dimensions.
- **`T2-F13-04` Button Debouncing Under Rapid Clicks**:
  - *Input*: Rapidly click "Get Recommended Size" 10 times in 1 second.
  - *Expected*: Sends exactly 1 in-flight API request; button is disabled with spinner during request.
- **`T2-F13-05` Low Fit Score Styling Boundary**:
  - *Input*: Match result with fit score 25% ("Too Tight").
  - *Expected*: Renders warning badge with appropriate alert color (amber/red) and snug explanation.

#### F14: Extension Custom Backend Settings
- **`T2-F14-01` Trailing Slash Auto-Trimming**:
  - *Input*: User enters `http://localhost:3000/`.
  - *Expected*: Automatically trims trailing slash to `http://localhost:3000` before saving.
- **`T2-F14-02` Protocol Auto-Prefixing**:
  - *Input*: User enters `localhost:3000` (missing `http://`).
  - *Expected*: Automatically prepends `http://` or validates with helpful suggestion.
- **`T2-F14-03` Reset to Defaults Action**:
  - *Input*: User clicks "Reset to Default" button.
  - *Expected*: Reverts API URL to `http://localhost:3000` and saves to storage.
- **`T2-F14-04` Ping Request Timeout**:
  - *Input*: Configured URL points to non-responsive IP (`http://10.255.255.1:3000`).
  - *Expected*: Ping times out after 5s; displays error without freezing popup UI.
- **`T2-F14-05` HTTPS Backend Support**:
  - *Input*: User enters `https://trialroom.ai`.
  - *Expected*: Validates as secure URL; persists cleanly.

#### F15: Next.js API CORS Headers
- **`T2-F15-01` Custom Request Headers in CORS Preflight**:
  - *Input*: `OPTIONS` request with `Access-Control-Request-Headers: Authorization, X-Extension-Version`.
  - *Expected*: Status 200 with `Access-Control-Allow-Headers: Content-Type, Authorization, *`.
- **`T2-F15-02` Same-Origin Request Without Origin Header**:
  - *Input*: `POST /api/match` sent without `Origin` header (standard browser navigation / curl).
  - *Expected*: Handles request normally; returns 200 OK.
- **`T2-F15-03` CORS Headers on 400 Bad Request Response**:
  - *Input*: Invalid payload sent from `chrome-extension://...`.
  - *Expected*: Response status 400 still includes `Access-Control-Allow-Origin: *`.
- **`T2-F15-04` Preflight Cache Header (`Max-Age`)**:
  - *Input*: Inspect `OPTIONS` response headers.
  - *Expected*: Includes `Access-Control-Max-Age: 86400` (or similar) to cache preflight decisions.
- **`T2-F15-05` Wildcard vs Explicit Origin Echo**:
  - *Input*: `POST` with `Origin: chrome-extension://abcdefghijklmnopqrstuvwxyz`.
  - *Expected*: Allowed by `Access-Control-Allow-Origin: *` without browser CORS block.

#### F16: Header Voice Assistant Trigger
- **`T2-F16-01` Rapid Double Click Protection**:
  - *Input*: Click Header Voice Assistant button 3 times in 100ms.
  - *Expected*: Opens single `VoiceChatModal` instance without duplicate backdrops or memory leaks.
- **`T2-F16-02` Keyboard Tab Order & Activation**:
  - *Input*: Navigate Header with Tab key, activate with Space/Enter.
  - *Expected*: Receives focus ring; opens modal on keystroke.
- **`T2-F16-03` Ultra-Narrow Viewport (320px)**:
  - *Input*: Viewport width 320px.
  - *Expected*: Button text is hidden while icon remains clickable; Header does not overflow horizontally.
- **`T2-F16-04` Active State Indicator**:
  - *Input*: `isVoiceModalOpen === true`.
  - *Expected*: Header button shows active styling (highlighted background).
- **`T2-F16-05` Dark Theme Contrast**:
  - *Input*: App in dark mode (`dark` class on html/body).
  - *Expected*: Button maintains WCAG AA contrast ratio against dark header background.

#### F17: Floating Mic Action Button
- **`T2-F17-01` Mobile Footer Overlap Avoidance**:
  - *Input*: Scroll to very bottom of page on mobile.
  - *Expected*: Floating button remains above footer text with adequate clearance.
- **`T2-F17-02` Mobile Keyboard Viewport Resizing**:
  - *Input*: Soft keyboard opens on mobile.
  - *Expected*: Floating button does not obscure active input fields.
- **`T2-F17-03` Accessible Touch Target Dimensions**:
  - *Input*: Measure bounding box of floating action button.
  - *Expected*: At least 48x48px (e.g. `h-14 w-14` = 56x56px), meeting accessibility guidelines.
- **`T2-F17-04` Animation Suppression During Modal Active**:
  - *Input*: `VoiceChatModal` is currently open.
  - *Expected*: Floating button pulse animation is suppressed.
- **`T2-F17-05` Print Stylesheet Exclusion**:
  - *Input*: User invokes browser print dialog (`@media print`).
  - *Expected*: Floating mic button is hidden (`print:hidden`).

#### F18: VoiceChatModal UI Mounting & Callbacks
- **`T2-F18-01` Spoken Decimals Parsing**:
  - *Input*: Spoken utterance: `"my chest is ninety-eight point five centimeters"`.
  - *Expected*: Correctly parses to `chest: 98.5`.
- **`T2-F18-02` Spoken Inches Parsing & Conversion**:
  - *Input*: Spoken utterance: `"my waist is thirty-two inches"`.
  - *Expected*: Converts to cm ($32 \times 2.54 = 81.3\text{ cm}$) and updates active profile.
- **`T2-F18-03` Physiological Boundary Validation**:
  - *Input*: Spoken utterance: `"my chest is five hundred centimeters"`.
  - *Expected*: Detects out-of-range value (> 200 cm); prompts user to repeat without updating profile.
- **`T2-F18-04` Multi-Step Guided Measuring Completion**:
  - *Input*: User completes Chest, Waist, Hip, Shoulder, Inseam guided flow in modal.
  - *Expected*: All 5 dimensions batch-update into `activeProfile` and trigger updated recommendation.
- **`T2-F18-05` Cleanup on Unmount / Abrupt Close**:
  - *Input*: User closes modal while speech recognition / synthesis is actively speaking.
  - *Expected*: `recognition.abort()` and `speechSynthesis.cancel()` invoked; zero memory leaks or dangling audio.

---

## 6. Caveats

1. **Live Gemini API & Supabase Credentials in Local Development**:
   - In environments without active `GEMINI_API_KEY` or `NEXT_PUBLIC_SUPABASE_URL`, automated tests must execute against mock suites and verify that graceful fallbacks (Cheerio parser, standard mock grading, and `localStorage` persistence) execute with 100% fidelity.
2. **Web Speech API Availability in Headless / Automated Environments**:
   - Automated CLI tests (e.g. `tsx` test runners) do not possess a native Web Speech engine. Test suites for F16–F18 must verify the component mounting, DOM triggers, prop passing, and verbal parsing helper algorithms (`parseNumberFromText`, measurement state machine) in Node/TypeScript.
3. **Chrome Extension Execution in Headless Test Harness**:
   - Full browser extension lifecycle testing requires Chrome Extension APIs (`chrome.runtime`, `chrome.storage`, `chrome.tabs`). The test harness must provide standard mock shims for `chrome.*` to validate content script extraction and popup communication without needing an interactive browser session.

---

## 7. Conclusion

1. **Full Feature Mapping Complete**: Every feature from F1 through F18 has been thoroughly mapped to precise input/output parameters, functional behaviors, and error modes.
2. **180 Concrete Test Cases Formulated**:
   - **Tier 1 (Feature Coverage)**: Exactly 90 test cases (5 tests $\times$ 18 features), covering nominal operations.
   - **Tier 2 (Boundary & Corner Cases)**: Exactly 90 test cases (5 tests $\times$ 18 features), covering extreme measurements, timeouts, missing keys, offline states, and schema boundaries.
3. **Test Track Ready for Implementation**: The specifications defined in this report provide complete, unambiguous contracts for the test authors (`worker_e2e_*`) and the test runner infrastructure.

---

## 8. Verification Method

To independently verify this specification and its underlying contracts:
1. **Type & Interface Inspection**:
   ```powershell
   npx tsc --noEmit
   ```
   Ensures all data contracts (`GarmentProduct`, `GarmentSize`, `MatchResult`, `FitFeedback`, `UserProfile`) compile cleanly.
2. **Matching Engine Verification**:
   ```powershell
   npm run test:engine
   ```
   Verifies that baseline matching calculations adhere to the dimensional ease intervals detailed in Section 1.2 and 1.3.
3. **File Layout Verification**:
   Inspect the project tree to verify ownership and implementation paths:
   ```powershell
   Get-ChildItem -Path src/lib, src/components, src/app/api, extension
   ```
4. **Invalidation Conditions**:
   - If any feature from F1 to F18 has fewer than 5 Tier 1 or 5 Tier 2 test specifications, this handoff is invalid.
   - If measurement units are specified in anything other than centimeters (`cm`), this handoff is invalid.
   - If calibration offsets are allowed to exceed $[-3.5, +3.5]\text{ cm}$, this handoff is invalid.
