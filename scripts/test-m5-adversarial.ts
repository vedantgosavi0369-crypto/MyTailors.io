/**
 * Adversarial Test Suite for Milestone 5 (Voice Fit Assistant UI Integration)
 * Tests profile update edge cases, speech regex/parsing edge cases, matching engine resilience,
 * and DOM/CSS accessibility/responsiveness attributes.
 */

import { matchSize } from '../src/lib/matching-engine';
import { DEMO_GARMENT_PRODUCTS } from '../src/lib/constants';
import { UserProfile, FitPreference } from '../src/types';

// Mock base profile
const baseProfile: UserProfile = {
  id: 'test-profile-1',
  name: 'Empirical Tester',
  gender: 'unisex',
  avatarColor: 'from-blue-600 to-indigo-600',
  measurements: {
    height: 178,
    weight: 72,
    chest: 98,
    waist: 82,
    hip: 96,
    shoulder: 45,
    sleeve: 64,
    inseam: 80,
    unit: 'cm',
  },
  defaultFitPreference: 'regular',
  createdAt: new Date().toISOString(),
};

const demoShirt = DEMO_GARMENT_PRODUCTS[0]; // Zara Linen Shirt (top)
const demoJeans = DEMO_GARMENT_PRODUCTS[2]; // Levi's 501 (bottom)

console.log('=== TEST SUITE: M5 ADVERSARIAL STRESS TEST ===\n');

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passCount++;
  } else {
    console.error(`[FAIL] ${testName}${detail ? ` -> ${detail}` : ''}`);
    failCount++;
  }
}

// ---------------------------------------------------------------------------
// 1. PROFILE MEASUREMENT UPDATE EDGE CASES
// ---------------------------------------------------------------------------
console.log('--- 1. Profile Measurement Update Edge Cases ---');

// 1.1 Empty measurement update: {}
try {
  const updated: UserProfile = {
    ...baseProfile,
    measurements: { ...baseProfile.measurements, ...{} },
  };
  const res = matchSize(updated, demoShirt);
  assert(
    res.recommendedSize !== undefined && res.fitScore > 0,
    'Empty measurement update {} keeps existing measurements intact and produces valid match'
  );
} catch (e: any) {
  assert(false, 'Empty measurement update {} crashed', e.message);
}

// 1.2 Partial measurement update: only chest updated
try {
  const updated: UserProfile = {
    ...baseProfile,
    measurements: { ...baseProfile.measurements, chest: 104 },
  };
  const res = matchSize(updated, demoShirt);
  assert(
    res.recommendedSize !== undefined && updated.measurements.waist === 82,
    'Partial measurement update ({ chest: 104 }) preserves other dimensions and recalcs match'
  );
} catch (e: any) {
  assert(false, 'Partial measurement update crashed', e.message);
}

// 1.3 Zero / missing measurements
try {
  const zeroProfile: UserProfile = {
    ...baseProfile,
    measurements: {
      height: 0,
      chest: 0,
      waist: 0,
      hip: 0,
      shoulder: 0,
      sleeve: 0,
      inseam: 0,
      unit: 'cm',
    },
  };
  const res = matchSize(zeroProfile, demoShirt);
  assert(
    res !== null && res.confidence === 'Low',
    'Zero measurements profile returns Low confidence result without throwing exception'
  );
} catch (e: any) {
  assert(false, 'Zero measurements profile crashed matchSize', e.message);
}

// 1.4 Extreme measurement values (negative, huge, float)
try {
  const extremeProfile: UserProfile = {
    ...baseProfile,
    measurements: { ...baseProfile.measurements, chest: 250, waist: -5 },
  };
  const res = matchSize(extremeProfile, demoShirt);
  assert(
    res !== null && typeof res.fitScore === 'number',
    'Extreme measurements (chest: 250, waist: -5) handled gracefully'
  );
} catch (e: any) {
  assert(false, 'Extreme measurements crashed matchSize', e.message);
}

