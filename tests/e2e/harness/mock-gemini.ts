/**
 * tests/e2e/harness/mock-gemini.ts
 * Interceptor and mock service for Google GenAI SDK.
 * Supports simulation of success, malformed JSON, 401 Unauthorized, 429 Rate Limit, and AbortSignal timeouts.
 * Also provides the 3-tier cascade simulator for F1 and F2 testing.
 */

import * as cheerio from 'cheerio';
import { GarmentProduct, GarmentSize, GarmentType } from '../../../src/types';
import { detectGarmentType, generateFallbackSizes } from '../../../src/lib/scraper';

export interface MockGeminiConfig {
  mode: 'success' | 'malformed_json' | 'api_error_401' | 'rate_limit_429' | 'timeout';
  customProduct?: Partial<GarmentProduct>;
  latencyMs?: number;
}

export class MockGeminiService {
  private config: MockGeminiConfig = { mode: 'success' };

  setConfig(config: MockGeminiConfig): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): MockGeminiConfig {
    return this.config;
  }

  async generateContent(prompt: string, options?: { signal?: AbortSignal }): Promise<{ response: { text: () => string } }> {
    if (options?.signal?.aborted) {
      throw new Error('AbortError: The operation was aborted');
    }

    if (this.config.mode === 'timeout') {
      return new Promise((_, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('AbortError: The operation was aborted'));
        }, this.config.latencyMs || 50);

        if (options?.signal) {
          options.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new Error('AbortError: The operation was aborted'));
          });
        }
      });
    }

    if (this.config.mode === 'api_error_401') {
      throw new Error('GoogleGenerativeAIError: [401 Unauthorized] API key not valid. Please pass a valid API key.');
    }

    if (this.config.mode === 'rate_limit_429') {
      throw new Error('GoogleGenerativeAIError: [429 Too Many Requests] Resource has been exhausted (e.g. check quota).');
    }

    if (this.config.mode === 'malformed_json') {
      return {
        response: {
          text: () => "Here is the size chart: Size S has chest 96cm and Size M is unknown. (Malformed non-JSON output)",
        },
      };
    }

    // Default: Clean structured JSON matching GarmentProduct / GarmentSize[]
    const defaultProduct: Partial<GarmentProduct> = this.config.customProduct || {
      title: 'AI Extracted Garment',
      brand: 'Generic Brand',
      garmentType: 'shirt',
      availableSizes: [
        { sizeLabel: 'XS', measurements: { chest: 94, waist: 84, shoulder: 42, sleeve: 60 } },
        { sizeLabel: 'S', measurements: { chest: 100, waist: 90, shoulder: 44, sleeve: 62 } },
        { sizeLabel: 'M', measurements: { chest: 106, waist: 96, shoulder: 46, sleeve: 64 } },
        { sizeLabel: 'L', measurements: { chest: 112, waist: 102, shoulder: 48, sleeve: 66 } },
        { sizeLabel: 'XL', measurements: { chest: 118, waist: 108, shoulder: 50, sleeve: 68 } },
      ],
      hasPublishedMeasurements: true,
      dataSource: 'ai_extracted',
    };

    return {
      response: {
        text: () => JSON.stringify(defaultProduct),
      },
    };
  }
}

/**
 * Normalizes input measurements:
 * - Detects inches and converts to cm (val * 2.54)
 * - Rounds to 1 decimal place
 * - Filters out zero and negative values
 * - Maps multilingual header keys (Spanish/French)
 */
export function normalizeDimensionValue(val: number | string, isInchHint = false): number | undefined {
  if (typeof val === 'string') {
    if (val.trim().startsWith('-')) return undefined;
    const isInch = isInchHint || val.includes('"') || val.toLowerCase().includes('in');
    const numMatch = val.match(/(-?[\d.]+)/);
    if (!numMatch) return undefined;
    let n = parseFloat(numMatch[1]);
    if (isNaN(n) || n <= 0) return undefined;
    if (isInch) n = n * 2.54;
    return Math.round(n * 10) / 10;
  }
  if (typeof val === 'number') {
    if (val <= 0) return undefined;
    const finalVal = isInchHint ? val * 2.54 : val;
    return Math.round(finalVal * 10) / 10;
  }
  return undefined;
}

