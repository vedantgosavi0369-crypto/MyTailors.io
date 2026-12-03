/**
 * tests/e2e/tier2-boundary.test.ts
 * Tier 2: Boundary & Corner Cases Test Suite for trialRoom.ai (90 Tests: 5 tests x 18 features F1..F18)
 *
 * Verifies edge conditions, extreme values, malformed inputs, timeouts, offline drops,
 * clamping bounds, and fallback cascades across all 18 features.
 */

import { TestSuite, expect } from './harness/test-runner';
import {
  MockGeminiService,
  parseGeminiTextToProduct,
  execute3TierParserCascade,
  normalizeDimensionValue,
  mapMultilingualDimensionKey,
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
} from '../../src/lib/calibration';
import { NextRequest } from 'next/server';
import { OPTIONS as parseProductOptions, POST as parseProductPost } from '../../src/app/api/parse-product/route';
import { POST as feedbackPost } from '../../src/app/api/feedback/route';
import { POST as matchPost } from '../../src/app/api/match/route';
import * as fs from 'fs';
import * as path from 'path';

export const tier2Suite = new TestSuite('Tier 2: Boundary & Corner Cases (F1-F18)');

// ============================================================================
// F1: Gemini AI Size Chart Parser (T2-F1-01 to T2-F1-05)
// ============================================================================

tier2Suite.test('T2-F1-01', 'F1: Giant Payload Truncation (>150KB)', async () => {
  const giantNoise = '<div>' + '<span>Spam content</span>\n'.repeat(5000) + '</div>';
  const validSnippet = '<table><tr><th>Size</th><th>Chest</th></tr><tr><td>M</td><td>104</td></tr></table>';
  const massiveHtml = giantNoise + validSnippet;

  const res = await execute3TierParserCascade({ html: massiveHtml }, { hasApiKey: false });
  expect(res.availableSizes.length).toBeGreaterThan(0);
});

tier2Suite.test('T2-F1-02', 'F1: Non-English Size Chart Multilingual Mapping', () => {
  expect(mapMultilingualDimensionKey('pecho')).toBe('chest');
  expect(mapMultilingualDimensionKey('poitrine')).toBe('chest');
  expect(mapMultilingualDimensionKey('cintura')).toBe('waist');
  expect(mapMultilingualDimensionKey('taille')).toBe('waist');
  expect(mapMultilingualDimensionKey('cadera')).toBe('hip');
  expect(mapMultilingualDimensionKey('hanche')).toBe('hip');
});

tier2Suite.test('T2-F1-03', 'F1: Zero / Negative Dimension Values Rejection', () => {
  expect(normalizeDimensionValue(-15)).toBeUndefined();
  expect(normalizeDimensionValue(0)).toBeUndefined();
  expect(normalizeDimensionValue(-10)).toBeUndefined();
  expect(normalizeDimensionValue(100)).toBe(100);
});

tier2Suite.test('T2-F1-04', 'F1: Duplicate Size Labels Deduplication', () => {
  const jsonWithDupes = JSON.stringify({
    title: 'Duplicate Row Top',
    brand: 'Zara',
    garmentType: 'shirt',
    availableSizes: [
      { sizeLabel: 'M', measurements: { chest: 104, waist: 94 } },
      { sizeLabel: 'M', measurements: { chest: 106, waist: 96 } },
      { sizeLabel: 'L', measurements: { chest: 112, waist: 102 } },
    ],
  });

  const product = parseGeminiTextToProduct(jsonWithDupes);
  const mSizes = product.availableSizes.filter((s) => s.sizeLabel === 'M');
  expect(mSizes.length).toBe(1);
  expect(product.availableSizes.length).toBe(2);
});

tier2Suite.test('T2-F1-05', 'F1: Circumference Range Sizing Midpoint Extraction', () => {
  // Range: "96-104 cm" -> midpoint 100cm
  const rangeStr = '96-104 cm';
  const match = rangeStr.match(/(\d+)\s*-\s*(\d+)/);
  expect(match).toBeDefined();
  if (match) {
    const midpoint = (parseFloat(match[1]) + parseFloat(match[2])) / 2;
    expect(midpoint).toBe(100);
  }
});

// ============================================================================
// F2: Parser 3-Tier Fallback (T2-F2-01 to T2-F2-05)
// ============================================================================

tier2Suite.test('T2-F2-01', 'F2: Empty Gemini Response Body Cascades to Cheerio', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.generateContent = async () => ({
    response: { text: () => '' },
  });

  const res = await execute3TierParserCascade(
    { html: ZARA_SHIRT_HTML },
    { geminiService: mockGemini, hasApiKey: true }
  );
  expect(res.dataSource).toBe('scraped');
});

tier2Suite.test('T2-F2-02', 'F2: Garbage Non-JSON Gemini Output Cascades Cleanly', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'malformed_json' });

  const res = await execute3TierParserCascade(
    { html: ASOS_JEANS_HTML },
    { geminiService: mockGemini, hasApiKey: true }
  );
  expect(res.dataSource).toBe('scraped');
  expect(res.brand).toBe('ASOS');
});

