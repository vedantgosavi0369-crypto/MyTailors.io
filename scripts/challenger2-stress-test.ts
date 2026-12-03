import { NextRequest } from 'next/server';
import { POST, OPTIONS } from '../src/app/api/parse-product/route';
import {
  parseProductWithFallback,
  parseWithGemini,
  parseWithCheerio,
  generateSyntheticSizes,
  normalizeToCm,
  parseMeasurementValue,
  parseFraction,
  isGeminiConfigured,
} from '../src/lib/gemini-parser';
import { GarmentType } from '../src/types';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  error?: string;
  durationMs: number;
}

const results: TestResult[] = [];

function recordTest(suite: string, testName: string, passed: boolean, durationMs: number, error?: string) {
  results.push({ suite, testName, passed, error, durationMs });
  if (passed) {
    console.log(`  ✅ [PASS] ${testName} (${durationMs}ms)`);
  } else {
    console.error(`  ❌ [FAIL] ${testName} (${durationMs}ms): ${error}`);
  }
}

function assertStrict(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(msg);
  }
}

function assertStrictDecimal(val: number, context: string) {
  assertStrict(typeof val === 'number' && !isNaN(val) && isFinite(val), `${context}: val must be a finite number, got ${val}`);
  const rounded = Math.round(val * 10) / 10;
  assertStrict(
    rounded === val,
    `${context}: Floating point artifact detected! Value is ${val}, rounded is ${rounded}. Condition Math.round(val * 10) / 10 === val FAILED!`
  );
}

const SAMPLE_HTML_TABLE = `
<!DOCTYPE html>
<html>
<head><title>Test Garment</title></head>
<body>
  <table>
    <thead>
      <tr><th>Size</th><th>Chest (in)</th><th>Waist (in)</th><th>Length (in)</th></tr>
    </thead>
    <tbody>
      <tr><td>S</td><td>36 1/2</td><td>30</td><td>27 1/4</td></tr>
      <tr><td>M</td><td>38-40</td><td>32-34</td><td>28</td></tr>
      <tr><td>L</td><td>42.25</td><td>36.5</td><td>29.125</td></tr>
    </tbody>
  </table>
</body>
</html>
`;

// Helper to simulate request to POST route
async function callPostRoute(body: unknown, rawBodyString?: string): Promise<{ status: number; headers: Headers; data: any }> {
  const bodyText = rawBodyString !== undefined ? rawBodyString : JSON.stringify(body);
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyText,
  });
  const res = await POST(req);
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // some responses may be empty
  }
  return { status: res.status, headers: res.headers, data };
}

