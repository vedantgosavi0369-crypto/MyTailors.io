import {
  parseProductWithFallback,
  normalizeToCm,
  parseMeasurementValue,
  parseFraction,
} from '../src/lib/gemini-parser';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

function assertNumberClose(
  actual: number | undefined,
  expected: number,
  tolerance = 0.5,
  name = 'value'
) {
  assert(actual !== undefined, `Expected ${name} to be defined, got undefined`);
  const diff = Math.abs((actual as number) - expected);
  assert(
    diff <= tolerance,
    `Expected ${name} close to ${expected} (±${tolerance}), got ${actual}`
  );
}

async function runAllTests() {
  console.log('====================================================');
  console.log('🧪 RUNNING MILISTONE 1 GEMINI PARSER TEST HARNESS');
  console.log('====================================================\n');

  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalGoogleKey = process.env.GOOGLE_API_KEY;

  // ----------------------------------------------------
  // Test 1: Unit & Normalization Helper Functions
  // ----------------------------------------------------
  console.log('Test 1: Testing Unit & Normalization Helpers...');

  // Mixed fractions
  assert(parseFraction('36 1/2') === 36.5, 'parseFraction("36 1/2") should be 36.5');
  assert(parseFraction('34 3/4') === 34.75, 'parseFraction("34 3/4") should be 34.75');
  assert(parseFraction('1/2') === 0.5, 'parseFraction("1/2") should be 0.5');

  // Measurement value with range
  const rangeParsed = parseMeasurementValue('38-40 in');
  assert(rangeParsed !== null, 'parseMeasurementValue("38-40 in") should not be null');
  assert(rangeParsed?.value === 39.0, 'Range midpoint of 38-40 should be 39.0');
  assert(rangeParsed?.explicitUnit === 'in', 'Explicit unit should be "in"');

  // Normalization to cm with 1 decimal place rounding
  const cmFromInch = normalizeToCm('38-40 in', 'chest');
  // 39.0 * 2.54 = 99.06 -> 99.1
  assert(cmFromInch === 99.1, `Expected 99.1 cm, got ${cmFromInch}`);

  const fractionCm = normalizeToCm('36 1/2 in', 'chest');
  // 36.5 * 2.54 = 92.71 -> 92.7
  assert(fractionCm === 92.7, `Expected 92.7 cm, got ${fractionCm}`);

  const explicitCm = normalizeToCm('102 cm', 'chest');
  assert(explicitCm === 102.0, `Expected 102.0 cm, got ${explicitCm}`);

  // Flat-lay doubling (pit-to-pit = 21 in -> 21 * 2.54 * 2 = 106.68 -> 106.7)
  const flatCm = normalizeToCm('21 in', 'chest', undefined, true);
  assert(flatCm === 106.7, `Expected 106.7 cm, got ${flatCm}`);

  console.log('  ✅ Test 1 Passed (Fractions, ranges, unit conversion, and flat-lay doubling verified)');

  // ----------------------------------------------------
  // Test 2: Raw Unstructured Text Parsing
  // ----------------------------------------------------
  console.log('\nTest 2: Parsing Raw Unstructured Text...');
  const sampleText = `
    Classic Oxford Button-Down Shirt
    Material: 100% Organic Cotton. Brand: Ralph Lauren
    Size Specifications:
    Small (S): Fits chest 36-38 inches, neck 14.5", sleeve length 32"
    Medium (M): Fits chest 39-41 inches, neck 15.5", sleeve length 33"
    Large (L): Fits chest 42-44 inches, neck 16.5", sleeve length 34"
    X-Large (XL): Fits chest 45-47 inches, neck 17.5", sleeve length 35"
  `;

  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
    console.log('  -> Live Gemini API key detected. Testing Tier 1 Live AI Parser...');
    const res2 = await parseProductWithFallback({ text: sampleText });
    assert(res2.success === true, 'Test 2: Expected success === true');
    assert(res2.source === 'gemini', `Test 2: Expected source === 'gemini', got '${res2.source}'`);
    assert(res2.sizes.length >= 3, `Test 2: Expected >= 3 sizes, got ${res2.sizes.length}`);

    const sizeS = res2.sizes.find((s) => s.sizeLabel.toUpperCase().includes('S'));
    assert(sizeS !== undefined, 'Test 2: Size S must exist');
    // 36-38" midpoint is 37", 37 * 2.54 = 93.98 -> 94.0 cm
    assertNumberClose(sizeS?.measurements.chest, 94.0, 2.0, 'Size S Chest (cm)');
    console.log('  ✅ Test 2 Passed (Live Gemini parsing & cm conversion verified)');
  } else {
    console.log('  -> No GEMINI_API_KEY set. Verifying graceful text fallback to Tier 3...');
    const res2 = await parseProductWithFallback({ text: sampleText });
    assert(res2.success === true, 'Test 2 Fallback: Expected success === true');
    assert(res2.source === 'synthetic', `Test 2 Fallback: Expected source === 'synthetic', got '${res2.source}'`);
    assert(res2.sizes.length > 0, 'Test 2 Fallback: Expected non-empty fallback sizes');
    console.log('  ✅ Test 2 Fallback Passed (Gracefully returned Tier 3 synthetic sizing)');
  }

  // ----------------------------------------------------
  // Test 3: Raw HTML Table Parsing (Standard Rows)
  // ----------------------------------------------------
  console.log('\nTest 3: Parsing Raw HTML Table (Standard Rows via Cheerio)...');
  const sampleHtmlTable = `
    <!DOCTYPE html>
    <html>
      <head><title>Men's Slim Fit Chino Pants | Zara</title></head>
      <body>
        <h1>Men's Slim Fit Chino Pants</h1>
        <table class="size-guide-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Waist (in)</th>
              <th>Hip (in)</th>
              <th>Inseam (in)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>30</td><td>30</td><td>38</td><td>32</td></tr>
            <tr><td>32</td><td>32</td><td>40</td><td>32</td></tr>
            <tr><td>34</td><td>34</td><td>42</td><td>32</td></tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  // Temporarily unset key to force Tier 2 Cheerio test
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  const res3 = await parseProductWithFallback({ html: sampleHtmlTable });
  assert(res3.success === true, 'Test 3: Expected success === true');
  assert(res3.source === 'cheerio', `Test 3: Expected source === 'cheerio', got '${res3.source}'`);
  assert(res3.sizes.length === 3, `Test 3: Expected 3 sizes, got ${res3.sizes.length}`);

  // Check 30 Waist in cm: 30 * 2.54 = 76.2 cm
  const size30 = res3.sizes.find((s) => s.sizeLabel === '30');
  assert(size30 !== undefined, 'Test 3: Size 30 must exist');
  assertNumberClose(size30?.measurements.waist, 76.2, 0.5, 'Size 30 Waist (cm)');

  // Check 32 Hip in cm: 40 * 2.54 = 101.6 cm
  const size32 = res3.sizes.find((s) => s.sizeLabel === '32');
  assertNumberClose(size32?.measurements.hip, 101.6, 0.5, 'Size 32 Hip (cm)');
  console.log('  ✅ Test 3 Passed (Cheerio standard table extraction & unit normalization verified)');

  // ----------------------------------------------------
  // Test 4: Transposed HTML Table Parsing
  // ----------------------------------------------------
  console.log('\nTest 4: Parsing Transposed HTML Table (Sizes in Columns via Cheerio)...');
  const transposedHtmlTable = `
    <!DOCTYPE html>
    <html>
      <head><title>Denim Jacket | Levi's</title></head>
      <body>
        <h1>Levi's Trucker Denim Jacket</h1>
        <table class="transposed-size-table">
          <thead>
            <tr>
              <th>Measurement</th>
              <th>S</th>
              <th>M</th>
              <th>L</th>
              <th>XL</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Chest (in)</td>
              <td>38</td>
              <td>41</td>
              <td>44</td>
              <td>48</td>
            </tr>
            <tr>
              <td>Shoulder</td>
              <td>17.5</td>
              <td>18.5</td>
              <td>19.5</td>
              <td>20.5</td>
            </tr>
            <tr>
              <td>Length (in)</td>
              <td>26</td>
              <td>27</td>
              <td>28</td>
              <td>29</td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  const res4 = await parseProductWithFallback({ html: transposedHtmlTable });
  assert(res4.success === true, 'Test 4: Expected success === true');
  assert(res4.source === 'cheerio', `Test 4: Expected source === 'cheerio', got '${res4.source}'`);
  assert(res4.sizes.length === 4, `Test 4: Expected 4 sizes, got ${res4.sizes.length}`);

  // Verify Size M: Chest 41 in -> 41 * 2.54 = 104.14 -> 104.1 cm
  const sizeM = res4.sizes.find((s) => s.sizeLabel === 'M');
  assert(sizeM !== undefined, 'Test 4: Size M must exist');
  assertNumberClose(sizeM?.measurements.chest, 104.1, 0.5, 'Size M Chest (cm)');

  // Verify Size L: Shoulder 19.5 in -> 19.5 * 2.54 = 49.53 -> 49.5 cm
  const sizeL = res4.sizes.find((s) => s.sizeLabel === 'L');
  assert(sizeL !== undefined, 'Test 4: Size L must exist');
  assertNumberClose(sizeL?.measurements.shoulder, 49.5, 0.5, 'Size L Shoulder (cm)');
  console.log('  ✅ Test 4 Passed (Cheerio transposed table extraction verified)');

  // ----------------------------------------------------
  // Test 5: Fallback when GEMINI_API_KEY is Unset
  // ----------------------------------------------------
  console.log('\nTest 5: Fallback Behavior with GEMINI_API_KEY Unset...');
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  // Sub-test 5A: HTML Table with no key -> Tier 2
  const res5a = await parseProductWithFallback({ html: sampleHtmlTable });
  assert(res5a.source === 'cheerio', `Test 5A: Expected source === 'cheerio', got ${res5a.source}`);
  assert(res5a.product.hasPublishedMeasurements === true, 'Test 5A: hasPublishedMeasurements must be true');

  // Sub-test 5B: Unstructured text with no key -> Tier 3
  const res5b = await parseProductWithFallback({ text: 'Some random text without tables or measurements' });
  assert(res5b.source === 'synthetic', `Test 5B: Expected source === 'synthetic', got ${res5b.source}`);
  assert(res5b.product.hasPublishedMeasurements === false, 'Test 5B: hasPublishedMeasurements must be false');
  assert(res5b.sizes.length > 0, 'Test 5B: Must return valid synthetic sizing array');
  console.log('  ✅ Test 5 Passed (Key-missing fallbacks executed cleanly without errors)');

  // ----------------------------------------------------
  // Test 6: Fallback when GEMINI_API_KEY is Invalid
  // ----------------------------------------------------
  console.log('\nTest 6: Fallback Behavior with Invalid GEMINI_API_KEY...');
  process.env.GEMINI_API_KEY = 'AIzaSy-INVALID-DUMMY-KEY-1234567890';

  // Plain text with bad API key: Gemini call will fail -> caught -> falls back to Tier 3
  const res6 = await parseProductWithFallback({ text: 'Men Casual Hoodie - Sizes S, M, L available.' });
  assert(res6.success === true, 'Test 6: Expected success === true despite bad API key');
  assert(
    res6.source === 'synthetic' || res6.source === 'cheerio',
    `Test 6: Expected fallback source, got ${res6.source}`
  );
  assert(res6.sizes.length > 0, 'Test 6: Fallback sizes array must not be empty');
  assert(res6.product.availableSizes.length > 0, 'Test 6: GarmentProduct sizes must not be empty');
  console.log('  ✅ Test 6 Passed (Invalid API key caught gracefully, returned valid fallback)');

  // Restore API keys
  if (originalApiKey) process.env.GEMINI_API_KEY = originalApiKey;
  else delete process.env.GEMINI_API_KEY;
  if (originalGoogleKey) process.env.GOOGLE_API_KEY = originalGoogleKey;
  else delete process.env.GOOGLE_API_KEY;

  // ----------------------------------------------------
  // Test 7: Output Schema & Normalization Precision (1 Decimal Place)
  // ----------------------------------------------------
  console.log('\nTest 7: Validating Schema Compliance and 1-Decimal cm Normalization...');
  const testSizes = [...res3.sizes, ...res4.sizes];
  for (const s of testSizes) {
    assert(typeof s.sizeLabel === 'string' && s.sizeLabel.length > 0, `Invalid sizeLabel: ${s.sizeLabel}`);
    assert(typeof s.measurements === 'object' && s.measurements !== null, 'Measurements must be an object');
    for (const [key, val] of Object.entries(s.measurements)) {
      if (val !== undefined) {
        assert(typeof val === 'number' && !isNaN(val), `Measurement ${key} must be a number`);
        assert(val > 0, `Measurement ${key} must be positive (> 0), got ${val}`);
        // Assert at most 1 decimal place: val * 10 must be an integer
        const rounded = Math.round(val * 10) / 10;
        assert(
          Math.abs(val - rounded) < 0.0001,
          `Measurement ${key}=${val} is not rounded to 1 decimal place`
        );
      }
    }
  }
  console.log('  ✅ Test 7 Passed (All sizes conform strictly to GarmentSize schema and 1-decimal cm normalization)');

  // ----------------------------------------------------
  // Test 8: Input Validation (Empty payload rejection)
  // ----------------------------------------------------
  console.log('\nTest 8: Validating Input Rejection on Empty Payload...');
  try {
    await parseProductWithFallback({});
    assert(false, 'Expected error on empty input {}');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    assert(
      message.includes('At least one input'),
      `Expected validation error message, got: ${message}`
    );
    console.log('  ✅ Test 8 Passed (Empty input correctly rejected)');
  }

  // ----------------------------------------------------
  // Test 9: API Route Integration & CORS Preflight
  // ----------------------------------------------------
  console.log('\nTest 9: Validating /api/parse-product Route Handler & CORS...');
  const { POST, OPTIONS } = await import('../src/app/api/parse-product/route');
  const { NextRequest } = await import('next/server');

  // Test 9A: OPTIONS preflight
  const optionsRes = await OPTIONS();
  assert(optionsRes.status === 204, `Expected status 204 for OPTIONS, got ${optionsRes.status}`);
  assert(
    optionsRes.headers.get('Access-Control-Allow-Origin') === '*',
    'CORS header Access-Control-Allow-Origin must be *'
  );
  assert(
    optionsRes.headers.get('Access-Control-Allow-Methods')?.includes('POST') === true,
    'CORS header Access-Control-Allow-Methods must include POST'
  );

  // Test 9B: POST with empty payload -> 400
  const emptyReq = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const emptyRes = await POST(emptyReq);
  assert(emptyRes.status === 400, `Expected status 400 for empty body, got ${emptyRes.status}`);
  const emptyData = await emptyRes.json();
  assert(emptyData.success === false, 'Expected success: false for empty body');

  // Test 9C: POST with valid HTML table -> 200 + dual compatibility payload
  const validReq = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ html: sampleHtmlTable }),
  });
  const validRes = await POST(validReq);
  assert(validRes.status === 200, `Expected status 200 for valid HTML, got ${validRes.status}`);
  assert(
    validRes.headers.get('Access-Control-Allow-Origin') === '*',
    'Response must contain Access-Control-Allow-Origin: *'
  );
  const validData = await validRes.json();
  assert(validData.success === true, 'Expected success: true');
  assert(validData.source === 'cheerio', `Expected source: cheerio, got ${validData.source}`);
  assert(validData.sizes.length === 3, `Expected sizes.length === 3, got ${validData.sizes.length}`);
  assert(validData.product !== undefined, 'Dual-compatibility: product must be defined');
  assert(validData.product.availableSizes.length === 3, 'product.availableSizes must match');
  console.log('  ✅ Test 9 Passed (API route OPTIONS preflight, 400 validation, and 200 CORS verified)');

  console.log('\n====================================================');
  console.log('🎉 ALL 9 GEMINI PARSER & ROUTE TESTS PASSED! ✨');
  console.log('====================================================\n');
}

runAllTests().catch((err) => {
  console.error('\n💥 FATAL TEST ERROR:', err);
  process.exit(1);
});