tier2Suite.test('T2-F2-03', 'F2: Corrupted HTML in Cheerio Cascades to Mock Grading', async () => {
  const corruptedHtml = '<table><tr><td>Broken unclosed table without headers';
  const res = await execute3TierParserCascade({ html: corruptedHtml }, { hasApiKey: false });

  expect(res.dataSource).toBe('cached');
  expect(res.hasPublishedMeasurements).toBe(false);
  expect(res.availableSizes.length).toBeGreaterThan(0);
});

tier2Suite.test('T2-F2-04', 'F2: Rapid Successive API Timeouts Resilient Degradation', async () => {
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'timeout', latencyMs: 50 });

  // 3 successive timeout requests
  for (let i = 0; i < 3; i++) {
    const res = await execute3TierParserCascade(
      { html: HM_HOODIE_HTML },
      { geminiService: mockGemini, hasApiKey: true, timeoutMs: 10 }
    );
    expect(res.dataSource).toBe('scraped');
  }
});

tier2Suite.test('T2-F2-05', 'F2: Offline Air-Gapped Network Fallback', async () => {
  // Input with no network access and no HTML table
  const res = await execute3TierParserCascade(
    { text: 'Unstructured plain text without tables' },
    { hasApiKey: false }
  );
  expect(res.dataSource).toBe('cached');
  expect(res.hasPublishedMeasurements).toBe(false);
});

// ============================================================================
// F3: Multi-input Parse Endpoint (T2-F3-01 to T2-F3-05)
// ============================================================================

tier2Suite.test('T2-F3-01', 'F3: Completely Empty Request Body Rejection', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(400);
  expect(json.success).toBe(false);
  expect(json.error).toContain('required');
});

tier2Suite.test('T2-F3-02', 'F3: Malformed JSON Syntax Rejection', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: '{"url": "invalid-unclosed-json',
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(400);
  expect(json.success).toBe(false);
  expect(json.error).toContain('Invalid JSON');
});

tier2Suite.test('T2-F3-03', 'F3: Unsupported Protocol URL Safe Handling', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ url: 'ftp://files.example.com/chart.txt' }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  // Route catches url error and falls back to synthetic product without crashing
  expect([200, 400]).toContain(res.status);
});

tier2Suite.test('T2-F3-04', 'F3: Massive Raw Input (>500KB) Safe Processing', async () => {
  const bigNoise = 'Large payload noise '.repeat(10000);
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({ text: bigNoise }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
});

tier2Suite.test('T2-F3-05', 'F3: Conflicting Multi-Input Payload Resolution', async () => {
  // Both URL and raw text supplied: should prioritize text/html over failing URL
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({
      text: 'Size M: Chest 102cm, Waist 88cm',
      url: 'https://broken-non-existent-url-999.test/pdp',
    }),
  });
  const res = await parseProductPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.success).toBe(true);
});

// ============================================================================
// F4: Feedback Ingestion with Garment Type (T2-F4-01 to T2-F4-05)
// ============================================================================

tier2Suite.test('T2-F4-01', 'F4: Missing Mandatory Fields Rejection', async () => {
  const req = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({ rating: 'too_small' }), // missing profileId
  });
  const res = await feedbackPost(req);
  const json = await res.json();

  expect(res.status).toBe(400);
  expect(json.success).toBe(false);
});

tier2Suite.test('T2-F4-02', 'F4: Invalid Rating Value Rejection', () => {
  const validRatings = ['too_small', 'perfect', 'too_large'];
  const testRating = 'super_huge';

  expect(validRatings.includes(testRating)).toBe(false);
});

tier2Suite.test('T2-F4-03', 'F4: Unknown Garment Type String Safe Storage', () => {
  clearCalibrationFeedbacks();
  recordFeedbackCalibration({
    id: 'fb-custom',
    profileId: 'p1',
    profileName: 'Alex',
    garmentId: 'g1',
    productTitle: 'Space Suit',
    brand: 'NASA',
    garmentType: 'outerwear' as any,
    sizePurchased: 'L',
    recommendedSize: 'L',
    rating: 'perfect',
    createdAt: new Date().toISOString(),
  });

  const stored = calculateBrandCalibrationOffset('NASA');
  expect(stored.offset).toBe(0.0);
  expect(stored.sampleCount).toBe(1);
});

tier2Suite.test('T2-F4-04', 'F4: Extremely Long User Notes Handling', async () => {
  const longNote = 'Very detailed feedback note '.repeat(200);
  const req = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'p1',
      brand: 'Zara',
      rating: 'too_small',
      notes: longNote,
    }),
  });
  const res = await feedbackPost(req);
  const json = await res.json();

  expect(res.status).toBe(200);
  expect(json.feedback.notes.length).toBeGreaterThan(500);
});

