# Worker 1 Dispatch: Milestone 1 Implementation
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m1_1\

Mandatory Documents:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md
- EXPLORER_SYNTHESIS.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\EXPLORER_SYNTHESIS.md


## 2026-11-12T03:07:19Z
You are Worker 1 for Milestone 1 (Live Gemini AI Size Chart Parser).
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\worker_m1_1\

Mandatory Documents (read before starting):
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md
- EXPLORER_SYNTHESIS.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\EXPLORER_SYNTHESIS.md

Explorer analyses for detailed technical reference:
- Explorer 1 (Routes & Scraper): c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_1\analysis.md
- Explorer 2 (Gemini SDK & Schema): c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_2\analysis.md
- Explorer 3 (Cascade & Test Script): c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_3\analysis.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your Exclusive Write Ownership:
- `src/lib/gemini-parser.ts`
- `src/app/api/parse-product/route.ts`
- `package.json`
- `scripts/test-gemini-parser.ts`

Your Implementation Tasks:
1. Install `@google/genai` via `npm install @google/genai`.
2. Implement `src/lib/gemini-parser.ts`:
   - Initialize Google GenAI client cleanly using `process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY`.
   - Structured JSON schema prompt with measurement properties as strings so ranges (`"38-40"`), fractions (`"36 1/2"`), and units parse cleanly.
   - HTML pre-cleaning with Cheerio to strip scripts, styles, SVGs, base64 images before sending to Gemini (<35KB payload) with an 8-10s timeout.
   - Comprehensive measurement normalization: fraction parsing, range midpoints, inch-to-cm conversion (`val * 2.54`), flat-lay doubling if detected, and rounding to 1 decimal place (`Math.round(val * 10) / 10`).
   - Implement the 3-Tier Cascade Fallback:
     - Tier 1: Live Gemini AI parser (when key is present and call succeeds) -> `source: 'gemini'`, `dataSource: 'ai_extracted'`.
     - Tier 2: Cheerio table parser (standard and transposed tables) -> `source: 'cheerio'`, `dataSource: 'scraped'`.
     - Tier 3: Synthetic sizing mock/heuristic -> `source: 'synthetic'`, `dataSource: 'cached'`, `hasPublishedMeasurements: false`.
     - Guaranteed zero crashes when key is missing, invalid, or API throws error.
3. Upgrade `src/app/api/parse-product/route.ts`:
   - Support CORS: Add `OPTIONS` preflight handler returning 204 with `Access-Control-Allow-Origin: *`.
   - Add CORS headers to all responses.
   - Input validation: accept `{ url?: string, text?: string, html?: string }`. Return 400 if none provided or invalid JSON.
   - Execute `parseProductWithFallback({ url, text, html })`.
   - Dual-compatible response format: return `{ success: true, source, brand, category, sizes, product }` so both new API consumers and existing UI (`src/app/page.tsx`) function seamlessly.
4. Implement `scripts/test-gemini-parser.ts`:
   - Test plain text parsing (Tier 1 if key present, Tier 3 fallback if key absent).
   - Test HTML table parsing via Cheerio (Tier 2).
   - Test fallback when `GEMINI_API_KEY` is deleted from environment.
   - Test fallback when `GEMINI_API_KEY` is invalid (e.g. `AIzaSy-invalid-dummy-key`).
   - Test normalization precision: all numbers rounded to 1 decimal place, units in cm.
   - Test rejection of empty payloads `{}`.
   - Add `"test:parser": "npx tsx scripts/test-gemini-parser.ts"` to `package.json`.
5. Run build and verification:
   - Run `npx tsx scripts/test-gemini-parser.ts`
   - Run `npm run test:engine`
   - Run `npm run build`
   Ensure all tests pass and TypeScript build succeeds without errors.
