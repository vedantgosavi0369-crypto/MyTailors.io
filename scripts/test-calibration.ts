import {
  calculateBrandCalibrationOffset,
  getBrandCalibrationOffset,
  recordFeedbackCalibration,
  clearCalibrationFeedbacks,
} from '../src/lib/calibration';
import { matchSize } from '../src/lib/matching-engine';
import {
  FitFeedback,
  GarmentProduct,
  UserProfile,
} from '../src/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`  ✓ ${message}`);
  }
}

function assertClose(actual: number, expected: number, tolerance: number = 0.05, message: string = '') {
  if (Math.abs(actual - expected) > tolerance) {
    console.error(`❌ ASSERTION FAILED: ${message} (Expected ~${expected}, got ${actual})`);
    process.exit(1);
  } else {
    console.log(`  ✓ ${message} (got ${actual})`);
  }
}

console.log('========================================================');
console.log('🧪 MILESTONE 2: BRAND FIT CALIBRATION VERIFICATION SUITE');
console.log('========================================================\n');

// -----------------------------------------------------------------------------
// Test Suite 1: Pure too_small ratings (scaling and clamping at +3.5cm)
// -----------------------------------------------------------------------------
console.log('Test Suite 1: Pure too_small ratings (scaling & clamping at +3.5cm)');
{
  const makeFeedbacks = (count: number): FitFeedback[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `fb-small-${i}`,
      garmentId: 'g1',
      productTitle: 'Shirt',
      brand: 'TestSmallBrand',
      garmentType: 'shirt',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    }));

  // 1 rating: +1.5 cm
  const res1 = calculateBrandCalibrationOffset('TestSmallBrand', 'shirt', makeFeedbacks(1));
  assertClose(res1.offset, 1.5, 0.01, '1 too_small yields +1.5cm offset');
  assert(res1.sampleCount === 1, 'Sample count is 1');
  assert(res1.confidence === 'low', 'Confidence is low for 1 sample');

  // 2 ratings: +3.0 cm
  const res2 = calculateBrandCalibrationOffset('TestSmallBrand', 'shirt', makeFeedbacks(2));
  assertClose(res2.offset, 3.0, 0.01, '2 too_small scales to +3.0cm offset');
  assert(res2.sampleCount === 2, 'Sample count is 2');
  assert(res2.confidence === 'low', 'Confidence is low for 2 samples');

  // 3 ratings: +4.5 cm clamped to +3.5 cm
  const res3 = calculateBrandCalibrationOffset('TestSmallBrand', 'shirt', makeFeedbacks(3));
  assertClose(res3.offset, 3.5, 0.01, '3 too_small clamps at +3.5cm maximum');
  assert(res3.sampleCount === 3, 'Sample count is 3');
  assert(res3.confidence === 'medium', 'Confidence is medium for 3 samples');

  // 10 ratings: +15.0 cm clamped to +3.5 cm
  const res10 = calculateBrandCalibrationOffset('TestSmallBrand', 'shirt', makeFeedbacks(10));
  assertClose(res10.offset, 3.5, 0.01, '10 too_small remains strictly clamped at +3.5cm');
  assert(res10.sampleCount === 10, 'Sample count is 10');
  assert(res10.confidence === 'high', 'Confidence is high for 10 samples');
}

// -----------------------------------------------------------------------------
// Test Suite 2: Pure too_large ratings (scaling and clamping at -3.5cm)
// -----------------------------------------------------------------------------
console.log('\nTest Suite 2: Pure too_large ratings (scaling & clamping at -3.5cm)');
{
  const makeFeedbacks = (count: number): FitFeedback[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `fb-large-${i}`,
      garmentId: 'g2',
      productTitle: 'Jacket',
      brand: 'TestLargeBrand',
      garmentType: 'jacket',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    }));

  // 1 rating: -1.5 cm
  const res1 = calculateBrandCalibrationOffset('TestLargeBrand', 'jacket', makeFeedbacks(1));
  assertClose(res1.offset, -1.5, 0.01, '1 too_large yields -1.5cm offset');
  assert(res1.sampleCount === 1, 'Sample count is 1');
  assert(res1.confidence === 'low', 'Confidence is low for 1 sample');

  // 2 ratings: -3.0 cm
  const res2 = calculateBrandCalibrationOffset('TestLargeBrand', 'jacket', makeFeedbacks(2));
  assertClose(res2.offset, -3.0, 0.01, '2 too_large scales to -3.0cm offset');

  // 3 ratings: -4.5 cm clamped to -3.5 cm
  const res3 = calculateBrandCalibrationOffset('TestLargeBrand', 'jacket', makeFeedbacks(3));
  assertClose(res3.offset, -3.5, 0.01, '3 too_large clamps at -3.5cm minimum');
  assert(res3.sampleCount === 3, 'Sample count is 3');
  assert(res3.confidence === 'medium', 'Confidence is medium for 3 samples');

  // 8 ratings: clamped to -3.5 cm
  const res8 = calculateBrandCalibrationOffset('TestLargeBrand', 'jacket', makeFeedbacks(8));
  assertClose(res8.offset, -3.5, 0.01, '8 too_large remains strictly clamped at -3.5cm');
  assert(res8.confidence === 'high', 'Confidence is high for 8 samples');
}

