import {
  BodyMeasurements,
  ConfidenceLevel,
  EaseBreakdownItem,
  FitPreference,
  GarmentProduct,
  GarmentSize,
  GarmentType,
  MatchResult,
  SizeScoreItem,
  UserProfile,
} from '../types';
import { getBrandCalibrationOffset } from './calibration';

interface EaseConfig {
  target: [number, number]; // [minIdealEase, maxIdealEase] in cm
  acceptable: [number, number]; // [minAcceptable, maxAcceptable] in cm
  weight: number; // importance weight (0 to 1)
}

function getGarmentCategory(type: GarmentType): 'top' | 'bottom' | 'outerwear' | 'onepiece' {
  switch (type) {
    case 'shirt':
    case 't-shirt':
      return 'top';
    case 'trouser':
    case 'jeans':
    case 'shorts':
      return 'bottom';
    case 'jacket':
    case 'hoodie':
      return 'outerwear';
    case 'dress':
      return 'onepiece';
    default:
      return 'top';
  }
}

function getEaseConfig(
  category: 'top' | 'bottom' | 'outerwear' | 'onepiece',
  dimension: string,
  fitPreference: FitPreference
): EaseConfig {
  // Dimension ease targets based on garment category and fit preference
  if (category === 'top') {
    if (dimension === 'chest') {
      if (fitPreference === 'slim') return { target: [4, 8], acceptable: [2, 10], weight: 0.5 };
      if (fitPreference === 'loose') return { target: [14, 24], acceptable: [10, 28], weight: 0.5 };
      return { target: [8, 14], acceptable: [5, 18], weight: 0.5 }; // regular
    }
    if (dimension === 'waist') {
      if (fitPreference === 'slim') return { target: [4, 8], acceptable: [1, 12], weight: 0.2 };
      if (fitPreference === 'loose') return { target: [12, 22], acceptable: [8, 26], weight: 0.2 };
      return { target: [8, 15], acceptable: [4, 18], weight: 0.2 };
    }
    if (dimension === 'shoulder') {
      return { target: [-0.5, 2.5], acceptable: [-2, 4], weight: 0.2 };
    }
    if (dimension === 'sleeve') {
      return { target: [-1, 3], acceptable: [-3, 5], weight: 0.1 };
    }
  }

  if (category === 'outerwear') {
    if (dimension === 'chest') {
      if (fitPreference === 'slim') return { target: [8, 12], acceptable: [5, 15], weight: 0.5 };
      if (fitPreference === 'loose') return { target: [16, 26], acceptable: [12, 30], weight: 0.5 };
      return { target: [12, 18], acceptable: [8, 22], weight: 0.5 }; // regular
    }
    if (dimension === 'shoulder') {
      return { target: [0, 3], acceptable: [-1.5, 5], weight: 0.3 };
    }
    if (dimension === 'sleeve') {
      return { target: [0, 4], acceptable: [-2, 6], weight: 0.2 };
    }
  }

  if (category === 'bottom') {
    if (dimension === 'waist') {
      if (fitPreference === 'slim') return { target: [0, 2], acceptable: [-0.5, 3], weight: 0.6 };
      if (fitPreference === 'loose') return { target: [2.5, 6], acceptable: [1.5, 8], weight: 0.6 };
      return { target: [1, 3.5], acceptable: [0, 5], weight: 0.6 }; // regular
    }
    if (dimension === 'hip') {
      if (fitPreference === 'slim') return { target: [3, 6], acceptable: [1, 9], weight: 0.25 };
      if (fitPreference === 'loose') return { target: [10, 18], acceptable: [7, 22], weight: 0.25 };
      return { target: [6, 11], acceptable: [3, 14], weight: 0.25 };
    }
    if (dimension === 'inseam') {
      return { target: [-2, 2], acceptable: [-5, 5], weight: 0.15 };
    }
  }

  // Fallback default
  return { target: [2, 8], acceptable: [-2, 14], weight: 0.2 };
}

interface DimensionScore {
  dimension: string;
  userValue: number;
  garmentValue: number;
  ease: number;
  targetRange: [number, number];
  score: number; // 0 to 100
  status: 'tight' | 'ideal' | 'loose' | 'missing';
  comment: string;
}

