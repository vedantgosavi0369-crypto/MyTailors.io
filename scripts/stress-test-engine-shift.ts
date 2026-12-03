/**
 * scripts/stress-test-engine-shift.ts
 *
 * Adversarial Stress-Test Suite for Milestone 2:
 * Matching Engine Integration, Size Shift Directionality, Multi-Brand Isolation,
 * GarmentType Precedence, and Calibration Store Lifecycle.
 *
 * Authored by: Challenger 2 (Empirical Adversarial Reviewer)
 */

import {
  calculateBrandCalibrationOffset,
  getBrandCalibrationOffset,
  recordFeedbackCalibration,
  clearCalibrationFeedbacks,
  getCalibrationFeedbacks,
} from '../src/lib/calibration';
import { matchSize } from '../src/lib/matching-engine';
import {
  FitFeedback,
  GarmentProduct,
  GarmentType,
  UserProfile,
} from '../src/types';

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
    fail(`${message} — Expected ~${expected}, got ${actual} (diff: ${diff.toFixed(4)})`);
  } else {
    pass(`${message} (got ${actual})`);
  }
}

console.log('========================================================================');
console.log('🔥 CHALLENGER 2: ADVERSARIAL STRESS TEST — ENGINE INTEGRATION & ISOLATION');
console.log('========================================================================\n');

// Reset store before starting
clearCalibrationFeedbacks();

// =============================================================================
// SUITE 1: SIZE SHIFT DIRECTIONALITY ACROSS BORDERLINE PROFILES
// =============================================================================
console.log('--- SUITE 1: SIZE SHIFT DIRECTIONALITY ACROSS BORDERLINE PROFILES ---');

