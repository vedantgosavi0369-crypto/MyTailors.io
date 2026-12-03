import { describe, expect, it } from 'vitest';
import { z } from 'zod';

describe('request schema validation', () => {
  const schema = z.object({ url: z.string().url(), text: z.string().max(100).optional() });

  it('accepts a valid product URL', () => {
    expect(schema.safeParse({ url: 'https://example.com/product' }).success).toBe(true);
  });

  it('rejects malformed or oversized inputs', () => {
    expect(schema.safeParse({ url: 'not-a-url' }).success).toBe(false);
    expect(schema.safeParse({ url: 'https://example.com', text: 'x'.repeat(101) }).success).toBe(false);
  });
});
