# Technical Survey Report: Supabase Cloud Sync & Auth (R3) and Chrome Browser Extension (R4)

**State Folder**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_survey_3\`  
**Date**: 2026-11-11  
**Author**: Explorer 3 (Survey Phase)  

---

## 1. Observation

### 1.1 Existing Codebase & Supabase Findings
1. **Dependency Analysis (`package.json`)**:
   - `package.json` lines 12–19:
     ```json
     "dependencies": {
       "canvas-confetti": "^1.9.4",
       "cheerio": "^1.2.0",
       "lucide-react": "^1.72.0",
       "next": "16.4.6",
       "react": "19.3.0",
       "react-dom": "19.3.0"
     }
     ```
     `@supabase/supabase-js` and `@supabase/ssr` are completely absent from `package.json` and `node_modules/@supabase` does not exist (`Test-Path node_modules/@supabase` returned `False`).

2. **Environment Configuration**:
   - Running `Get-ChildItem -Path . -Filter "*.env*" -Force` returned 0 files. There is no `.env`, `.env.local`, or `.env.example` in the project.

3. **Current Storage Architecture (`src/lib/storage.ts`)**:
   - Lines 4–8 declare 5 localStorage keys:
     ```ts
     const PROFILES_KEY = 'trialroom_profiles_v1';
     const ACTIVE_PROFILE_KEY = 'trialroom_active_profile_id_v1';
     const HISTORY_KEY = 'trialroom_search_history_v1';
     const FEEDBACK_KEY = 'trialroom_fit_feedback_v1';
     const UNIT_KEY = 'trialroom_preferred_unit_v1';
     ```
   - All state mutations (`saveProfiles`, `setActiveProfileId`, `addSearchHistory`, `addStoredFeedback`) operate synchronously against browser `localStorage`.
   - When running on server (`typeof window === 'undefined'`), it returns `DEFAULT_PROFILES` or empty arrays `[]`.
   - In `src/lib/constants.ts` (lines 60–121), `DEFAULT_PROFILES` provides 3 hardcoded profiles with non-UUID string IDs: `profile-me`, `profile-partner`, `profile-dad`.

4. **API Route Status**:
   - `src/app/api/feedback/route.ts` line 4–5:
     ```ts
     // In-memory cache for feedback during session (can be persisted to Supabase)
     const inMemoryFeedbackDb: FitFeedback[] = [];
     ```
     Feedback is kept only in a transient Node/V8 memory array and lost across restarts.
   - `src/app/api/match/route.ts` lines 7–21:
     Expects `{ profile, garment, fitPreference }` in the POST body and synchronously calls `matchSize(profile, garment, fitPreference)`.
   - `src/app/api/parse-product/route.ts` lines 4–16:
     Expects `{ url }` and calls `parseProductUrl(url)` via Cheerio scraper.
   - None of the API routes have CORS headers (`Access-Control-Allow-Origin`) or handle HTTP `OPTIONS` preflight requests.
   - `next.config.ts` lines 1–17 contains zero custom headers or CORS configuration.

5. **Database Migration Schema (`supabase/schema.sql`)**:
   - File contains 121 lines configuring 4 tables with UUID extension `uuid-ossp`:
     - **`public.profiles`**: `id uuid primary key default uuid_generate_v4()`, `user_id uuid references auth.users(id) on delete cascade`, `name text not null`, `gender text`, `avatar_color text`, `default_fit_preference text`, `measurements jsonb not null default '{}'::jsonb`, `created_at`, `updated_at`.
       - RLS enabled: `auth.uid() = user_id or user_id is null` for select, insert, update, delete.
     - **`public.garments`**: `id uuid primary key default uuid_generate_v4()`, `url text unique not null`, `title text not null`, `brand text`, `image_url text`, `garment_type text not null`, `available_sizes jsonb not null default '[]'::jsonb`, `has_published_measurements boolean default true`, `data_source text default 'scraped'`, `notes text`, `created_at`, `updated_at`.
       - RLS enabled: `true` for select and insert.
     - **`public.searches`**: `id uuid primary key default uuid_generate_v4()`, `user_id uuid references auth.users(id) on delete cascade`, `profile_id uuid references public.profiles(id) on delete cascade`, `garment_id uuid references public.garments(id) on delete set null`, `product_url text`, `product_title text`, `product_image text`, `recommended_size text not null`, `alternative_size text`, `confidence text not null`, `explanation text not null`, `fit_score integer default 0`, `ease_breakdown jsonb default '[]'::jsonb`, `created_at`.
       - RLS enabled: `auth.uid() = user_id or user_id is null` for select and insert.
     - **`public.feedback`**: `id uuid primary key default uuid_generate_v4()`, `search_id uuid references public.searches(id) on delete set null`, `profile_id uuid references public.profiles(id) on delete cascade`, `brand text`, `garment_type text`, `size_purchased text not null`, `recommended_size text not null`, `rating text not null`, `notes text`, `created_at`.
       - RLS enabled: `true` for select and insert.

6. **UI Header & Authentication**:
   - In `src/components/Header.tsx`, there are controls for unit toggle, size guide modal, history drawer, and profile switcher. There is no auth state (login/logout/sign up), user indicator, or cloud sync indicator.

### 1.2 Chrome Extension Findings
1. **Filesystem Check**:
   - Directory `extension/` does not exist in the project root (`Get-ChildItem -Path . -Recurse -Filter "*extension*"` returned no project directory named `extension`).
2. **Target Sites**:
   - Target sites specified in R4: Zara (`zara.com`), ASOS (`asos.com`), and H&M (`hm.com`).
3. **Network Constraints**:
   - If an extension content script injected into `https://www.zara.com` attempts a direct `fetch('http://localhost:3000/api/...')`, the browser triggers a Mixed Content block (HTTPS page fetching HTTP endpoint) and cross-origin restrictions.
   - If the extension popup or background service worker makes a fetch to `http://localhost:3000/api/...`, the request sends an `Origin: chrome-extension://<id>` header with `Content-Type: application/json`, requiring CORS preflight support on the Next.js server.

