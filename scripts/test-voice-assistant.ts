import fs from 'fs';
import path from 'path';

// Load .env
try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim();
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
} catch {}

import { UserProfile, GarmentProduct, MatchResult } from '../src/types';

// Mock user profile
const mockProfile: UserProfile = {
  id: 'user-test-1',
  name: 'Alex Rivera',
  gender: 'men',
  avatarColor: '#c5a880',
  defaultFitPreference: 'regular',
  createdAt: new Date().toISOString(),
  measurements: {
    height: 180,
    chest: 98,
    waist: 82,
    hip: 98,
    shoulder: 46,
    sleeve: 64,
    inseam: 81,
    unit: 'cm',
  },
};

// Mock product
const mockProduct: GarmentProduct = {
  id: 'prod-overshirt-1',
  url: 'https://velore.com/products/utility-overshirt',
  title: 'Utility Overshirt',
  brand: 'VÉLORÉ',
  garmentType: 'jacket',
  hasPublishedMeasurements: true,
  dataSource: 'ai_extracted',
  availableSizes: [
    { sizeLabel: 'S', measurements: { chest: 104, shoulder: 45, sleeve: 63, length: 72 } },
    { sizeLabel: 'M', measurements: { chest: 110, shoulder: 47, sleeve: 65, length: 74 } },
    { sizeLabel: 'L', measurements: { chest: 116, shoulder: 49, sleeve: 66, length: 76 } },
  ],
};

const mockResult: MatchResult = {
  garmentId: mockProduct.id,
  profileId: mockProfile.id,
  profileName: mockProfile.name,
  fitPreference: 'regular',
  recommendedSize: 'M',
  alternativeSize: 'L',
  confidence: 'High',
  confidenceReason: 'All key dimensions within target ease tolerance',
  explanation: 'Size M provides 12 cm ease over chest and 1 cm shoulder ease, ideal for overshirt layering.',
  fitScore: 94,
  easeBreakdown: [
    {
      dimension: 'chest',
      userValue: 98,
      garmentValue: 110,
      diff: 12,
      targetEaseRange: [10, 16],
      status: 'ideal',
      comment: 'Generous layering room',
    },
    {
      dimension: 'shoulder',
      userValue: 46,
      garmentValue: 47,
      diff: 1,
      targetEaseRange: [0, 3],
      status: 'ideal',
      comment: 'Tailored drape on shoulders',
    },
  ],
  allSizesComparison: [
    { sizeLabel: 'S', score: 72, fitStatus: 'Snug', measurements: { chest: 104 } },
    { sizeLabel: 'M', score: 94, fitStatus: 'Recommended', measurements: { chest: 110 } },
    { sizeLabel: 'L', score: 81, fitStatus: 'Relaxed', measurements: { chest: 116 } },
  ],
  calculatedAt: new Date().toISOString(),
};

async function testVoiceQueries() {
  console.log('--- Testing trialRoom.ai Voice Assistant Intelligence ---');

  const testQueries = [
    'Why is size M recommended for me?',
    'How will this fit my shoulders?',
    'Will this shrink after I wash it?',
    'Actually my chest is 104 centimeters now',
    'I prefer a looser relaxed fit',
    'Can I wear a heavy hoodie underneath this overshirt?',
  ];

  const { POST } = await import('../src/app/api/voice-assistant/route');

  for (const query of testQueries) {
    console.log(`\n========================================`);
    console.log(`Customer: "${query}"`);

    const req = new Request('http://localhost:3000/api/voice-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: query,
        profile: mockProfile,
        currentProduct: mockProduct,
        currentResult: mockResult,
        unit: 'cm',
        history: [],
      }),
    });

    const res = await POST(req as any);
    const data = await res.json();

    console.log(`Status: ${res.status}`);
    console.log(`Source: ${data.source}`);
    console.log(`Spoken Voice Output: "${data.spokenText}"`);
    if (data.actionType && data.actionType !== 'none') {
      console.log(`Action Detected: [${data.actionType}] ->`, data.measurements || data.fitPreference || data.actionDescription);
    }
  }

  console.log(`\n========================================`);
  console.log('Voice assistant verification complete.');
}

testVoiceQueries().catch(console.error);