async function runTestSuite() {
  console.log('\n===============================================================');
  console.log('🔬 EMPIRICAL ADVERSARIAL STRESS TEST SUITE — CHALLENGER 2');
  console.log('===============================================================\n');

  const origGeminiKey = process.env.GEMINI_API_KEY;
  const origGoogleKey = process.env.GOOGLE_API_KEY;

  // ==========================================================================
  // SUITE 1: Malformed API Keys Stress Test
  // ==========================================================================
  console.log('--- SUITE 1: Malformed API Keys Stress Testing ---');

  const malformedKeys = [
    { label: 'Empty string', key: '' },
    { label: 'Whitespace only', key: '     \t  \n  ' },
    { label: 'Special symbols', key: '!@#$%^&*()_+{}|:<>?`~-=[]\\;\',./' },
    { label: 'Invalid prefix', key: 'AIzaSy_FAKE_PREFIX_NOT_A_VALID_KEY_99999' },
    { label: 'Bearer token format', key: 'Bearer ya29.a0AfH6SM...' },
    { label: 'Control characters', key: '\x00\x01\x02\x03\x04\x1f' },
    { label: 'Excessively long key', key: 'AIza' + 'X'.repeat(4000) },
  ];

  for (const item of malformedKeys) {
    const t0 = Date.now();
    try {
      process.env.GEMINI_API_KEY = item.key;
      delete process.env.GOOGLE_API_KEY;

      // With text input (should fallback gracefully to Tier 3 synthetic sizing)
      const res = await parseProductWithFallback({
        text: 'Oxford Button Down Shirt Size M Chest 40 inches Waist 34 inches',
        timeoutMs: 1500, // fast timeout for invalid keys
      });

      assertStrict(res.success === true, 'Response success must be true');
      assertStrict(res.sizes.length > 0, 'Sizes array must not be empty');
      assertStrict(['gemini', 'cheerio', 'synthetic'].includes(res.source), `Source must be valid, got ${res.source}`);

      recordTest('Suite 1: Malformed Keys', `Malformed key [${item.label}] handled gracefully`, true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 1: Malformed Keys', `Malformed key [${item.label}]`, false, Date.now() - t0, err?.message || String(err));
    }
  }

  // Also test GOOGLE_API_KEY fallback with symbols
  {
    const t0 = Date.now();
    try {
      delete process.env.GEMINI_API_KEY;
      process.env.GOOGLE_API_KEY = '%%%SYMBOLS_IN_GOOGLE_KEY%%%';

      const res = await parseProductWithFallback({
        text: 'Classic Jeans Size 32 Waist 32 Hip 40',
        timeoutMs: 1500,
      });

      assertStrict(res.success === true, 'Response success must be true');
      assertStrict(res.sizes.length > 0, 'Sizes array must not be empty');
      recordTest('Suite 1: Malformed Keys', 'GOOGLE_API_KEY fallback with malformed symbols', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 1: Malformed Keys', 'GOOGLE_API_KEY fallback with malformed symbols', false, Date.now() - t0, err?.message);
    }
  }

  // ==========================================================================
  // SUITE 2: AbortSignal & Timeout Behavior
  // ==========================================================================
  console.log('\n--- SUITE 2: AbortSignal & Timeout Behavior ---');

  // Case 2.1: URL Fetch AbortSignal.timeout
  {
    const t0 = Date.now();
    try {
      // 10.255.255.1 is a non-routable black-hole IP that causes hangs if not timed out
      const res = await parseProductWithFallback({
        url: 'http://10.255.255.1:8181/hang-test-product',
        timeoutMs: 1200,
      });

      const elapsed = Date.now() - t0;
      assertStrict(res.success === true, 'URL timeout should fall back cleanly with success: true');
      assertStrict(res.source === 'synthetic', `Expected synthetic source on URL hang, got ${res.source}`);
      assertStrict(elapsed < 4000, `URL fetch hang should abort within ~1200-2500ms, elapsed: ${elapsed}ms`);
      recordTest('Suite 2: Timeouts', 'URL fetch aborts via AbortSignal.timeout without hanging indefinitely', true, elapsed);
    } catch (err: any) {
      recordTest('Suite 2: Timeouts', 'URL fetch aborts via AbortSignal.timeout', false, Date.now() - t0, err?.message);
    }
  }

  // Case 2.2: Gemini timeout parameter respected
  {
    const t0 = Date.now();
    try {
      // Set an invalid key that triggers network call, verify timeoutMs = 1500 limits the hang
      process.env.GEMINI_API_KEY = 'AIzaSy_HANG_TEST_KEY_FOR_TIMEOUT_VALIDATION';
      delete process.env.GOOGLE_API_KEY;

      const res = await parseProductWithFallback({
        text: 'Shorts S M L Waist 30 32 34',
        timeoutMs: 1500,
      });

      const elapsed = Date.now() - t0;
      assertStrict(res.success === true, 'Expected success === true after timeout fallback');
      assertStrict(elapsed <= 3500, `Fallback should complete near timeoutMs (1500ms), actual: ${elapsed}ms`);
      recordTest('Suite 2: Timeouts', 'Gemini API call respects custom timeoutMs without hanging indefinitely', true, elapsed);
    } catch (err: any) {
      recordTest('Suite 2: Timeouts', 'Gemini API call respects custom timeoutMs', false, Date.now() - t0, err?.message);
    }
  }

  // Case 2.3: Assert default timeout behavior (~8000ms)
  {
    const t0 = Date.now();
    try {
      process.env.GEMINI_API_KEY = 'AIzaSy_HANG_TEST_KEY_DEFAULT_TIMEOUT';
      delete process.env.GOOGLE_API_KEY;

      console.log('    ⏳ Testing default 8-second timeout window (expecting ~8000ms)...');
      const res = await parseProductWithFallback({
        text: 'Dress Size S M L Chest 88 94 100',
        // timeoutMs omitted -> defaults to 8000ms
      });

      const elapsed = Date.now() - t0;
      assertStrict(res.success === true, 'Default timeout must result in success === true');
      assertStrict(res.source === 'synthetic', `Expected fallback source 'synthetic', got ${res.source}`);
      assertStrict(
        elapsed >= 7500 && elapsed <= 11500,
        `Default timeout must occur in ~8-10 seconds window, actual: ${elapsed}ms`
      );
      recordTest('Suite 2: Timeouts', 'Default timeout window triggers cleanly at ~8-10 seconds', true, elapsed);
    } catch (err: any) {
      recordTest('Suite 2: Timeouts', 'Default timeout window triggers cleanly at ~8-10 seconds', false, Date.now() - t0, err?.message);
    }
  }

  // ==========================================================================
  // SUITE 3: Route Error Conditions & Boundaries
  // ==========================================================================
  console.log('\n--- SUITE 3: Route Error Conditions & Boundaries ---');

  // Clean environment for deterministic route tests
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  // Case 3.1: Invalid JSON syntax in request body
  {
    const t0 = Date.now();
    try {
      const res = await callPostRoute(null, '{ "url": "http://example.com", malformed json');
      assertStrict(res.status === 400, `Expected status 400, got ${res.status}`);
      assertStrict(res.data.success === false, 'Expected success === false');
      assertStrict(res.data.error.includes('Invalid JSON'), `Expected error message about invalid JSON, got: ${res.data.error}`);
      recordTest('Suite 3: Route Errors', 'Invalid JSON payload returns 400 with descriptive error', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Invalid JSON payload', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.2: Empty request body
  {
    const t0 = Date.now();
    try {
      const res = await callPostRoute(null, '');
      assertStrict(res.status === 400, `Expected status 400, got ${res.status}`);
      assertStrict(res.data.success === false, 'Expected success === false');
      recordTest('Suite 3: Route Errors', 'Empty request body string returns 400', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Empty request body string', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.3: Primitive JSON roots
  const primitiveRoots = [
    { label: 'null root', payload: 'null' },
    { label: 'number root', payload: '42' },
    { label: 'string root', payload: '"just a string"' },
    { label: 'boolean true root', payload: 'true' },
    { label: 'boolean false root', payload: 'false' },
    { label: 'array root', payload: '[]' },
  ];

  for (const item of primitiveRoots) {
    const t0 = Date.now();
    try {
      const res = await callPostRoute(null, item.payload);
      assertStrict(res.status === 400, `Expected status 400 for ${item.label}, got ${res.status}`);
      assertStrict(res.data.success === false, `Expected success === false for ${item.label}`);
      recordTest('Suite 3: Route Errors', `Non-object JSON root [${item.label}] returns 400`, true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', `Non-object JSON root [${item.label}]`, false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.4: Object with empty strings or whitespace
  {
    const t0 = Date.now();
    try {
      const res = await callPostRoute({ url: '   ', text: '\n\t  ', html: '   ' });
      assertStrict(res.status === 400, `Expected status 400, got ${res.status}`);
      assertStrict(res.data.success === false, 'Expected success: false');
      recordTest('Suite 3: Route Errors', 'Whitespace-only inputs return 400 validation error', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Whitespace-only inputs', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.5: Object with null or non-string properties
  {
    const t0 = Date.now();
    try {
      const res = await callPostRoute({ url: null, text: null, html: null });
      assertStrict(res.status === 400, `Expected status 400, got ${res.status}`);
      assertStrict(res.data.success === false, 'Expected success: false');
      recordTest('Suite 3: Route Errors', 'Null properties return 400 validation error', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Null properties', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.6: Object with numeric or boolean fields instead of strings
  {
    const t0 = Date.now();
    try {
      const res = await callPostRoute({ url: -100, text: 42, html: false });
      assertStrict(res.status === 400, `Expected status 400, got ${res.status}`);
      assertStrict(res.data.success === false, 'Expected success: false');
      recordTest('Suite 3: Route Errors', 'Non-string property types return 400 validation error', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Non-string property types', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.7: Negative numbers in payload text & table
  {
    const t0 = Date.now();
    try {
      const negativeHtml = `
        <table>
          <tr><th>Size</th><th>Chest</th><th>Waist</th></tr>
          <tr><td>M</td><td>-38</td><td>-30</td></tr>
          <tr><td>L</td><td>40</td><td>32</td></tr>
        </table>
      `;
      const res = await callPostRoute({ html: negativeHtml });
      assertStrict(res.status === 200, `Expected 200, got ${res.status}`);
      assertStrict(res.data.success === true, 'Expected success === true');

      // Verify that no measurement is negative or zero!
      for (const sz of res.data.sizes) {
        for (const [dim, val] of Object.entries(sz.measurements)) {
          assertStrict((val as number) > 0, `Dimension ${dim} has non-positive measurement: ${val}`);
        }
      }
      recordTest('Suite 3: Route Errors', 'Negative numbers in measurement tables safely filtered out without crash', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Negative numbers in measurements', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.8: Direct test of normalizeToCm with negative and zero inputs
  {
    const t0 = Date.now();
    try {
      assertStrict(normalizeToCm(-20, 'chest') === undefined, 'Negative number input must return undefined');
      assertStrict(normalizeToCm(0, 'chest') === undefined, 'Zero input must return undefined');
      assertStrict(normalizeToCm(NaN, 'chest') === undefined, 'NaN input must return undefined');
      assertStrict(normalizeToCm(Infinity, 'chest') === undefined, 'Infinity input must return undefined');
      recordTest('Suite 3: Route Errors', 'normalizeToCm rejects negative, zero, NaN, and Infinity values', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'normalizeToCm boundary values', false, Date.now() - t0, err?.message);
    }
  }

  // Case 3.9: Extremely large HTML (100KB+)
  {
    const t0 = Date.now();
    try {
      const largeHtml = '<div>' + '<p>Filler content for buffer boundary</p>'.repeat(3000) + SAMPLE_HTML_TABLE + '</div>';
      const res = await callPostRoute({ html: largeHtml });
      assertStrict(res.status === 200, `Expected 200 on large HTML, got ${res.status}`);
      assertStrict(res.data.success === true, 'Expected success === true');
      recordTest('Suite 3: Route Errors', 'Large HTML input (100KB+) processed cleanly without memory or size issues', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 3: Route Errors', 'Large HTML input (100KB+)', false, Date.now() - t0, err?.message);
    }
  }

  // ==========================================================================
  // SUITE 4: CORS Conformance
  // ==========================================================================
  console.log('\n--- SUITE 4: CORS Conformance Testing ---');

  // Case 4.1: Preflight OPTIONS returns 204 with wildcard headers
  {
    const t0 = Date.now();
    try {
      const optionsRes = await OPTIONS();
      assertStrict(optionsRes.status === 204, `OPTIONS status must be 204, got ${optionsRes.status}`);

      const allowOrigin = optionsRes.headers.get('Access-Control-Allow-Origin');
      const allowMethods = optionsRes.headers.get('Access-Control-Allow-Methods');
      const allowHeaders = optionsRes.headers.get('Access-Control-Allow-Headers');

      assertStrict(allowOrigin === '*', `Access-Control-Allow-Origin must be '*', got '${allowOrigin}'`);
      assertStrict(allowMethods?.includes('GET') === true, 'Methods must include GET');
      assertStrict(allowMethods?.includes('POST') === true, 'Methods must include POST');
      assertStrict(allowMethods?.includes('OPTIONS') === true, 'Methods must include OPTIONS');
      assertStrict(allowHeaders?.includes('Content-Type') === true, 'Headers must include Content-Type');

      recordTest('Suite 4: CORS', 'Preflight OPTIONS returns 204 with wildcard * and all expected CORS headers', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 4: CORS', 'Preflight OPTIONS returns 204 with wildcard headers', false, Date.now() - t0, err?.message);
    }
  }

  // Case 4.2: Standard POST 200 response contains CORS headers
  {
    const t0 = Date.now();
    try {
      const res200 = await callPostRoute({ html: SAMPLE_HTML_TABLE });
      assertStrict(res200.status === 200, `Expected 200, got ${res200.status}`);

      const allowOrigin = res200.headers.get('Access-Control-Allow-Origin');
      const allowMethods = res200.headers.get('Access-Control-Allow-Methods');
      const allowHeaders = res200.headers.get('Access-Control-Allow-Headers');

      assertStrict(allowOrigin === '*', `200 response CORS origin must be '*', got '${allowOrigin}'`);
      assertStrict(allowMethods?.includes('POST') === true, '200 response CORS methods must include POST');
      assertStrict(allowHeaders?.includes('Content-Type') === true, '200 response CORS headers must include Content-Type');

      recordTest('Suite 4: CORS', 'Status 200 response includes full CORS headers', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 4: CORS', 'Status 200 CORS headers', false, Date.now() - t0, err?.message);
    }
  }

  // Case 4.3: Standard POST 400 responses contain CORS headers
  {
    const t0 = Date.now();
    try {
      // 400 from invalid JSON
      const res400Json = await callPostRoute(null, '{ broken json');
      assertStrict(res400Json.status === 400, 'Expected 400');
      assertStrict(res400Json.headers.get('Access-Control-Allow-Origin') === '*', '400 JSON must have CORS origin *');
      assertStrict(res400Json.headers.get('Access-Control-Allow-Methods')?.includes('POST') === true, '400 JSON methods');

      // 400 from empty input
      const res400Empty = await callPostRoute({});
      assertStrict(res400Empty.status === 400, 'Expected 400');
      assertStrict(res400Empty.headers.get('Access-Control-Allow-Origin') === '*', '400 empty must have CORS origin *');
      assertStrict(res400Empty.headers.get('Access-Control-Allow-Methods')?.includes('POST') === true, '400 empty methods');

      recordTest('Suite 4: CORS', 'Status 400 responses include full CORS headers for both bad JSON and invalid payload', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 4: CORS', 'Status 400 CORS headers', false, Date.now() - t0, err?.message);
    }
  }

  // Case 4.4: Standard POST 500 response contains CORS headers
  {
    const t0 = Date.now();
    try {
      // Simulate an internal error by passing an object where URL getter throws or causes unhandled crash
      const throwingReq = new NextRequest('http://localhost:3000/api/parse-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'http://example.com' }),
      });

      // Monkey-patch json() to throw an unexpected non-Syntax error, or mock parseProductWithFallback
      const originalJson = throwingReq.json.bind(throwingReq);
      throwingReq.json = async () => {
        const parsed = await originalJson();
        // Return an object whose property access will blow up in unexpected fashion
        return Object.defineProperty({}, 'url', {
          get() {
            throw new Error('SIMULATED_INTERNAL_CATASTROPHIC_ERROR');
          },
        });
      };

      const res500 = await POST(throwingReq);
      assertStrict(res500.status === 500, `Expected 500 status on internal error, got ${res500.status}`);

      const allowOrigin = res500.headers.get('Access-Control-Allow-Origin');
      const allowMethods = res500.headers.get('Access-Control-Allow-Methods');
      const allowHeaders = res500.headers.get('Access-Control-Allow-Headers');

      assertStrict(allowOrigin === '*', `500 response CORS origin must be '*', got '${allowOrigin}'`);
      assertStrict(allowMethods?.includes('POST') === true, '500 response CORS methods must include POST');
      assertStrict(allowHeaders?.includes('Content-Type') === true, '500 response CORS headers must include Content-Type');

      const data500 = await res500.json();
      assertStrict(data500.success === false, '500 response data success must be false');
      assertStrict(data500.error.includes('SIMULATED_INTERNAL_CATASTROPHIC_ERROR'), '500 error message preserved');

      recordTest('Suite 4: CORS', 'Status 500 response includes full CORS headers on uncaught exception', true, Date.now() - t0);
    } catch (err: any) {
      recordTest('Suite 4: CORS', 'Status 500 CORS headers', false, Date.now() - t0, err?.message);
    }
  }

  // ==========================================================================
  // SUITE 5: Decimal Rounding Precision & Floating Point Verification
  // ==========================================================================
  console.log('\n--- SUITE 5: Decimal Rounding Precision (Math.round(val * 10) / 10 === val) ---');

  // Case 5.1: normalizeToCm with 100+ precision-challenging values
  {
    const t0 = Date.now();
    try {
      let testedValuesCount = 0;
      const testFractions = ['1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'];
      const baseInches = [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 42, 44, 46, 48, 50];

      // Test combinations of base + fraction in inches
      for (const base of baseInches) {
        for (const frac of testFractions) {
          const str = `${base} ${frac} in`;
          const res = normalizeToCm(str, 'chest');
          assertStrict(res !== undefined, `Result for ${str} should not be undefined`);
          assertStrictDecimal(res, `normalizeToCm("${str}")`);
          testedValuesCount++;

          // Also test flat-lay doubled
          const resFlat = normalizeToCm(str, 'chest', 'in', true);
          assertStrict(resFlat !== undefined, `Result for flat ${str} should not be undefined`);
          assertStrictDecimal(resFlat, `normalizeToCm("${str}", flat=true)`);
          testedValuesCount++;
        }
      }

      // Test ranges: (min + max) / 2 * 2.54
      const testRanges = [
        '36-38 in', '37-39 in', '38-40 in', '39-41 in', '40-42 in',
        '35 1/2 - 37 1/2 in', '36 1/4 - 38 3/4 in', '30-32 in', '32-34 in'
      ];
      for (const rng of testRanges) {
        const res = normalizeToCm(rng, 'chest');
        assertStrict(res !== undefined, `Result for range ${rng} should not be undefined`);
        assertStrictDecimal(res, `normalizeToCm("${rng}")`);
        testedValuesCount++;
      }

      // Test explicit floating point decimals that frequently suffer IEEE-754 errors when multiplied by 2.54
      // e.g. 39 in * 2.54 = 99.06 -> 99.1
      // 36.5 in * 2.54 = 92.71 -> 92.7
      // 40 in * 2.54 = 101.6 -> 101.6
      const decimals = [30.1, 30.2, 30.3, 30.4, 30.5, 30.6, 30.7, 30.8, 30.9, 31.25, 32.75, 33.333, 34.667];
      for (const dec of decimals) {
        const res = normalizeToCm(`${dec} in`, 'waist');
        assertStrict(res !== undefined, `Result for ${dec} in should not be undefined`);
        assertStrictDecimal(res, `normalizeToCm("${dec} in")`);
        testedValuesCount++;
      }

      recordTest(
        'Suite 5: Precision',
        `normalizeToCm verified across ${testedValuesCount} combinations: 100% adhere to Math.round(val*10)/10 === val`,
        true,
        Date.now() - t0
      );
    } catch (err: any) {
      recordTest('Suite 5: Precision', 'normalizeToCm precision validation', false, Date.now() - t0, err?.message);
    }
  }

  // Case 5.2: Synthetic sizes in all garment categories
  {
    const t0 = Date.now();
    try {
      const allGarmentTypes: GarmentType[] = ['shirt', 't-shirt', 'trouser', 'jeans', 'jacket', 'hoodie', 'dress', 'shorts'];
      let checkedMeasurements = 0;

      for (const gType of allGarmentTypes) {
        const sizes = generateSyntheticSizes(gType);
        assertStrict(sizes.length > 0, `Sizes for ${gType} must not be empty`);

        for (const sz of sizes) {
          for (const [dim, val] of Object.entries(sz.measurements)) {
            if (val !== undefined) {
              assertStrictDecimal(val, `generateSyntheticSizes(${gType}) -> ${sz.sizeLabel}.${dim}`);
              checkedMeasurements++;
            }
          }
        }
      }

      recordTest(
        'Suite 5: Precision',
        `generateSyntheticSizes across all 8 garment types (${checkedMeasurements} values checked) strictly adhere to 1 decimal place`,
        true,
        Date.now() - t0
      );
    } catch (err: any) {
      recordTest('Suite 5: Precision', 'generateSyntheticSizes precision', false, Date.now() - t0, err?.message);
    }
  }

  // Case 5.3: HTML Table Scraper measurements precision
  {
    const t0 = Date.now();
    try {
      const cheerioRes = parseWithCheerio(SAMPLE_HTML_TABLE);
      assertStrict(cheerioRes !== null, 'parseWithCheerio should return a valid result');
      assertStrict(cheerioRes.sizes.length === 3, 'Expected 3 sizes from HTML table');

      let tableValuesChecked = 0;
      for (const sz of cheerioRes.sizes) {
        for (const [dim, val] of Object.entries(sz.measurements)) {
          if (val !== undefined) {
            assertStrictDecimal(val, `parseWithCheerio -> ${sz.sizeLabel}.${dim}`);
            tableValuesChecked++;
          }
        }
      }

      recordTest(
        'Suite 5: Precision',
        `parseWithCheerio extracted measurements (${tableValuesChecked} values) strictly adhere to 1 decimal place`,
        true,
        Date.now() - t0
      );
    } catch (err: any) {
      recordTest('Suite 5: Precision', 'parseWithCheerio precision', false, Date.now() - t0, err?.message);
    }
  }

  // Restore environment variables
  if (origGeminiKey !== undefined) process.env.GEMINI_API_KEY = origGeminiKey;
  else delete process.env.GEMINI_API_KEY;

  if (origGoogleKey !== undefined) process.env.GOOGLE_API_KEY = origGoogleKey;
  else delete process.env.GOOGLE_API_KEY;

  // ==========================================================================
  // Summary
  // ==========================================================================
  console.log('\n===============================================================');
  console.log('📊 EMPIRICAL STRESS TEST RESULTS SUMMARY');
  console.log('===============================================================');

  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log(`Total Scenarios Tested: ${total}`);
  console.log(`Passed:                ${passed}`);
  console.log(`Failed:                ${failed}`);

  if (failed > 0) {
    console.error('\n❌ FAILED TESTS:');
    results
      .filter((r) => !r.passed)
      .forEach((r) => console.error(`  - [${r.suite}] ${r.testName}: ${r.error}`));
    process.exit(1);
  } else {
    console.log('\n🎉 ALL ADVERSARIAL STRESS TESTS PASSED WITH 100% EMPIRICAL CONFORMANCE! ✨');
    process.exit(0);
  }
}

runTestSuite().catch((fatal) => {
  console.error('\n💥 FATAL SUITE EXECUTION ERROR:', fatal);
  process.exit(1);
});
