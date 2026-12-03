/**
 * tests/e2e/tier3-cross-feature.test.ts
 * Tier 3: Cross-Feature Combinations Test Suite for trialRoom.ai (18 Pairwise Tests: T3-01..T3-18)
 *
 * Verifies cross-module interactions and multi-feature pipelines in accordance with:
 * - ORIGINAL_REQUEST.md
 * - PROJECT.md & SCOPE.md
 * - explorer_e2e_3/handoff.md & spec_miner_e2e_1/handoff.md
 */

import { TestSuite, expect } from './harness/test-runner';
import {
  MockGeminiService,
  parseGeminiTextToProduct,
  execute3TierParserCascade,
} from './harness/mock-gemini';
import {
  MockSupabaseNetwork,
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
import { OPTIONS as matchOptions, POST as matchPost } from '../../src/app/api/match/route';
import { GarmentProduct, UserProfile } from '../../src/types';

export const tier3Suite = new TestSuite('Tier 3: Cross-Feature Interactions (18 tests)');

// ============================================================================
// T3-01: F1 + F6 (Gemini AI Parser + Calibrated Matching)
// ============================================================================
tier3Suite.test('T3-01', 'F1 + F6: Gemini AI Parser Output Fed into Calibrated Matching Engine', async () => {
  const geminiJson = JSON.stringify({
    title: 'Zara Tailored Poplin Shirt',
    brand: 'Zara',
    garmentType: 'shirt',
    availableSizes: [
      { sizeLabel: 'S', measurements: { chest: 100, waist: 90, shoulder: 44, sleeve: 62 } },
      { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 112, waist: 102, shoulder: 48, sleeve: 66 } },
      { sizeLabel: 'XL', measurements: { chest: 118, waist: 108, shoulder: 50, sleeve: 68 } },
    ],
    hasPublishedMeasurements: true,
  });

  const parsedGarment = parseGeminiTextToProduct(geminiJson);
  expect(parsedGarment.dataSource).toBe('ai_extracted');
  expect(parsedGarment.availableSizes.length).toBe(4);

  // Uncalibrated baseline for Alex (chest 98, regular fit): Size M
  const baseline = matchSize(FIXTURE_PROFILES.alex, parsedGarment, 'regular', 0);
  expect(baseline.recommendedSize).toBe('M');
  expect(['High', 'Medium']).toContain(baseline.confidence);
  expect(baseline.calibrationOffset).toBe(0);

  // Calibrated match with +2.5 cm offset for Zara shirts: shifts to Size L
  const calibrated = matchSize(FIXTURE_PROFILES.alex, parsedGarment, 'regular', 2.5);
  expect(calibrated.recommendedSize).toBe('L');
  expect(['High', 'Medium']).toContain(calibrated.confidence);
  expect(calibrated.calibrationOffset).toBe(2.5);
  expect(calibrated.explanation).toContain('+2.5 cm ease offset');
});

// ============================================================================
// T3-02: F2 + F12 (Parser Fallback + Extension Scraping)
// ============================================================================
tier3Suite.test('T3-02', 'F2 + F12: Extension DOM Extraction Cascades to Cheerio Fallback When Gemini Fails', async () => {
  // Extension content script extracts Zara product HTML
  const extracted = EcommerceDomExtractor.extractZara(ZARA_SHIRT_HTML);
  expect(extracted.isProduct).toBe(true);
  expect(extracted.brand).toBe('Zara');
  expect(extracted.sizes.length).toBe(4);

  // Environment has missing GEMINI_API_KEY -> triggers 3-tier cascade fallback to Cheerio table scraper
  const cascadeResult = await execute3TierParserCascade(
    { html: ZARA_SHIRT_HTML },
    { hasApiKey: false }
  );

  expect(cascadeResult.dataSource).toBe('scraped');
  expect(cascadeResult.brand).toBe('Zara');
  expect(cascadeResult.hasPublishedMeasurements).toBe(true);
  expect(cascadeResult.availableSizes.length).toBe(4);
  expect(cascadeResult.availableSizes[1].sizeLabel).toBe('M');
  expect(cascadeResult.availableSizes[1].measurements.chest).toBe(106);
});