export function mapMultilingualDimensionKey(rawKey: string): string {
  const k = rawKey.toLowerCase().trim();
  if (k.includes('chest') || k.includes('bust') || k.includes('pecho') || k.includes('poitrine') || k.includes('brust')) {
    return 'chest';
  }
  if (k.includes('waist') || k.includes('cintura') || k.includes('taille') || k.includes('bund')) {
    return 'waist';
  }
  if (k.includes('hip') || k.includes('hips') || k.includes('cadera') || k.includes('hanche') || k.includes('hufte')) {
    return 'hip';
  }
  if (k.includes('shoulder') || k.includes('hombro') || k.includes('epaule') || k.includes('schulter')) {
    return 'shoulder';
  }
  if (k.includes('sleeve') || k.includes('manga') || k.includes('manche') || k.includes('armel')) {
    return 'sleeve';
  }
  if (k.includes('inseam') || k.includes('entrepierna') || k.includes('entrejambe') || k.includes('schritt')) {
    return 'inseam';
  }
  if (k.includes('length') || k.includes('largo') || k.includes('longueur') || k.includes('lange')) {
    return 'length';
  }
  return k;
}

/**
 * Robust JSON extraction and normalization from raw Gemini text responses
 */
export function parseGeminiTextToProduct(
  responseText: string,
  context: { rawText?: string; title?: string; brand?: string; garmentType?: GarmentType } = {}
): GarmentProduct {
  // 1. Strip markdown fences if present
  let cleanText = responseText.trim();
  if (cleanText.startsWith('```json')) {
    cleanText = cleanText.replace(/^```json\s*/, '').replace(/```$/, '').trim();
  } else if (cleanText.startsWith('```')) {
    cleanText = cleanText.replace(/^```\s*/, '').replace(/```$/, '').trim();
  }

  // 2. Parse JSON
  const parsed = JSON.parse(cleanText);

  // 3. Extract and normalize availableSizes
  const rawSizes: any[] = parsed.availableSizes || parsed.sizes || [];
  const normalizedSizes: GarmentSize[] = [];
  const seenLabels = new Set<string>();

  for (const s of rawSizes) {
    const sizeLabel = String(s.sizeLabel || s.size || s.label || '').trim();
    if (!sizeLabel || seenLabels.has(sizeLabel)) continue;
    seenLabels.add(sizeLabel);

    const measurements: Record<string, number> = {};
    const rawMeasurements = s.measurements || s;

    for (const [key, rawVal] of Object.entries(rawMeasurements)) {
      if (['sizeLabel', 'size', 'label'].includes(key)) continue;
      const normalizedKey = mapMultilingualDimensionKey(key);
      const isInch = typeof rawVal === 'string' && (rawVal.includes('"') || rawVal.includes('in'));
      const val = normalizeDimensionValue(rawVal as any, isInch);
      if (val !== undefined && val > 0) {
        measurements[normalizedKey] = val;
      }
    }

    if (Object.keys(measurements).length > 0) {
      normalizedSizes.push({
        sizeLabel,
        measurements,
      });
    }
  }

  if (normalizedSizes.length === 0) {
    throw new Error('Gemini output contained zero valid sizes with positive dimensions');
  }

  const garmentType = parsed.garmentType || context.garmentType || detectGarmentType(parsed.title || context.title || '', context.rawText || '');

  return {
    id: parsed.id || `garment-ai-${Date.now()}`,
    url: parsed.url || '',
    title: parsed.title || context.title || 'AI Parsed Garment',
    brand: parsed.brand || context.brand || 'Generic',
    imageUrl: parsed.imageUrl,
    garmentType,
    availableSizes: normalizedSizes,
    hasPublishedMeasurements: true,
    dataSource: 'ai_extracted',
    notes: 'Measurements extracted using Gemini AI parser.',
  };
}