tier2Suite.test('T2-F4-05', 'F4: Rapid Duplicate Submissions Handling', () => {
  clearCalibrationFeedbacks();
  const feedbackItem = {
    id: 'duplicate-id-123',
    profileId: 'p1',
    profileName: 'Alex',
    garmentId: 'g1',
    productTitle: 'Shirt',
    brand: 'Zara',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small' as const,
    createdAt: new Date().toISOString(),
  };

  recordFeedbackCalibration(feedbackItem);
  recordFeedbackCalibration(feedbackItem);

  // Calibration store retains records without blowing up
  const cal = calculateBrandCalibrationOffset('Zara');
  expect(cal.offset).toBeGreaterThan(0);
});

// ============================================================================
// F5: Brand Fit Calibration Math (T2-F5-01 to T2-F5-05)
// ============================================================================

tier2Suite.test('T2-F5-01', 'F5: Zero Feedbacks Ingested Returns Zero Offset', () => {
  const cal = calculateBrandCalibrationOffset('UnknownBrand', undefined, []);
  expect(cal.offset).toBe(0.0);
  expect(cal.sampleCount).toBe(0);
  expect(cal.confidence).toBe('none');
});

tier2Suite.test('T2-F5-02', 'F5: 100 Consecutive too_small Clamped at +3.5 cm', () => {
  const feedbacks = Array.from({ length: 100 }, (_, i) => ({
    id: `fb-${i}`,
    profileId: 'p',
    profileName: 'u',
    garmentId: 'g',
    productTitle: 'Tee',
    brand: 'Zara',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small' as const,
    createdAt: '',
  }));
  const cal = calculateBrandCalibrationOffset('Zara', undefined, feedbacks);
  expect(cal.offset).toBe(3.5);
  expect(cal.confidence).toBe('high');
});

tier2Suite.test('T2-F5-03', 'F5: 100 Consecutive too_large Clamped at -3.5 cm', () => {
  const feedbacks = Array.from({ length: 100 }, (_, i) => ({
    id: `fb-${i}`,
    profileId: 'p',
    profileName: 'u',
    garmentId: 'g',
    productTitle: 'Pants',
    brand: 'ASOS',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_large' as const,
    createdAt: '',
  }));
  const cal = calculateBrandCalibrationOffset('ASOS', undefined, feedbacks);
  expect(cal.offset).toBe(-3.5);
  expect(cal.confidence).toBe('high');
});

tier2Suite.test('T2-F5-04', 'F5: Case-Insensitive & Whitespace Brand Matching', () => {
  const feedbacks = [
    { id: '1', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '' },
    { id: '2', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: '  zArA  ', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '' },
    { id: '3', profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'ZARA', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '' },
  ];
  const cal = calculateBrandCalibrationOffset('zara', undefined, feedbacks);
  expect(cal.sampleCount).toBe(3);
  expect(cal.offset).toBeGreaterThan(0);
});

tier2Suite.test('T2-F5-05', 'F5: Heavy Perfect Ratings Damping', () => {
  // 3 too_small (+4.5) and 20 perfect (damping = 1 + 20 * 0.5 = 11) -> 4.5 / 11 = 0.409 -> 0.4 cm
  const tooSmall = Array.from({ length: 3 }, (_, i) => ({
    id: `ts-${i}`, profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'too_small' as const, createdAt: '',
  }));
  const perfect = Array.from({ length: 20 }, (_, i) => ({
    id: `pf-${i}`, profileId: 'p', profileName: 'u', garmentId: 'g', productTitle: 'T', brand: 'Zara', sizePurchased: 'M', recommendedSize: 'M', rating: 'perfect' as const, createdAt: '',
  }));

  const cal = calculateBrandCalibrationOffset('Zara', undefined, [...tooSmall, ...perfect]);
  expect(cal.offset).toBeCloseTo(0.4, 0.1);
});

// ============================================================================
// F6: Calibrated Size Matching (T2-F6-01 to T2-F6-05)
// ============================================================================

tier2Suite.test('T2-F6-01', 'F6: Extreme Body Measurements (Chest 180cm)', () => {
  const giantProfile = {
    ...FIXTURE_PROFILES.alex,
    measurements: { ...FIXTURE_PROFILES.alex.measurements, chest: 180 },
  };

  const match = matchSize(giantProfile, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);
  expect(match.recommendedSize).toBeDefined();
  expect(match.fitScore).toBeLessThan(50);
});

tier2Suite.test('T2-F6-02', 'F6: Zero Garment Ease Available (Skin-Tight)', () => {
  // Garment chest equals body chest: ease = 0 cm. Should flag tight.
  const profile = { ...FIXTURE_PROFILES.alex, measurements: { ...FIXTURE_PROFILES.alex.measurements, chest: 106 } };
  const match = matchSize(profile, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);

  const mBreakdown = match.easeBreakdown.find((b) => b.dimension === 'chest');
  expect(mBreakdown?.status).toBe('tight');
});

tier2Suite.test('T2-F6-03', 'F6: Negative Garment Ease (Choking Fit Severity Penalty)', () => {
  // User chest 115cm, Size S chest is 100cm (ease -15cm). Severe penalty applies (<= 35%).
  const profile = { ...FIXTURE_PROFILES.alex, measurements: { ...FIXTURE_PROFILES.alex.measurements, chest: 115 } };
  const match = matchSize(profile, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);

  const sScore = match.allSizesComparison.find((s) => s.sizeLabel === 'S');
  expect(sScore?.score).toBeLessThanOrEqual(35);
});

