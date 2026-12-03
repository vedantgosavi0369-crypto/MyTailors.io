// trialRoom.ai Chrome Extension - Content Script (Manifest V3)

function detectGarmentType(title, desc = '') {
  const text = `${title} ${desc}`.toLowerCase();
  if (text.includes('jeans') || text.includes('denim')) return 'jeans';
  if (text.includes('trouser') || text.includes('pant') || text.includes('chino') || text.includes('slack')) return 'trouser';
  if (text.includes('shorts')) return 'shorts';
  if (text.includes('hoodie') || text.includes('sweatshirt')) return 'hoodie';
  if (text.includes('jacket') || text.includes('coat') || text.includes('blazer')) return 'jacket';
  if (text.includes('t-shirt') || text.includes('tee') || text.includes('t shirt')) return 't-shirt';
  if (text.includes('dress') || text.includes('gown')) return 'dress';
  return 'shirt';
}

function extractProductData() {
  const url = window.location.href;
  const hostname = window.location.hostname.toLowerCase();

  let brand = 'Store';
  let title = '';
  let imageUrl = '';
  let sizes = [];

  // 1. Brand-specific extractions
  if (hostname.includes('zara.com')) {
    brand = 'Zara';
    const titleEl = document.querySelector('h1.product-detail-view__name, h1.product-title, h1');
    title = titleEl ? titleEl.textContent.trim() : '';

    const imgEl = document.querySelector('.product-detail-images img, meta[property="og:image"]');
    imageUrl = imgEl ? (imgEl.src || imgEl.getAttribute('content') || '') : '';

    const sizeNodes = document.querySelectorAll('.size-item, .zds-size, button[data-size], .product-detail-size-selector button');
    sizeNodes.forEach((node) => {
      const s = node.textContent.trim();
      if (s && !sizes.includes(s) && !node.classList.contains('disabled')) sizes.push(s);
    });
  } else if (hostname.includes('asos.com')) {
    brand = 'ASOS';
    const titleEl = document.querySelector('h1[data-test-id="product-title"], h1');
    title = titleEl ? titleEl.textContent.trim() : '';

    const imgEl = document.querySelector('meta[property="og:image"], .product-gallery img');
    imageUrl = imgEl ? (imgEl.src || imgEl.getAttribute('content') || '') : '';

    const sizeNodes = document.querySelectorAll('#selectSize select option, [data-id="sizeSelect"] option');
    sizeNodes.forEach((node) => {
      const s = node.textContent.trim();
      if (s && !s.toLowerCase().includes('select') && !sizes.includes(s)) sizes.push(s);
    });
  } else if (hostname.includes('hm.com')) {
    brand = 'H&M';
    const titleEl = document.querySelector('h1.product-item-headline, h1');
    title = titleEl ? titleEl.textContent.trim() : '';

    const imgEl = document.querySelector('meta[property="og:image"], .product-detail-main-image-container img');
    imageUrl = imgEl ? (imgEl.src || imgEl.getAttribute('content') || '') : '';

    const sizeNodes = document.querySelectorAll('button[data-size], .picker-option, .list-item button');
    sizeNodes.forEach((node) => {
      const s = node.textContent.trim();
      if (s && !sizes.includes(s)) sizes.push(s);
    });
  }

  // 2. Generic OpenGraph & Microdata Fallback
  if (!title) {
    const ogTitle = document.querySelector('meta[property="og:title"]');
    title = ogTitle ? ogTitle.getAttribute('content') : (document.querySelector('h1')?.textContent.trim() || document.title);
  }

  if (!imageUrl) {
    const ogImage = document.querySelector('meta[property="og:image"]');
    imageUrl = ogImage ? ogImage.getAttribute('content') : (document.querySelector('img[src*="product"]')?.src || '');
  }

  if (brand === 'Store') {
    const ogSite = document.querySelector('meta[property="og:site_name"]');
    if (ogSite && ogSite.getAttribute('content')) {
      brand = ogSite.getAttribute('content');
    } else {
      brand = hostname.replace('www.', '').split('.')[0];
      brand = brand.charAt(0).toUpperCase() + brand.slice(1);
    }
  }

  // Detect HTML table if present
  let tableHtml = '';
  const table = document.querySelector('table');
  if (table && /chest|waist|hip|bust|size/i.test(table.textContent)) {
    tableHtml = table.outerHTML;
  }

  const garmentType = detectGarmentType(title, document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '');

  return {
    isProduct: Boolean(title && title.length > 2),
    url,
    brand,
    title,
    imageUrl,
    garmentType,
    sizes,
    tableHtml,
  };
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'EXTRACT_PRODUCT') {
    const data = extractProductData();
    sendResponse(data);
  }
  return true;
});
