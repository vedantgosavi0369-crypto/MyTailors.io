/**
 * scripts/stress-test-calibration-math.ts
 *
 * Adversarial Stress-Testing Harness for Milestone 2: Brand Fit Calibration Math
 * Written by Challenger 1 (Empirical Critic)
 *
 * Test Suites:
 * 1. Extreme Feedback Counts (10,000 too_small, 10,000 too_large, 50,000 mixed)
 * 2. Strict Adherence to Clamped Bounds [-3.5 cm, +3.5 cm] under Monte Carlo Fuzzing
 * 3. Damping Monotonicity & Asymptotics (High numbers of 'perfect' ratings)
 * 4. Sign Inversion Immunity (Damping never flips positive to negative or vice versa)
 * 5. Negative Zero (-0) Elimination & Exact Zero Invariance
 * 6. Subtle Near-Zero Subnormal Triggers (e.g. 1 too_large damped by 10,000 perfect)
 * 7. Empty & Unmatched Feedback Resilience (Missing brands, garmentType mismatch)
 * 8. Untyped Garment Fallback Mechanics & Garment Type Isolation
 * 9. Single Rating Behaviors & Confidence Tier Transitions (0 -> none, 1-2 -> low, 3-5 -> medium, 6+ -> high)
 * 10. Corrupt / Malformed Feedback Resilience
 * 11. Performance & Execution Speed Benchmark (<150ms for 10k items)
 */

import {
  calculateBrandCalibrationOffset,
  getBrandCalibrationOffset,
  recordFeedbackCalibration,
  clearCalibrationFeedbacks,
  getCalibrationFeedbacks,
} from '../src/lib/calibration';
import { FitFeedback, GarmentType } from '../src/types';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function fail(message: string, details?: any) {
  failedTests++;
  totalTests++;
  console.error(`\n❌ [FAIL] ${message}`);
  if (details !== undefined) {
    console.error(`   Details:`, details);
  }
  process.exitCode = 1;
}

function pass(message: string) {
  passedTests++;
  totalTests++;
  console.log(`  ✓ ${message}`);
}

function assert(condition: boolean, message: string, details?: any) {
  if (!condition) {
    fail(message, details);
  } else {
    pass(message);
  }
}

function assertClose(actual: number, expected: number, tolerance = 0.05, message = '') {
  const diff = Math.abs(actual - expected);
  if (diff > tolerance) {
    fail(`${message} (Expected ~${expected}, got ${actual}, diff ${diff})`);
  } else {
    pass(`${message} (${actual} ≈ ${expected})`);
  }
}

function isExactPositiveZero(val: number): boolean {
  return val === 0 && !Object.is(val, -0) && 1 / val === Infinity;
}

console.log('================================================================');
console.log('⚡ ADVERSARIAL STRESS-TEST HARNESS: BRAND FIT CALIBRATION MATH');
console.log('================================================================\n');

// =============================================================================
// Suite 1: Extreme Feedback Counts (10,000 too_small & 10,000 too_large)
// =============================================================================
console.log('Suite 1: Extreme Feedback Counts (10,000 too_small & 10,000 too_large)');
{
  const count = 10000;
  
  // 10,000 too_small
  const extremeSmallFeedbacks: FitFeedback[] = Array.from({ length: count }, (_, i) => ({
    id: `fb-ext-sm-${i}`,
    garmentId: 'g-extreme-1',
    productTitle: 'Extreme Shirt',
    brand: 'ExtremeSmallBrand',
    garmentType: 'shirt',
    profileId: `p-${i % 100}`,
    profileName: 'Tester',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  }));

  const resSmall = calculateBrandCalibrationOffset('ExtremeSmallBrand', 'shirt', extremeSmallFeedbacks);
  assert(resSmall.offset === 3.5, '10,000 too_small strictly clamps at +3.5 cm (does not exceed bound)', { got: resSmall.offset });
  assert(resSmall.sampleCount === 10000, 'Sample count is exactly 10,000', { got: resSmall.sampleCount });
  assert(resSmall.confidence === 'high', 'Confidence is high for 10,000 samples', { got: resSmall.confidence });
  assert(resSmall.note.includes('+3.5 cm ease offset applied'), 'Note indicates positive +3.5 cm offset');

  // 10,000 too_large
  const extremeLargeFeedbacks: FitFeedback[] = Array.from({ length: count }, (_, i) => ({
    id: `fb-ext-lg-${i}`,
    garmentId: 'g-extreme-2',
    productTitle: 'Extreme Coat',
    brand: 'ExtremeLargeBrand',
    garmentType: 'coat',
    profileId: `p-${i % 100}`,
    profileName: 'Tester',
    sizePurchased: 'L',
    recommendedSize: 'L',
    rating: 'too_large',
    createdAt: new Date().toISOString(),
  }));

  const resLarge = calculateBrandCalibrationOffset('ExtremeLargeBrand', 'coat', extremeLargeFeedbacks);
  assert(resLarge.offset === -3.5, '10,000 too_large strictly clamps at -3.5 cm (does not exceed bound)', { got: resLarge.offset });
  assert(resLarge.sampleCount === 10000, 'Sample count is exactly 10,000', { got: resLarge.sampleCount });
  assert(resLarge.confidence === 'high', 'Confidence is high for 10,000 samples', { got: resLarge.confidence });
  assert(resLarge.note.includes('-3.5 cm ease offset applied'), 'Note indicates negative -3.5 cm offset');
}

