/**
 * tests/e2e/harness/fixtures.ts
 * Real-world HTML snapshots and standardized mock data fixtures
 * for Zara, ASOS, H&M, and user profiles.
 */

import { GarmentProduct, UserProfile } from '../../../src/types';

export const ZARA_SHIRT_HTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>100% LINEN SHIRT - White | ZARA United States</title>
  <meta property="og:title" content="100% Linen Shirt">
  <meta property="og:site_name" content="Zara">
  <meta property="og:description" content="Regular fit linen shirt with spread collar and long sleeves.">
  <meta property="og:image" content="https://static.zara.net/photos/linen-shirt-front.jpg">
</head>
<body>
  <div class="product-detail">
    <h1 class="product-title">100% Linen Shirt</h1>
    <span class="product-brand">Zara</span>
    <div class="size-selector">
      <button class="size-item" data-size="S">S</button>
      <button class="size-item" data-size="M">M</button>
      <button class="size-item" data-size="L">L</button>
      <button class="size-item" data-size="XL">XL</button>
    </div>
    <div class="size-guide-modal">
      <table class="size-guide-table">
        <thead>
          <tr>
            <th>Size</th>
            <th>Chest (cm)</th>
            <th>Waist (cm)</th>
            <th>Shoulder (cm)</th>
            <th>Sleeve (cm)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>S</td>
            <td>100</td>
            <td>90</td>
            <td>44</td>
            <td>62</td>
          </tr>
          <tr>
            <td>M</td>
            <td>106</td>
            <td>96</td>
            <td>46</td>
            <td>64</td>
          </tr>
          <tr>
            <td>L</td>
            <td>112</td>
            <td>102</td>
            <td>48</td>
            <td>66</td>
          </tr>
          <tr>
            <td>XL</td>
            <td>118</td>
            <td>108</td>
            <td>50</td>
            <td>68</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
`;

export const ASOS_JEANS_HTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ASOS DESIGN Relaxed Straight Jeans in Mid Blue Wash | ASOS</title>
  <meta property="og:title" content="ASOS DESIGN Relaxed Straight Jeans">
  <meta property="og:site_name" content="ASOS">
  <meta property="og:description" content="Relaxed fit classic five-pocket denim jeans with mid wash.">
  <meta property="og:image" content="https://images.asos-media.com/products/asos-jeans-mid-blue.jpg">
</head>
<body>
  <main class="product-page">
    <h1 class="product-hero-title">ASOS DESIGN Relaxed Straight Jeans</h1>
    <div class="product-brand-tag">ASOS</div>
    <div class="sizes-container">
      <div class="size-button" aria-label="30W 32L">30W</div>
      <div class="size-button" aria-label="31W 32L">31W</div>
      <div class="size-button" aria-label="32W 32L">32W</div>
      <div class="size-button" aria-label="34W 32L">34W</div>
    </div>
    <div class="size-table-container">
      <table class="asos-size-chart">
        <thead>
          <tr>
            <th>Waist Size</th>
            <th>Waist (inches)</th>
            <th>Hip (inches)</th>
            <th>Inseam (inches)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>30W</td>
            <td>30"</td>
            <td>37"</td>
            <td>32"</td>
          </tr>
          <tr>
            <td>31W</td>
            <td>31"</td>
            <td>38"</td>
            <td>32"</td>
          </tr>
          <tr>
            <td>32W</td>
            <td>32"</td>
            <td>39"</td>
            <td>32"</td>
          </tr>
          <tr>
            <td>34W</td>
            <td>34"</td>
            <td>41"</td>
            <td>32"</td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</body>
</html>
`;

export const HM_HOODIE_HTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Relaxed Fit Cotton Hoodie - Beige | H&M US</title>
  <meta property="og:title" content="Relaxed Fit Cotton Hoodie">
  <meta property="og:site_name" content="H&M">
  <meta property="og:description" content="Cotton-blend sweatshirt fleece hoodie with dropped shoulders.">
  <meta property="og:image" content="https://lp2.hm.com/hmgoepprod?set=source[/hoodie.jpg]">
</head>
<body>
  <div class="hm-product-wrapper">
    <h1 class="heading">Relaxed Fit Cotton Hoodie</h1>
    <span class="brand-name">H&M</span>
    <div class="hm-size-selector">
      <span class="hm-size-pill">XS</span>
      <span class="hm-size-pill">S</span>
      <span class="hm-size-pill">M</span>
      <span class="hm-size-pill">L</span>
      <span class="hm-size-pill">XL</span>
    </div>
    <table class="hm-measurements-table">
      <thead>
        <tr>
          <th>Size</th>
          <th>Chest</th>
          <th>Length</th>
          <th>Sleeve</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>XS</td><td>104 cm</td><td>68 cm</td><td>61 cm</td></tr>
        <tr><td>S</td><td>110 cm</td><td>70 cm</td><td>63 cm</td></tr>
        <tr><td>M</td><td>116 cm</td><td>72 cm</td><td>65 cm</td></tr>
        <tr><td>L</td><td>122 cm</td><td>74 cm</td><td>66 cm</td></tr>
        <tr><td>XL</td><td>128 cm</td><td>76 cm</td><td>67 cm</td></tr>
      </tbody>
    </table>
  </div>