// 1.5 NaN or undefined measurement injection
try {
  const nanProfile: UserProfile = {
    ...baseProfile,
    measurements: { ...baseProfile.measurements, chest: NaN, waist: undefined as any },
  };
  const res = matchSize(nanProfile, demoShirt);
  assert(
    res !== null && !isNaN(res.fitScore),
    'NaN / undefined measurement injection returns valid fitScore without NaN propagation'
  );
} catch (e: any) {
  assert(false, 'NaN measurement crashed matchSize', e.message);
}

// 1.6 Edge case: Garment with empty availableSizes []
try {
  const emptyGarment = {
    id: 'empty-g',
    url: 'http://example.com',
    title: 'Empty Sized Garment',
    brand: 'TestBrand',
    garmentType: 'shirt' as const,
    availableSizes: [],
    hasPublishedMeasurements: false,
    dataSource: 'manual' as const,
  };
  const res = matchSize(baseProfile, emptyGarment);
  assert(res !== null && res.recommendedSize !== undefined, 'Empty availableSizes handled safely');
} catch (e: any) {
  assert(false, 'Empty availableSizes crashes matchSize', e.message);
}

// ---------------------------------------------------------------------------
// 2. FIT PREFERENCE TYPE ADVERSARIAL CASES
// ---------------------------------------------------------------------------
console.log('\n--- 2. Fit Preference Adversarial Cases ---');

// 2.1 Standard preferences
for (const pref of ['slim', 'regular', 'loose'] as FitPreference[]) {
  try {
    const res = matchSize(baseProfile, demoShirt, pref);
    assert(
      res.fitPreference === pref,
      `Standard preference '${pref}' sets result fitPreference correctly`
    );
  } catch (e: any) {
    assert(false, `Standard preference '${pref}' failed`, e.message);
  }
}

// 2.2 Unknown / invalid fit preference string (e.g. 'oversized', 'tight', 'custom', empty string)
const invalidPrefs = ['oversized', 'tight', 'custom', '', 'ultra-baggy', 'null'];
for (const badPref of invalidPrefs) {
  try {
    const badProfile: UserProfile = {
      ...baseProfile,
      defaultFitPreference: badPref as any,
    };
    const res = matchSize(badProfile, demoShirt, badPref as any);
    assert(
      res !== null && typeof res.fitScore === 'number' && !isNaN(res.fitScore),
      `Unknown fit preference '${badPref}' falls back safely without NaN or crash`
    );
  } catch (e: any) {
    assert(false, `Unknown fit preference '${badPref}' crashed matchSize`, e.message);
  }
}

// ---------------------------------------------------------------------------
// 3. VOICE SPEECH PARSER & REGEX BEHAVIOR
// ---------------------------------------------------------------------------
console.log('\n--- 3. Voice Speech Parsing & Regex Stress Testing ---');

// Test the parseNumberFromText logic from VoiceChatModal.tsx
function parseNumberFromText(text: string): number | null {
  const numWords: Record<string, number> = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  };
  const clean = text.toLowerCase().replace(/[-]/g, ' ');
  const match = clean.match(/(\d+(?:\.\d+)?)/);
  if (match) return parseFloat(match[1]);

  let total = 0;
  let current = 0;
  const tokens = clean.split(/\s+/);
  let found = false;
  for (const t of tokens) {
    if (t === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      found = true;
    } else if (numWords[t] !== undefined) {
      current += numWords[t];
      found = true;
    } else if (t === 'and') {
      continue;
    } else if (found) {
      total += current;
      current = 0;
    }
  }
  total += current;
  return found ? total : null;
}

assert(parseNumberFromText('98') === 98, 'Parses numeric integer "98"');
assert(parseNumberFromText('102.5') === 102.5, 'Parses numeric float "102.5"');
assert(parseNumberFromText('ninety eight') === 98, 'Parses word number "ninety eight"');
assert(parseNumberFromText('one hundred') === 100, 'Parses word number "one hundred"');