// =============================================================================
// Suite 2: Strict Adherence to Bounds [-3.5 cm, +3.5 cm] via Monte Carlo Fuzzing
// =============================================================================
console.log('\nSuite 2: Strict Adherence to Bounds [-3.5 cm, +3.5 cm] via Monte Carlo Fuzzing');
{
  const ITERATIONS = 2000;
  let allWithinBounds = true;
  let allFinite = true;
  let maxObserved = -Infinity;
  let minObserved = Infinity;

  for (let i = 0; i < ITERATIONS; i++) {
    const s = Math.floor(Math.random() * 500); // 0 to 500 too_small
    const l = Math.floor(Math.random() * 500); // 0 to 500 too_large
    const p = Math.floor(Math.random() * 500); // 0 to 500 perfect

    if (s === 0 && l === 0 && p === 0) continue;

    const feedbacks: FitFeedback[] = [
      ...Array.from({ length: s }, (_, idx) => ({
        id: `f-s-${idx}`,
        brand: 'FuzzBrand',
        rating: 'too_small' as const,
      } as FitFeedback)),
      ...Array.from({ length: l }, (_, idx) => ({
        id: `f-l-${idx}`,
        brand: 'FuzzBrand',
        rating: 'too_large' as const,
      } as FitFeedback)),
      ...Array.from({ length: p }, (_, idx) => ({
        id: `f-p-${idx}`,
        brand: 'FuzzBrand',
        rating: 'perfect' as const,
      } as FitFeedback)),
    ];

    const result = calculateBrandCalibrationOffset('FuzzBrand', undefined, feedbacks);

    if (result.offset < -3.5 || result.offset > 3.5) {
      allWithinBounds = false;
      fail(`Fuzz iteration ${i} exceeded bounds: offset=${result.offset} with s=${s}, l=${l}, p=${p}`);
      break;
    }
    if (!Number.isFinite(result.offset)) {
      allFinite = false;
      fail(`Fuzz iteration ${i} produced non-finite offset: offset=${result.offset}`);
      break;
    }
    if (result.offset > maxObserved) maxObserved = result.offset;
    if (result.offset < minObserved) minObserved = result.offset;
  }

  assert(allWithinBounds, `All ${ITERATIONS} randomized feedback permutations strictly satisfied [-3.5, +3.5] cm bounds`);
  assert(allFinite, 'All offsets were strictly finite real numbers');
  assert(maxObserved <= 3.5, `Max observed offset was ${maxObserved} <= 3.5`);
  assert(minObserved >= -3.5, `Min observed offset was ${minObserved} >= -3.5`);
}

