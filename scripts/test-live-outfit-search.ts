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

import { scrapeLiveOutfitProducts } from '../src/lib/live-scraper';
import { convertOutfitToGarmentProduct } from '../src/lib/outfit-catalog';
import { matchSize } from '../src/lib/matching-engine';
import { UserProfile } from '../src/types';

const testProfile: UserProfile = {
  id: 'test-user',
  name: 'Sophia Laurent',
  gender: 'women',
  avatarColor: '#c5a880',
  defaultFitPreference: 'regular',
  createdAt: new Date().toISOString(),
  measurements: {
    height: 172,
    chest: 92,
    waist: 72,
    hip: 96,
    shoulder: 41,
    sleeve: 60,
    inseam: 78,
    unit: 'cm',
  },
};

async function runLiveScraperVerification() {
  console.log('========================================================');
  console.log('🧪 VERIFYING LIVE MULTI-PAGE RUNTIME OUTFIT SCRAPING');
  console.log('========================================================\n');

  // 1. Direct Multi-Page Live Scraper Test
  console.log('Step 1: Testing scrapeLiveOutfitProducts with "linen shirt"...');
  const liveResult = await scrapeLiveOutfitProducts('linen shirt', { timeoutMs: 6000 });
  console.log(`  -> Pages Scraped: ${liveResult.pagesScraped}`);
  console.log(`  -> Live Products Found: ${liveResult.products.length}`);
  console.log(`  -> Retailer Sources: ${liveResult.sources.slice(0, 5).join(', ')}`);

  if (liveResult.products.length === 0) {
    throw new Error('Expected at least 1 live scraped product, got 0');
  }

  const sample = liveResult.products[0];
  console.log('\n  Sample Live-Scraped Garment:');
  console.log(`  - Title: ${sample.title}`);
  console.log(`  - Brand: ${sample.brand}`);
  console.log(`  - Store URL: ${sample.productUrl}`);
  console.log(`  - Price: $${sample.price.amount} ${sample.price.currency}`);
  console.log(`  - Sizes: ${sample.availableSizes.join(', ')}`);

  // 2. Test "Try Fit" Sizing Engine Bridge with Live-Scraped Garment
  console.log('\nStep 2: Testing "Try Fit" conversion & sizing recommendation for live item...');
  const garment = convertOutfitToGarmentProduct(sample);
  const match = matchSize(testProfile, garment, 'regular');

  console.log(`  -> Recommended Size: ${match.recommendedSize}`);
  console.log(`  -> Fit Score: ${match.fitScore}%`);
  console.log(`  -> Confidence: ${match.confidence}`);
  console.log(`  -> Tailor Explanation: ${match.explanation.slice(0, 120)}...`);

  // 3. Test API Route /api/outfit-search with Live Scrape Enabled
  console.log('\nStep 3: Testing /api/outfit-search route with runtime live scraping...');
  const { POST } = await import('../src/app/api/outfit-search/route');

  const req = new Request('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'silk evening dress',
      sourceSite: 'all',
      category: 'dress',
      sortBy: 'relevance',
      live: true,
    }),
  });

  const apiRes = await POST(req as any);
  const apiData = await apiRes.json();

  console.log(`  -> API Status: ${apiRes.status}`);
  console.log(`  -> Total Results: ${apiData.totalResults}`);
  console.log(`  -> isLiveScraped flag: ${apiData.isLiveScraped}`);
  console.log(`  -> Pages Scraped: ${apiData.pagesScraped}`);
  console.log(`  -> Top 2 Titles in Response:`);
  apiData.results.slice(0, 2).forEach((r: any, idx: number) => {
    console.log(`     ${idx + 1}. [${r.sourceSite}] ${r.title} ($${r.price.amount}) ${r.isLiveScraped ? '⚡ LIVE' : '📦'}`);
  });

  console.log('\n========================================================');
  console.log('✅ LIVE MULTI-PAGE RUNTIME SCRAPING VERIFIED SUCCESSFULLY!');
  console.log('========================================================\n');
}

runLiveScraperVerification().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
