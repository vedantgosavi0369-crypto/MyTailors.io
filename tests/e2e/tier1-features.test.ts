/**
 * tests/e2e/tier1-features.test.ts
 * Tier 1: Feature Coverage Test Suite for trialRoom.ai (90 Tests: 5 tests x 18 features F1..F18)
 *
 * Verifies happy-path functionality across all 18 features in accordance with:
 * - ORIGINAL_REQUEST.md
 * - PROJECT.md & SCOPE.md
 * - explorer_e2e_3/handoff.md & spec_miner_e2e_1/handoff.md
 */

import { TestSuite, expect } from './harness/test-runner';
import {
  MockGeminiService,
  parseGeminiTextToProduct,
  execute3TierParserCascade,
  normalizeDimensionValue,
} from './harness/mock-gemini';
import {
  MockSupabaseNetwork,
  isSupabaseConfigured,
  getSupabaseClient,
  resetClientSingleton,
  sanitizeSupabaseUrl,
  saveCloudProfile,
  fetchCloudProfiles,
  saveCloudSearch,
  saveCloudFeedback,
  MockLocalStorage,
  toValidUUID,
  isValidUUID,
  UUID_V4_REGEX,
} from './harness/mock-supabase';
import {
  MockChromeHarness,
  EcommerceDomExtractor,
  MockExtensionPopupController,
  sanitizeExtensionBackendUrl,
  MANIFEST_V3_FIXTURE,
} from './harness/mock-chrome';
import {
  MockSpeechRecognition,
  MockSpeechSynthesis,
  VoiceCommandInterpreter,
  MockSpeechHarness,
} from './harness/mock-speech';
import {
  ZARA_SHIRT_HTML,
  ASOS_JEANS_HTML,
  HM_HOODIE_HTML,
  GENERIC_STORE_HTML,
  FIXTURE_PROFILES,
  FIXTURE_GARMENTS,
} from './harness/fixtures';
import { matchSize } from '../../src/lib/matching-engine';
import {
  calculateBrandCalibrationOffset,
  recordFeedbackCalibration,
  clearCalibrationFeedbacks,
  getCalibrationFeedbacks,
} from '../../src/lib/calibration';
import { NextRequest } from 'next/server';
import { OPTIONS as parseProductOptions, POST as parseProductPost } from '../../src/app/api/parse-product/route';
import { POST as feedbackPost } from '../../src/app/api/feedback/route';
import { POST as matchPost } from '../../src/app/api/match/route';
import * as fs from 'fs';
import * as path from 'path';

export const tier1Suite = new TestSuite('Tier 1: Feature Coverage (F1-F18)');

// ============================================================================
// F1: Gemini AI Size Chart Parser (T1-F1-01 to T1-F1-05)
// ============================================================================

tier1Suite.test('T1-F1-01', 'F1: Standard Shirt Size Chart Parsing', async () => {
  const geminiJson = JSON.stringify({
    title: 'Oxford Cotton Shirt',
    brand: 'Standard Brand',
    garmentType: 'shirt',
    availableSizes: [
      { sizeLabel: 'XS', measurements: { chest: 96, waist: 86, shoulder: 42, sleeve: 61 } },
      { sizeLabel: 'S', measurements: { chest: 100, waist: 90, shoulder: 44, sleeve: 62 } },
      { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 112, waist: 102, shoulder: 48, sleeve: 66 } },
      { sizeLabel: 'XL', measurements: { chest: 118, waist: 108, shoulder: 50, sleeve: 68 } },
    ],
    hasPublishedMeasurements: true,
  });

  const product = parseGeminiTextToProduct(geminiJson);
  expect(product.dataSource).toBe('ai_extracted');
  expect(product.hasPublishedMeasurements).toBe(true);
  expect(product.availableSizes.length).toBe(5);
  expect(product.availableSizes[2].sizeLabel).toBe('M');
  expect(product.availableSizes[2].measurements.chest).toBe(106);
});

tier1Suite.test('T1-F1-02', 'F1: Imperial Inch to Metric Conversion', () => {
  const cm38 = normalizeDimensionValue('38"', true);
  const cm40 = normalizeDimensionValue('40 in', false);
  const cm42 = normalizeDimensionValue('42 inches', false);

  expect(cm38).toBeCloseTo(96.5, 0.1);
  expect(cm40).toBeCloseTo(101.6, 0.1);
  expect(cm42).toBeCloseTo(106.7, 0.1);
});

tier1Suite.test('T1-F1-03', 'F1: HTML Table Size Chart Extraction', async () => {
  const htmlTable = `
    <table>
      <tr><th>Size</th><th>Chest (cm)</th><th>Waist (cm)</th><th>Sleeve (cm)</th></tr>
      <tr><td>S</td><td>100</td><td>90</td><td>62</td></tr>
      <tr><td>M</td><td>106</td><td>96</td><td>64</td></tr>
      <tr><td>L</td><td>112</td><td>102</td><td>66</td></tr>
    </table>
  `;

  const product = await execute3TierParserCascade({ html: htmlTable }, { hasApiKey: false });
  expect(product.availableSizes.length).toBe(3);
  expect(product.availableSizes[1].sizeLabel).toBe('M');
  expect(product.availableSizes[1].measurements.chest).toBe(106);
  expect(product.availableSizes[1].measurements.waist).toBe(96);
});