/**
 * 3-Tier Parsing Cascade Engine:
 * Tier 1: Gemini AI Size Chart Parser
 * Tier 2: Cheerio Heuristic Table Scraper
 * Tier 3: Standard Grading Mock Fallback
 */
export async function execute3TierParserCascade(
  input: { text?: string; html?: string; url?: string },
  options: {
    geminiService?: MockGeminiService;
    hasApiKey?: boolean;
    timeoutMs?: number;
  } = {}
): Promise<GarmentProduct> {
  const hasApiKey = options.hasApiKey !== false;
  const gemini = options.geminiService || new MockGeminiService();

  // 1. Tier 1: Gemini AI
  if (hasApiKey) {
    try {
      const prompt = `Parse size chart: ${input.text || input.html || input.url}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 3000);

      const res = await gemini.generateContent(prompt, { signal: controller.signal });
      clearTimeout(timeout);

      const parsedProduct = parseGeminiTextToProduct(res.response.text(), {
        rawText: input.text || input.html,
      });
      return parsedProduct;
    } catch {
      // Gracefully cascade to Tier 2 on any Gemini error (401, 429, timeout, malformed)
    }
  }

  // 2. Tier 2: Cheerio HTML Table Scraper
  if (input.html && input.html.includes('<table')) {
    try {
      const $ = cheerio.load(input.html);
      const title = $('meta[property="og:title"]').attr('content') || $('title').text() || $('h1').first().text() || 'Scraped Garment';
      const brand = $('meta[property="og:site_name"]').attr('content') || $('.product-brand').text() || 'Scraped Brand';
      const garmentType = detectGarmentType(title);

      const extractedSizes: GarmentSize[] = [];
      $('table').each((_, table) => {
        const headers: string[] = [];
        $(table)
          .find('tr')
          .first()
          .find('th, td')
          .each((_, cell) => {
            headers.push($(cell).text().trim().toLowerCase());
          });

        $(table)
          .find('tr')
          .slice(1)
          .each((_, row) => {
            const cells: string[] = [];
            $(row)
              .find('th, td')
              .each((_, cell) => {
                cells.push($(cell).text().trim());
              });

            if (cells.length >= 2) {
              const label = cells[0];
              const measurements: Record<string, number> = {};

              headers.forEach((header, idx) => {
                if (idx > 0 && idx < cells.length) {
                  const mappedKey = mapMultilingualDimensionKey(header);
                  const isInch = cells[idx].includes('"') || header.includes('inch') || header.includes('(in)');
                  const val = normalizeDimensionValue(cells[idx], isInch);
                  if (val !== undefined && val > 0) {
                    measurements[mappedKey] = val;
                  }
                }
              });

              if (Object.keys(measurements).length > 0) {
                extractedSizes.push({ sizeLabel: label, measurements });
              }
            }
          });
      });

      if (extractedSizes.length > 0) {
        return {
          id: `garment-scraped-${Date.now()}`,
          url: input.url || '',
          title: title.trim(),
          brand: brand.trim(),
          garmentType,
          availableSizes: extractedSizes,
          hasPublishedMeasurements: true,
          dataSource: 'scraped',
          notes: 'Extracted automatically via Cheerio HTML table parser.',
        };
      }
    } catch {
      // Cascade to Tier 3 on Cheerio failure
    }
  }

  // 3. Tier 3: Standard Grading Mock Fallback
  const detectedType = detectGarmentType(input.text || input.html || input.url || '');
  return {
    id: `garment-fallback-${Date.now()}`,
    url: input.url || '',
    title: 'Standard Garment (Estimated)',
    brand: 'Standard Sizing',
    garmentType: detectedType,
    availableSizes: generateFallbackSizes(detectedType),
    hasPublishedMeasurements: false,
    dataSource: 'cached',
    notes: 'No explicit measurements published. Estimated standard sizing grading applied.',
  };
}