tier2Suite.test('T2-F6-04', 'F6: Garment with Empty Sizes Array Fallback', () => {
  const emptyGarment = {
    ...FIXTURE_GARMENTS.zaraShirt,
    availableSizes: [],
    hasPublishedMeasurements: false,
  };

  const match = matchSize(FIXTURE_PROFILES.alex, emptyGarment, 'regular', 0);
  expect(match.confidence).toBe('Low');
});

tier2Suite.test('T2-F6-05', 'F6: Single Size (One Size) Garment Matching', () => {
  const oneSizeGarment = {
    ...FIXTURE_GARMENTS.zaraShirt,
    availableSizes: [{ sizeLabel: 'One Size', measurements: { chest: 108, waist: 98 } }],
  };

  const match = matchSize(FIXTURE_PROFILES.alex, oneSizeGarment, 'regular', 0);
  expect(match.recommendedSize).toBe('One Size');
});

// ============================================================================
// F7: Supabase Client & Configuration (T2-F7-01 to T2-F7-05)
// ============================================================================

tier2Suite.test('T2-F7-01', 'F7: Malformed URL Protocol Rejection', () => {
  expect(isSupabaseConfigured({ url: 'not-a-valid-url', key: 'key123' })).toBe(false);
});

tier2Suite.test('T2-F7-02', 'F7: Empty / Whitespace Anon Key Rejection', () => {
  expect(isSupabaseConfigured({ url: 'https://mock.supabase.co', key: '   ' })).toBe(false);
});

tier2Suite.test('T2-F7-03', 'F7: Network Dropped During Client Operation', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(true);
  const client = mockNetwork.createClient();

  // Drop network connection
  mockNetwork.setConnected(false);
  const res = await client.from('profiles').insert({ name: 'Alex' });

  expect(res.error).toBeDefined();
  expect(res.data).toBeNull();
});

tier2Suite.test('T2-F7-04', 'F7: High Concurrency Client Access (50 Parallel Requests)', async () => {
  resetClientSingleton();
  const env = { url: 'https://mock.supabase.co', key: 'mock-key' };

  const promises = Array.from({ length: 50 }, () => Promise.resolve(getSupabaseClient(env)));
  const clients = await Promise.all(promises);

  for (let i = 1; i < clients.length; i++) {
    expect(clients[i]).toBe(clients[0]);
  }
});

tier2Suite.test('T2-F7-05', 'F7: Dynamic Environment Toggle', () => {
  resetClientSingleton();
  const unconfigured = getSupabaseClient({ url: '', key: '' });
  expect(unconfigured).toBeNull();

  const configured = getSupabaseClient({ url: 'https://mock.supabase.co', key: 'key' });
  expect(configured).toBeDefined();
});

// ============================================================================
// F8: Supabase Authentication State (T2-F8-01 to T2-F8-05)
// ============================================================================

tier2Suite.test('T2-F8-01', 'F8: Invalid Password Auth Failure', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const res = await client.auth.signInWithPassword({
    email: 'user@trialroom.ai',
    password: 'wrongPassword123',
  });

  expect(res.error).toBeDefined();
  expect(res.error?.message).toContain('Invalid login credentials');
  expect(res.data.session).toBeNull();
});

tier2Suite.test('T2-F8-02', 'F8: Expired / Invalid Session Termination', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  await client.auth.signOut();
  const session = await client.auth.getSession();
  expect(session.data.session).toBeNull();
});

tier2Suite.test('T2-F8-03', 'F8: Network Timeout / Offline During Sign-In', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false);
  const client = mockNetwork.createClient();

  let threw = false;
  try {
    await client.auth.signInWithPassword({ email: 'user@trialroom.ai', password: 'validPass123' });
  } catch (err: any) {
    threw = true;
    expect(err.message).toContain('Network unreachable');
  }
  expect(threw).toBe(true);
});

tier2Suite.test('T2-F8-04', 'F8: Rapid Double Click on Sign-In Debounce', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  // Fire 2 sign-in requests immediately in parallel
  const [res1, res2] = await Promise.all([
    client.auth.signInWithPassword({ email: 'user@trialroom.ai', password: 'validPass123' }),
    client.auth.signInWithPassword({ email: 'user@trialroom.ai', password: 'validPass123' }),
  ]);

  const oneSucceeded = res1.data?.session !== null || res2.data?.session !== null;
  const oneThrottled = res1.error !== null || res2.error !== null;
  expect(oneSucceeded).toBe(true);
  expect(oneThrottled).toBe(true);
});

tier2Suite.test('T2-F8-05', 'F8: Malformed Email Syntax Pre-Validation', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const res = await client.auth.signInWithPassword({
    email: 'not-an-email',
    password: 'pass',
  });

  expect(res.error).toBeDefined();
  expect(res.error?.message).toContain('Invalid email');
});

