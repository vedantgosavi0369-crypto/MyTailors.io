import { describe, expect, it } from 'vitest';
import { normalizeProductUrl } from '@/lib/url';

describe('product URL normalization', () => {
  it('removes tracking parameters and fragments', () => {
    expect(normalizeProductUrl('HTTPS://WWW.Example.com/item/?utm_source=x&size=M#chart')).toBe('https://www.example.com/item?size=M');
  });

  it('rejects non-web schemes', () => {
    expect(() => normalizeProductUrl('javascript:alert(1)')).toThrow('Only HTTP and HTTPS');
  });
});
