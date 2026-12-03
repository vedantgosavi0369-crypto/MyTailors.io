import {
  searchOutfitCatalog,
  convertOutfitToGarmentProduct,
  AGGREGATED_OUTFIT_DATABASE,
  OUTFIT_SOURCES,
} from '../src/lib/outfit-catalog';
import { matchSize } from '../src/lib/matching-engine';
import { DEFAULT_PROFILES } from '../src/lib/constants';

console.log('--- RUNNING OUTFIT SEARCH & MULTI-SITE AGGREGATOR TESTS ---');

// 1. Verify Catalog Completeness
console.log(`\n[Test 1] Database Catalog Size: ${AGGREGATED_OUTFIT_DATABASE.length} items`);
if (AGGREGATED_OUTFIT_DATABASE.length < 10) {
  console.error('FAIL: Expected at least 10 items in multi-site database');
  process.exit(1);
}

// Check distinct retailers
const distinctSources = Array.from(new Set(AGGREGATED_OUTFIT_DATABASE.map((item) => item.sourceSite)));
console.log(`  Distinct Online Retailers (${distinctSources.length}):`, distinctSources.join(', '));
if (distinctSources.length < 5) {
  console.error('FAIL: Expected at least 5 distinct retailers');
  process.exit(1);
}

// 2. Query search: "linen"
console.log('\n[Test 2] Query Search for "linen":');
const linenResults = searchOutfitCatalog('linen');
console.log(`  Found ${linenResults.totalResults} results`);
if (linenResults.totalResults === 0) {
  console.error('FAIL: Expected results for "linen"');
  process.exit(1);
}
for (const item of linenResults.results) {
  if (!item.title || !item.brand || !item.sourceSite || !item.imageUrl || !item.productUrl || !item.price) {
    console.error('FAIL: Missing required product fields in item', item);
    process.exit(1);
  }
  console.log(`  - [${item.sourceSite}] ${item.brand}: ${item.title} ($${item.price.amount})`);
}

// 3. Multi-Site Retailer Filtering
console.log('\n[Test 3] Retailer Filter ("Farfetch"):');
const farfetchResults = searchOutfitCatalog('', { sourceSite: 'Farfetch' });
console.log(`  Farfetch items found: ${farfetchResults.totalResults}`);
if (farfetchResults.totalResults === 0) {
  console.error('FAIL: Expected items from Farfetch');
  process.exit(1);
}
for (const item of farfetchResults.results) {
  if (item.sourceSite.toLowerCase() !== 'farfetch') {
    console.error(`FAIL: Item sourceSite "${item.sourceSite}" is not Farfetch`);
    process.exit(1);
  }
}

console.log('\n[Test 4] Retailer Filter ("Zara"):');
const zaraResults = searchOutfitCatalog('', { sourceSite: 'Zara' });
console.log(`  Zara items found: ${zaraResults.totalResults}`);
if (zaraResults.totalResults === 0) {
  console.error('FAIL: Expected items from Zara');
  process.exit(1);
}
for (const item of zaraResults.results) {
  if (item.sourceSite.toLowerCase() !== 'zara') {
    console.error(`FAIL: Item sourceSite "${item.sourceSite}" is not Zara`);
    process.exit(1);
  }
}

// 4. Category Filtering
console.log('\n[Test 5] Category Filter ("trouser"):');
const trouserResults = searchOutfitCatalog('', { category: 'trouser' });
console.log(`  Trouser items found: ${trouserResults.totalResults}`);
if (trouserResults.totalResults === 0) {
  console.error('FAIL: Expected items in category trouser');
  process.exit(1);
}
for (const item of trouserResults.results) {
  if (item.category !== 'trouser') {
    console.error(`FAIL: Item category "${item.category}" is not trouser`);
    process.exit(1);
  }
}

// 5. Price Sorting
console.log('\n[Test 6] Price Ascending Sort:');
const ascResults = searchOutfitCatalog('', { sortBy: 'price_asc' });
for (let i = 1; i < ascResults.results.length; i++) {
  if (ascResults.results[i].price.amount < ascResults.results[i - 1].price.amount) {
    console.error(`FAIL: Price order violated at index ${i}: ${ascResults.results[i - 1].price.amount} > ${ascResults.results[i].price.amount}`);
    process.exit(1);
  }
}
console.log(`  Lowest price: $${ascResults.results[0].price.amount}, Highest price: $${ascResults.results[ascResults.results.length - 1].price.amount}`);

console.log('\n[Test 7] Price Descending Sort:');
const descResults = searchOutfitCatalog('', { sortBy: 'price_desc' });
for (let i = 1; i < descResults.results.length; i++) {
  if (descResults.results[i].price.amount > descResults.results[i - 1].price.amount) {
    console.error(`FAIL: Price desc order violated at index ${i}`);
    process.exit(1);
  }
}
console.log(`  Highest price: $${descResults.results[0].price.amount}, Lowest price: $${descResults.results[descResults.results.length - 1].price.amount}`);

// 6. Edge cases: Empty input & Non-matching input
console.log('\n[Test 8] Non-matching Query:');
const emptyResults = searchOutfitCatalog('xyznonexistentrandomquery999');
if (emptyResults.totalResults !== 0) {
  console.error(`FAIL: Expected 0 results for non-existent query, got ${emptyResults.totalResults}`);
  process.exit(1);
}
console.log('  Cleanly returned 0 results for non-matching query');

console.log('\n[Test 9] Case-insensitivity & Whitespace Padding:');
const paddedResults = searchOutfitCatalog('   BlAzEr   ');
if (paddedResults.totalResults === 0) {
  console.error('FAIL: Expected results for padded "   BlAzEr   "');
  process.exit(1);
}
console.log(`  Padded search matched ${paddedResults.totalResults} blazer items`);

// 7. Sizing Engine Integration
console.log('\n[Test 10] Conversion to GarmentProduct & Sizing Match:');
const testUser = DEFAULT_PROFILES[0]; // Alex (Chest 98cm, Waist 82cm)
const farfetchBlazer = AGGREGATED_OUTFIT_DATABASE[0]; // Ami Paris Wool Blazer
const convertedBlazer = convertOutfitToGarmentProduct(farfetchBlazer);

console.log(`  Converted product: "${convertedBlazer.title}" by ${convertedBlazer.brand}`);
console.log(`  Garment Type: ${convertedBlazer.garmentType}, Sizes count: ${convertedBlazer.availableSizes.length}`);

const matchResult = matchSize(testUser, convertedBlazer, 'regular');
console.log(`  Match recommendation: ${matchResult.recommendedSize}`);
console.log(`  Fit Score: ${matchResult.fitScore}%`);
console.log(`  Confidence: ${matchResult.confidence}`);
console.log(`  Tailor Explanation: ${matchResult.explanation}`);

if (!matchResult.recommendedSize || matchResult.fitScore <= 0) {
  console.error('FAIL: Expected valid size recommendation for converted aggregated outfit');
  process.exit(1);
}

console.log('\n✨ ALL OUTFIT SEARCH & AGGREGATOR TESTS PASSED WITH 100% SUCCESS! ✨');