// -----------------------------------------------------------------------------
// Test Suite 3: Mixed too_small and too_large ratings
// -----------------------------------------------------------------------------
console.log('\nTest Suite 3: Mixed too_small and too_large feedback');
{
  const feedbacksNetPositive: FitFeedback[] = [
    {
      id: 'fb-m1',
      garmentId: 'g3',
      productTitle: 'Hoodie',
      brand: 'MixedBrand',
      garmentType: 'hoodie',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'fb-m2',
      garmentId: 'g3',
      productTitle: 'Hoodie',
      brand: 'MixedBrand',
      garmentType: 'hoodie',
      profileId: 'p2',
      profileName: 'Sam',
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'fb-m3',
      garmentId: 'g3',
      productTitle: 'Hoodie',
      brand: 'MixedBrand',
      garmentType: 'hoodie',
      profileId: 'p3',
      profileName: 'Taylor',
      sizePurchased: 'S',
      recommendedSize: 'S',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    },
  ];

  // 2 too_small (+3.0) and 1 too_large (-1.5) => net +1.5 cm
  const resNetPos = calculateBrandCalibrationOffset('MixedBrand', 'hoodie', feedbacksNetPositive);
  assertClose(resNetPos.offset, 1.5, 0.01, '2 too_small + 1 too_large yields net +1.5cm');
  assert(resNetPos.sampleCount === 3, 'Sample count is 3');

  // Balanced ratings: 2 too_small + 2 too_large => 0.0 cm
  const feedbacksBalanced: FitFeedback[] = [
    ...feedbacksNetPositive,
    {
      id: 'fb-m4',
      garmentId: 'g3',
      productTitle: 'Hoodie',
      brand: 'MixedBrand',
      garmentType: 'hoodie',
      profileId: 'p4',
      profileName: 'Jordan',
      sizePurchased: 'XL',
      recommendedSize: 'XL',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    },
  ];
  const resBalanced = calculateBrandCalibrationOffset('MixedBrand', 'hoodie', feedbacksBalanced);
  assertClose(resBalanced.offset, 0.0, 0.01, '2 too_small + 2 too_large yields exactly 0.0cm');
}