---

## 2. Logic Chain

### 2.1 Supabase Cloud Sync & Authentication (R3) Logic
1. **Client Dependency & Missing Package**:
   - Observation: `@supabase/supabase-js` is not installed; no Supabase client files exist.
   - Logic: To fulfill R3, `@supabase/supabase-js` must be added to dependencies (`npm install @supabase/supabase-js`).
   - A client module (`src/lib/supabase.ts`) must be created that reads `process.env.NEXT_PUBLIC_SUPABASE_URL` and `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY`.

2. **Schema & Data Model Discrepancies**:
   - Observation: `schema.sql` requires `uuid` for `id`, `user_id`, `profile_id`, `garment_id`, and `search_id`.
   - Discrepancy A — IDs:
     - In `localStorage`, profiles have IDs like `profile-me`, `profile-partner`, `profile-dad`, and searches have IDs like `search-173134...`.
     - Postgres strictly rejects non-UUID strings with `invalid input syntax for type uuid`.
     - Logic: Sync service must convert or assign valid UUIDs (e.g., using `crypto.randomUUID()`) when saving to Supabase.
   - Discrepancy B — Field Names:
     - In TypeScript `UserProfile`: `avatarColor`, `defaultFitPreference`, `createdAt`.
     - In Postgres `profiles`: `avatar_color`, `default_fit_preference`, `created_at`.
     - In TypeScript `GarmentProduct`: `imageUrl`, `garmentType`, `availableSizes`, `hasPublishedMeasurements`, `dataSource`.
     - In Postgres `garments`: `image_url`, `garment_type`, `available_sizes`, `has_published_measurements`, `data_source`.
     - Logic: Bidirectional mapper functions (`toDbProfile()`, `fromDbProfile()`, `toDbGarment()`, `fromDbGarment()`) are required.
   - Discrepancy C — Foreign Key Integrity:
     - `public.searches.profile_id` references `public.profiles(id)`.
     - `public.searches.garment_id` references `public.garments(id)`.
     - `public.feedback.search_id` references `public.searches(id)` and `public.feedback.profile_id` references `public.profiles(id)`.
     - Logic: When inserting a search or feedback item, `garment_id` and `search_id` are nullable. If the referenced entity has not been persisted to the database, set those FK fields to `null` to avoid foreign key violation crashes (`searches_profile_id_fkey` or `searches_garment_id_fkey`).

