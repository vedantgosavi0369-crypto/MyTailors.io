import { describe, expect, it } from 'vitest';
import { matchGarment } from './match';
import type { GarmentProduct } from '@/types';

const shirt: GarmentProduct = {
  id: 'shirt', url: 'https://example.com/shirt', title: 'Shirt', brand: 'Test', garmentType: 'shirt', hasPublishedMeasurements: true, dataSource: 'scraped',
  availableSizes: [
    { sizeLabel: 'M', measurements: { chest: 106 } },
    { sizeLabel: 'L', measurements: { chest: 116 } },
  ],
};

describe('deterministic matching engine', () => {
  it('selects the closest size and explains missing body data', () => {
    const result = matchGarment({ garment: shirt, body: { chest: 98 }, fitPreference: 'regular', completeness: 1, measurementBasis: 'garment_circumference' });
    expect(result.bestSize).toBe('M');
    expect(result.perMeasurementDiff.M.chest).toBe(8);
    expect(result.warnings).toEqual([]);
  });

  it('doubles flat girth measurements before comparing', () => {
    const result = matchGarment({ garment: shirt, body: { chest: 98 }, fitPreference: 'regular', completeness: 1, measurementBasis: 'garment_flat' });
    expect(result.perMeasurementDiff.M.chest).toBe(114);
  });

  it('lowers confidence when required body data is missing', () => {
    const result = matchGarment({ garment: { ...shirt, garmentType: 'trouser', availableSizes: [{ sizeLabel: '32', measurements: { waist: 84 } }] }, body: {}, fitPreference: 'regular', measurementBasis: 'garment_circumference' });
    expect(result.confidence.level).toBe('Low');
    expect(result.warnings[0]).toContain('waist');
  });
});
