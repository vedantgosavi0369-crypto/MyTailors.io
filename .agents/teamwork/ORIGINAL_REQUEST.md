# Original User Request

## Initial Request — 2026-11-11T17:31:44Z

After adding them test them with another team of agents take all the mistakes from them and then again fix all the mistakes till the new agent don't find any. Implement four features in trialRoom.ai (Live Gemini AI size chart parser, brand fit calibration ease offsets, Supabase cloud sync & auth, and Chrome extension in extension/), ensure Voice Fit Assistant UI integration, and perform iterative review and bug fixing.

Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
Integrity mode: development

## Requirements

### R1. Live Gemini AI Size Chart Parser
Implement live Gemini API size chart parsing using `@google/genai` or `@google/generative-ai` to parse unstructured or messy size charts from product URLs or raw text. When `GEMINI_API_KEY` is not provided in the environment or an API call fails, the parser must gracefully fall back to the existing heuristic size chart parser or mock data.

### R2. Brand Fit Calibration
Dynamically calculate calibration ease offsets per brand and garment type using post-purchase feedback data (`too_small`, `perfect`, `too_large`), and adjust future size recommendations for that brand based on these calculated offsets.

### R3. Supabase Cloud Sync & Authentication
Connect Supabase authentication (login, logout, session management) and database sync for user profiles, search history, and feedback based on `supabase/schema.sql`. The application must operate cleanly with graceful local and offline fallbacks when unauthenticated or disconnected.

### R4. Chrome Browser Extension
Implement a Manifest V3 Chrome extension in the `extension/` directory that extracts product information from shopping sites (including Zara, ASOS, H&M) and queries the trialRoom API to display recommended sizes directly in the extension popup. The extension must connect to the local development server (`http://localhost:3000`) by default, and include a settings or options field in the popup to configure a custom backend API URL.

### R5. Voice Fit Assistant UI Integration
Ensure the Voice Fit Assistant component (`src/components/VoiceChatModal.tsx`) is fully integrated and accessible in the main trialRoom application UI.

### R6. Adversarial Audit and Iterative Fix Loop
Thoroughly test and audit the codebase across all implemented features, collect all issues and mistakes identified by review agents, and fix them iteratively until no defects remain.

## Verification Resources

- Automated test scripts and unit/integration tests with mocks for offline execution.
- Live service verification when `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are provided in the environment.

## Acceptance Criteria

### Gemini AI Parser
- [ ] Parsing endpoint extracts structured size charts from unstructured text and HTML input when Gemini API is active.
- [ ] Parser falls back cleanly to heuristic or mock parsing without unhandled crashes when `GEMINI_API_KEY` is absent or API request fails.

### Brand Fit Calibration
- [ ] Feedback ingestion (`too_small`, `perfect`, `too_large`) computes updated calibration ease offsets per brand and garment type.
- [ ] Size matching algorithm factors in brand calibration offsets when generating recommendations for that brand.

### Supabase Cloud Sync & Auth
- [ ] Supabase authentication handles sign-in, sign-out, and active session state.
- [ ] Profiles, search history, and feedback persist to Supabase tables defined in `supabase/schema.sql` when authenticated.
- [ ] Full application functionality remains operational using localStorage / memory fallback when Supabase is disconnected or unconfigured.

### Chrome Browser Extension
- [ ] `extension/manifest.json` conforms to Chrome Extension Manifest V3 specifications.
- [ ] Content script extracts product title, brand, and size details on supported e-commerce sites.
- [ ] Extension popup connects to backend (`http://localhost:3000` by default, or user-configured URL) and displays the recommended size.

### Voice Fit Assistant
- [ ] `VoiceChatModal` is mounted in the UI and can be launched/interacted with by the user.

### Audit & Verification Loop
- [ ] Comprehensive test suite passes with zero failing tests.
- [ ] Multi-agent audit findings are reviewed and all detected bugs and regressions are fixed.


## Follow-up — 2026-11-12T02:49:19Z

The server restarted. Please resume work on the milestones and audit loop, and report the current status.
