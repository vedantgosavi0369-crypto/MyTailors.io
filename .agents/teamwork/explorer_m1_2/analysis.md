# Analysis: Gemini SDK Integration, Structured Schema & Normalization Architecture

**Author**: Explorer 2 (Milestone 1 — Live Gemini AI Size Chart Parser)  
**Date**: 2026-11-11  
**Target Module**: `src/lib/gemini-parser.ts`  
**Related Route**: `src/app/api/parse-product/route.ts`  
**Target Types**: `src/types/index.ts` (`GarmentProduct`, `GarmentSize`, `GarmentType`)

---

## Executive Summary

This document provides the definitive architectural blueprint for implementing live Gemini AI clothing size chart parsing in `src/lib/gemini-parser.ts`. It resolves the SDK selection question (`@google/genai` vs `@google/generative-ai`), provides a battle-tested structured JSON prompt schema, specifies deterministic measurement normalization logic (inches to cm, range resolution, 1 decimal place rounding, flat-lay detection), and details robust error handling and token optimization (HTML cleaning with Cheerio, timeout control, quota resilience).

---

## 1. SDK Selection: `@google/genai` vs `@google/generative-ai`

### 1.1 Comparison Matrix

| Evaluation Dimension | `@google/genai` (Recommended) | `@google/generative-ai` (Legacy) |
|---|---|---|
| **Release Status** | Active, Official Google Standard (v3.2.0+) | Deprecated / Frozen (v0.24.1) |
| **API Architecture** | Unified client (`GoogleGenAI`) for AI Studio & Vertex AI | Single-purpose AI Studio client |
| **Structured Output Schema** | First-class `config.responseSchema` with native `Type` enum | `generationConfig.responseSchema` with `SchemaType` enum |
| **Model Compatibility** | Full support for Gemini 2.5 Flash, 2.0 Flash, 1.5 Pro | Primarily designed for 1.5 series; legacy features |
| **Node.js Server Runtime** | 100% compatible with Node.js runtime (Next.js default) | Compatible with Node.js and Edge runtime |
| **Project Dry-Run Install** | `added 37 packages in 13s`, 0 conflicts with Next 16 / React 19 | `added 1 package in 2s`, 0 conflicts |
| **Token / Context Efficiency** | Native system instruction & config parameter separation | Combined options in model creation |

### 1.2 Verification & Compatibility Assessment

1. **Next.js 16.4.6 App Router Runtime**:
   Next.js API route handlers (`src/app/api/**/route.ts`) run in the Node.js runtime by default (`export const runtime = 'nodejs';`). `@google/genai` uses `ws`, `protobufjs`, and `google-auth-library`, all of which execute natively in Node.js server environments without any bundling issues.
2. **Server-Side Security**:
   All Gemini SDK imports and invocations occur exclusively within `src/lib/gemini-parser.ts` and `src/app/api/parse-product/route.ts`. `process.env.GEMINI_API_KEY` is never prefixed with `NEXT_PUBLIC_`, ensuring the secret key is never leaked into client-side JavaScript bundles.
3. **Recommendation**:
   **Install `@google/genai`** as the primary SDK:
   ```bash
   npm install @google/genai
   ```
   *(Note: The implementation should also include an internal fallback pattern or clear wrapper so that if an environment lacks `@google/genai`, the same interface can be satisfied).*

### 1.3 Exact Usage Pattern for `@google/genai`

```typescript
import { GoogleGenAI, Type } from '@google/genai';

// Initialize with environment variable or explicit apiKey
const apiKey = process.env.GEMINI_API_KEY?.trim();
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// Execution pattern with structured JSON schema
const response = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: [
    {
      role: 'user',
      parts: [
        {
          text: `Extract the clothing size chart and garment metadata from the following content:\n\n${cleanedInput}`,
        },
      ],
    },
  ],
  config: {
    systemInstruction:
      'You are a high-precision clothing size chart and apparel measurement extractor. ' +
      'Extract all size rows (XS, S, M, L, XL, etc., or numeric waist/chest sizes) and garment dimensions. ' +
      'Return exact measurements as strings as found in the text/table. Identify units (inches or cm).',
    responseMimeType: 'application/json',
    responseSchema: GEMINI_SIZE_CHART_SCHEMA,
    temperature: 0.1, // Minimal temperature for deterministic factual extraction
  },
});
```

---

## 2. Structured JSON Prompt Schema Design

### 2.1 The Schema Typing Challenge: String vs Number for Measurements

