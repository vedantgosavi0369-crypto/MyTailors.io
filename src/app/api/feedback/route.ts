import { NextRequest, NextResponse } from 'next/server';
import { FitFeedback, GarmentType } from '@/types';
import {
  recordFeedbackCalibration,
  getBrandCalibrationOffset,
  getCalibrationFeedbacks,
} from '@/lib/calibration';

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
    const feedback = (await req.json()) as FitFeedback;

    if (!feedback.rating || !feedback.profileId) {
      return NextResponse.json(
        { success: false, error: 'Rating and profile are required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    feedback.id = feedback.id || `feedback-${Date.now()}`;
    feedback.createdAt = feedback.createdAt || new Date().toISOString();
    feedback.garmentType = feedback.garmentType || undefined;

    // Record into calibration engine store
    recordFeedbackCalibration(feedback);

    const calibration = getBrandCalibrationOffset(feedback.brand, feedback.garmentType);

    return NextResponse.json(
      {
        success: true,
        message: 'Feedback received! Future recommendations will be calibrated.',
        feedback,
        calibration,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err: unknown) {
    console.error('Error in /api/feedback:', err);
    const message = err instanceof Error ? err.message : 'Failed to record feedback';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const brand = searchParams.get('brand');
  const garmentTypeParam = searchParams.get('garmentType');
  const garmentType = (garmentTypeParam as GarmentType) || undefined;

  const feedbacks = getCalibrationFeedbacks();

  if (brand) {
    const calibration = getBrandCalibrationOffset(brand, garmentType);
    return NextResponse.json(
      {
        success: true,
        brand,
        garmentType,
        calibration,
        feedbacks: feedbacks.filter(
          (f) => f.brand && f.brand.trim().toLowerCase() === brand.trim().toLowerCase()
        ),
        total: feedbacks.length,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(
    {
      success: true,
      feedbacks,
      total: feedbacks.length,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
