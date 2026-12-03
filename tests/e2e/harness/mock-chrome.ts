/**
 * tests/e2e/harness/mock-chrome.ts
 * Chrome Extension Manifest V3 polyfill, DOM extractor engine for Zara, ASOS, H&M,
 * and popup recommendation / settings simulator.
 */

import * as cheerio from 'cheerio';
import { GarmentProduct, GarmentType, UserProfile, MatchResult } from '../../../src/types';
import { matchSize } from '../../../src/lib/matching-engine';

export interface ExtractedProductData {
  isProduct: boolean;
  brand: string;
  title: string;
  imageUrl?: string;
  sizes: string[];
  garmentType: GarmentType;
  url: string;
}

export const MANIFEST_V3_FIXTURE = {
  manifest_version: 3,
  name: 'trialRoom.ai - Fit Finder',
  version: '1.0.0',
  description: 'AI-powered size recommendation assistant for online shopping.',
  permissions: ['activeTab', 'storage'],
  host_permissions: [
    'http://localhost:3000/*',
    '*://*.zara.com/*',
    '*://*.asos.com/*',
    '*://*.hm.com/*',
  ],
  background: {
    service_worker: 'scripts/background.js',
  },
  action: {
    default_popup: 'popup/popup.html',
    default_icon: {
      '16': 'icons/icon16.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
  },
  icons: {
    '16': 'icons/icon16.png',
    '48': 'icons/icon48.png',
    '128': 'icons/icon128.png',
  },
  content_scripts: [
    {
      matches: [
        '*://*.zara.com/*',
        '*://*.asos.com/*',
        '*://*.hm.com/*',
      ],
      js: ['scripts/content.js'],
    },
  ],
};

/**
 * DOM Extractor Engine executing content script logic on simulated DOMs
 */
export class EcommerceDomExtractor {
  /**
   * Extracts product info from Zara PDP HTML
   */
  static extractZara(html: string, url: string = 'https://www.zara.com/us/en/linen-shirt-p03057400.html'): ExtractedProductData {
    const $ = cheerio.load(html);
    if (url.includes('/cart') || url.includes('/checkout') || $('h1').length === 0) {
      return { isProduct: false, brand: 'Zara', title: '', sizes: [], garmentType: 'shirt', url };
    }

    const title =
      $('h1.product-detail-view__name').text().trim() ||
      $('h1.product-title').text().trim() ||
      $('h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content') ||
      'Zara Garment';

    const imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('.product-detail-images img').first().attr('src') ||
      undefined;

    const sizes: string[] = [];
    // Zara selector fallback chain (.size-item, .zds-size, button[data-size])
    $('.size-item, .zds-size, button[data-size], .product-detail-size-selector button').each((_, el) => {
      const isOutOfStock = $(el).hasClass('disabled') || $(el).hasClass('out-of-stock') || $(el).attr('disabled') !== undefined;
      if (!isOutOfStock) {
        const text = $(el).attr('data-size') || $(el).text().trim();
        if (text && !sizes.includes(text)) {
          sizes.push(text);
        }
      }
    });

    const lower = title.toLowerCase();
    let garmentType: GarmentType = 'shirt';
    if (lower.includes('jean') || lower.includes('denim')) garmentType = 'jeans';
    else if (lower.includes('trouser') || lower.includes('pant')) garmentType = 'trouser';
    else if (lower.includes('hoodie') || lower.includes('sweatshirt')) garmentType = 'hoodie';
    else if (lower.includes('jacket') || lower.includes('coat')) garmentType = 'jacket';

    return {
      isProduct: true,
      brand: 'Zara',
      title,
      imageUrl,
      sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L'],
      garmentType,
      url,
    };
  }

  /**
   * Extracts product info from ASOS PDP HTML
   */
  static extractAsos(html: string, url: string = 'https://www.asos.com/asos-design/jeans'): ExtractedProductData {
    const $ = cheerio.load(html);
    if (url.includes('/bag') || url.includes('/saved-lists')) {
      return { isProduct: false, brand: 'ASOS', title: '', sizes: [], garmentType: 'jeans', url };
    }

    const title =
      $('h1[data-testid="product-title"]').text().trim() ||
      $('h1.product-hero-title').text().trim() ||
      $('meta[property="og:title"]').attr('content') ||
      'ASOS Garment';

    const imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('img.gallery-image').first().attr('src') ||
      undefined;

    const sizes: string[] = [];
    $('.size-button, select[data-id="sizeSelect"] option, .sizes-container div').each((_, el) => {
      const isOutOfStock = $(el).hasClass('disabled') || $(el).text().toLowerCase().includes('out of stock');
      if (!isOutOfStock) {
        const text = $(el).attr('aria-label') || $(el).text().trim();
        const clean = text.replace(/out of stock/i, '').trim();
        if (clean && !clean.toLowerCase().includes('select') && !sizes.includes(clean)) {
          sizes.push(clean);
        }
      }
    });

    const lower = title.toLowerCase();
    let garmentType: GarmentType = 'jeans';
    if (lower.includes('shirt')) garmentType = 'shirt';
    else if (lower.includes('hoodie')) garmentType = 'hoodie';

    return {
      isProduct: true,
      brand: 'ASOS',
      title,
      imageUrl,
      sizes: sizes.length > 0 ? sizes : ['30W', '31W', '32W', '34W'],
      garmentType,
      url,
    };
  }

  /**
   * Extracts product info from H&M PDP HTML
   */
  static extractHM(html: string, url: string = 'https://www2.hm.com/product'): ExtractedProductData {
    const $ = cheerio.load(html);
    if (url.includes('/cart')) {
      return { isProduct: false, brand: 'H&M', title: '', sizes: [], garmentType: 'hoodie', url };
    }

    const title =
      $('h1.product-item-headline').text().trim() ||
      $('h1.heading').text().trim() ||
      $('meta[property="og:title"]').attr('content') ||
      'H&M Garment';

    const imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('.product-detail-main-image-container img').first().attr('src') ||
      undefined;

    const sizes: string[] = [];
    $('.hm-size-pill, .size-item button, .picker-option').each((_, el) => {
      const isOutOfStock = $(el).hasClass('out-of-stock') || $(el).attr('disabled') !== undefined;
      if (!isOutOfStock) {
        const text = $(el).text().trim();
        if (text && !sizes.includes(text)) {
          sizes.push(text);
        }
      }
    });

    const lower = title.toLowerCase();
    let garmentType: GarmentType = 'hoodie';
    if (lower.includes('shirt')) garmentType = 'shirt';
    else if (lower.includes('jean')) garmentType = 'jeans';

    return {
      isProduct: true,
      brand: 'H&M',
      title,
      imageUrl,
      sizes: sizes.length > 0 ? sizes : ['XS', 'S', 'M', 'L', 'XL'],
      garmentType,
      url,
    };
  }

  /**
   * Generic fallback extractor
   */
  static extractGeneric(html: string, url: string = 'https://example.com/item'): ExtractedProductData {
    const $ = cheerio.load(html);
    const title = $('meta[property="og:title"]').attr('content') || $('title').text() || $('h1').first().text() || 'Product';
    const brand = $('meta[property="og:site_name"]').attr('content') || 'Generic Retailer';
    const imageUrl = $('meta[property="og:image"]').attr('content');

    const sizes: string[] = [];
    $('.sizes span, .size-selector button').each((_, el) => {
      const text = $(el).text().trim();
      if (text && !sizes.includes(text)) sizes.push(text);
    });

    return {
      isProduct: Boolean(title),
      brand,
      title: title.trim(),
      imageUrl,
      sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L'],
      garmentType: 'shirt',
      url,
    };
  }
}

/**
 * URL sanitizer for extension settings
 */
export function sanitizeExtensionBackendUrl(input: string): { url: string; isValid: boolean; error?: string } {
  if (!input || !input.trim()) {
    return { url: 'http://localhost:3000', isValid: false, error: 'URL cannot be empty' };
  }

  let clean = input.trim();
  // Prepend protocol if missing
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `http://${clean}`;
  }

  // Remove trailing slash
  clean = clean.replace(/\/+$/, '');

  // Pre-validate port range if port is present in string
  const portMatch = clean.match(/:(\d+)/);
  if (portMatch) {
    const portNum = parseInt(portMatch[1], 10);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      return { url: clean, isValid: false, error: `Invalid port number: ${portMatch[1]}. Must be between 1 and 65535.` };
    }
  }

  // Validate standard URL format
  try {
    const parsed = new URL(clean);
    return { url: clean, isValid: true };
  } catch (err: any) {
    return { url: clean, isValid: false, error: err.message || 'Malformed URL' };
  }
}

