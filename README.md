# MyTailors

MyTailors is a mobile-first clothing size finder. Add body measurements once, paste a product link, and get a size recommendation based on the garment's published measurements instead of an unexplained S/M/L guess.

## How it works

1. A profile stores body measurements in centimetres and a slim, regular, or loose fit preference.
2. The server fetches a product page and looks for structured product data and size-chart HTML.
3. Gemini is used only as a validated fallback parser for messy size-chart text; it never chooses the size.
4. Deterministic matching code compares garment ease with garment-specific fit ranges.
5. The result shows the recommended size, alternative, confidence, warnings, and the numbers used.

```mermaid
flowchart LR
  Browser[Next.js web app] --> API[App Router API routes]
  API --> Fetch[Safe product fetcher]
  Fetch --> Structured[JSON-LD and HTML parser]
  Structured --> Gemini[Gemini validated fallback]
  API --> Engine[Deterministic fit engine]
  Engine --> Result[Size, explanation, confidence]
  API --> Supabase[(Supabase Auth and Postgres)]
  Extension[Manifest V3 extension] --> API
```

## Setup

Requirements: Node.js 20+, npm, and (optionally) a Supabase project and Gemini API key.

```bash
npm install
Copy-Item .env.example .env.local # PowerShell
npm run dev
```

Open `http://localhost:3000`. The UI can run in local guest mode without cloud credentials. Auth, cloud history, and Gemini-backed parsing require the relevant environment variables.

## Environment variables

Copy `.env.example` to `.env.local` and set values as needed:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: public Supabase browser credentials.
- `GEMINI_API_KEY`: server-only Gemini credential. `GOOGLE_API_KEY` is accepted for compatibility.
- `GEMINI_MODEL`: optional Gemini model override.
- `NEXT_PUBLIC_ENABLE_OUTFIT_SEARCH`: set to `true` to enable the preserved outfit-search feature; default is `false`.
- `NEXT_PUBLIC_APP_URL`: app URL used by local integrations and the extension.

Never put a Supabase service-role key or Gemini key in a `NEXT_PUBLIC_*` variable, browser bundle, or extension file.

## Commands

```bash
npm run dev          # development server
npm run build        # production build
npm run start        # production server
npm run lint         # ESLint
npm run typecheck    # TypeScript without emit
npm test             # Vitest unit tests
npm run test:engine  # legacy matching-engine script
npm run test:parser  # legacy parser script
```

The existing scripts under `scripts/` and the E2E harness under `tests/e2e/` remain available while coverage is migrated to Vitest.

## Supabase

Apply the forward-only SQL files in `supabase/migrations/` to a Supabase project. The browser only uses the anon key. Server-only operations must use authenticated sessions and a server-side service-role integration when one is introduced; do not expose that key to clients.

## Browser extension

The extension is Manifest V3 and lives in `/extension`. To load it in Chrome:

1. Run the app with `npm run dev`.
2. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
3. Select the repository's `extension` folder.
4. Open a supported product page and click the MyTailors extension icon.
5. Use the popup settings to point at `http://localhost:3000` for local development.

The current adapters cover the existing Zara, ASOS, H&M, Levi's, and Uniqlo selectors. Site parsing is best-effort; the web app remains the source of truth.

## Limitations

- Some stores block server-side fetching or render size charts only after JavaScript runs. Those cases need manual chart entry until the pipeline can access a published chart.
- Fit is an estimate based on measurements and the selected preference; fabric stretch, cut, posture, and personal comfort can change the result.
- Gemini is optional and only parses structured measurement data. It is not allowed to invent missing values or make the final recommendation.
- Cloud authentication and data persistence require Supabase configuration. Local guest mode is intended for development and testing.
- The extension is an unpacked development build and currently has broad shopping-site permissions that will be narrowed as modular site adapters are added.

## Project notes

The implementation audit and decisions are in `docs/AUDIT.md` and `docs/DECISIONS.md`. Product requirements are retained in the root PRD and SRS files.