// -----------------------------------------------------------------------------
// Test Suite 4: Perfect feedback damping
// -----------------------------------------------------------------------------
console.log('\nTest Suite 4: Perfect feedback damping');
{
  // 2 too_small alone = +3.0 cm
  const twoSmall: FitFeedback[] = [
    {
      id: 'fb-p1',
      garmentId: 'g4',
      productTitle: 'Tee',
      brand: 'DampingBrand',
      garmentType: 't-shirt',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'fb-p2',
      garmentId: 'g4',
      productTitle: 'Tee',
      brand: 'DampingBrand',
      garmentType: 't-shirt',
      profileId: 'p2',
      profileName: 'Sam',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
  ];

  const undamped = calculateBrandCalibrationOffset('DampingBrand', 't-shirt', twoSmall);
  assertClose(undamped.offset, 3.0, 0.01, 'Undamped 2 too_small gives +3.0cm');

  // Adding 2 perfect ratings dampens the offset towards 0
  const dampedWithTwoPerfect: FitFeedback[] = [
    ...twoSmall,
    {
      id: 'fb-p3',
      garmentId: 'g4',
      productTitle: 'Tee',
      brand: 'DampingBrand',
      garmentType: 't-shirt',
      profileId: 'p3',
      profileName: 'Taylor',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'fb-p4',
      garmentId: 'g4',
      productTitle: 'Tee',
      brand: 'DampingBrand',
      garmentType: 't-shirt',
      profileId: 'p4',
      profileName: 'Morgan',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    },
  ];

  const damped = calculateBrandCalibrationOffset('DampingBrand', 't-shirt', dampedWithTwoPerfect);
  assert(
    damped.offset < undamped.offset && damped.offset > 0,
    `Perfect ratings successfully damped offset towards 0: ${undamped.offset} -> ${damped.offset}`
  );
  assertClose(damped.offset, 1.5, 0.05, 'Damped offset matches mathematical model (1.5cm)');

  // Pure perfect ratings yields 0 offset
  const purePerfect: FitFeedback[] = Array.from({ length: 4 }, (_, i) => ({
    id: `fb-perf-${i}`,
    garmentId: 'g5',
    productTitle: 'Tee',
    brand: 'PerfectBrand',
    garmentType: 't-shirt',
    profileId: `p-${i}`,
    profileName: `User-${i}`,
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'perfect',
    createdAt: new Date().toISOString(),
  }));

  const resPurePerf = calculateBrandCalibrationOffset('PerfectBrand', 't-shirt', purePerfect);
  assertClose(resPurePerf.offset, 0.0, 0.01, 'Pure perfect ratings yield 0.0cm offset');
  assert(resPurePerf.sampleCount === 4, 'Sample count is 4');
  assert(resPurePerf.confidence === 'medium', 'Confidence is medium for 4 samples');
}

// -----------------------------------------------------------------------------
// Test Suite 5: Zero feedback default
// -----------------------------------------------------------------------------
console.log('\nTest Suite 5: Zero feedback default');
{
  const emptyRes = calculateBrandCalibrationOffset('UnknownBrand', 'shirt', []);
  assert(emptyRes.offset === 0, 'Zero feedback gives offset 0');
  assert(emptyRes.sampleCount === 0, 'Zero feedback gives sampleCount 0');
  assert(emptyRes.confidence === 'none', 'Zero feedback gives confidence "none"');
  assert(typeof emptyRes.note === 'string' && emptyRes.note.length > 0, 'Includes explanatory note');
}

// -----------------------------------------------------------------------------
// Test Suite 6: Brand and garmentType isolation
// -----------------------------------------------------------------------------
console.log('\nTest Suite 6: Brand & garmentType isolation');
{
  const multiFeedback: FitFeedback[] = [
    // Brand Alpha Shirt (3 too_small -> +3.5cm)
    {
      id: 'iso-1',
      garmentId: 'g-iso-1',
      productTitle: 'Alpha Linen Shirt',
      brand: 'AlphaBrand',
      garmentType: 'shirt',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'iso-2',
      garmentId: 'g-iso-1',
      productTitle: 'Alpha Linen Shirt',
      brand: 'AlphaBrand',
      garmentType: 'shirt',
      profileId: 'p2',
      profileName: 'Sam',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'iso-3',
      garmentId: 'g-iso-1',
      productTitle: 'Alpha Linen Shirt',
      brand: 'AlphaBrand',
      garmentType: 'shirt',
      profileId: 'p3',
      profileName: 'Taylor',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    },
    // Brand Alpha Jeans (2 too_large -> -3.0cm)
    {
      id: 'iso-4',
      garmentId: 'g-iso-2',
      productTitle: 'Alpha Denim Jeans',
      brand: 'AlphaBrand',
      garmentType: 'jeans',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: '32',
      recommendedSize: '32',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'iso-5',
      garmentId: 'g-iso-2',
      productTitle: 'Alpha Denim Jeans',
      brand: 'AlphaBrand',
      garmentType: 'jeans',
      profileId: 'p2',
      profileName: 'Sam',
      sizePurchased: '32',
      recommendedSize: '32',
      rating: 'too_large',
      createdAt: new Date().toISOString(),
    },
    // Brand Beta Shirt (2 perfect -> 0.0cm)
    {
      id: 'iso-6',
      garmentId: 'g-iso-3',
      productTitle: 'Beta Oxford Shirt',
      brand: 'BetaBrand',
      garmentType: 'shirt',
      profileId: 'p1',
      profileName: 'Alex',
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'iso-7',
      garmentId: 'g-iso-3',
      productTitle: 'Beta Oxford Shirt',
      brand: 'BetaBrand',
      garmentType: 'shirt',
      profileId: 'p2',
      profileName: 'Sam',
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'perfect',
      createdAt: new Date().toISOString(),
    },
  ];

  const alphaShirt = calculateBrandCalibrationOffset('AlphaBrand', 'shirt', multiFeedback);
  const alphaJeans = calculateBrandCalibrationOffset('AlphaBrand', 'jeans', multiFeedback);
  const betaShirt = calculateBrandCalibrationOffset('BetaBrand', 'shirt', multiFeedback);
  const gammaShirt = calculateBrandCalibrationOffset('GammaBrand', 'shirt', multiFeedback);

  assertClose(alphaShirt.offset, 3.5, 0.01, 'AlphaBrand shirt correctly isolated to +3.5cm');
  assertClose(alphaJeans.offset, -3.0, 0.01, 'AlphaBrand jeans correctly isolated to -3.0cm');
  assertClose(betaShirt.offset, 0.0, 0.01, 'BetaBrand shirt correctly isolated to 0.0cm');
  assert(gammaShirt.sampleCount === 0 && gammaShirt.offset === 0, 'GammaBrand completely unpolluted (0 samples)');
}

// -----------------------------------------------------------------------------
// Test Suite 7: In-memory store lifecycle
// -----------------------------------------------------------------------------
console.log('\nTest Suite 7: In-memory store lifecycle');
{
  clearCalibrationFeedbacks();
  const initOffset = getBrandCalibrationOffset('StoreTestBrand', 'jacket');
  assert(initOffset.sampleCount === 0 && initOffset.offset === 0, 'Initial store is empty');

  recordFeedbackCalibration({
    id: 'store-fb-1',
    garmentId: 'g-store-1',
    productTitle: 'Store Jacket',
    brand: 'StoreTestBrand',
    garmentType: 'jacket',
    profileId: 'p1',
    profileName: 'Alex',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });

  const afterFirst = getBrandCalibrationOffset('StoreTestBrand', 'jacket');
  assertClose(afterFirst.offset, 1.5, 0.01, 'Recorded feedback dynamically updates store (+1.5cm)');
  assert(afterFirst.sampleCount === 1, 'Sample count dynamically updated to 1');

  recordFeedbackCalibration({
    id: 'store-fb-2',
    garmentId: 'g-store-1',
    productTitle: 'Store Jacket',
    brand: 'StoreTestBrand',
    garmentType: 'jacket',
    profileId: 'p2',
    profileName: 'Sam',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });

  const afterSecond = getBrandCalibrationOffset('StoreTestBrand', 'jacket');
  assertClose(afterSecond.offset, 3.0, 0.01, 'Second recorded feedback dynamically scales offset to +3.0cm');

  clearCalibrationFeedbacks();
  const afterClear = getBrandCalibrationOffset('StoreTestBrand', 'jacket');
  assert(afterClear.sampleCount === 0 && afterClear.offset === 0, 'Store cleared successfully');
}

// -----------------------------------------------------------------------------
// Test Suite 8: matchSize with brand calibration offset
// -----------------------------------------------------------------------------
console.log('\nTest Suite 8: matchSize integration with calibration offset');
{
  const testUser: UserProfile = {
    id: 'user-cal-test',
    name: 'Taylor User',
    gender: 'men',
    avatarColor: 'indigo',
    measurements: {
      height: 178,
      chest: 100, // 100 cm chest
      waist: 84,  // 84 cm waist
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
  };

  // Garment sizes:
  // Size S: Chest 102cm (+2cm ease)
  // Size M: Chest 108cm (+8cm ease) -> optimal for normal regular [8, 14]
  // Size L: Chest 114cm (+14cm ease) -> border of regular
  // Size XL: Chest 120cm (+20cm ease) -> loose/oversized
  const testGarment: GarmentProduct = {
    id: 'garment-cal-test',
    url: 'https://example.com/cal-shirt',
    title: 'Calibrated Oxford Shirt',
    brand: 'CalibratedBrand',
    garmentType: 'shirt',
    dataSource: 'scraped',
    hasPublishedMeasurements: true,
    availableSizes: [
      {
        sizeLabel: 'S',
        measurements: { chest: 102, shoulder: 43, sleeve: 62 },
      },
      {
        sizeLabel: 'M',
        measurements: { chest: 108, shoulder: 45, sleeve: 64 },
      },
      {
        sizeLabel: 'L',
        measurements: { chest: 114, shoulder: 47, sleeve: 66 },
      },
      {
        sizeLabel: 'XL',
        measurements: { chest: 120, shoulder: 49, sleeve: 68 },
      },
    ],
  };

  // Case A: Uncalibrated (offset = 0)
  const resUncal = matchSize(testUser, testGarment, 'regular', 0);
  console.log(`  Uncalibrated: Recommended ${resUncal.recommendedSize} (Score: ${resUncal.fitScore}%, Offset: ${resUncal.calibrationOffset}cm)`);
  assert(resUncal.recommendedSize === 'M', 'Uncalibrated recommends Size M');
  assert(resUncal.calibrationOffset === 0, 'Uncalibrated result reports calibrationOffset = 0');

  // Case B: Positive offset (+3.0 cm, brand runs small)
  // With +3.0cm offset, ideal target ease is [11, 17]cm (midpoint 14cm).
  // Size M ease (8cm) is now < minTarget (11cm).
  // Size L ease (14cm) is now exactly on the midpoint (14cm)!
  const resPos = matchSize(testUser, testGarment, 'regular', 3.0);
  console.log(`  Positive (+3.0cm): Recommended ${resPos.recommendedSize} (Score: ${resPos.fitScore}%, Offset: ${resPos.calibrationOffset}cm)`);
  assert(
    resPos.recommendedSize === 'L',
    'Positive calibration offset (+3.0cm) shifts recommendation from M to larger size L'
  );
  assert(resPos.calibrationOffset === 3.0, 'Result reports calibrationOffset = 3.0');
  assert(
    resPos.explanation.includes('brand calibration') || resPos.explanation.includes('runs small') || resPos.explanation.includes('offset'),
    'Explanation mentions brand calibration ease offset'
  );

  // Case C: Negative offset (-2.0 cm, brand runs large)
  // With -2.0cm offset, ideal target ease is [6, 12]cm (midpoint 9cm).
  // Size M ease (8cm) is near midpoint (9cm) -> score is very high.
  // Size L ease (14cm) is > maxTarget (12cm) -> penalized.
  const resNeg = matchSize(testUser, testGarment, 'regular', -2.0);
  console.log(`  Negative (-2.0cm): Recommended ${resNeg.recommendedSize} (Score: ${resNeg.fitScore}%, Offset: ${resNeg.calibrationOffset}cm)`);
  assert(
    resNeg.recommendedSize === 'M',
    'Negative calibration offset retains or prioritizes snugger Size M'
  );
  assert(resNeg.calibrationOffset === -2.0, 'Result reports calibrationOffset = -2.0');

  // Check that Size L score decreased under negative offset compared to uncalibrated
  const sizeLUncal = resUncal.allSizesComparison.find((s) => s.sizeLabel === 'L')?.score || 0;
  const sizeLNeg = resNeg.allSizesComparison.find((s) => s.sizeLabel === 'L')?.score || 0;
  assert(
    sizeLNeg < sizeLUncal,
    `Under negative offset (brand runs large), larger Size L score decreased from ${sizeLUncal}% to ${sizeLNeg}%`
  );

  // Case D: Auto-lookup from store when calibrationEaseOffset is omitted
  clearCalibrationFeedbacks();
  // Add 3 too_small feedbacks for CalibratedBrand shirt
  for (let i = 0; i < 3; i++) {
    recordFeedbackCalibration({
      id: `auto-fb-${i}`,
      garmentId: testGarment.id,
      productTitle: testGarment.title,
      brand: testGarment.brand,
      garmentType: testGarment.garmentType,
      profileId: `p-${i}`,
      profileName: `User-${i}`,
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      createdAt: new Date().toISOString(),
    });
  }

  // Call matchSize without 4th parameter
  const resAuto = matchSize(testUser, testGarment, 'regular');
  console.log(`  Auto-lookup from feedback store: Recommended ${resAuto.recommendedSize} (Offset: ${resAuto.calibrationOffset}cm)`);
  assertClose(resAuto.calibrationOffset!, 3.5, 0.01, 'Automatically looked up +3.5cm clamped offset from store');
  assert(resAuto.recommendedSize === 'L', 'Auto-calibrated recommendation shifts to larger Size L');
}

console.log('\n========================================================');
console.log('🎉 ALL MILESTONE 2 CALIBRATION TESTS PASSED PERFECTLY!');
console.log('========================================================\n');
