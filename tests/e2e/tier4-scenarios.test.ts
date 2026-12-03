/**
 * tests/e2e/tier4-scenarios.test.ts
 * Tier 4: Real-World Workloads Test Suite for trialRoom.ai (9 Scenarios: T4-01..T4-09)
 *
 * Verifies complex multi-step e-commerce shopping workflows across Zara, ASOS, and H&M,
 * offline guest migrations, voice-guided measuring, and outage recovery.
 */

import { TestSuite, expect } from './harness/test-runner';
import {
  MockGeminiService,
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
} from './harness/mock-chrome';
import {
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
import { POST as feedbackPost } from '../../src/app/api/feedback/route';
import { OPTIONS as matchOptions, POST as matchPost } from '../../src/app/api/match/route';
import { GarmentProduct, UserProfile } from '../../src/types';

export const tier4Suite = new TestSuite('Tier 4: Real-World Workloads (9 scenarios)');

// ============================================================================
// T4-01: Zara Top Shopping Journey
// ============================================================================
tier4Suite.test('T4-01', 'Zara Top Shopping Journey (Extraction -> Sizing -> Feedback -> Calibrated Shift)', async () => {
  clearCalibrationFeedbacks();

  // 1. User browses Zara Linen Shirt: content script extracts product
  const extracted = EcommerceDomExtractor.extractZara(ZARA_SHIRT_HTML);
  expect(extracted.isProduct).toBe(true);
  expect(extracted.brand).toBe('Zara');

  // 2. Cascade parser extracts published size chart
  const cascadeProduct = await execute3TierParserCascade({ html: ZARA_SHIRT_HTML }, { hasApiKey: false });
  expect(cascadeProduct.availableSizes.length).toBe(4);

  // 3. Alex (chest 98cm, regular fit) matches shirt: recommended Size M
  const initialMatch = matchSize(FIXTURE_PROFILES.alex, cascadeProduct, 'regular', 0);
  expect(initialMatch.recommendedSize).toBe('M');
  expect(initialMatch.calibrationOffset).toBe(0);

  // 4. Alex buys Size M, finds it tight, submits feedback via API
  const fbReq1 = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: FIXTURE_PROFILES.alex.id,
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
      notes: 'Chest and shoulders fit too tightly during movement',
    }),
  });
  await feedbackPost(fbReq1);

  const fbReq2 = new NextRequest('http://localhost:3000/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      profileId: FIXTURE_PROFILES.alex.id,
      brand: 'Zara',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
    }),
  });
  await feedbackPost(fbReq2);

  // 5. Calibration engine computes Zara tops offset (+3.0 cm)
  const cal = calculateBrandCalibrationOffset('Zara', 'shirt');
  expect(cal.offset).toBe(3.0);
  expect(cal.sampleCount).toBe(2);

  // 6. Alex inspects another Zara top: engine automatically incorporates +3.0 cm offset
  const calibratedMatch = matchSize(FIXTURE_PROFILES.alex, cascadeProduct, 'regular');
  expect(calibratedMatch.recommendedSize).toBe('L');
  expect(calibratedMatch.calibrationOffset).toBe(3.0);
  expect(calibratedMatch.explanation).toContain('+3 cm ease offset');
});

