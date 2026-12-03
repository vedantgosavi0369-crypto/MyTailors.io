import type { FitPreference, GarmentType } from '@/types';

export type MeasurementKey = 'chest' | 'waist' | 'hip' | 'shoulder' | 'sleeve' | 'inseam' | 'length' | 'neck' | 'thigh';

export interface GarmentConfig {
  required: MeasurementKey[];
  optional: MeasurementKey[];
  primary: MeasurementKey;
  secondary?: MeasurementKey;
  ease: Partial<Record<MeasurementKey, Record<FitPreference, [number, number]>>>;
}

const girth = (slim: [number, number], regular: [number, number], loose: [number, number]) => ({ slim, regular, loose });
const lengthEase = girth([-2, 2], [-2, 2], [-2, 2]);

export const GARMENT_CONFIG: Record<GarmentType, GarmentConfig> = {
  shirt: { required: ['chest'], optional: ['waist', 'shoulder', 'sleeve', 'length', 'neck'], primary: 'chest', secondary: 'waist', ease: { chest: girth([4, 8], [8, 14], [14, 20]), waist: girth([2, 6], [6, 12], [12, 18]), shoulder: girth([-1, 2], [0, 3], [1, 4]), sleeve: lengthEase, length: lengthEase, neck: girth([0, 1], [1, 2], [2, 3]) } },
  't-shirt': { required: ['chest'], optional: ['waist', 'shoulder', 'sleeve', 'length'], primary: 'chest', secondary: 'waist', ease: { chest: girth([4, 8], [8, 16], [16, 24]), waist: girth([2, 6], [6, 14], [14, 22]), shoulder: girth([-1, 3], [0, 4], [1, 5]), sleeve: lengthEase, length: lengthEase } },
  trouser: { required: ['waist'], optional: ['hip', 'inseam', 'thigh'], primary: 'waist', secondary: 'hip', ease: { waist: girth([0, 2], [2, 4], [4, 8]), hip: girth([2, 4], [4, 8], [8, 12]), inseam: lengthEase, thigh: girth([1, 3], [2, 5], [4, 8]) } },
  jeans: { required: ['waist'], optional: ['hip', 'inseam', 'thigh'], primary: 'waist', secondary: 'hip', ease: { waist: girth([0, 2], [2, 4], [4, 8]), hip: girth([2, 4], [4, 8], [8, 12]), inseam: lengthEase, thigh: girth([1, 3], [2, 5], [4, 8]) } },
  jacket: { required: ['chest'], optional: ['shoulder', 'sleeve', 'length'], primary: 'chest', ease: { chest: girth([8, 12], [12, 18], [18, 26]), shoulder: girth([0, 3], [1, 4], [2, 5]), sleeve: lengthEase, length: lengthEase } },
  hoodie: { required: ['chest'], optional: ['waist', 'shoulder', 'sleeve', 'length'], primary: 'chest', secondary: 'waist', ease: { chest: girth([8, 14], [14, 20], [20, 28]), waist: girth([6, 12], [12, 18], [18, 26]), shoulder: girth([0, 4], [1, 5], [2, 7]), sleeve: lengthEase, length: lengthEase } },
  dress: { required: ['chest'], optional: ['waist', 'hip', 'length'], primary: 'chest', secondary: 'hip', ease: { chest: girth([4, 8], [8, 14], [14, 20]), waist: girth([2, 6], [6, 12], [12, 18]), hip: girth([2, 5], [5, 10], [10, 16]), length: lengthEase } },
  shorts: { required: ['waist'], optional: ['hip', 'thigh', 'length'], primary: 'waist', secondary: 'hip', ease: { waist: girth([0, 2], [2, 4], [4, 8]), hip: girth([2, 4], [4, 8], [8, 12]), thigh: girth([1, 3], [2, 5], [4, 8]), length: lengthEase } },
};

export function getGarmentConfig(type: GarmentType): GarmentConfig {
  return GARMENT_CONFIG[type] ?? GARMENT_CONFIG.shirt;
}
