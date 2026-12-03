# Technical Analysis: Size Chart Parsing & Gemini AI Architecture

**Milestone 1 — Live Gemini AI Size Chart Parser**  
**Explorer**: Explorer 1 (`explorer_m1_1`)  
**Date**: 2026-11-11  

---

## 1. Executive Summary

trialRoom.ai requires a resilient, multi-input size chart extraction engine that ingests product URLs, raw unstructured text, or HTML snippets, producing standardized `GarmentProduct` objects with measurements normalized to centimeters (`cm`). 

Currently, the application relies exclusively on a naive Cheerio HTML scraper in `src/lib/scraper.ts`, wired to `/api/parse-product`. This scraper fails whenever:
1. The size chart is transposed (sizes in columns rather than rows).
2. The size chart is unstructured raw text or div/flexbox-based rather than standard `<table>` elements.
3. The e-commerce site renders client-side or blocks server-side scraping (bot protection).
4. The input provided is raw text or HTML (e.g. from the Chrome Extension or user paste) rather than a live URL.

To satisfy Milestone 1 requirements without regressions, a **3-tier cascade architecture** must be implemented:
- **Tier 1 (Gemini AI)**: Active when `GEMINI_API_KEY` is present. Uses Google GenAI SDK with structured JSON mode to parse unstructured text, HTML tables, and messy charts.
- **Tier 2 (Heuristic Cheerio Scraper)**: Automatically engages if `GEMINI_API_KEY` is missing or the Gemini API call fails/times out.
- **Tier 3 (Standard Grading Fallback)**: Automatically engages if neither Gemini nor Cheerio can find measurements, returning estimated standard grading based on garment category.

---

## 2. Codebase Investigation

### 2.1 API Route: `src/app/api/parse-product/route.ts`

- **Current Implementation**:
  ```typescript
  export async function POST(req: NextRequest) {
    try {
      const { url } = await req.json();
      if (!url || typeof url !== 'string') {
        return NextResponse.json(
          { success: false, error: 'A valid product URL is required' },
          { status: 400 }
        );
      }
      const product = await parseProductUrl(url);
      return NextResponse.json({ success: true, product });
    } catch (err: any) { ... }
  }
  ```
- **Observations & Gaps**:
  1. **Strict URL dependency**: Rejects any request lacking `{ url }`. Does not support `{ text, html }`.
  2. **No CORS or OPTIONS handling**: The Chrome extension (Milestone 4) runs on a separate origin (`chrome-extension://<id>`). Without `Access-Control-Allow-Origin: *` and `OPTIONS` preflight handling, browser extension fetch requests will fail.
  3. **Response Schema**: Returns `{ success: true, product }`. `PROJECT.md` specifies returning `{ success: boolean, product: GarmentProduct, source: 'ai_extracted' | 'scraped' | 'cached' }`. Top-level `source` should align with `product.dataSource`.

### 2.2 Scraper & Fallback: `src/lib/scraper.ts`

- **Cached Demo Lookup** (Lines 46–51):
  - Checks if `url` matches any `DEMO_GARMENT_PRODUCTS` by URL or ID. If matched, returns immediately with `dataSource: 'cached'`.
- **Cheerio HTML Extraction** (Lines 88–146):
  - Iterates over `$('table')` matching keywords `chest`, `waist`, `length`, `size`.
  - Assumes row 0 contains table headers (`<th>` or `<td>`), and rows 1+ contain sizes (`cells[0]` = size label, `cells[1..n]` = measurement values).
  - Normalizes numbers with `normalizeToCm(valStr)`:
    - Extracts numbers with regex `/([\d.]+)/`.
    - Detects inches if string contains `"`, `in`, `inch`, or if `val < 20` without `cm`. Multiplies by 2.54 and rounds to 1 decimal place (`Math.round(val * 10) / 10`).
  - Maps column headers to measurement keys (`chest`/`bust`, `waist`, `hip`, `shoulder`, `sleeve`, `inseam`, `length`).
- **Fallback Logic** (Lines 157–181 & 184–201):
  - If `extractedSizes` is empty, calls `generateFallbackSizes(garmentType)`:
    - Bottoms (`trouser`, `jeans`, `shorts`): Sizes 30, 32, 34, 36.
    - Tops (`shirt`, `t-shirt`, `jacket`, `hoodie`): Sizes S, M, L, XL.
  - Sets `hasPublishedMeasurements: false` and `dataSource: 'cached'`.
  - Catch block returns synthetic title from URL slug with fallback sizes.