// =============================================================================
// Suite 3: Damping Monotonicity & Asymptotics (High numbers of 'perfect' ratings)
// =============================================================================
console.log('\nSuite 3: Damping Monotonicity & Asymptotics (High numbers of perfect ratings)');
{
  // Test 1: Positive offset damping
  const fixedSmall = 5; // undamped raw = 5 * 1.5 = 7.5 -> clamped to 3.5
  const perfectCounts = [0, 1, 2, 4, 8, 16, 32, 64, 128, 500, 1000, 5000];
  let previousOffset = Infinity;
  let monotonicPositive = true;

  for (const p of perfectCounts) {
    const feedbacks: FitFeedback[] = [
      ...Array.from({ length: fixedSmall }, (_, i) => ({
        id: `sm-${i}`,
        brand: 'DampingTestBrand',
        garmentType: 'shirt' as GarmentType,
        rating: 'too_small' as const,
      } as FitFeedback)),
      ...Array.from({ length: p }, (_, i) => ({
        id: `pf-${i}`,
        brand: 'DampingTestBrand',
        garmentType: 'shirt' as GarmentType,
        rating: 'perfect' as const,
      } as FitFeedback)),
    ];

    const res = calculateBrandCalibrationOffset('DampingTestBrand', 'shirt', feedbacks);
    if (res.offset > previousOffset) {
      monotonicPositive = false;
      fail(`Positive damping broke monotonicity at p=${p}: previous=${previousOffset}, current=${res.offset}`);
    }
    if (res.offset < 0) {
      fail(`Positive damping inverted sign at p=${p}: offset=${res.offset}`);
    }
    previousOffset = res.offset;
  }
  assert(monotonicPositive, 'Increasing perfect ratings monotonically dampens positive offset towards 0 without inversion');

  // Verify asymptotic convergence to exact 0
  const highDampedPos = calculateBrandCalibrationOffset('DampingTestBrand', 'shirt', [
    ...Array.from({ length: fixedSmall }, (_, i) => ({
      id: `sm-${i}`,
      brand: 'DampingTestBrand',
      garmentType: 'shirt' as GarmentType,
      rating: 'too_small' as const,
    } as FitFeedback)),
    ...Array.from({ length: 5000 }, (_, i) => ({
      id: `pf-${i}`,
      brand: 'DampingTestBrand',
      garmentType: 'shirt' as GarmentType,
      rating: 'perfect' as const,
    } as FitFeedback)),
  ]);
  assert(isExactPositiveZero(highDampedPos.offset), '5,000 perfect ratings asymptotically resolves offset to exact 0.0 cm (+0)', {
    got: highDampedPos.offset,
  });

  // Test 2: Negative offset damping
  const fixedLarge = 5; // undamped raw = -7.5 -> clamped to -3.5
  let previousNegOffset = -Infinity;
  let monotonicNegative = true;

  for (const p of perfectCounts) {
    const feedbacks: FitFeedback[] = [
      ...Array.from({ length: fixedLarge }, (_, i) => ({
        id: `lg-${i}`,
        brand: 'DampingTestBrandNeg',
        garmentType: 'pants' as GarmentType,
        rating: 'too_large' as const,
      } as FitFeedback)),
      ...Array.from({ length: p }, (_, i) => ({
        id: `pf-${i}`,
        brand: 'DampingTestBrandNeg',
        garmentType: 'pants' as GarmentType,
        rating: 'perfect' as const,
      } as FitFeedback)),
    ];

    const res = calculateBrandCalibrationOffset('DampingTestBrandNeg', 'pants', feedbacks);
    if (res.offset < previousNegOffset) {
      monotonicNegative = false;
      fail(`Negative damping broke monotonicity at p=${p}: previous=${previousNegOffset}, current=${res.offset}`);
    }
    if (res.offset > 0) {
      fail(`Negative damping inverted sign at p=${p}: offset=${res.offset}`);
    }
    previousNegOffset = res.offset;
  }
  assert(monotonicNegative, 'Increasing perfect ratings monotonically pulls negative offset towards 0 without inversion');

  // Verify asymptotic convergence to exact +0 (not -0)
  const highDampedNeg = calculateBrandCalibrationOffset('DampingTestBrandNeg', 'pants', [
    ...Array.from({ length: fixedLarge }, (_, i) => ({
      id: `lg-${i}`,
      brand: 'DampingTestBrandNeg',
      garmentType: 'pants' as GarmentType,
      rating: 'too_large' as const,
    } as FitFeedback)),
    ...Array.from({ length: 5000 }, (_, i) => ({
      id: `pf-${i}`,
      brand: 'DampingTestBrandNeg',
      garmentType: 'pants' as GarmentType,
      rating: 'perfect' as const,
    } as FitFeedback)),
  ]);
  assert(isExactPositiveZero(highDampedNeg.offset), '5,000 perfect ratings on negative offset asymptotically resolves to exact +0 (NOT -0)', {
    got: highDampedNeg.offset,
    isNegZero: Object.is(highDampedNeg.offset, -0),
  });
}