3. **Graceful Offline & Unauthenticated Fallback Strategy**:
   - Logic: The system must operate under 4 distinct environmental states without throwing unhandled exceptions:
     - **State 1: No Supabase Credentials**: `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are undefined or empty. The Supabase client factory must return `null` without throwing. Storage seamlessly uses `localStorage`. UI displays "Local / Guest Mode".
     - **State 2: Credentials Provided, User Unauthenticated**: Supabase is initialized. User has not logged in. `localStorage` is used as primary store. Local data remains fully functional. A "Sign In" button is offered in the UI.
     - **State 3: User Authenticated & Online**: User logs in with email/password. Supabase loads cloud profiles, searches, and feedback. If local profiles exist that aren't in the cloud, a one-time merge/upload syncs local profiles into Supabase. All writes persist to both Supabase and `localStorage` (write-through cache).
     - **State 4: Authenticated but Offline / Network Down**: Network requests fail with `TypeError: Failed to fetch`. All fetch catch blocks must gracefully fall back to reading and writing `localStorage`, logging a warning instead of crashing the UI.

4. **Auth State Management Architecture**:
   - Hook/Context: `src/context/AuthContext.tsx` or `src/lib/useAuth.ts` exposing:
     - `user: User | null`
     - `session: Session | null`
     - `isConfigured: boolean`
     - `signIn(email, password)`
     - `signUp(email, password)`
     - `signOut()`
   - Subscribes to `supabase.auth.onAuthStateChange((event, session) => ...)`.
   - UI: `src/components/AuthModal.tsx` providing Sign In / Sign Up tabs with clean error handling and guest dismissal.
   - Header: Add user avatar / email chip and a "Sign Out" option in `Header.tsx`.

---

### 2.2 Chrome Browser Extension (R4) Logic
1. **Manifest V3 Requirements**:
   - Root folder: `extension/`.
   - `manifest.json`:
     - `manifest_version: 3`
     - `permissions: ["activeTab", "storage"]`
     - `host_permissions: ["http://localhost:3000/*", "http://127.0.0.1:3000/*", "*://*.zara.com/*", "*://*.asos.com/*", "*://*.hm.com/*"]`
     - `action: { default_popup: "popup/popup.html" }`
     - `background: { service_worker: "scripts/background.js" }`
     - `content_scripts: [{ matches: ["*://*.zara.com/*", "*://*.asos.com/*", "*://*.hm.com/*"], js: ["scripts/content.js"] }]`
     - Proper icons (16, 48, 128) in `extension/icons/`.

2. **Communication Architecture & Mixed Content Prevention**:
   - Observation: When visiting `https://www.zara.com`, content scripts run in the page context. Browsers block content scripts from calling `http://localhost:3000` due to Mixed Content (HTTPS -> HTTP).
   - Logic: The content script must ONLY extract DOM data (page title, brand, URL, image, visible size buttons/options) and send it to the popup or background service worker via `chrome.runtime.sendMessage()`.
   - The popup (`popup.js`) or background service worker (`background.js`) runs in the extension context (`chrome-extension://...`), which is permitted to make HTTP calls to `http://localhost:3000` under Manifest V3 host permissions.

3. **CORS Headers on Next.js Backend**:
   - Observation: Extension popup calling `http://localhost:3000/api/parse-product` or `/api/match` sends an `Origin: chrome-extension://<extension_id>` header with `Content-Type: application/json`.
   - Logic: Next.js must handle CORS:
     - In `next.config.ts`, add `headers()` returning `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Authorization`.
     - In `src/app/api/match/route.ts` and `src/app/api/parse-product/route.ts`, implement `OPTIONS()` route handler returning status 200 with matching CORS headers.