// 3.1 Edge case: Zero measurement in guided flow
const zeroVal = parseNumberFromText('0');
assert(zeroVal === 0, 'parseNumberFromText returns 0 for "0"');
// Note in VoiceChatModal: `if (parsedVal !== null)` correctly handles 0
const isTreatedAsValidInVoiceModal = zeroVal !== null;
console.log(`[OBSERVATION] In VoiceChatModal, 'if (parsedVal !== null)' for 0 is: ${isTreatedAsValidInVoiceModal} (safely accepted)`);

// 3.2 Bug investigation: `isInch` detection heuristic in VoiceChatModal
function checkIsInch(userText: string, parsedVal: number, unit: string = 'cm'): boolean {
  const lower = userText.toLowerCase();
  const isExplicitCm = /\b(?:cm|centimeters?|centimetres?)\b/i.test(lower);
  const isExplicitInch = /\b(?:inches?|in\b(?!\s+(?:total|all|my|the|fact|length|waist|chest|hip|inseam)))/i.test(lower);

  if (isExplicitCm) return false;
  if (isExplicitInch) return true;
  if (unit === 'in') return true;
  if (parsedVal < 45 && !isExplicitCm && unit !== 'cm') return true;
  return false;
}

// Scenario A: User says "98 in cm" or "My chest is 98 in total"
const sentenceWithPrepositionIn = 'My chest is 98 in total';
const triggeredFalseInch = checkIsInch(sentenceWithPrepositionIn, 98);
assert(
  !triggeredFalseInch,
  'Sentence with preposition "in" ("My chest is 98 in total") should NOT trigger inch conversion',
  `Triggered false positive inch conversion: 98 -> ${(98 * 2.54).toFixed(1)} cm!`
);

// Scenario B: User says "38 cm" (e.g. for neck or waist or child)
const sentenceWithSmallCm = '38 cm';
const triggeredSmallCm = checkIsInch(sentenceWithSmallCm, 38);
assert(
  !triggeredSmallCm,
  'Metric value under 45 cm ("38 cm") should NOT be converted as inches when unit is explicitly cm',
  `Triggered false positive inch conversion: 38 cm -> ${(38 * 2.54).toFixed(1)} cm!`
);

// 3.3 Direct measurement regex in VoiceChatModal
function matchDirectMeasurements(userText: string) {
  const lower = userText.toLowerCase();
  const chestMatch = lower.match(/(?:chest|bust).*?(\d+(?:\.\d+)?)/);
  const waistMatch = lower.match(/waist.*?(\d+(?:\.\d+)?)/);
  const hipMatch = lower.match(/(?:hip|hips).*?(\d+(?:\.\d+)?)/);
  const heightMatch = lower.match(/height.*?(\d+(?:\.\d+)?)/);
  const shoulderMatch = lower.match(/(?:shoulder|shoulders).*?(\d+(?:\.\d+)?)/);
  const inseamMatch = lower.match(/inseam.*?(\d+(?:\.\d+)?)/);

  return {
    chest: chestMatch ? parseFloat(chestMatch[1]) : null,
    waist: waistMatch ? parseFloat(waistMatch[1]) : null,
    hip: hipMatch ? parseFloat(hipMatch[1]) : null,
    height: heightMatch ? parseFloat(heightMatch[1]) : null,
    shoulder: shoulderMatch ? parseFloat(shoulderMatch[1]) : null,
    inseam: inseamMatch ? parseFloat(inseamMatch[1]) : null,
  };
}

// Float truncation test: "My chest is 98.5 cm"
const floatTest = matchDirectMeasurements('My chest is 98.5 cm');
assert(
  floatTest.chest === 98.5,
  'Direct measurement regex captures decimal float "98.5"',
  `Captured integer only: ${floatTest.chest} (dropped .5 decimal due to (\\d+) regex)`
);

// Unsupported dimensions test: "My shoulder is 46 cm and inseam is 82 cm"
const unsupportedDirect = matchDirectMeasurements('My shoulder is 46 cm and inseam is 82 cm');
assert(
  unsupportedDirect.shoulder === 46 && unsupportedDirect.inseam === 82,
  'Direct speech regex supports shoulder and inseam',
  `Shoulder and Inseam not captured in direct speech update`
);

