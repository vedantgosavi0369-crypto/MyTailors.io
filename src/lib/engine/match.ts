import type { BodyMeasurements, FitPreference, GarmentProduct } from '@/types';
import { getGarmentConfig, type MeasurementKey } from '@/lib/garments';
import { calculateConfidence } from './confidence';

export interface EngineInput {
  body: Partial<BodyMeasurements>;
  fitPreference: FitPreference;
  garment: GarmentProduct;
  completeness?: number;
  measurementBasis?: 'garment_flat' | 'garment_circumference' | 'body_range' | 'unknown';
}

export interface EngineOutput {
  bestSize: string | null;
  alternativeSize: string | null;
  perSizeScores: Record<string, number>;
  perMeasurementDiff: Record<string, Record<string, number | null>>;
  confidence: ReturnType<typeof calculateConfidence>;
  warnings: string[];
}

function valueForBody(body: Partial<BodyMeasurements>, key: MeasurementKey): number | undefined {
  const value = (body as Partial<Record<MeasurementKey, number>>)[key];
  return typeof value === 'number' && value > 0 ? value : undefined;
}

function valueForGarment(value: number | undefined, basis: EngineInput['measurementBasis'], key: MeasurementKey): number | undefined {
  if (typeof value !== 'number' || value <= 0) return undefined;
  if (basis === 'garment_flat' && ['chest', 'waist', 'hip', 'thigh'].includes(key)) return value * 2;
  return value;
}

function penalty(ease: number, target: [number, number]): number {
  if (ease < target[0]) return target[0] - ease;
  if (ease > target[1]) return ease - target[1];
  return 0;
}

export function matchGarment(input: EngineInput): EngineOutput {
  const config = getGarmentConfig(input.garment.garmentType);
  const basis = input.measurementBasis ?? 'unknown';
  const warnings: string[] = [];
  const relevant = [...config.required, ...config.optional];
  const missingBody = config.required.filter((key) => valueForBody(input.body, key) === undefined);
  if (missingBody.length) warnings.push(`Add ${missingBody.join(', ')} to improve this recommendation.`);

  const scored = input.garment.availableSizes.map((size) => {
    let totalPenalty = 0;
    let totalWeight = 0;
    const diffs: Record<string, number | null> = {};
    for (const key of relevant) {
      const bodyValue = valueForBody(input.body, key);
      const garmentValue = valueForGarment(size.measurements[key], basis, key);
      diffs[key] = bodyValue !== undefined && garmentValue !== undefined ? Math.round((garmentValue - bodyValue) * 10) / 10 : null;
      if (bodyValue === undefined || garmentValue === undefined) continue;
      const target = config.ease[key]?.[input.fitPreference] ?? [0, 0];
      const weight = key === config.primary ? 3 : key === config.secondary ? 2 : 1;
      totalPenalty += penalty(garmentValue - bodyValue, target) * weight;
      totalWeight += weight;
    }
    return { label: size.sizeLabel, score: totalWeight ? Math.round((100 - (totalPenalty / totalWeight) * 10) * 10) / 10 : 0, diffs };
  }).sort((a, b) => b.score - a.score);

  if (!scored.length) {
    warnings.push('No garment sizes were provided. Enter the chart manually to continue.');
    return { bestSize: null, alternativeSize: null, perSizeScores: {}, perMeasurementDiff: {}, confidence: calculateConfidence({ completeness: 0, basisKnown: false, primaryMeasurementsPresent: false, dataSource: input.garment.dataSource, closeScores: false }), warnings };
  }

  const closeScores = scored.length > 1 && Math.abs(scored[0].score - scored[1].score) <= 5;
  const confidence = calculateConfidence({ completeness: input.completeness ?? (input.garment.hasPublishedMeasurements ? 1 : 0), basisKnown: basis !== 'unknown', primaryMeasurementsPresent: !missingBody.includes(config.primary) && scored[0].diffs[config.primary] !== null, dataSource: input.garment.dataSource, closeScores });
  if (basis === 'unknown') warnings.push('The chart measurement basis is unknown; flat measurements may need doubling.');

  return {
    bestSize: scored[0].label,
    alternativeSize: scored[1]?.label ?? null,
    perSizeScores: Object.fromEntries(scored.map((item) => [item.label, item.score])),
    perMeasurementDiff: Object.fromEntries(scored.map((item) => [item.label, item.diffs])),
    confidence,
    warnings,
  };
}
