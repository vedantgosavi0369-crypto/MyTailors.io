# Handoff Report: DOM Extraction Logic & Extension Messaging Architecture (Milestone 4)

**State Folder**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\`  
**Target File**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\handoff.md`  
**Author**: `teamwork_explorer_m4_2` (Explorer 2: DOM Extractors & Chrome Messaging)  
**Recipient**: `sub_orch_m4_extension` & `worker_m4_1`  
**Date**: 2026-11-12T07:25:00Z  

---

## 1. Observation

### 1.1 Codebase & API Route State
1. **Types (`src/types/index.ts`)**:
   - Lines 38–65 define `GarmentSize` and `GarmentProduct`:
     ```typescript
     export interface GarmentSize {
       sizeLabel: string;
       measurements: {
         chest?: number;
         waist?: number;
         hip?: number;
         shoulder?: number;
         sleeve?: number;
         inseam?: number;
         length?: number;
         thigh?: number;
         neck?: number;
         [key: string]: number | undefined;
       };
     }
     export interface GarmentProduct {
       id: string;
       url: string;
       title: string;
       brand: string;
       imageUrl?: string;
       garmentType: GarmentType;
       availableSizes: GarmentSize[];
       hasPublishedMeasurements: boolean;
       dataSource: 'scraped' | 'ai_extracted' | 'cached' | 'manual';
       notes?: string;
     }
     ```
   - Lines 86–100 define `MatchResult`: contains `recommendedSize`, `alternativeSize`, `confidence`, `fitScore`, `easeBreakdown`, `allSizesComparison`, and `calibrationOffset`.

2. **Existing Parser Endpoints (`src/app/api/parse-product/route.ts`)**:
   - Accepts `POST` with JSON payload `{ url?: string, text?: string, html?: string }`.
   - Lines 4–8: Defines `CORS_HEADERS` with `'Access-Control-Allow-Origin': '*'`, `'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'`.
   - Handles `OPTIONS` preflight with status 204.
   - Invokes `parseProductWithFallback` from `src/lib/gemini-parser.ts`, returning `{ success: true, source, brand, category, sizes, product }`.

3. **Existing Match Endpoint (`src/app/api/match/route.ts`)**:
   - Accepts `POST` with `{ profile, garment, fitPreference, calibrationEaseOffset }`.
   - *Direct Observation*: `src/app/api/match/route.ts` lines 1–35 currently lack `OPTIONS` handler and `CORS_HEADERS` (must be updated to allow extension calls if called directly from `popup.js`).

4. **Directory Structure**:
   - The directory `extension/` does not currently exist. All extension files (`manifest.json`, `scripts/content.js`, `scripts/background.js`, `popup/popup.html`, `popup/popup.js`, `popup/popup.css`, `icons/`) are to be newly created under `extension/`.

### 1.2 Target E-Commerce DOM Structures (Zara, ASOS, H&M)
Through DOM analysis and current web standards for modern Single Page Applications (SPAs):
1. **Zara (`zara.com`)**:
   - Modern React/Next frontend with dynamic class names.
   - **Brand**: Always "Zara" (`meta[property="og:site_name"]` contains `"ZARA"`).
   - **Title**: Located in `h1.product-detail-info__header-name`, `h1.layout-header__title`, `h1[data-qa-qualifier="product-detail-info-header-name"]`, or `meta[property="og:title"]`.
   - **Primary Image**: Located in `picture.media-image img`, `img.media-image__image`, `ul.product-detail-images-list img`, or `meta[property="og:image"]`.
   - **Price**: Located in `.price-current__amount`, `.money-amount__main`, `.product-detail-info__price span`, or `meta[property="product:price:amount"]`.
   - **Size Selector**: Rendered as a list of buttons/spans:
     - Container: `ul.product-detail-size-selector__size-list`, `ul.size-selector-sizes`, `ul.product-size-selector__sizes`.
     - Items: `li.size-selector-sizes__size`, `li.product-size-selector__size-list-item`.
     - Text / Label: `button.size-selector-sizes-size__button`, `span.size-selector-sizes-size__label` (e.g., "XS", "S", "M", "L", "XL", "XXL", "38", "40", "42").
     - Disabled / Out of Stock: Identified by `.is-disabled`, `button:disabled`, `[data-qa-action="size-out-of-stock"]`.
   - **Embedded Data**: Zara embeds JSON-LD in `<script type="application/ld+json">` with `offers` listing SKU and size strings.

