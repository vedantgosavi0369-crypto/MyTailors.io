import * as cheerio from 'cheerio';
import { GoogleGenAI, Type } from '@google/genai';
import { GarmentProduct, GarmentSize, GarmentType } from '@/types';
import { DEMO_GARMENT_PRODUCTS } from './constants';
import { fetchPublicHtml } from './pipeline/fetch';
import { parseStructuredProduct } from './pipeline/structured';

export type ParseSource = 'gemini' | 'cheerio' | 'synthetic';

export interface ParseProductRequest {
  url?: string;
  text?: string;
  html?: string;
  timeoutMs?: number;
}

export interface ParseProductResult {
  success: true;
  source: ParseSource;
  brand: string;
  category: GarmentType;
  sizes: GarmentSize[];
  product: GarmentProduct;
}

// ============================================================================
// 1. Measurement Parsing & Normalization
// ============================================================================

/**
 * Parses mixed fraction strings like "36 1/2" or "34 3/4" or "1/2" into decimal numbers.
 */
export function parseFraction(str: string): number | null {
  const fractionRegex = /^(\d+)?\s*(\d+)\/(\d+)$/;
  const match = str.trim().match(fractionRegex);
  if (!match) return null;

  const whole = match[1] ? parseFloat(match[1]) : 0;
  const num = parseFloat(match[2]);
  const den = parseFloat(match[3]);
  if (den === 0 || isNaN(num) || isNaN(den)) return null;

  // If there is no whole number and either num >= den or denominator is not a standard fractional divisor (e.g. 38/40)
  if (!match[1] && (num >= den || den > 16)) return null;

  return whole + num / den;
}

/**
 * Parses a single measurement string into a number representing the midpoint in the raw unit.
 */
export function parseMeasurementValue(raw: string | number): { value: number; explicitUnit?: 'in' | 'cm' } | null {
  if (typeof raw === 'number') {
    return isNaN(raw) ? null : { value: raw };
  }
  if (!raw || typeof raw !== 'string') return null;

  let clean = raw.trim().toLowerCase();

  // Detect explicit unit in individual string
  let explicitUnit: 'in' | 'cm' | undefined = undefined;
  if (clean.includes('cm')) {
    explicitUnit = 'cm';
    clean = clean.replace(/cm/g, '').trim();
  } else if (clean.includes('in') || clean.includes('inch') || clean.includes('"') || clean.includes('”') || clean.includes('″')) {
    explicitUnit = 'in';
    clean = clean.replace(/inches|inch|in|"|”|″/g, '').trim();
  }

  // Remove surrounding parenthesis, colons, or qualifiers
  clean = clean.replace(/[()]/g, '').trim();

  // 1. Check for standalone fraction or mixed fraction: "36 1/2", "1/2"
  const fractionVal = parseFraction(clean);
  if (fractionVal !== null && !isNaN(fractionVal)) {
    return { value: fractionVal, explicitUnit };
  }

  // 2. Check for range patterns: "38-40", "38 - 40", "38 to 40", "38/40", "38–40", "38—40"
  const rangeMatch = clean.match(/^([\d.\s/]+?)\s*(?:-|–|—|to|\/)\s*([\d.\s/]+)$/i);
  if (rangeMatch) {
    const minVal = parseFraction(rangeMatch[1]) ?? parseFloat(rangeMatch[1]);
    const maxVal = parseFraction(rangeMatch[2]) ?? parseFloat(rangeMatch[2]);

    if (!isNaN(minVal) && !isNaN(maxVal)) {
      if (maxVal >= minVal && maxVal - minVal <= 35) {
        return { value: (minVal + maxVal) / 2, explicitUnit };
      }
      return { value: minVal, explicitUnit };
    }
  }

  // 3. Check for simple float/int
  const numMatch = clean.match(/([\d.]+)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    if (!isNaN(val)) {
      return { value: val, explicitUnit };
    }
  }

  return null;
}

/**
 * Determines whether a measurement dimension value should be converted from inches to cm.
 */
function shouldConvertToCm(
  dimension: string,
  value: number,
  explicitUnit?: 'in' | 'cm',
  chartUnit?: 'cm' | 'in' | 'unknown'
): boolean {
  if (explicitUnit === 'cm') return false;
  if (explicitUnit === 'in') return true;
  if (chartUnit === 'cm') return false;
  if (chartUnit === 'in') return true;

  // Heuristic unit detection based on human adult body dimension ranges in inches
  switch (dimension) {
    case 'chest':
    case 'bust':
    case 'waist':
    case 'hip':
      return value >= 20 && value <= 60;
    case 'shoulder':
      return value >= 12 && value <= 26;
    case 'sleeve':
      return value >= 16 && value <= 38;
    case 'length':
      return value >= 18 && value <= 50;
    case 'inseam':
      return value >= 20 && value <= 40;
    case 'neck':
      return value >= 12 && value <= 22;
    case 'thigh':
      return value >= 16 && value <= 36;
    default:
      return value < 60;
  }
}

/**
 * Normalizes a raw measurement into centimeters rounded to 1 decimal place.
 */
export function normalizeToCm(
  raw: string | number | undefined,
  dimension: string = 'general',
  chartUnit?: 'cm' | 'in' | 'unknown',
  isFlatMeasurement: boolean = false
): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;

  const parsed = parseMeasurementValue(raw);
  if (!parsed) return undefined;

  let val = parsed.value;
  if (val <= 0 || isNaN(val)) return undefined;

  // Convert inches to centimeters if needed
  if (shouldConvertToCm(dimension, val, parsed.explicitUnit, chartUnit)) {
    val = val * 2.54;
  }

  // If chart represents flat-lay / half-measurements (pit-to-pit, half-waist, half-hip)
  if (isFlatMeasurement && ['chest', 'bust', 'waist', 'hip', 'thigh'].includes(dimension)) {
    val = val * 2;
  }

  // Round to exactly 1 decimal place
  return Math.round(val * 10) / 10;
}

