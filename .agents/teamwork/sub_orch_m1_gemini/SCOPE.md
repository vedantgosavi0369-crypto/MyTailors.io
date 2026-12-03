# SCOPE: Milestone 1 — Live Gemini AI Size Chart Parser

## Mission
Implement live Gemini API size chart parsing using `@google/genai` or `@google/generative-ai` to parse unstructured or messy size charts from product URLs, raw text, and HTML snippets. Ensure graceful 3-tier fallback to heuristic table parser or mock data when `GEMINI_API_KEY` is absent or API requests fail.

## Features Owned
- F1: Gemini AI Size Chart Parser
- F2: Parser 3-Tier Fallback
- F3: Multi-input Parse Endpoint (`/api/parse-product` accepting `{ url, text, html }`)

## Write Ownership
- `src/lib/gemini-parser.ts`
- `src/app/api/parse-product/route.ts`
- `package.json` (installing `@google/genai` or `@google/generative-ai`)
- Dedicated tests: `scripts/test-gemini-parser.ts` (or `tests/unit/gemini-parser.test.ts`)

## Mandatory Constraints & Requirements
- When `GEMINI_API_KEY` is not provided in environment or API fails/times out, parser MUST gracefully fall back to heuristic Cheerio scraper or mock data with zero unhandled crashes.
- Output measurements MUST be normalized to centimeters (`cm`) as numbers rounded to 1 decimal place.
- All implementations must be genuine. DO NOT CHEAT. DO NOT hardcode test results.
