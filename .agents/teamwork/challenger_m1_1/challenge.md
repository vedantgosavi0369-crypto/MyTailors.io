# Challenge Report: Milestone 1 — Live Gemini AI Size Chart Parser & 3-Tier Cascade

**Agent**: Challenger 1 (`challenger_m1_1`)  
**Role**: Empirical Challenger (critic, specialist)  
**Target Milestone**: Milestone 1  
**Target Files**: `src/lib/gemini-parser.ts`, `src/app/api/parse-product/route.ts`  
**Date**: 2026-11-12  

---

## Challenge Summary

**Overall risk assessment**: **HIGH**  
**Verdict**: **REQUEST_CHANGES**

Empirical stress testing conducted via an independent adversarial harness (`scripts/challenger-m1-stress.ts`) revealed two algorithmic measurement defects in `src/lib/gemini-parser.ts` (one critical sizing calculation error in fraction/range handling, one missing delimiter) and one structural parsing issue with nested layout tables. 

While the 3-tier cascade fallback mechanism and Node.js crash prevention are **solid and resilient** (zero unhandled crashes across all adverse inputs and malformed payloads), the numerical corruption on slash-delimited ranges produces an 11.8x sizing error that breaks size matching. Changes are requested to fix these issues before proceeding to downstream milestones.

---

## Challenges

### [High] Challenge 1: Greedily matched digits in `parseFraction` corrupts slash-delimited size ranges

- **Assumption challenged**: The implementer assumed `parseFraction` regex `/^(\d+)?\s*(\d+)\/(\d+)$/` cleanly differentiates mixed fractions like `"36 1/2"` from slash ranges or non-fractions.
- **Attack scenario**: Real-world e-commerce garments frequently express size intervals or waist/length dimensions as `"38/40"`, `"34/36"`, or `"30/32"` (e.g. EU/US dual sizes or stretch intervals).
- **Verbatim failure**:
  ```ts
  parseFraction("38/40") // Returns 3.2 instead of null
  parseMeasurementValue("38/40") // Returns { value: 3.2 } instead of { value: 39.0 }
  ```
  In regex `/^(\d+)?\s*(\d+)\/(\d+)$/`, the greedy `(\d+)?` group captures the first digit `"3"`, while `(\d+)` captures the second digit `"8"`, and `\/(\d+)` captures `"/40"`. As a result, `whole = 3`, `num = 8`, `den = 40`, yielding $3 + \frac{8}{40} = 3.2$!
  Because `parseFraction` returns a number (`3.2`), `parseMeasurementValue` never reaches Step 2 (Range midpoint calculation).
- **Blast radius**: Catastrophic 11.8x sizing error. An adult chest of 38-40 inches ($99.1\text{ cm}$) becomes $3.2\text{ inches}$ ($8.1\text{ cm}$), completely corrupting the matching engine and recommending impossible sizes.
- **Mitigation**: Mixed fractions must require whitespace between the whole number and numerator:
  ```ts
  const fractionRegex = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/;
  ```
  If no whitespace exists, it should be evaluated strictly as `num/den`. Furthermore, if `num >= den` or `den > 16`, return `null` so `parseMeasurementValue` can properly treat it as a range (`"38/40"` -> midpoint 39.0).

---

### [Medium] Challenge 2: Tilde (`~`) range delimiter ignored, defaulting to lower bound

- **Assumption challenged**: Range delimiters only consist of hyphen, en-dash, em-dash, slash, and the word "to".
- **Attack scenario**: Asian and international retail charts commonly use the tilde (`"~"`) for size intervals (e.g., `"38~40"` or `"76~80 cm"`), as highlighted in the challenge dispatch.
- **Verbatim failure**:
  ```ts
  parseMeasurementValue("38~40") // Returns { value: 38 } instead of { value: 39.0 }
  ```
  `src/lib/gemini-parser.ts:78` defines:
  ```ts
  const rangeMatch = clean.match(/^([\d.\s/]+?)\s*(?:-|–|—|to|\/)\s*([\d.\s/]+)$/i);
  ```
  Because `~` is omitted, `rangeMatch` fails to match, falling back to `clean.match(/([\d.]+)/)`, which extracts only the first number `38`.
- **Blast radius**: Garments with tilde ranges lose midpoint precision, consistently biasing measurements towards the minimum bound by 1–3 cm.
- **Mitigation**: Add `~` to the delimiter group in `src/lib/gemini-parser.ts`:
  ```ts
  const rangeMatch = clean.match(/^([\d.\s/]+?)\s*(?:-|–|—|to|\/|~)\s*([\d.\s/]+)$/i);
  ```

---

### [Medium] Challenge 3: Outer layout tables in nested table structures pollute size extraction

- **Assumption challenged**: `$('table').each(...)` will encounter the relevant size chart table independently.
- **Attack scenario**: E-commerce pages containing layout tables wrapping the size guide:
  ```html
  <table id="layout-outer">
    <tr>
      <td>Description</td>
      <td>
        <table class="size-guide">
          <tr><th>Size</th><th>Chest (cm)</th><th>Waist (cm)</th></tr>
          <tr><td>M</td><td>100</td><td>82</td></tr>
          <tr><td>L</td><td>106</td><td>88</td></tr>
        </table>
      </td>
    </tr>
  </table>
  ```
