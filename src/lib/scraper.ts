import * as cheerio from 'cheerio';
import { DEMO_GARMENT_PRODUCTS } from './constants';
import { GarmentProduct, GarmentSize, GarmentType } from '../types';

export function detectGarmentType(title: string, description: string = ''): GarmentType {
  const text = `${title} ${description}`.toLowerCase();

  if (text.includes('jeans') || text.includes('denim')) return 'jeans';
  if (text.includes('trouser') || text.includes('pant') || text.includes('chino') || text.includes('slack')) return 'trouser';
  if (text.includes('shorts')) return 'shorts';
  if (text.includes('hoodie') || text.includes('sweatshirt')) return 'hoodie';
  if (text.includes('jacket') || text.includes('coat') || text.includes('blazer')) return 'jacket';
  if (text.includes('t-shirt') || text.includes('tee') || text.includes('t shirt')) return 't-shirt';
  if (text.includes('dress') || text.includes('gown')) return 'dress';
  if (text.includes('shirt') || text.includes('oxford') || text.includes('button')) return 'shirt';

  return 'shirt';
}

function normalizeToCm(valStr: string | number): number | undefined {
  if (typeof valStr === 'number') return valStr;
  if (!valStr) return undefined;

  const clean = valStr.toString().trim();
  const numMatch = clean.match(/([\d.]+)/);
  if (!numMatch) return undefined;

  let val = parseFloat(numMatch[1]);
  if (isNaN(val)) return undefined;

  // Check if string denotes inches
  if (clean.includes('"') || clean.toLowerCase().includes('in') || clean.toLowerCase().includes('inch')) {
    val = val * 2.54;
  } else if (val < 25 && !clean.toLowerCase().includes('cm')) {
    // If number is small like 14, 15, 16, 32, it could be inches
    if (val < 20) {
      val = val * 2.54;
    }
  }

  return Math.round(val * 10) / 10;
}

export async function parseProductUrl(url: string): Promise<GarmentProduct> {
  // 1. Check in-memory/cached garment database first (FR-31, FR-32)
  const cached = DEMO_GARMENT_PRODUCTS.find((p) =>
    url.toLowerCase().includes(p.url.toLowerCase()) || url.toLowerCase().includes(p.id.toLowerCase())
  );
  if (cached) {
    return cached;
  }

  try {
    const parsedUrl = new URL(url);
    const domain = parsedUrl.hostname.replace('www.', '');

    // Fetch product page with standard headers
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch page: HTTP ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Extract OpenGraph and standard metadata
    const ogTitle = $('meta[property="og:title"]').attr('content') || $('title').text() || 'Garment Product';
    const ogImage =
      $('meta[property="og:image"]').attr('content') ||
      $('img[src*="product"]').first().attr('src') ||
      $('img').first().attr('src') ||
      '';
    const ogSiteName = $('meta[property="og:site_name"]').attr('content') || domain.split('.')[0];
    const ogDescription = $('meta[property="og:description"]').attr('content') || '';

    const garmentType = detectGarmentType(ogTitle, ogDescription);

    // Attempt to extract size chart tables
    const extractedSizes: GarmentSize[] = [];
    $('table').each((_, table) => {
      const tableText = $(table).text().toLowerCase();
      if (
        tableText.includes('chest') ||
        tableText.includes('waist') ||
        tableText.includes('length') ||
        tableText.includes('size')
      ) {
        // Parse rows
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
                  const val = normalizeToCm(cells[idx]);
                  if (val) {
                    if (header.includes('chest') || header.includes('bust')) measurements.chest = val;
                    if (header.includes('waist')) measurements.waist = val;
                    if (header.includes('hip')) measurements.hip = val;
                    if (header.includes('shoulder')) measurements.shoulder = val;
                    if (header.includes('sleeve')) measurements.sleeve = val;
                    if (header.includes('inseam')) measurements.inseam = val;
                    if (header.includes('length')) measurements.length = val;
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
          });
      }
    });

    const hasMeasurements = extractedSizes.length > 0;

    return {
      id: `garment-${Date.now()}`,
      url,
      title: ogTitle.trim(),
      brand: ogSiteName.charAt(0).toUpperCase() + ogSiteName.slice(1),
      imageUrl: ogImage.startsWith('//') ? `https:${ogImage}` : ogImage,
      garmentType,
      availableSizes: hasMeasurements ? extractedSizes : generateFallbackSizes(garmentType),
      hasPublishedMeasurements: hasMeasurements,
      dataSource: hasMeasurements ? 'scraped' : 'cached',
      notes: hasMeasurements
        ? 'Measurements extracted automatically from page table.'
        : 'Brand has not published explicit size chart in HTML. Estimated standard grading used.',
    };
  } catch (err: any) {
    // If fetching fails or site is protected by anti-bot, synthesize clean product with fallback
    const titleMatch = url.split('/').filter(Boolean).pop()?.replace(/[-_]/g, ' ') || 'Online Garment';
    const cleanTitle = titleMatch.charAt(0).toUpperCase() + titleMatch.slice(1);
    const garmentType = detectGarmentType(cleanTitle);

    return {
      id: `garment-${Date.now()}`,
      url,
      title: cleanTitle,
      brand: 'Online Store',
      garmentType,
      availableSizes: generateFallbackSizes(garmentType),
      hasPublishedMeasurements: false,
      dataSource: 'cached',
      notes: `Could not directly scrape measurements (${err.message || 'Page blocked'}). Standard sizing estimates provided.`,
    };
  }
}

export function generateFallbackSizes(garmentType: GarmentType): GarmentSize[] {
  if (garmentType === 'trouser' || garmentType === 'jeans' || garmentType === 'shorts') {
    return [
      { sizeLabel: '30', measurements: { waist: 79, hip: 96, inseam: 80 } },
      { sizeLabel: '32', measurements: { waist: 84, hip: 101, inseam: 81 } },
      { sizeLabel: '34', measurements: { waist: 89, hip: 106, inseam: 81 } },
      { sizeLabel: '36', measurements: { waist: 94, hip: 111, inseam: 82 } },
    ];
  }

  // Tops (shirts, t-shirts, jackets, hoodies)
  return [
    { sizeLabel: 'S', measurements: { chest: 98, shoulder: 44, sleeve: 62, length: 70 } },
    { sizeLabel: 'M', measurements: { chest: 104, shoulder: 46, sleeve: 64, length: 72 } },
    { sizeLabel: 'L', measurements: { chest: 110, shoulder: 48, sleeve: 65, length: 74 } },
    { sizeLabel: 'XL', measurements: { chest: 118, shoulder: 50, sleeve: 66, length: 76 } },
  ];
}
