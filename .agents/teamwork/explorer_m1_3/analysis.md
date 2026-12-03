# Comprehensive Analysis: 3-Tier Cascade Fallback, Multi-Input API Route Design, and Test Strategy

**Author**: Explorer 3 (`explorer_m1_3`)  
**Milestone**: Milestone 1 — Live Gemini AI Size Chart Parser  
**Date**: 2026-11-11  
**Target Files**:
- `src/lib/gemini-parser.ts` (Core parsing engine & 3-tier cascade orchestration)
- `src/app/api/parse-product/route.ts` (Multi-input HTTP API endpoint with CORS)
- `scripts/test-gemini-parser.ts` (Automated regression & verification test harness)
- `src/types/index.ts` (Supporting types & interfaces)

---

## 1. Executive Summary & Architectural Overview

The goal of Milestone 1 is to provide trialRoom.ai with a rock-solid, production-grade clothing size chart parser. The parser must ingest size charts from multiple modalities (live web URLs, raw unstructured text descriptions, or raw HTML snippets) and return standardized garment measurements in centimeters (`cm`), rounded to 1 decimal place.

A central requirement from `ORIGINAL_REQUEST.md` (R1) is **resilience**: under no circumstances may the application crash, hang, or return unhandled errors when external dependencies fail, when `GEMINI_API_KEY` is absent, or when an e-commerce page lacks structured table markup.

To achieve 100% availability and seamless operation across offline local development, live production, and Chrome extension environments, we establish a **3-Tier Cascade Fallback Architecture**:
1. **Tier 1 (Live Gemini AI)**: Primary neural extractor for unstructured text, complex HTML, and messy charts when `GEMINI_API_KEY` is present.
2. **Tier 2 (Heuristic Cheerio HTML Scraper)**: Deterministic DOM table extractor when Gemini is absent, rate-limited, fails, or when standard `<table>` elements are provided.
3. **Tier 3 (Synthetic Sizing Mock / Heuristic Fallback)**: Guaranteed baseline standard sizing engine that deterministically infers garment category and returns realistic proportional sizing when no explicit measurements exist in the source content.

Furthermore, we design an upgraded multi-input API route (`/api/parse-product`) that satisfies both the new prompt specification (`{ success, source, brand, category, sizes }`) and existing UI consumers (`{ success, product: GarmentProduct }`), and we define an exhaustive test harness (`scripts/test-gemini-parser.ts`) verifying all tiers and edge cases.

---

## 2. The 3-Tier Cascade Fallback System

```
                      Incoming Request
               { url?: string, text?: string, html?: string }
                                │
                                ▼
                       Input Sanitization
            (Validate at least one non-empty string provided)
                                │
                                ▼
                   Pre-fetch URL HTML (if url provided)
                                │
                  ┌─────────────┴─────────────┐
                  ▼                           ▼
        GEMINI_API_KEY Present?        No API Key / Disabled
                  │                           │
            YES   │                           │
                  ▼                           │
        ┌───────────────────┐                 │
        │      Tier 1       │                 │
        │  Live Gemini AI   │                 │
        └─────────┬─────────┘                 │
                  │                           │
         Success? ├────────► Return Tier 1    │
                  │          (source: 'gemini', dataSource: 'ai_extracted')
             NO   │                           │
                  ▼                           ▼
        ┌───────────────────────────────────────────┐
        │                  Tier 2                   │
        │      Cheerio Heuristic Table Parser       │
        └─────────────────────┬─────────────────────┘
                              │
                     Success? ├────────► Return Tier 2
                              │          (source: 'cheerio', dataSource: 'scraped')
                         NO   │
                              ▼
        ┌───────────────────────────────────────────┐
        │                  Tier 3                   │
        │       Synthetic Sizing Mock Fallback       │
        └─────────────────────┬─────────────────────┘
                              │
                              ▼
                       Return Tier 3
        (source: 'synthetic', dataSource: 'cached', hasPublishedMeasurements: false)
```

### 2.1 Tier 1: Live Gemini AI Parser

#### 2.1.1 Activation Pre-conditions
Tier 1 activates **only** when all of the following hold:
1. `process.env.GEMINI_API_KEY` (or `process.env.GOOGLE_API_KEY`) is defined and contains a non-empty string.
2. The request provides raw `text`, `html`, or a URL whose HTML content was successfully fetched.

