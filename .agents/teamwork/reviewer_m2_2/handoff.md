# Review & Adversarial Challenge Report: Milestone 2 — Brand Fit Calibration Ease Offsets

**Reviewer**: Reviewer 2 (`reviewer_m2_2`)  
**Parent / Sub-Orchestrator**: `75a939c5-5e97-4a0f-aaff-26ca5179130b`  
**Date**: 2026-11-12T08:59:00Z  

---

## Review Summary

**Verdict**: **`REQUEST_CHANGES`**

### Summary Rationale:
1. **Core Implementation (PASSED)**: The Milestone 2 domain logic (`src/lib/calibration.ts`, `src/lib/matching-engine.ts`, `src/types/index.ts`, `src/app/api/feedback/route.ts`, `src/app/api/match/route.ts`, `src/components/FeedbackModal.tsx`, `src/components/RecommendationCard.tsx`, and `src/app/page.tsx`) is genuine, mathematically sound, free of integrity violations, and completely passes its dedicated test suite (`npx tsx scripts/test-calibration.ts` - 8 of 8 tests pass).
2. **Build Gate (FAILED)**: `npm run build` currently **fails with exit code 1** due to TypeScript compilation errors in `scripts/` and `tests/` being included by `tsconfig.json`. As a production release gate, `npm run build` must exit cleanly with code 0 before Milestone 2 can be finalized.
3. **Adversarial / Edge Case Findings**: Minor API parameter validation gaps in `/api/feedback` and a mathematical rounding nuance under subnormal damping scenarios.

---

## 1. Observation

### 1.1 Test Suite Verification
Command:
```powershell
npx tsx scripts/test-calibration.ts
```
**Direct Output**:
```
========================================================
🧪 MILESTONE 2: BRAND FIT CALIBRATION VERIFICATION SUITE
========================================================

Test Suite 1: Pure too_small ratings (scaling & clamping at +3.5cm)
  ✓ 1 too_small yields +1.5cm offset (got 1.5)
  ✓ Sample count is 1
  ✓ Confidence is low for 1 sample
  ✓ 2 too_small scales to +3.0cm offset (got 3)
  ✓ Sample count is 2
  ✓ Confidence is low for 2 samples
  ✓ 3 too_small clamps at +3.5cm maximum (got 3.5)
  ✓ Sample count is 3
  ✓ Confidence is medium for 3 samples
  ✓ 10 too_small remains strictly clamped at +3.5cm (got 3.5)
  ✓ Sample count is 10
  ✓ Confidence is high for 10 samples

Test Suite 2: Pure too_large ratings (scaling & clamping at -3.5cm)
  ✓ 1 too_large yields -1.5cm offset (got -1.5)
  ✓ Sample count is 1
  ✓ Confidence is low for 1 sample
  ✓ 2 too_large scales to -3.0cm offset (got -3)
  ✓ 3 too_large clamps at -3.5cm minimum (got -3.5)
  ✓ Sample count is 3
  ✓ Confidence is medium for 3 samples
  ✓ 8 too_large remains strictly clamped at -3.5cm (got -3.5)
  ✓ Confidence is high for 8 samples

Test Suite 3: Mixed too_small and too_large feedback
  ✓ 2 too_small + 1 too_large yields net +1.5cm (got 1.5)
  ✓ Sample count is 3
  ✓ 2 too_small + 2 too_large yields exactly 0.0cm (got 0)

Test Suite 4: Perfect feedback damping
  ✓ Undamped 2 too_small gives +3.0cm (got 3)
  ✓ Perfect ratings successfully damped offset towards 0: 3 -> 1.5
  ✓ Damped offset matches mathematical model (1.5cm) (got 1.5)
  ✓ Pure perfect ratings yield 0.0cm offset (got 0)
  ✓ Sample count is 4
  ✓ Confidence is medium for 4 samples

Test Suite 5: Zero feedback default
  ✓ Zero feedback gives offset 0
  ✓ Zero feedback gives sampleCount 0
  ✓ Zero feedback gives confidence "none"
  ✓ Includes explanatory note

Test Suite 6: Brand & garmentType isolation
  ✓ AlphaBrand shirt correctly isolated to +3.5cm (got 3.5)
  ✓ AlphaBrand jeans correctly isolated to -3.0cm (got -3)
  ✓ BetaBrand shirt correctly isolated to 0.0cm (got 0)
  ✓ GammaBrand completely unpolluted (0 samples)

Test Suite 7: In-memory store lifecycle
  ✓ Initial store is empty
  ✓ Recorded feedback dynamically updates store (+1.5cm) (got 1.5)
  ✓ Sample count dynamically updated to 1
  ✓ Second recorded feedback dynamically scales offset to +3.0cm (got 3)
  ✓ Store cleared successfully

Test Suite 8: matchSize integration with calibration offset
  Uncalibrated: Recommended M (Score: 93%, Offset: 0cm)
  ✓ Uncalibrated recommends Size M
  ✓ Uncalibrated result reports calibrationOffset = 0
  Positive (+3.0cm): Recommended L (Score: 99%, Offset: 3cm)
  ✓ Positive calibration offset (+3.0cm) shifts recommendation from M to larger size L
  ✓ Result reports calibrationOffset = 3.0
  ✓ Explanation mentions brand calibration ease offset
  Negative (-2.0cm): Recommended M (Score: 97%, Offset: -2cm)
  ✓ Negative calibration offset retains or prioritizes snugger Size M
  ✓ Result reports calibrationOffset = -2.0
  ✓ Under negative offset (brand runs large), larger Size L score decreased from 93% to 86%
  Auto-lookup from feedback store: Recommended L (Offset: 3.5cm)
  ✓ Automatically looked up +3.5cm clamped offset from store (got 3.5)
  ✓ Auto-calibrated recommendation shifts to larger Size L

========================================================
🎉 ALL MILESTONE 2 CALIBRATION TESTS PASSED PERFECTLY!
========================================================
```
Result: **Exit Code 0** (8 / 8 suites passed).

