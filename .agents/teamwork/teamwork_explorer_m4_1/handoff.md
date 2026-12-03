# Milestone 4 Investigation Report: Codebase, API Routes & CORS

**Investigator**: teamwork_explorer_m4_1  
**Target Milestone**: Milestone 4 (Manifest V3 Chrome Extension)  
**Date**: 2026-11-12T07:28:00Z  
**Working Directory**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai`  
**State Folder**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_1\`

---

## 1. Observation

### 1.1 Next.js Configuration (`next.config.ts`)
Inspection of `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\next.config.ts` (lines 1-17):
```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
```
- Direct observation: Currently, `nextConfig` contains **no** `headers()` function or custom header rewrites.
- Next.js 16 documentation at `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/headers.md` (lines 488-510) provides the canonical Next.js App Router CORS configuration:
```javascript
headers() {
  return [
    {
      source: "/api/:path*",
      headers: [
        {
          key: "Access-Control-Allow-Origin",
          value: "*",
        },
        {
          key: "Access-Control-Allow-Methods",
          value: "GET, POST, PUT, DELETE, OPTIONS",
        },
        {
          key: "Access-Control-Allow-Headers",
          value: "Content-Type, Authorization",
        },
      ],
    },
  ];
}
```

### 1.2 Route Handler Analysis: `/api/parse-product` vs `/api/match`
#### `src/app/api/parse-product/route.ts`
Inspection of `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\src\app\api\parse-product\route.ts` (lines 4-15, 23-27, 48):
- Direct observation: Lines 4-8 define:
  ```typescript
  const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
  ```
- Lines 10-15 implement an explicit OPTIONS handler returning status 204:
  ```typescript
  export async function OPTIONS() {
    return new NextResponse(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }
  ```
- Line 48 explicitly sets headers on POST success:
  ```typescript
  return NextResponse.json(result, { status: 200, headers: CORS_HEADERS });
  ```
- Error branches (lines 25, 38, 54) also return `{ headers: CORS_HEADERS }`.

#### `src/app/api/match/route.ts`
Inspection of `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\src\app\api\match\route.ts` (lines 1-35):
- Direct observation:
  ```typescript
  import { NextRequest, NextResponse } from 'next/server';
  import { matchSize } from '@/lib/matching-engine';
  import { GarmentProduct, UserProfile, FitPreference } from '@/types';

  export async function POST(req: NextRequest) {
    try {
      const { profile, garment, fitPreference, calibrationEaseOffset } = (await req.json()) as {
        profile: UserProfile;
        garment: GarmentProduct;
        fitPreference?: FitPreference;
        calibrationEaseOffset?: number;
      };

      if (!profile || !garment) {
        return NextResponse.json(
          { success: false, error: 'Both profile and garment are required' },
          { status: 400 }
        );
      }

      const result = matchSize(profile, garment, fitPreference, calibrationEaseOffset);
      return NextResponse.json({
        success: true,
        result,
        calibrationOffset: result.calibrationOffset ?? 0,
      });
    } catch (err: unknown) {
      console.error('Error in /api/match:', err);
      const message = err instanceof Error ? err.message : 'Failed to match size';
      return NextResponse.json(
        { success: false, error: message },
        { status: 500 }
      );
    }
  }
  ```
- Direct observation:
  1. `src/app/api/match/route.ts` does **not** export an `OPTIONS` handler.
  2. None of its `NextResponse.json` calls include CORS headers.
  3. When an OPTIONS preflight request is sent by a browser or unit test runner directly calling route handlers, preflight fails or returns without CORS headers.

### 1.3 TypeScript Schemas & Contracts (`src/types/index.ts`)
Inspection of `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\src\types\index.ts`:
- Direct observation:
  - `UserProfile`:
    ```typescript
    export interface UserProfile {
      id: string;
      name: string;
      gender: 'men' | 'women' | 'unisex';
      avatarColor: string;
      measurements: BodyMeasurements;
      defaultFitPreference: FitPreference;
      createdAt: string;
    }
    export interface BodyMeasurements {
      height: number; // in cm
      weight?: number; // in kg
      chest: number; // in cm
      waist: number; // in cm
      hip: number; // in cm
      shoulder: number; // in cm
      sleeve: number; // in cm
      inseam: number; // in cm
      neck?: number; // in cm
      unit: Unit; // 'cm' | 'in'
    }
    ```
  - `GarmentProduct`:
    ```typescript
    export interface GarmentProduct {
      id: string;
      url: string;
      title: string;
      brand: string;
      imageUrl?: string;
      garmentType: GarmentType;
      availableSizes: GarmentSize[];
      hasPublishedMeasurements: boolean;
      dataSource: 'scraped' | 'ai_extracted' | 'cached' | 'manual';
      notes?: string;
    }
    export interface GarmentSize {
      sizeLabel: string;
      measurements: {
        chest?: number;
        waist?: number;
        hip?: number;
        shoulder?: number;
        sleeve?: number;
        inseam?: number;
        length?: number;
        thigh?: number;
        neck?: number;
        [key: string]: number | undefined;
      };
    }
    ```
  - `MatchResult`:
    ```typescript
    export interface MatchResult {
      garmentId: string;
      profileId: string;
      profileName: string;
      fitPreference: FitPreference;
      recommendedSize: string;
      alternativeSize: string | null;
      confidence: ConfidenceLevel; // 'High' | 'Medium' | 'Low'
      confidenceReason: string;
      explanation: string;
      fitScore: number; // 0 to 100
      easeBreakdown: EaseBreakdownItem[];
      allSizesComparison: SizeScoreItem[];
      calibrationOffset?: number;
      calculatedAt: string;
    }
    ```

### 1.4 Test Scripts & Existing Test Patterns
Inspection of `scripts/test-gemini-parser.ts` (lines 306-347):
- Direct observation:
  ```typescript
  const { POST, OPTIONS } = await import('../src/app/api/parse-product/route');
  const optionsRes = await OPTIONS();
  assert(optionsRes.status === 204);
  assert(optionsRes.headers.get('Access-Control-Allow-Origin') === '*');
  assert(optionsRes.headers.get('Access-Control-Allow-Methods')?.includes('POST') === true);
  ```
- Direct observation: The automated test suite for API endpoints explicitly imports `{ POST, OPTIONS }` from the route modules and tests preflight status 204 and CORS headers directly. If `OPTIONS` is omitted from `src/app/api/match/route.ts`, equivalent tests in `scripts/test-extension.ts` will fail immediately.

---

## 2. Logic Chain

1. **Premise 1 (Chrome Extension Origin)**:
   The Chrome Extension runs under the `chrome-extension://<extension-id>` origin or within shopping page content scripts (`https://www.zara.com`, `https://www.asos.com`, `https://www.hm.com`). When the popup or background worker issues `fetch('http://localhost:3000/api/match', ...)` with `Content-Type: application/json`, the browser classifies this as a cross-origin request with non-simple headers, triggering an HTTP preflight `OPTIONS` request.

2. **Premise 2 (Two-Tier CORS Architecture)**:
   - **Tier 1 (Server-level)**: In `next.config.ts`, configuring `async headers()` with path pattern `/api/:path*` applies the CORS headers at the Next.js server routing level.
   - **Tier 2 (Route handler level)**: Route handlers (`src/app/api/match/route.ts` and `src/app/api/parse-product/route.ts`) must export an explicit `OPTIONS()` function returning status `204 No Content` and CORS headers, and must attach `CORS_HEADERS` to all JSON responses (200, 400, 500).
   - *Reasoning*: As observed in `scripts/test-gemini-parser.ts`, offline test runners and tsx scripts invoke route handlers in isolation without spinning up the entire Next.js HTTP server. Route-level handlers guarantee that both live browsers and automated test harnesses succeed.

3. **Premise 3 (Extension Payload Contract)**:
   - The extension needs to display size recommendations for the active user profile against the extracted product.
   - E-commerce content scripts will extract product details: `brand`, `title`, `url`, `imageUrl`, `garmentType`, and available size labels (`['S', 'M', 'L', 'XL']`).
   - If measurement data is not present in the DOM, the extension can either:
     a) Call `POST /api/parse-product` with `{ url, text, html }` to retrieve a fully graded `GarmentProduct` (synthetic or parsed), and then call `POST /api/match`.
     b) Or pass the synthesized `GarmentProduct` directly into `POST /api/match`.
   - `POST /api/match` returns `result: MatchResult` containing `recommendedSize`, `fitScore`, `confidence`, `confidenceReason`, `alternativeSize`, and `explanation`.
   - This provides all necessary fields for the popup UI.