// =============================================================================
// Suite 4: Equal Counts of 'too_small' and 'too_large' (Zero Symmetry & No -0)
// =============================================================================
console.log('\nSuite 4: Equal Counts of too_small and too_large (Zero Symmetry & No -0)');
{
  const testCounts = [1, 2, 5, 10, 50, 100, 1000, 5000];

  for (const n of testCounts) {
    const balancedFeedbacks: FitFeedback[] = [
      ...Array.from({ length: n }, (_, i) => ({
        id: `b-sm-${i}`,
        brand: 'BalancedBrand',
        garmentType: 'hoodie' as GarmentType,
        rating: 'too_small' as const,
      } as FitFeedback)),
      ...Array.from({ length: n }, (_, i) => ({
        id: `b-lg-${i}`,
        brand: 'BalancedBrand',
        garmentType: 'hoodie' as GarmentType,
        rating: 'too_large' as const,
      } as FitFeedback)),
    ];

    const res = calculateBrandCalibrationOffset('BalancedBrand', 'hoodie', balancedFeedbacks);
    assert(
      isExactPositiveZero(res.offset),
      `Equal counts (${n} too_small and ${n} too_large) yields exact 0.0 cm (not -0)`,
      { offset: res.offset, isNegZero: Object.is(res.offset, -0) }
    );
    assert(res.sampleCount === 2 * n, `Sample count is exactly ${2 * n}`);
    assert(res.note.includes('fits true to size'), `Note states fits true to size for count ${n}`);
  }

  // Equal counts with extra perfect ratings
  for (const n of [1, 10, 500]) {
    const balancedWithPerfect: FitFeedback[] = [
      ...Array.from({ length: n }, (_, i) => ({
        id: `bp-sm-${i}`,
        brand: 'BalancedPerfBrand',
        rating: 'too_small' as const,
      } as FitFeedback)),
      ...Array.from({ length: n }, (_, i) => ({
        id: `bp-lg-${i}`,
        brand: 'BalancedPerfBrand',
        rating: 'too_large' as const,
      } as FitFeedback)),
      ...Array.from({ length: n }, (_, i) => ({
        id: `bp-pf-${i}`,
        brand: 'BalancedPerfBrand',
        rating: 'perfect' as const,
      } as FitFeedback)),
    ];

    const res = calculateBrandCalibrationOffset('BalancedPerfBrand', undefined, balancedWithPerfect);
    assert(
      isExactPositiveZero(res.offset),
      `Equal small/large with ${n} perfect ratings yields exact 0.0 cm (not -0)`
    );
  }
}

// =============================================================================
// Suite 5: Subtle Subnormal and Negative Zero (-0) Attack Triggers
// =============================================================================
console.log('\nSuite 5: Subtle Subnormal and Negative Zero (-0) Attack Triggers');
{
  // In JavaScript: Math.round(-0.02) === -0
  // If netCount = -1 (1 too_large), and perfectCount is such that rawOffset is between -0.0499 and -0.0001:
  // rawOffset = (-1 * 1.5) / (1 + 0.5 * P)
  // For P = 50: rawOffset = -1.5 / 26 = -0.05769 -> rounds to -0.1 (not 0.0)
  // For P = 60: rawOffset = -1.5 / 31 = -0.04838 -> rounds to -0.0 -> must be normalized to +0.0!
  // For P = 100: rawOffset = -1.5 / 51 = -0.02941 -> rounds to -0.0 -> must be normalized to +0.0!
  // This is the classic JS IEEE-754 negative zero trap.

  // Test boundary case P = 50: still at -0.1 cm (damped, but legitimately -0.1, not inverted)
  const resP50 = calculateBrandCalibrationOffset('TrapBrand', undefined, [
    { id: 'trap-lg-50', brand: 'TrapBrand', rating: 'too_large' } as FitFeedback,
    ...Array.from({ length: 50 }, (_, i) => ({
      id: `trap-pf-50-${i}`,
      brand: 'TrapBrand',
      rating: 'perfect' as const,
    } as FitFeedback)),
  ]);
  assert(resP50.offset === -0.1, '1 too_large + 50 perfect ratings rounds to -0.1 cm (legitimate tenths damping)');

  const trapPerfectCounts = [60, 75, 100, 200, 500, 1000, 10000];

  for (const p of trapPerfectCounts) {
    const trapFeedbacks: FitFeedback[] = [
      {
        id: 'trap-lg',
        brand: 'TrapBrand',
        rating: 'too_large',
      } as FitFeedback,
      ...Array.from({ length: p }, (_, i) => ({
        id: `trap-pf-${i}`,
        brand: 'TrapBrand',
        rating: 'perfect' as const,
      } as FitFeedback)),
    ];

    const res = calculateBrandCalibrationOffset('TrapBrand', undefined, trapFeedbacks);
    assert(
      isExactPositiveZero(res.offset),
      `1 too_large + ${p} perfect ratings avoids -0 bug and yields exact +0.0 cm`,
      { offset: res.offset, isNegZero: Object.is(res.offset, -0), inv: 1 / res.offset }
    );
  }

  // Pure perfect feedback: netCount = 0, damping > 1
  for (const p of [1, 2, 10, 100]) {
    const purePerfFeedbacks: FitFeedback[] = Array.from({ length: p }, (_, i) => ({
      id: `pure-pf-${i}`,
      brand: 'PurePerfBrand',
      rating: 'perfect' as const,
    } as FitFeedback));

    const res = calculateBrandCalibrationOffset('PurePerfBrand', undefined, purePerfFeedbacks);
    assert(
      isExactPositiveZero(res.offset),
      `${p} pure perfect ratings yields exact 0.0 cm (not -0)`
    );
    assert(res.note.includes('fits true to size'), `Note mentions fits true to size for ${p} perfects`);
  }
}