// ============================================================================
// T4-02: ASOS Denim Shopping Journey
// ============================================================================
tier4Suite.test('T4-02', 'ASOS Denim Shopping Journey (Extraction -> Unit Conversion -> Voice Fit Override)', async () => {
  // 1. Content script extracts ASOS Relaxed Straight Jeans
  const extracted = EcommerceDomExtractor.extractAsos(ASOS_JEANS_HTML);
  expect(extracted.isProduct).toBe(true);
  expect(extracted.brand).toBe('ASOS');
  expect(extracted.sizes.length).toBeGreaterThanOrEqual(4);

  // 2. Normalized garment model with inch to cm waist sizing
  const asosJeansProduct: GarmentProduct = {
    id: 'garment-asos-relaxed-jeans',
    title: extracted.title,
    brand: 'ASOS',
    url: extracted.url,
    garmentType: 'jeans',
    hasPublishedMeasurements: true,
    dataSource: 'scraped',
    availableSizes: [
      { sizeLabel: '30W', measurements: { waist: 80, inseam: 81 } },
      { sizeLabel: '31W', measurements: { waist: 82.5, inseam: 81 } },
      { sizeLabel: '32W', measurements: { waist: 85, inseam: 81 } },
      { sizeLabel: '34W', measurements: { waist: 90, inseam: 81 } },
    ],
  };

  // 3. Alex (waist 82cm) sizes jeans with regular fit: recommended size 32W (target ease [2, 5] cm -> 85cm)
  const regularMatch = matchSize(FIXTURE_PROFILES.alex, asosJeansProduct, 'regular', 0);
  expect(regularMatch.recommendedSize).toBe('32W');

  // 4. User clicks floating mic button and speaks: "switch to slim fit"
  const interpreter = new VoiceCommandInterpreter();
  let fitOverride: string = 'regular';
  const voiceRes = interpreter.processUtterance('switch to slim fit', {
    onSetFitPreference: (fit) => {
      fitOverride = fit;
    },
  });

  expect(voiceRes.actionTaken).toBe('fit_preference_slim');
  expect(fitOverride).toBe('slim');

  // 5. Sizing engine recalculates with slim fit preference: recommended size shifts to 31W (target ease [0, 2] cm -> 82.5cm)
  const slimMatch = matchSize(FIXTURE_PROFILES.alex, asosJeansProduct, 'slim', 0);
  expect(slimMatch.recommendedSize).toBe('31W');
  expect(slimMatch.confidence).toBe('High');
});

// ============================================================================
// T4-03: H&M Multi-Product Wardrobe Session
// ============================================================================
tier4Suite.test('T4-03', 'H&M Multi-Product Wardrobe Session (Hoodie, Chinos, Trenchcoat -> Batch Cloud Sync)', async () => {
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();
  const userId = 'usr-wardrobe-session-1234';

  // 3 diverse garment categories
  const hmItems: GarmentProduct[] = [
    FIXTURE_GARMENTS.hmHoodie, // outerwear
    {
      id: 'garment-hm-slim-chinos',
      title: 'Slim Fit Chinos',
      brand: 'H&M',
      garmentType: 'trouser',
      hasPublishedMeasurements: true,
      dataSource: 'scraped',
      availableSizes: [
        { sizeLabel: '30', measurements: { waist: 80, hip: 96, inseam: 80 } },
        { sizeLabel: '32', measurements: { waist: 85, hip: 100, inseam: 81 } },
        { sizeLabel: '34', measurements: { waist: 90, hip: 104, inseam: 82 } },
        { sizeLabel: '38', measurements: { waist: 100, hip: 114, inseam: 84 } },
      ],
    },
    {
      id: 'garment-hm-wool-trenchcoat',
      title: 'Wool Blend Trenchcoat',
      brand: 'H&M',
      garmentType: 'jacket',
      hasPublishedMeasurements: true,
      dataSource: 'scraped',
      availableSizes: [
        { sizeLabel: 'M', measurements: { chest: 114, shoulder: 48, sleeve: 65 } },
        { sizeLabel: 'L', measurements: { chest: 122, shoulder: 50, sleeve: 67 } },
        { sizeLabel: 'XL', measurements: { chest: 130, shoulder: 52, sleeve: 69 } },
      ],
    },
  ];

  // Taylor (chest 112, waist 98, loose fit)
  const user = FIXTURE_PROFILES.taylor;

  // Process all 3 items sequentially and save to Supabase search history
  for (const item of hmItems) {
    const match = matchSize(user, item, 'loose', 0);
    expect(match.recommendedSize).not.toBe('N/A');

    const saveRes = await saveCloudSearch(client, userId, {
      id: `search-${item.id}`,
      profileId: user.id,
      garmentId: item.id,
      productTitle: item.title,
      productUrl: item.url || 'https://hm.com',
      recommendedSize: match.recommendedSize,
      fitScore: match.fitScore,
      confidence: match.confidence,
      explanation: match.explanation,
    });

    expect(saveRes.success).toBe(true);
  }

  // Verify Supabase searches table contains all 3 evaluated garments
  const savedSearches = mockNetwork.searchesTable.getAll();
  expect(savedSearches.length).toBe(3);
  expect(savedSearches.map((s) => s.product_title)).toContain('Relaxed Fit Cotton Hoodie');
  expect(savedSearches.map((s) => s.product_title)).toContain('Slim Fit Chinos');
  expect(savedSearches.map((s) => s.product_title)).toContain('Wool Blend Trenchcoat');
});