A critical real-world problem with e-commerce size charts (Zara, ASOS, H&M, Levi's, etc.) is that table cells rarely contain single clean integers. Instead, cells frequently contain:
- Ranges: `"38-40"`, `"38 - 40"`, `"38 to 40"`, `"38/40"`
- Mixed fractions: `"36 1/2"`, `"34 3/4"`
- Unit suffixes: `"38 in"`, `"102 cm"`, `"32\""`
- Non-measurement indicators: `"-"`, `"N/A"`, `"Regular"`

**Why `Type.STRING` for measurements in `responseSchema`:**
If `responseSchema` constrains measurement properties (`chest`, `waist`, etc.) to `Type.NUMBER`, the Gemini constrained decoding grammar will reject hyphenated ranges like `"38-40"`, causing schema validation failures, truncated outputs, or arbitrary single-number truncation.  
By defining measurement fields as `Type.STRING`, Gemini extracts the exact verbatim text from the chart cell. Then, our deterministic TypeScript normalizer parses ranges, fractions, and units without LLM arithmetic errors or hallucination.

### 2.2 Complete `@google/genai` Schema Definition

```typescript
import { Type } from '@google/genai';

export const GEMINI_SIZE_CHART_SCHEMA = {
  type: Type.OBJECT,
  description: 'Extracted clothing size chart, garment measurements, and metadata',
  properties: {
    brand: {
      type: Type.STRING,
      description: 'Brand or retailer name (e.g., "Zara", "ASOS", "H&M", "Levi\'s", or "Unknown")',
    },
    title: {
      type: Type.STRING,
      description: 'Product name or title of the garment',
    },
    garmentType: {
      type: Type.STRING,
      description:
        'Detected garment type: "shirt", "t-shirt", "trouser", "jeans", "jacket", "hoodie", "dress", or "shorts"',
    },
    detectedUnit: {
      type: Type.STRING,
      description:
        'Primary measurement unit found in chart headers, notes, or cells: "cm", "in", or "unknown"',
    },
    isFlatMeasurement: {
      type: Type.BOOLEAN,
      description:
        'True if the chart explicitly specifies flat lay, half-measurement, width, or pit-to-pit rather than full circumference',
    },
    notes: {
      type: Type.STRING,
      description: 'Any fit advice or sizing notes (e.g. "Oversized fit", "Runs small", "Model is 6\'1 wearing M")',
    },
    sizes: {
      type: Type.ARRAY,
      description: 'List of all extracted size rows with their associated measurements',
      items: {
        type: Type.OBJECT,
        properties: {
          sizeLabel: {
            type: Type.STRING,
            description: 'Size identifier, e.g., "XS", "S", "M", "L", "XL", "XXL", "30", "32", "34", "38R"',
          },
          chest: {
            type: Type.STRING,
            description: 'Chest or bust circumference / width (e.g., "38-40", "102", "42.5")',
          },
          waist: {
            type: Type.STRING,
            description: 'Waist circumference or width (e.g., "30-32", "81-86")',
          },
          hip: {
            type: Type.STRING,
            description: 'Hip / seat circumference or width (e.g., "38", "98-102")',
          },
          shoulder: {
            type: Type.STRING,
            description: 'Shoulder width or across shoulder measurement',
          },
          sleeve: {
            type: Type.STRING,
            description: 'Sleeve length (from shoulder or center back)',
          },
          length: {
            type: Type.STRING,
            description: 'Garment total length (e.g. back length, body length)',
          },
          inseam: {
            type: Type.STRING,
            description: 'Inseam / inside leg length for trousers, jeans, or shorts',
          },
          neck: {
            type: Type.STRING,
            description: 'Collar / neck circumference (for dress shirts)',
          },
          thigh: {
            type: Type.STRING,
            description: 'Thigh circumference or width',
          },
        },
        required: ['sizeLabel'],
      },
    },
  },
  required: ['sizes', 'garmentType'],
};
```

### 2.3 Intermediate TypeScript Interface for Gemini Output

```typescript
export interface RawGeminiSizeChartOutput {
  brand?: string;
  title?: string;
  garmentType?: string;
  detectedUnit?: 'cm' | 'in' | 'unknown';
  isFlatMeasurement?: boolean;
  notes?: string;
  sizes: Array<{
    sizeLabel: string;
    chest?: string;
    waist?: string;
    hip?: string;
    shoulder?: string;
    sleeve?: string;
    length?: string;
    inseam?: string;
    neck?: string;
    thigh?: string;
  }>;
}
```

---

## 3. Measurement Normalization Architecture

The normalization engine converts raw, messy string outputs into standard `GarmentSize[]` matching `src/types/index.ts` where all numeric values are:
1. Centimeters (`cm`)
2. Numbers (not strings)
3. Rounded to 1 decimal place (`Math.round(val * 10) / 10`)
4. Midpoints of any ranges
5. Doubled if the measurement was flat/half-width

### 3.1 Normalization Pipeline

```
Raw String (e.g. "38 - 40 in")
      │
      ▼
1. Clean & Extract Unit (detected unit = 'in')
      │
      ▼
2. Parse Mixed Fractions ("36 1/2" -> 36.5)
      │
      ▼
3. Range Parsing ("38 - 40" -> min=38, max=40 -> midpoint=39.0)
      │
      ▼
4. Unit Conversion (39.0 in * 2.54 = 99.06 cm)
      │
      ▼
5. Flat Measurement Check (if flat/half -> 99.06 * 2)
      │
      ▼
6. Rounding to 1 Decimal Place (Math.round(99.06 * 10) / 10 = 99.1 cm)
```

### 3.2 Concrete Normalization Implementation

```typescript
import { GarmentSize, GarmentType, GarmentProduct } from '@/types';

/**
 * Parses mixed fraction strings like "36 1/2" or "34 3/4" into decimal numbers.
 */
function parseFraction(str: string): number | null {
  const fractionRegex = /^(\d+)?\s*(\d+)\/(\d+)$/;
  const match = str.trim().match(fractionRegex);
  if (!match) return null;

  const whole = match[1] ? parseFloat(match[1]) : 0;
  const num = parseFloat(match[2]);
  const den = parseFloat(match[3]);
  if (den === 0) return null;
  return whole + (num / den);
}

/**
 * Parses a single measurement string into a number representing the midpoint in the raw unit.
 */
function parseMeasurementValue(raw: string | number): { value: number; explicitUnit?: 'in' | 'cm' } | null {
  if (typeof raw === 'number') {
    return isNaN(raw) ? null : { value: raw };
  }
  if (!raw || typeof raw !== 'string') return null;

  let clean = raw.trim().toLowerCase();

  // Detect explicit unit in individual string
  let explicitUnit: 'in' | 'cm' | undefined = undefined;
  if (clean.includes('cm')) {
    explicitUnit = 'cm';
    clean = clean.replace(/cm/g, '').trim();
  } else if (clean.includes('in') || clean.includes('inch') || clean.includes('"') || clean.includes('”')) {
    explicitUnit = 'in';
    clean = clean.replace(/inches|inch|in|"|”/g, '').trim();
  }

  // Remove surrounding parenthesis or qualifiers
  clean = clean.replace(/[()]/g, '').trim();

  // Check for range patterns: "38-40", "38 - 40", "38 to 40", "38/40", "38–40"
  const rangeMatch = clean.match(/^([\d.\s/]+?)\s*(?:-|–|—|to|\/)\s*([\d.\s/]+)$/i);
  if (rangeMatch) {
    const minVal = parseFraction(rangeMatch[1]) ?? parseFloat(rangeMatch[1]);
    const maxVal = parseFraction(rangeMatch[2]) ?? parseFloat(rangeMatch[2]);

    if (!isNaN(minVal) && !isNaN(maxVal)) {
      // Validate reasonable range (e.g. max >= min and gap < 30)
      if (maxVal >= minVal && (maxVal - minVal) <= 30) {
        return { value: (minVal + maxVal) / 2, explicitUnit };
      }
      return { value: minVal, explicitUnit };
    }
  }

  // Check for fraction: "36 1/2"
  const fractionVal = parseFraction(clean);
  if (fractionVal !== null && !isNaN(fractionVal)) {
    return { value: fractionVal, explicitUnit };
  }

  // Check for simple float/int
  const numMatch = clean.match(/([\d.]+)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    if (!isNaN(val)) {
      return { value: val, explicitUnit };
    }
  }

  return null;
}

/**
 * Determines whether a measurement dimension value should be converted from inches to cm.
 */
function shouldConvertToCm(
  dimension: string,
  value: number,
  explicitUnit?: 'in' | 'cm',
  chartUnit?: 'cm' | 'in' | 'unknown'
): boolean {
  // If string or chart explicitly specifies unit
  if (explicitUnit === 'cm') return false;
  if (explicitUnit === 'in') return true;
  if (chartUnit === 'cm') return false;
  if (chartUnit === 'in') return true;

  // Heuristic unit detection based on human adult body dimension ranges
  switch (dimension) {
    case 'chest':
    case 'waist':
    case 'hip':
      // Values between 20 and 60 are almost universally inches (20-60 cm would be dolls or infants)
      return value >= 20 && value <= 60;
    case 'shoulder':
      return value >= 12 && value <= 24;
    case 'sleeve':
      return value >= 16 && value <= 38;
    case 'length':
      return value >= 18 && value <= 48;
    case 'inseam':
      return value >= 20 && value <= 38;
    case 'neck':
      return value >= 12 && value <= 22;
    case 'thigh':
      return value >= 16 && value <= 36;
    default:
      return value < 60;
  }
}

/**
 * Normalizes a raw measurement into centimeters rounded to 1 decimal place.
 */
export function normalizeMeasurementToCm(
  dimension: string,
  raw: string | number | undefined,
  chartUnit?: 'cm' | 'in' | 'unknown',
  isFlatMeasurement: boolean = false
): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;

  const parsed = parseMeasurementValue(raw);
  if (!parsed) return undefined;

  let val = parsed.value;

  // Convert inches to centimeters if needed
  if (shouldConvertToCm(dimension, val, parsed.explicitUnit, chartUnit)) {
    val = val * 2.54;
  }

  // If chart represents flat-lay / half-measurements (pit-to-pit, half-waist, half-hip)
  if (isFlatMeasurement && ['chest', 'waist', 'hip', 'thigh'].includes(dimension)) {
    val = val * 2;
  }

  // Round to exactly 1 decimal place
  return Math.round(val * 10) / 10;
}
```

### 3.3 GarmentType Mapping & Sanitization

Gemini might detect synonymous garment types (e.g., `"pants"` instead of `"trouser"`, `"tee"` instead of `"t-shirt"`, `"coat"` instead of `"jacket"`). We map these directly to the validated union `GarmentType`:

```typescript
export function sanitizeGarmentType(input?: string): GarmentType {
  if (!input) return 'shirt';
  const clean = input.toLowerCase().trim();

  if (clean.includes('jean') || clean.includes('denim')) return 'jeans';
  if (clean.includes('trouser') || clean.includes('pant') || clean.includes('chino') || clean.includes('slack')) return 'trouser';
  if (clean.includes('short')) return 'shorts';
  if (clean.includes('hoodie') || clean.includes('sweatshirt')) return 'hoodie';
  if (clean.includes('jacket') || clean.includes('coat') || clean.includes('blazer') || clean.includes('outerwear')) return 'jacket';
  if (clean.includes('t-shirt') || clean.includes('tee') || clean.includes('t shirt')) return 't-shirt';
  if (clean.includes('dress') || clean.includes('gown') || clean.includes('skirt')) return 'dress';
  if (clean.includes('shirt') || clean.includes('oxford') || clean.includes('button')) return 'shirt';

  return 'shirt';
}
```

---

## 4. Error Handling & Token/Context Optimization

### 4.1 Token & Context Management (HTML Cleaning)

Real e-commerce product pages (Zara, ASOS, H&M, etc.) can exceed 1.5MB to 3MB of HTML text. Passing entire raw pages to the Gemini API introduces high latency (5–10s), consumes unnecessary tokens, and degrades extraction accuracy by overwhelming the model with script tags, tracking pixels, SVG icons, and footer boilerplate.

**HTML Cleaning Pipeline (using Cheerio)**:
1. Strip non-content and media tags: `$('script, style, noscript, svg, img, iframe, link, meta, video, audio, canvas, footer, nav, header').remove()`.
2. Strip DOM comments.
3. Remove heavy `data-*`, `aria-*`, and `style` attributes.
4. Extract targeted size containers: Search for elements matching `table`, `[class*="size"]`, `[id*="size"]`, `[class*="chart"]`, `[id*="chart"]`, `[class*="measurement"]`, `[class*="fit"]`.
5. If targeted containers exist, extract their HTML/text. If none are isolated, extract stripped body text.
6. Truncate context payload to a maximum of 35,000 characters (~8,000 tokens), providing ample context for any size chart while keeping API latency under 1.5 seconds.

```typescript
import * as cheerio from 'cheerio';

export function cleanHtmlForGemini(html: string): string {
  const $ = cheerio.load(html);

  // 1. Remove scripts, styles, SVGs, images, embeds
  $('script, style, noscript, svg, img, iframe, link, meta, video, audio, canvas, head, footer, nav').remove();

  // 2. Remove comments
  $('*').contents().filter((_, el) => el.type === 'comment').remove();

  // 3. Remove heavy inline attributes
  $('*').each((_, el) => {
    const attribs = (el as any).attribs;
    if (attribs) {
      for (const attr of Object.keys(attribs)) {
        if (attr.startsWith('data-') || attr.startsWith('aria-') || attr === 'style') {
          delete attribs[attr];
        }
      }
    }
  });

  // 4. Targeted size container selection
  const sizeContainers = $('table, [class*="size"], [id*="size"], [class*="chart"], [id*="chart"], [class*="measurement"], [class*="fit"]');
  const title = $('meta[property="og:title"]').attr('content') || $('title').text() || $('h1').first().text() || '';

  if (sizeContainers.length > 0) {
    const containerHtml = sizeContainers
      .map((_, el) => $.html(el))
      .get()
      .join('\n');
    return `Product Title: ${title.trim()}\n\nSize Chart Content:\n${containerHtml}`.slice(0, 35000);
  }

  // 5. Fallback: Stripped body text
  const bodyText = ($('body').text() || $.text()).replace(/\s+/g, ' ').trim();
  return `Product Title: ${title.trim()}\n\nPage Content:\n${bodyText}`.slice(0, 35000);
}
```

### 4.2 Comprehensive Error Handling Strategy

| Error Condition | Symptoms / Triggers | Handling Strategy | Fallback Action |
|---|---|---|---|
| **API Key Missing** | `!process.env.GEMINI_API_KEY` or empty string | Check before initiating SDK call. Emit `console.warn('[gemini-parser] GEMINI_API_KEY is not configured; using heuristic fallback')`. | Immediate fallback to Tier 2 (Cheerio) or Tier 3 (mock). Zero network calls. |
| **Timeout (Hang)** | Remote API takes > 8,000ms | Wrap SDK call in `Promise.race()` with an 8,000ms timeout or `AbortSignal.timeout(8000)`. | Catch timeout error, log warning, gracefully degrade to Tier 2. |
| **Quota Exceeded (429)** | Google API returns 429 `RESOURCE_EXHAUSTED` | Catch error, check for code `429` or string `RESOURCE_EXHAUSTED`. | Log quota warning, return fallback sizes with explanatory note in product metadata. |
| **Invalid / Truncated JSON** | Output contains markdown fences or truncated JSON syntax | Clean markdown fences: `.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()`. Wrap in `try/catch`. | If `JSON.parse` fails, attempt regex extraction or fall back to Tier 2. |
| **Empty Size Extraction** | Model succeeds but returns `sizes: []` | Validate `parsed.sizes && parsed.sizes.length > 0`. | If `sizes` is empty, fall back to Tier 2 (Cheerio table scraper). |
| **Network / DNS Failure** | Socket hang up, DNS resolution failure | Enclosed within top-level `try/catch` in `gemini-parser.ts`. | Never let exceptions escape to Next.js route handler. Always return fallback product. |

### 4.3 Clean Markdown JSON Stripper

```typescript
export function safeParseJson<T>(rawText: string): T | null {
  try {
    // Strip markdown code fences if present
    let cleaned = rawText.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
    }
    return JSON.parse(cleaned) as T;
  } catch (err) {
    console.warn('[gemini-parser] JSON parse failed on Gemini response:', err);
    return null;
  }
}
```

---

## 5. End-to-End Function Contract for `src/lib/gemini-parser.ts`

The module should export the following core function signature:

```typescript
export interface ParseGeminiOptions {
  url?: string;
  text?: string;
  html?: string;
  timeoutMs?: number;
}

export interface GeminiParseResult {
  success: boolean;
  product: GarmentProduct;
  source: 'ai_extracted' | 'scraped' | 'cached';
  error?: string;
}

/**
 * Primary entry point for size chart extraction.
 * Executes live Gemini parsing with Cheerio cleaning and graceful multi-tier fallback.
 */
export async function parseWithGemini(options: ParseGeminiOptions): Promise<GeminiParseResult>;
```

---

## 6. Concrete Recommendations for Worker

1. **Package Installation**: Run `npm install @google/genai`.
2. **File Structure**:
   - Create `src/lib/gemini-parser.ts` containing:
     - `@google/genai` client initialization
     - `GEMINI_SIZE_CHART_SCHEMA`
     - `cleanHtmlForGemini`
     - `normalizeMeasurementToCm`
     - `parseMeasurementValue`
     - `parseWithGemini`
   - Update `src/app/api/parse-product/route.ts` to accept `{ url, text, html }`, invoke `parseWithGemini`, and fall back to `parseProductUrl(url)` or `generateFallbackSizes()`.
3. **Verification**: Create a test script `scripts/test-gemini-parser.ts` that runs offline (mocked) and online (with `GEMINI_API_KEY` if available) to verify:
   - Range strings `"38-40"` parse to midpoint `39.0`
   - Inches convert to cm (`39 * 2.54 = 99.1`)
   - Unset `GEMINI_API_KEY` falls back cleanly without crash
   - Cleaned HTML reduces token footprint.