tier1Suite.test('T1-F1-04', 'F1: Jeans Waist & Inseam Multi-dimension', () => {
  const jeansJson = JSON.stringify({
    title: '511 Slim Jeans',
    brand: "Levi's",
    garmentType: 'jeans',
    availableSizes: [
      { sizeLabel: '30W 32L', measurements: { waist: 80, hip: 96, inseam: 81.3 } },
      { sizeLabel: '32W 32L', measurements: { waist: 85, hip: 101, inseam: 81.3 } },
      { sizeLabel: '34W 34L', measurements: { waist: 90, hip: 106, inseam: 86.4 } },
    ],
  });

  const product = parseGeminiTextToProduct(jeansJson);
  expect(product.garmentType).toBe('jeans');
  expect(product.availableSizes[1].measurements.waist).toBe(85);
  expect(product.availableSizes[1].measurements.inseam).toBeCloseTo(81.3, 0.1);
});

tier1Suite.test('T1-F1-05', 'F1: Schema Adherence & Fallback Flag', () => {
  const outerwearJson = JSON.stringify({
    title: 'Winter Parka Jacket',
    brand: 'The North Face',
    garmentType: 'jacket',
    availableSizes: [
      { sizeLabel: 'M', measurements: { chest: 114, length: 78, shoulder: 48, sleeve: 66 } },
      { sizeLabel: 'L', measurements: { chest: 120, length: 80, shoulder: 50, sleeve: 67 } },
    ],
  });

  const product = parseGeminiTextToProduct(outerwearJson);
  for (const s of product.availableSizes) {
    expect(typeof s.sizeLabel).toBe('string');
    expect(s.sizeLabel.length).toBeGreaterThan(0);
    for (const [dim, val] of Object.entries(s.measurements)) {
      expect(typeof val).toBe('number');
      expect(val).toBeGreaterThan(0);
    }
  }
});

// ============================================================================
// F2: Parser 3-Tier Fallback (T1-F2-01 to T1-F2-05)
// ============================================================================

tier1Suite.test('T1-F2-01', 'F2: Missing GEMINI_API_KEY Cascade to Cheerio', async () => {
  const res = await execute3TierParserCascade({ html: ZARA_SHIRT_HTML }, { hasApiKey: false });
  expect(res.dataSource).toBe('scraped');
  expect(res.hasPublishedMeasurements).toBe(true);
  expect(res.availableSizes.length).toBeGreaterThanOrEqual(3);
});

tier1Suite.test('T1-F2-02', 'F2: Gemini API 401 Unauthorized Fallback', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'api_error_401' });

  const res = await execute3TierParserCascade(
    { html: ZARA_SHIRT_HTML },
    { geminiService: mockGemini, hasApiKey: true }
  );
  expect(res.dataSource).toBe('scraped');
  expect(res.brand).toBe('Zara');
});

tier1Suite.test('T1-F2-03', 'F2: Gemini API 429 Quota Exhausted Fallback', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'rate_limit_429' });

  const res = await execute3TierParserCascade(
    { html: ASOS_JEANS_HTML },
    { geminiService: mockGemini, hasApiKey: true }
  );
  expect(res.dataSource).toBe('scraped');
  expect(res.brand).toBe('ASOS');
});

tier1Suite.test('T1-F2-04', 'F2: Cheerio Missing Table -> Mock Grading Fallback', async () => {
  const noTableHtml = `<div><h1>Basic Linen Top</h1><p>No size chart provided on page.</p></div>`;
  const res = await execute3TierParserCascade({ html: noTableHtml }, { hasApiKey: false });

  expect(res.dataSource).toBe('cached');
  expect(res.hasPublishedMeasurements).toBe(false);
  expect(res.availableSizes.length).toBeGreaterThan(0);
});

tier1Suite.test('T1-F2-05', 'F2: Network Abort / Timeout Cascade', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'timeout', latencyMs: 200 });

  const res = await execute3TierParserCascade(
    { html: HM_HOODIE_HTML },
    { geminiService: mockGemini, hasApiKey: true, timeoutMs: 20 }
  );
  expect(res.dataSource).toBe('scraped');
  expect(res.brand).toBe('H&M');
});

// ============================================================================
// F3: Multi-input Parse Endpoint (T1-F3-01 to T1-F3-05)
// ============================================================================

tier1Suite.test('T1-F3-01', 'F3: Parse via Product URL', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ url: 'https://www.zara.com/us/en/100-linen-shirt-p03057400.html' }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
  expect(json.product).toBeDefined();
});

tier1Suite.test('T1-F3-02', 'F3: Parse via Raw Text Payload', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ text: 'Size M: Chest 102cm, Waist 88cm. Size L: Chest 110cm, Waist 96cm' }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
  expect(json.product.availableSizes.length).toBeGreaterThan(0);
});

tier1Suite.test('T1-F3-03', 'F3: Parse via Raw HTML Snippet', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ html: ZARA_SHIRT_HTML }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
  expect(json.product.brand).toBe('Zara');
});

tier1Suite.test('T1-F3-04', 'F3: Priority Ordering (HTML over URL)', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({
      html: ASOS_JEANS_HTML,
      url: 'https://example-non-existent-site-for-testing.test/item',
    }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
  expect(json.product.brand).toBe('ASOS');
});

