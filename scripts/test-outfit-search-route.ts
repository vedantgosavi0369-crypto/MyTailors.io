import { GET, POST, OPTIONS } from '../src/app/api/outfit-search/route';
import { NextRequest } from 'next/server';

async function runRouteTests() {
  console.log('--- TESTING /api/outfit-search ROUTE ---');

  // 1. OPTIONS preflight
  const optRes = await OPTIONS();
  console.log(`[Test 1] OPTIONS preflight status: ${optRes.status}`);
  if (optRes.status !== 204) {
    throw new Error(`Expected status 204, got ${optRes.status}`);
  }

  // 2. GET search query "linen"
  const getReq = new NextRequest('http://localhost:3000/api/outfit-search?q=linen&source=Zara');
  const getRes = await GET(getReq);
  console.log(`[Test 2] GET status: ${getRes.status}`);
  const getData = await getRes.json();
  console.log(`  Found: ${getData.totalResults} results`);
  if (!getData.success || getData.totalResults === 0) {
    throw new Error('Expected successful GET search for "linen" from Zara');
  }

  // 3. POST search query "blazer"
  const postReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'blazer',
      sourceSite: 'all',
      sortBy: 'price_asc',
    }),
  });
  const postRes = await POST(postReq);
  console.log(`[Test 3] POST status: ${postRes.status}`);
  const postData = await postRes.json();
  console.log(`  Found: ${postData.totalResults} results`);
  if (!postData.success || postData.totalResults === 0) {
    throw new Error('Expected successful POST search for "blazer"');
  }
  for (const item of postData.results) {
    console.log(`    - [${item.sourceSite}] ${item.title}: $${item.price.amount}`);
  }

  // 4. POST with category filter
  const postCatReq = new NextRequest('http://localhost:3000/api/outfit-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: '',
      category: 'dress',
    }),
  });
  const postCatRes = await POST(postCatReq);
  const postCatData = await postCatRes.json();
  console.log(`[Test 4] Category "dress" results count: ${postCatData.totalResults}`);
  if (!postCatData.success || postCatData.totalResults === 0) {
    throw new Error('Expected dress results');
  }

  console.log('\n✨ ALL /api/outfit-search ROUTE TESTS PASSED SUCCESSFULLY! ✨');
}

runRouteTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
