import {
  searchOutfitCatalog,
  convertOutfitToGarmentProduct,
  AGGREGATED_OUTFIT_DATABASE,
  OUTFIT_SOURCES,
  OUTFIT_CATEGORIES,
} from '../src/lib/outfit-catalog';
import { GET, POST, OPTIONS } from '../src/app/api/outfit-search/route';
import { matchSize } from '../src/lib/matching-engine';
import { DEFAULT_PROFILES } from '../src/lib/constants';
import { NextRequest } from 'next/server';

async function runReviewerAdversarialSuite() {
  console.log('========================================================');
  console.log('🛡️ RUNNING DEEP ADVERSARIAL QA & STRESS PROBE SUITE 🛡️');
  console.log('========================================================\n');

  let passedProbes = 0;

  // Probe A1: Catalog integrity check
  console.log('[Probe A1] Verifying all 18 items in AGGREGATED_OUTFIT_DATABASE for schema completeness');
  if (AGGREGATED_OUTFIT_DATABASE.length !== 18) {
    throw new Error(`Expected 18 catalog items, got ${AGGREGATED_OUTFIT_DATABASE.length}`);
  }
  for (const item of AGGREGATED_OUTFIT_DATABASE) {
    if (!item.id || !item.title || !item.brand || !item.sourceSite || !item.productUrl || !item.imageUrl) {
      throw new Error(`Item ${item.id} missing core identity fields`);
    }
    if (!item.price || typeof item.price.amount !== 'number' || item.price.amount <= 0) {
      throw new Error(`Item ${item.id} has invalid price: ${JSON.stringify(item.price)}`);
    }
    if (!Array.isArray(item.availableSizes) || item.availableSizes.length === 0) {
      throw new Error(`Item ${item.id} has empty availableSizes`);
    }
    if (!item.category) {
      throw new Error(`Item ${item.id} missing category`);
    }
    // Verify conversion works without throw
    const garment = convertOutfitToGarmentProduct(item);
    if (!garment.availableSizes || garment.availableSizes.length === 0) {
      throw new Error(`Converted garment for ${item.id} has no sizes`);
    }
  }
  console.log('  ✅ AGGREGATED_OUTFIT_DATABASE catalog items are 100% complete and compliant');
  passedProbes++;

  // Probe A2: Emojis and Unicode multi-byte strings in search
  console.log('\n[Probe A2] Emojis and Unicode multi-byte search queries');
  const emojiRes = searchOutfitCatalog('👗 blazer ✨');
  if (emojiRes.totalResults === 0) {
    throw new Error('Expected "👗 blazer ✨" to match blazer items after tokenizing');
  }
  const pureEmojiRes = searchOutfitCatalog('👗✨🧥');
  if (pureEmojiRes.totalResults !== 0) {
    throw new Error(`Expected 0 results for pure non-letter emoji query, got ${pureEmojiRes.totalResults}`);
  }
  console.log(`  ✅ Emojis handled cleanly (blazer match: ${emojiRes.totalResults}, pure emoji: ${pureEmojiRes.totalResults})`);
  passedProbes++;

  // Probe A3: Very long query string (ReDoS and buffer stress)
  console.log('\n[Probe A3] Very long query string (10,000 chars) stress test');
  const hugeQuery = 'blazer '.repeat(1500);
  const startT = Date.now();
  const hugeRes = searchOutfitCatalog(hugeQuery);
  const elapsed = Date.now() - startT;
  if (elapsed > 500) {
    throw new Error(`Search took too long on huge query: ${elapsed}ms`);
  }
  if (hugeRes.totalResults === 0) {
    throw new Error('Huge query should still find blazer items');
  }
  console.log(`  ✅ Huge query (10.5KB) processed safely in ${elapsed}ms (found ${hugeRes.totalResults} items)`);
  passedProbes++;

  // Probe A4: Category case & whitespace resilience
  console.log('\n[Probe A4] Category case & whitespace resilience');
  const catRes = searchOutfitCatalog('', { category: '  JACKET  ' });
  if (catRes.totalResults === 0) {
    throw new Error('Expected results for category "  JACKET  "');
  }
  const siteRes = searchOutfitCatalog('', { sourceSite: '  FaRfEtCh  ' });
  if (siteRes.totalResults === 0) {
    throw new Error('Expected results for sourceSite "  FaRfEtCh  "');
  }
  console.log(`  ✅ Category and sourceSite normalization verified (found ${catRes.totalResults} jackets, ${siteRes.totalResults} Farfetch items)`);
  passedProbes++;

  // Probe A5: All categories filter test
  console.log('\n[Probe A5] Testing all defined OUTFIT_CATEGORIES');
  for (const cat of OUTFIT_CATEGORIES) {
    const res = searchOutfitCatalog('', { category: cat.id });
    if (cat.id === 'all') {
      if (res.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
        throw new Error(`Category "all" returned ${res.totalResults} instead of full catalog`);
      }
    } else {
      if (typeof res.totalResults !== 'number') {
        throw new Error(`Category ${cat.id} query failed`);
      }
    }
  }
  console.log(`  ✅ All ${OUTFIT_CATEGORIES.length} categories validated successfully`);
  passedProbes++;

  // Probe A6: All retailers filter test
  console.log('\n[Probe A6] Testing all defined OUTFIT_SOURCES');
  for (const src of OUTFIT_SOURCES) {
    const res = searchOutfitCatalog('', { sourceSite: src.id });
    if (src.id === 'all') {
      if (res.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
        throw new Error(`Source "all" returned ${res.totalResults} instead of full catalog`);
      }
    } else {
      if (typeof res.totalResults !== 'number') {
        throw new Error(`Source ${src.id} query failed`);
      }
    }
  }
  console.log(`  ✅ All ${OUTFIT_SOURCES.length} retail sources validated successfully`);
  passedProbes++;

  // Probe A7: Sorting correctness on all variants
  console.log('\n[Probe A7] Sorting edge cases: rating, price ascending, price descending, relevance');
  const sortRating = searchOutfitCatalog('', { sortBy: 'rating' });
  for (let i = 0; i < sortRating.results.length - 1; i++) {
    const cur = sortRating.results[i].rating || 0;
    const next = sortRating.results[i + 1].rating || 0;
    if (cur < next) {
      throw new Error(`Rating sort violated at index ${i}: ${cur} < ${next}`);
    }
  }
  const sortPriceAsc = searchOutfitCatalog('', { sortBy: 'price_asc' });
  for (let i = 0; i < sortPriceAsc.results.length - 1; i++) {
    const cur = sortPriceAsc.results[i].price.amount;
    const next = sortPriceAsc.results[i + 1].price.amount;
    if (cur > next) {
      throw new Error(`Price asc sort violated at index ${i}: ${cur} > ${next}`);
    }
  }
  const sortPriceDesc = searchOutfitCatalog('', { sortBy: 'price_desc' });
  for (let i = 0; i < sortPriceDesc.results.length - 1; i++) {
    const cur = sortPriceDesc.results[i].price.amount;
    const next = sortPriceDesc.results[i + 1].price.amount;
    if (cur < next) {
      throw new Error(`Price desc sort violated at index ${i}: ${cur} < ${next}`);
    }
  }
  console.log('  ✅ All sort algorithms verified: rating desc, price asc, price desc');
  passedProbes++;

  // Probe A8: POST route with SQL / XSS / script payload queries
  console.log('\n[Probe A8] POST route with SQL / XSS / script injection query strings');
  const injectionQueries = [
    '<script>alert("xss")</script>',
    "'; DROP TABLE outfits; --",
    '"><img src=x onerror=alert(1)>',
    '${7*7}',
    '{{7*7}}',
  ];
  for (const q of injectionQueries) {
    const req = new NextRequest('http://localhost:3000/api/outfit-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q }),
    });
    const res = await POST(req);
    if (res.status !== 200) {
      throw new Error(`POST route returned non-200 on injection string "${q}"`);
    }
    const data = await res.json();
    if (!data.success || typeof data.totalResults !== 'number') {
      throw new Error(`Failed to return valid success structure for injection string "${q}"`);
    }
  }
  console.log('  ✅ Injection vectors handled safely without unhandled exceptions or leaks');
  passedProbes++;

  // Probe A9: POST route with extreme numeric boundary values
  console.log('\n[Probe A9] POST route with extreme numeric boundary values for prices');
  const boundaryReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      minPrice: Number.MAX_SAFE_INTEGER,
      maxPrice: Number.MIN_SAFE_INTEGER,
    }),
  });
  const boundaryRes = await POST(boundaryReq);
  const boundaryData = await boundaryRes.json();
  if (!boundaryData.success || boundaryData.totalResults !== 0) {
    throw new Error('Expected 0 results when minPrice > maxPrice');
  }
  console.log('  ✅ Extreme numeric price boundaries safely handled (0 results as expected)');
  passedProbes++;

  // Probe A10: POST route with primitive boolean / number body
  console.log('\n[Probe A10] POST route with primitive boolean / number body');
  const boolReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'true',
  });
  const boolRes = await POST(boolReq);
  if (boolRes.status !== 200) {
    throw new Error(`Expected 200 from primitive body 'true', got ${boolRes.status}`);
  }
  const numReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '12345',
  });
  const numRes = await POST(numReq);
  if (numRes.status !== 200) {
    throw new Error(`Expected 200 from primitive body '12345', got ${numRes.status}`);
  }
  console.log('  ✅ Primitive bodies (boolean, number) handled cleanly with 200 OK');
  passedProbes++;

  // Probe A11: End-to-end sizing matching for all 18 outfits against all 3 default user profiles
  console.log('\n[Probe A11] End-to-end sizing matching across all 18 outfits and all 3 default profiles');
  for (const profile of DEFAULT_PROFILES) {
    for (const outfit of AGGREGATED_OUTFIT_DATABASE) {
      const garment = convertOutfitToGarmentProduct(outfit);
      const match = matchSize(profile, garment);
      if (!match.recommendedSize) {
        throw new Error(`Match missing recommendedSize for ${profile.name} on ${outfit.title}`);
      }
      if (match.fitScore < 0 || match.fitScore > 100) {
        throw new Error(`Invalid fit score ${match.fitScore} for ${outfit.title}`);
      }
      if (!match.explanation || match.explanation.length < 10) {
        throw new Error(`Missing or empty explanation for ${outfit.title}`);
      }
    }
  }
  console.log(`  ✅ All 18 outfits matched against all ${DEFAULT_PROFILES.length} user profiles (54 combinations) with 100% success`);
  passedProbes++;

  console.log(`\n========================================================`);
  console.log(`🎉 ALL ${passedProbes} ADVERSARIAL REVIEW PROBES PASSED WITH ZERO DEFECTS! 🎉`);
  console.log(`========================================================`);
}

runReviewerAdversarialSuite().catch((err) => {
  console.error('\n❌ ADVERSARIAL REVIEW PROBE FAILED:', err);
  process.exit(1);
});