// ============================================================================
// 2. Garment Type & Category Sanitization
// ============================================================================

export function detectGarmentType(title: string = '', description: string = ''): GarmentType {
  const text = `${title} ${description}`.toLowerCase();

  if (text.includes('jean') || text.includes('denim')) return 'jeans';
  if (text.includes('trouser') || text.includes('pant') || text.includes('chino') || text.includes('slack')) return 'trouser';
  if (text.includes('short')) return 'shorts';
  if (text.includes('hoodie') || text.includes('sweatshirt')) return 'hoodie';
  if (text.includes('jacket') || text.includes('coat') || text.includes('blazer') || text.includes('outerwear') || text.includes('parka')) return 'jacket';
  if (text.includes('t-shirt') || text.includes('tee') || text.includes('t shirt')) return 't-shirt';
  if (text.includes('dress') || text.includes('gown') || text.includes('skirt')) return 'dress';
  if (text.includes('shirt') || text.includes('oxford') || text.includes('button') || text.includes('polo')) return 'shirt';

  return 'shirt';
}

function mapHeaderToDimension(header: string): string | null {
  const h = header.toLowerCase().trim();
  if (h.includes('chest') || h.includes('bust') || h.includes('pit to pit')) return 'chest';
  if (h.includes('waist')) return 'waist';
  if (h.includes('hip') || h.includes('seat')) return 'hip';
  if (h.includes('shoulder') || h.includes('across shoulder')) return 'shoulder';
  if (h.includes('sleeve') || h.includes('arm')) return 'sleeve';
  if (h.includes('inseam') || h.includes('inside leg')) return 'inseam';
  if (h.includes('length') || h.includes('height')) return 'length';
  if (h.includes('neck') || h.includes('collar')) return 'neck';
  if (h.includes('thigh')) return 'thigh';
  return null;
}

// ============================================================================
// 3. HTML Cleaning for Gemini Context Optimization
// ============================================================================

