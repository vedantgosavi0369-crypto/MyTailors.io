# Explorer Synthesis: Milestone 1 (Live Gemini AI Size Chart Parser)

## Executive Summary
All three explorers have concluded their technical investigations with 100% consensus on architecture, SDK selection, schema design, fallback cascade, and test specifications.

## 1. Consensus Decisions
1. **SDK Package**:
   - Install `@google/genai` (v3.2.0 unified SDK). Verified 100% compatible with Next.js 16.4.6 and React 19.
2. **Schema & Normalization**:
   - Use `@google/genai` structured JSON schema with measurement values typed as strings in schema prompt (`"38-40"`, `"36 1/2"`, `"32 in"`).
   - In TypeScript, parse fraction strings, range midpoints, multiply inches by 2.54, double flat-lay measurements if applicable, and round to 1 decimal place (`Math.round(val * 10) / 10`).
3. **3-Tier Cascade Fallback**:
   - **Tier 1 (Live Gemini AI)**: When `GEMINI_API_KEY` is present and valid. Strips scripts/styles via Cheerio (<35KB), sends structured prompt to Gemini, returns `source: 'gemini'`, `dataSource: 'ai_extracted'`.
   - **Tier 2 (Cheerio Heuristic Scraper)**: When Gemini is missing, invalid, or fails. Extracts sizing `<table>` rows or transposed columns, returns `source: 'cheerio'`, `dataSource: 'scraped'`.
   - **Tier 3 (Synthetic Sizing Mock)**: When no table exists or only plain text is available without API key. Returns standard proportional sizing based on garment type (`shirt`, `t-shirt`, `jeans`, `dress`, etc.), returns `source: 'synthetic'`, `dataSource: 'cached'`, `hasPublishedMeasurements: false`. Zero crashes guaranteed.
4. **API Route `/api/parse-product`**:
   - `OPTIONS` handler with CORS headers (`Access-Control-Allow-Origin: *`).
   - `POST` handler accepting `{ url?: string, text?: string, html?: string }`. Validates that at least one is provided (400 if none).
   - Response payload: `{ success: true, source, brand, category, sizes, product }` with CORS headers.
5. **Automated Verification**:
   - Implement `scripts/test-gemini-parser.ts` testing 8 distinct test scenarios (plain text parsing, HTML tables, transposed tables, missing key fallback, invalid key fallback, 1-decimal cm normalization, empty payload rejection).
   - Add `"test:parser": "npx tsx scripts/test-gemini-parser.ts"` to `package.json`.

## 2. File Ownership for Worker 1
- `src/lib/gemini-parser.ts` (NEW: core Gemini parser + 3-tier cascade fallback)
- `src/app/api/parse-product/route.ts` (UPGRADE: multi-input `{ url, text, html }`, CORS preflight, dual compatibility)
- `scripts/test-gemini-parser.ts` (NEW: comprehensive test suite)
- `package.json` (UPGRADE: install `@google/genai` and add `"test:parser"` script)