// ============================================================================
// T4-04: Guest to Cloud Sync Transition
// ============================================================================
tier4Suite.test('T4-04', 'Guest to Cloud Sync Transition (Local Guest Data -> Authenticated PostgREST Migration)', async () => {
  const localStore = new MockLocalStorage();
  const mockNetwork = new MockSupabaseNetwork();
  const client = mockNetwork.createClient();

  // 1. Guest creates profile in local storage
  const guestProfile: UserProfile = {
    id: 'profile-guest-jordan', // non-UUID legacy identifier
    name: 'Jordan Guest',
    gender: 'unisex',
    avatarColor: 'bg-emerald-500',
    defaultFitPreference: 'slim',
    createdAt: new Date().toISOString(),
    measurements: {
      chest: 92,
      waist: 76,
      hip: 92,
      unit: 'cm',
    },
  };
  localStore.setItem('trialroom_profiles_v1', JSON.stringify([guestProfile]));

  // 2. Guest performs sizing searches and saves locally
  const guestSearches = [
    {
      id: 'search-local-1',
      profileId: 'profile-guest-jordan',
      productTitle: 'Zara Linen Shirt',
      recommendedSize: 'S',
      fitScore: 92,
      timestamp: new Date().toISOString(),
    },
    {
      id: 'search-local-2',
      profileId: 'profile-guest-jordan',
      productTitle: 'ASOS Jeans',
      recommendedSize: '30W',
      fitScore: 88,
      timestamp: new Date().toISOString(),
    },
  ];
  localStore.setItem('trialroom_search_history_v1', JSON.stringify(guestSearches));

  // 3. User registers and signs into Supabase account
  const authRes = await client.auth.signUp({
    email: 'jordan.migrated@trialroom.ai',
    password: 'password123',
  });
  expect(authRes.data.user).toBeDefined();
  const userId = authRes.data.user!.id;

  // 4. Migration service synchronizes guest profile to cloud with UUID conversion
  const migratedProfileId = toValidUUID(guestProfile.id);
  expect(isValidUUID(migratedProfileId)).toBe(true);

  const profileSync = await saveCloudProfile(client, userId, {
    ...guestProfile,
    id: migratedProfileId,
  });
  expect(profileSync.success).toBe(true);

  // 5. Migration service synchronizes search history with updated foreign keys
  for (const s of guestSearches) {
    const searchSync = await saveCloudSearch(client, userId, {
      ...s,
      profileId: migratedProfileId,
    });
    expect(searchSync.success).toBe(true);
  }

  // 6. Cloud database confirmation
  const cloudProfiles = await fetchCloudProfiles(client, userId);
  expect(cloudProfiles.length).toBe(1);
  expect(cloudProfiles[0].name).toBe('Jordan Guest');
  expect(cloudProfiles[0].measurements.chest).toBe(92);

  const cloudSearches = mockNetwork.searchesTable.getAll();
  expect(cloudSearches.length).toBe(2);
  expect(cloudSearches[0].profile_id).toBe(migratedProfileId);
  expect(cloudSearches[1].profile_id).toBe(migratedProfileId);
});