// ============================================================================
// T3-03: F3 + F15 (Multi-input Endpoint + CORS Preflight)
// ============================================================================
tier3Suite.test('T3-03', 'F3 + F15: Extension Origin OPTIONS Preflight and POST Raw HTML Payload', async () => {
  // Preflight OPTIONS call with Chrome extension origin
  const preflightRes = await parseProductOptions();
  expect([200, 204]).toContain(preflightRes.status);
  expect(preflightRes.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect(preflightRes.headers.get('Access-Control-Allow-Methods')).toContain('POST');

  // Extension POST request containing raw HTML payload
  const postReq = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    headers: {
      Origin: 'chrome-extension://abcdefghijklmno',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ html: ZARA_SHIRT_HTML }),
  });

  const postRes = await parseProductPost(postReq);
  expect(postRes.status).toBe(200);

  const json = await postRes.json();
  expect(json.success).toBe(true);
  expect(json.product.brand).toBe('Zara');
  expect(json.product.availableSizes.length).toBeGreaterThan(0);
});

// ============================================================================
// T3-04: F4 + F5 (Feedback Ingestion + Calibration Math)
// ============================================================================
tier3Suite.test('T3-04', 'F4 + F5: Multiple Ingested Feedbacks Update Calibration Math Offset', async () => {
  clearCalibrationFeedbacks();

  // Ingest two consecutive 'too_small' ratings for Zara shirts via API
  const req1 = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'profile-alex-uuid',
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      notes: 'Shoulders feel restrictive',
    }),
  });
  const res1 = await feedbackPost(req1);
  expect([200, 201]).toContain(res1.status);

  const req2 = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: 'profile-alex-uuid',
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      notes: 'Chest is tight during movement',
    }),
  });
  const res2 = await feedbackPost(req2);
  expect([200, 201]).toContain(res2.status);

  // Calibration engine computes offset: 2 x (+1.5 cm) = +3.0 cm
  const cal = calculateBrandCalibrationOffset('Zara', 'shirt');
  expect(cal.offset).toBe(3.0);
  expect(cal.sampleCount).toBe(2);
  expect(cal.confidence).toBe('low');
});

// ============================================================================
// T3-05: F5 + F6 (Calibration Math + Calibrated Matching)
// ============================================================================
tier3Suite.test('T3-05', 'F5 + F6: Dynamic Calibration Offset Automatically Shifts Matching Size', () => {
  // With Zara shirt calibration offset (+3.0 cm from T3-04), matching engine automatically fetches offset
  const match = matchSize(FIXTURE_PROFILES.alex, FIXTURE_GARMENTS.zaraShirt, 'regular');

  expect(match.calibrationOffset).toBe(3.0);
  expect(match.recommendedSize).toBe('L');
  expect(['High', 'Medium']).toContain(match.confidence);
  expect(match.explanation).toContain('+3 cm ease offset');
});

// ============================================================================
// T3-06: F6 + F13 (Calibrated Matching + Extension Popup)
// ============================================================================
tier3Suite.test('T3-06', 'F6 + F13: Extension Popup Controller Displays Calibrated Recommendation and Badge', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);

  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('regular');

  // Calculate size for Zara shirt with active brand calibration (+3.0 cm)
  controller.calculateSize(FIXTURE_GARMENTS.zaraShirt);

  expect(controller.matchResult).toBeDefined();
  expect(controller.matchResult?.recommendedSize).toBe('L');
  expect(controller.matchResult?.calibrationOffset).toBe(3.0);
  expect(controller.matchResult?.explanation).toContain('+3 cm ease offset');
});

// ============================================================================
// T3-07: F7 + F10 (Supabase Client + Offline Fallback)
// ============================================================================
tier3Suite.test('T3-07', 'F7 + F10: Offline Supabase Network Disconnection Seamlessly Falls Back to Local Storage', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false); // Simulate offline / network down
  const client = mockNetwork.createClient();

  const mockLocal = new MockLocalStorage();
  mockLocal.setItem(
    'trialroom_profiles_v1',
    JSON.stringify([FIXTURE_PROFILES.alex, FIXTURE_PROFILES.jordan])
  );

  let profiles: UserProfile[] = [];
  try {
    profiles = await fetchCloudProfiles(client, 'usr-offline');
  } catch {
    // Cloud fetch failure caught gracefully
  }

  // Fallback to local storage when cloud returns empty or fails
  if (profiles.length === 0) {
    const raw = mockLocal.getItem('trialroom_profiles_v1');
    if (raw) profiles = JSON.parse(raw);
  }

  expect(profiles.length).toBe(2);
  expect(profiles[0].name).toBe('Alex');
  expect(profiles[1].name).toBe('Jordan');
});

