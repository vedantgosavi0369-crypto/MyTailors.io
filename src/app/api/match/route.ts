import { NextRequest, NextResponse } from 'next/server';
import { matchSize } from '@/lib/matching-engine';
import { GarmentProduct, UserProfile, FitPreference } from '@/types';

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
    const { profile, garment, fitPreference, calibrationEaseOffset } = (await req.json()) as {
      profile: UserProfile;
      garment: GarmentProduct;
      fitPreference?: FitPreference;
      calibrationEaseOffset?: number;
    };

    if (!profile || !garment) {
      return NextResponse.json(
        { success: false, error: 'Both profile and garment are required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const result = matchSize(profile, garment, fitPreference, calibrationEaseOffset);
    return NextResponse.json(
      {
        success: true,
        result,
        calibrationOffset: result.calibrationOffset ?? 0,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err: unknown) {
    console.error('Error in /api/match:', err);
    const message = err instanceof Error ? err.message : 'Failed to match size';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