// =============================================================================
// Suite 6: Empty, Missing & Unmatched Feedback Scenarios
// =============================================================================
console.log('\nSuite 6: Empty, Missing & Unmatched Feedback Scenarios');
{
  // 1. Explicit empty array
  const resEmpty = calculateBrandCalibrationOffset('EmptyBrand', 'shirt', []);
  assert(isExactPositiveZero(resEmpty.offset), 'Empty feedback array returns exact 0.0 cm offset');
  assert(resEmpty.sampleCount === 0, 'Empty feedback returns sampleCount = 0');
  assert(resEmpty.confidence === 'none', 'Empty feedback returns confidence = "none"');
  assert(typeof resEmpty.note === 'string' && resEmpty.note.length > 0, 'Empty feedback returns explanatory note');

  // 2. Empty string brand
  const resEmptyBrand = calculateBrandCalibrationOffset('', 'shirt', []);
  assert(resEmptyBrand.offset === 0 && resEmptyBrand.sampleCount === 0 && resEmptyBrand.confidence === 'none', 'Empty string brand returns 0/none');

  // 3. Whitespace-only brand with feedbacks present
  const dummyFeedbacks: FitFeedback[] = [
    { id: 'df-1', brand: 'RealBrand', garmentType: 'shirt', rating: 'too_small' } as FitFeedback,
  ];
  const resWhitespace = calculateBrandCalibrationOffset('   ', 'shirt', dummyFeedbacks);
  assert(resWhitespace.offset === 0 && resWhitespace.sampleCount === 0 && resWhitespace.confidence === 'none', 'Whitespace-only brand returns 0/none');

  // 4. Brand not in feedbacks
  const resNotFound = calculateBrandCalibrationOffset('NonExistentBrand', 'shirt', dummyFeedbacks);
  assert(resNotFound.offset === 0 && resNotFound.sampleCount === 0 && resNotFound.confidence === 'none', 'Unmatched brand returns 0/none');

  // 5. Case insensitivity and whitespace trimming
  const caseFeedbacks: FitFeedback[] = [
    { id: 'cf-1', brand: '  Acme Co  ', garmentType: 'jacket', rating: 'too_small' } as FitFeedback,
  ];
  const resCaseLower = calculateBrandCalibrationOffset('acme co', 'jacket', caseFeedbacks);
  assertClose(resCaseLower.offset, 1.5, 0.01, 'Brand matches case-insensitively ("acme co" matches "  Acme Co  ")');
  const resCaseUpper = calculateBrandCalibrationOffset('ACME CO', 'jacket', caseFeedbacks);
  assertClose(resCaseUpper.offset, 1.5, 0.01, 'Brand matches case-insensitively ("ACME CO" matches "  Acme Co  ")');
  const resCasePadded = calculateBrandCalibrationOffset('   Acme Co   ', 'jacket', caseFeedbacks);
  assertClose(resCasePadded.offset, 1.5, 0.01, 'Brand matches with leading/trailing spaces ("   Acme Co   ")');
}

