import { NextRequest, NextResponse } from 'next/server';
import { parseProductWithFallback } from '@/lib/gemini-parser';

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
    let body: Record<string, unknown> | undefined;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON in request body' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { url, text, html } = body || {};

    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    const cleanText = typeof text === 'string' ? text.trim() : '';
    const cleanHtml = typeof html === 'string' ? html.trim() : '';

    if (!cleanUrl && !cleanText && !cleanHtml) {
      return NextResponse.json(
        { success: false, error: 'At least one input (url, text, or html) is required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const result = await parseProductWithFallback({
      url: cleanUrl || undefined,
      text: cleanText || undefined,
      html: cleanHtml || undefined,
    });

    return NextResponse.json(result, { status: 200, headers: CORS_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to parse product data';
    console.error('Error in /api/parse-product:', err);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
