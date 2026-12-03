import { BrandCalibrationResult, FitFeedback, GarmentType } from '@/types';

// In-memory feedback repository for session and API state
let inMemoryFeedbackStore: FitFeedback[] = [];

/**
 * Records a fit feedback item into the calibration store.
 */
export function recordFeedbackCalibration(feedback: FitFeedback): void {
  if (!feedback) return;

  const record: FitFeedback = {
    ...feedback,
    id: feedback.id || `feedback-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    createdAt: feedback.createdAt || new Date().toISOString(),
  };

  inMemoryFeedbackStore.unshift(record);

  // If in browser environment, keep localStorage in sync
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('trialroom_fit_feedback_v1');
      const list: FitFeedback[] = stored ? JSON.parse(stored) : [];
      if (!list.some((f) => f.id === record.id)) {
        list.unshift(record);
        localStorage.setItem('trialroom_fit_feedback_v1', JSON.stringify(list));
      }
    } catch {
      // Safe fallback
    }
  }
}

/**
 * Returns all feedbacks currently registered in the calibration store.
 */
export function getCalibrationFeedbacks(): FitFeedback[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('trialroom_fit_feedback_v1');
      if (stored) {
        const parsed: FitFeedback[] = JSON.parse(stored);
        const seen = new Set(inMemoryFeedbackStore.map((f) => f.id));
        for (const item of parsed) {
          if (!seen.has(item.id)) {
            inMemoryFeedbackStore.push(item);
            seen.add(item.id);
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }
  return [...inMemoryFeedbackStore];
}

/**
 * Clears in-memory feedback store (primarily for test isolation).
 */
export function clearCalibrationFeedbacks(): void {
  inMemoryFeedbackStore = [];
}

/**
 * Calculates dynamic brand calibration offset from feedback data.
 *
 * Mathematical model:
 * - Each 'too_small' rating adds +1.5 cm ease demand (brand runs small).
 * - Each 'too_large' rating subtracts -1.5 cm ease demand (brand runs roomy).
 * - Each 'perfect' rating dampens the offset towards 0.
 * - Clamped strictly to [-3.5 cm, +3.5 cm] and rounded to 1 decimal place.
 * - When sampleCount is 0, returns offset = 0, confidence = 'none'.
 */
export function calculateBrandCalibrationOffset(
  brand: string,
  garmentType?: GarmentType,
  feedbacks?: FitFeedback[]
): BrandCalibrationResult {
  const allFeedbacks = feedbacks || getCalibrationFeedbacks();

  if (!brand || allFeedbacks.length === 0) {
    return {
      offset: 0,
      sampleCount: 0,
      confidence: 'none',
      note: 'No calibration data available for brand.',
    };
  }

  const normalizedBrand = brand.trim().toLowerCase();
  const brandFeedbacks = allFeedbacks.filter(
    (f) => f.brand && f.brand.trim().toLowerCase() === normalizedBrand
  );

  let targetFeedbacks = brandFeedbacks;

  if (garmentType) {
    const typeSpecific = brandFeedbacks.filter((f) => f.garmentType === garmentType);
    if (typeSpecific.length > 0) {
      targetFeedbacks = typeSpecific;
    } else {
      // If no specific garment type match exists, check for brand-level feedbacks with no garmentType
      const untyped = brandFeedbacks.filter((f) => !f.garmentType);
      if (untyped.length > 0) {
        targetFeedbacks = untyped;
      } else {
        // Brand & garmentType isolation: no relevant feedback for this combination
        targetFeedbacks = [];
      }
    }
  }

  const sampleCount = targetFeedbacks.length;

  if (sampleCount === 0) {
    return {
      offset: 0,
      sampleCount: 0,
      confidence: 'none',
      note: `No fit feedback recorded for ${brand}${garmentType ? ` (${garmentType})` : ''} yet.`,
    };
  }

  let tooSmallCount = 0;
  let tooLargeCount = 0;
  let perfectCount = 0;

  for (const f of targetFeedbacks) {
    if (f.rating === 'too_small') tooSmallCount++;
    else if (f.rating === 'too_large') tooLargeCount++;
    else if (f.rating === 'perfect') perfectCount++;
  }

  const netCount = tooSmallCount - tooLargeCount;
  const dampingFactor = 1 + perfectCount * 0.5;
  const rawOffset = (netCount * 1.5) / dampingFactor;

  // Strict clamp [-3.5, +3.5]
  const clampedOffset = Math.max(-3.5, Math.min(3.5, rawOffset));
  const rounded = Math.round(clampedOffset * 10) / 10;
  const offset = Object.is(rounded, -0) ? 0 : rounded;

  let confidence: 'none' | 'low' | 'medium' | 'high' = 'none';
  if (sampleCount <= 2) {
    confidence = 'low';
  } else if (sampleCount <= 5) {
    confidence = 'medium';
  } else {
    confidence = 'high';
  }

  let note: string;
  if (offset > 0) {
    note = `${brand} runs small (+${offset} cm ease offset applied).`;
  } else if (offset < 0) {
    note = `${brand} runs large (${offset} cm ease offset applied).`;
  } else {
    note = `${brand} fits true to size based on ${sampleCount} fit review${sampleCount > 1 ? 's' : ''}.`;
  }

  return {
    offset,
    sampleCount,
    confidence,
    note,
  };
}

/**
 * Gets the current calibration offset for a brand and optional garment type
 * from the active calibration repository.
 */
export function getBrandCalibrationOffset(
  brand: string,
  garmentType?: GarmentType
): BrandCalibrationResult {
  return calculateBrandCalibrationOffset(brand, garmentType);
}