- **Verbatim failure**: Cheerio visits `#layout-outer` first. `$(table).find('tr')` recursively traverses all descendant rows from both the outer and inner tables. As a result, Cheerio extracts 4 sizes instead of 2, creating phantom size labels `"Description"` and `"Size"` with corrupted dimensions.
- **Blast radius**: Users see garbage size options (e.g., size `"Description"`) in the recommendation UI and extension popup.
- **Mitigation**: In `parseWithCheerio`, skip tables that contain nested tables so only leaf data tables are parsed:
  ```ts
  $('table').each((_, table) => {
    if (extractedSizes.length > 0) return;
    if ($(table).find('table').length > 0) return; // Skip wrapper tables
    ...
  });
  ```

---

## Stress Test Results

| # | Test Scenario | Expected Behavior | Actual Behavior | Result |
|---|---|---|---|---|
| 1 | Standard mixed fraction `"36 1/2"` | 36.5 | 36.5 | **PASS** |
| 2 | Standard mixed fraction `"38 3/4"` | 38.75 | 38.75 | **PASS** |
| 3 | Standalone fraction `"1/4"` | 0.25 | 0.25 | **PASS** |
| 4 | Non-numeric fraction `"invalid/fraction"` | `null` | `null` | **PASS** |
| 5 | String `"NaN"` | `null` | `null` | **PASS** |
| 6 | Divide by zero fraction `"0/0"` & `"1/0"` | `null` (no divide by zero crash) | `null` | **PASS** |
| 7 | Slash range disguised as fraction `"38/40"` | `null` in fraction, 39.0 in range | `3.2` ($3 + 8/40$) | **FAIL** |
| 8 | Spaced range `" 38 - 42.5 "` | Midpoint 40.25 | 40.25 | **PASS** |
| 9 | Word delimiter `"34 to 36"` | Midpoint 35.0 | 35.0 | **PASS** |
| 10 | Unicode dashes `"38–40"`, `"38—40"` | Midpoint 39.0 | 39.0 | **PASS** |
| 11 | Slash range `"38 / 40"` | Midpoint 39.0 | 39.0 | **PASS** |
| 12 | Slash range `"38/40"` | Midpoint 39.0 | 3.2 | **FAIL** |
| 13 | Tilde range `"38~40"` | Midpoint 39.0 | 38.0 | **FAIL** |
| 14 | Inverted range `"40 - 38"` | Falls back to minVal 40.0 | 40.0 | **PASS** |
| 15 | Huge range `"20 - 90"` (>35 diff) | Falls back to minVal 20.0 | 20.0 | **PASS** |
| 16 | XSS / script / SVG injection in HTML | Stripped cleanly, 2 sizes parsed | Scripts/SVGs stripped, 2 sizes parsed | **PASS** |
| 17 | Deeply nested layout tables | Extracts 2 leaf sizes (M, L) | Extracts 4 sizes (swallows outer layout) | **FAIL** |
| 18 | Malformed HTML with missing closing tags | Recovers 3 sizes | Recovers 3 sizes | **PASS** |
| 19 | Non-numeric cells (`N/A`, `TBA`, `--`) | Filters out non-numeric cells | Handled gracefully, valid dims retained | **PASS** |
| 20 | Transposed table with missing headers | Recovers sizes without crash | Recovers 2 sizes | **PASS** |
| 21 | Massive HTML (~1MB scripts/styles/SVGs) | Cleaned <= 35KB, <1000ms | 656 bytes, 47.7ms | **PASS** |
| 22 | Corrupt URL (`not_a_valid_url`) | Handled without crash -> Tier 3 | Graceful synthetic fallback | **PASS** |
| 23 | Unreachable host (`127.0.0.1:59999`) | Caught fetch error -> Tier 3 | Graceful synthetic fallback | **PASS** |
| 24 | Huge text (100,000 chars) | Handled without crash -> Tier 3 | Graceful synthetic fallback | **PASS** |
| 25 | Unicode & emojis in text | Handled without crash -> Tier 3 | Graceful synthetic fallback | **PASS** |
| 26 | Null bytes & control characters | Handled without crash -> Tier 3 | Graceful synthetic fallback | **PASS** |
| 27 | Extremely aggressive timeout (1ms) | Handled without unhandled rejection | Cheerio parsed synchronously | **PASS** |
| 28 | Invalid `GEMINI_API_KEY` | Caught error, degrades to Tier 2/3 | Caught error, returned synthetic sizes | **PASS** |

**Summary**: 42 executed assertions; 38 passed, 4 failed.

---

## Unchallenged Areas

- **Live Gemini 2.5 API Responses**: Direct live calls to Google GenAI endpoints were evaluated using offline fallback and mock invalid keys because live API keys are not permanently populated in this local development environment. When keys are present, the response schema and parsing paths match the tested fallback logic.