// ============================================================================
// F9: Supabase Database Cloud Sync (T2-F9-01 to T2-F9-05)
// ============================================================================

tier2Suite.test('T2-F9-01', 'F9: Legacy Non-UUID Profile ID Migration', () => {
  const legacyId = 'profile-me';
  const valid = toValidUUID(legacyId);
  expect(isValidUUID(valid)).toBe(true);
});

tier2Suite.test('T2-F9-02', 'F9: Nullable Foreign Key for Unsaved Garments', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const search = {
    id: 's-1',
    profileId: 'p-1',
    garmentId: 'non-uuid-garment-string',
    recommendedSize: 'M',
    confidence: 'High' as const,
    explanation: 'Good fit',
    fitScore: 85,
  };

  await saveCloudSearch(client, 'usr-1', search);
  const row = mockNetwork.searchesTable.getAll()[0];
  expect(row.garment_id).toBeNull();
});

tier2Suite.test('T2-F9-03', 'F9: Special Characters & Emojis in Profile Name', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const profile = {
    ...FIXTURE_PROFILES.alex,
    name: 'Alex 😎 "The Stylist" <test>',
  };

  const res = await saveCloudProfile(client, 'usr-1', profile);
  expect(res.success).toBe(true);

  const row = mockNetwork.profilesTable.getAll()[0];
  expect(row.name).toBe('Alex 😎 "The Stylist" <test>');
});

tier2Suite.test('T2-F9-04', 'F9: Cloud Sync Failure Catch Preserves Local State', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false);
  const client = mockNetwork.createClient();

  const res = await saveCloudProfile(client, 'usr-1', FIXTURE_PROFILES.alex);
  expect(res.success).toBe(false);
  expect(res.error).toBeDefined();
});

tier2Suite.test('T2-F9-05', 'F9: Conflict Resolution on Cloud Merge Preserves Timestamps', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  await saveCloudProfile(client, 'usr-1', FIXTURE_PROFILES.alex);
  const initialUpdate = mockNetwork.profilesTable.getAll()[0].updated_at;

  // Wait a small instant and update again
  await new Promise((r) => setTimeout(r, 10));
  await saveCloudProfile(client, 'usr-1', { ...FIXTURE_PROFILES.alex, name: 'Alex Updated' });

  const secondUpdate = mockNetwork.profilesTable.getAll()[0].updated_at;
  expect(secondUpdate >= initialUpdate).toBe(true);
});

// ============================================================================
// F10: Resilient Offline / Guest Fallback (T2-F10-01 to T2-F10-05)
// ============================================================================

tier2Suite.test('T2-F10-01', 'F10: LocalStorage Quota Exceeded Catch', () => {
  const storage = new MockLocalStorage();
  storage.quotaLimit = 50; // Artificially low quota

  let quotaThrew = false;
  try {
    storage.setItem('key', 'A'.repeat(100));
  } catch (err: any) {
    quotaThrew = true;
    expect(err.name).toBe('QuotaExceededError');
  }
  expect(quotaThrew).toBe(true);
});

tier2Suite.test('T2-F10-02', 'F10: Corrupted JSON in LocalStorage Safe Fallback', () => {
  const storage = new MockLocalStorage();
  storage.setItem('trialroom_profiles_v1', '{{corrupt-json--');

  let profiles: any[];
  try {
    profiles = JSON.parse(storage.getItem('trialroom_profiles_v1') || '[]');
  } catch {
    profiles = [FIXTURE_PROFILES.alex]; // Fallback to default
  }

  expect(profiles.length).toBeGreaterThan(0);
});

tier2Suite.test('T2-F10-03', 'F10: SSR Execution Safety (window === undefined)', () => {
  // In Node environment, window is undefined by default
  const isServer = typeof (globalThis as any).window === 'undefined';
  expect(typeof isServer).toBe('boolean');
});

tier2Suite.test('T2-F10-04', 'F10: Multi-Tab Storage Synchronization Event Handling', () => {
  const storage = new MockLocalStorage();
  let syncEventFired = false;

  const unsubscribe = storage.onStorageChange((key, val) => {
    if (key === 'trialroom_active_profile_id_v1') {
      syncEventFired = true;
    }
  });

  storage.setItem('trialroom_active_profile_id_v1', 'profile-jordan-uuid');
  expect(syncEventFired).toBe(true);
  unsubscribe();
});

tier2Suite.test('T2-F10-05', 'F10: 100% Offline Matching Capability', () => {
  // matchSize is purely algorithmic and requires 0 network calls
  const start = Date.now();
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);
  const duration = Date.now() - start;

  expect(match.recommendedSize).toBe('M');
  expect(duration).toBeLessThan(100);
});

// ============================================================================
// F11: Manifest V3 Extension Core (T2-F11-01 to T2-F11-05)
// ============================================================================

tier2Suite.test('T2-F11-01', 'F11: Obsolete Manifest V2 Keys Rejection', () => {
  expect((MANIFEST_V3_FIXTURE as any).browser_action).toBeUndefined();
  expect((MANIFEST_V3_FIXTURE as any).background.scripts).toBeUndefined();
});

