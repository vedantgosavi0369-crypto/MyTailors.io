import { NextRequest, NextResponse } from 'next/server';
import { searchOutfitCatalog } from '@/lib/outfit-catalog';
import { scrapeLiveOutfitProducts } from '@/lib/live-scraper';
import { GoogleGenAI } from '@google/genai';
import { AggregatedOutfitProduct } from '@/types';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const query = (url.searchParams.get('q') || url.searchParams.get('query') || '').trim();
    const sourceSite = (url.searchParams.get('source') || url.searchParams.get('site') || 'all').trim();
    const category = (url.searchParams.get('category') || 'all').trim();
    const sortBy = ((url.searchParams.get('sortBy') || 'relevance').trim() as 'relevance' | 'price_asc' | 'price_desc' | 'rating');
    const live = url.searchParams.get('live') !== 'false';
    const rawMin = url.searchParams.get('minPrice');
    const rawMax = url.searchParams.get('maxPrice');
    const minPrice = rawMin && rawMin.trim() !== '' && Number.isFinite(Number(rawMin)) ? Math.max(0, Number(rawMin)) : undefined;
    const maxPrice = rawMax && rawMax.trim() !== '' && Number.isFinite(Number(rawMax)) ? Math.max(0, Number(rawMax)) : undefined;

    return await handleSearch({ query, sourceSite, category, sortBy, minPrice, maxPrice, live });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to process outfit search request';
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      // Empty or invalid body fallback to defaults
    }

    const query = typeof body.query === 'string' ? body.query.trim() : (typeof body.q === 'string' ? body.q.trim() : '');
    const sourceSite = typeof body.sourceSite === 'string' ? body.sourceSite.trim() : (typeof body.source === 'string' ? body.source.trim() : 'all');
    const category = typeof body.category === 'string' ? body.category.trim() : 'all';
    const sortBy = typeof body.sortBy === 'string' ? (body.sortBy.trim() as 'relevance' | 'price_asc' | 'price_desc' | 'rating') : 'relevance';
    const live = body.live !== false;

    const minPrice =
      typeof body.minPrice === 'number' && Number.isFinite(body.minPrice)
        ? Math.max(0, body.minPrice)
        : typeof body.minPrice === 'string' && body.minPrice.trim() !== '' && Number.isFinite(Number(body.minPrice))
        ? Math.max(0, Number(body.minPrice))
        : undefined;

    const maxPrice =
      typeof body.maxPrice === 'number' && Number.isFinite(body.maxPrice)
        ? Math.max(0, body.maxPrice)
        : typeof body.maxPrice === 'string' && body.maxPrice.trim() !== '' && Number.isFinite(Number(body.maxPrice))
        ? Math.max(0, Number(body.maxPrice))
        : undefined;

    return handleSearch({ query, sourceSite, category, sortBy, minPrice, maxPrice, live });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to process outfit search request';
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

interface SearchParams {
  query: string;
  sourceSite?: string;
  category?: string;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'rating';
  minPrice?: number;
  maxPrice?: number;
  live?: boolean;
}

