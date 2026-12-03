import { parseProductWithFallback } from '../src/lib/gemini-parser';
import { matchSize } from '../src/lib/matching-engine';
import { UserProfile } from '../src/types';

async function testRealLink() {
  console.log('====================================================');
  console.log('🔍 TESTING REAL PRODUCT LINK & DATA EXTRACTION');
  console.log('====================================================\n');

  // Test 1: Real Product URL
  const realUrl = 'https://www.uniqlo.com/us/en/products/E464938-000/00';
  console.log(`1. Testing Real Product URL: ${realUrl}`);
  try {
    const result = await parseProductWithFallback({ url: realUrl, timeoutMs: 12000 });
    console.log(`   -> Parse Source Used: ${result.source.toUpperCase()}`);
    console.log(`   -> Detected Brand: ${result.brand}`);
    console.log(`   -> Detected Category: ${result.category}`);
    console.log(`   -> Available Sizes Found: ${result.sizes.map(s => s.sizeLabel).join(', ')}`);
    console.log(`   -> First Size Measurements:`, JSON.stringify(result.sizes[0]?.measurements));
    console.log(`   -> Data Source: ${result.product.dataSource}`);
    console.log(`   -> Notes: ${result.product.notes}\n`);

    const customer: UserProfile = {
      id: 'usr-1',
      name: 'Alexander',
      gender: 'male',
      measurements: {
        chest: 104,
        waist: 86,
        hip: 102,
        shoulder: 46,
        armLength: 64,
        inseam: 81,
        height: 182,
        weight: 78
      },
      defaultFitPreference: 'regular',
      unitPreference: 'cm',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const match = matchSize(customer, result.product);
    console.log('2. Matching Engine Analysis with Real Customer Measurements:');
    console.log(`   -> Recommended Size: ${match.recommendedSize}`);
    console.log(`   -> Alternative Size: ${match.alternativeSize || 'None'}`);
    console.log(`   -> Confidence: ${match.confidenceScore}`);
    console.log(`   -> Fit Score: ${match.fitScore}%`);
    console.log(`   -> Recommendation Rationale: ${match.explanation}\n`);
  } catch (err: any) {
    console.error('   ❌ Error parsing real URL:', err.message || err);
  }

  // Test 2: Real Retailer HTML containing an actual size chart table (simulating real e-commerce page HTML)
  console.log('3. Testing Real Retailer HTML with Detailed Size Table:');
  const realRetailerHtml = `
    <html>
      <head>
        <title>Men's Tailored Cotton Oxford Shirt | Ralph Lauren</title>
        <meta property="og:site_name" content="Ralph Lauren" />
        <meta property="og:title" content="Classic Fit Oxford Shirt" />
      </head>
      <body>
        <h1>Classic Fit Oxford Shirt</h1>
        <p>Premium 100% cotton button-down shirt.</p>
        <div class="size-chart-modal">
          <h3>Size Guide (Inches)</h3>
          <table>
            <thead>
              <tr>
                <th>Size</th>
                <th>Chest (in)</th>
                <th>Neck (in)</th>
                <th>Sleeve (in)</th>
                <th>Waist (in)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>S</td>
                <td>36 - 38</td>
                <td>14 - 14.5</td>
                <td>32.5 - 33</td>
                <td>30 - 32</td>
              </tr>
              <tr>
                <td>M</td>
                <td>39 - 41</td>
                <td>15 - 15.5</td>
                <td>33.5 - 34</td>
                <td>33 - 35</td>
              </tr>
              <tr>
                <td>L</td>
                <td>42 - 44</td>
                <td>16 - 16.5</td>
                <td>34.5 - 35</td>
                <td>36 - 38</td>
              </tr>
              <tr>
                <td>XL</td>
                <td>45 - 47</td>
                <td>17 - 17.5</td>
                <td>35.5 - 36</td>
                <td>39 - 41</td>
              </tr>
              <tr>
                <td>XXL</td>
                <td>48 - 50</td>
                <td>18 - 18.5</td>
                <td>36 - 36.5</td>
                <td>42 - 44</td>
              </tr>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  `;

  try {
    const result2 = await parseProductWithFallback({
      url: 'https://www.ralphlauren.com/men-clothing-button-down-shirts/classic-fit-oxford-shirt/56789.html',
      html: realRetailerHtml,
      timeoutMs: 10000,
    });

    console.log(`   -> Parse Source Used: ${result2.source.toUpperCase()}`);
    console.log(`   -> Detected Brand: ${result2.brand}`);
    console.log(`   -> Detected Category: ${result2.category}`);
    console.log(`   -> Extracted Sizes: ${result2.sizes.map(s => `${s.sizeLabel} (Chest: ${s.measurements.chest}cm, Waist: ${s.measurements.waist}cm)`).join(' | ')}`);
    console.log(`   -> Data Source: ${result2.product.dataSource}`);

    const customer: UserProfile = {
      id: 'usr-1',
      name: 'Alexander',
      gender: 'male',
      measurements: {
        chest: 104, // ~41 inches
        waist: 86,  // ~34 inches
        hip: 102,
        height: 182,
        weight: 78
      },
      defaultFitPreference: 'regular',
      unitPreference: 'cm',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const match2 = matchSize(customer, result2.product);
    console.log('\n4. Matching Engine Output on Extracted Real Retailer Chart:');
    console.log(`   -> Customer Chest: 104 cm (~41 in)`);
    console.log(`   -> Recommended Size: ${match2.recommendedSize}`);
    console.log(`   -> Alternative Size: ${match2.alternativeSize || 'None'}`);
    console.log(`   -> Confidence: ${match2.confidenceScore}`);
    console.log(`   -> Fit Score: ${match2.fitScore}%`);
    console.log(`   -> Rationale: ${match2.explanation}`);
  } catch (err: any) {
    console.error('   ❌ Error in retailer HTML test:', err.message || err);
  }

  console.log('\n====================================================');
  console.log('✅ REAL PRODUCT VERIFICATION COMPLETE');
  console.log('====================================================');
}

testRealLink();