2. **ASOS (`asos.com`)**:
   - Multi-brand apparel marketplace with standard test IDs.
   - **Brand**: Extracted from `a[data-testid="product-brand"]`, `.product-brand`, JSON-LD `brand.name`, or the opening words of the product title (defaulting to "ASOS").
   - **Title**: Located in `h1[data-testid="product-title"]`, `h1.product-hero__title`, `h1[data-test-id="product-title"]`, or `meta[property="og:title"]`.
   - **Primary Image**: Located in `div[data-testid="product-gallery"] img`, `img[data-testid="gallery-image"]`, or `meta[property="og:image"]`.
   - **Price**: Located in `span[data-testid="current-price"]`, `span[data-id="current-price"]`, or `meta[property="product:price:amount"]`.
   - **Size Selector**:
     - Typically a select element: `select[data-testid="sizeSelector"]`, `select[data-id="size-select"]`, `select#sizeSelect`.
     - Options: `select option` elements with text like "EU 40 / US 7 / UK 6", "M - Chest 38-40", or "Medium". Placeholder option "Select Size" must be ignored.
     - Out of stock options marked with `disabled` attribute or containing text "Not available".
     - Alternative button list: `ul[data-testid="size-list"] li button`, `div[data-testid="size-buttons"] button`.
   - **Embedded Data**: Populates `<script type="application/ld+json">` with Schema.org `Product`.

3. **H&M (`hm.com` / `www2.hm.com`)**:
   - BEM module classes with data-testid attributes.
   - **Brand**: "H&M" (or sub-brand "H&M Move", "Divided" from title/metadata).
   - **Title**: Located in `h1[data-testid="product-title"]`, `h1.product-item-headline`, or `meta[property="og:title"]`.
   - **Primary Image**: Located in `figure.product-detail-main-image-container img`, `div[data-testid="product-image"] img`, or `meta[property="og:image"]`.
   - **Price**: Located in `span.price-value`, `span[data-testid="product-price"]`, `.product-item-price`, or `meta[property="product:price:amount"]`.
   - **Size Selector**:
     - Picker list: `ul.pdp-variants-list li button`, `div.picker-list button.picker-option`, `button[data-testid="size-option"]`.
     - Dropdown fallback: `select#picker-size option`, `select[name="size"] option`.
     - Out of stock indicated by `button.is-disabled`, `button[disabled]`, or `picker-option--out-of-stock`.
   - **Embedded Data**: Rich `<script type="application/ld+json">` with `Product` and `hasVariant` or `offers`.

### 1.3 Chrome Extension Runtime Messaging & Execution Contexts
- In Chrome Manifest V3:
  - `content.js` executes inside the isolated world of the webpage tab.
  - `background.js` executes in a headless service worker context.
  - `popup.js` executes within `chrome-extension://<id>/popup/popup.html`.
  - Message passing is supported via `chrome.runtime.sendMessage` and `chrome.tabs.sendMessage`.
  - Content script listeners registered with `chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => ...)` must return `true` if responding asynchronously.

### 1.4 Mixed Content Restriction
- Webpages on `https://www.zara.com`, `https://www.asos.com`, `https://www.hm.com` are loaded over secure HTTPS.
- In Chromium, network requests (`fetch`, `XMLHttpRequest`) made by content scripts execute within the security origin and mixed-content boundaries of the host document.
- Attempting to execute `fetch('http://localhost:3000/api/match')` directly inside `content.js` will trigger a **Mixed Content Error** (`Mixed Content: The page at 'https://...' was loaded over HTTPS, but requested an insecure resource 'http://localhost:3000/...'. This request has been blocked`).
- In contrast, requests executed by `popup.js` or `background.js` run under the `chrome-extension://` origin and are exempt from webpage mixed content restrictions when granted `host_permissions: ["http://localhost:3000/*", "http://127.0.0.1:3000/*"]`.