function evaluateDimension(
  dimension: string,
  userVal: number,
  garmentVal: number | undefined,
  category: 'top' | 'bottom' | 'outerwear' | 'onepiece',
  fitPreference: FitPreference,
  calibrationOffset: number = 0
): DimensionScore {
  if (garmentVal === undefined || isNaN(garmentVal)) {
    return {
      dimension,
      userValue: userVal,
      garmentValue: 0,
      ease: 0,
      targetRange: [0, 0],
      score: 50,
      status: 'missing',
      comment: 'Not specified in size chart',
    };
  }

  const ease = Math.round((garmentVal - userVal) * 10) / 10;
  const config = getEaseConfig(category, dimension, fitPreference);

  // Circumference dimensions are adjusted by brand calibration ease offset
  const isCircumference = ['chest', 'waist', 'hip', 'thigh', 'neck'].includes(
    dimension.toLowerCase()
  );
  const dimOffset = isCircumference ? calibrationOffset : 0;

  const minTarget = config.target[0] + dimOffset;
  const maxTarget = config.target[1] + dimOffset;
  const minAcceptable = config.acceptable[0] + dimOffset;
  const maxAcceptable = config.acceptable[1] + dimOffset;

  const targetRange: [number, number] = [
    Math.round(minTarget * 10) / 10,
    Math.round(maxTarget * 10) / 10,
  ];

  // Severe penalty if garment is smaller than human body where non-stretch matters
  if (ease < minAcceptable) {
    const deficit = minAcceptable - ease;
    // Exponential drop off for too tight
    const score = Math.max(0, Math.round(50 - deficit * 15));
    return {
      dimension,
      userValue: userVal,
      garmentValue: garmentVal,
      ease,
      targetRange,
      score,
      status: 'tight',
      comment: `${Math.abs(Math.round((minTarget - ease) * 10) / 10)} cm tighter than target for ${fitPreference} fit${dimOffset !== 0 ? ' (calibrated)' : ''}`,
    };
  }

  if (ease > maxAcceptable) {
    const excess = ease - maxAcceptable;
    const score = Math.max(10, Math.round(65 - excess * 6));
    return {
      dimension,
      userValue: userVal,
      garmentValue: garmentVal,
      ease,
      targetRange,
      score,
      status: 'loose',
      comment: `${Math.round(excess * 10) / 10} cm roomier than recommended for ${fitPreference} fit${dimOffset !== 0 ? ' (calibrated)' : ''}`,
    };
  }

  // Inside acceptable! Check if inside prime target
  if (ease >= minTarget && ease <= maxTarget) {
    const midpoint = (minTarget + maxTarget) / 2;
    const dist = Math.abs(ease - midpoint);
    const score = Math.round(100 - dist * 3);
    return {
      dimension,
      userValue: userVal,
      garmentValue: garmentVal,
      ease,
      targetRange,
      score,
      status: 'ideal',
      comment: `Optimal ease (+${ease} cm) for ${fitPreference} fit${dimOffset !== 0 ? ` (calibrated ${dimOffset > 0 ? `+${dimOffset}` : dimOffset}cm)` : ''}`,
    };
  }

  // Slightly outside ideal but within acceptable
  return {
    dimension,
    userValue: userVal,
    garmentValue: garmentVal,
    ease,
    targetRange,
    score: 80,
    status: ease < minTarget ? 'tight' : 'loose',
    comment: `Acceptable ease (+${ease} cm)${dimOffset !== 0 ? ' (calibrated)' : ''}`,
  };
}