---

### 1.2 Production Build Verification
Command:
```powershell
npm run build
```
**Direct Output**:
```
> trialroom-ai@1.0.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 190ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1553ms
  Running TypeScript ...
scripts/challenger2-stress-test.ts(510,31): error TS2345: Argument of type 'number | undefined' is not assignable to parameter of type 'number'.
scripts/challenger2-stress-test.ts(516,31): error TS2345: Argument of type 'number | undefined' is not assignable to parameter of type 'number'.
scripts/challenger2-stress-test.ts(529,29): error TS2345: Argument of type 'number | undefined' is not assignable to parameter of type 'number'.
scripts/challenger2-stress-test.ts(541,29): error TS2345: Argument of type 'number | undefined' is not assignable to parameter of type 'number'.
scripts/challenger2-stress-test.ts(594,20): error TS18047: 'cheerioRes' is possibly 'null'.
scripts/challenger2-stress-test.ts(597,24): error TS18047: 'cheerioRes' is possibly 'null'.
scripts/stress-test-calibration-math.ts(101,10): error TS18048: 'resSmall.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(104,9): error TS2322: Type '{ id: string; garmentId: string; productTitle: string; brand: string; garmentType: "coat"; profileId: string; profileName: string; sizePurchased: string; recommendedSize: string; rating: "too_large"; createdAt: string; }[]' is not assignable to type 'FitFeedback[]'.
  Type '{ id: string; garmentId: string; productTitle: string; brand: string; garmentType: "coat"; profileId: string; profileName: string; sizePurchased: string; recommendedSize: string; rating: "too_large"; createdAt: string; }' is not assignable to type 'FitFeedback'.
    Types of property 'garmentType' are incompatible.
      Type '"coat"' is not assignable to type 'GarmentType | undefined'.
scripts/stress-test-calibration-math.ts(118,73): error TS2345: Argument of type '"coat"' is not assignable to parameter of type 'GarmentType | undefined'.
scripts/stress-test-calibration-math.ts(122,10): error TS18048: 'resLarge.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(262,72): error TS2345: Argument of type '"pants"' is not assignable to parameter of type 'GarmentType | undefined'.
scripts/stress-test-calibration-math.ts(275,80): error TS2345: Argument of type '"pants"' is not assignable to parameter of type 'GarmentType | undefined'.
scripts/stress-test-calibration-math.ts(325,12): error TS18048: 'res.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(404,12): error TS18048: 'res.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(457,5): error TS2352: Conversion of type '{ id: string; brand: string; garmentType: "pants"; rating: "too_large"; }' to type 'FitFeedback' may be a mistake because neither type sufficiently overlaps with the other.
scripts/stress-test-calibration-math.ts(468,64): error TS2345: Argument of type '"pants"' is not assignable to parameter of type 'GarmentType | undefined'.
scripts/stress-test-calibration-math.ts(495,10): error TS18048: 'resSingleSmall.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(504,10): error TS18048: 'resSingleLarge.note' is possibly 'undefined'.
scripts/stress-test-calibration-math.ts(513,10): error TS18048: 'resSinglePerfect.note' is possibly 'undefined'.
tests/e2e/tier3-cross-feature.test.ts(269,5): error TS2739: Type '{ chest: number; waist: number; unit: "cm"; }' is missing the following properties from type 'BodyMeasurements': height, hip, shoulder, sleeve, inseam
tests/e2e/tier3-cross-feature.test.ts(282,18): error TS18047: 'authRes.data.user' is possibly 'null'.
tests/e2e/tier3-cross-feature.test.ts(315,51): error TS2345: Argument of type '{ ... }' is not assignable to parameter of type 'FitFeedback'.
tests/e2e/tier3-cross-feature.test.ts(319,20): error TS2339: Property 'size' does not exist on type 'MockPostgrestTable'.
tests/e2e/tier3-cross-feature.test.ts(321,39): error TS2339: Property 'values' does not exist on type 'MockPostgrestTable'.
tests/e2e/tier3-cross-feature.test.ts(322,10): error TS18046: 'stored' is of type 'unknown'.
tests/e2e/tier3-cross-feature.test.ts(323,10): error TS18046: 'stored' is of type 'unknown'.
tests/e2e/tier3-cross-feature.test.ts(324,10): error TS18046: 'stored' is of type 'unknown'.
tests/e2e/tier3-cross-feature.test.ts(325,22): error TS18046: 'stored' is of type 'unknown'.
tests/e2e/tier3-cross-feature.test.ts(518,18): error TS18047: 'authRes.data.user' is possibly 'null'.
tests/e2e/tier3-cross-feature.test.ts(592,29): error TS2345: Argument of type '{ ... }' is not assignable to parameter of type 'FitFeedback'.
tests/e2e/tier3-cross-feature.test.ts(599,29): error TS2345: Argument of type '{ ... }' is not assignable to parameter of type 'FitFeedback'.
Failed to type check.
```
Result: **Exit Code 1** (Next.js build fails during type checking).

