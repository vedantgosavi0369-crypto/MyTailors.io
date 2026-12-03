import {
  searchOutfitCatalog,
  convertOutfitToGarmentProduct,
  AGGREGATED_OUTFIT_DATABASE,
} from '../src/lib/outfit-catalog';
import { GET, POST, OPTIONS } from '../src/app/api/outfit-search/route';
import { matchSize } from '../src/lib/matching-engine';
import { DEFAULT_PROFILES } from '../src/lib/constants';
import { NextRequest } from 'next/server';

async function runAdversarialTests() {
  console.log('=== RUNNING ADVERSARIAL OUTFIT SEARCH EDGE-CASE SUITE ===\n');

  // Edge Case 1: Null, undefined, and empty string queries
  console.log('[Probe 1] Null, undefined, and empty string queries');
  const nullQueryRes = searchOutfitCatalog(null as unknown as string);
  if (nullQueryRes.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
    throw new Error(`Expected all catalog items on null query, got ${nullQueryRes.totalResults}`);
  }
  const undefinedQueryRes = searchOutfitCatalog(undefined as unknown as string);
  if (undefinedQueryRes.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
    throw new Error(`Expected all catalog items on undefined query, got ${undefinedQueryRes.totalResults}`);
  }
  const emptyRes = searchOutfitCatalog('     ');
  if (emptyRes.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
    throw new Error(`Expected all catalog items on whitespace query, got ${emptyRes.totalResults}`);
  }
  console.log('  ✅ Null/undefined/empty queries handled cleanly without TypeError');

  // Edge Case 2: Punctuation attached to search tokens
  console.log('\n[Probe 2] Trailing and leading punctuation in search query');
  const commaRes = searchOutfitCatalog('blazer,');
  if (commaRes.totalResults < 2) {
    throw new Error(`Expected at least 2 blazers for "blazer,", got ${commaRes.totalResults}`);
  }
  const punctRes = searchOutfitCatalog('“linen shirt!”');
  if (punctRes.totalResults < 1) {
    throw new Error(`Expected linen shirt match for "“linen shirt!”", got ${punctRes.totalResults}`);
  }
  console.log(`  ✅ Punctuation stripped cleanly: "blazer," -> ${commaRes.totalResults} items, "“linen shirt!”" -> ${punctRes.totalResults} items`);

  // Edge Case 3: Accents & diacritics
  console.log('\n[Probe 3] Diacritics and international character normalization');
  const accentZaraRes = searchOutfitCatalog('zàra');
  if (accentZaraRes.totalResults < 2) {
    throw new Error(`Expected Zara items for "zàra", got ${accentZaraRes.totalResults}`);
  }
  console.log(`  ✅ Accent normalization verified: "zàra" matched ${accentZaraRes.totalResults} items`);

  // Edge Case 4: Extreme price bounds and NaN handling
  console.log('\n[Probe 4] Extreme price bounds and NaN values');
  const negPriceRes = searchOutfitCatalog('', { minPrice: -100, maxPrice: 1000 });
  if (negPriceRes.totalResults === 0) {
    throw new Error('Expected items when minPrice is negative');
  }
  const invertedPriceRes = searchOutfitCatalog('', { minPrice: 500, maxPrice: 50 });
  if (invertedPriceRes.totalResults !== 0) {
    throw new Error(`Expected 0 items when minPrice (500) > maxPrice (50), got ${invertedPriceRes.totalResults}`);
  }
  const nanPriceRes = searchOutfitCatalog('', { minPrice: NaN, maxPrice: NaN });
  if (nanPriceRes.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
    throw new Error(`Expected all items when min/maxPrice are NaN, got ${nanPriceRes.totalResults}`);
  }
  console.log('  ✅ Negative prices clamped to 0, inverted bounds return 0, NaN ignored safely');

  // Edge Case 5: Route GET with non-numeric query parameters
  console.log('\n[Probe 5] Route GET with invalid query string params');
  const invalidGetReq = new NextRequest('http://localhost:3000/api/outfit-search?minPrice=abc&maxPrice=xyz&q=blazer');
  const invalidGetRes = await GET(invalidGetReq);
  if (invalidGetRes.status !== 200) {
    throw new Error(`Expected 200 OK from GET with invalid prices, got ${invalidGetRes.status}`);
  }
  const invalidGetData = await invalidGetRes.json();
  if (!invalidGetData.success || invalidGetData.totalResults === 0) {
    throw new Error('Expected valid search results despite invalid price strings in query');
  }
  console.log(`  ✅ Route GET handled invalid price query parameters gracefully (found ${invalidGetData.totalResults} items)`);

  // Edge Case 6: Route POST with string numbers and empty/null body
  console.log('\n[Probe 6] Route POST with string numbers and null query');
  const postStringPriceReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: null,
      minPrice: '30',
      maxPrice: '200',
    }),
  });
  const postStringPriceRes = await POST(postStringPriceReq);
  const postStringPriceData = await postStringPriceRes.json();
  if (!postStringPriceData.success || postStringPriceData.totalResults === 0) {
    throw new Error('Expected results for stringified price bounds');
  }
  for (const item of postStringPriceData.results) {
    if (item.price.amount < 30 || item.price.amount > 200) {
      throw new Error(`Price ${item.price.amount} violated bounds [30, 200]`);
    }
  }
  console.log(`  ✅ Route POST parsed stringified price bounds cleanly: ${postStringPriceData.totalResults} items in [$30, $200]`);

  // Edge Case 7: LLM JSON extraction resilience simulation
  console.log('\n[Probe 7] Resilient JSON extraction from LLM response');
  const mockLlmResponse = `
Here are the aggregated luxury outfits matching your search:
\`\`\`json
[
  {
    "id": "mock-outfit-1",
    "title": "Bespoke Silk Shirt",
    "brand": "Atelier Test",
    "sourceSite": "Zara",
    "sourceSiteUrl": "https://zara.com",
    "productUrl": "https://zara.com/test",
    "imageUrl": "https://images.unsplash.com/photo-1507679799987-c73779587ccf",
    "price": { "amount": 95, "currency": "USD" },
    "category": "shirt",
    "description": "Silk shirt",
    "availableSizes": ["S", "M", "L"],
    "rating": 4.8,
    "inStock": true
  }
]
\`\`\`
Let me know if you need more recommendations!
  `;
  const jsonMatch = mockLlmResponse.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (!jsonMatch) {
    throw new Error('Failed to extract JSON array from conversational markdown wrapper');
  }
  const extractedItems = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(extractedItems) || extractedItems[0].brand !== 'Atelier Test') {
    throw new Error('Extracted items invalid');
  }
  console.log('  ✅ Extracted JSON array from conversational markdown wrapper successfully');

  // Edge Case 8: End-to-end Garment Product conversion for all items
  console.log('\n[Probe 8] Garment conversion and matching engine compatibility');
  const testUser = DEFAULT_PROFILES[0];
  for (const item of AGGREGATED_OUTFIT_DATABASE) {
    const garment = convertOutfitToGarmentProduct(item);
    const match = matchSize(testUser, garment);
    if (!match.recommendedSize || typeof match.fitScore !== 'number') {
      throw new Error(`Failed to calculate sizing match for ${item.title}`);
    }
  }
  console.log(`  ✅ All ${AGGREGATED_OUTFIT_DATABASE.length} items in catalog converted and matched with sizing engine`);

  // Edge Case 9: Conversion robustness with missing sizes, malformed price, or missing fields
  console.log('\n[Probe 9] Outfit conversion resilience with missing/malformed fields');
  const malformedOutfit1 = {
    id: 'malformed-1',
    title: 'Minimal Blazer',
    brand: 'Ghost Brand',
    sourceSite: 'Zara',
    sourceSiteUrl: 'https://zara.com',
    productUrl: 'https://zara.com/p1',
    imageUrl: '',
    price: 120 as any, // primitive number instead of object
    category: 'jacket' as any,
    description: '',
    // availableSizes missing
  };
  const g1 = convertOutfitToGarmentProduct(malformedOutfit1 as any);
  if (!g1.availableSizes || g1.availableSizes.length === 0 || g1.availableSizes[0].sizeLabel !== 'Standard') {
    throw new Error('Expected fallback Standard size for outfit with missing availableSizes');
  }
  const match1 = matchSize(testUser, g1);
  if (!match1.recommendedSize) {
    throw new Error('Expected successful matching calculation for malformed outfit');
  }

  const malformedOutfit2 = {
    id: 'malformed-2',
    price: { amount: '149.99' } as any, // string amount
    availableSizes: ['M', 'L'],
  };
  const g2 = convertOutfitToGarmentProduct(malformedOutfit2 as any);
  if (g2.title !== 'Curated Garment' || !g2.notes.includes('149.99')) {
    throw new Error('Expected safe default title and parsed price note');
  }
  console.log('  ✅ Handled missing availableSizes, primitive/string prices, and omitted fields without throwing');

  // Edge Case 10: Special regex characters in search query
  console.log('\n[Probe 10] Special regex metacharacters in search queries');
  const regexQuery = '.*+?^${}()|[]\\';
  const regexRes = searchOutfitCatalog(regexQuery);
  if (typeof regexRes.totalResults !== 'number') {
    throw new Error('Regex metacharacters caused search error');
  }
  const partialRegexRes = searchOutfitCatalog('zara (silk)');
  if (typeof partialRegexRes.totalResults !== 'number') {
    throw new Error('Query with parentheses caused search error');
  }
  console.log(`  ✅ Regex metacharacters and parentheses handled cleanly (results: ${regexRes.totalResults})`);

  // Edge Case 11: LLM Sanitization Logic
  console.log('\n[Probe 11] LLM Generated item schema sanitization');
  const rawLlmItems = [
    {
      id: 'gen-1',
      title: 'Silk Evening Top',
      price: 89.5, // number
      category: 'shirt',
      // availableSizes missing
    },
    {
      id: 'gen-2',
      title: 'Oversized Wool Coat',
      price: { amount: '220', originalAmount: '290' }, // string amounts
      availableSizes: ['S', 'M'],
      category: 'UNKNOWN_CATEGORY',
    },
  ];
  const sanitizedLlm = rawLlmItems.map((item, idx) => {
    const itemPrice = item.price as any;
    const priceAmount =
      typeof itemPrice === 'number'
        ? itemPrice
        : itemPrice && typeof itemPrice === 'object' && !isNaN(Number(itemPrice.amount))
        ? Number(itemPrice.amount)
        : typeof itemPrice === 'string' && !isNaN(Number(itemPrice))
        ? Number(itemPrice)
        : 85;

    const originalAmount =
      itemPrice && typeof itemPrice === 'object' && !isNaN(Number(itemPrice.originalAmount))
        ? Number(itemPrice.originalAmount)
        : undefined;

    const sizes =
      Array.isArray((item as any).availableSizes) && (item as any).availableSizes.length > 0
        ? (item as any).availableSizes.map(String)
        : ['S', 'M', 'L', 'XL'];

    const allowedCats = ['shirt', 'jacket', 'trouser', 'jeans', 'dress', 'outerwear', 'hoodie'];
    const catString = typeof item.category === 'string' ? item.category.toLowerCase() : 'jacket';
    const validCat = allowedCats.includes(catString) ? catString : 'jacket';

    return {
      id: item.id,
      title: item.title,
      price: { amount: priceAmount, currency: 'USD', ...(originalAmount !== undefined ? { originalAmount } : {}) },
      availableSizes: sizes,
      category: validCat,
    };
  });
  if (sanitizedLlm[0].price.amount !== 89.5 || sanitizedLlm[0].availableSizes.length !== 4) {
    throw new Error('Sanitization failed for item 1');
  }
  if (sanitizedLlm[1].price.amount !== 220 || sanitizedLlm[1].price.originalAmount !== 290 || sanitizedLlm[1].category !== 'jacket') {
    throw new Error('Sanitization failed for item 2');
  }
  console.log('  ✅ LLM schema sanitization transforms malformed price, sizes, and category into valid schema');

  // Edge Case 12: Route POST with literal null, array, and non-object JSON bodies
  console.log('\n[Probe 12] Route POST with literal null, array, and primitive JSON payloads');
  const postNullBodyReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null',
  });
  const postNullBodyRes = await POST(postNullBodyReq);
  if (postNullBodyRes.status !== 200) {
    const errorBody = await postNullBodyRes.json();
    throw new Error(`Expected 200 OK from POST with body "null", got ${postNullBodyRes.status} (error: ${errorBody.error})`);
  }
  const postNullBodyData = await postNullBodyRes.json();
  if (!postNullBodyData.success || postNullBodyData.totalResults === 0) {
    throw new Error('Expected default search results when body is "null"');
  }

  const postArrayBodyReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '[]',
  });
  const postArrayBodyRes = await POST(postArrayBodyReq);
  if (postArrayBodyRes.status !== 200) {
    throw new Error(`Expected 200 OK from POST with body "[]", got ${postArrayBodyRes.status}`);
  }
  console.log('  ✅ Handled literal null, array, and non-dict JSON bodies gracefully without 500 TypeError');

  // Edge Case 13: Whitespace price bounds and non-finite numbers in POST
  console.log('\n[Probe 13] Whitespace price bounds and non-finite numbers in route');
  const whitespacePriceReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      minPrice: '   ',
      maxPrice: '   ',
      query: 'blazer',
    }),
  });
  const whitespacePriceRes = await POST(whitespacePriceReq);
  const whitespacePriceData = await whitespacePriceRes.json();
  if (!whitespacePriceData.success || whitespacePriceData.totalResults === 0) {
    throw new Error('Expected whitespace price bounds to be ignored cleanly');
  }
  console.log(`  ✅ Whitespace price bounds cleanly ignored (returned ${whitespacePriceData.totalResults} blazers)`);

  // Edge Case 14: Symbol/punctuation-only search queries must return 0 results
  console.log('\n[Probe 14] Symbol and punctuation-only search queries');
  const symbolQueryRes = searchOutfitCatalog('???');
  if (symbolQueryRes.totalResults !== 0) {
    throw new Error(`Expected 0 results for punctuation-only query "???", got ${symbolQueryRes.totalResults}`);
  }
  const punctQueryRes2 = searchOutfitCatalog('!@#$%^');
  if (punctQueryRes2.totalResults !== 0) {
    throw new Error(`Expected 0 results for "!@#$%^", got ${punctQueryRes2.totalResults}`);
  }
  console.log('  ✅ Punctuation/symbol-only queries return 0 results, empty/whitespace queries return full catalog');

  // Edge Case 15: Case-insensitive measurement key matching & empty spec objects
  console.log('\n[Probe 15] Measurement resolution resilience and empty spec validation');
  const outfitWithMismatchedCase = {
    id: 'case-test-1',
    title: 'Twill Trench',
    brand: 'Atelier Case',
    sourceSite: 'SSENSE',
    sourceSiteUrl: 'https://ssense.com',
    productUrl: 'https://ssense.com/test',
    imageUrl: '',
    price: { amount: 250, currency: 'USD' },
    category: 'jacket' as const,
    description: 'Test trench',
    availableSizes: ['s', 'M'],
    measurements: {
      'S': { chest: 104, shoulder: 46 }, // Uppercase S vs lowercase 's'
      'M': {}, // Empty nested spec
    },
  };
  const gCase = convertOutfitToGarmentProduct(outfitWithMismatchedCase as any);
  if (!gCase.availableSizes[0].measurements.chest || gCase.availableSizes[0].measurements.chest !== 104) {
    throw new Error('Expected lowercase "s" in availableSizes to match uppercase "S" in measurements map');
  }
  if (!gCase.hasPublishedMeasurements) {
    throw new Error('Expected hasPublishedMeasurements to be true when S has dimensions');
  }

  const outfitWithOnlyEmptySpecs = {
    id: 'empty-spec-test',
    availableSizes: ['M', 'L'],
    measurements: {
      'M': {},
      'L': {},
    },
  };
  const gEmpty = convertOutfitToGarmentProduct(outfitWithOnlyEmptySpecs as any);
  if (gEmpty.hasPublishedMeasurements) {
    throw new Error('Expected hasPublishedMeasurements to be false when all measurement specs are empty objects');
  }
  console.log('  ✅ Case-insensitive measurement keys resolved and empty nested specs correctly rejected');

  // Edge Case 16: Route GET error handling and CORS headers
  console.log('\n[Probe 16] Route GET and OPTIONS CORS verification');
  const optionsReq = await OPTIONS();
  if (optionsReq.status !== 204 || optionsReq.headers.get('Access-Control-Allow-Origin') !== '*') {
    throw new Error('OPTIONS preflight failed to provide standard CORS headers');
  }
  const getReq = new NextRequest('http://localhost:3000/api/outfit-search?source=zara&category=shirt');
  const getRes = await GET(getReq);
  if (getRes.status !== 200 || getRes.headers.get('Access-Control-Allow-Origin') !== '*') {
    throw new Error('GET request failed to return 200 with CORS headers');
  }
  const getData = await getRes.json();
  if (!getData.success || getData.totalResults === 0) {
    throw new Error('Expected Zara shirts in GET response');
  }
  console.log(`  ✅ GET and OPTIONS verified with valid CORS headers and ${getData.totalResults} Zara shirts returned`);

  // Edge Case 17: Filter enforcement on augmented/external products
  console.log('\n[Probe 17] Filter enforcement on multi-site results');
  const postFilteredReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceSite: 'zara',
      minPrice: 50,
      maxPrice: 100,
    }),
  });
  const postFilteredRes = await POST(postFilteredReq);
  const postFilteredData = await postFilteredRes.json();
  if (!postFilteredData.success) {
    throw new Error('Failed to retrieve filtered outfit results');
  }
  for (const item of postFilteredData.results) {
    if (item.sourceSite.toLowerCase() !== 'zara') {
      throw new Error(`Item ${item.title} violated sourceSite filter (got ${item.sourceSite})`);
    }
    if (item.price.amount < 50 || item.price.amount > 100) {
      throw new Error(`Item ${item.title} price ${item.price.amount} violated [$50, $100]`);
    }
  }
  console.log(`  ✅ Filter enforcement strictly validated across ${postFilteredData.totalResults} returned items`);

  // Edge Case 18: Primitive/numeric queries and filter values without throwing TypeError
  console.log('\n[Probe 18] Non-string query & filter values');
  const numericQueryRes = searchOutfitCatalog(12345 as unknown as string, {
    sourceSite: 999 as unknown as string,
    category: 123 as unknown as string,
  });
  if (typeof numericQueryRes.totalResults !== 'number') {
    throw new Error('Expected search result object on numeric query and filter arguments');
  }
  console.log('  ✅ Non-string queries and filters coerced safely without throwing TypeError');

  // Edge Case 19: Inferring availableSizes from measurements map when availableSizes is omitted
  console.log('\n[Probe 19] Inferred availableSizes from measurements dictionary');
  const outfitWithoutSizes = {
    id: 'inferred-sizes-test',
    title: 'Tailored Waistcoat',
    brand: 'Atelier Inferred',
    sourceSite: 'Mango',
    sourceSiteUrl: 'https://mango.com',
    productUrl: 'https://mango.com/test',
    imageUrl: '',
    price: { amount: 80, currency: 'USD' },
    category: 'jacket' as const,
    description: 'Waistcoat with sizes only in measurements',
    availableSizes: [] as string[],
    measurements: {
      '38 (S)': { chest: 96, shoulder: 42 },
      '40 (M)': { chest: 102, shoulder: 44 },
    },
  };
  const gInferred = convertOutfitToGarmentProduct(outfitWithoutSizes as any);
  if (gInferred.availableSizes.length !== 2) {
    throw new Error(`Expected 2 sizes inferred from measurements, got ${gInferred.availableSizes.length}`);
  }
  if (!gInferred.hasPublishedMeasurements) {
    throw new Error('Expected hasPublishedMeasurements to be true when sizes were inferred from measurements');
  }
  const matchInferred = matchSize(testUser, gInferred);
  if (!matchInferred.recommendedSize) {
    throw new Error('Expected valid recommendation from inferred sizes');
  }
  console.log(`  ✅ Inferred sizes from measurements map cleanly: ${gInferred.availableSizes.map((s) => s.sizeLabel).join(', ')}`);

  // Edge Case 20: Extreme malformed price resilience in conversion
  console.log('\n[Probe 20] Malformed price resilience in conversion');
  const outfitNanPrice = {
    id: 'nan-price',
    price: { amount: 'invalid-price' } as any,
  };
  const gNan = convertOutfitToGarmentProduct(outfitNanPrice as any);
  if (!gNan.notes.includes('Price: $0')) {
    throw new Error('Expected fallback price $0 in notes for invalid-price amount');
  }
  console.log('  ✅ Malformed non-numeric price safely defaulted to 0');

  // Edge Case 21: Whitespace and case invariance in sourceSite and category filters
  console.log('\n[Probe 21] Whitespace & case invariance in filter options');
  const wsCatRes = searchOutfitCatalog('', { category: '  JACKET  ' });
  if (wsCatRes.totalResults === 0) {
    throw new Error('Expected results for category with surrounding whitespace');
  }
  const wsSiteRes = searchOutfitCatalog('', { sourceSite: '  FaRfEtCh  ' });
  if (wsSiteRes.totalResults === 0) {
    throw new Error('Expected results for sourceSite with surrounding whitespace and mixed case');
  }
  const allWsRes = searchOutfitCatalog('', { sourceSite: '  ALL  ' });
  if (allWsRes.totalResults !== AGGREGATED_OUTFIT_DATABASE.length) {
    throw new Error('Expected all results when sourceSite is "  ALL  "');
  }
  console.log('  ✅ Filters are strictly whitespace and case invariant');

  // Edge Case 22: Null and whitespace-only elements in availableSizes array
  console.log('\n[Probe 22] Resilience against null and whitespace-only elements in availableSizes');
  const outfitWithNullSizes = {
    id: 'null-size-elements',
    title: 'Minimal Trench',
    availableSizes: [null, '   ', undefined, 'XL'] as any,
  };
  const gCleanSizes = convertOutfitToGarmentProduct(outfitWithNullSizes as any);
  if (gCleanSizes.availableSizes.length !== 1 || gCleanSizes.availableSizes[0].sizeLabel !== 'XL') {
    throw new Error(`Expected only valid 'XL' size, got ${JSON.stringify(gCleanSizes.availableSizes)}`);
  }
  const outfitWithAllNullSizes = {
    id: 'all-null-sizes',
    availableSizes: [null, '  '] as any,
  };
  const gAllNull = convertOutfitToGarmentProduct(outfitWithAllNullSizes as any);
  if (gAllNull.availableSizes.length !== 1 || gAllNull.availableSizes[0].sizeLabel !== 'Standard') {
    throw new Error(`Expected fallback to 'Standard', got ${JSON.stringify(gAllNull.availableSizes)}`);
  }
  console.log('  ✅ Filtered out null and blank size labels cleanly');

  console.log('\n✨ ALL ADVERSARIAL EDGE-CASE PROBES PASSED WITH ZERO DEFECTS! ✨');
}

runAdversarialTests().catch((err) => {
  console.error('\n❌ ADVERSARIAL TEST FAILED:', err);
  process.exit(1);
});
