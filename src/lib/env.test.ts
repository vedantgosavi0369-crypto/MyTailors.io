import { describe, expect, it } from 'vitest';
import { getEnv } from './env';

describe('environment configuration', () => {
  it('uses safe local defaults when optional services are not configured', () => {
    const env = getEnv();
    expect(env.GEMINI_MODEL).toBeTruthy();
    expect(env.NEXT_PUBLIC_ENABLE_OUTFIT_SEARCH).toBe('false');
  });

  it('reports a missing required Gemini service clearly', () => {
    const originalGemini = process.env.GEMINI_API_KEY;
    const originalGoogle = process.env.GOOGLE_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;

    expect(() => getEnv({ requireGemini: true })).toThrow('Missing Gemini configuration');

    if (originalGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGemini;
    if (originalGoogle === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = originalGoogle;
  });
});