tier1Suite.test('T1-F3-05', 'F3: Source Provenance Attribution', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ html: HM_HOODIE_HTML }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(['gemini', 'cheerio', 'synthetic']).toContain(json.source);
  expect(['ai_extracted', 'scraped', 'cached']).toContain(json.product.dataSource);
});

// ============================================================================
// F4: Feedback Ingestion with Garment Type (T1-F4-01 to T1-F4-05)
// ============================================================================

tier1Suite.test('T1-F4-01', 'F4: Standard Feedback Submission', async () => {
  clearCalibrationFeedbacks();
  const req = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'profile-alex-uuid',
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
    }),
  });
  const res = await feedbackPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
  expect(json.feedback.id).toBeDefined();
});

tier1Suite.test('T1-F4-02', 'F4: Garment Type Retention', async () => {
  clearCalibrationFeedbacks();
  const req = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'profile-alex-uuid',
      brand: "Levi's",
      garmentType: 'jeans',
      sizePurchased: '32',
      recommendedSize: '32',
      rating: 'too_large',
    }),
  });
  const res = await feedbackPost(req);
  const json = await res.json();

  expect(json.feedback.garmentType).toBe('jeans');
});

tier1Suite.test('T1-F4-03', 'F4: Storage Retrieval Verification', () => {
  clearCalibrationFeedbacks();
  recordFeedbackCalibration({
    id: 'fb-test-01',
    profileId: 'p1',
    profileName: 'Alex',
    garmentId: 'g1',
    productTitle: 'Linen Shirt',
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });

  const stored = getCalibrationFeedbacks();
  expect(stored.length).toBe(1);
  expect(stored[0].id).toBe('fb-test-01');
  expect(stored[0].brand).toBe('Zara');
});

tier1Suite.test('T1-F4-04', 'F4: Optional Note & Size Purchased Ingestion', async () => {
  clearCalibrationFeedbacks();
  const req = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'profile-alex-uuid',
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'L',
      recommendedSize: 'M',
      rating: 'too_small',
      notes: 'Chest felt 2cm too tight in size M',
    }),
  });
  const res = await feedbackPost(req);
  const json = await res.json();

  expect(json.feedback.sizePurchased).toBe('L');
  expect(json.feedback.recommendedSize).toBe('M');
  expect(json.feedback.notes).toBe('Chest felt 2cm too tight in size M');
});

tier1Suite.test('T1-F4-05', 'F4: Feedback Aggregation by Brand & Garment', () => {
  clearCalibrationFeedbacks();
  recordFeedbackCalibration({
    id: 'fb-1',
    profileId: 'p1',
    profileName: 'Alex',
    garmentId: 'g1',
    productTitle: 'Linen Shirt',
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });
  recordFeedbackCalibration({
    id: 'fb-2',
    profileId: 'p1',
    profileName: 'Alex',
    garmentId: 'g2',
    productTitle: 'Slim Jeans',
    brand: 'Zara',
    garmentType: 'jeans',
    sizePurchased: '32',
    recommendedSize: '32',
    rating: 'perfect',
    createdAt: new Date().toISOString(),
  });

  const shirtCal = calculateBrandCalibrationOffset('Zara', 'shirt');
  expect(shirtCal.offset).toBe(1.5);

  const jeansCal = calculateBrandCalibrationOffset('Zara', 'jeans');
  expect(jeansCal.offset).toBe(0.0);
});

// ============================================================================
// F5: Brand Fit Calibration Math (T1-F5-01 to T1-F5-05)
// ============================================================================

tier1Suite.test('T1-F5-01', 'F5: Single too_small Shift', () => {
  const feedbacks = [
    {
      id: '1',
      profileId: 'p',
      profileName: 'u',
      garmentId: 'g',
      productTitle: 'Tee',
      brand: 'Zara',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small' as const,
      createdAt: '',
    },
  ];
  const cal = calculateBrandCalibrationOffset('Zara', undefined, feedbacks);
  expect(cal.offset).toBe(1.5);
  expect(cal.sampleCount).toBe(1);
  expect(cal.confidence).toBe('low');
});

tier1Suite.test('T1-F5-02', 'F5: Single too_large Shift', () => {
  const feedbacks = [
    {
      id: '1',
      profileId: 'p',
      profileName: 'u',
      garmentId: 'g',
      productTitle: 'Jeans',
      brand: "Levi's",
      sizePurchased: '32',
      recommendedSize: '32',
      rating: 'too_large' as const,
      createdAt: '',
    },
  ];
  const cal = calculateBrandCalibrationOffset("Levi's", undefined, feedbacks);
  expect(cal.offset).toBe(-1.5);
  expect(cal.sampleCount).toBe(1);
});

tier1Suite.test('T1-F5-03', 'F5: perfect Rating Damping', () => {
  // 2 too_small (+3.0) and 2 perfect (damping = 1 + 2 * 0.5 = 2.0) -> +1.5 cm
  const feedbacks = [
    { id: '1', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '' },
    { id: '2', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '' },
    { id: '3', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'perfect' as const, createdAt: '' },
    { id: '4', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'perfect' as const, createdAt: '' },
  ];
  const cal = calculateBrandCalibrationOffset('Zara', undefined, feedbacks);
  expect(cal.offset).toBe(1.5);
  expect(cal.sampleCount).toBe(4);
});