### 2.3 Dependencies: `package.json`

- **Currently Installed**:
  - `cheerio`: `^1.2.0`
  - `next`: `16.4.6`
  - `react`: `19.3.0`
  - `lucide-react`: `^1.72.0`
  - `canvas-confetti`: `^1.9.4`
- **Missing Required Dependencies**:
  - Neither `@google/generative-ai` nor `@google/genai` is installed.
  - Native Node `fetch` is supported out-of-the-box (Node 18+ / Next.js 16).
  - Recommended SDK: `@google/generative-ai` (`npm install @google/generative-ai`).

### 2.4 Existing Types: `src/types/index.ts`

- **`GarmentType`**:
  `'shirt' | 't-shirt' | 'trouser' | 'jeans' | 'jacket' | 'hoodie' | 'dress' | 'shorts'`
- **`GarmentSize`**:
  ```typescript
  export interface GarmentSize {
    sizeLabel: string; // e.g. "S", "M", "L", "XL", "30", "32", "34"
    measurements: {
      chest?: number; // in cm
      waist?: number; // in cm
      hip?: number; // in cm
      shoulder?: number; // in cm
      sleeve?: number; // in cm
      inseam?: number; // in cm
      length?: number; // in cm
      thigh?: number; // in cm
      neck?: number; // in cm
      [key: string]: number | undefined;
    };
  }
  ```
- **`GarmentProduct`**:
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
  *Note*: `dataSource` already includes `'ai_extracted'` in its union type!

---

## 3. Critical Failure Modes in Current System

| Failure Mode | Current Behavior | Target Behavior |
|--------------|------------------|-----------------|
| `GEMINI_API_KEY` missing | N/A (no Gemini integration) | Silently & cleanly fall back to Cheerio table scraper or mock grading without crash |
| Unstructured text input (e.g. pasted chart) | Rejected by `/api/parse-product` (400 Bad Request) | Parsed via Gemini AI into structured `GarmentSize[]` |
| HTML snippet input (e.g. from Chrome extension) | Rejected by `/api/parse-product` (400 Bad Request) | Parsed via Gemini AI or Cheerio scraper |
| Transposed HTML table (sizes in cols, metrics in rows) | Cheerio assumes first column is size label; fails or creates corrupt size rows | Gemini AI or enhanced parser correctly extracts transposed size headers and values |
| Range values (e.g. `38-40"` or `96-102 cm`) | Cheerio regex `/([\d.]+)/` takes only the first number `38` or `96` | Normalized to midpoint (`(min + max) / 2`) or explicit range |
| Inch values | Inconsistently converted when no unit keyword is adjacent | Cleanly converted to cm ($1\text{ in} = 2.54\text{ cm}$) and rounded to 1 decimal place |
| Cross-origin request from Chrome extension | Blocked by Next.js default CORS policy | Allowed with `OPTIONS` 200 response and `Access-Control-Allow-Origin: *` |

---

## 4. 3-Tier Cascade Architecture Design

```
                     Incoming Request
               { url?, text?, html? }
                         │
                         ▼
             URL Demo Cache Lookup Hit?
                 ├── YES ──► Return Cached Garment (dataSource: 'cached')
                 └── NO
                         │
                         ▼
        Tier 1: Gemini AI Size Chart Parser
      (Checks GEMINI_API_KEY, parses text/html/page)
                 ├── SUCCESS ──► Return Garment (dataSource: 'ai_extracted')
                 └── FAIL / NO KEY / TIMEOUT
                         │
                         ▼
        Tier 2: Cheerio Heuristic HTML Scraper
       (Scrapes <table> headers, detects units)
                 ├── SUCCESS (Sizes found) ──► Return Garment (dataSource: 'scraped')
                 └── FAIL / NO TABLE
                         │
                         ▼
        Tier 3: Standard Grading Mock Fallback
        (generateFallbackSizes based on garmentType)
                 └── Return Garment (dataSource: 'cached', hasPublishedMeasurements: false)
```

---

## 5. Implementation Recommendations for Worker 1

### 5.1 Package Installation
```bash
npm install @google/generative-ai
```

### 5.2 Create `src/lib/gemini-parser.ts`
1. **API Key Safety**:
   - Read `const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;`.
   - If not present or blank, immediately return `null` so the caller proceeds to Tier 2 without throwing an unhandled exception.