/**
 * Manifest V3 Chrome Extension Mock Harness
 */
export class MockChromeHarness {
  public storageLocal: Record<string, any> = {};
  public storageSync: Record<string, any> = { apiUrl: 'http://localhost:3000' };
  public messageListeners: Array<(msg: any, sender: any, sendResponse: (res: any) => void) => boolean | void> = [];
  public tabs: Array<{ id: number; url: string; title: string }> = [
    { id: 1, url: 'https://www.zara.com/us/en/linen-shirt-p03057400.html', title: '100% Linen Shirt' },
  ];
  public serviceWorkerActive: boolean = true;
  public syncSupported: boolean = true;

  constructor() {
    this.setupDefaultListeners();
  }

  private setupDefaultListeners() {
    this.messageListeners.push((message, _sender, sendResponse) => {
      if (message.action === 'EXTRACT_PRODUCT') {
        const activeTab = this.tabs[0];
        const extracted: ExtractedProductData = {
          isProduct: true,
          brand: 'Zara',
          title: '100% Linen Shirt',
          sizes: ['S', 'M', 'L', 'XL'],
          garmentType: 'shirt',
          url: activeTab.url,
          imageUrl: 'https://static.zara.net/photos/linen-shirt-front.jpg',
        };
        sendResponse({ success: true, data: extracted });
        return true;
      }
      if (message.action === 'PING') {
        sendResponse({ success: true, pong: true });
        return true;
      }
    });
  }

