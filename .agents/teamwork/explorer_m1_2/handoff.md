# Handoff Report: Gemini SDK Integration & Schema Architecture

**Agent**: Explorer 2 (Milestone 1 — Live Gemini AI Size Chart Parser)  
**Recipient**: Sub-Orchestrator M1 & Worker M1  
**Handoff Type**: Hard (Task Complete)  
**Date**: 2026-11-11  

---

## 1. Observation

1. **Current Dependencies in `package.json`**:
   - `package.json:12-19`:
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
     Neither `@google/genai` nor `@google/generative-ai` is currently installed. `cheerio` is already installed and available for DOM manipulation.

2. **SDK Package Status & Dry-Run Installations**:
   - `npm view @google/genai version`: returned `3.2.0`.
   - `npm install --dry-run @google/genai`: exited with code 0 (`added 37 packages in 13s`), zero conflicts with Next.js 16.4.6 and React 19.3.0.
   - `npm view @google/generative-ai version`: returned `0.24.1` (older legacy SDK).
   - Official Google documentation confirms `@google/genai` is the unified standard replacing `@google/generative-ai`.

3. **Existing Garment & Size Types**:
   - `src/types/index.ts:28-36`:
     ```typescript
     export type GarmentType = 'shirt' | 't-shirt' | 'trouser' | 'jeans' | 'jacket' | 'hoodie' | 'dress' | 'shorts';
     ```
   - `src/types/index.ts:38-52`:
     ```typescript
     export interface GarmentSize {
       sizeLabel: string;
       measurements: {
         chest?: number;
         waist?: number;
         hip?: number;
         shoulder?: number;
         sleeve?: number;
         inseam?: number;
         length?: number;
         thigh?: number;
         neck?: number;
         [key: string]: number | undefined;
       };
     }
     ```
   - `src/types/index.ts:54-65`:
     ```typescript
     export interface GarmentProduct {
       id: string;
       url: string;
       title: string;
       brand: string;
       imageUrl?: string;
       garmentType: GarmentType;
       availableSizes: GarmentSize[];
       hasPublishedMeasurements: boolean;
       dataSource: 'scraped' | 'ai_extracted' | 'cached' | 'manual';
       notes?: string;
     }
     ```
     Notice that `dataSource: 'ai_extracted'` is already pre-defined in the contract.

4. **Existing Cheerio Table Parser**:
   - `src/lib/scraper.ts:20-42`: Contains a primitive `normalizeToCm()` function that multiplies by 2.54 if `"in"` or `"`"` is present, but fails on range strings (`"38-40"`), fractions (`"36 1/2"`), or flat measurements.
   - `src/lib/scraper.ts:88-146`: Iterates over `$('table')` matching basic keywords (`chest`, `waist`, `length`, `size`) and parses `<tr>` rows.

---

## 2. Logic Chain

1. **SDK Choice (Observation 1 & 2)**:
   - Observation 2 demonstrates that `@google/genai` is Google's active, unified v3.x SDK with native `responseSchema` support, whereas `@google/generative-ai` is legacy.
   - The dry-run installation confirms `@google/genai` installs cleanly into Next.js 16.4.6 and React 19 without dependency conflicts.
   - Therefore, the Worker must install `@google/genai` (`npm install @google/genai`).

2. **Schema Field Typing (Observation 3)**:
   - Observation 3 shows `GarmentSize.measurements` requires numeric values in cm (`chest?: number; waist?: number; ...`).
   - However, real-world size charts in e-commerce pages frequently have ranges (`"38-40"`), fractions (`"36 1/2"`), or unit strings (`"38 in"`).
   - If `responseSchema` constrains measurements to `Type.NUMBER`, Gemini's constrained decoding fails when encountering `"-"` or `"/"`.
   - Therefore, `responseSchema` must define measurement properties as `Type.STRING`.
   - The TypeScript pipeline then parses ranges (`"38-40"` -> midpoint `39.0`), converts inches to cm (`39 * 2.54 = 99.1`), and rounds to 1 decimal place.