---

## 2. Logic Chain

### 2.1 Separation of Concerns in Data Flow
1. **From Observation 1.4**: Content script direct fetch to `http://localhost:3000` is blocked by browser mixed-content policy on HTTPS e-commerce stores.
2. **From Observation 1.3**: `popup.js` executes in `chrome-extension://` origin, which is privileged and can make HTTP fetch requests to localhost when granted `host_permissions`.
3. **Inference**: Therefore, `content.js` must **never** perform backend network requests. Its sole responsibility is read-only DOM extraction. It packages the extracted product data and delivers it to `popup.js` (or `background.js`) via Chrome runtime messaging. `popup.js` then initiates the fetch to the backend API (`http://localhost:3000/api/match` or `/api/parse-product`).

### 2.2 Site-Specific Extraction Logic with Generic Fallback Cascade
To guarantee high extraction fidelity across Zara, ASOS, H&M, and any arbitrary e-commerce store, `content.js` must implement a 4-tier hierarchical extraction cascade:
1. **Tier 0: Brand Dispatcher**:
   - Evaluates `window.location.hostname`.
   - If `zara.com` -> runs `extractZara()`.
   - If `asos.com` -> runs `extractAsos()`.
   - If `hm.com` -> runs `extractHm()`.
2. **Tier 1: Structured JSON-LD Fallback (`schema.org/Product`)**:
   - Modern e-commerce sites (including Shopify, BigCommerce, Magento, WooCommerce, Zara, ASOS, H&M) embed Schema.org `Product` JSON-LD scripts in `<head>` or `<body>`.
   - Parsing `<script type="application/ld+json">` provides guaranteed machine-readable values for title, brand, image, price, currency, and variant sizes, immune to CSS class obfuscation.
3. **Tier 2: Semantic Meta Tags & Microdata Fallback**:
   - OpenGraph (`og:title`, `og:image`, `og:site_name`, `og:description`), Twitter cards (`twitter:title`, `twitter:image`), and e-commerce tags (`product:price:amount`, `product:price:currency`).
   - Microdata attributes: `[itemprop="name"]`, `[itemprop="brand"]`, `[itemprop="image"]`, `[itemprop="price"]`.
4. **Tier 3: DOM Class & Attribute Heuristics Fallback**:
   - Semantic selectors for title (`h1.product-title`, `h1.product-name`, `h1`), price (`.price`, `.product-price`, `[class*="price" i]`), and brand (URL hostname root or breadcrumbs).
   - Size pickers: scans dropdowns (`select[name*="size" i] option`) and button groups (`button[data-testid*="size" i]`, `ul[class*="size" i] li`, `div[class*="size-selector" i] button`, `input[type="radio"][name*="size" i] + label`, `[class*="swatch" i]`).
5. **Tier 4: Raw Page Snippet Extraction**:
   - Extracts surrounding product description text and any `<table>` containing measurement keywords ("chest", "waist", "hip", "size").
   - This raw snippet can be dispatched to `/api/parse-product` to activate the live Gemini AI parser or Cheerio table parser if sizes lack published measurements.

### 2.3 Runtime Messaging Protocol Flow
1. **Step 1 (Popup Mount)**: User clicks extension icon. `popup.html` loads and `popup.js` mounts.
2. **Step 2 (Query Active Tab)**: `popup.js` queries `chrome.tabs.query({ active: true, currentWindow: true })`.
3. **Step 3 (Request Extraction)**: `popup.js` sends `{ action: 'EXTRACT_PRODUCT' }` to active tab via `chrome.tabs.sendMessage`.
4. **Step 4 (DOM Extraction & IPC Reply)**:
   - `content.js` listener receives message, executes extraction cascade, packages result into standard `ExtractedProductData`, and calls `sendResponse({ success: true, product: productData })`.
   - *Resilience fallback*: If `chrome.runtime.lastError` occurs (e.g. "Receiving end does not exist"), `popup.js` programmatically injects `scripts/content.js` via `chrome.scripting.executeScript` and retries.