// ---------------------------------------------------------------------------
// 4. FLOATING ACTION BUTTON ACCESSIBILITY & ATTRIBUTES AUDIT
// ---------------------------------------------------------------------------
console.log('\n--- 4. FAB & Modal Accessibility Audit ---');

import * as fs from 'fs';
import * as path from 'path';

const pageSource = fs.readFileSync(path.join(process.cwd(), 'src/app/page.tsx'), 'utf8');
const headerSource = fs.readFileSync(path.join(process.cwd(), 'src/components/Header.tsx'), 'utf8');
const voiceModalSource = fs.readFileSync(path.join(process.cwd(), 'src/components/VoiceChatModal.tsx'), 'utf8');

// Check FAB attributes
assert(
  pageSource.includes('aria-label="Open Voice Fit Assistant"'),
  'FAB button has descriptive aria-label'
);
assert(
  pageSource.includes('title="Talk with Voice Fit Assistant"'),
  'FAB button has descriptive title'
);
assert(
  pageSource.includes('fixed bottom-6 right-6 z-30'),
  'FAB button is positioned fixed bottom-6 right-6 with z-30'
);
assert(
  pageSource.includes('hidden sm:inline'),
  'FAB button label is responsive (collapses to icon on mobile)'
);

// Check if FAB has explicit type="button"
const fabHasTypeButton = /<button[^>]*onClick=\{?\(\)\s*=>\s*setIsVoiceModalOpen\(true\)\}?[^>]*type="button"/.test(pageSource) ||
  /<button[^>]*type="button"[^>]*onClick=\{?\(\)\s*=>\s*setIsVoiceModalOpen\(true\)\}?/.test(pageSource);
assert(
  fabHasTypeButton,
  'FAB button has explicit type="button" attribute',
  'FAB button is missing explicit type="button" (defaults to type="submit")'
);

// Check Header Voice Assistant trigger button
assert(
  headerSource.includes('onOpenVoiceAssistant &&'),
  'Header renders Voice Assistant button conditionally'
);
const headerHasAriaLabel = /<button[^>]*onClick=\{onOpenVoiceAssistant\}[^>]*aria-label=/.test(headerSource);
assert(
  headerHasAriaLabel,
  'Header Voice Assistant button has aria-label for mobile view when text is hidden',
  'Header Voice Assistant button lacks aria-label (text is hidden sm:inline on mobile)'
);

// Check VoiceChatModal dialog accessibility
assert(
  voiceModalSource.includes('role="dialog"'),
  'VoiceChatModal has role="dialog"',
  'VoiceChatModal missing role="dialog"'
);
assert(
  voiceModalSource.includes('aria-modal="true"'),
  'VoiceChatModal has aria-modal="true"',
  'VoiceChatModal missing aria-modal="true"'
);
const modalMicHasAria = /<button[^>]*onClick=\{toggleListening\}[^>]*aria-label=/.test(voiceModalSource);
assert(
  modalMicHasAria,
  'VoiceChatModal central mic toggle button has aria-label',
  'VoiceChatModal central mic button is completely unlabeled for screen readers'
);
const modalCloseHasAria = /<button[^>]*onClick=\{[^}]*onClose\(\)[^}]*\}[^>]*aria-label=/.test(voiceModalSource);
assert(
  modalCloseHasAria,
  'VoiceChatModal close button has aria-label',
  'VoiceChatModal close button has no aria-label'
);
const modalHasEscapeHandler = voiceModalSource.includes("'Escape'") || voiceModalSource.includes('"Escape"');
assert(
  modalHasEscapeHandler,
  'VoiceChatModal handles Escape key to dismiss',
  'VoiceChatModal has no Escape key listener'
);

console.log(`\n=== ADVERSARIAL TEST SUMMARY ===`);
console.log(`Total Passed: ${passCount}`);
console.log(`Total Failed / Findings: ${failCount}`);
