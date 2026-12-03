import * as cheerio from 'cheerio';
import type { GarmentSize, GarmentType } from '@/types';
import { detectGarmentType, normalizeToCm } from '@/lib/gemini-parser';

export interface StructuredProduct { title: string; brand: string; imageUrl?: string; garmentType: GarmentType; sizes: GarmentSize[]; basis: 'garment_flat' | 'garment_circumference' | 'unknown'; }

export function parseStructuredProduct(html: string): StructuredProduct | null {
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || $('title').text().trim() || $('h1').first().text().trim();
  const brand = $('meta[property="product:brand"]').attr('content') || $('meta[itemprop="brand"]').attr('content') || $('meta[property="og:site_name"]').attr('content') || 'Online Store';
  const imageUrl = $('meta[property="og:image"]').attr('content');
  const candidates: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => { try { candidates.push(JSON.parse($(el).text())); } catch { /* Ignore malformed third-party JSON-LD. */ } });
  const rows: GarmentSize[] = [];
  const addVariant = (item: Record<string, unknown>) => {
    const label = typeof item.name === 'string' ? item.name : typeof item.size === 'string' ? item.size : undefined;
    const measurements = item.measurements;
    if (!label || !measurements || typeof measurements !== 'object') return;
    const values: Record<string, number> = {};
    for (const [key, raw] of Object.entries(measurements as Record<string, unknown>)) {
      const mapped = key.toLowerCase().includes('chest') ? 'chest' : key.toLowerCase().includes('waist') ? 'waist' : key.toLowerCase().includes('hip') ? 'hip' : key.toLowerCase().includes('inseam') ? 'inseam' : null;
      if (mapped) { const value = normalizeToCm(String(raw), mapped); if (value) values[mapped] = value; }
    }
    if (Object.keys(values).length) rows.push({ sizeLabel: label, measurements: values });
  };
  const visit = (value: unknown) => { if (!value || typeof value !== 'object') return; if (Array.isArray(value)) return value.forEach(visit); const item = value as Record<string, unknown>; if (item['@type'] === 'ProductGroup' || item['@type'] === 'Product') addVariant(item); if (Array.isArray(item.hasVariant)) item.hasVariant.forEach(visit); };
  candidates.forEach(visit);
  if (!rows.length) return null;
  const text = $('body').text().toLowerCase();
  const basis = /flat|pit\s*to\s*pit|half[- ]?waist/.test(text) ? 'garment_flat' : /circumference|around chest|body measurement/.test(text) ? 'garment_circumference' : 'unknown';
  return { title: title || 'Garment Product', brand, imageUrl, garmentType: detectGarmentType(title, $('meta[property="og:description"]').attr('content') || ''), sizes: rows, basis };
}
