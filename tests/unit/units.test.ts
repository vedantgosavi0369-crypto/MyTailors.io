import { describe, expect, it } from 'vitest';
import { cmToInches, inchesToCm, normalizeMeasurement } from '@/lib/units';

describe('measurement conversion', () => {
  it('converts between inches and centimetres', () => {
    expect(inchesToCm(32)).toBe(81.3);
    expect(cmToInches(81.3)).toBe(32);
    expect(normalizeMeasurement(32, 'in')).toBe(81.3);
  });
});