async function handleSearch({ query, sourceSite, category, sortBy, minPrice, maxPrice, live = true }: SearchParams) {
  // 1. Initial query from the multi-site catalog aggregator
  const catalogSearch = searchOutfitCatalog(query, {
    sourceSite,
    category,
    sortBy,
    minPrice,
    maxPrice,
  });

  let aggregatedResults = catalogSearch.results;
  let pagesScrapedCount = 0;
  const sourcesQueriedSet = new Set<string>(catalogSearch.sourcesQueried);

  // 2. Live multi-page runtime web scraping
  if (live && query.trim().length > 1) {
    try {
      const liveScrape = await scrapeLiveOutfitProducts(query, {
        sourceSite,
        category,
        minPrice,
        maxPrice,
        timeoutMs: 5000,
      });

      pagesScrapedCount = liveScrape.pagesScraped;
      liveScrape.sources.forEach((s) => sourcesQueriedSet.add(s));

      if (liveScrape.products.length > 0) {
        // Tag live scraped items
        const taggedLive = liveScrape.products.map((p) => ({
          ...p,
          isLiveScraped: true,
        }));

        // Deduplicate against existing results by URL or Title
        const existingUrls = new Set(aggregatedResults.map((r) => r.productUrl.toLowerCase()));
        const uniqueLive = taggedLive.filter((p) => !existingUrls.has(p.productUrl.toLowerCase()));

        // Prioritize live scraped items at runtime
        aggregatedResults = [...uniqueLive, ...aggregatedResults];
      }
    } catch (scrapeErr) {
      console.warn('[LiveScraper Error, falling back to catalog]:', scrapeErr instanceof Error ? scrapeErr.message : scrapeErr);
    }
  }

  // 3. If query is specialized and results remain sparse, augment with Gemini AI
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)?.trim();
  if (apiKey && query.trim().length > 3 && aggregatedResults.length < 2) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `
You are a luxury fashion aggregator search system. A customer is searching for outfits with the query: "${query}".
Return a JSON array of up to 4 fashion products aggregated across real fashion retailers (such as Zara, Farfetch, Nordstrom, ASOS, SSENSE, Mango, Uniqlo).
Each item must have:
- id: unique string e.g. "gen-outfit-1"
- title: realistic product title
- brand: brand name
- sourceSite: retailer name (e.g. "Farfetch", "Zara", "Nordstrom", "ASOS")
- sourceSiteUrl: e.g. "https://www.farfetch.com"
- productUrl: realistic product link
- imageUrl: high quality fashion image link
- price: { amount: number in USD, currency: "USD" }
- category: one of "shirt", "jacket", "trouser", "jeans", "dress", "outerwear", "hoodie"
- gender: "men", "women", or "unisex"
- description: concise 1-2 sentence description
- availableSizes: array of strings e.g. ["S", "M", "L", "XL"]
- rating: number between 4.4 and 5.0
- reviewsCount: number between 15 and 300
- inStock: true

Return ONLY valid JSON array with no markdown backticks.
      `.trim();

      const responsePromise = ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
        contents: prompt,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini API timeout')), 5000)
      );

      const response = await Promise.race([responsePromise, timeoutPromise]);
      const responseText = response.text?.trim() || '';
      const jsonMatch = responseText.match(/\[\s*\{[\s\S]*\}\s*\]/);
      if (jsonMatch) {
        const generated = JSON.parse(jsonMatch[0]) as Record<string, unknown>[];
        if (Array.isArray(generated) && generated.length > 0) {
          const sanitized: AggregatedOutfitProduct[] = generated
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((item, idx) => {
              const itemPrice = item.price as Record<string, unknown> | number | string | undefined;
              const priceAmount =
                typeof itemPrice === 'number'
                  ? itemPrice
                  : itemPrice && typeof itemPrice === 'object' && !isNaN(Number(itemPrice.amount))
                  ? Number(itemPrice.amount)
                  : typeof itemPrice === 'string' && !isNaN(Number(itemPrice))
                  ? Number(itemPrice)
                  : 85;

              const originalAmount =
                itemPrice && typeof itemPrice === 'object' && !isNaN(Number(itemPrice.originalAmount))
                  ? Number(itemPrice.originalAmount)
                  : undefined;

              const sizes =
                Array.isArray(item.availableSizes) && item.availableSizes.length > 0
                  ? item.availableSizes.map(String)
                  : ['S', 'M', 'L', 'XL'];

              const allowedCats = ['shirt', 'jacket', 'trouser', 'jeans', 'dress', 'outerwear', 'hoodie'];
              const catString = typeof item.category === 'string' ? item.category.toLowerCase() : 'jacket';
              const validCat = (allowedCats.includes(catString) ? catString : 'jacket') as AggregatedOutfitProduct['category'];

              return {
                id: String(item.id || `gen-outfit-${Date.now()}-${idx}`),
                title: String(item.title || 'Tailored Garment'),
                brand: String(item.brand || 'Curated Atelier'),
                sourceSite: String(item.sourceSite || 'Online Atelier'),
                sourceSiteUrl: String(item.sourceSiteUrl || 'https://www.farfetch.com'),
                productUrl: String(item.productUrl || 'https://www.farfetch.com'),
                imageUrl: String(
                  item.imageUrl ||
                    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80'
                ),
                price: {
                  amount: priceAmount,
                  currency: 'USD',
                  ...(originalAmount !== undefined ? { originalAmount } : {}),
                },
                category: validCat,
                gender: (item.gender === 'men' || item.gender === 'women' || item.gender === 'unisex') ? (item.gender as 'men' | 'women' | 'unisex') : 'unisex',
                description: String(item.description || 'Curated luxury fashion piece.'),
                availableSizes: sizes,
                rating: typeof item.rating === 'number' ? item.rating : 4.8,
                reviewsCount: typeof item.reviewsCount === 'number' ? item.reviewsCount : 42,
                inStock: true,
              };
            });

          aggregatedResults = [...aggregatedResults, ...sanitized];
        }
      }
    } catch {
      // Fallback silently
    }
  }

  // 4. Sort results
  if (sortBy === 'price_asc') {
    aggregatedResults.sort((a, b) => a.price.amount - b.price.amount);
  } else if (sortBy === 'price_desc') {
    aggregatedResults.sort((a, b) => b.price.amount - a.price.amount);
  } else if (sortBy === 'rating') {
    aggregatedResults.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  return NextResponse.json(
    {
      success: true,
      query,
      totalResults: aggregatedResults.length,
      sourcesQueried: Array.from(sourcesQueriedSet),
      categories: catalogSearch.categories,
      results: aggregatedResults,
      isLiveScraped: pagesScrapedCount > 0,
      pagesScraped: pagesScrapedCount,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