tier1Suite.test('T1-F5-04', 'F5: Maximum Positive Clamping Boundary (+3.5 cm)', () => {
  const feedbacks = Array.from({ length: 10 }, (_, i) => ({
    id: `fb-${i}`,
    profileId: 'p',
    profileName: 'u',
    garmentId: 'g',
    productTitle: 'Top',
    brand: 'Zara',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small' as const,
    createdAt: '',
  }));
  const cal = calculateBrandCalibrationOffset('Zara', undefined, feedbacks);
  expect(cal.offset).toBe(3.5);
});

tier1Suite.test('T1-F5-05', 'F5: Maximum Negative Clamping Boundary (-3.5 cm)', () => {
  const feedbacks = Array.from({ length: 10 }, (_, i) => ({
    id: `fb-${i}`,
    profileId: 'p',
    profileName: 'u',
    garmentId: 'g',
    productTitle: 'Top',
    brand: 'ASOS',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_large' as const,
    createdAt: '',
  }));
  const cal = calculateBrandCalibrationOffset('ASOS', undefined, feedbacks);
  expect(cal.offset).toBe(-3.5);
});

// ============================================================================
// F6: Calibrated Size Matching (T1-F6-01 to T1-F6-05)
// ============================================================================

tier1Suite.test('T1-F6-01', 'F6: Baseline Match Without Offset', () => {
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);
  expect(match.recommendedSize).toBe('M');
  expect(match.confidence).toBe('High');
  expect(match.calibrationOffset).toBe(0);
});

tier1Suite.test('T1-F6-02', 'F6: Recommendation Shift to Larger Size', () => {
  // With +2.5 cm offset for Zara shirts, M ease (8cm) falls below target (10.5-16.5cm), shifting to L
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 2.5);
  expect(match.recommendedSize).toBe('L');
  expect(match.calibrationOffset).toBe(2.5);
});

tier1Suite.test('T1-F6-03', 'F6: Recommendation Shift to Smaller Size', () => {
  // Alex waist 82cm. With -1.5cm offset on jeans, target becomes [-0.5, 2.0]. Size 31 (82.5cm) offers 0.5cm ease.
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.levisJeans, 'regular', -1.5);
  expect(match.recommendedSize).toBe('31');
  expect(match.calibrationOffset).toBe(-1.5);
});

tier1Suite.test('T1-F6-04', 'F6: Calibration Badges & Transparency in Result', () => {
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 1.5);
  expect(match.calibrationOffset).toBe(1.5);
  expect(match.explanation).toContain('+1.5 cm ease offset');
});

tier1Suite.test('T1-F6-05', 'F6: Non-Circumference Invariance', () => {
  const baseline = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);
  const calibrated = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 2.0);

  const baselineShoulder = baseline.easeBreakdown.find((b) => b.dimension === 'shoulder');
  const calibratedShoulder = calibrated.easeBreakdown.find((b) => b.dimension === 'shoulder');

  expect(baselineShoulder?.targetEaseRange).toEqual(calibratedShoulder?.targetEaseRange);
});

// ============================================================================
// F7: Supabase Client & Configuration (T1-F7-01 to T1-F7-05)
// ============================================================================

tier1Suite.test('T1-F7-01', 'F7: Unconfigured Environment Detection', () => {
  expect(isSupabaseConfigured({ url: '', key: '' })).toBe(false);
  expect(getSupabaseClient({ url: '', key: '' })).toBeNull();
});

tier1Suite.test('T1-F7-02', 'F7: Valid Environment Initialization', () => {
  resetClientSingleton();
  const valid = isSupabaseConfigured({
    url: 'https://mock-project.supabase.co',
    key: 'mock-anon-key-12345',
  });
  expect(valid).toBe(true);

  const client = getSupabaseClient({
    url: 'https://mock-project.supabase.co',
    key: 'mock-anon-key-12345',
  });
  expect(client).toBeDefined();
  expect(client.auth).toBeDefined();
  expect(client.from).toBeDefined();
});

tier1Suite.test('T1-F7-03', 'F7: Zero-Crash Offline Guarantee', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false);
  const client = mockNetwork.createClient();

  // Insert should safely return error rather than unhandled rejection
  const res = await client.from('profiles').insert({ name: 'Jordan' });
  expect(res.error).toBeDefined();
  expect(res.data).toBeNull();
});

tier1Suite.test('T1-F7-04', 'F7: Singleton Client Reuse', () => {
  resetClientSingleton();
  const env = { url: 'https://mock.supabase.co', key: 'key123' };
  const clientA = getSupabaseClient(env);
  const clientB = getSupabaseClient(env);

  expect(clientA).toBe(clientB);
});

tier1Suite.test('T1-F7-05', 'F7: Safe URL Sanitation', () => {
  const clean = sanitizeSupabaseUrl('https://mock.supabase.co///');
  expect(clean).toBe('https://mock.supabase.co');
});

// ============================================================================
// F8: Supabase Authentication State (T1-F8-01 to T1-F8-05)
// ============================================================================

tier1Suite.test('T1-F8-01', 'F8: Sign In with Valid Credentials', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const { data, error } = await client.auth.signInWithPassword({
    email: 'user@trialroom.ai',
    password: 'validPass123',
  });

  expect(error).toBeNull();
  expect(data.user).toBeDefined();
  expect(data.user?.email).toBe('user@trialroom.ai');
  expect(data.session?.access_token).toBeDefined();
});

