import { createClient, SupabaseClient } from '@supabase/supabase-js';

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

/**
 * Checks whether Supabase URL and Anon Key are valid, reachable-format strings and not placeholders.
 */
export function isSupabaseConfigured(): boolean {
  if (!rawUrl || !rawKey) {
    return false;
  }

  const placeholderPatterns = [
    'your-project',
    'placeholder',
    'example.com',
    'dummy',
    'your-anon-key',
    'undefined',
    'null',
  ];

  const lowerUrl = rawUrl.toLowerCase();
  const lowerKey = rawKey.toLowerCase();

  for (const placeholder of placeholderPatterns) {
    if (lowerUrl.includes(placeholder) || lowerKey.includes(placeholder)) {
      return false;
    }
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
  } catch {
    return false;
  }

  if (rawKey.length < 20) {
    return false;
  }

  return true;
}

let cachedClient: SupabaseClient | null = null;

/**
 * Safely creates or returns the cached Supabase client.
 * Returns null if Supabase is unconfigured or if initialization fails,
 * ensuring no unhandled crashes in offline / guest mode.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (cachedClient) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(rawUrl!, rawKey!, {
      auth: {
        persistSession: typeof window !== 'undefined',
        autoRefreshToken: typeof window !== 'undefined',
        detectSessionInUrl: typeof window !== 'undefined',
      },
    });
    return cachedClient;
  } catch (error) {
    console.warn('[trialRoom Supabase] Failed to initialize Supabase client:', error);
    return null;
  }
}

/**
 * Singleton client instance or null if credentials are missing or invalid.
 */
export const supabase: SupabaseClient | null = getSupabaseClient();

export type { SupabaseClient };