// =============================================================================
// Suite 7: Untyped Garment Fallback Mechanics & Garment Type Isolation
// =============================================================================
console.log('\nSuite 7: Untyped Garment Fallback Mechanics & Garment Type Isolation');
{
  const mixedGarments: FitFeedback[] = [
    // 2 too_small for Nike shirt
    { id: 'm-1', brand: 'Nike', garmentType: 'shirt', rating: 'too_small' } as FitFeedback,
    { id: 'm-2', brand: 'Nike', garmentType: 'shirt', rating: 'too_small' } as FitFeedback,
    // 1 too_large for Nike pants
    { id: 'm-3', brand: 'Nike', garmentType: 'pants', rating: 'too_large' } as FitFeedback,
    // 1 too_small with untyped garmentType
    { id: 'm-4', brand: 'Adidas', rating: 'too_small' } as FitFeedback,
    { id: 'm-5', brand: 'Adidas', rating: 'too_small' } as FitFeedback,
  ];

  // Specific type query matches specific feedbacks
  const resNikeShirt = calculateBrandCalibrationOffset('Nike', 'shirt', mixedGarments);
  assertClose(resNikeShirt.offset, 3.0, 0.01, 'Nike shirt isolated: 2 too_small -> +3.0 cm');
  assert(resNikeShirt.sampleCount === 2, 'Nike shirt sampleCount is 2');

  const resNikePants = calculateBrandCalibrationOffset('Nike', 'pants', mixedGarments);
  assertClose(resNikePants.offset, -1.5, 0.01, 'Nike pants isolated: 1 too_large -> -1.5 cm');
  assert(resNikePants.sampleCount === 1, 'Nike pants sampleCount is 1');

  // Specific query when only untyped exists: should fall back to untyped feedbacks
  const resAdidasHoodie = calculateBrandCalibrationOffset('Adidas', 'hoodie', mixedGarments);
  assertClose(resAdidasHoodie.offset, 3.0, 0.01, 'Adidas hoodie falls back to untyped brand feedback (+3.0 cm)');
  assert(resAdidasHoodie.sampleCount === 2, 'Adidas hoodie sampleCount is 2 from untyped');

  // Query for garment type when brand only has DIFFERENT garment types (no untyped fallback)
  // Nike only has 'shirt' and 'pants'. Query for Nike 'jacket' should have 0 samples!
  const resNikeJacket = calculateBrandCalibrationOffset('Nike', 'jacket', mixedGarments);
  assert(resNikeJacket.sampleCount === 0 && resNikeJacket.offset === 0, 'Nike jacket has 0 samples because only shirt and pants exist');
}

// =============================================================================
// Suite 8: Single Rating Behaviors & Confidence Tier Transitions
// =============================================================================
console.log('\nSuite 8: Single Rating Behaviors & Confidence Tier Transitions');
{
  // 1. Single too_small
  const resSingleSmall = calculateBrandCalibrationOffset('SingleBrand', undefined, [
    { id: 's-1', brand: 'SingleBrand', rating: 'too_small' } as FitFeedback,
  ]);
  assertClose(resSingleSmall.offset, 1.5, 0.01, 'Single too_small yields +1.5 cm');
  assert(resSingleSmall.sampleCount === 1, 'Single rating sampleCount is 1');
  assert(resSingleSmall.confidence === 'low', 'SampleCount 1 confidence is "low"');
  assert(resSingleSmall.note.includes('runs small (+1.5 cm ease offset applied)'), 'Note matches positive phrasing');

  // 2. Single too_large
  const resSingleLarge = calculateBrandCalibrationOffset('SingleBrand', undefined, [
    { id: 's-2', brand: 'SingleBrand', rating: 'too_large' } as FitFeedback,
  ]);
  assertClose(resSingleLarge.offset, -1.5, 0.01, 'Single too_large yields -1.5 cm');
  assert(resSingleLarge.sampleCount === 1, 'Single rating sampleCount is 1');
  assert(resSingleLarge.confidence === 'low', 'SampleCount 1 confidence is "low"');
  assert(resSingleLarge.note.includes('runs large (-1.5 cm ease offset applied)'), 'Note matches negative phrasing');

  // 3. Single perfect
  const resSinglePerfect = calculateBrandCalibrationOffset('SingleBrand', undefined, [
    { id: 's-3', brand: 'SingleBrand', rating: 'perfect' } as FitFeedback,
  ]);
  assert(isExactPositiveZero(resSinglePerfect.offset), 'Single perfect yields exact 0.0 cm');
  assert(resSinglePerfect.sampleCount === 1, 'Single perfect sampleCount is 1');
  assert(resSinglePerfect.confidence === 'low', 'SampleCount 1 confidence is "low"');
  assert(resSinglePerfect.note.includes('fits true to size'), 'Note matches true to size phrasing');

  // 4. Confidence tier boundary checks:
  // count = 0 -> 'none'
  // count = 1 -> 'low'
  // count = 2 -> 'low'
  // count = 3 -> 'medium'
  // count = 4 -> 'medium'
  // count = 5 -> 'medium'
  // count = 6 -> 'high'
  const makeFeedbacks = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: `conf-${i}`,
      brand: 'ConfBrand',
      rating: 'perfect' as const,
    } as FitFeedback));

  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(0)).confidence === 'none', 'N=0 is "none"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(1)).confidence === 'low', 'N=1 is "low"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(2)).confidence === 'low', 'N=2 is "low"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(3)).confidence === 'medium', 'N=3 is "medium"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(4)).confidence === 'medium', 'N=4 is "medium"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(5)).confidence === 'medium', 'N=5 is "medium"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(6)).confidence === 'high', 'N=6 is "high"');
  assert(calculateBrandCalibrationOffset('ConfBrand', undefined, makeFeedbacks(100)).confidence === 'high', 'N=100 is "high"');
}

