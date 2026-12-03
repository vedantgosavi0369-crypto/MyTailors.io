import { NextRequest, NextResponse } from 'next/server';
import { parseProductWithFallback } from '@/lib/gemini-parser';
import { z } from 'zod';
import { apiError } from '@/lib/api';
import { checkRateLimit } from '@/lib/rate-limit';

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

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rate = checkRateLimit(`parse-product:${ip}`, 10);
    if (!rate.allowed) return apiError('RATE_LIMITED', `Too many requests. Retry in ${rate.retryAfter} seconds.`, 429);
    let body: Record<string, unknown> | undefined;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON in request body' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const parsed = z.object({ url: z.string().url().optional(), text: z.string().max(35_000).optional(), html: z.string().max(2_000_000).optional() }).safeParse(body || {});
    if (!parsed.success) return apiError('INVALID_REQUEST', 'Provide a valid product URL, text, or HTML.', 400);
    const { url, text, html } = parsed.data;

    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    const cleanText = typeof text === 'string' ? text.trim() : '';
    const cleanHtml = typeof html === 'string' ? html.trim() : '';

    if (!cleanUrl && !cleanText && !cleanHtml) {
      return apiError('INVALID_REQUEST', 'At least one input (url, text, or html) is required', 400);
    }

    const result = await parseProductWithFallback({
      url: cleanUrl || undefined,
      text: cleanText || undefined,
      html: cleanHtml || undefined,
    });

    return NextResponse.json(result, { status: 200, headers: CORS_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to parse product data';
    const code = typeof err === 'object' && err && 'code' in err ? String(err.code) : message.startsWith('NEEDS_MANUAL_ENTRY') ? 'NEEDS_MANUAL_ENTRY' : 'PARSE_FAILED';
    const status = code === 'NEEDS_MANUAL_ENTRY' || code === 'FETCH_BLOCKED' ? 422 : 500;
    console.error('[parse-product]', { code, message });
    return NextResponse.json(
      { success: false, error: message, code },
      { status, headers: CORS_HEADERS }
    );
  }
}