#### 2.1.2 Preprocessing & Token Optimization
Sending full raw HTML pages (often 500KB to 2MB due to scripts, inline SVGs, base64 images, and tracking pixels) to Gemini causes excessive latency, token exhaustion, and context window pollution.
Before invoking Gemini:
- If input is raw `text`: Pass directly to prompt (trimmed to max 30,000 characters).
- If input is `html` (or fetched from `url`): Pre-clean the HTML using Cheerio or regex:
  - Remove all `<script>`, `<style>`, `<svg>`, `<noscript>`, `<iframe>`, and `<link>` elements.
  - Remove HTML comments (`<!-- ... -->`).
  - Strip inline base64 image data (`src="data:image/..."`).
  - Isolate high-relevance sections if present: elements matching `table`, `[class*="size"]`, `[class*="chart"]`, `[class*="measurement"]`, `[id*="size"]`, `main`, `article`.
  - Cap cleaned markup to a sensible token budget (~40,000 characters).

#### 2.1.3 Model & Structured Schema Invocation
- **SDK**: `@google/genai` (Google's current official standard) or `@google/generative-ai`.
- **Model**: `gemini-2.5-flash` (or `gemini-1.5-flash` / `gemini-2.0-flash`).
- **Config**:
  - `temperature: 0.1` (low temperature for deterministic, factual parsing).
  - `responseMimeType: 'application/json'`.
  - Structured schema requesting:
    - `brand`: string
    - `title`: string
    - `garmentType`: `'shirt' | 't-shirt' | 'trouser' | 'jeans' | 'jacket' | 'hoodie' | 'dress' | 'shorts'`
    - `detectedUnit`: `'cm' | 'in' | 'unknown'`
    - `isFlatMeasurement`: boolean (pit-to-pit / half-width)
    - `sizes`: array of objects `{ sizeLabel: string, chest?: string, waist?: string, hip?: string, shoulder?: string, sleeve?: string, length?: string, inseam?: string, neck?: string, thigh?: string }`
  *(Note: Keeping measurement fields as strings in the LLM grammar prevents decoding errors on ranges like `"38-40"` or fractions like `"36 1/2"`)*.

#### 2.1.4 Post-Processing & Validation
- Parse returned JSON.
- Run deterministic normalization on each measurement:
  - Parse ranges (e.g. `"38-40"` -> midpoint `39.0`).
  - Convert inches to cm ($1\text{ in} = 2.54\text{ cm}$).
  - Double flat-lay / pit-to-pit measurements if `isFlatMeasurement` is true.
  - Round all cm values to 1 decimal place: `Math.round(val * 10) / 10`.
- **Tier 1 Acceptance Criteria**:
  - `sizes.length > 0`
  - At least one size entry contains at least one valid numeric measurement > 0.
- If acceptance criteria pass:
  - Set `source = 'gemini'`
  - Set `product.dataSource = 'ai_extracted'`
  - Set `product.hasPublishedMeasurements = true`
  - Set `product.notes = 'Extracted via Gemini AI live size parser'`

#### 2.1.5 Failure Triggers & Transition to Tier 2
Any of the following causes an immediate, clean transition to Tier 2 without throwing an unhandled exception:
- `GEMINI_API_KEY` is not set or empty.
- Google API throws an authentication error (`400`, `401`, `403 Invalid API Key`).
- Google API throws rate limit or quota exceeded (`429 Quota Exceeded`).
- Network timeout / AbortSignal trigger (e.g. > 10 seconds).
- Gemini returns empty sizes array or JSON with zero valid numeric measurements.
- Catastrophic JSON parse failure.
- A warning log is emitted (`console.warn('[Tier 1: Gemini Parser failed]: falling back to Tier 2', err)`).

---

### 2.2 Tier 2: Cheerio Heuristic HTML Table Parser

#### 2.2.1 Activation Pre-conditions
Tier 2 activates when:
1. Tier 1 was skipped (no `GEMINI_API_KEY`), or Tier 1 failed/timed out.
2. The input contains HTML (`html` parameter provided or HTML fetched from `url`).

#### 2.2.2 Extraction Algorithm
1. **Metadata Ingestion**:
   - Parse `<meta property="og:title">` or `<title>`.
   - Parse `<meta property="og:image">` or first product image.
   - Parse `<meta property="og:site_name">` or hostname domain as `brand`.
   - Determine `garmentType` using keyword heuristics (`detectGarmentType(title, description)`).
2. **Table Traversal**:
   - Query all `<table>` elements.
   - Filter for tables containing sizing keywords: `chest`, `bust`, `waist`, `hip`, `length`, `shoulder`, `sleeve`, `inseam`, `size`.
   - **Orientation Detection**:
     - *Standard Table* (sizes in rows): Row 0 contains headers (`<th>` or `<td>`), rows 1..N contain `sizeLabel` in column 0 and measurements in remaining columns.
     - *Transposed Table* (sizes in columns): Row 0 contains size labels (`S`, `M`, `L`, `XL`), subsequent rows contain dimension names in column 0 and measurements across columns.
3. **Synonym & Dimension Mapping**:
   ```typescript
   const HEADER_MAP: Record<string, string> = {
     chest: 'chest',
     bust: 'chest',
     waist: 'waist',
     hip: 'hip',
     hips: 'hip',
     seat: 'hip',
     shoulder: 'shoulder',
     sleeve: 'sleeve',
     arm: 'sleeve',
     length: 'length',
     inseam: 'inseam',
     neck: 'neck',
     collar: 'neck',
     thigh: 'thigh',
   };
   ```
4. **Unit Normalization (`normalizeToCm`)**:
   - Check table header or notes for global unit indication (`cm` vs `in` / `inches`).
   - For each cell string:
     - Detect mixed fractions (`"36 1/2"` -> `36.5`).
     - Detect ranges (`"38-40"` -> `39.0`).
     - If cell or header indicates inches, or if value is in typical inch range (e.g. chest $20 \le \text{val} \le 55$) without `cm`, multiply by 2.54.
     - Round to 1 decimal place: `Math.round(val * 10) / 10`.

#### 2.2.3 Tier 2 Acceptance Criteria & Transition to Tier 3
- If `extractedSizes.length > 0` and at least one size has valid measurements:
  - Set `source = 'cheerio'`
  - Set `product.dataSource = 'scraped'`
  - Set `product.hasPublishedMeasurements = true`
  - Set `product.notes = 'Measurements extracted automatically from page table via Cheerio.'`
  - Return result.
- If no matching tables are found, or `extractedSizes.length === 0`, or an error occurs during parsing:
  - Log warning: `[Tier 2: Cheerio Parser found no valid size table]: falling back to Tier 3`.
  - Proceed immediately to Tier 3.

---

### 2.3 Tier 3: Synthetic Sizing Mock / Heuristic Fallback

#### 2.3.1 Activation Pre-conditions
Tier 3 is the ultimate safety net. It activates whenever:
- Both Tier 1 and Tier 2 failed or yielded zero sizes.
- Or only raw text was provided in an environment without `GEMINI_API_KEY`.
- Or the URL was blocked / anti-bot protected (403, Cloudflare, etc.).

#### 2.3.2 Guarantee of Valid Sizing
Tier 3 **never fails** and **never throws**. It deterministically constructs a complete, valid `GarmentProduct` and size chart conforming to adult apparel proportions:

1. **Garment Type Inversion**:
   - Evaluates URL path, title, or raw text using `detectGarmentType()`.
   - Categories supported: `shirt`, `t-shirt`, `trouser`, `jeans`, `jacket`, `hoodie`, `dress`, `shorts`. Defaults to `'shirt'` if completely ambiguous.
2. **Brand & Title Inversion**:
   - If URL is provided: parses domain (`example.com` -> `'Example'`) and URL slug (`/mens-denim-jacket` -> `'Mens Denim Jacket'`).
   - If raw text is provided: uses first 40 characters or `'Garment Product'`.
   - Defaults brand to `'Online Store'` or `'Generic'`.
3. **Standard Synthetic Grading Matrix**:
   - **Tops** (`shirt`, `t-shirt`, `jacket`, `hoodie`):
     - `S`: Chest 98.0 cm, Shoulder 44.0 cm, Sleeve 62.0 cm, Length 70.0 cm
     - `M`: Chest 104.0 cm, Shoulder 46.0 cm, Sleeve 64.0 cm, Length 72.0 cm
     - `L`: Chest 110.0 cm, Shoulder 48.0 cm, Sleeve 65.0 cm, Length 74.0 cm
     - `XL`: Chest 118.0 cm, Shoulder 50.0 cm, Sleeve 66.0 cm, Length 76.0 cm
     - `XXL`: Chest 126.0 cm, Shoulder 52.0 cm, Sleeve 67.0 cm, Length 78.0 cm
   - **Bottoms** (`trouser`, `jeans`, `shorts`):
     - `30`: Waist 79.0 cm, Hip 96.0 cm, Inseam 80.0 cm
     - `32`: Waist 84.0 cm, Hip 101.0 cm, Inseam 81.0 cm
     - `34`: Waist 89.0 cm, Hip 106.0 cm, Inseam 81.0 cm
     - `36`: Waist 94.0 cm, Hip 111.0 cm, Inseam 82.0 cm
   - **Dresses** (`dress`):
     - `S`: Chest/Bust 88.0 cm, Waist 68.0 cm, Hip 94.0 cm, Length 105.0 cm
     - `M`: Chest/Bust 94.0 cm, Waist 74.0 cm, Hip 100.0 cm, Length 107.0 cm
     - `L`: Chest/Bust 100.0 cm, Waist 80.0 cm, Hip 106.0 cm, Length 109.0 cm
     - `XL`: Chest/Bust 108.0 cm, Waist 88.0 cm, Hip 114.0 cm, Length 111.0 cm
4. **Metadata & Status**:
   - `source = 'synthetic'`
   - `product.dataSource = 'cached'`
   - `product.hasPublishedMeasurements = false`
   - `product.notes = 'Brand size chart not published or unextractable. Standard synthetic grading estimates provided.'`

---

## 3. Multi-Input API Route Design (`src/app/api/parse-product/route.ts`)

### 3.1 Route Specification & HTTP Methods

| Parameter | Value |
|---|---|
| **Path** | `/api/parse-product` |
| **Methods** | `POST`, `OPTIONS` |
| **Content-Type** | `application/json` |
| **CORS Support** | Wildcard `*` for Chrome extension (`chrome-extension://*`) and local development |

### 3.2 Request Contract

#### TypeScript Interface:
```typescript
export interface ParseProductRequest {
  url?: string;
  text?: string;
  html?: string;
}
```

#### Validation Rules:
1. Body must be a valid JSON object.
2. At least one of `url`, `text`, or `html` must be defined and contain a non-empty string after trimming.
3. If all fields are undefined, null, or empty string:
   - Return **HTTP 400 Bad Request**:
     ```json
     {
       "success": false,
       "error": "At least one input (url, text, or html) is required"
     }
     ```
4. If body cannot be parsed as JSON:
   - Return **HTTP 400 Bad Request**:
     ```json
     {
       "success": false,
       "error": "Invalid JSON in request body"
     }
     ```

### 3.3 Response Contract (Dual-Compatibility Format)

To satisfy the dispatch task requirement (`{ success: true, source: 'gemini' | 'cheerio' | 'synthetic', brand?: string, category?: string, sizes: [...] }`) AND ensure backward compatibility with `src/app/page.tsx` line 168 (`res.product`) and `PROJECT.md` line 57, the route must return the unified payload below:

```typescript
export type ParseSource = 'gemini' | 'cheerio' | 'synthetic';

export interface ParseProductSuccessResponse {
  success: true;
  source: ParseSource;
  brand: string;
  category: GarmentType;
  sizes: GarmentSize[];
  product: GarmentProduct;
}

export interface ParseProductErrorResponse {
  success: false;
  error: string;
}

export type ParseProductResponse = ParseProductSuccessResponse | ParseProductErrorResponse;
```

#### Field Mapping & Harmonization:
| Prompt Field | Source | GarmentProduct Equivalent | Notes |
|---|---|---|---|
| `success` | `true` | `success` | Always boolean |
| `source` | `'gemini' \| 'cheerio' \| 'synthetic'` | Maps to `dataSource` | Direct tier origin |
| `brand` | Extracted brand name | `product.brand` | e.g. "Zara", "Levi's" |
| `category` | Inferred `GarmentType` | `product.garmentType` | e.g. "shirt", "jeans" |
| `sizes` | `GarmentSize[]` | `product.availableSizes` | Guaranteed valid array |
| `product` | Complete `GarmentProduct` | Self | Full object for main UI |

#### Example 200 OK Response (Tier 1: Gemini):
```json
{
  "success": true,
  "source": "gemini",
  "brand": "Zara",
  "category": "shirt",
  "sizes": [
    {
      "sizeLabel": "S",
      "measurements": {
        "chest": 98.0,
        "waist": 82.0,
        "shoulder": 44.0,
        "sleeve": 62.0,
        "length": 70.0
      }
    },
    {
      "sizeLabel": "M",
      "measurements": {
        "chest": 104.0,
        "waist": 88.0,
        "shoulder": 46.0,
        "sleeve": 64.0,
        "length": 72.0
      }
    }
  ],
  "product": {
    "id": "garment-1700000000000",
    "url": "https://www.zara.com/us/en/linen-shirt-p038.html",
    "title": "Linen Casual Shirt",
    "brand": "Zara",
    "imageUrl": "https://static.zara.net/photos/shirt.jpg",
    "garmentType": "shirt",
    "availableSizes": [
      {
        "sizeLabel": "S",
        "measurements": { "chest": 98.0, "waist": 82.0, "shoulder": 44.0, "sleeve": 62.0, "length": 70.0 }
      },
      {
        "sizeLabel": "M",
        "measurements": { "chest": 104.0, "waist": 88.0, "shoulder": 46.0, "sleeve": 64.0, "length": 72.0 }
      }
    ],
    "hasPublishedMeasurements": true,
    "dataSource": "ai_extracted",
    "notes": "Extracted via Gemini AI live size parser"
  }
}
```

### 3.4 CORS & Preflight Implementation

To allow Chrome extension requests (`Origin: chrome-extension://<extension_id>`), the route must support preflight `OPTIONS` and include CORS headers on every response:

```typescript
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
```

Every `NextResponse.json(..., { headers: CORS_HEADERS })` call must include `CORS_HEADERS`.

---

## 4. Test Strategy & Requirements for `scripts/test-gemini-parser.ts`

The test script `scripts/test-gemini-parser.ts` is the definitive automated gate for Milestone 1. It must execute standalone via `npx tsx scripts/test-gemini-parser.ts`, producing deterministic assertion results and a zero exit code (`process.exit(0)`) on success, or non-zero (`process.exit(1)`) on any failure.

### 4.1 Required Test Scenarios Matrix

| # | Test Scenario | Input Data | Environment / Condition | Expected Tier / Source | Key Assertions |
|---|---|---|---|---|---|
| **T1** | Raw Unstructured Text (Live AI) | Messy conversational text with inches & ranges | `GEMINI_API_KEY` present | Tier 1 (`gemini`) | `source === 'gemini'`, `sizes.length >= 3`, chest converted to cm (e.g. 38" -> 96.5 cm), 1 decimal place |
| **T2** | Raw HTML Table Extraction | HTML `<table>` with inches / cm headers | `GEMINI_API_KEY` unset or present | Tier 1 or Tier 2 (`cheerio`) | `sizes.length === 3`, `waist` & `hip` values populated, measurements > 0 |
| **T3** | Fallback: Missing `GEMINI_API_KEY` with HTML | Clean HTML table string | `GEMINI_API_KEY` deleted from `process.env` | Tier 2 (`cheerio`) | `source === 'cheerio'`, `product.hasPublishedMeasurements === true`, zero crash |
| **T4** | Fallback: Missing `GEMINI_API_KEY` with Plain Text | Unstructured text without HTML table | `GEMINI_API_KEY` deleted from `process.env` | Tier 3 (`synthetic`) | `source === 'synthetic'`, `product.hasPublishedMeasurements === false`, valid standard sizes returned |
| **T5** | Fallback: Invalid `GEMINI_API_KEY` | Plain text + invalid key (`AIzaSy-invalid-dummy-key`) | Mock or dummy key causing 401/400 API failure | Tier 3 (`synthetic`) | Caught gracefully without unhandled rejection; falls back to Tier 3 |
| **T6** | Schema Compliance & Normalization | Mixed unit strings (`"36 1/2"`, `"38-40 in"`, `"102 cm"`) | Any tier output | All tiers | All measurements are positive numbers, rounded to 1 decimal place (`Math.round(x * 10) / 10 === x`) |
| **T7** | Input Validation Edge Cases | Empty `{}` payload, null fields, whitespace-only strings | Direct route/parser function call | N/A (Validation) | Returns `{ success: false, error: ... }` with status 400 |
| **T8** | Transposed HTML Table Support | `<table>` where rows are dimensions and cols are sizes | HTML string | Tier 2 (`cheerio`) | Columns correctly mapped to individual `GarmentSize` objects |

### 4.2 Detailed Test Script Structure

Below is the architectural blueprint for `scripts/test-gemini-parser.ts`:

```typescript
import { parseProductWithFallback, normalizeToCm, parseMeasurementValue } from '../src/lib/gemini-parser';
import { GarmentProduct, GarmentSize } from '../src/types';

// Assertion helpers
function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

function assertNumberClose(actual: number | undefined, expected: number, tolerance = 0.5, name = 'value') {
  assert(actual !== undefined, `Expected ${name} to be defined, got undefined`);
  const diff = Math.abs((actual as number) - expected);
  assert(diff <= tolerance, `Expected ${name} close to ${expected} (±${tolerance}), got ${actual}`);
}

async function runAllTests() {
  console.log('====================================================');
  console.log('🧪 RUNNING MILISTONE 1 GEMINI PARSER TEST HARNESS');
  console.log('====================================================\n');

  const originalApiKey = process.env.GEMINI_API_KEY;

  // ----------------------------------------------------
  // Test 1: Raw Unstructured Text Parsing
  // ----------------------------------------------------
  console.log('Test 1: Parsing Raw Unstructured Text...');
  const sampleText = `
    Classic Oxford Button-Down Shirt
    Material: 100% Organic Cotton. Brand: Ralph Lauren
    Size Specifications:
    Small (S): Fits chest 36-38 inches, neck 14.5", sleeve length 32"
    Medium (M): Fits chest 39-41 inches, neck 15.5", sleeve length 33"
    Large (L): Fits chest 42-44 inches, neck 16.5", sleeve length 34"
    X-Large (XL): Fits chest 45-47 inches, neck 17.5", sleeve length 35"
  `;

  if (process.env.GEMINI_API_KEY) {
    console.log('  -> Live GEMINI_API_KEY detected. Testing Tier 1 Live AI Parser...');
    const res1 = await parseProductWithFallback({ text: sampleText });
    assert(res1.success === true, 'Test 1: Expected success === true');
    assert(res1.source === 'gemini', `Test 1: Expected source === 'gemini', got '${res1.source}'`);
    assert(res1.sizes.length >= 4, `Test 1: Expected >= 4 sizes, got ${res1.sizes.length}`);

    // Verify chest cm conversion: 36-38" midpoint = 37" * 2.54 = 93.98 -> ~94.0 cm
    const sizeS = res1.sizes.find(s => s.sizeLabel.toUpperCase().includes('S'));
    assert(sizeS !== undefined, 'Test 1: Size S must exist');
    assertNumberClose(sizeS?.measurements.chest, 94.0, 2.0, 'Size S Chest (cm)');
    console.log('  ✅ Test 1 Passed (Live Gemini parsing & cm conversion verified)');
  } else {
    console.log('  -> No GEMINI_API_KEY set. Verifying graceful text fallback to Tier 3...');
    const res1 = await parseProductWithFallback({ text: sampleText });
    assert(res1.success === true, 'Test 1 Fallback: Expected success === true');
    assert(res1.source === 'synthetic', `Test 1 Fallback: Expected source === 'synthetic', got '${res1.source}'`);
    assert(res1.sizes.length > 0, 'Test 1 Fallback: Expected non-empty fallback sizes');
    console.log('  ✅ Test 1 Fallback Passed (Gracefully returned Tier 3 synthetic sizing)');
  }

  // ----------------------------------------------------
  // Test 2: Raw HTML Table Parsing (Cheerio / Tier 2)
  // ----------------------------------------------------
  console.log('\nTest 2: Parsing Raw HTML Table (Standard Rows)...');
  const sampleHtmlTable = `
    <html>
      <head><title>Men's Slim Fit Chino Pants | Zara</title></head>
      <body>
        <h1>Men's Slim Fit Chino Pants</h1>
        <table class="size-guide-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Waist (in)</th>
              <th>Hip (in)</th>
              <th>Inseam (in)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>30</td><td>30</td><td>38</td><td>32</td></tr>
            <tr><td>32</td><td>32</td><td>40</td><td>32</td></tr>
            <tr><td>34</td><td>34</td><td>42</td><td>32</td></tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  // Temporarily unset key to force Tier 2 Cheerio test
  delete process.env.GEMINI_API_KEY;
  const res2 = await parseProductWithFallback({ html: sampleHtmlTable });
  assert(res2.success === true, 'Test 2: Expected success === true');
  assert(res2.source === 'cheerio', `Test 2: Expected source === 'cheerio', got '${res2.source}'`);
  assert(res2.sizes.length === 3, `Test 2: Expected 3 sizes, got ${res2.sizes.length}`);

  // Check 30 Waist in cm: 30 * 2.54 = 76.2 cm
  const size30 = res2.sizes.find(s => s.sizeLabel === '30');
  assert(size30 !== undefined, 'Test 2: Size 30 must exist');
  assertNumberClose(size30?.measurements.waist, 76.2, 0.5, 'Size 30 Waist (cm)');
  // Check 32 Hip in cm: 40 * 2.54 = 101.6 cm
  const size32 = res2.sizes.find(s => s.sizeLabel === '32');
  assertNumberClose(size32?.measurements.hip, 101.6, 0.5, 'Size 32 Hip (cm)');
  console.log('  ✅ Test 2 Passed (Cheerio table extraction & unit normalization verified)');

  // ----------------------------------------------------
  // Test 3: Fallback when GEMINI_API_KEY is Unset
  // ----------------------------------------------------
  console.log('\nTest 3: Fallback Behavior with GEMINI_API_KEY Unset...');
  delete process.env.GEMINI_API_KEY;
  
  // Sub-test 3A: HTML Table with no key -> Tier 2
  const res3a = await parseProductWithFallback({ html: sampleHtmlTable });
  assert(res3a.source === 'cheerio', `Test 3A: Expected source === 'cheerio', got ${res3a.source}`);
  assert(res3a.product.hasPublishedMeasurements === true, 'Test 3A: hasPublishedMeasurements must be true');

  // Sub-test 3B: Unstructured text with no key -> Tier 3
  const res3b = await parseProductWithFallback({ text: 'Some random text without any tables or measurements' });
  assert(res3b.source === 'synthetic', `Test 3B: Expected source === 'synthetic', got ${res3b.source}`);
  assert(res3b.product.hasPublishedMeasurements === false, 'Test 3B: hasPublishedMeasurements must be false');
  assert(res3b.sizes.length > 0, 'Test 3B: Must return valid synthetic sizing array');
  console.log('  ✅ Test 3 Passed (All key-missing fallbacks executed cleanly without errors)');

  // ----------------------------------------------------
  // Test 4: Fallback when GEMINI_API_KEY is Invalid
  // ----------------------------------------------------
  console.log('\nTest 4: Fallback Behavior with Invalid GEMINI_API_KEY...');
  process.env.GEMINI_API_KEY = 'AIzaSy-INVALID-DUMMY-KEY-1234567890';
  
  // Feeding unstructured text: Gemini should fail with 400/401 -> caught -> falls back to Tier 3
  const res4 = await parseProductWithFallback({ text: 'Men Casual Hoodie - Sizes S, M, L available.' });
  assert(res4.success === true, 'Test 4: Expected success === true despite bad API key');
  assert(res4.source === 'synthetic' || res4.source === 'cheerio', `Test 4: Expected fallback source, got ${res4.source}`);
  assert(res4.sizes.length > 0, 'Test 4: Fallback sizes array must not be empty');
  console.log('  ✅ Test 4 Passed (Invalid API key caught gracefully, returned valid fallback)');

  // Restore API key
  if (originalApiKey) {
    process.env.GEMINI_API_KEY = originalApiKey;
  } else {
    delete process.env.GEMINI_API_KEY;
  }

  // ----------------------------------------------------
  // Test 5: Output Schema & Normalization Precision
  // ----------------------------------------------------
  console.log('\nTest 5: Validating Schema Compliance and 1-Decimal cm Normalization...');
  const testSizes = res2.sizes;
  for (const s of testSizes) {
    assert(typeof s.sizeLabel === 'string' && s.sizeLabel.length > 0, `Invalid sizeLabel: ${s.sizeLabel}`);
    assert(typeof s.measurements === 'object' && s.measurements !== null, 'Measurements must be an object');
    for (const [key, val] of Object.entries(s.measurements)) {
      if (val !== undefined) {
        assert(typeof val === 'number' && !isNaN(val), `Measurement ${key} must be a number`);
        assert(val > 0, `Measurement ${key} must be positive (> 0), got ${val}`);
        // Assert at most 1 decimal place
        const rounded = Math.round(val * 10) / 10;
        assert(Math.abs(val - rounded) < 0.0001, `Measurement ${key}=${val} is not rounded to 1 decimal place`);
      }
    }
  }
  console.log('  ✅ Test 5 Passed (All sizes conform strictly to GarmentSize schema and 1-decimal cm normalization)');

  // ----------------------------------------------------
  // Test 6: Input Validation (Empty payload / invalid inputs)
  // ----------------------------------------------------
  console.log('\nTest 6: Validating Input Rejection on Empty Payload...');
  try {
    await parseProductWithFallback({});
    assert(false, 'Expected error on empty input {}');
  } catch (err: any) {
    assert(err.message.includes('At least one input'), 'Expected validation error message');
    console.log('  ✅ Test 6 Passed (Empty input correctly rejected)');
  }

  console.log('\n====================================================');
  console.log('🎉 ALL GEMINI PARSER TESTS PASSED SUCCESSFULLY! ✨');
  console.log('====================================================\n');
}

runAllTests().catch((err) => {
  console.error('\n💥 FATAL TEST ERROR:', err);
  process.exit(1);
});
```

---

## 5. Implementation Recommendations for Worker 1

### 5.1 Package Installation
Install `@google/genai` (recommended by Explorer 2 for modern Gemini 2.5 Flash / structured schemas):
```bash
npm install @google/genai
```

### 5.2 Create `src/lib/gemini-parser.ts`
Implement:
1. `isGeminiConfigured(): boolean`: Checks `Boolean(process.env.GEMINI_API_KEY?.trim())`.
2. `parseWithGemini({ text, html, url }: ParseRequest): Promise<ParsedGarmentData | null>`:
   - Wrapped in 10-second timeout.
   - Cleans HTML before token consumption.
   - Uses `config.responseSchema` with strings for measurement properties.
   - Catches any API key, rate-limit, network, or schema errors and returns `null`.
3. `parseWithCheerio({ html, url }: ParseRequest): Promise<ParsedGarmentData | null>`:
   - Extends the existing table extraction from `src/lib/scraper.ts`.
   - Supports both standard tables and transposed tables.
   - Uses `normalizeToCm()` with range averaging (`"38-40"` -> `39.0`) and 1 decimal place rounding.
4. `generateSyntheticGarment(input: ParseRequest): ParsedGarmentData`:
   - Detects `garmentType` from input title/URL/text.
   - Generates standard proportional sizing matching `generateFallbackSizes(garmentType)`.
   - Sets `hasPublishedMeasurements = false`.
5. `parseProductWithFallback(params: ParseProductRequest): Promise<ParseProductResult>`:
   - Executes the 3-tier cascade: Tier 1 -> Tier 2 -> Tier 3.
   - Assembles both prompt-required fields (`source`, `brand`, `category`, `sizes`) and `product: GarmentProduct`.

### 5.3 Upgrade `src/app/api/parse-product/route.ts`
1. Add `OPTIONS` handler with CORS headers (`Access-Control-Allow-Origin: *`, `Methods: GET, POST, OPTIONS`).
2. Add input validation in `POST`:
   - Check `!url && !text && !html`. If all missing, return HTTP 400.
3. Call `parseProductWithFallback({ url, text, html })`.
4. Return HTTP 200 with JSON:
   `{ success: true, source, brand, category, sizes, product }` with CORS headers.

### 5.4 Create `scripts/test-gemini-parser.ts`
Implement the test harness detailed in Section 4. Add test script to `package.json`:
`"test:parser": "npx tsx scripts/test-gemini-parser.ts"`.