2. **Model & Generation Config**:
   - Model: `gemini-1.5-flash` or `gemini-2.0-flash`.
   - Use `generationConfig: { responseMimeType: "application/json" }`.
3. **Structured Prompt**:
   - Instruct Gemini to act as a precision garment size chart extraction engine.
   - Return strict JSON matching:
     ```json
     {
       "title": "Product title or description",
       "brand": "Brand name if discernible",
       "garmentType": "shirt" | "t-shirt" | "trouser" | "jeans" | "jacket" | "hoodie" | "dress" | "shorts",
       "availableSizes": [
         {
           "sizeLabel": "S",
           "measurements": {
             "chest": 102.0,
             "waist": 84.0,
             "hip": 98.0,
             "shoulder": 44.5,
             "sleeve": 63.0,
             "inseam": 80.0,
             "length": 72.0
           }
         }
       ],
       "notes": "Extracted via Gemini AI"
     }
     ```
   - Rules in Prompt:
     - Convert all measurements from inches to centimeters (`val * 2.54`), rounded to 1 decimal place.
     - For range values like `38-40"`, compute the midpoint (`39" = 99.1 cm`).
     - Support flat garment measurements as well as body size charts.
4. **Resilience & Sanitization**:
   - Wrap the call in `try...catch` with a 10-second timeout (`AbortSignal.timeout(10000)`).
   - Strip any markdown code fences if present (`text.replace(/```json\n?|\n?```/g, '').trim()`).
   - Validate that `availableSizes` is an array and contains at least 1 size with valid numeric measurements. If empty or invalid, return `null`.

### 5.3 Upgrade `src/app/api/parse-product/route.ts`
1. **Input Interface**:
   ```typescript
   export interface ParseProductRequestBody {
     url?: string;
     text?: string;
     html?: string;
   }
   ```
2. **Input Validation**:
   - Verify at least one of `url`, `text`, or `html` is provided and non-empty.
   - If not, return 400 Bad Request.
3. **3-Tier Execution Pipeline**:
   - Check demo cache if `url` is provided.
   - Try Gemini AI parser (`parseWithGemini({ url, text, html })`).
   - If Gemini succeeds, return `{ success: true, product, source: 'ai_extracted' }`.
   - If Gemini fails or key missing:
     - If `html` provided: run Cheerio table extraction on `html`.
     - If `url` provided: fetch URL HTML and run Cheerio table extraction.
     - If `text` provided without HTML or Gemini: attempt basic regex heuristic or fallback.
   - If Cheerio extracts sizes: return `{ success: true, product, source: 'scraped' }`.
   - Otherwise: return `{ success: true, product, source: 'cached' }` using `generateFallbackSizes`.
4. **CORS & Preflight**:
   - Export `async function OPTIONS()` returning `status: 200` with headers:
     - `'Access-Control-Allow-Origin': '*'`
     - `'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'`
     - `'Access-Control-Allow-Headers': 'Content-Type, Authorization'`
   - Attach `'Access-Control-Allow-Origin': '*'` to all `POST` responses.

### 5.4 Verification Test Script: `scripts/test-gemini-parser.ts`
Create an automated test harness executable via `npx tsx scripts/test-gemini-parser.ts`:
- **Test 1**: Verify fallback behavior when `GEMINI_API_KEY` is unset (must not crash, must return valid `GarmentProduct`).
- **Test 2**: Verify Cheerio fallback parses messy HTML tables (both standard and transposed).
- **Test 3**: Verify unit normalization (converting inches to centimeters with 1-decimal rounding).
- **Test 4**: Verify endpoint multi-input validation (`url`, `text`, `html`, and empty 400).
- **Test 5**: Verify mock grading fallback when no measurements exist (`hasPublishedMeasurements: false`).
- **Test 6**: Live Gemini verification when `GEMINI_API_KEY` is present.

---

## 6. Summary of Write Permissions for Worker 1
- `package.json` (add `@google/generative-ai`)
- `src/lib/gemini-parser.ts` (create new)
- `src/app/api/parse-product/route.ts` (upgrade for multi-input, 3-tier cascade, CORS)
- `src/lib/scraper.ts` (export helper functions or refine table extraction if needed)
- `scripts/test-gemini-parser.ts` (create comprehensive test harness)