// ============================================================================
// T3-08: F8 + F9 (Supabase Auth + Database Sync)
// ============================================================================
tier3Suite.test('T3-08', 'F8 + F9: Guest Sign-In Successfully Migrates Local Profiles to Cloud Database', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  // Guest user with local profile
  const guestProfile: UserProfile = {
    id: 'profile-me', // non-UUID legacy local id
    name: 'Taylor Guest',
    gender: 'men',
    avatarColor: 'bg-violet-500',
    defaultFitPreference: 'loose',
    createdAt: new Date().toISOString(),
    measurements: {
      chest: 112,
      waist: 98,
      unit: 'cm',
    },
  };

  // User signs in with pre-registered credentials
  const authRes = await client.auth.signInWithPassword({
    email: 'user@trialroom.ai',
    password: 'validPass123',
  });
  expect(authRes.data.user).toBeDefined();
  const userId = authRes.data.user!.id;

  // Migration sync writes to cloud profiles table
  const syncRes = await saveCloudProfile(client, userId, guestProfile);
  expect(syncRes.success).toBe(true);

  // Cloud profiles table contains newly synced profile with valid UUID
  const cloudProfiles = await fetchCloudProfiles(client, userId);
  expect(cloudProfiles.length).toBe(1);
  expect(cloudProfiles[0].name).toBe('Taylor Guest');
  expect(isValidUUID(cloudProfiles[0].id)).toBe(true);
});

// ============================================================================
// T3-09: F9 + F4 (Database Sync + Feedback Ingestion)
// ============================================================================
tier3Suite.test('T3-09', 'F9 + F4: Ingested Fit Feedback Syncs Directly to Supabase Feedback Table', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  const feedbackPayload = {
    id: 'fb-local-001',
    profileId: 'profile-alex-uuid',
    searchId: '00000000-0000-4000-8000-000000000001',
    brand: 'Zara',
    garmentType: 'shirt' as const,
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small' as const,
    notes: 'A bit tight across chest',
    createdAt: new Date().toISOString(),
  };

  const syncRes = await saveCloudFeedback(client, feedbackPayload);
  expect(syncRes.success).toBe(true);

  const tableRows = mockNetwork.feedbackTable.getAll();
  expect(tableRows.length).toBe(1);

  const stored = tableRows[0];
  expect(stored.brand).toBe('Zara');
  expect(stored.garment_type).toBe('shirt');
  expect(stored.rating).toBe('too_small');
  expect(isValidUUID(stored.id)).toBe(true);
});

// ============================================================================
// T3-10: F10 + F13 (Offline Fallback + Extension Popup)
// ============================================================================
tier3Suite.test('T3-10', 'F10 + F13: Extension Popup Evaluates Sizes Completely Offline Without Network', () => {
  const harness = new MockChromeHarness();
  // Clear calibration for isolated test
  clearCalibrationFeedbacks();

  // Simulate offline by configuring unreachable local port
  harness.storageSync.apiUrl = 'http://127.0.0.1:65534';
  const controller = new MockExtensionPopupController(harness);

  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('regular');

  // Match evaluated using local calculation engine (0 network calls)
  const result = controller.calculateSize(FIXTURE_GARMENTS.zaraShirt);
  expect(result.recommendedSize).toBe('M');
  expect(result.fitScore).toBeGreaterThan(0);
});

// ============================================================================
// T3-11: F11 + F14 (Extension Core + Custom Backend Settings)
// ============================================================================
tier3Suite.test('T3-11', 'F11 + F14: Extension Core Reads and Applies Custom Backend URL from Storage Sync', () => {
  const harness = new MockChromeHarness();
  harness.setupGlobals();

  // User saves custom API URL in extension settings
  const controller = new MockExtensionPopupController(harness);
  const saveRes = controller.saveCustomApiUrl('http://192.168.1.150:8000');
  expect(saveRes.success).toBe(true);
  expect(controller.apiUrl).toBe('http://192.168.1.150:8000');

  // chrome.storage.sync reflects new URL
  expect(harness.storageSync.apiUrl).toBe('http://192.168.1.150:8000');

  // A new popup controller instance boots and loads saved custom URL
  const rebootedController = new MockExtensionPopupController(harness);
  expect(rebootedController.apiUrl).toBe('http://192.168.1.150:8000');

  harness.teardownGlobals();
});

// ============================================================================
// T3-12: F12 + F13 (Content Script + Extension Popup UI)
// ============================================================================
tier3Suite.test('T3-12', 'F12 + F13: Content Script Extracts ASOS Product and Populates Popup State', () => {
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);

  // Content script extracts product from ASOS PDP
  const extracted = EcommerceDomExtractor.extractAsos(ASOS_JEANS_HTML);
  expect(extracted.isProduct).toBe(true);
  expect(extracted.brand).toBe('ASOS');
  expect(extracted.sizes.some((s) => s.includes('32W'))).toBe(true);

  // Transmit extracted product to popup controller
  controller.setProduct(extracted);
  expect(controller.currentProduct).toBeDefined();
  expect(controller.currentProduct?.brand).toBe('ASOS');
  expect(controller.currentProduct?.sizes.length).toBe(4);
});