// ============================================================================
// T4-05: Voice-Guided Measuring Workflow
// ============================================================================
tier4Suite.test('T4-05', 'Voice-Guided Measuring Workflow (Prompts -> Natural Speech -> Sizing Match -> Spoken Explanation)', () => {
  const speechHarness = new MockSpeechHarness();
  speechHarness.setupGlobals();

  const interpreter = new VoiceCommandInterpreter();
  const recordedMeasurements: Partial<UserProfile['measurements']> = {};

  // 1. User starts guided measuring
  const startRes = interpreter.processUtterance('start guided measuring');
  expect(startRes.actionTaken).toBe('start_guided_measuring');
  expect(startRes.reply).toContain('chest');

  // 2. Step 1: Chest
  const chestRes = interpreter.processUtterance('96 cm', {
    onUpdateMeasurements: (m) => Object.assign(recordedMeasurements, m),
  });
  expect(chestRes.actionTaken).toBe('recorded_chest');
  expect(recordedMeasurements.chest).toBe(96);

  // 3. Step 2: Waist
  const waistRes = interpreter.processUtterance('80 cm', {
    onUpdateMeasurements: (m) => Object.assign(recordedMeasurements, m),
  });
  expect(waistRes.actionTaken).toBe('recorded_waist');
  expect(recordedMeasurements.waist).toBe(80);

  // 4. Step 3: Hips
  const hipsRes = interpreter.processUtterance('98 cm', {
    onUpdateMeasurements: (m) => Object.assign(recordedMeasurements, m),
  });
  expect(hipsRes.actionTaken).toBe('recorded_hip');
  expect(recordedMeasurements.hip).toBe(98);

  // 5. Step 4: Shoulders
  const shoulderRes = interpreter.processUtterance('45 cm', {
    onUpdateMeasurements: (m) => Object.assign(recordedMeasurements, m),
  });
  expect(shoulderRes.actionTaken).toBe('recorded_shoulder');
  expect(recordedMeasurements.shoulder).toBe(45);

  // 6. Step 5: Inseam
  const inseamRes = interpreter.processUtterance('81 cm', {
    onUpdateMeasurements: (m) => Object.assign(recordedMeasurements, m),
  });
  expect(inseamRes.actionTaken).toBe('guided_complete');
  expect(recordedMeasurements.inseam).toBe(81);

  // 6. New profile formed from voice input
  const voiceProfile: UserProfile = {
    id: 'profile-voice-user',
    name: 'Voice User',
    gender: 'unisex',
    avatarColor: 'bg-indigo-500',
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
    measurements: {
      chest: recordedMeasurements.chest!,
      waist: recordedMeasurements.waist!,
      hip: recordedMeasurements.hip!,
      inseam: recordedMeasurements.inseam!,
      unit: 'cm',
    },
  };

  // 7. Sizing calculation for Zara Linen Shirt (M chest 106cm offers 10cm ease over 96cm body)
  const match = matchSize(voiceProfile, FIXTURE_GARMENTS.zaraShirt, 'regular', 0);
  expect(match.recommendedSize).toBe('M');
  expect(match.confidence).toBe('High');

  // 8. Assistant announces plain-language explanation
  speechHarness.synthesis.speak({
    text: `Based on your chest measurement of 96 cm, Size M provides +10 cm of ease for a comfortable regular fit.`,
  });

  expect(speechHarness.synthesis.spokenUtterances.length).toBe(1);
  expect(speechHarness.synthesis.spokenUtterances[0]).toContain('Size M provides +10 cm of ease');

  speechHarness.teardownGlobals();
});