---

### 1.3 Code Inspection Observations

#### 1. `src/app/api/feedback/route.ts`:
- **Line 9-43 (`POST`)**:
  - Ingests `FitFeedback` payload.
  - Checks: `if (!feedback.rating || !feedback.profileId) { return NextResponse.json({ success: false, error: 'Rating and profile are required' }, { status: 400 }); }`.
  - Missing validation: Does not validate that `feedback.brand` is present, or that `feedback.rating` is strictly one of `'too_small' | 'perfect' | 'too_large'`.
  - Invocations: `recordFeedbackCalibration(feedback)` updates store, and `getBrandCalibrationOffset(feedback.brand, feedback.garmentType)` generates response calibration payload.
- **Line 45-72 (`GET`)**:
  - Filters feedbacks matching brand case-insensitively (`f.brand.trim().toLowerCase() === brand.trim().toLowerCase()`).
  - Returns `calibration`, filtered `feedbacks`, and `total`.

#### 2. `src/app/api/match/route.ts`:
- **Line 5-35 (`POST`)**:
  - Accepts `calibrationEaseOffset` in request body.
  - Invokes `matchSize(profile, garment, fitPreference, calibrationEaseOffset)`.
  - Returns `{ success: true, result, calibrationOffset: result.calibrationOffset ?? 0 }`.