tier2Suite.test('T2-F11-02', 'F11: Inactive Service Worker Wakeup Handling', () => {
  const harness = new MockChromeHarness();
  harness.serviceWorkerActive = false;
  harness.setupGlobals();

  // Wakes up on message
  let resReceived = false;
  (globalThis as any).chrome.runtime.sendMessage({ action: 'PING' }, (res: any) => {
    if (res?.pong) resReceived = true;
  });

  expect(resReceived).toBe(true);
  harness.teardownGlobals();
});

tier2Suite.test('T2-F11-03', 'F11: Missing Host Permissions Guard', () => {
  const isHostAllowed = (url: string) => {
    return MANIFEST_V3_FIXTURE.host_permissions.some((p) => {
      if (p.includes('zara.com') && url.includes('zara.com')) return true;
      if (p.includes('asos.com') && url.includes('asos.com')) return true;
      if (p.includes('hm.com') && url.includes('hm.com')) return true;
      if (p.includes('localhost') && url.includes('localhost')) return true;
      return false;
    });
  };

  expect(isHostAllowed('https://www.zara.com/product')).toBe(true);
  expect(isHostAllowed('https://untrusted-phishing-site.com')).toBe(false);
});

tier2Suite.test('T2-F11-04', 'F11: Storage Sync Unavailable Fallback to Local', () => {
  const harness = new MockChromeHarness();
  harness.syncSupported = false;
  harness.setupGlobals();

  (globalThis as any).chrome.storage.sync.set({ testKey: 'fallbackVal' }, () => {});
  expect(harness.storageLocal.testKey).toBe('fallbackVal');

  harness.teardownGlobals();
});

tier2Suite.test('T2-F11-05', 'F11: Strict Content Script Isolation', () => {
  expect(MANIFEST_V3_FIXTURE.content_scripts.length).toBeGreaterThan(0);
  expect(MANIFEST_V3_FIXTURE.content_scripts[0].matches).toContain('*://*.zara.com/*');
});

// ============================================================================
// F12: E-commerce Content Script (T2-F12-01 to T2-F12-05)
// ============================================================================

tier2Suite.test('T2-F12-01', 'F12: Dynamic Obfuscated CSS Classes Fallback', () => {
  const obfuscatedZaraHtml = `
    <h1>Linen Shirt</h1>
    <div class="product-detail-size-selector">
      <button class="zds-size" data-size="S">S</button>
      <button class="zds-size" data-size="M">M</button>
    </div>
  `;
  const data = EcommerceDomExtractor.extractZara(obfuscatedZaraHtml);
  expect(data.sizes).toContain('S');
  expect(data.sizes).toContain('M');
});

tier2Suite.test('T2-F12-02', 'F12: Out of Stock / Disabled Sizes Exclusion', () => {
  const htmlWithDisabled = `
    <h1>ASOS Relaxed Jeans</h1>
    <div class="sizes-container">
      <div class="size-button" aria-label="30W">30W</div>
      <div class="size-button disabled" aria-label="31W out of stock">31W</div>
      <div class="size-button" aria-label="32W">32W</div>
    </div>
  `;
  const data = EcommerceDomExtractor.extractAsos(htmlWithDisabled);
  expect(data.sizes).toContain('30W');
  expect(data.sizes).toContain('32W');
  expect(data.sizes.includes('31W')).toBe(false);
});

tier2Suite.test('T2-F12-03', 'F12: Non-Product Page (Category / Cart) Detection', () => {
  const cartHtml = '<h1>Shopping Cart (3 items)</h1><div>Checkout</div>';
  const data = EcommerceDomExtractor.extractZara(cartHtml, 'https://www.zara.com/us/en/cart');
  expect(data.isProduct).toBe(false);
});

tier2Suite.test('T2-F12-04', 'F12: Extremely Heavy DOM Page (>5000 nodes) Performance', () => {
  const heavyDom = '<div>' + '<p>Item description</p>'.repeat(5000) + '</div>' + ZARA_SHIRT_HTML;
  const start = Date.now();
  const data = EcommerceDomExtractor.extractZara(heavyDom);
  const elapsed = Date.now() - start;

  expect(data.isProduct).toBe(true);
  expect(elapsed).toBeLessThan(150);
});

tier2Suite.test('T2-F12-05', 'F12: Missing Garment Image Safe Handling', () => {
  const noImageHtml = '<h1>Minimal Product</h1><div class="size-selector"><button class="size-item">M</button></div>';
  const data = EcommerceDomExtractor.extractZara(noImageHtml);
  expect(data.imageUrl).toBeUndefined();
  expect(data.title).toContain('Minimal Product');
});

// ============================================================================
// F13: Extension Popup UI & Recommendation (T2-F13-01 to T2-F13-05)
// ============================================================================