---

## 3. Caveats

1. **Authentication in Extension**: The Chrome extension in Milestone 4 uses local/configurable profiles or default profiles (`Alex`, `Taylor`, `Dad`). The request payload carries the full `profile: UserProfile` object, so it does not rely on cross-site authentication cookies. Thus, `Access-Control-Allow-Origin: *` without `Access-Control-Allow-Credentials: true` is completely sufficient and avoids CORS wild-card credentials restrictions.
2. **HTTPS vs HTTP Mixed Content**: When a content script is injected into HTTPS shopping sites (e.g., `https://www.zara.com`), calling `fetch('http://localhost:3000/api/...')` from the content script directly is blocked by browser Mixed Content policies. As defined in SCOPE.md (line 29), the extension popup or background service worker must perform the network fetches to the backend, communicating with the content script via `chrome.tabs.sendMessage`.
3. **No Code Write During Investigation**: Explorer 1 is strictly read-only. The code modifications detailed below must be applied by the designated implementer (`worker_m4_1`).

---

## 4. Conclusion & Concrete Interface Contracts

### 4.1 Required Changes to `next.config.ts`
Add the `headers` async function to `nextConfig`:

```typescript
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS, PUT, DELETE" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

export default nextConfig;
```

### 4.2 Required Changes to `src/app/api/match/route.ts`
Implement `CORS_HEADERS`, `OPTIONS()`, and attach `CORS_HEADERS` to all responses:

```typescript
// Proposed src/app/api/match/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { matchSize } from '@/lib/matching-engine';
import { GarmentProduct, UserProfile, FitPreference } from '@/types';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      profile?: UserProfile;
      garment?: GarmentProduct;
      fitPreference?: FitPreference;
      calibrationEaseOffset?: number;
    } | undefined;

    try {
      body = (await req.json());
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON in request body' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { profile, garment, fitPreference, calibrationEaseOffset } = body || {};

    if (!profile || !garment) {
      return NextResponse.json(
        { success: false, error: 'Both profile and garment are required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const result = matchSize(profile, garment, fitPreference, calibrationEaseOffset);
    return NextResponse.json(
      {
        success: true,
        result,
        calibrationOffset: result.calibrationOffset ?? 0,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err: unknown) {
    console.error('Error in /api/match:', err);
    const message = err instanceof Error ? err.message : 'Failed to match size';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
```

### 4.3 Extension Payload Contract: Request & Response Schemas

#### A. Direct Sizing Match (`POST /api/match`)

**Request Payload (`application/json`)**:
```json
{
  "profile": {
    "id": "profile-me",
    "name": "Alex",
    "gender": "men",
    "avatarColor": "from-blue-600 to-indigo-600",
    "measurements": {
      "height": 178,
      "weight": 74,
      "chest": 98,
      "waist": 82,
      "hip": 98,
      "shoulder": 45,
      "sleeve": 63,
      "inseam": 80,
      "neck": 39,
      "unit": "cm"
    },
    "defaultFitPreference": "regular",
    "createdAt": "2026-11-12T00:00:00.000Z"
  },
  "garment": {
    "id": "garment-zara-001",
    "url": "https://www.zara.com/us/en/linen-shirt-p03057400.html",
    "title": "Linen Relaxed Shirt",
    "brand": "Zara",
    "imageUrl": "https://static.zara.net/photos/sample.jpg",
    "garmentType": "shirt",
    "availableSizes": [
      {
        "sizeLabel": "S",
        "measurements": { "chest": 100, "shoulder": 44, "sleeve": 62, "waist": 94 }
      },
      {
        "sizeLabel": "M",
        "measurements": { "chest": 106, "shoulder": 46, "sleeve": 64, "waist": 100 }
      },
      {
        "sizeLabel": "L",
        "measurements": { "chest": 112, "shoulder": 48, "sleeve": 66, "waist": 106 }
      },
      {
        "sizeLabel": "XL",
        "measurements": { "chest": 118, "shoulder": 50, "sleeve": 68, "waist": 112 }
      }
    ],
    "hasPublishedMeasurements": true,
    "dataSource": "ai_extracted"
  },
  "fitPreference": "regular"
}
```

**Response Payload (`200 OK`)**:
```json
{
  "success": true,
  "result": {
    "garmentId": "garment-zara-001",
    "profileId": "profile-me",
    "profileName": "Alex",
    "fitPreference": "regular",
    "recommendedSize": "M",
    "alternativeSize": "L",
    "confidence": "High",
    "confidenceReason": "Comprehensive size chart available with high dimensional congruence.",
    "explanation": "Size M is recommended because your chest is 98 cm and this shirt measures 106 cm flat, providing +8 cm of ease for a regular silhouette.",
    "fitScore": 92,
    "easeBreakdown": [
      {
        "dimension": "chest",
        "userValue": 98,
        "garmentValue": 106,
        "diff": 8,
        "targetEaseRange": [8, 14],
        "status": "ideal",
        "comment": "Optimal ease (+8 cm) for regular fit"
      }
    ],
    "allSizesComparison": [
      { "sizeLabel": "M", "score": 92, "fitStatus": "Recommended", "measurements": { "chest": 106 } },
      { "sizeLabel": "S", "score": 75, "fitStatus": "Snug", "measurements": { "chest": 100 } },
      { "sizeLabel": "L", "score": 68, "fitStatus": "Relaxed", "measurements": { "chest": 112 } }
    ],
    "calibrationOffset": 0,
    "calculatedAt": "2026-11-12T07:25:00.000Z"
  },
  "calibrationOffset": 0
}
```