// =============================================================================
// Suite 9: Corrupt / Malformed Feedback Resilience
// =============================================================================
console.log('\nSuite 9: Corrupt / Malformed Feedback Resilience');
{
  const corruptFeedbacks: any[] = [
    { id: 'c-1', brand: 'CorruptBrand', rating: 'unrecognized_rating' },
    { id: 'c-2', brand: 'CorruptBrand', rating: null },
    { id: 'c-3', brand: 'CorruptBrand', rating: undefined },
    { id: 'c-4', brand: null, rating: 'too_small' },
    { id: 'c-5', rating: 'too_large' },
  ];

  const resCorrupt = calculateBrandCalibrationOffset('CorruptBrand', undefined, corruptFeedbacks);
  assert(isExactPositiveZero(resCorrupt.offset), 'Corrupt ratings do not crash or produce NaN; resolves to 0.0 cm', {
    offset: resCorrupt.offset,
  });
  assert(Number.isFinite(resCorrupt.offset), 'Offset is finite real number');
}

// =============================================================================
// Suite 10: In-Memory Store Lifecycle & Non-Destructive Queries
// =============================================================================
console.log('\nSuite 10: In-Memory Store Lifecycle & Non-Destructive Queries');
{
  clearCalibrationFeedbacks();
  assert(getCalibrationFeedbacks().length === 0, 'Store cleared initially');

  recordFeedbackCalibration({
    id: 'test-store-1',
    brand: 'LifeBrand',
    garmentType: 'dress',
    rating: 'too_small',
  } as FitFeedback);

  const initialList = getCalibrationFeedbacks();
  assert(initialList.length === 1, 'Store contains 1 feedback');

  // Mutating the returned array must not mutate internal store
  initialList.push({ id: 'injected', brand: 'HackerBrand', rating: 'too_large' } as FitFeedback);
  assert(getCalibrationFeedbacks().length === 1, 'getCalibrationFeedbacks() returned array is isolated from internal state');

  const liveRes = getBrandCalibrationOffset('LifeBrand', 'dress');
  assertClose(liveRes.offset, 1.5, 0.01, 'getBrandCalibrationOffset successfully queries active store');

  clearCalibrationFeedbacks();
  assert(getCalibrationFeedbacks().length === 0, 'Store cleared at end of test');
}

// =============================================================================
// Suite 11: Performance & Execution Speed Benchmark (< 150ms for 10,000 items)
// =============================================================================
console.log('\nSuite 11: Performance & Execution Speed Benchmark');
{
  const largeSet: FitFeedback[] = Array.from({ length: 10000 }, (_, i) => ({
    id: `perf-${i}`,
    brand: i % 2 === 0 ? 'PerfBrandA' : 'PerfBrandB',
    garmentType: i % 3 === 0 ? 'shirt' : 'pants',
    rating: i % 4 === 0 ? 'too_small' : i % 4 === 1 ? 'too_large' : 'perfect',
  } as FitFeedback));

  const startTime = Date.now();
  const resPerf = calculateBrandCalibrationOffset('PerfBrandA', 'shirt', largeSet);
  const elapsedMs = Date.now() - startTime;

  console.log(`  ⚡ Executed 10,000 feedback filter & calculation in ${elapsedMs} ms`);
  assert(elapsedMs < 150, `10,000 feedback calculation executed within 150ms limit (Actual: ${elapsedMs}ms)`);
  assert(resPerf.sampleCount > 0, `Sample count computed correctly (${resPerf.sampleCount})`);
  assert(resPerf.offset >= -3.5 && resPerf.offset <= 3.5, 'Offset within [-3.5, +3.5] bounds');
}