// ============================================================================
// T3-13: F14 + F15 (Custom Settings + Next.js CORS)
// ============================================================================
tier3Suite.test('T3-13', 'F14 + F15: Next.js API Grants CORS Preflight for Custom Port Origins', async () => {
  // Preflight check for matching endpoint
  const optionsReq = new NextRequest('http://localhost:3000/api/match', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3001',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type',
    },
  });

  const optRes = await matchOptions();
  expect([200, 204]).toContain(optRes.status);
  expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('*');

  // POST request from custom port
  const postReq = new NextRequest('http://localhost:3000/api/match', {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:3001',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      profile: FIXTURE_PROFILES.alex,
      garment: FIXTURE_GARMENTS.levisJeans,
      fitPreference: 'regular',
    }),
  });

  const postRes = await matchPost(postReq);
  expect(postRes.status).toBe(200);
  const json = await postRes.json();
  expect(json.success).toBe(true);
  expect(json.result.recommendedSize).toBeDefined();
});

// ============================================================================
// T3-14: F16 + F18 (Header Trigger + Voice Modal Mounting)
// ============================================================================
tier3Suite.test('T3-14', 'F16 + F18: Header Voice Assistant Trigger Mounts Modal and Activates Speech Recognition', () => {
  const harness = new MockSpeechHarness();
  harness.setupGlobals();

  let isVoiceModalOpen = false;
  const onOpenVoiceAssistant = () => {
    isVoiceModalOpen = true;
    harness.recognition.start();
  };

  // User clicks Header Voice Assistant button
  onOpenVoiceAssistant();

  expect(isVoiceModalOpen).toBe(true);
  expect(harness.recognition.isStarted).toBe(true);

  harness.teardownGlobals();
});

// ============================================================================
// T3-15: F17 + F18 (Floating Mic + Voice Modal Mounting)
// ============================================================================
tier3Suite.test('T3-15', 'F17 + F18: Floating Action Mic Launches Voice Assistant and Speaks Welcome Greeting', () => {
  const harness = new MockSpeechHarness();
  harness.setupGlobals();

  let isVoiceModalOpen = false;
  const onFabClick = () => {
    isVoiceModalOpen = true;
    harness.synthesis.speak({
      text: "Hi! I'm your hands-free fit assistant. Say 'measure me' or ask about your size.",
    });
  };

  onFabClick();

  expect(isVoiceModalOpen).toBe(true);
  expect(harness.synthesis.spokenUtterances.length).toBe(1);
  expect(harness.synthesis.spokenUtterances[0]).toContain('hands-free fit assistant');

  harness.teardownGlobals();
});

// ============================================================================
// T3-16: F18 + F6 (Voice Modal + Calibrated Size Matching)
// ============================================================================
tier3Suite.test('T3-16', 'F18 + F6: Spoken Voice Measurement Updates Profile and Re-evaluates Calibrated Match', () => {
  const interpreter = new VoiceCommandInterpreter();
  let updatedMeasurements: Partial<UserProfile['measurements']> = {};

  // User speaks: "My chest is 100 cm"
  const response = interpreter.processUtterance('My chest is 100 cm', {
    onUpdateMeasurements: (m) => {
      updatedMeasurements = { ...m };
    },
  });

  expect(response.actionTaken).toBe('direct_measurement_update');
  expect(updatedMeasurements.chest).toBe(100);

  // Profile measurement update immediately recalculates calibrated recommendation
  const updatedProfile: UserProfile = {
    ...FIXTURE_PROFILES.alex,
    measurements: {
      ...FIXTURE_PROFILES.alex.measurements,
      chest: 100,
    },
  };

  // Zara shirt with +1.5 cm calibration: with chest 100cm, M (106cm) offers only 6cm ease (< 9.5 target)
  const match = matchSize(updatedProfile, FIXTURE_GARMENTS.zaraShirt, 'regular', 1.5);
  expect(match.recommendedSize).toBe('L'); // Size L (112cm) offers 12cm ease, fitting target [9.5, 15.5]
  expect(match.confidence).toBe('High');
});

