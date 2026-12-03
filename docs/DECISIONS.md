# Engineering Decisions

## 2026-12-03

- **Product name:** Use `MyTailors` in user-facing metadata, package metadata, and the extension. Keep compatibility strings in existing internal logs and historical test fixtures until those files are migrated deliberately.
- **Offline mode:** Keep local-storage guest mode for development and graceful degradation. Supabase and Gemini configuration are validated when a feature needs them instead of making a local UI build unusable without credentials.
- **Outfit search:** Preserve the existing feature but gate it with `NEXT_PUBLIC_ENABLE_OUTFIT_SEARCH`, defaulting to `false` for the core size-finder flow.
- **Measurements:** Continue storing normalized measurements in centimetres. Unit conversion remains an input/display concern; pipeline and engine values are always centimetres.
- **Pipeline fallback:** Do not synthesize garment measurements after a failed fetch or parse. Return a typed manual-entry outcome so the UI can ask the user for the chart.
- **Testing migration:** Keep existing standalone scripts working while adding Vitest incrementally. Removing or renaming scripts will wait until equivalent Vitest coverage is established.
- **Schema rollout:** Add forward-only SQL migrations under `supabase/migrations/`; retain `supabase/schema.sql` as a documented compatibility reference until the migration set is complete.