#### B. Product Parsing (`POST /api/parse-product`)

**Request Payload (`application/json`)**:
```json
{
  "url": "https://www.asos.com/asos-design/regular-oxford-shirt/prd/123456",
  "text": "ASOS DESIGN regular fit oxford shirt in white. 100% cotton.",
  "html": "<table>...size chart...</table>"
}
```

**Response Payload (`200 OK`)**:
```json
{
  "success": true,
  "source": "cheerio",
  "brand": "ASOS",
  "category": "shirt",
  "sizes": [
    { "sizeLabel": "S", "measurements": { "chest": 96 } },
    { "sizeLabel": "M", "measurements": { "chest": 102 } },
    { "sizeLabel": "L", "measurements": { "chest": 108 } }
  ],
  "product": {
    "id": "garment-1700000000000",
    "url": "https://www.asos.com/asos-design/regular-oxford-shirt/prd/123456",
    "title": "ASOS DESIGN regular fit oxford shirt",
    "brand": "ASOS",
    "garmentType": "shirt",
    "availableSizes": [
      { "sizeLabel": "S", "measurements": { "chest": 96 } },
      { "sizeLabel": "M", "measurements": { "chest": 102 } },
      { "sizeLabel": "L", "measurements": { "chest": 108 } }
    ],
    "hasPublishedMeasurements": true,
    "dataSource": "scraped"
  }
}
```

### 4.4 Extension Popup UI Mapping Guide
| Popup Element | Backend Source Field | Behavior / Display |
|---|---|---|
| Product Brand & Title | `garment.brand`, `garment.title` | Displayed at top of popup card |
| Recommended Size Badge | `result.recommendedSize` | Large prominent pill badge (e.g. `Size M`) |
| Fit Score Bar | `result.fitScore` | Progress bar with percentage (e.g. `92% Fit Score`) |
| Confidence Tag | `result.confidence` | Green (`High`), Yellow (`Medium`), Gray (`Low`) badge |
| Alternative Size | `result.alternativeSize` | Shown if not null (e.g. `Alternative: L`) |
| Fit Explanation | `result.explanation` | Paragraph describing dimensional ease |
| Active Profile Selector | Dropdown of stored profiles | Defaults to `profile-me` ("Alex"); updates `profile` in request |
| Fit Preference Toggle | `'slim' \| 'regular' \| 'loose'` | Defaults to profile's `defaultFitPreference`; updates `fitPreference` |
| Backend Status / URL | Extension storage `backendUrl` | Defaults to `http://localhost:3000`, testable in settings tab |

---

## 5. Verification Method

### 5.1 Verification Commands
1. **Build Validation**:
   ```powershell
   npm run build
   ```
   Must compile cleanly with zero TypeScript errors.

2. **API & CORS Test Script**:
   After the implementer applies the changes, verify with an automated test script (`scripts/test-extension.ts`) executing:
   ```typescript
   // 1. Verify OPTIONS on /api/match returns status 204 & CORS headers
   const matchRoute = await import('../src/app/api/match/route');
   const optRes = await matchRoute.OPTIONS();
   assert(optRes.status === 204);
   assert(optRes.headers.get('Access-Control-Allow-Origin') === '*');

   // 2. Verify POST on /api/match returns status 200 & CORS headers
   const postReq = new NextRequest('http://localhost:3000/api/match', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ profile: sampleProfile, garment: sampleGarment }),
   });
   const postRes = await matchRoute.POST(postReq);
   assert(postRes.status === 200);
   assert(postRes.headers.get('Access-Control-Allow-Origin') === '*');
   const postData = await postRes.json();
   assert(postData.success === true);
   assert(postData.result.recommendedSize !== undefined);
   ```

3. **Live Server Preflight Verification** (when server is running):
   ```powershell
   Invoke-WebRequest -Uri "http://localhost:3000/api/match" -Method OPTIONS -Headers @{ "Origin" = "chrome-extension://test"; "Access-Control-Request-Method" = "POST" }
   ```
   Expected response: Status `204` or `200`, with header `Access-Control-Allow-Origin: *`.

### 5.2 Invalidation Conditions
- If `src/app/api/match/route.ts` lacks `export async function OPTIONS`, unit tests and direct browser preflights will fail.
- If `next.config.ts` headers function does not match `/api/:path*`, live cross-origin requests from extension will be blocked by Chrome CORS policy.
- If payload sent by popup omits `profile` or `garment`, `/api/match` will return status 400.