5. **Step 5 (Display in Popup)**: `popup.js` displays product card (brand, title, image, detected size pills).
6. **Step 6 (Backend API Match)**:
   - User clicks "Get My Size" (or auto-triggers).
   - `popup.js` retrieves configured backend URL (default: `http://localhost:3000`) and active user profile.
   - `popup.js` sends `POST ${backendUrl}/api/match` with payload `{ profile, garment, fitPreference, calibrationEaseOffset }`.
   - Result card renders with recommended size, fit score, confidence badge, and ease breakdown.

---

## 3. Caveats

1. **Anti-Bot Protections & Dynamic Hydration**:
   - While external scrapers often get blocked by Akamai, Cloudflare, or PerimeterX, a Chrome extension content script runs **inside the user's authentic browser session** after challenges have been solved. However, Single Page Applications (SPAs) may still be rendering the size selector when the user immediately clicks the popup.
   - *Mitigation*: The extraction cascade queries JSON-LD first (which is statically embedded in initial HTML) and provides a "Refresh / Re-detect" action in the popup.
2. **Multi-Currency and Sizing Formats**:
   - Sizing standards differ globally (e.g., US 40 vs EU 50 vs UK 40 vs Letter S/M/L). The content script captures the verbatim string representation (`"EU 42 / US 32"`, `"Medium"`, `"32x32"`) and strips unwanted stock boilerplate (such as `" - Out of stock"`).
3. **Offline / Backend Disconnected Handling**:
   - If `http://localhost:3000` is offline or not running, `popup.js` must show a clear non-crashing error notification with instructions to verify dev server status or update the URL in the Settings tab.

---

## 4. Conclusion & Implementation Blueprints

### 4.1 Extracted Product Interface Specification
The content script produces this standardized object structure:

```typescript
export interface ExtractedProductData {
  url: string;
  title: string;
  brand: string;
  imageUrl: string;
  price?: string;
  currency?: string;
  garmentType: 'shirt' | 't-shirt' | 'trouser' | 'jeans' | 'jacket' | 'hoodie' | 'dress' | 'shorts';
  availableSizes: string[]; // e.g. ["XS", "S", "M", "L", "XL"]
  rawText?: string;         // description text for Gemini parser
  tableHtml?: string;       // HTML table if size guide present
  extractionMethod: 'zara' | 'asos' | 'hm' | 'json-ld' | 'opengraph' | 'dom-heuristic';
}
```

### 4.2 Concrete Blueprint for `extension/scripts/content.js`