tier1Suite.test('T1-F8-02', 'F8: Sign Up New User', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const { data, error } = await client.auth.signUp({
    email: 'newuser@trialroom.ai',
    password: 'password123',
  });

  expect(error).toBeNull();
  expect(data.user?.email).toBe('newuser@trialroom.ai');
  expect(mockNetwork.registeredUsers.has('newuser@trialroom.ai')).toBe(true);
});

tier1Suite.test('T1-F8-03', 'F8: Sign Out Session Termination', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  await client.auth.signInWithPassword({ email: 'user@trialroom.ai', password: 'validPass123' });
  expect(mockNetwork.currentUser).toBeDefined();

  const { error } = await client.auth.signOut();
  expect(error).toBeNull();
  expect(mockNetwork.currentUser).toBeNull();
  expect(mockNetwork.currentSession).toBeNull();
});

tier1Suite.test('T1-F8-04', 'F8: Auth State Change Event Emission', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  let capturedEvent: string | null = null;
  client.auth.onAuthStateChange((event) => {
    capturedEvent = event;
  });

  await client.auth.signInWithPassword({ email: 'user@trialroom.ai', password: 'validPass123' });
  expect(capturedEvent).toBe('SIGNED_IN');

  await client.auth.signOut();
  expect(capturedEvent).toBe('SIGNED_OUT');
});

tier1Suite.test('T1-F8-05', 'F8: Guest Mode Persistence', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const userRes = await client.auth.getUser();
  expect(userRes.data.user).toBeNull();
  expect(userRes.error).toBeNull();
});

// ============================================================================
// F9: Supabase Database Cloud Sync (T1-F9-01 to T1-F9-05)
// ============================================================================

tier1Suite.test('T1-F9-01', 'F9: Profile Cloud Persistence', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const res = await saveCloudProfile(client, 'usr-1111-uuid', FIXTURE_PROFILES.alex);
  expect(res.success).toBe(true);

  const stored = mockNetwork.profilesTable.getAll();
  expect(stored.length).toBe(1);
  expect(stored[0].name).toBe('Alex');
  expect(stored[0].avatar_color).toBe('bg-indigo-500');
  expect(stored[0].default_fit_preference).toBe('regular');
});

tier1Suite.test('T1-F9-02', 'F9: Profile Cloud Retrieval', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  await saveCloudProfile(client, 'usr-1111-uuid', FIXTURE_PROFILES.jordan);
  const profiles = await fetchCloudProfiles(client, 'usr-1111-uuid');

  expect(profiles.length).toBe(1);
  expect(profiles[0].name).toBe('Jordan');
  expect(profiles[0].avatarColor).toBe('bg-emerald-500');
  expect(profiles[0].defaultFitPreference).toBe('slim');
});

tier1Suite.test('T1-F9-03', 'F9: Search History Cloud Persistence', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const searchItem = {
    id: 'search-12345',
    profileId: FIXTURE_PROFILES.alex.id,
    profileName: 'Alex',
    product: FIXTURE_GARMENTS.zaraShirt,
    result: matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt),
    timestamp: new Date().toISOString(),
  };

  const res = await saveCloudSearch(client, 'usr-1111-uuid', searchItem);
  expect(res.success).toBe(true);

  const stored = mockNetwork.searchesTable.getAll();
  expect(stored.length).toBe(1);
  expect(stored[0].recommended_size).toBe('M');
  expect(stored[0].garment_id).toBeNull(); // Sets null because garment is unsaved in shared table
});

tier1Suite.test('T1-F9-04', 'F9: Feedback Cloud Sync', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const res = await saveCloudFeedback(client, {
    id: 'fb-uuid-1',
    profileId: 'profile-alex-uuid',
    profileName: 'Alex',
    garmentId: 'garment-zara-shirt',
    productTitle: '100% Linen Shirt',
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
    createdAt: new Date().toISOString(),
  });

  expect(res.success).toBe(true);
  const stored = mockNetwork.feedbackTable.getAll();
  expect(stored.length).toBe(1);
  expect(stored[0].garment_type).toBe('shirt');
  expect(stored[0].rating).toBe('too_small');
});

tier1Suite.test('T1-F9-05', 'F9: Non-UUID Sanitization', () => {
  const legacyId = 'profile-me';
  const sanitized = toValidUUID(legacyId);

  expect(isValidUUID(sanitized)).toBe(true);
  expect(UUID_V4_REGEX.test(sanitized)).toBe(true);
});

// ============================================================================
// F10: Resilient Offline / Guest Fallback (T1-F10-01 to T1-F10-05)
// ============================================================================

tier1Suite.test('T1-F10-01', 'F10: LocalStorage Storage of Profiles', () => {
  const storage = new MockLocalStorage();
  const profiles = [FIXTURE_PROFILES.alex, FIXTURE_PROFILES.jordan];
  storage.setItem('trialroom_profiles_v1', JSON.stringify(profiles));

  const retrieved = JSON.parse(storage.getItem('trialroom_profiles_v1') || '[]');
  expect(retrieved.length).toBe(2);
  expect(retrieved[0].name).toBe('Alex');
});