4. **Site Extractors Specification (Zara, ASOS, H&M)**:
   - **Zara**:
     - Host: `*.zara.com`
     - Title: `h1.product-detail-view__name, h1.product-detail-info__header-name, meta[property="og:title"]`
     - Brand: `"Zara"`
     - Image: `.media-image__image, .product-detail-view__main-image img, meta[property="og:image"]`
     - Sizes: `.product-size-selector__size-list li, .size-selector-list__item button, [data-qa-action="size-in-stock"]`
     - Garment type: derived via keyword matching on title/description.
   - **ASOS**:
     - Host: `*.asos.com`
     - Title: `h1[data-testid="product-title"], h1#pdp-react-critical-app, meta[property="og:title"]`
     - Brand: `[data-testid="product-brand"]` or `"ASOS"`
     - Image: `img[data-testid="gallery-image"], meta[property="og:image"]`
     - Sizes: `#variantSelector option, [data-testid="size-selector"] option`
   - **H&M**:
     - Host: `*.hm.com`
     - Title: `h1.product-item-headline, [data-testid="product-title"], meta[property="og:title"]`
     - Brand: `"H&M"`
     - Image: `.product-detail-main-image-container img, meta[property="og:image"]`
     - Sizes: `.picker-list button, [data-testid="size-selector"] button, .list-item button`
   - **Generic E-commerce Fallback**:
     - Reads `meta[property="og:title"]`, `meta[property="og:image"]`, `meta[property="og:site_name"]`, and scans button/select elements containing standard sizing labels (XS, S, M, L, XL, 30, 32, 34, etc.).

5. **Popup UI & Settings**:
   - Default backend API URL: `http://localhost:3000`.
   - Settings tab in popup allowing user to edit the backend API URL, saved in `chrome.storage.sync` or `chrome.storage.local`.
   - Includes a "Test Connection" button that sends a ping to `${apiUrl}/api/feedback` or `/api/parse-product` to verify server connectivity.
   - Allows selecting active body measurements / fit preference so recommendation matches the user's size profile.
   - Displays clear recommendation badge: Recommended Size (e.g. "Size M"), Confidence badge ("High" / "Medium" / "Low"), Fit Score (e.g. 86%), and Plain-Language Explanation.

---

## 3. Caveats

1. **Supabase Environment Variables in Next.js**:
   - `NEXT_PUBLIC_` variables are baked in at build time in Next.js client bundles. In local development (`next dev`), `.env.local` changes take effect on restart. The Supabase client must check if the URL is valid (`https://...` or `http://...`) before instantiating `createClient`.
2. **Third-Party Anti-Bot Shields on E-commerce Sites**:
   - Live Zara, ASOS, and H&M sites frequently update their DOM classes and utilize Cloudflare/Akamai bot protection. The extension DOM content script runs within the user's authentic browser session, which naturally bypasses server-side scraping blockers. The extension should extract sizes from the rendered page and send them to the backend rather than relying solely on the server fetching the URL.
3. **Manifest V3 Service Worker Lifecycle**:
   - Manifest V3 background service workers go idle after ~30 seconds of inactivity. No persistent in-memory variables should be kept in `background.js`; all persistent settings must use `chrome.storage.local`.
4. **Postgres RLS Policies for Anonymous Users**:
   - `supabase/schema.sql` lines 25–39 permit `user_id is null` on profiles and searches. However, to guarantee data privacy when authentication is enabled, authenticated queries must always supply `user_id = auth.uid()`.

---

## 4. Conclusion & Recommended Implementation Plan

### 4.1 Requirement R3: Supabase Cloud Sync & Authentication
1. **Install Package**:
   ```bash
   npm install @supabase/supabase-js
   ```