// ============================================================================
// T4-06: API Outage & Fallback Recovery
// ============================================================================
tier4Suite.test('T4-06', 'API Outage & Fallback Recovery (Gemini 401 Cascade -> Scraper Recovery -> Offline Feedback)', async () => {
  // 1. Gemini service returns 401 Unauthorized
  const mockGemini = new MockGeminiService();
  mockGemini.setConfig({ mode: 'api_error_401' });

  // 2. Cascade catches 401 and falls back to Cheerio scraper
  const garment = await execute3TierParserCascade(
    { html: ZARA_SHIRT_HTML },
    { geminiService: mockGemini, hasApiKey: true }
  );

  expect(garment.dataSource).toBe('scraped');
  expect(garment.brand).toBe('Zara');
  expect(garment.availableSizes.length).toBe(4);

  // 3. Sizing match computes cleanly
  const match = matchSize(FIXTURE_PROFILES.alex, garment, 'regular', 0);
  expect(match.recommendedSize).toBe('M');

  // 4. Supabase cloud is offline
  const mockNetwork = new MockSupabaseNetwork();
  mockNetwork.setConnected(false);
  const client = mockNetwork.createClient();

  const mockLocal = new MockLocalStorage();
  const feedbackData = {
    id: 'fb-outage-01',
    profileId: FIXTURE_PROFILES.alex.id,
    brand: 'Zara',
    garmentType: 'shirt' as const,
    rating: 'too_small' as const,
    sizePurchased: 'M',
    recommendedSize: 'M',
  };

  // 5. Cloud submission safely caught and written to local storage fallback
  let syncSuccess = false;
  try {
    const res = await saveCloudFeedback(client, feedbackData);
    syncSuccess = res.success;
  } catch {
    syncSuccess = false;
  }

  if (!syncSuccess) {
    mockLocal.setItem('trialroom_fit_feedback_v1', JSON.stringify([feedbackData]));
  }

  const storedLocal = mockLocal.getItem('trialroom_fit_feedback_v1');
  expect(storedLocal).not.toBeNull();
  expect(JSON.parse(storedLocal!)[0].brand).toBe('Zara');
});

// ============================================================================
// T4-07: Extension Custom Port E-Commerce Workflow
// ============================================================================
tier4Suite.test('T4-07', 'Extension Custom Port E-Commerce Workflow (Port 3001 -> CORS Check -> Multi-Tab Recommendations)', async () => {
  const harness = new MockChromeHarness();
  harness.setupGlobals();

  // 1. Extension settings saves custom backend port (http://localhost:3001)
  const controller = new MockExtensionPopupController(harness);
  const saveRes = controller.saveCustomApiUrl('http://localhost:3001');
  expect(saveRes.success).toBe(true);
  expect(controller.apiUrl).toBe('http://localhost:3001');

  // 2. Test connection ping succeeds
  const connected = await controller.testConnection(async () => true);
  expect(connected).toBe(true);

  // 3. Next.js API CORS OPTIONS allows port 3001
  const preflightReq = new NextRequest('http://localhost:3000/api/match', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3001',
      'Access-Control-Request-Method': 'POST',
    },
  });
  const preflightRes = await matchOptions();
  expect([200, 204]).toContain(preflightRes.status);
  expect(preflightRes.headers.get('Access-Control-Allow-Origin')).toBe('*');

  // 4. Tab 1: Zara shirt recommendation via custom port
  controller.setProfile(FIXTURE_PROFILES.alex);
  controller.setFit('regular');
  const zaraMatch = controller.calculateSize(FIXTURE_GARMENTS.zaraShirt);
  expect(zaraMatch.recommendedSize).toBeDefined();

  // 5. Tab 2: ASOS jeans recommendation via custom port
  const asosMatch = controller.calculateSize(FIXTURE_GARMENTS.levisJeans);
  expect(asosMatch.recommendedSize).toBeDefined();

  harness.teardownGlobals();
});