// =============================================================================
// Suite 12: Extended Adversarial Fuzzing & Hyper-Scale Invariance
// =============================================================================
console.log('\nSuite 12: Extended Adversarial Fuzzing & Hyper-Scale Invariance');
{
  // 1. Hyper-scale balance: 50,000 too_small + 50,000 too_large
  const hyperBalanced: FitFeedback[] = [
    ...Array.from({ length: 50000 }, (_, i) => ({
      id: `hb-sm-${i}`,
      brand: 'HyperBrand',
      garmentType: 'shirt' as GarmentType,
      rating: 'too_small' as const,
    } as FitFeedback)),
    ...Array.from({ length: 50000 }, (_, i) => ({
      id: `hb-lg-${i}`,
      brand: 'HyperBrand',
      garmentType: 'shirt' as GarmentType,
      rating: 'too_large' as const,
    } as FitFeedback)),
  ];

  const resHyper = calculateBrandCalibrationOffset('HyperBrand', 'shirt', hyperBalanced);
  assert(
    isExactPositiveZero(resHyper.offset),
    'Hyper-scale equal counts (50,000 too_small and 50,000 too_large) resolves to exact +0.0 cm',
    { offset: resHyper.offset, isNegZero: Object.is(resHyper.offset, -0) }
  );
  assert(resHyper.sampleCount === 100000, 'Hyper-scale sampleCount is 100,000');
  assert(resHyper.confidence === 'high', 'Hyper-scale confidence is "high"');

  // 2. Extreme Damping: 1 too_small damped by 100,000 perfect ratings
  const hyperDampedSmall = calculateBrandCalibrationOffset('HyperDamped', undefined, [
    { id: 'hds-1', brand: 'HyperDamped', rating: 'too_small' } as FitFeedback,
    ...Array.from({ length: 100000 }, (_, i) => ({
      id: `hdp-${i}`,
      brand: 'HyperDamped',
      rating: 'perfect' as const,
    } as FitFeedback)),
  ]);
  assert(
    isExactPositiveZero(hyperDampedSmall.offset),
    '1 too_small damped by 100,000 perfects converges to exact +0.0 cm without underflow corruption'
  );

  // 3. Extreme Damping: 1 too_large damped by 100,000 perfect ratings
  const hyperDampedLarge = calculateBrandCalibrationOffset('HyperDamped', undefined, [
    { id: 'hdl-1', brand: 'HyperDamped', rating: 'too_large' } as FitFeedback,
    ...Array.from({ length: 100000 }, (_, i) => ({
      id: `hdp2-${i}`,
      brand: 'HyperDamped',
      rating: 'perfect' as const,
    } as FitFeedback)),
  ]);
  assert(
    isExactPositiveZero(hyperDampedLarge.offset),
    '1 too_large damped by 100,000 perfects converges to exact +0.0 cm without -0 trap'
  );

  // 4. Extreme Bounds: 100,000 too_small
  const hyperSmallOnly = calculateBrandCalibrationOffset('HyperOnlySmall', undefined, [
    ...Array.from({ length: 100000 }, (_, i) => ({
      id: `hos-${i}`,
      brand: 'HyperOnlySmall',
      rating: 'too_small' as const,
    } as FitFeedback)),
  ]);
  assert(hyperSmallOnly.offset === 3.5, '100,000 too_small strictly clamps at +3.5 cm');

  // 5. Extreme Bounds: 100,000 too_large
  const hyperLargeOnly = calculateBrandCalibrationOffset('HyperOnlyLarge', undefined, [
    ...Array.from({ length: 100000 }, (_, i) => ({
      id: `hol-${i}`,
      brand: 'HyperOnlyLarge',
      rating: 'too_large' as const,
    } as FitFeedback)),
  ]);
  assert(hyperLargeOnly.offset === -3.5, '100,000 too_large strictly clamps at -3.5 cm');

  // 6. Adversarial Brand String Fuzzing (special characters, unicode, control characters)
  const exoticBrands = ['ZARA', '  zArA  ', 'ZARA\t\n', 'H&M', 'pull & bear', 'Bérshka'];
  for (const b of exoticBrands) {
    const exoticFeedback: FitFeedback[] = [
      { id: `ex-${b}`, brand: b, rating: 'too_small' } as FitFeedback,
    ];
    const res = calculateBrandCalibrationOffset(b, undefined, exoticFeedback);
    assert(res.offset === 1.5, `Exotic brand string "${b}" handled cleanly without regex or encoding crash`);
  }
}

// =============================================================================
// Summary & Verdict
// =============================================================================
console.log('\n================================================================');
console.log(`STRESS TEST SUMMARY: ${passedTests} passed, ${failedTests} failed (Total: ${totalTests})`);
console.log('================================================================');

if (failedTests > 0) {
  console.error(`\n💥 VERDICT: REQUEST_CHANGES — ${failedTests} stress tests failed!`);
  process.exit(1);
} else {
  console.log('\n🏆 VERDICT: APPROVE — All adversarial stress tests passed flawlessly!');
  process.exit(0);
}