2. **Implement Safe Supabase Client (`src/lib/supabase.ts`)**:
   - Check presence of `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Export helper `isSupabaseConfigured()`.
   - Export `supabase` client instance or `null`.
3. **Implement Data Sync & Adapter (`src/lib/supabase-sync.ts`)**:
   - `fetchCloudProfiles(userId)`: queries `public.profiles`.
   - `saveCloudProfile(userId, profile)`: maps fields to snake_case, ensures valid UUID, upserts row.
   - `saveCloudSearch(userId, searchItem)`: ensures valid UUIDs, sets `garment_id: null` if not in DB, inserts row.
   - `saveCloudFeedback(feedbackItem)`: maps to `public.feedback`, inserts row.
4. **Create Auth Context & UI**:
   - `src/context/AuthContext.tsx`: manages user session, login, signup, logout.
   - `src/components/AuthModal.tsx`: modal for email/password authentication.
   - Update `src/components/Header.tsx`: add sign-in button or user avatar/email indicator.
5. **Update Storage Layer (`src/lib/storage.ts`)**:
   - Keep `localStorage` as local cache and fallback.
   - Wrap storage calls with transparent cloud sync when authenticated.

### 4.2 Requirement R4: Manifest V3 Chrome Extension
1. **Create Extension Layout**:
   ```
   extension/
   ├── manifest.json
   ├── popup/
   │   ├── popup.html
   │   ├── popup.css
   │   └── popup.js
   ├── scripts/
   │   ├── background.js
   │   └── content.js
   ├── icons/
   │   ├── icon16.png
   │   ├── icon48.png
   │   └── icon128.png
   └── README.md
   ```
2. **Implement Content Script (`extension/scripts/content.js`)**:
   - Listens for `{ action: 'EXTRACT_PRODUCT' }`.
   - Executes domain-specific parser for Zara, ASOS, H&M, or generic fallback.
   - Returns `{ title, brand, url, imageUrl, sizes, garmentType }`.
3. **Implement Popup UI (`extension/popup/`)**:
   - Tab 1: "Size Match" — shows current page product, user profile selector, fit preference selector, "Get My Size" button, and recommendation card.
   - Tab 2: "Settings" — allows configuring Backend API URL (default: `http://localhost:3000`), "Test Server Connection" button, and measurement editing.
4. **Implement CORS Configuration on Next.js**:
   - Add CORS headers in `next.config.ts`.
   - Add OPTIONS preflight handlers in `/api/match/route.ts` and `/api/parse-product/route.ts`.

---

## 5. Verification Method

### 5.1 Supabase Verification
1. **Offline / Unconfigured Mode**:
   - Run without `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Execute:
     ```powershell
     npm run test:engine
     npm run dev
     ```
   - Open browser, create/edit profiles, run size matches, submit feedback. Verify zero crashes and all data persists in `localStorage`.
2. **Authenticated / Online Mode**:
   - Provide valid `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
   - Sign up a test user, sign in, save a profile.
   - Query Supabase table `profiles` to confirm row insertion with correct JSONB measurements and snake_case columns.
   - Sign out, verify fallback to guest profiles.

### 5.2 Chrome Extension Verification
1. **Manifest Validation**:
   - Open Chrome browser at `chrome://extensions`.
   - Enable "Developer mode" toggle.
   - Click "Load unpacked" and select the `extension/` directory. Verify manifest loads with 0 errors or warnings.
2. **Live Extraction & Matching Test**:
   - Navigate to a product page on Zara, ASOS, or H&M (or load local mock HTML test pages).
   - Click the trialRoom extension icon in the toolbar.
   - Verify product title, brand, and available sizes are populated in the popup.
   - Click "Get Recommended Size" (connecting to `http://localhost:3000`).
   - Verify size recommendation card appears with score, ease analysis, and explanation.
3. **Settings Verification**:
   - Open extension Settings tab. Change API URL to `http://127.0.0.1:3000` or a custom endpoint.
   - Click "Test Connection". Verify connection test succeeds and persists.