// Test Case 1.1: Borderline Tops Profile (Chest between S and M)
// User chest: 96cm. Regular fit ease target for tops: [8, 14]cm (midpoint 11cm).
// Size S: Chest 103cm -> Ease = 7.0cm (slightly below ideal target [8, 14], acceptable [5, 18])
// Size M: Chest 108cm -> Ease = 12.0cm (inside ideal target [8, 14], dist from 11 = 1)
// Size L: Chest 114cm -> Ease = 18.0cm (at edge of acceptable)
{
  const borderlineUserSM: UserProfile = {
    id: 'user-borderline-sm',
    name: 'Borderline SM User',
    gender: 'men',
    avatarColor: 'indigo',
    measurements: {
      height: 175,
      chest: 96,
      waist: 80,
      hip: 94,
      shoulder: 44,
      sleeve: 63,
      inseam: 78,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const testTop: GarmentProduct = {
    id: 'top-borderline-1',
    url: 'https://example.com/top-1',
    title: 'Regular Oxford Top',
    brand: 'DirectionalBrand',
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      { sizeLabel: 'S', measurements: { chest: 103, shoulder: 43, sleeve: 62 } },
      { sizeLabel: 'M', measurements: { chest: 108, shoulder: 45, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 114, shoulder: 47, sleeve: 66 } },
    ],
  };

  // Baseline: Uncalibrated (offset = 0)
  const baseRes = matchSize(borderlineUserSM, testTop, 'regular', 0);
  assert(
    baseRes.recommendedSize === 'M',
    'Baseline uncalibrated recommends Size M for 96cm chest user'
  );
  const baseScoreS = baseRes.allSizesComparison.find((s) => s.sizeLabel === 'S')?.score || 0;
  const baseScoreM = baseRes.allSizesComparison.find((s) => s.sizeLabel === 'M')?.score || 0;
  const baseScoreL = baseRes.allSizesComparison.find((s) => s.sizeLabel === 'L')?.score || 0;
  assert(baseScoreM > baseScoreS, 'Uncalibrated Size M score is strictly higher than Size S');

  // Positive calibration offset (+2.5cm, brand runs small)
  // Target ease becomes [10.5, 16.5]cm (midpoint 13.5cm).
  // Size S ease 7cm is now further below target min (10.5cm).
  // Size M ease 12cm is close to midpoint 13.5cm (dist = 1.5).
  // Size L ease 18cm is closer to acceptable.
  const posRes = matchSize(borderlineUserSM, testTop, 'regular', 2.5);
  const posScoreS = posRes.allSizesComparison.find((s) => s.sizeLabel === 'S')?.score || 0;
  const posScoreM = posRes.allSizesComparison.find((s) => s.sizeLabel === 'M')?.score || 0;
  const posScoreL = posRes.allSizesComparison.find((s) => s.sizeLabel === 'L')?.score || 0;

  assert(
    posScoreS < baseScoreS,
    `Positive offset strictly penalizes smaller Size S score (${baseScoreS} -> ${posScoreS})`
  );
  assert(
    posScoreL > baseScoreL,
    `Positive offset increases larger Size L score (${baseScoreL} -> ${posScoreL})`
  );

  // Negative calibration offset (-2.5cm, brand runs large)
  // Target ease becomes [5.5, 11.5]cm (midpoint 8.5cm).
  // Size S ease 7cm is now inside target! (dist from 8.5 = 1.5 -> score ~95).
  // Size M ease 12cm is now above max target (11.5cm)! Score drops to 80.
  const negRes = matchSize(borderlineUserSM, testTop, 'regular', -2.5);
  assert(
    negRes.recommendedSize === 'S',
    `Negative offset (-2.5cm) strictly SHIFTS recommendation from M to smaller Size S (actual: ${negRes.recommendedSize})`
  );
  const negScoreS = negRes.allSizesComparison.find((s) => s.sizeLabel === 'S')?.score || 0;
  const negScoreM = negRes.allSizesComparison.find((s) => s.sizeLabel === 'M')?.score || 0;
  assert(
    negScoreS > negScoreM,
    `Under negative offset (-2.5cm), smaller Size S score (${negScoreS}) exceeds Size M score (${negScoreM})`
  );
  assert(
    negRes.explanation.includes('runs roomy') || negRes.explanation.includes('offset'),
    'Negative calibration explanation properly notes brand running roomy/offset'
  );
}

// Test Case 1.2: Borderline Tops Profile (Chest between M and L)
// User chest: 101cm. Regular fit top ease target: [8, 14]cm.
// Size M: Chest 108cm -> Ease = 7.0cm (below target [8, 14])
// Size L: Chest 114cm -> Ease = 13.0cm (inside target [8, 14], midpoint 11)
// Let's test user chest 100cm where M ease is 8cm and L ease is 14cm.
{
  const borderlineUserML: UserProfile = {
    id: 'user-borderline-ml',
    name: 'Borderline ML User',
    gender: 'men',
    avatarColor: 'blue',
    measurements: {
      height: 180,
      chest: 100,
      waist: 84,
      hip: 98,
      shoulder: 46,
      sleeve: 65,
      inseam: 82,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const testShirt: GarmentProduct = {
    id: 'top-borderline-2',
    url: 'https://example.com/top-2',
    title: 'Linen Casual Shirt',
    brand: 'DirectionalBrand',
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      { sizeLabel: 'M', measurements: { chest: 108, shoulder: 45, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 114, shoulder: 47, sleeve: 66 } },
      { sizeLabel: 'XL', measurements: { chest: 120, shoulder: 49, sleeve: 68 } },
    ],
  };

  const resUncal = matchSize(borderlineUserML, testShirt, 'regular', 0);
  assert(resUncal.recommendedSize === 'M', 'Uncalibrated borderline M/L recommends Size M');

  // Positive offset (+3.0cm, brand runs small)
  // Target ease shifts from [8, 14]cm to [11, 17]cm (midpoint 14cm).
  // Size M ease 8cm is now below minTarget (11cm).
  // Size L ease 14cm is right at the target midpoint 14cm!
  const resPosShift = matchSize(borderlineUserML, testShirt, 'regular', 3.0);
  assert(
    resPosShift.recommendedSize === 'L',
    `Positive offset (+3.0cm) strictly SHIFTS recommendation from M to larger Size L (actual: ${resPosShift.recommendedSize})`
  );
  assert(
    resPosShift.calibrationOffset === 3.0,
    'Result correctly carries calibrationOffset = 3.0'
  );
}

// Test Case 1.3: Borderline Bottoms Profile (Waist in Jeans/Trouser)
// Category: bottom. Waist ease target for regular: [1, 3.5]cm, acceptable: [0, 5]cm.
// User waist: 83cm.
// Size 32: waist 84.5cm -> ease = 1.5cm (in target [1, 3.5])
// Size 34: waist 87.0cm -> ease = 4.0cm (in acceptable [0, 5], outside target)
{
  const bottomUser: UserProfile = {
    id: 'user-bottom-test',
    name: 'Bottom Test User',
    gender: 'men',
    avatarColor: 'teal',
    measurements: {
      height: 178,
      chest: 98,
      waist: 83,
      hip: 96,
      shoulder: 44,
      sleeve: 62,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const testJeans: GarmentProduct = {
    id: 'jeans-borderline-1',
    url: 'https://example.com/jeans-1',
    title: 'Straight Leg Denim Jeans',
    brand: 'BottomBrand',
    garmentType: 'jeans',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      { sizeLabel: '30', measurements: { waist: 81.5, hip: 94, inseam: 80 } },
      { sizeLabel: '32', measurements: { waist: 84.5, hip: 97, inseam: 80 } },
      { sizeLabel: '34', measurements: { waist: 87.0, hip: 100, inseam: 80 } },
      { sizeLabel: '36', measurements: { waist: 91.0, hip: 104, inseam: 80 } },
    ],
  };

  const uncalBottom = matchSize(bottomUser, testJeans, 'regular', 0);
  assert(
    uncalBottom.recommendedSize === '32',
    'Uncalibrated jeans recommendation is Size 32'
  );

  // Positive offset (+2.5cm, brand waist runs tight)
  // Target ease shifts from [1, 3.5] to [3.5, 6.0]cm.
  // Size 32 ease (1.5cm) is now below target min (3.5cm).
  // Size 34 ease (4.0cm) is inside target [3.5, 6.0]cm (midpoint 4.75, dist 0.75)!
  const posBottom = matchSize(bottomUser, testJeans, 'regular', 2.5);
  assert(
    posBottom.recommendedSize === '34',
    `Positive offset (+2.5cm) strictly SHIFTS jeans recommendation from 32 to larger Size 34 (actual: ${posBottom.recommendedSize})`
  );

  // Negative offset (-1.5cm, brand waist runs loose)
  // Target ease shifts from [1, 3.5] to [-0.5, 2.0]cm.
  // Size 32 ease (1.5cm) is inside target [ -0.5, 2.0].
  // Size 34 ease (4.0cm) is > maxAcceptable (3.5cm) -> penalized!
  const negBottom = matchSize(bottomUser, testJeans, 'regular', -1.5);
  const score34Uncal = uncalBottom.allSizesComparison.find((s) => s.sizeLabel === '34')?.score || 0;
  const score34Neg = negBottom.allSizesComparison.find((s) => s.sizeLabel === '34')?.score || 0;
  assert(
    score34Neg < score34Uncal,
    `Negative offset drops larger Size 34 jeans score from ${score34Uncal} to ${score34Neg}`
  );
}

// Test Case 1.4: Non-circumference Invariance Check
// Circumference dimensions (chest, waist, hip) must shift, but vertical/length dimensions
// (shoulder, sleeve, inseam) must strictly NOT shift by calibration offset!
{
  const profile: UserProfile = {
    id: 'user-dim-invariance',
    name: 'Invariance User',
    gender: 'men',
    avatarColor: 'amber',
    measurements: {
      height: 180,
      chest: 100,
      waist: 84,
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const garment: GarmentProduct = {
    id: 'garment-invariance-1',
    url: 'https://example.com/invariance',
    title: 'Tailored Blazer',
    brand: 'InvarianceBrand',
    garmentType: 'jacket',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      {
        sizeLabel: '40R',
        measurements: { chest: 112, shoulder: 46, sleeve: 65 },
      },
    ],
  };

  const uncal = matchSize(profile, garment, 'regular', 0);
  const calPos = matchSize(profile, garment, 'regular', 3.0);

  const uncalChest = uncal.easeBreakdown.find((b) => b.dimension === 'chest');
  const calChest = calPos.easeBreakdown.find((b) => b.dimension === 'chest');
  const uncalShoulder = uncal.easeBreakdown.find((b) => b.dimension === 'shoulder');
  const calShoulder = calPos.easeBreakdown.find((b) => b.dimension === 'shoulder');
  const uncalSleeve = uncal.easeBreakdown.find((b) => b.dimension === 'sleeve');
  const calSleeve = calPos.easeBreakdown.find((b) => b.dimension === 'sleeve');

  assert(
    calChest!.targetEaseRange[0] === uncalChest!.targetEaseRange[0] + 3.0,
    `Chest target min shifted by exactly +3.0cm (${uncalChest!.targetEaseRange[0]} -> ${calChest!.targetEaseRange[0]})`
  );
  assert(
    calShoulder!.targetEaseRange[0] === uncalShoulder!.targetEaseRange[0],
    `Shoulder target min is invariant to calibration (${uncalShoulder!.targetEaseRange[0]} === ${calShoulder!.targetEaseRange[0]})`
  );
  assert(
    calSleeve!.targetEaseRange[0] === uncalSleeve!.targetEaseRange[0],
    `Sleeve target min is invariant to calibration (${uncalSleeve!.targetEaseRange[0]} === ${calSleeve!.targetEaseRange[0]})`
  );
}

// =============================================================================
// SUITE 2: MULTI-BRAND ISOLATION & CROSS-BRAND POLLUTION RESISTANCE
// =============================================================================
console.log('\n--- SUITE 2: MULTI-BRAND ISOLATION & CROSS-BRAND POLLUTION RESISTANCE ---');

{
  clearCalibrationFeedbacks();

  const brandA = 'AcmeApparel';
  const brandB = 'ZenithClothing';
  const brandC = 'NeutralThreads';
  const brandD = 'VirginBrand';

  // Seed Brand A with 5 too_small feedbacks (+3.5cm clamped)
  for (let i = 0; i < 5; i++) {
    recordFeedbackCalibration({
      id: `fb-a-${i}`,
      garmentId: 'g-a-1',
      productTitle: 'Acme Shirt',
      brand: brandA,
      garmentType: 'shirt',
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    });
  }

  // Seed Brand B with 4 too_large feedbacks (-3.5cm clamped)
  for (let i = 0; i < 4; i++) {
    recordFeedbackCalibration({
      id: `fb-b-${i}`,
      garmentId: 'g-b-1',
      productTitle: 'Zenith Coat',
      brand: brandB,
      garmentType: 'jacket',
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    });
  }

  // Seed Brand C with 4 perfect feedbacks (0.0cm damped)
  for (let i = 0; i < 4; i++) {
    recordFeedbackCalibration({
      id: `fb-c-${i}`,
      garmentId: 'g-c-1',
      productTitle: 'Neutral Tee',
      brand: brandC,
      garmentType: 't-shirt',
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    });
  }

  // Brand D receives zero feedback

  // Test Direct Calculation Isolation
  const resA = getBrandCalibrationOffset(brandA, 'shirt');
  const resB = getBrandCalibrationOffset(brandB, 'jacket');
  const resC = getBrandCalibrationOffset(brandC, 't-shirt');
  const resD = getBrandCalibrationOffset(brandD, 'shirt');

  assertClose(resA.offset, 3.5, 0.01, `${brandA} offset is +3.5cm (clamped max)`);
  assert(resA.sampleCount === 5, `${brandA} sampleCount is exactly 5`);

  assertClose(resB.offset, -3.5, 0.01, `${brandB} offset is -3.5cm (clamped min)`);
  assert(resB.sampleCount === 4, `${brandB} sampleCount is exactly 4`);

  assertClose(resC.offset, 0.0, 0.01, `${brandC} offset is 0.0cm`);
  assert(resC.sampleCount === 4, `${brandC} sampleCount is exactly 4`);

  assert(resD.offset === 0, `${brandD} offset is strictly 0`);
  assert(resD.sampleCount === 0, `${brandD} sampleCount is strictly 0 (no pollution)`);
  assert(resD.confidence === 'none', `${brandD} confidence is strictly "none"`);

  // Test Engine Auto-lookup Isolation across identical garments from different brands
  const standardProfile: UserProfile = {
    id: 'std-user',
    name: 'Std User',
    gender: 'men',
    avatarColor: 'rose',
    measurements: {
      height: 178,
      chest: 100,
      waist: 84,
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const createIdenticalGarment = (brandName: string): GarmentProduct => ({
    id: `g-model-${brandName}`,
    url: `https://example.com/${brandName}`,
    title: `${brandName} Standard Shirt`,
    brand: brandName,
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      { sizeLabel: 'S', measurements: { chest: 102, shoulder: 43, sleeve: 62 } },
      { sizeLabel: 'M', measurements: { chest: 108, shoulder: 45, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 114, shoulder: 47, sleeve: 66 } },
    ],
  });

  const matchAcme = matchSize(standardProfile, createIdenticalGarment(brandA));
  const matchZenith = matchSize(standardProfile, createIdenticalGarment(brandB));
  const matchVirgin = matchSize(standardProfile, createIdenticalGarment(brandD));

  assert(
    matchAcme.calibrationOffset === 3.5,
    `matchSize correctly auto-calibrates ${brandA} to +3.5cm`
  );
  assert(
    matchAcme.recommendedSize === 'L',
    `${brandA} shirt recommendation shifted to larger Size L`
  );

  // Note: Brand B had jacket feedback, not shirt feedback. Let's verify shirt feedback for B is 0!
  assert(
    matchZenith.calibrationOffset === 0,
    `${brandB} shirt has 0 offset (because feedback was specifically for jacket!)`
  );
  assert(
    matchZenith.recommendedSize === 'M',
    `${brandB} shirt retains baseline Size M`
  );

  assert(
    matchVirgin.calibrationOffset === 0,
    `${brandD} has 0 offset (completely untouched virgin brand)`
  );
  assert(
    matchVirgin.recommendedSize === 'M',
    `${brandD} shirt retains baseline Size M`
  );

  // Substring Safety & Casing Robustness:
  // "Acme" must not match "AcmeApparel"
  const resSubstring = getBrandCalibrationOffset('Acme', 'shirt');
  assert(
    resSubstring.sampleCount === 0 && resSubstring.offset === 0,
    'Substring brand "Acme" does NOT inherit feedback from "AcmeApparel"'
  );

  // Whitespace & Case Invariance for "AcmeApparel"
  const resCased = getBrandCalibrationOffset('  ACMEAPPAREL  ', 'shirt');
  assertClose(
    resCased.offset,
    3.5,
    0.01,
    'Case-insensitive and trimmed brand lookup matches correctly (+3.5cm)'
  );
}

// =============================================================================
// SUITE 3: GARMENTTYPE ISOLATION & PRECEDENCE HIERARCHY
// =============================================================================
console.log('\n--- SUITE 3: GARMENTTYPE ISOLATION & PRECEDENCE HIERARCHY ---');

{
  clearCalibrationFeedbacks();

  const brand = 'HierarchyBrand';

  // Scenario A: Top feedback must NEVER bleed into Bottom recommendations
  // Add 4 too_small ratings for 't-shirt' (+3.5cm clamped)
  for (let i = 0; i < 4; i++) {
    recordFeedbackCalibration({
      id: `fb-top-${i}`,
      garmentId: 'g-top',
      productTitle: 'Top Tee',
      brand,
      garmentType: 't-shirt',
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    });
  }

  // Query t-shirt (top) -> should be +3.5cm
  const topResult = getBrandCalibrationOffset(brand, 't-shirt');
  assertClose(topResult.offset, 3.5, 0.01, 'T-Shirt offset is +3.5cm');

  // Query jeans (bottom) -> must be 0.0cm (strict isolation between garment types!)
  const bottomResult = getBrandCalibrationOffset(brand, 'jeans');
  assert(
    bottomResult.offset === 0 && bottomResult.sampleCount === 0,
    'Top (t-shirt) feedback does NOT bleed into bottom (jeans) recommendation (offset: 0, sampleCount: 0)'
  );

  // Query dress (onepiece) -> must be 0.0cm
  const dressResult = getBrandCalibrationOffset(brand, 'dress');
  assert(
    dressResult.offset === 0 && dressResult.sampleCount === 0,
    'Top (t-shirt) feedback does NOT bleed into dress recommendation (offset: 0)'
  );

  // Scenario B: GarmentType-specific feedback takes precedence over general untyped brand feedback
  // Now add 3 untyped brand feedbacks with rating 'too_large' (-3.5cm clamped)
  for (let i = 0; i < 3; i++) {
    recordFeedbackCalibration({
      id: `fb-untyped-${i}`,
      garmentId: 'g-untyped',
      productTitle: 'General Product',
      brand,
      garmentType: undefined, // General brand-level feedback
      profileId: `p-gen-${i}`,
      profileName: `User-gen-${i}`,
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    });
  }

  // 1. Query 't-shirt': Specific feedback exists (4 too_small).
  // Precedence rule: typeSpecific.length > 0 MUST be used, ignoring untyped feedback.
  const tShirtPrecedence = getBrandCalibrationOffset(brand, 't-shirt');
  assertClose(
    tShirtPrecedence.offset,
    3.5,
    0.01,
    'GarmentType-specific feedback (+3.5cm) strictly takes precedence over untyped brand feedback'
  );
  assert(
    tShirtPrecedence.sampleCount === 4,
    'T-Shirt sampleCount is 4 (untyped feedbacks are not counted in specific garment calculation)'
  );

  // 2. Query 'jacket': No specific feedback for jacket.
  // Precedence fallback rule: Falls back to untyped brand feedback (-3.5cm).
  const jacketFallback = getBrandCalibrationOffset(brand, 'jacket');
  assertClose(
    jacketFallback.offset,
    -3.5,
    0.01,
    'Untyped brand feedback (-3.5cm) applies to garmentType without specific feedback (jacket)'
  );
  assert(
    jacketFallback.sampleCount === 3,
    'Jacket inherits the 3 untyped brand samples'
  );

  // 3. Query without garmentType: Aggregates brand-level feedbacks
  const generalResult = getBrandCalibrationOffset(brand);
  // Total brand feedbacks = 4 too_small (+6.0) + 3 too_large (-4.5) => net +1.5 / damping 1 = +1.5cm
  assertClose(
    generalResult.offset,
    1.5,
    0.01,
    'Brand-wide query aggregates all brand feedbacks (+1.5cm)'
  );
  assert(
    generalResult.sampleCount === 7,
    'Brand-wide query sampleCount is 7 (4 t-shirt + 3 untyped)'
  );

  // Scenario C: Opposing garmentTypes under the same brand
  // Add specific feedback for jeans: 2 too_large ratings (-3.0cm)
  recordFeedbackCalibration({
    id: 'fb-jeans-1',
    garmentId: 'g-j1',
    productTitle: 'Slim Jeans',
    brand,
    garmentType: 'jeans',
    profileId: 'p-j1',
    profileName: 'Jean User 1',
    sizePurchased: '32',
    recommendedSize: '32',
    rating: 'too_large',
    createdAt: new Date().toISOString(),
  });
  recordFeedbackCalibration({
    id: 'fb-jeans-2',
    garmentId: 'g-j2',
    productTitle: 'Slim Jeans',
    brand,
    garmentType: 'jeans',
    profileId: 'p-j2',
    profileName: 'Jean User 2',
    sizePurchased: '32',
    recommendedSize: '32',
    rating: 'too_large',
    createdAt: new Date().toISOString(),
  });

  const finalTShirt = getBrandCalibrationOffset(brand, 't-shirt');
  const finalJeans = getBrandCalibrationOffset(brand, 'jeans');

  assertClose(
    finalTShirt.offset,
    3.5,
    0.01,
    'T-Shirt remains +3.5cm despite opposite jeans feedback on the same brand'
  );
  assertClose(
    finalJeans.offset,
    -3.0,
    0.01,
    'Jeans computes exactly -3.0cm independently on the same brand'
  );
}

// =============================================================================
// SUITE 4: IN-MEMORY STORE LIFECYCLE & STATE CLEANLINESS
// =============================================================================
console.log('\n--- SUITE 4: IN-MEMORY STORE LIFECYCLE & STATE CLEANLINESS ---');

{
  clearCalibrationFeedbacks();
  assert(getCalibrationFeedbacks().length === 0, 'Store starts empty after clear');

  // Inject 20 feedbacks across 5 random brands
  const brands = ['B1', 'B2', 'B3', 'B4', 'B5'];
  for (let i = 0; i < 20; i++) {
    const b = brands[i % brands.length];
    recordFeedbackCalibration({
      id: `lifecycle-${i}`,
      garmentId: `g-${i}`,
      productTitle: `Product ${i}`,
      brand: b,
      garmentType: 'shirt',
      profileId: `p-${i}`,
      profileName: `User ${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: i % 2 === 0 ? 'too_small' : 'too_large',
      createdAt: new Date().toISOString(),
    });
  }

  assert(getCalibrationFeedbacks().length === 20, 'Store holds all 20 records');

  // Verify non-empty offsets exist
  const b1Before = getBrandCalibrationOffset('B1', 'shirt');
  assert(b1Before.sampleCount === 4, 'B1 has 4 samples before clear');

  // Clear store
  clearCalibrationFeedbacks();

  assert(getCalibrationFeedbacks().length === 0, 'Store is completely empty after clearCalibrationFeedbacks()');

  for (const b of brands) {
    const res = getBrandCalibrationOffset(b, 'shirt');
    assert(
      res.sampleCount === 0 && res.offset === 0 && res.confidence === 'none',
      `Brand ${b} returns 0 samples, 0 offset, confidence none after clear`
    );
  }

  // Idempotency: Multiple clears in a row
  clearCalibrationFeedbacks();
  clearCalibrationFeedbacks();
  assert(getCalibrationFeedbacks().length === 0, 'Multiple sequential clears remain cleanly empty');

  // Re-hydration: Record a single new item and verify no ghost state
  recordFeedbackCalibration({
    id: 'post-clear-1',
    garmentId: 'g-fresh',
    productTitle: 'Fresh Shirt',
    brand: 'FreshBrand',
    garmentType: 'shirt',
    profileId: 'p-fresh',
    profileName: 'Fresh User',
    sizePurchased: 'L',
    recommendedSize: 'L',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });

  const freshFeedbacks = getCalibrationFeedbacks();
  assert(freshFeedbacks.length === 1, 'Only exactly 1 feedback exists in re-hydrated store');
  assert(freshFeedbacks[0].brand === 'FreshBrand', 'Feedback corresponds to fresh brand');

  const freshRes = getBrandCalibrationOffset('FreshBrand', 'shirt');
  assertClose(freshRes.offset, 1.5, 0.01, 'FreshBrand offset is exactly +1.5cm');
  assert(freshRes.sampleCount === 1, 'FreshBrand sampleCount is 1 with zero ghost leakage');
}

// =============================================================================
// SUITE 5: EXPLICIT PARAMETER OVERRIDE & PRIORITY IN matchSize
// =============================================================================
console.log('\n--- SUITE 5: EXPLICIT PARAMETER OVERRIDE & PRIORITY IN matchSize ---');

{
  clearCalibrationFeedbacks();

  const brand = 'OverrideBrand';

  // Seed store with +3.5cm offset
  for (let i = 0; i < 3; i++) {
    recordFeedbackCalibration({
      id: `ovr-${i}`,
      garmentId: 'g-ovr',
      productTitle: 'Override Top',
      brand,
      garmentType: 'shirt',
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    });
  }

  const user: UserProfile = {
    id: 'user-ovr',
    name: 'Ovr User',
    gender: 'men',
    avatarColor: 'indigo',
    measurements: {
      height: 180,
      chest: 100,
      waist: 84,
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const garment: GarmentProduct = {
    id: 'g-ovr-top',
    url: 'https://example.com/ovr',
    title: 'Override Shirt',
    brand,
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      { sizeLabel: 'M', measurements: { chest: 108, shoulder: 45, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 114, shoulder: 47, sleeve: 66 } },
    ],
  };

  // Case 1: Auto-lookup (calibrationEaseOffset = undefined)
  const resAuto = matchSize(user, garment, 'regular');
  assertClose(resAuto.calibrationOffset!, 3.5, 0.01, 'Undefined offset triggers auto-lookup (+3.5cm)');
  assert(resAuto.recommendedSize === 'L', 'Auto-lookup shifts recommendation to Size L');

  // Case 2: Explicit 0cm override (should NOT use store's +3.5cm!)
  const resZeroOverride = matchSize(user, garment, 'regular', 0);
  assert(
    resZeroOverride.calibrationOffset === 0,
    'Explicit 0 override strictly overrides store +3.5cm (calibrationOffset: 0)'
  );
  assert(
    resZeroOverride.recommendedSize === 'M',
    'Explicit 0 override retains uncalibrated recommendation Size M'
  );

  // Case 3: Explicit negative override (-2.0cm)
  const resNegOverride = matchSize(user, garment, 'regular', -2.0);
  assert(
    resNegOverride.calibrationOffset === -2.0,
    'Explicit -2.0 override strictly applies -2.0cm offset'
  );
  assert(
    resNegOverride.recommendedSize === 'M',
    'Explicit -2.0 override recommends Size M'
  );
}

// =============================================================================
// SUITE 6: ADVERSARIAL RESILIENCE & BOUNDARY CONDITIONS
// =============================================================================
console.log('\n--- SUITE 6: ADVERSARIAL RESILIENCE & BOUNDARY CONDITIONS ---');

{
  // 6.1 Empty sizes garment handling
  const user: UserProfile = {
    id: 'empty-garment-user',
    name: 'Empty Test User',
    gender: 'men',
    avatarColor: 'gray',
    measurements: { height: 175, chest: 98, unit: 'cm' },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  const emptyGarment: GarmentProduct = {
    id: 'g-empty-sizes',
    url: 'https://example.com/empty',
    title: 'Empty Sizes Garment',
    brand: 'GhostBrand',
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: false,
    availableSizes: [],
  };

  const emptyMatch = matchSize(user, emptyGarment, 'regular', 2.0);
  assert(emptyMatch.recommendedSize === 'N/A', 'Empty sizes garment cleanly returns recommendedSize "N/A"');
  assert(emptyMatch.confidence === 'Low', 'Empty sizes garment has Low confidence');
  assert(emptyMatch.calibrationOffset === 2.0, 'Carries calibrationOffset without crashing');

  // 6.2 Massive Feedback Storm (10,000 ratings)
  const massiveFeedbacks: FitFeedback[] = Array.from({ length: 10000 }, (_, i) => ({
    id: `storm-${i}`,
    garmentId: 'g-storm',
    productTitle: 'Storm Product',
    brand: 'StormBrand',
    garmentType: 'shirt',
    profileId: `p-${i}`,
    profileName: `Storm User ${i}`,
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  }));

  const stormRes = calculateBrandCalibrationOffset('StormBrand', 'shirt', massiveFeedbacks);
  assertClose(
    stormRes.offset,
    3.5,
    0.001,
    '10,000 too_small ratings strictly clamped at exactly +3.5cm without overflow'
  );
  assert(stormRes.sampleCount === 10000, 'Handled 10,000 sample count correctly');

  // 6.3 Negative Zero Invariance
  // 1 too_large (-1.5) damped by 1000 perfect ratings => -1.5 / 501 = -0.00299...
  // Rounded to 1 decimal place: -0.0. Must be strictly positive zero +0!
  const nearZeroFeedbacks: FitFeedback[] = [
    {
      id: 'nz-large',
      garmentId: 'g-nz',
      productTitle: 'NZ',
      brand: 'NZBrand',
      garmentType: 'shirt',
      profileId: 'p-nz',
      profileName: 'NZ User',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    },
    ...Array.from({ length: 1000 }, (_, i): FitFeedback => ({
      id: `nz-perf-${i}`,
      garmentId: 'g-nz',
      productTitle: 'NZ',
      brand: 'NZBrand',
      garmentType: 'shirt',
      profileId: `p-perf-${i}`,
      profileName: `NZ User ${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    })),
  ];

  const nzRes = calculateBrandCalibrationOffset('NZBrand', 'shirt', nearZeroFeedbacks);
  assert(
    !Object.is(nzRes.offset, -0),
    'Damped sub-0.05 negative offset normalized away from -0 to +0'
  );
  assert(nzRes.offset === 0, 'Offset is 0.0cm');
}

// Final Summary
console.log('\n========================================================================');
console.log(`STRESS TEST SUMMARY: ${passedTests} / ${totalTests} assertions passed (${failedTests} failures)`);
console.log('========================================================================');

if (failedTests > 0) {
  console.error(`\n❌ STRESS TEST FAILED with ${failedTests} failure(s).`);
  process.exit(1);
} else {
  console.log('\n🎉 ALL ADVERSARIAL STRESS TESTS PASSED EMPIRICALLY WITH ZERO DEFECTS!\n');
  process.exit(0);
}