#### 3. `src/components/FeedbackModal.tsx`:
- **Line 32-58 (`handleSubmit`)**:
  - Constructs `FitFeedback` object with `garmentType: product.garmentType`, `brand: product.brand`, `rating: rating`.
  - Synchronously records in store: `recordFeedbackCalibration(feedback)`.
  - Invokes `onSubmitFeedback(feedback)`.
- **Line 131-155**:
  - 3 rating buttons for `'too_small'`, `'perfect'`, and `'too_large'`.

#### 4. `src/components/RecommendationCard.tsx`:
- **Line 98-112**:
  - Renders pill badge when `result.calibrationOffset !== undefined && result.calibrationOffset !== 0`.
  - Positive offset: `border-indigo-200 bg-indigo-50 text-indigo-700` with `Sliders` icon and text `Brand Calibrated: +Xcm`.
  - Negative offset: `border-violet-200 bg-violet-50 text-violet-700` with `Sliders` icon and text `Brand Calibrated: -Xcm`.
- **Line 185-189**:
  - Size banner shows secondary tag: `Calibrated for Brand Fit (+Xcm)`.

#### 5. `src/app/page.tsx`:
- **Line 246-261 (`handleSubmitFeedback`)**:
  - Immediately updates client recommendation via `matchSize(activeProfile, currentProduct)`.
  - Re-renders `currentResult` with updated calibration badge without requiring page refresh.
  - Dispatches `POST /api/feedback` to sync backend.

---

## 2. Logic Chain

1. *Observation 1 (Core Calibration Functionality)*:
   - `scripts/test-calibration.ts` exercises positive scaling, negative scaling, strict clamping at $\pm 3.5$ cm, mixed ratings, damping via `perfect`, zero default handling, brand/garmentType isolation, store lifecycle, and size shift integration.
   - All 8 suites passed with exit code 0.
2. *Observation 2 (Integrity Verification)*:
   - Code in `src/lib/calibration.ts` and `src/lib/matching-engine.ts` implements dynamic math: `rawOffset = (netCount * 1.5) / (1 + perfectCount * 0.5)`.
   - Dimension ease thresholds are dynamically shifted by `dimOffset` for circumference dimensions (`chest`, `waist`, `hip`, `thigh`, `neck`).
   - There are no hardcoded brand mock overrides or fabricated test values in the application code.
3. *Observation 3 (Build Failure)*:
   - `npm run build` runs `next build`, which invokes `tsc` on all files matching `tsconfig.json`'s include list (`"**/*.ts"`).
   - Scripts created in `scripts/` (`challenger2-stress-test.ts`, `stress-test-calibration-math.ts`) and `tests/e2e/tier3-cross-feature.test.ts` contain TypeScript type errors.
   - Next.js halts compilation at `Failed to type check.` and exits with code 1.
4. *Observation 4 (Deduction & Actionability)*:
   - Although the M2 worker implementation in `src/` has 0 type errors, the repository build as a whole is currently broken.
   - Per team protocol, reviewers must report build failures and not approve broken builds.
   - The sub-orchestrator must coordinate either excluding `scripts/` and `tests/` in `tsconfig.json` or fixing the type errors in those test files to allow `npm run build` to pass cleanly.

---

## 3. Findings

### [Critical] Finding 1: Production Next.js Build Fails (`npm run build`)
- **What**: `npm run build` exits with code 1 due to TypeScript type check errors in `scripts/` and `tests/`.
- **Where**: `tsconfig.json`, `scripts/challenger2-stress-test.ts`, `scripts/stress-test-calibration-math.ts`, `tests/e2e/tier3-cross-feature.test.ts`.
- **Why**: Next.js includes `**/*.ts` in its build type-check pass. When test/challenger scripts have type discrepancies, the production build fails, preventing any release or deployment.
- **Suggestion**:
  - Option A: In `tsconfig.json`, exclude `"scripts"` and `"tests"` from the build compilation, or
  - Option B: Fix the parameter types in `scripts/challenger2-stress-test.ts`, `scripts/stress-test-calibration-math.ts`, and `tests/e2e/tier3-cross-feature.test.ts`.

