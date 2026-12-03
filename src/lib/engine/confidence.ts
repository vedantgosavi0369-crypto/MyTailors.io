import type { ConfidenceLevel, GarmentProduct } from '@/types';

export interface ConfidenceInput {
  completeness: number;
  basisKnown: boolean;
  primaryMeasurementsPresent: boolean;
  dataSource: GarmentProduct['dataSource'] | 'json_ld' | 'html_table' | 'gemini_text' | 'gemini_image' | 'community';
  closeScores: boolean;
}

export function calculateConfidence(input: ConfidenceInput): { level: ConfidenceLevel; reason: string } {
  if (input.completeness < 0.5 || !input.basisKnown || !input.primaryMeasurementsPresent || input.dataSource === 'manual' || input.dataSource === 'gemini_image') {
    return { level: 'Low', reason: 'Some key measurements are missing or unverified, so treat this as a starting point.' };
  }
  if (input.completeness < 0.8 || input.dataSource === 'ai_extracted' || input.dataSource === 'gemini_text' || input.closeScores) {
    return { level: 'Medium', reason: input.closeScores ? 'The two closest sizes score nearly equally.' : 'The chart is usable but not complete or directly verified.' };
  }
  return { level: 'High', reason: 'The brand provides complete, structured garment measurements with a known measurement basis.' };
}