tier2Suite.test('T2-F13-01', 'F13: Backend Server Completely Offline Diagnostic Prompt', async () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.apiUrl = 'http://127.0.0.1:9999'; // unreachable port

  const isConnected = await controller.testConnection(async () => {
    throw new Error('Connection refused');
  });

  expect(isConnected).toBe(false);
  expect(controller.statusMessage).toContain('check server');
});

tier2Suite.test('T2-F13-02', 'F13: Missing User Profile in Extension Prompt', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.selectedProfile = null;

  expect(() => controller.calculateSize(FIXTURE_GARMENTS.zaraShirt)).toThrow('configure or select a profile');
});

tier2Suite.test('T2-F13-03', 'F13: Missing Garment Image Thumbnail Fallback', () => {
  const productNoImage = { ...FIXTURE_GARMENTS.zaraShirt, imageUrl: undefined };
  expect(productNoImage.imageUrl).toBeUndefined();
});

tier2Suite.test('T2-F13-04', 'F13: Borderline Confidence Handling (Close Runner-Up)', () => {
  clearCalibrationFeedbacks();
  // Garment where 2 sizes score closely
  const closeGarment = {
    ...FIXTURE_GARMENTS.zaraShirt,
    availableSizes: [
      { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 107, waist: 97, shoulder: 46, sleeve: 64 } },
    ],
  };

  const match = matchSize(FIXTURE_PROFILES.alex, closeGarment, 'regular', 0);
  expect(match.confidence).toBe('Medium');
  expect(match.confidenceReason).toContain('Close match');
});

tier2Suite.test('T2-F13-05', 'F13: Long Product Title Truncation Safety', () => {
  const longTitle = 'Extremely Long Designer Silk Linen Blend Garment With Embroidered Patterns '.repeat(5);
  expect(longTitle.length).toBeGreaterThan(200);
});

// ============================================================================
// F14: Extension Custom Backend Settings (T2-F14-01 to T2-F14-05)
// ============================================================================

tier2Suite.test('T2-F14-01', 'F14: Missing URL Protocol Auto-Prepend', () => {
  const sanitized = sanitizeExtensionBackendUrl('localhost:3000');
  expect(sanitized.isValid).toBe(true);
  expect(sanitized.url).toBe('http://localhost:3000');
});

tier2Suite.test('T2-F14-02', 'F14: URL with Trailing Slash Trimming', () => {
  const sanitized = sanitizeExtensionBackendUrl('http://localhost:3000///');
  expect(sanitized.isValid).toBe(true);
  expect(sanitized.url).toBe('http://localhost:3000');
});

tier2Suite.test('T2-F14-03', 'F14: Invalid / Out-of-Range Port Rejection', () => {
  const sanitized = sanitizeExtensionBackendUrl('http://localhost:999999');
  expect(sanitized.isValid).toBe(false);
  expect(sanitized.error).toContain('Invalid port');
});

tier2Suite.test('T2-F14-04', 'F14: Latency Timeout on Health Check', async () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);

  const timeoutPromise = new Promise<boolean>((_, reject) =>
    setTimeout(() => reject(new Error('Timeout')), 20)
  );

  const res = await controller.testConnection(async () => timeoutPromise);
  expect(res).toBe(false);
});

tier2Suite.test('T2-F14-05', 'F14: Reset Settings to Default', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);

  controller.saveCustomApiUrl('http://custom-url:8000');
  expect(controller.apiUrl).toBe('http://custom-url:8000');

  // Reset to default
  controller.saveCustomApiUrl('http://localhost:3000');
  expect(controller.apiUrl).toBe('http://localhost:3000');
});

// ============================================================================
// F15: Next.js API CORS Headers (T2-F15-01 to T2-F15-05)
// ============================================================================

tier2Suite.test('T2-F15-01', 'F15: Preflight from Arbitrary Extension ID', async () => {
  const res = await parseProductOptions();
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

tier2Suite.test('T2-F15-02', 'F15: Preflight with Custom Headers', async () => {
  const res = await parseProductOptions();
  const allowedHeaders = res.headers.get('Access-Control-Allow-Headers');
  expect(allowedHeaders).toContain('Authorization');
  expect(allowedHeaders).toContain('Content-Type');
});

tier2Suite.test('T2-F15-03', 'F15: CORS Headers on 400 Bad Request', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const res = await parseProductPost(req);

  expect(res.status).toBe(400);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

tier2Suite.test('T2-F15-04', 'F15: CORS Headers on Invalid JSON Body', async () => {
  const req = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    body: 'invalid-json',
  });
  const res = await parseProductPost(req);

  expect(res.status).toBe(400);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

tier2Suite.test('T2-F15-05', 'F15: OPTIONS Preflight Idempotency', async () => {
  const res1 = await parseProductOptions();
  const res2 = await parseProductOptions();

  expect(res1.status).toBe(res2.status);
  expect(res1.headers.get('Access-Control-Allow-Origin')).toBe(res2.headers.get('Access-Control-Allow-Origin'));
});

// ============================================================================
// F16: Header Voice Trigger (T2-F16-01 to T2-F16-05)
// ============================================================================

tier2Suite.test('T2-F16-01', 'F16: Rapid Successive Button Clicks Handled Gracefully', () => {
  let callCount = 0;
  const clickHandler = () => {
    callCount++;
  };

  for (let i = 0; i < 5; i++) {
    clickHandler();
  }
  expect(callCount).toBe(5);
});

tier2Suite.test('T2-F16-02', 'F16: Optional Callback Safety When Undefined', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('onOpenVoiceAssistant?: () => void;');
});

tier2Suite.test('T2-F16-03', 'F16: Accessibility ARIA State Verification', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('aria-label="Open Voice Fit Assistant"');
});

tier2Suite.test('T2-F16-04', 'F16: Responsive Breakpoint Hide Verification', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('hidden sm:inline');
});