```javascript
/**
 * trialRoom.ai - E-Commerce Content Script
 * Extracts product information from Zara, ASOS, H&M, and generic e-commerce stores.
 */

// ---------------------------------------------------------------------------
// 1. Garment Type Detection Helper
// ---------------------------------------------------------------------------
function detectGarmentType(title, description = '') {
  const text = `${title} ${description}`.toLowerCase();
  if (text.includes('jean') || text.includes('denim')) return 'jeans';
  if (text.includes('trouser') || text.includes('pant') || text.includes('chino') || text.includes('slack')) return 'trouser';
  if (text.includes('short')) return 'shorts';
  if (text.includes('hoodie') || text.includes('sweatshirt')) return 'hoodie';
  if (text.includes('jacket') || text.includes('coat') || text.includes('blazer') || text.includes('puffer')) return 'jacket';
  if (text.includes('t-shirt') || text.includes('tee') || text.includes('t shirt')) return 't-shirt';
  if (text.includes('dress') || text.includes('gown')) return 'dress';
  if (text.includes('shirt') || text.includes('oxford') || text.includes('button')) return 'shirt';
  return 'shirt';
}

// Clean size labels (strip out "(Out of Stock)", "Select size", whitespace)
function cleanSizeLabel(label) {
  if (!label) return '';
  let clean = label.replace(/\s+/g, ' ').trim();
  clean = clean.replace(/\s*[-–(]?\s*(out of stock|sold out|unavailable|not available)\s*[)]?/gi, '');
  return clean.trim();
}

function isValidSizeLabel(label) {
  if (!label) return false;
  const lower = label.toLowerCase();
  const invalidKeywords = ['select', 'choose', 'size guide', 'out of stock', 'sold out', 'filter', 'chart'];
  if (invalidKeywords.some(k => lower.includes(k))) return false;
  if (label.length > 25) return false;
  return true;
}

// ---------------------------------------------------------------------------
// 2. Zara Extractor
// ---------------------------------------------------------------------------
function extractZara() {
  const title = 
    document.querySelector('h1.product-detail-info__header-name')?.textContent?.trim() ||
    document.querySelector('h1.layout-header__title')?.textContent?.trim() ||
    document.querySelector('h1[data-qa-qualifier="product-detail-info-header-name"]')?.textContent?.trim() ||
    document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
    document.querySelector('h1')?.textContent?.trim() ||
    document.title.split('-')[0].trim();

  const brand = 'Zara';

  const imageUrl = 
    document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    document.querySelector('picture.media-image img')?.src ||
    document.querySelector('img.media-image__image')?.src ||
    document.querySelector('ul.product-detail-images-list img')?.src ||
    document.querySelector('img[src*="static.zara.net"]')?.src || '';

  const price = 
    document.querySelector('.price-current__amount')?.textContent?.trim() ||
    document.querySelector('.money-amount__main')?.textContent?.trim() ||
    document.querySelector('.product-detail-info__price span')?.textContent?.trim() ||
    document.querySelector('meta[property="product:price:amount"]')?.getAttribute('content') || '';

  const currency = document.querySelector('meta[property="product:price:currency"]')?.getAttribute('content') || '$';

  // Extract sizes
  const sizes = [];
  const sizeElements = document.querySelectorAll(
    'ul.product-detail-size-selector__size-list li, ul.size-selector-sizes li, li.product-size-selector__size-list-item, button.size-selector-sizes-size__button'
  );

  sizeElements.forEach(el => {
    const raw = el.querySelector('.size-selector-sizes-size__label, span')?.textContent || el.textContent;
    const label = cleanSizeLabel(raw);
    if (isValidSizeLabel(label) && !sizes.includes(label)) {
      sizes.push(label);
    }
  });

  return {
    url: window.location.href,
    title,
    brand,
    imageUrl,
    price,
    currency,
    garmentType: detectGarmentType(title),
    availableSizes: sizes,
    extractionMethod: 'zara'
  };
}

// ---------------------------------------------------------------------------
// 3. ASOS Extractor
// ---------------------------------------------------------------------------
function extractAsos() {
  const title = 
    document.querySelector('h1[data-testid="product-title"]')?.textContent?.trim() ||
    document.querySelector('h1.product-hero__title')?.textContent?.trim() ||
    document.querySelector('h1[data-test-id="product-title"]')?.textContent?.trim() ||
    document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
    document.querySelector('h1')?.textContent?.trim() || '';

  const brand = 
    document.querySelector('a[data-testid="product-brand"]')?.textContent?.trim() ||
    document.querySelector('.product-brand')?.textContent?.trim() ||
    (title.includes(' ') ? title.split(' ')[0] : 'ASOS');

  const imageUrl = 
    document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    document.querySelector('div[data-testid="product-gallery"] img')?.src ||
    document.querySelector('img[data-testid="gallery-image"]')?.src ||
    document.querySelector('img[src*="asos-media.com"]')?.src || '';

  const price = 
    document.querySelector('span[data-testid="current-price"]')?.textContent?.trim() ||
    document.querySelector('span[data-id="current-price"]')?.textContent?.trim() ||
    document.querySelector('.current-price')?.textContent?.trim() || '';

  const sizes = [];
  // 1. Check select dropdown
  const selectOptions = document.querySelectorAll(
    'select[data-testid="sizeSelector"] option, select[data-id="size-select"] option, select#sizeSelect option'
  );
  if (selectOptions.length > 0) {
    selectOptions.forEach(opt => {
      const val = opt.textContent;
      const label = cleanSizeLabel(val);
      if (isValidSizeLabel(label) && !sizes.includes(label)) {
        sizes.push(label);
      }
    });
  }

  // 2. Check size buttons if dropdown empty
  if (sizes.length === 0) {
    const sizeButtons = document.querySelectorAll('ul[data-testid="size-list"] li button, div[data-testid="size-buttons"] button');
    sizeButtons.forEach(btn => {
      const label = cleanSizeLabel(btn.textContent);
      if (isValidSizeLabel(label) && !sizes.includes(label)) {
        sizes.push(label);
      }
    });
  }

  return {
    url: window.location.href,
    title,
    brand,
    imageUrl,
    price,
    garmentType: detectGarmentType(title),
    availableSizes: sizes,
    extractionMethod: 'asos'
  };
}

// ---------------------------------------------------------------------------
// 4. H&M Extractor
// ---------------------------------------------------------------------------
function extractHm() {
  const title = 
    document.querySelector('h1[data-testid="product-title"]')?.textContent?.trim() ||
    document.querySelector('h1.product-item-headline')?.textContent?.trim() ||
    document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
    document.querySelector('h1')?.textContent?.trim() || '';

  const brand = 'H&M';

  const imageUrl = 
    document.querySelector('figure.product-detail-main-image-container img')?.src ||
    document.querySelector('div[data-testid="product-image"] img')?.src ||
    document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';

  const price = 
    document.querySelector('span.price-value')?.textContent?.trim() ||
    document.querySelector('span[data-testid="product-price"]')?.textContent?.trim() ||
    document.querySelector('.product-item-price')?.textContent?.trim() || '';

  const sizes = [];
  const sizePickers = document.querySelectorAll(
    'ul.pdp-variants-list li button, div.picker-list button.picker-option, button[data-testid="size-option"], select#picker-size option'
  );
  sizePickers.forEach(el => {
    const label = cleanSizeLabel(el.textContent);
    if (isValidSizeLabel(label) && !sizes.includes(label)) {
      sizes.push(label);
    }
  });

  return {
    url: window.location.href,
    title,
    brand,
    imageUrl,
    price,
    garmentType: detectGarmentType(title),
    availableSizes: sizes,
    extractionMethod: 'hm'
  };
}

// ---------------------------------------------------------------------------
// 5. Generic E-Commerce Fallback Extractor (JSON-LD -> OG/Microdata -> DOM)
// ---------------------------------------------------------------------------
function extractGeneric() {
  let title = '';
  let brand = '';
  let imageUrl = '';
  let price = '';
  let currency = '';
  const sizes = [];
  let description = '';

  // Tier 1: JSON-LD Schema.org/Product
  const jsonLdScripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of jsonLdScripts) {
    try {
      const data = JSON.parse(script.textContent || '{}');
      const items = Array.isArray(data) ? data : (data['@graph'] || [data]);
      const productObj = items.find(i => i['@type'] === 'Product' || (Array.isArray(i['@type']) && i['@type'].includes('Product')));
      if (productObj) {
        title = title || productObj.name || '';
        brand = brand || (typeof productObj.brand === 'object' ? productObj.brand?.name : productObj.brand) || '';
        if (productObj.image) {
          imageUrl = imageUrl || (Array.isArray(productObj.image) ? productObj.image[0] : (productObj.image.url || productObj.image));
        }
        description = description || productObj.description || '';
        
        // Extract offers/sizes
        const offers = Array.isArray(productObj.offers) ? productObj.offers : (productObj.offers ? [productObj.offers] : []);
        offers.forEach(off => {
          if (!price && off.price) price = String(off.price);
          if (!currency && off.priceCurrency) currency = off.priceCurrency;
          const sz = off.size || off.name || off.sku;
          const clean = cleanSizeLabel(sz);
          if (isValidSizeLabel(clean) && !sizes.includes(clean)) {
            sizes.push(clean);
          }
        });
      }
    } catch (_) {}
  }

  // Tier 2: OpenGraph & Meta Tags
  title = title || 
    document.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    document.querySelector('meta[name="twitter:title"]')?.getAttribute('content') ||
    document.title.split(/[-–|]/)[0].trim();

  brand = brand || 
    document.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ||
    document.querySelector('meta[name="brand"]')?.getAttribute('content') ||
    window.location.hostname.replace(/^www\./, '').split('.')[0];
  brand = brand.charAt(0).toUpperCase() + brand.slice(1);

  imageUrl = imageUrl || 
    document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
    document.querySelector('img[src*="product"], main img, article img')?.src || '';

  price = price || 
    document.querySelector('meta[property="product:price:amount"]')?.getAttribute('content') ||
    document.querySelector('.price, .product-price, [data-testid*="price"]')?.textContent?.trim() || '';

  // Tier 3: DOM Heuristic Sizes
  if (sizes.length === 0) {
    const domSizeNodes = document.querySelectorAll(
      'select[name*="size" i] option, select[id*="size" i] option, button[data-testid*="size" i], ul[class*="size" i] li, div[class*="size-selector" i] button, input[type="radio"][name*="size" i] + label, .swatch-element'
    );
    domSizeNodes.forEach(node => {
      const label = cleanSizeLabel(node.textContent);
      if (isValidSizeLabel(label) && !sizes.includes(label)) {
        sizes.push(label);
      }
    });
  }

  // Tier 4: Look for size chart table snippet for Gemini parser fallback
  const table = document.querySelector('table');
  const tableHtml = table ? table.outerHTML.slice(0, 4000) : undefined;
  const rawText = document.querySelector('main, article, #product-details, .product-description')?.textContent?.slice(0, 2000) || undefined;

  return {
    url: window.location.href,
    title,
    brand,
    imageUrl,
    price,
    currency,
    garmentType: detectGarmentType(title, description),
    availableSizes: sizes,
    rawText,
    tableHtml,
    extractionMethod: 'generic'
  };
}

// ---------------------------------------------------------------------------
// 6. Master Extraction Dispatcher
// ---------------------------------------------------------------------------
function extractProductDetails() {
  const host = window.location.hostname.toLowerCase();
  let result;

  if (host.includes('zara.com')) {
    result = extractZara();
  } else if (host.includes('asos.com')) {
    result = extractAsos();
  } else if (host.includes('hm.com')) {
    result = extractHm();
  } else {
    result = extractGeneric();
  }

  // Fallback to generic if site-specific extraction missed critical fields
  if (!result || !result.title || result.availableSizes.length === 0) {
    const genericResult = extractGeneric();
    result = {
      ...genericResult,
      ...result,
      title: result?.title || genericResult.title,
      imageUrl: result?.imageUrl || genericResult.imageUrl,
      availableSizes: (result?.availableSizes && result.availableSizes.length > 0) ? result.availableSizes : genericResult.availableSizes,
    };
  }

  return result;
}

// ---------------------------------------------------------------------------
// 7. Chrome Runtime Message Listener
// ---------------------------------------------------------------------------
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'EXTRACT_PRODUCT') {
    try {
      const data = extractProductDetails();
      sendResponse({ success: true, product: data });
    } catch (err) {
      sendResponse({ success: false, error: err.message || 'Extraction failed' });
    }
  }
  return true; // Keep channel open for potential async handling
});
```