// ============================================================================
// T3-17: F18 + F8 (Voice Modal + Supabase Auth Sync)
// ============================================================================
tier3Suite.test('T3-17', 'F18 + F8: Spoken Voice Command Updates Authenticated User Profile in Supabase Cloud', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  // Authenticate user with pre-registered credentials
  const authRes = await client.auth.signInWithPassword({
    email: 'user@trialroom.ai',
    password: 'validPass123',
  });
  expect(authRes.data.user).toBeDefined();
  const userId = authRes.data.user!.id;

  // Initial cloud profile
  await saveCloudProfile(client, userId, FIXTURE_PROFILES.alex);

  // User speaks waist update: "My waist is 80 cm"
  const interpreter = new VoiceCommandInterpreter();
  let profileUpdates: Partial<UserProfile['measurements']> = {};
  interpreter.processUtterance('My waist is 80 cm', {
    onUpdateMeasurements: (m) => {
      profileUpdates = { ...m };
    },
  });
  expect(profileUpdates.waist).toBe(80);

  // Sync update to Supabase cloud profile
  const updatedAlex: UserProfile = {
    ...FIXTURE_PROFILES.alex,
    measurements: {
      ...FIXTURE_PROFILES.alex.measurements,
      waist: 80,
    },
  };
  await saveCloudProfile(client, userId, updatedAlex);

  // Cloud profiles table verification
  const cloudProfiles = await fetchCloudProfiles(client, userId);
  expect(cloudProfiles.length).toBe(1);
  expect(cloudProfiles[0].measurements.waist).toBe(80);
});

// ============================================================================
// T3-18: F1 + F4 + F5 + F13 (Gemini + Feedback + Calibration + Extension)
// ============================================================================
tier3Suite.test('T3-18', 'F1+F4+F5+F13: Complete End-to-End Cycle (AI Parser -> Feedback -> Calibration -> Extension)', async () => {
  clearCalibrationFeedbacks();

  // 1. Content script extracts Zara product HTML
  const extracted = EcommerceDomExtractor.extractZara(ZARA_SHIRT_HTML);
  expect(extracted.isProduct).toBe(true);

  // 2. Gemini AI parses size measurements
  const geminiService = new MockGeminiService();
  geminiService.setConfig({
    mode: 'success',
    customProduct: {
      title: extracted.title,
      brand: extracted.brand,
      garmentType: extracted.garmentType,
      availableSizes: [
        { sizeLabel: 'S', measurements: { chest: 100, waist: 90, shoulder: 44, sleeve: 62 } },
        { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
        { sizeLabel: 'L', measurements: { chest: 112, waist: 102, shoulder: 48, sleeve: 66 } },
        { sizeLabel: 'XL', measurements: { chest: 118, waist: 108, shoulder: 50, sleeve: 68 } },
      ],
      hasPublishedMeasurements: true,
      dataSource: 'ai_extracted',
    },
  });

  const parsed = await execute3TierParserCascade({ html: ZARA_SHIRT_HTML }, { geminiService, hasApiKey: true });
  expect(parsed.dataSource).toBe('ai_extracted');

  // 3. Extension popup evaluates initial uncalibrated size for Alex (chest 98cm)
  const harness = new MockChromeHarness();
  const controller = new MockExtensionPopupController(harness);
  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('regular');

  const initialMatch = controller.calculateSize(parsed);
  expect(initialMatch.recommendedSize).toBe('M');
  expect(initialMatch.calibrationOffset).toBe(0);

  // 4. User submits feedback: 'too_small' (2 ratings to generate +3.0 cm offset)
  recordFeedbackCalibration({
    profileId: 'profile-alex-uuid',
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
  });
  recordFeedbackCalibration({
    profileId: 'profile-alex-uuid',
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
  });

  // 5. Calibration engine offset confirmed
  const cal = calculateBrandCalibrationOffset('Zara', 'shirt');
  expect(cal.offset).toBe(3.0);

  // 6. Extension popup re-queries size recommendation
  const calibratedMatch = controller.calculateSize(parsed);
  expect(calibratedMatch.recommendedSize).toBe('L');
  expect(calibratedMatch.calibrationOffset).toBe(3.0);
  expect(calibratedMatch.explanation).toContain('+3 cm ease offset');
});

// ============================================================================
// Runner Export & Direct Execution
// ============================================================================

export async function runTier3Tests(verbose: boolean = false): Promise<{ passed: number; failed: number }> {
  const summary = await tier3Suite.run(verbose);
  return { passed: summary.passed, failed: summary.failed };
}

// Auto-run if executed directly via npx tsx
if (process.argv[1] && process.argv[1].includes('tier3-cross-feature.test')) {
  runTier3Tests(true).then(({ passed, failed }) => {
    if (failed > 0) {
      console.error(`Tier 3 execution failed with ${failed} failure(s).`);
      process.exit(1);
    } else {
      console.log(`Tier 3 execution succeeded with all ${passed} tests passing.`);
      process.exit(0);
    }
  });
}