</body>
</html>
`;

export const GENERIC_STORE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta property="og:title" content="Standard Oxford Cotton Shirt">
  <meta property="og:image" content="https://example.com/shirt.jpg">
  <meta property="og:site_name" content="Generic Apparel">
</head>
<body>
  <h1>Standard Oxford Cotton Shirt</h1>
  <div class="sizes">
    <span>S</span><span>M</span><span>L</span>
  </div>
</body>
</html>
`;

export const FIXTURE_PROFILES: Record<string, UserProfile> = {
  alex: {
    id: 'profile-alex-uuid',
    name: 'Alex',
    gender: 'unisex',
    avatarColor: 'bg-indigo-500',
    defaultFitPreference: 'regular',
    createdAt: '2026-01-01T00:00:00.000Z',
    measurements: {
      height: 178,
      weight: 72,
      chest: 98,
      waist: 82,
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 81,
      unit: 'cm',
    },
  },
  jordan: {
    id: 'profile-jordan-uuid',
    name: 'Jordan',
    gender: 'unisex',
    avatarColor: 'bg-emerald-500',
    defaultFitPreference: 'slim',
    createdAt: '2026-01-02T00:00:00.000Z',
    measurements: {
      height: 165,
      weight: 58,
      chest: 86,
      waist: 74,
      hip: 90,
      shoulder: 40,
      sleeve: 59,
      inseam: 76,
      unit: 'cm',
    },
  },
  taylor: {
    id: 'profile-taylor-uuid',
    name: 'Taylor',
    gender: 'men',
    avatarColor: 'bg-violet-500',
    defaultFitPreference: 'loose',
    createdAt: '2026-01-03T00:00:00.000Z',
    measurements: {
      height: 188,
      weight: 92,
      chest: 112,
      waist: 98,
      hip: 110,
      shoulder: 50,
      sleeve: 68,
      inseam: 84,
      unit: 'cm',
    },
  },
};

export const FIXTURE_GARMENTS: Record<string, GarmentProduct> = {
  zaraShirt: {
    id: 'garment-zara-linen-shirt',
    url: 'https://www.zara.com/us/en/100-linen-shirt-p03057400.html',
    title: '100% Linen Shirt',
    brand: 'Zara',
    imageUrl: 'https://static.zara.net/photos/linen-shirt-front.jpg',
    garmentType: 'shirt',
    hasPublishedMeasurements: true,
    dataSource: 'scraped',
    availableSizes: [
      { sizeLabel: 'S', measurements: { chest: 100, waist: 90, shoulder: 44, sleeve: 62 } },
      { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
      { sizeLabel: 'L', measurements: { chest: 112, waist: 102, shoulder: 48, sleeve: 66 } },
      { sizeLabel: 'XL', measurements: { chest: 118, waist: 108, shoulder: 50, sleeve: 68 } },
    ],
  },
  levisJeans: {
    id: 'garment-levis-511-slim',
    url: 'https://www.levi.com/US/en_US/clothing/men/jeans/511-slim-fit-mens-jeans/p/045114406',
    title: "511™ Slim Fit Men's Jeans",
    brand: "Levi's",
    imageUrl: 'https://lsco.scene7.com/is/image/lsco/045114406-front-pdp.jpg',
    garmentType: 'jeans',
    hasPublishedMeasurements: true,
    dataSource: 'scraped',
    availableSizes: [
      { sizeLabel: '30', measurements: { waist: 80, hip: 96, inseam: 81 } },
      { sizeLabel: '31', measurements: { waist: 82.5, hip: 98.5, inseam: 81 } },
      { sizeLabel: '32', measurements: { waist: 85, hip: 101, inseam: 81 } },
      { sizeLabel: '33', measurements: { waist: 87.5, hip: 103.5, inseam: 81 } },
      { sizeLabel: '34', measurements: { waist: 90, hip: 106, inseam: 81 } },
    ],
  },
  hmHoodie: {
    id: 'garment-hm-relaxed-hoodie',
    url: 'https://www2.hm.com/en_us/productpage.0970818001.html',
    title: 'Relaxed Fit Cotton Hoodie',
    brand: 'H&M',
    imageUrl: 'https://lp2.hm.com/hmgoepprod?set=source[/hoodie.jpg]',
    garmentType: 'hoodie',
    hasPublishedMeasurements: true,
    dataSource: 'scraped',
    availableSizes: [
      { sizeLabel: 'XS', measurements: { chest: 104, length: 68, sleeve: 61 } },
      { sizeLabel: 'S', measurements: { chest: 110, length: 70, sleeve: 63 } },
      { sizeLabel: 'M', measurements: { chest: 116, length: 72, sleeve: 65 } },
      { sizeLabel: 'L', measurements: { chest: 122, length: 74, sleeve: 66 } },
      { sizeLabel: 'XL', measurements: { chest: 128, length: 76, sleeve: 67 } },
    ],
  },
};