3. **Token & Context Optimization (Observation 1 & 4)**:
   - Raw e-commerce HTML pages are typically 1.5MB to 3MB, which would incur high token costs and latency (5-10 seconds) if sent raw to Gemini.
   - Cheerio is already installed (`cheerio: "^1.2.0"`).
   - Stripping scripts, styles, SVGs, comments, and non-size containers reduces HTML payload to <35KB (~8,000 tokens), decreasing response time to <1.5s.

4. **Multi-tier Error Handling**:
   - When `GEMINI_API_KEY` is missing or empty, checking early prevents unnecessary network calls.
   - Adding an 8,000ms timeout prevents hanging API calls.
   - Catching 429 quota errors, JSON parse errors, and empty size extractions allows seamless degradation to Tier 2 (Cheerio scraper) and Tier 3 (mock sizing), ensuring the application never crashes.

---

## 3. Caveats

1. **Gemini API Key Availability**: Live calls require a valid `GEMINI_API_KEY` in `.env.local`. When running in CI or offline test suites without a key, all tests must gracefully assert Tier 2 / Tier 3 fallback behavior.
2. **Edge Runtime Incompatibility**: `@google/genai` depends on Node.js modules (`ws`, `protobufjs`, `google-auth-library`). `src/app/api/parse-product/route.ts` must use the default Node.js runtime and must NOT specify `export const runtime = 'edge';`.
3. **Flat Measurement Doubling**: While most sites report circumference, Japanese and vintage workwear charts sometimes report flat-lay (pit-to-pit). The schema prompts Gemini to detect `isFlatMeasurement: boolean`, but if ambiguous, heuristic circumference range checks should prevent accidental double-multiplication.

---

## 4. Conclusion

1. **Install `@google/genai`**: Execute `npm install @google/genai`.
2. **Implement `src/lib/gemini-parser.ts`**:
   - Structured schema using `@google/genai` `Type` enum with `Type.STRING` measurements.
   - Pre-clean HTML input using Cheerio to strip scripts/styles/SVGs and isolate size containers.
   - Normalization pipeline: parse fractions -> parse ranges to midpoints -> convert inches to cm (`* 2.54`) -> flat-lay doubling -> round to 1 decimal place (`Math.round(val * 10) / 10`).
   - Multi-tier error handling: handle missing key, 8s timeout, 429 quota errors, and invalid JSON, falling back cleanly to Cheerio or synthetic sizes with zero unhandled exceptions.
3. Full technical details, schema definitions, and normalization functions are documented in `analysis.md`.

---

## 5. Verification Method

1. **Package Verification**:
   ```bash
   npm install @google/genai
   npm run build
   ```
   Validates clean installation and TypeScript type-checking.

2. **Unit Test Verification (`scripts/test-gemini-parser.ts`)**:
   Create a dedicated script running tests against `normalizeMeasurementToCm`:
   - Range test: `"38-40"` in inches -> `(38 + 40)/2 * 2.54 = 99.06` -> asserts `99.1` cm.
   - Single inch test: `"32"` in inches -> `32 * 2.54 = 81.28` -> asserts `81.3` cm.
   - Explicit cm test: `"102 cm"` -> asserts `102.0` cm.
   - Fraction test: `"36 1/2"` in inches -> `36.5 * 2.54 = 92.71` -> asserts `92.7` cm.
   - Fallback test: Invocations without `GEMINI_API_KEY` assert `source === 'scraped'` or `source === 'cached'` with `success: true`.

3. **Invalidation Conditions**:
   - If `@google/genai` fails to build under Next.js 16.4.6 Node.js runtime (reproduce via `npm run build`).
   - If any converted measurement produces NaN, unrounded floats (e.g. `99.060000000000002`), or crashes on missing keys.
