export function inchesToCm(value: number): number {
  return Math.round(value * 2.54 * 10) / 10;
}

export function cmToInches(value: number): number {
  return Math.round((value / 2.54) * 10) / 10;
}

export function normalizeMeasurement(value: number, unit: 'cm' | 'in'): number {
  return unit === 'in' ? inchesToCm(value) : Math.round(value * 10) / 10;
}