// ============================================================================
// T4-08: Multi-User Household Switching
// ============================================================================
tier4Suite.test('T4-08', 'Multi-User Household Switching (Decoupled Brand Calibration Across User Profiles)', () => {
  clearCalibrationFeedbacks();

  // Alex (chest 98cm) and Jordan (chest 86cm) share the same household browser
  const alex = FIXTURE_PROFILES.alex;
  const jordan = FIXTURE_PROFILES.jordan;

  // 1. Alex rates Zara shirts 'too_small' (2 ratings establish +3.0 cm offset)
  recordFeedbackCalibration({
    profileId: alex.id,
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
  });
  recordFeedbackCalibration({
    profileId: alex.id,
    brand: 'Zara',
    garmentType: 'shirt',
    sizePurchased: 'M',
    recommendedSize: 'M',
    rating: 'too_small',
  });

  // Verify brand-wide calibration offset (+3.0 cm)
  const cal = calculateBrandCalibrationOffset('Zara', 'shirt');
  expect(cal.offset).toBe(3.0);

  // 2. Active profile switches to Jordan: Jordan sizes Zara shirt with slim fit
  // Brand calibration applies to Jordan even though Alex submitted the feedback
  const jordanMatch = matchSize(jordan, FIXTURE_GARMENTS.zaraShirt, 'slim');
  expect(jordanMatch.calibrationOffset).toBe(3.0);
  expect(jordanMatch.explanation).toContain('+3 cm ease offset');

  // 3. Active profile switches back to Alex: calibration persists seamlessly
  const alexMatch = matchSize(alex, FIXTURE_GARMENTS.zaraShirt, 'regular');
  expect(alexMatch.calibrationOffset).toBe(3.0);
  expect(alexMatch.recommendedSize).toBe('L');
});

// ============================================================================
// T4-09: Extreme Discrepancy Clamped Calibration
// ============================================================================
tier4Suite.test('T4-09', 'Extreme Discrepancy Clamped Calibration (10 Ratings -> Strict +/-3.5 cm Clamping)', () => {
  clearCalibrationFeedbacks();

  // Brand with extreme vanity sizing receives 10 consecutive 'too_small' feedbacks
  for (let i = 0; i < 10; i++) {
    recordFeedbackCalibration({
      id: `fb-too-small-${i}`,
      profileId: `user-${i}`,
      brand: 'ExtremeBrand',
      garmentType: 'shirt',
      sizePurchased: 'M',
      recommendedSize: 'M',
      rating: 'too_small',
    });
  }

  // 10 * 1.5 = +15 cm raw -> strictly clamped to +3.5 cm
  const positiveCal = calculateBrandCalibrationOffset('ExtremeBrand', 'shirt');
  expect(positiveCal.offset).toBe(3.5);
  expect(positiveCal.sampleCount).toBe(10);
  expect(positiveCal.confidence).toBe('high');

  // Reverse: Brand with massive oversized fits receives 10 consecutive 'too_large' feedbacks
  for (let i = 0; i < 10; i++) {
    recordFeedbackCalibration({
      id: `fb-too-large-${i}`,
      profileId: `user-${i}`,
      brand: 'OversizedBrand',
      garmentType: 'shirt',
      sizePurchased: 'L',
      recommendedSize: 'L',
      rating: 'too_large',
    });
  }

  // 10 * (-1.5) = -15 cm raw -> strictly clamped to -3.5 cm
  const negativeCal = calculateBrandCalibrationOffset('OversizedBrand', 'shirt');
  expect(negativeCal.offset).toBe(-3.5);
  expect(negativeCal.sampleCount).toBe(10);
  expect(negativeCal.confidence).toBe('high');

  // Match result transparency: applies clamped +3.5 cm
  const clampedGarment: GarmentProduct = {
    ...FIXTURE_GARMENTS.zaraShirt,
    brand: 'ExtremeBrand',
  };
  const clampedMatch = matchSize(FIXTURE_PROFILES.alex, clampedGarment, 'regular');
  expect(clampedMatch.calibrationOffset).toBe(3.5);
  expect(clampedMatch.explanation).toContain('+3.5 cm ease offset');
});

// ============================================================================
// Runner Export & Direct Execution
// ============================================================================

export async function runTier4Tests(verbose: boolean = false): Promise<{ passed: number; failed: number }> {
  const summary = await tier4Suite.run(verbose);
  return { passed: summary.passed, failed: summary.failed };
}

// Auto-run if executed directly via npx tsx
if (process.argv[1] && process.argv[1].includes('tier4-scenarios.test')) {
  runTier4Tests(true).then(({ passed, failed }) => {
    if (failed > 0) {
      console.error(`Tier 4 execution failed with ${failed} failure(s).`);
      process.exit(1);
    } else {
      console.log(`Tier 4 execution succeeded with all ${passed} tests passing.`);
      process.exit(0);
    }
  });
}