export function cleanHtmlForGemini(html: string): string {
  const $ = cheerio.load(html);

  // 1. Strip script, style, SVG, noscript, iframes, media
  $('script, style, noscript, svg, img, iframe, link, meta, video, audio, canvas, head, footer, nav').remove();

  // 2. Strip comments
  $('*').contents().filter((_, el) => el.type === 'comment').remove();

  // 3. Strip data-* and style attributes to minimize tokens
  $('*').each((_, el) => {
    const element = el as unknown as { attribs?: Record<string, string> };
    const attribs = element.attribs;
    if (attribs) {
      for (const attr of Object.keys(attribs)) {
        if (attr.startsWith('data-') || attr.startsWith('aria-') || attr === 'style') {
          delete attribs[attr];
        }
      }
    }
  });

  // 4. Extract targeted size containers if present
  const sizeContainers = $('table, [class*="size"], [id*="size"], [class*="chart"], [id*="chart"], [class*="measurement"], [class*="fit"]');
  const title = $('meta[property="og:title"]').attr('content') || $('title').text() || $('h1').first().text() || '';

  if (sizeContainers.length > 0) {
    const containerHtml = sizeContainers
      .map((_, el) => $.html(el))
      .get()
      .join('\n');
    return `Product Title: ${title.trim()}\n\nSize Chart Content:\n${containerHtml}`.slice(0, 35000);
  }

  // 5. Fallback: Clean body text
  const bodyText = ($('body').text() || $.text()).replace(/\s+/g, ' ').trim();
  return `Product Title: ${title.trim()}\n\nPage Content:\n${bodyText}`.slice(0, 35000);
}

// ============================================================================
// 4. Tier 1: Live Gemini AI Size Chart Parser
// ============================================================================

const GEMINI_SIZE_CHART_SCHEMA = {
  type: Type.OBJECT,
  description: 'Extracted clothing size chart, garment measurements, and metadata',
  properties: {
    brand: {
      type: Type.STRING,
      description: 'Brand or retailer name (e.g. Zara, ASOS, H&M, Levi\'s, Ralph Lauren)',
    },
    title: {
      type: Type.STRING,
      description: 'Product name or title of garment',
    },
    garmentType: {
      type: Type.STRING,
      description: 'Detected garment type: "shirt", "t-shirt", "trouser", "jeans", "jacket", "hoodie", "dress", or "shorts"',
    },
    detectedUnit: {
      type: Type.STRING,
      description: 'Primary measurement unit: "cm", "in", or "unknown"',
    },
    isFlatMeasurement: {
      type: Type.BOOLEAN,
      description: 'True if measurements are flat-lay, pit-to-pit, or half-width',
    },
    notes: {
      type: Type.STRING,
      description: 'Any fit advice or sizing notes',
    },
    sizes: {
      type: Type.ARRAY,
      description: 'List of all extracted size rows with their associated measurements',
      items: {
        type: Type.OBJECT,
        properties: {
          sizeLabel: {
            type: Type.STRING,
            description: 'Size label like XS, S, M, L, XL, 30, 32, 34',
          },
          chest: { type: Type.STRING, description: 'Chest or bust circumference / width (e.g. "38-40", "102")' },
          waist: { type: Type.STRING, description: 'Waist circumference or width (e.g. "30-32", "81-86")' },
          hip: { type: Type.STRING, description: 'Hip / seat circumference or width (e.g. "38", "98-102")' },
          shoulder: { type: Type.STRING, description: 'Shoulder width' },
          sleeve: { type: Type.STRING, description: 'Sleeve length' },
          length: { type: Type.STRING, description: 'Total garment length' },
          inseam: { type: Type.STRING, description: 'Inseam / inside leg length' },
          neck: { type: Type.STRING, description: 'Collar / neck circumference' },
          thigh: { type: Type.STRING, description: 'Thigh width' },
        },
        required: ['sizeLabel'],
      },
    },
  },
  required: ['sizes', 'garmentType'],
};

interface GeminiRawResponse {
  brand?: string;
  title?: string;
  garmentType?: string;
  detectedUnit?: 'cm' | 'in' | 'unknown';
  isFlatMeasurement?: boolean;
  notes?: string;
  sizes: Array<{
    sizeLabel: string;
    chest?: string;
    waist?: string;
    hip?: string;
    shoulder?: string;
    sleeve?: string;
    length?: string;
    inseam?: string;
    neck?: string;
    thigh?: string;
  }>;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  return Boolean(key && key.trim().length > 0);
}