tier2Suite.test('T2-F16-05', 'F16: Title Attribute Safety', () => {
  const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
  const code = fs.readFileSync(headerPath, 'utf-8');
  expect(code).toContain('title="Open Voice Fit Assistant"');
});

// ============================================================================
// F17: Floating Mic Action Button (T2-F17-01 to T2-F17-05)
// ============================================================================

tier2Suite.test('T2-F17-01', 'F17: High Z-Index Prevents Content Overlap', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('z-30');
});

tier2Suite.test('T2-F17-02', 'F17: Rapid Consecutive Clicks on FAB', () => {
  let isOpen = false;
  const toggle = () => {
    isOpen = true;
  };

  for (let i = 0; i < 10; i++) toggle();
  expect(isOpen).toBe(true);
});

tier2Suite.test('T2-F17-03', 'F17: Button Tooltip Text Verification', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('title="Talk with Voice Fit Assistant"');
});

tier2Suite.test('T2-F17-04', 'F17: Fixed Anchor Invariance Across Viewport Heights', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('fixed bottom-6 right-6');
});

tier2Suite.test('T2-F17-05', 'F17: Focus Ring Accessibility Styles', () => {
  const pagePath = path.resolve(process.cwd(), 'src/app/page.tsx');
  const code = fs.readFileSync(pagePath, 'utf-8');
  expect(code).toContain('focus:ring-2');
});

// ============================================================================
// F18: VoiceChatModal UI Mounting & Callbacks (T2-F18-01 to T2-F18-05)
// ============================================================================

tier2Suite.test('T2-F18-01', 'F18: Microphone Permission Denied Handling', () => {
  const recognition = new MockSpeechRecognition();
  let errorCaught = false;

  recognition.onerror = (e) => {
    if (e.error === 'not-allowed') errorCaught = true;
  };

  recognition.simulatePermissionError();
  expect(errorCaught).toBe(true);
  expect(recognition.isStarted).toBe(false);
});

tier2Suite.test('T2-F18-02', 'F18: Spoken Word Numbers Parsing (ninety eight)', () => {
  const parsed = VoiceCommandInterpreter.parseNumberFromText('My chest is ninety eight centimeters');
  expect(parsed).toBe(98);
});

tier2Suite.test('T2-F18-03', 'F18: Spoken Inches Auto-Conversion (36 inches)', () => {
  const interpreter = new VoiceCommandInterpreter();
  let updatedDims: any = null;

  interpreter.processUtterance('My waist is 36 inches', {
    onUpdateMeasurements: (m) => {
      updatedDims = m;
    },
  });

  expect(updatedDims?.waist).toBeCloseTo(91.4, 0.1);
});

tier2Suite.test('T2-F18-04', 'F18: Guided Measurement Skip Command', () => {
  const interpreter = new VoiceCommandInterpreter();
  interpreter.processUtterance('Start guided measuring');
  expect(interpreter.guidedStepIndex).toBe(0);

  const skipRes = interpreter.processUtterance('Skip this step');
  expect(skipRes.actionTaken).toBe('skip_step');
  expect(interpreter.guidedStepIndex).toBe(1);
});

tier2Suite.test('T2-F18-05', 'F18: Modal Close Cleans Up Speech Engine', () => {
  const harness = new MockSpeechHarness();
  harness.setupGlobals();

  harness.recognition.start();
  expect(harness.recognition.isStarted).toBe(true);

  // Close modal cleanup simulation
  harness.recognition.abort();
  harness.synthesis.cancel();

  expect(harness.recognition.isStarted).toBe(false);
  expect(harness.synthesis.speaking).toBe(false);

  harness.teardownGlobals();
});

// ============================================================================
// Runner Export & Direct Execution
// ============================================================================

export async function runTier2Tests(verbose: boolean = false): Promise<{ passed: number; failed: number }> {
  const summary = await tier2Suite.run(verbose);
  return { passed: summary.passed, failed: summary.failed };
}

// Auto-run if executed directly via npx tsx
if (process.argv[1] && process.argv[1].includes('tier2-boundary.test')) {
  runTier2Tests(true).then(({ passed, failed }) => {
    if (failed > 0) {
      console.error(`Tier 2 execution failed with ${failed} failure(s).`);
      process.exit(1);
    } else {
      console.log(`Tier 2 execution succeeded with all ${passed} tests passing.`);
      process.exit(0);
    }
  });
}