export function matchSize(
  profile: UserProfile,
  garment: GarmentProduct,
  overrideFitPreference?: FitPreference,
  calibrationEaseOffset?: number
): MatchResult {
  const fitPref = overrideFitPreference || profile.defaultFitPreference || 'regular';
  const category = getGarmentCategory(garment.garmentType);
  const user = profile.measurements;

  // Resolve brand calibration offset if not explicitly provided
  const garmentType = garment.garmentType || (garment as any).type;
  const effectiveCalibrationOffset =
    typeof calibrationEaseOffset === 'number'
      ? calibrationEaseOffset
      : getBrandCalibrationOffset(garment.brand, garmentType).offset;

  const relevantDimensions = category === 'bottom'
    ? ['waist', 'hip', 'inseam']
    : ['chest', 'shoulder', 'sleeve', 'waist'];

  if (!garment.availableSizes || garment.availableSizes.length === 0) {
    return {
      garmentId: garment.id || 'unknown',
      profileId: profile.id,
      profileName: profile.name,
      fitPreference: fitPref,
      recommendedSize: 'N/A',
      alternativeSize: null,
      confidence: 'Low',
      confidenceReason: 'No sizes or measurements available for this garment.',
      explanation: 'No size data was provided to compute a recommendation.',
      fitScore: 0,
      easeBreakdown: [],
      allSizesComparison: [],
      calibrationOffset: effectiveCalibrationOffset,
      calculatedAt: new Date().toISOString(),
    };
  }

  const sizeEvaluations: Array<{
    size: GarmentSize;
    overallScore: number;
    breakdowns: DimensionScore[];
    primaryEase: number;
    hasCriticalTightness: boolean;
  }> = [];

  for (const size of garment.availableSizes) {
    const breakdowns: DimensionScore[] = [];
    let weightedScoreSum = 0;
    let totalWeight = 0;
    let hasCriticalTightness = false;

    for (const dim of relevantDimensions) {
      const userVal = (user as any)[dim];
      const garmentVal = size.measurements[dim];

      if (userVal !== undefined && userVal > 0) {
        const dimScore = evaluateDimension(
          dim,
          userVal,
          garmentVal,
          category,
          fitPref,
          effectiveCalibrationOffset
        );
        breakdowns.push(dimScore);

        if (dimScore.status !== 'missing') {
          const config = getEaseConfig(category, dim, fitPref);
          weightedScoreSum += dimScore.score * config.weight;
          totalWeight += config.weight;

          // Critical dimensions cannot be suffocating
          if ((dim === 'waist' || dim === 'chest') && dimScore.status === 'tight' && dimScore.score < 40) {
            hasCriticalTightness = true;
          }
        }
      }
    }

    let overallScore = totalWeight > 0 ? Math.round(weightedScoreSum / totalWeight) : 50;

    // Apply severe penalty if critical dimension is choking
    if (hasCriticalTightness) {
      overallScore = Math.min(overallScore, 35);
    }

    const primaryDim = category === 'bottom' ? 'waist' : 'chest';
    const primaryBreakdown = breakdowns.find((b) => b.dimension === primaryDim);
    const primaryEase = primaryBreakdown ? primaryBreakdown.ease : 0;

    sizeEvaluations.push({
      size,
      overallScore,
      breakdowns,
      primaryEase,
      hasCriticalTightness,
    });
  }

  // Sort sizes by overall score descending
  sizeEvaluations.sort((a, b) => b.overallScore - a.overallScore);

  const best = sizeEvaluations[0];
  const runnerUp = sizeEvaluations.length > 1 ? sizeEvaluations[1] : null;

  // Confidence calculation (FR-26 & FR-27)
  let confidence: ConfidenceLevel = 'High';
  let confidenceReason = 'Comprehensive size chart available with high dimensional congruence.';

  const primaryDim = category === 'bottom' ? 'waist' : 'chest';
  const bestPrimary = best?.breakdowns.find((b) => b.dimension === primaryDim);

  if (!garment.hasPublishedMeasurements || garment.availableSizes.length === 0) {
    confidence = 'Low';
    confidenceReason = 'Garment measurements are not fully published by the brand; estimated standard specs used.';
  } else if (!bestPrimary || bestPrimary.status === 'missing') {
    confidence = 'Low';
    confidenceReason = `Brand does not publish key ${primaryDim} dimensions for this garment.`;
  } else if (best.overallScore < 60) {
    confidence = 'Medium';
    confidenceReason = 'User body proportions fall in-between standard brand size grading.';
  } else if (runnerUp && Math.abs(best.overallScore - runnerUp.overallScore) <= 5) {
    confidence = 'Medium';
    confidenceReason = `Close match between ${best.size.sizeLabel} and ${runnerUp.size.sizeLabel}. Personal comfort preference will determine fit.`;
  }

  // Explainable plain-language generation (FR-22 & FR-23)
  const explanation = generateExplanation(
    profile.name,
    best.size.sizeLabel,
    garment,
    best.breakdowns,
    fitPref,
    runnerUp ? runnerUp.size.sizeLabel : null,
    runnerUp?.breakdowns || [],
    effectiveCalibrationOffset
  );

  // All sizes comparison matrix
  const allSizesComparison: SizeScoreItem[] = sizeEvaluations.map((item) => {
    let fitStatus: SizeScoreItem['fitStatus'] = 'Recommended';
    if (item.size.sizeLabel === best.size.sizeLabel) {
      fitStatus = 'Recommended';
    } else if (item.primaryEase < 2) {
      fitStatus = 'Too Tight';
    } else if (item.primaryEase < 6) {
      fitStatus = 'Snug';
    } else if (item.primaryEase > 18) {
      fitStatus = 'Oversized';
    } else {
      fitStatus = 'Relaxed';
    }

    return {
      sizeLabel: item.size.sizeLabel,
      score: item.overallScore,
      fitStatus,
      measurements: item.size.measurements,
    };
  });

  const easeBreakdown: EaseBreakdownItem[] = best.breakdowns.map((b) => ({
    dimension: b.dimension,
    userValue: b.userValue,
    garmentValue: b.garmentValue,
    diff: b.ease,
    targetEaseRange: b.targetRange,
    status: b.status,
    comment: b.comment,
  }));

  return {
    garmentId: garment.id,
    profileId: profile.id,
    profileName: profile.name,
    fitPreference: fitPref,
    recommendedSize: best.size.sizeLabel,
    alternativeSize: runnerUp && runnerUp.overallScore >= 60 ? runnerUp.size.sizeLabel : null,
    confidence,
    confidenceReason,
    explanation,
    fitScore: best.overallScore,
    easeBreakdown,
    allSizesComparison,
    calibrationOffset: effectiveCalibrationOffset,
    calculatedAt: new Date().toISOString(),
  };
}

