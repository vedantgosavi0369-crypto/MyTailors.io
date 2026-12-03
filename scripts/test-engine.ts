import { DEFAULT_PROFILES, DEMO_GARMENT_PRODUCTS } from '../src/lib/constants';
import { matchSize } from '../src/lib/matching-engine';

console.log('--- RUNNING TRIALROOM.AI ENGINE TESTS ---');

const userMe = DEFAULT_PROFILES[0]; // Alex: 98cm chest, 82cm waist
const zaraShirt = DEMO_GARMENT_PRODUCTS[0]; // Zara Linen Shirt: S(100), M(106), L(112), XL(118)
const levisJeans = DEMO_GARMENT_PRODUCTS[1]; // Levi's 511: 30(80), 31(82.5), 32(85), 34(90)

// Test 1: Regular fit for Alex on Zara Shirt (Chest 98cm)
// Expected: Size M has 106cm (+8cm ease), which is optimal regular ease [8, 14]
const resultRegularShirt = matchSize(userMe, zaraShirt, 'regular');
console.log('Test 1 (Zara Shirt - Regular):');
console.log(`  Recommended: ${resultRegularShirt.recommendedSize}`);
console.log(`  Confidence: ${resultRegularShirt.confidence}`);
console.log(`  Fit Score: ${resultRegularShirt.fitScore}%`);
console.log(`  Explanation: ${resultRegularShirt.explanation}`);
if (resultRegularShirt.recommendedSize !== 'M') {
  console.error('FAIL: Expected Size M for 98cm chest with regular fit');
  process.exit(1);
}

// Test 2: Slim fit for Alex on Zara Shirt
// Expected: Size S has 100cm (+2cm to +4cm ease), or Size M
const resultSlimShirt = matchSize(userMe, zaraShirt, 'slim');
console.log('\nTest 2 (Zara Shirt - Slim):');
console.log(`  Recommended: ${resultSlimShirt.recommendedSize}`);
console.log(`  Fit Score: ${resultSlimShirt.fitScore}%`);

// Test 3: Regular fit for Alex on Levi's Jeans (Waist 82cm)
// Expected: Size 31W (82.5cm, +0.5cm ease) or Size 32W (85cm, +3cm ease)
const resultJeans = matchSize(userMe, levisJeans, 'regular');
console.log('\nTest 3 (Levi Jeans - Regular):');
console.log(`  Recommended: ${resultJeans.recommendedSize}`);
console.log(`  Alternative: ${resultJeans.alternativeSize}`);
console.log(`  Fit Score: ${resultJeans.fitScore}%`);
console.log(`  Explanation: ${resultJeans.explanation}`);

// Test 4: Low confidence when garment has no measurements
const unmeasuredGarment = {
  ...zaraShirt,
  hasPublishedMeasurements: false,
};
const resultLowConfidence = matchSize(userMe, unmeasuredGarment, 'regular');
console.log('\nTest 4 (Unmeasured Garment Confidence):');
console.log(`  Confidence: ${resultLowConfidence.confidence}`);
if (resultLowConfidence.confidence !== 'Low') {
  console.error('FAIL: Expected Low confidence for unmeasured garment');
  process.exit(1);
}

console.log('\nALL MATCHING ENGINE TESTS PASSED SUCCESSFULLY! ✨');