### 4.3 Concrete Blueprint for Extension Messaging & Mixed Content Handling in `popup.js`

```javascript
// In extension/popup/popup.js

const DEFAULT_BACKEND_URL = 'http://localhost:3000';

async function getBackendUrl() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['backendUrl'], (items) => {
      resolve(items.backendUrl || DEFAULT_BACKEND_URL);
    });
  });
}

// Extract Product via IPC (Avoiding mixed content entirely)
async function requestProductFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    throw new Error('No active browser tab found');
  }

  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_PRODUCT' }, async (response) => {
      if (chrome.runtime.lastError) {
        // Handle un-injected tab (inject dynamically and retry)
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scripts/content.js']
          });
          chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_PRODUCT' }, (retryResponse) => {
            if (retryResponse && retryResponse.success) {
              resolve(retryResponse.product);
            } else {
              reject(new Error(retryResponse?.error || 'Failed to extract product after injection'));
            }
          });
        } catch (injectionError) {
          reject(new Error('Cannot access page (restricted URL or script injection denied)'));
        }
        return;
      }

      if (response && response.success) {
        resolve(response.product);
      } else {
        reject(new Error(response?.error || 'No garment detected on this page'));
      }
    });
  });
}

// API Call Executed in chrome-extension:// context (Bypasses Mixed Content Restrictions!)
async function matchSizeOnBackend(extractedProduct, userProfile, fitPreference = 'regular') {
  const backendUrl = await getBackendUrl();
  
  // Transform extracted product to GarmentProduct contract
  const garmentPayload = {
    id: `ext-${Date.now()}`,
    url: extractedProduct.url,
    title: extractedProduct.title,
    brand: extractedProduct.brand,
    imageUrl: extractedProduct.imageUrl,
    garmentType: extractedProduct.garmentType,
    availableSizes: extractedProduct.availableSizes.map(sz => ({
      sizeLabel: sz,
      measurements: {} // Standard ease matching handles empty measurements via standard grading
    })),
    hasPublishedMeasurements: false,
    dataSource: 'scraped'
  };

  const response = await fetch(`${backendUrl}/api/match`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      profile: userProfile,
      garment: garmentPayload,
      fitPreference: fitPreference
    })
  });

  if (!response.ok) {
    throw new Error(`Backend API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.result; // MatchResult
}
```

---

## 5. Verification Method

### 5.1 Verification Checklist
1. **Zara Extraction**:
   - Verify `ul.product-detail-size-selector__size-list li` and `h1.product-detail-info__header-name` cleanly extract sizes and title without runtime exceptions.
2. **ASOS Extraction**:
   - Verify `select[data-testid="sizeSelector"] option` and `h1[data-testid="product-title"]` cleanly extract options and ignore "Select Size".
3. **H&M Extraction**:
   - Verify `ul.pdp-variants-list li button` and `div.picker-list button.picker-option` extract clean size strings.
4. **Generic Fallback**:
   - Verify JSON-LD parser extracts `Product` schema with `@type: "Product"` and `offers`.
   - Verify OpenGraph tags `og:title`, `og:image`, `og:site_name` extract when DOM classes differ.
5. **Runtime Messaging & Mixed Content**:
   - Verify `chrome.tabs.sendMessage` sends `EXTRACT_PRODUCT` and receives clean payload from content script.
   - Verify `popup.js` executes `fetch('http://localhost:3000/api/match')` in `chrome-extension://` origin without mixed-content errors on an HTTPS page.

### 5.2 Independent Automated Verification Script
A dedicated Node/TypeScript verification test script (`scripts/test-extension.ts`) using JSDOM or Playwright can load mock HTML snapshots for Zara, ASOS, H&M, and generic JSON-LD stores, executing the content script extraction functions and asserting:
- `product.title` is non-empty string.
- `product.brand` matches expected brand.
- `product.availableSizes.length > 0`.
- `product.garmentType` matches expected garment type.

---

*Handoff complete and ready for Milestone 4 extension implementers.*