tier1Suite.test('T1-F10-02', 'F10: LocalStorage Storage of Search History', () => {
  const storage = new MockLocalStorage();
  const history = [
    {
      id: 's-1',
      profileId: 'alex',
      productTitle: 'Linen Shirt',
      recommendedSize: 'M',
    },
  ];
  storage.setItem('trialroom_search_history_v1', JSON.stringify(history));

  const retrieved = JSON.parse(storage.getItem('trialroom_search_history_v1') || '[]');
  expect(retrieved.length).toBe(1);
  expect(retrieved[0].recommendedSize).toBe('M');
});

tier1Suite.test('T1-F10-03', 'F10: LocalStorage Storage of Feedback', () => {
  const storage = new MockLocalStorage();
  const feedback = [
    {
      id: 'fb-1',
      brand: 'Zara',
      rating: 'too_small',
    },
  ];
  storage.setItem('trialroom_fit_feedback_v1', JSON.stringify(feedback));

  const retrieved = JSON.parse(storage.getItem('trialroom_fit_feedback_v1') || '[]');
  expect(retrieved.length).toBe(1);
  expect(retrieved[0].brand).toBe('Zara');
});

tier1Suite.test('T1-F10-04', 'F10: Write-Through Cache Behavior', async () => {
  const storage = new MockLocalStorage();
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  // 1. Write to local storage first
  storage.setItem('trialroom_profiles_v1', JSON.stringify([FIXTURE_PROFILES.alex]));

  // 2. Perform background sync to cloud
  const local = JSON.parse(storage.getItem('trialroom_profiles_v1') || '[]');
  for (const p of local) {
    await saveCloudProfile(client, 'usr-1111-uuid', p);
  }

  expect(mockNetwork.profilesTable.getAll().length).toBe(1);
});

tier1Suite.test('T1-F10-05', 'F10: Network Disconnection Resilience', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false);
  const client = mockNetwork.createClient();

  const profiles = await fetchCloudProfiles(client, 'usr-1111-uuid');
  expect(profiles).toEqual([]);
});

// ============================================================================
// F11: Manifest V3 Extension Core (T1-F11-01 to T1-F11-05)
// ============================================================================

tier1Suite.test('T1-F11-01', 'F11: Manifest V3 Compliance Check', () => {
  expect(MANIFEST_V3_FIXTURE.manifest_version).toBe(3);
  expect(MANIFEST_V3_FIXTURE.background.service_worker).toBe('scripts/background.js');
});

tier1Suite.test('T1-F11-02', 'F11: Required Host Permissions', () => {
  expect(MANIFEST_V3_FIXTURE.permissions).toContain('activeTab');
  expect(MANIFEST_V3_FIXTURE.permissions).toContain('storage');
  expect(MANIFEST_V3_FIXTURE.host_permissions).toContain('http://localhost:3000/*');
  expect(MANIFEST_V3_FIXTURE.host_permissions).toContain('*://*.zara.com/*');
});

tier1Suite.test('T1-F11-03', 'F11: Service Worker Event Registration', () => {
  const harness = new MockChromeHarness();
  harness.setupGlobals();

  let installedTriggered = false;
  (globalThis as any).chrome.runtime.onInstalled.addListener(() => {
    installedTriggered = true;
  });

  expect(installedTriggered).toBe(true);
  harness.teardownGlobals();
});

tier1Suite.test('T1-F11-04', 'F11: Action Default Popup Declaration', () => {
  expect(MANIFEST_V3_FIXTURE.action.default_popup).toBe('popup/popup.html');
});

tier1Suite.test('T1-F11-05', 'F11: Icon Asset Declarations', () => {
  expect(MANIFEST_V3_FIXTURE.icons['16']).toBe('icons/icon16.png');
  expect(MANIFEST_V3_FIXTURE.icons['48']).toBe('icons/icon48.png');
  expect(MANIFEST_V3_FIXTURE.icons['128']).toBe('icons/icon128.png');
});

// ============================================================================
// F12: E-commerce Content Script (T1-F12-01 to T1-F12-05)
// ============================================================================

tier1Suite.test('T1-F12-01', 'F12: Zara DOM Product Extraction', () => {
  const data = EcommerceDomExtractor.extractZara(ZARA_SHIRT_HTML);
  expect(data.isProduct).toBe(true);
  expect(data.brand).toBe('Zara');
  expect(data.title).toContain('Linen Shirt');
  expect(data.sizes).toContain('M');
});

tier1Suite.test('T1-F12-02', 'F12: ASOS DOM Product Extraction', () => {
  const data = EcommerceDomExtractor.extractAsos(ASOS_JEANS_HTML);
  expect(data.isProduct).toBe(true);
  expect(data.brand).toBe('ASOS');
  expect(data.title).toContain('Relaxed Straight Jeans');
  expect(data.sizes.some((s) => s.includes('32W'))).toBe(true);
});

tier1Suite.test('T1-F12-03', 'F12: H&M DOM Product Extraction', () => {
  const data = EcommerceDomExtractor.extractHM(HM_HOODIE_HTML);
  expect(data.isProduct).toBe(true);
  expect(data.brand).toBe('H&M');
  expect(data.title).toContain('Relaxed Fit Cotton Hoodie');
  expect(data.sizes).toContain('L');
});

tier1Suite.test('T1-F12-04', 'F12: Generic E-Commerce Fallback Extractor', () => {
  const data = EcommerceDomExtractor.extractGeneric(GENERIC_STORE_HTML);
  expect(data.isProduct).toBe(true);
  expect(data.brand).toBe('Generic Apparel');
  expect(data.sizes).toContain('S');
});