### [Minor] Finding 2: Ingress Input Validation Gap in `POST /api/feedback`
- **What**: Missing validation for `feedback.brand` and valid rating enum values.
- **Where**: `src/app/api/feedback/route.ts`, lines 13-18.
- **Why**: If a client sends `{ rating: "bogus", profileId: "p1" }` or omits `brand`, the route accepts it and records a malformed record.
- **Suggestion**: Add check:
  ```ts
  const VALID_RATINGS = ['too_small', 'perfect', 'too_large'];
  if (!feedback.rating || !feedback.profileId || !feedback.brand) {
    return NextResponse.json({ success: false, error: 'Rating, profileId, and brand are required' }, { status: 400 });
  }
  if (!VALID_RATINGS.includes(feedback.rating)) {
    return NextResponse.json({ success: false, error: 'Invalid rating value' }, { status: 400 });
  }
  ```

---

## 4. Adversarial Challenge & Stress Test Results

### Challenge 1: Boundary Clamping $\pm 3.5$ cm
- **Attack scenario**: 10,000 `too_small` ratings and 10,000 `too_large` ratings submitted to force runaway offsets.
- **Result**: PASSED. Offsets strictly clamped at $+3.5$ cm and $-3.5$ cm without numerical drift or overflow.

### Challenge 2: Negative Zero Invariance
- **Attack scenario**: Balanced `too_small` and `too_large` ratings, or heavy damping on negative values producing $-0.0$.
- **Result**: PASSED. `Object.is(rounded, -0) ? 0 : rounded` cleanly converts IEEE 754 negative zero to exact positive zero `0`.

### Challenge 3: Subnormal Damping Rounding
- **Attack scenario**: 1 `too_large` damped by 50 `perfect` ratings.
  - Formula: $\text{rawOffset} = \frac{-1.5}{1 + 50 \times 0.5} = \frac{-1.5}{26} \approx -0.0577$ cm.
  - Rounding: $\text{Math.round}(-0.577) / 10 = -0.1$ cm.
- **Result**: Offset is $-0.1$ cm. It takes $\ge 60$ perfect ratings for the offset to round to $0.0$ cm.
- **Assessment**: Functionally acceptable, as $0.1$ cm has negligible impact on fit recommendations.

### Challenge 4: Garment Type Isolation
- **Attack scenario**: Brand "Acme" with feedback on "shirt" queried for "jeans".
- **Result**: PASSED. Target feedbacks resolve to empty array with offset 0 and confidence "none", preventing cross-category pollution.

---

## 5. Integrity Verification Checklist

| Integrity Check | Status | Evidence |
|---|---|---|
| No hardcoded test responses in source code | ✅ PASS | Formula-based dynamic calculation in `src/lib/calibration.ts` |
| No dummy or facade implementations | ✅ PASS | Real math, damping, clamping, and dimension target range shifting |
| No task shortcuts | ✅ PASS | All requirements R2 and SCOPE.md deliverables implemented |
| No fabricated logs or self-certifying artifacts | ✅ PASS | Indepedently executed `test-calibration.ts` and `npm run build` |

---

## 6. Caveats

- `src/lib/calibration.ts` maintains state in `inMemoryFeedbackStore` during server execution and synchronizes with `localStorage` in browser environments. Cloud multi-device synchronization is scoped to Milestone 3 (Supabase sync).
- Circumference dimensions (`chest`, `waist`, `hip`, `thigh`, `neck`) receive ease adjustment, while length dimensions (`inseam`, `sleeve`) are intentionally preserved to maintain proportional silhouette integrity.

---

## 7. Conclusion

The core implementation for Milestone 2 is robust, complete, and mathematically verified. However, because `npm run build` currently fails due to TypeScript compilation errors in scripts captured by `tsconfig.json`, the verdict is **`REQUEST_CHANGES`**. Once the build type-check issue is resolved, Milestone 2 is ready for full approval.

---

## 8. Verification Method

To independently reproduce this verification:

1. **Verify calibration tests**:
   ```powershell
   npx tsx scripts/test-calibration.ts
   ```
   *Expected*: All 8 test suites pass with exit code 0.

2. **Verify production build gate**:
   ```powershell
   npm run build
   ```
   *Current Result*: Exits with code 1 due to type check errors in `scripts/` and `tests/`.
   *Target Result for Approval*: Clean exit code 0 with `✓ Compiled successfully`.
