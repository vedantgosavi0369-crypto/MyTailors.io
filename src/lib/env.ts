import { z } from 'zod';

const optionalString = z.string().trim().min(1).optional();

const serverEnvSchema = z.object({
  GEMINI_API_KEY: optionalString,
  GOOGLE_API_KEY: optionalString,
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.1-flash-lite'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString,
  NEXT_PUBLIC_ENABLE_OUTFIT_SEARCH: z.enum(['true', 'false']).default('false'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parse process configuration at the server boundary. Optional credentials are
 * supported for local guest mode, but callers can require a specific service.
 */
export function getEnv(options: { requireGemini?: boolean; requireSupabase?: boolean } = {}): ServerEnv {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid MyTailors environment configuration: ${details}`);
  }

  if (options.requireGemini && !parsed.data.GEMINI_API_KEY && !parsed.data.GOOGLE_API_KEY) {
    throw new Error('Missing Gemini configuration. Set GEMINI_API_KEY on the server.');
  }

  if (options.requireSupabase && (!parsed.data.NEXT_PUBLIC_SUPABASE_URL || !parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    throw new Error('Missing Supabase configuration. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }

  return parsed.data;
}