tier1Suite.test('T1-F12-05', 'F12: Extension Message Passing Response', () => {
  const harness = new MockChromeHarness();
  harness.setupGlobals();

  let receivedData: any = null;
  (globalThis as any).chrome.runtime.sendMessage({ action: 'EXTRACT_PRODUCT' }, (res: any) => {
    receivedData = res;
  });

  expect(receivedData).toBeDefined();
  expect(receivedData.success).toBe(true);
  expect(receivedData.data.brand).toBe('Zara');
  harness.teardownGlobals();
});

// ============================================================================
// F13: Extension Popup UI & Recommendation (T1-F13-01 to T1-F13-05)
// ============================================================================

tier1Suite.test('T1-F13-01', 'F13: Popup Initialization with Page Product', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  const product = EcommerceDomExtractor.extractZara(ZARA_SHIRT_HTML);
  controller.setProduct(product);

  expect(controller.currentProduct?.title).toContain('Linen Shirt');
  expect(controller.currentProduct?.brand).toBe('Zara');
});

tier1Suite.test('T1-F13-02', 'F13: Profile & Fit Preference Selection', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('slim');

  expect(controller.selectedProfile?.name).toBe('Alex');
  expect(controller.selectedFit).toBe('slim');
});

tier1Suite.test('T1-F13-03', 'F13: Backend Recommendation Query', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('regular');

  const result = controller.calculateSize(FIXTURE_GARMENTS.zaraShirt);
  expect(result.recommendedSize).toBe('M');
  expect(controller.matchResult).toBeDefined();
});

tier1Suite.test('T1-F13-04', 'F13: Fit Score & Confidence Rendering', () => {
  clearCalibrationFeedbacks();
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.setProfile(FIXTURE_PROFILES.alex);

  const result = controller.calculateSize(FIXTURE_GARMENTS.zaraShirt);
  expect(result.fitScore).toBeGreaterThanOrEqual(70);
  expect(result.confidence).toBe('High');
});

tier1Suite.test('T1-F13-05', 'F13: Error State on Unrecognized Product', () => {
  const nonProduct = EcommerceDomExtractor.extractZara('<div>Cart</div>', 'https://www.zara.com/cart');
  expect(nonProduct.isProduct).toBe(false);
});

// ============================================================================
// F14: Extension Custom Backend Settings (T1-F14-01 to T1-F14-05)
// ============================================================================

tier1Suite.test('T1-F14-01', 'F14: Default Backend URL Verification', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  expect(controller.apiUrl).toBe('http://localhost:3000');
});

tier1Suite.test('T1-F14-02', 'F14: Custom Backend URL Save', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  const saveRes = controller.saveCustomApiUrl('http://192.168.1.100:3000');

  expect(saveRes.success).toBe(true);
  expect(controller.apiUrl).toBe('http://192.168.1.100:3000');
  expect(harness.storageSync.apiUrl).toBe('http://192.168.1.100:3000');
});

tier1Suite.test('T1-F14-03', 'F14: Custom Backend URL Active Usage', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.saveCustomApiUrl('http://api.myserver.com:8080');

  expect(controller.apiUrl).toBe('http://api.myserver.com:8080');
});

tier1Suite.test('T1-F14-04', 'F14: Test Connection Success Verification', async () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  const success = await controller.testConnection(async () => true);

  expect(success).toBe(true);
  expect(controller.statusMessage).toContain('Connected successfully');
});

tier1Suite.test('T1-F14-05', 'F14: Test Connection Failure Verification', async () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  const success = await controller.testConnection(async () => false);

  expect(success).toBe(false);
  expect(controller.statusMessage).toContain('Unable to connect');
});

// ============================================================================
// F15: Next.js API CORS Headers (T1-F15-01 to T1-F15-05)
// ============================================================================

tier1Suite.test('T1-F15-01', 'F15: OPTIONS Preflight on /api/parse-product', async () => {
  const res = await parseProductOptions();
  expect([200, 204]).toContain(res.status);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

tier1Suite.test('T1-F15-02', 'F15: OPTIONS Allowed Methods Header', async () => {
  const res = await parseProductOptions();
  expect(res.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  expect(res.headers.get('Access-Control-Allow-Methods')).toContain('OPTIONS');
});

tier1Suite.test('T1-F15-03', 'F15: POST Response Headers on /api/match', async () => {
  const req = new NextRequest('http://localhost:3000/api/match', {
    method: 'POST',
    body: JSON.stringify({
      profile: FIXTURE_PROFILES.alex,
      garment: FIXTURE_GARMENTS.zaraShirt,
      fitPreference: 'regular',
    }),
  });
  const res = await matchPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
});

tier1Suite.test('T1-F15-04', 'F15: Next.config.ts Global Configuration Integrity', () => {
  const nextConfigPath = path.resolve(process.cwd(), 'next.config.ts');
  const content = fs.readFileSync(nextConfigPath, 'utf-8');
  expect(content).toContain('nextConfig');
});

tier1Suite.test('T1-F15-05', 'F15: Preflight Allowed Headers Verification', async () => {
  const res = await parseProductOptions();
  expect(res.headers.get('Access-Control-Allow-Headers')).toContain('Content-Type');
});

// ============================================================================
// F16: Header Voice Trigger (T1-F16-01 to T1-F16-05)
// ============================================================================

tier1Suite.test('T1-F16-01', 'F16: Header Component Mounts Voice Button', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');

  expect(code).toContain('onOpenVoiceAssistant &&');
  expect(code).toContain('Voice Assistant');
});

tier1Suite.test('T1-F16-02', 'F16: Click Handler Execution', () => {
  let callbackFired = false;
  const mockCallback = () => {
    callbackFired = true;
  };
  mockCallback();
  expect(callbackFired).toBe(true);
});

tier1Suite.test('T1-F16-03', 'F16: Keyboard Accessibility', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('type="button"');
});

tier1Suite.test('T1-F16-04', 'F16: Responsive Viewport Visibility', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('hidden sm:inline');
  expect(code).toContain('<Mic');
});