function generateExplanation(
  profileName: string,
  recommendedSize: string,
  garment: GarmentProduct,
  breakdowns: DimensionScore[],
  fitPreference: FitPreference,
  runnerUpSize: string | null,
  runnerUpBreakdowns: DimensionScore[],
  calibrationOffset: number = 0
): string {
  const chest = breakdowns.find((b) => b.dimension === 'chest');
  const waist = breakdowns.find((b) => b.dimension === 'waist');
  const shoulder = breakdowns.find((b) => b.dimension === 'shoulder');
  const inseam = breakdowns.find((b) => b.dimension === 'inseam');

  const lines: string[] = [];

  if (chest && chest.status !== 'missing') {
    lines.push(
      `Size ${recommendedSize} is recommended because your chest is ${chest.userValue} cm and this ${garment.garmentType} measures ${chest.garmentValue} cm flat, providing ${chest.ease > 0 ? `+${chest.ease} cm` : `${chest.ease} cm`} of ease for a ${fitPreference} silhouette.`
    );
  } else if (waist && waist.status !== 'missing') {
    lines.push(
      `Size ${recommendedSize} is recommended because your waist is ${waist.userValue} cm and this garment's waistband measures ${waist.garmentValue} cm, offering ${waist.ease > 0 ? `+${waist.ease} cm` : `${waist.ease} cm`} of comfortable breathing room.`
    );
  } else {
    lines.push(`Size ${recommendedSize} yields the highest proportional alignment with your body measurements.`);
  }

  // Supporting dimension notes
  const notes: string[] = [];
  if (shoulder && shoulder.status !== 'missing') {
    notes.push(`Shoulder seam (${shoulder.garmentValue} cm vs your ${shoulder.userValue} cm) aligns naturally`);
  }
  if (inseam && inseam.status !== 'missing') {
    notes.push(`Inseam length (${inseam.garmentValue} cm vs your ${inseam.userValue} cm) provides ideal drape`);
  }

  if (notes.length > 0) {
    lines.push(`${notes.join(', and ')}.`);
  }

  // Calibration note if active
  if (calibrationOffset > 0) {
    lines.push(
      `Recommendation incorporates a +${calibrationOffset} cm ease offset because ${garment.brand} tends to run small based on verified fit feedback.`
    );
  } else if (calibrationOffset < 0) {
    lines.push(
      `Recommendation incorporates a ${calibrationOffset} cm ease offset because ${garment.brand} tends to run roomy based on verified fit feedback.`
    );
  }

  // Runner up explanation
  if (runnerUpSize) {
    const runnerPrimary = runnerUpBreakdowns.find((b) => b.dimension === (chest ? 'chest' : 'waist'));
    if (runnerPrimary && runnerPrimary.status !== 'missing') {
      const runnerEase = runnerPrimary.ease;
      if (runnerEase > (chest ? chest.ease : waist!.ease)) {
        lines.push(
          `Alternative: Size ${runnerUpSize} offers a roomier drape with +${runnerEase} cm ease if you prefer extra relaxation.`
        );
      } else {
        lines.push(
          `Alternative: Size ${runnerUpSize} provides a more tailored fit with +${runnerEase} cm ease.`
        );
      }
    }
  }

  return lines.join(' ');
}