  setupGlobals() {
    (globalThis as any).chrome = {
      runtime: {
        id: 'mock-extension-id-123456',
        sendMessage: (msg: any, callback?: (res: any) => void) => {
          let handled = false;
          for (const listener of this.messageListeners) {
            listener(msg, {}, (response) => {
              handled = true;
              if (callback) callback(response);
            });
          }
          if (!handled && callback) {
            callback({ error: 'No handler responded' });
          }
        },
        onMessage: {
          addListener: (fn: any) => this.messageListeners.push(fn),
        },
        onInstalled: {
          addListener: (fn: any) => fn({ reason: 'install' }),
        },
      },
      storage: {
        local: {
          get: (keys: string[] | string | null, cb: (res: any) => void) => {
            if (typeof keys === 'string') {
              cb({ [keys]: this.storageLocal[keys] });
            } else if (Array.isArray(keys)) {
              const res: Record<string, any> = {};
              keys.forEach((k) => (res[k] = this.storageLocal[k]));
              cb(res);
            } else {
              cb(this.storageLocal);
            }
          },
          set: (items: Record<string, any>, cb?: () => void) => {
            Object.assign(this.storageLocal, items);
            if (cb) cb();
          },
        },
        sync: {
          get: (keys: string[] | string | null, cb: (res: any) => void) => {
            if (!this.syncSupported) {
              // Fallback to local
              (globalThis as any).chrome.storage.local.get(keys, cb);
              return;
            }
            if (typeof keys === 'string') {
              cb({ [keys]: this.storageSync[keys] });
            } else if (Array.isArray(keys)) {
              const res: Record<string, any> = {};
              keys.forEach((k) => (res[k] = this.storageSync[k]));
              cb(res);
            } else {
              cb(this.storageSync);
            }
          },
          set: (items: Record<string, any>, cb?: () => void) => {
            if (!this.syncSupported) {
              (globalThis as any).chrome.storage.local.set(items, cb);
              return;
            }
            Object.assign(this.storageSync, items);
            if (cb) cb();
          },
        },
      },
      tabs: {
        query: (_queryInfo: any, cb: (tabs: any[]) => void) => {
          cb(this.tabs);
        },
      },
    };
  }

  teardownGlobals() {
    delete (globalThis as any).chrome;
  }
}

/**
 * Popup Controller Simulator (F13 & F14)
 */
export class MockExtensionPopupController {
  public apiUrl: string = 'http://localhost:3000';
  public currentProduct: ExtractedProductData | null = null;
  public selectedProfile: UserProfile | null = null;
  public selectedFit: 'slim' | 'regular' | 'loose' = 'regular';
  public matchResult: MatchResult | null = null;
  public statusMessage: string = '';
  public isServerConnected: boolean = false;

  constructor(private harness: MockChromeHarness) {
    this.apiUrl = this.harness.storageSync.apiUrl || 'http://localhost:3000';
  }

  setProduct(product: ExtractedProductData) {
    this.currentProduct = product;
  }

  setProfile(profile: UserProfile) {
    this.selectedProfile = profile;
  }

  setFit(fit: 'slim' | 'regular' | 'loose') {
    this.selectedFit = fit;
  }

  async testConnection(pingFn?: () => Promise<boolean>): Promise<boolean> {
    try {
      if (pingFn) {
        this.isServerConnected = await pingFn();
      } else {
        this.isServerConnected = this.apiUrl.includes('localhost') || this.apiUrl.includes('127.0.0.1');
      }
      this.statusMessage = this.isServerConnected ? 'Connected successfully' : 'Unable to connect to trialRoom server';
      return this.isServerConnected;
    } catch {
      this.isServerConnected = false;
      this.statusMessage = 'Connection failed - check server';
      return false;
    }
  }

  saveCustomApiUrl(rawUrl: string): { success: boolean; error?: string } {
    const sanitized = sanitizeExtensionBackendUrl(rawUrl);
    if (!sanitized.isValid) {
      return { success: false, error: sanitized.error };
    }
    this.apiUrl = sanitized.url;
    this.harness.storageSync.apiUrl = sanitized.url;
    return { success: true };
  }

  calculateSize(garment: GarmentProduct): MatchResult {
    if (!this.selectedProfile) {
      throw new Error('Please configure or select a profile first');
    }
    const res = matchSize(this.selectedProfile, garment, this.selectedFit);
    this.matchResult = res;
    return res;
  }
}