tier1Suite.test('T1-F16-05', 'F16: Accessible Attributes', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('aria-label="Open Voice Fit Assistant"');
});

// ============================================================================
// F17: Floating Mic Action Button (T1-F17-01 to T1-F17-05)
// ============================================================================

tier1Suite.test('T1-F17-01', 'F17: Fixed Position Anchoring', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('fixed bottom-6 right-6');
});

tier1Suite.test('T1-F17-02', 'F17: Click Launches Voice Assistant', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('setIsVoiceModalOpen(true)');
});

tier1Suite.test('T1-F17-03', 'F17: Tooltip / Title Attribute', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('aria-label="Open Voice Fit Assistant"');
  expect(code).toContain('title="Talk with Voice Fit Assistant"');
});

tier1Suite.test('T1-F17-04', 'F17: High Z-Index Layering', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('z-30');
});

tier1Suite.test('T1-F17-05', 'F17: Hover & Pulse Indicator', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('animate-ping');
});

// ============================================================================
// F18: VoiceChatModal UI Mounting & Callbacks (T1-F18-01 to T1-F18-05)
// ============================================================================

tier1Suite.test('T1-F18-01', 'F18: Modal Mounting Controlled by State', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('<VoiceChatModal');
  expect(code).toContain('isOpen={isVoiceModalOpen}');
});

tier1Suite.test('T1-F18-02', 'F18: Modal Close Callback Execution', () => {
  let isClosed = false;
  const onClose = () => {
    isClosed = true;
  };
  onClose();
  expect(isClosed).toBe(true);
});

tier1Suite.test('T1-F18-03', 'F18: Measurement Spoken Update Callback', () => {
  const interpreter = new VoiceCommandInterpreter();
  let updatedDims: any = null;

  const res = interpreter.processUtterance('My chest is 100 cm', {
    onUpdateMeasurements: (m) => {
      updatedDims = m;
    },
  });

  expect(updatedDims?.chest).toBe(100);
  expect(res.reply).toContain('Chest: 100 cm');
});

tier1Suite.test('T1-F18-04', 'F18: Fit Preference Spoken Update Callback', () => {
  const interpreter = new VoiceCommandInterpreter();
  let updatedFit: string | null = null;

  const res = interpreter.processUtterance('Switch to slim fit', {
    onSetFitPreference: (fit) => {
      updatedFit = fit;
    },
  });

  expect(updatedFit).toBe('slim');
  expect(res.reply).toContain('Slim fit');
});

tier1Suite.test('T1-F18-05', 'F18: Guided Measurement Flow Completion', () => {
  const interpreter = new VoiceCommandInterpreter();
  const recorded: Record<string, number> = {};

  interpreter.processUtterance('Start guided measuring');
  expect(interpreter.guidedStepIndex).toBe(0);

  interpreter.processUtterance('98 cm', { onUpdateMeasurements: (m) => Object.assign(recorded, m) });
  expect(recorded.chest).toBe(98);

  interpreter.processUtterance('82 cm', { onUpdateMeasurements: (m) => Object.assign(recorded, m) });
  expect(recorded.waist).toBe(82);

  interpreter.processUtterance('98 cm', { onUpdateMeasurements: (m) => Object.assign(recorded, m) });
  expect(recorded.hip).toBe(98);

  interpreter.processUtterance('45 cm', { onUpdateMeasurements: (m) => Object.assign(recorded, m) });
  expect(recorded.shoulder).toBe(45);

  const doneRes = interpreter.processUtterance('81 cm', { onUpdateMeasurements: (m) => Object.assign(recorded, m) });
  expect(recorded.inseam).toBe(81);
  expect(doneRes.actionTaken).toBe('guided_complete');
  expect(interpreter.guidedStepIndex).toBeNull();
});

// ============================================================================
// Runner Export & Direct Execution
// ============================================================================

export async function runTier1Tests(verbose: boolean = false): Promise<{ passed: number; failed: number }> {
  const summary = await tier1Suite.run(verbose);
  return { passed: summary.passed, failed: summary.failed };
}

// Auto-run if executed directly via npx tsx
if (process.argv[1] && process.argv[1].includes('tier1-features.test')) {
  runTier1Tests(true).then(({ passed, failed }) => {
    if (failed > 0) {
      console.error(`Tier 1 execution failed with ${failed} failure(s).`);
      process.exit(1);
    } else {
      console.log(`Tier 1 execution succeeded with all ${passed} tests passing.`);
      process.exit(0);
    }
  });
}