export async function parseWithGemini(
  content: string,
  timeoutMs: number = 15000
): Promise<{
  brand: string;
  title: string;
  garmentType: GarmentType;
  sizes: GarmentSize[];
  notes?: string;
} | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)?.trim();
  if (!apiKey) {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    const candidateModels = [configuredModel, 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
    // Deduplicate candidate models
    const modelsToTry = Array.from(new Set(candidateModels));

    const prompt = `Extract clothing size chart, garment metadata, and size measurements from the following content:\n\n${content}`;

    let rawText: string | undefined;

    for (const modelName of modelsToTry) {
      try {
        const generatePromise = ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a high-precision clothing size chart and apparel measurement extractor. ' +
              'Extract all size rows (XS, S, M, L, XL, etc., or numeric waist/chest sizes) and garment dimensions. ' +
              'Return exact measurements as strings as found in the text/table. Identify units (inches or cm).',
            responseMimeType: 'application/json',
            responseSchema: GEMINI_SIZE_CHART_SCHEMA,
            temperature: 0.1,
          },
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Gemini API request timed out after ${timeoutMs}ms`)), timeoutMs)
        );

        const response = await Promise.race([generatePromise, timeoutPromise]);
        if (response?.text) {
          rawText = response.text;
          break;
        }
      } catch (modelErr: unknown) {
        console.warn(`[Gemini model ${modelName} failed, trying next]`, modelErr instanceof Error ? modelErr.message : modelErr);
      }
    }

    if (!rawText) return null;

    let parsed: GeminiRawResponse;
    try {
      let cleaned = rawText.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
      }
      parsed = JSON.parse(cleaned);
    } catch {
      return null;
    }

    if (!parsed || !Array.isArray(parsed.sizes) || parsed.sizes.length === 0) {
      return null;
    }

    const chartUnit = parsed.detectedUnit || 'unknown';
    const isFlat = Boolean(parsed.isFlatMeasurement);
    const garmentType = detectGarmentType(parsed.garmentType || '', parsed.title || '');

    // Normalize sizes
    const normalizedSizes: GarmentSize[] = [];
    for (const rawSize of parsed.sizes) {
      if (!rawSize.sizeLabel) continue;

      const measurements: Record<string, number> = {};
      const dims: Array<'chest' | 'waist' | 'hip' | 'shoulder' | 'sleeve' | 'length' | 'inseam' | 'neck' | 'thigh'> = [
        'chest',
        'waist',
        'hip',
        'shoulder',
        'sleeve',
        'length',
        'inseam',
        'neck',
        'thigh',
      ];

      for (const dim of dims) {
        if (rawSize[dim]) {
          const val = normalizeToCm(rawSize[dim], dim, chartUnit, isFlat);
          if (val !== undefined && val > 0) {
            measurements[dim] = val;
          }
        }
      }

      if (Object.keys(measurements).length > 0) {
        normalizedSizes.push({
          sizeLabel: rawSize.sizeLabel.trim(),
          measurements,
        });
      }
    }

    if (normalizedSizes.length === 0) {
      return null;
    }

    return {
      brand: parsed.brand?.trim() || 'Online Store',
      title: parsed.title?.trim() || 'Garment Product',
      garmentType,
      sizes: normalizedSizes,
      notes: parsed.notes || 'Extracted via Gemini AI live size parser',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[Tier 1: Gemini Parser failed]: falling back to Tier 2', message);
    return null;
  }
}

// ============================================================================
// 5. Tier 2: Cheerio Heuristic HTML Scraper
// ============================================================================

export function parseWithCheerio(html: string): {
  brand: string;
  title: string;
  garmentType: GarmentType;
  sizes: GarmentSize[];
  imageUrl?: string;
} | null {
  try {
    const $ = cheerio.load(html);

    const title =
      $('meta[property="og:title"]').attr('content') ||
      $('title').text().split('|')[0].split('-')[0].trim() ||
      $('h1').first().text().trim() ||
      'Garment Product';

    const brand =
      $('meta[property="og:site_name"]').attr('content') ||
      $('meta[name="brand"]').attr('content') ||
      $('title').text().split('|')[1]?.trim() ||
      'Online Store';

    const ogImage =
      $('meta[property="og:image"]').attr('content') ||
      $('img[src*="product"]').first().attr('src') ||
      $('img').first().attr('src') ||
      undefined;

    const description = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '';
    const garmentType = detectGarmentType(title, description);

    // Scan tables for size measurements
    const extractedSizes: GarmentSize[] = [];

    $('table').each((_, table) => {
      if (extractedSizes.length > 0) return; // Found sizes in previous table

      const tableText = $(table).text().toLowerCase();
      const hasKeywords =
        tableText.includes('chest') ||
        tableText.includes('waist') ||
        tableText.includes('hip') ||
        tableText.includes('length') ||
        tableText.includes('inseam') ||
        tableText.includes('shoulder') ||
        tableText.includes('size');

      if (!hasKeywords) return;

      const rows: string[][] = [];
      $(table)
        .find('tr')
        .each((_, tr) => {
          const cells: string[] = [];
          $(tr)
            .find('th, td')
            .each((_, cell) => {
              cells.push($(cell).text().trim());
            });
          if (cells.length > 0) {
            rows.push(cells);
          }
        });

      if (rows.length < 2) return;

      // Determine table orientation: Standard vs Transposed
      const row1 = rows[1] ? rows[1].map((c) => c.toLowerCase()) : [];

      // Check if transposed: row 1 col 0 is a dimension name AND row 0 cols 1..n look like size labels
      const row1Col0Dim = mapHeaderToDimension(row1[0] || '');
      const isTransposed = Boolean(row1Col0Dim && rows[0].length >= 2);

      if (isTransposed) {
        // Transposed table: columns 1..N are individual sizes
        const sizeLabels = rows[0].slice(1);
        const sizesMap: Record<string, GarmentSize> = {};

        sizeLabels.forEach((label) => {
          if (label) {
            sizesMap[label] = { sizeLabel: label, measurements: {} };
          }
        });

        // For each dimension row:
        for (let r = 1; r < rows.length; r++) {
          const dimRow = rows[r];
          const dim = mapHeaderToDimension(dimRow[0] || '');
          if (!dim) continue;

          for (let c = 1; c < dimRow.length; c++) {
            const label = sizeLabels[c - 1];
            if (label && sizesMap[label]) {
              const val = normalizeToCm(dimRow[c], dim);
              if (val !== undefined && val > 0) {
                sizesMap[label].measurements[dim] = val;
              }
            }
          }
        }

        for (const size of Object.values(sizesMap)) {
          if (Object.keys(size.measurements).length > 0) {
            extractedSizes.push(size);
          }
        }
      } else {
        // Standard table: row 0 is header, rows 1..N are sizes
        const headers = rows[0];
        for (let r = 1; r < rows.length; r++) {
          const cells = rows[r];
          if (cells.length < 2) continue;

          const label = cells[0];
          if (!label) continue;

          const measurements: Record<string, number> = {};
          headers.forEach((hdr, cIdx) => {
            if (cIdx > 0 && cIdx < cells.length) {
              const dim = mapHeaderToDimension(hdr);
              if (dim) {
                const val = normalizeToCm(cells[cIdx], dim);
                if (val !== undefined && val > 0) {
                  measurements[dim] = val;
                }
              }
            }
          });

          if (Object.keys(measurements).length > 0) {
            extractedSizes.push({
              sizeLabel: label,
              measurements,
            });
          }
        }
      }
    });

    if (extractedSizes.length === 0) {
      return null;
    }

    return {
      brand: brand.charAt(0).toUpperCase() + brand.slice(1),
      title: title.trim(),
      garmentType,
      sizes: extractedSizes,
      imageUrl: ogImage,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[Tier 2: Cheerio Parser failed]: falling back to Tier 3', message);
    return null;
  }
}

// ============================================================================
// 6. Tier 3: Synthetic Sizing Mock Fallback
// ============================================================================

export function generateSyntheticSizes(garmentType: GarmentType): GarmentSize[] {
  if (garmentType === 'trouser' || garmentType === 'jeans' || garmentType === 'shorts') {
    return [
      { sizeLabel: '30', measurements: { waist: 79.0, hip: 96.0, inseam: 80.0 } },
      { sizeLabel: '32', measurements: { waist: 84.0, hip: 101.0, inseam: 81.0 } },
      { sizeLabel: '34', measurements: { waist: 89.0, hip: 106.0, inseam: 81.0 } },
      { sizeLabel: '36', measurements: { waist: 94.0, hip: 111.0, inseam: 82.0 } },
    ];
  }

  if (garmentType === 'dress') {
    return [
      { sizeLabel: 'S', measurements: { chest: 88.0, waist: 68.0, hip: 94.0, length: 105.0 } },
      { sizeLabel: 'M', measurements: { chest: 94.0, waist: 74.0, hip: 100.0, length: 107.0 } },
      { sizeLabel: 'L', measurements: { chest: 100.0, waist: 80.0, hip: 106.0, length: 109.0 } },
      { sizeLabel: 'XL', measurements: { chest: 108.0, waist: 88.0, hip: 114.0, length: 111.0 } },
    ];
  }

  // Tops (shirt, t-shirt, jacket, hoodie)
  return [
    { sizeLabel: 'S', measurements: { chest: 98.0, shoulder: 44.0, sleeve: 62.0, length: 70.0 } },
    { sizeLabel: 'M', measurements: { chest: 104.0, shoulder: 46.0, sleeve: 64.0, length: 72.0 } },
    { sizeLabel: 'L', measurements: { chest: 110.0, shoulder: 48.0, sleeve: 65.0, length: 74.0 } },
    { sizeLabel: 'XL', measurements: { chest: 118.0, shoulder: 50.0, sleeve: 66.0, length: 76.0 } },
    { sizeLabel: 'XXL', measurements: { chest: 126.0, shoulder: 52.0, sleeve: 67.0, length: 78.0 } },
  ];
}

// ============================================================================
// 7. 3-Tier Cascade Orchestrator
// ============================================================================

export async function parseProductWithFallback(options: ParseProductRequest): Promise<ParseProductResult> {
  const { url, text, html, timeoutMs = 15000 } = options || {};

  const cleanUrl = url && typeof url === 'string' ? url.trim() : '';
  const cleanText = text && typeof text === 'string' ? text.trim() : '';
  const cleanHtml = html && typeof html === 'string' ? html.trim() : '';

  if (!cleanUrl && !cleanText && !cleanHtml) {
    throw new Error('At least one input (url, text, or html) is required');
  }

  // 0. Demo Product Cache Lookup
  if (cleanUrl) {
    const cached = DEMO_GARMENT_PRODUCTS.find(
      (p) => cleanUrl.toLowerCase().includes(p.url.toLowerCase()) || cleanUrl.toLowerCase().includes(p.id.toLowerCase())
    );
    if (cached) {
      return {
        success: true,
        source: 'synthetic',
        brand: cached.brand,
        category: cached.garmentType,
        sizes: cached.availableSizes,
        product: cached,
      };
    }
  }

  // Pre-fetch HTML if URL is provided and no HTML was supplied
  let fetchedHtml = cleanHtml;
  let pageTitle = '';
  let domainBrand = 'Online Store';

  if (cleanUrl) {
    try {
      const parsedUrl = new URL(cleanUrl);
      domainBrand = parsedUrl.hostname.replace('www.', '').split('.')[0];
      domainBrand = domainBrand.charAt(0).toUpperCase() + domainBrand.slice(1);
      const slug = parsedUrl.pathname.split('/').filter(Boolean).pop()?.replace(/[-_]/g, ' ') || '';
      pageTitle = slug.charAt(0).toUpperCase() + slug.slice(1);

      if (!fetchedHtml) {
        fetchedHtml = (await fetchPublicHtml(cleanUrl, { timeoutMs })).html;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[URL Fetch Warning]:', message);
    }
  }

  // Structured data is deterministic and cheaper than Gemini. Use it before
  // sending any page text to the model.
  if (fetchedHtml) {
    const structured = parseStructuredProduct(fetchedHtml);
    if (structured && structured.sizes.length > 0) {
      const product: GarmentProduct = {
        id: `garment-${Date.now()}`,
        url: cleanUrl || 'https://example.com/product',
        title: structured.title,
        brand: structured.brand,
        imageUrl: structured.imageUrl,
        garmentType: structured.garmentType,
        availableSizes: structured.sizes,
        hasPublishedMeasurements: true,
        dataSource: 'json_ld',
        measurementBasis: structured.basis,
        completeness: 1,
        notes: 'Measurements extracted from JSON-LD structured data.',
      };
      return { success: true, source: 'cheerio', brand: product.brand, category: product.garmentType, sizes: product.availableSizes, product };
    }
  }

  // Content payload for Gemini
  let geminiInput = '';
  if (fetchedHtml) {
    geminiInput = cleanHtmlForGemini(fetchedHtml);
  } else if (cleanText) {
    geminiInput = cleanText.slice(0, 35000);
  }

  // --------------------------------------------------------------------------
  // TIER 1: Live Gemini AI Parser
  // --------------------------------------------------------------------------
  if (isGeminiConfigured() && geminiInput) {
    try {
      const geminiResult = await parseWithGemini(geminiInput, timeoutMs);
      if (geminiResult && geminiResult.sizes.length > 0) {
        const product: GarmentProduct = {
          id: `garment-${Date.now()}`,
          url: cleanUrl || 'https://example.com/product',
          title: geminiResult.title || pageTitle || 'Garment Product',
          brand: geminiResult.brand !== 'Online Store' ? geminiResult.brand : domainBrand,
          garmentType: geminiResult.garmentType,
          availableSizes: geminiResult.sizes,
          hasPublishedMeasurements: true,
          dataSource: 'ai_extracted',
          notes: geminiResult.notes || 'Extracted via Gemini AI live size parser',
        };

        return {
          success: true,
          source: 'gemini',
          brand: product.brand,
          category: product.garmentType,
          sizes: product.availableSizes,
          product,
        };
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[Tier 1 Exception caught]: proceeding to Tier 2', message);
    }
  }

  // --------------------------------------------------------------------------
  // TIER 2: Cheerio Heuristic HTML Table Parser
  // --------------------------------------------------------------------------
  if (fetchedHtml) {
    try {
      const cheerioResult = parseWithCheerio(fetchedHtml);
      if (cheerioResult && cheerioResult.sizes.length > 0) {
        const product: GarmentProduct = {
          id: `garment-${Date.now()}`,
          url: cleanUrl || 'https://example.com/product',
          title: cheerioResult.title || pageTitle || 'Garment Product',
          brand: cheerioResult.brand !== 'Online Store' ? cheerioResult.brand : domainBrand,
          imageUrl: cheerioResult.imageUrl,
          garmentType: cheerioResult.garmentType,
          availableSizes: cheerioResult.sizes,
          hasPublishedMeasurements: true,
          dataSource: 'scraped',
          notes: 'Measurements extracted automatically from page table via Cheerio.',
        };

        return {
          success: true,
          source: 'cheerio',
          brand: product.brand,
          category: product.garmentType,
          sizes: product.availableSizes,
          product,
        };
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[Tier 2 Exception caught]: proceeding to Tier 3', message);
    }
  }

  // --------------------------------------------------------------------------
  // TIER 3: Explicit manual-entry fallback. Never invent measurements.
  // --------------------------------------------------------------------------
  const combinedContext = `${cleanText} ${cleanUrl} ${pageTitle}`.trim();
  const category = detectGarmentType(combinedContext);
  const fetchCode = cleanUrl && !fetchedHtml ? 'FETCH_BLOCKED' : 'PARSE_FAILED';
  throw Object.assign(new Error(`NEEDS_MANUAL_ENTRY: ${fetchCode}. No verified garment measurements were found.`), { code: fetchCode, category, brand: domainBrand });
}
