# Survey Handoff Report: Brand Fit Calibration (R2) & Voice Fit Assistant Integration (R5)

**Agent**: explorer_survey_2  
**Target Milestone**: Survey (Phase 0)  
**Parent Conversation ID**: db509932-9ce9-401d-94e3-640ffb71e526  
**Date**: 2026-11-11  

---

## 1. Observation

### 1.1 Sizing and Recommendation Engine (`src/lib/matching-engine.ts`)
- **Category Partitioning** (`src/lib/matching-engine.ts:20-37`):
  `getGarmentCategory(type: GarmentType)` maps garment types to `'top'` (`shirt`, `t-shirt`), `'bottom'` (`trouser`, `jeans`, `shorts`), `'outerwear'` (`jacket`, `hoodie`), or `'onepiece'` (`dress`).
- **Ease Configurations** (`src/lib/matching-engine.ts:39-96`):
  `getEaseConfig(category, dimension, fitPreference)` returns target ease ranges, acceptable ease ranges, and dimensional weights:
  - For top chest: regular `target: [8, 14]`, slim `target: [4, 8]`, loose `target: [14, 24]` (cm), with acceptable intervals `[5, 18]`, `[2, 10]`, `[10, 28]` respectively, weight 0.5.
  - For bottom waist: regular `target: [1, 3.5]`, slim `target: [0, 2]`, loose `target: [2.5, 6]` (cm), with acceptable intervals `[0, 5]`, `[-0.5, 3]`, `[1.5, 8]`, weight 0.6.
- **Dimensional Evaluation** (`src/lib/matching-engine.ts:109-194`):
  `evaluateDimension(dimension, userVal, garmentVal, category, fitPreference)`:
  - Calculates physical ease: `const ease = Math.round((garmentVal - userVal) * 10) / 10;`
  - Penalizes when `ease < minAcceptable`: `score = Math.max(0, Math.round(50 - deficit * 15))`
  - Penalizes when `ease > maxAcceptable`: `score = Math.max(10, Math.round(65 - excess * 6))`
  - Rewards inside ideal target `[minTarget, maxTarget]`: `score = Math.round(100 - dist * 3)`
- **Current Signature of `matchSize`** (`src/lib/matching-engine.ts:196-200`):
  ```typescript
  export function matchSize(
    profile: UserProfile,
    garment: GarmentProduct,
    overrideFitPreference?: FitPreference
  ): MatchResult
  ```
  *Key Observation*: `matchSize` accepts only `profile`, `garment`, and `overrideFitPreference`. It contains **no parameter or mechanism for brand calibration ease offsets**.

### 1.2 Feedback Data Model, Ingestion, and Storage
- **Types (`src/types/index.ts:102-117`)**:
  ```typescript
  export type FitFeedbackRating = 'too_small' | 'perfect' | 'too_large';
  export interface FitFeedback {
    id: string;
    searchId?: string;
    garmentId: string;
    productTitle: string;
    brand: string;
    profileId: string;
    profileName: string;
    sizePurchased: string;
    recommendedSize: string;
    rating: FitFeedbackRating;
    notes?: string;
    createdAt: string;
  }
  ```
  *Key Observation*: `FitFeedback` in `src/types/index.ts` does not contain `garmentType: GarmentType`, whereas `supabase/schema.sql:105` declares `garment_type text` in the `public.feedback` table.
- **Client Storage (`src/lib/storage.ts:7-8, 73-88`)**:
  `FEEDBACK_KEY = 'trialroom_fit_feedback_v1'`. Feedback is saved in localStorage via `addStoredFeedback` and retrieved via `getStoredFeedback()`.
- **Feedback UI (`src/components/FeedbackModal.tsx:34-47`)**:
  Constructs `FitFeedback` with `rating` in `'too_small' | 'perfect' | 'too_large'`, `sizePurchased`, `notes`, but omits `garmentType`.
- **API Feedback Endpoint (`src/app/api/feedback/route.ts:5, 21`)**:
  Stores feedback in an in-memory array `inMemoryFeedbackDb: FitFeedback[] = []`. Does **not** compute calibration offsets or statistics.
- **API Match Endpoint (`src/app/api/match/route.ts:20`)**:
  Directly invokes `matchSize(profile, garment, fitPreference)`. Does **not** accept or apply calibration offsets.
- **Main Page Call Sites (`src/app/page.tsx:74, 85, 150, 178, 199, 221-232`)**:
  `page.tsx` calls `matchSize` in 5 locations with only `(profile, garment, overrideFit)`. When `handleSubmitFeedback` runs, feedback is added to storage and posted to `/api/feedback`, but the current recommendation is not re-calibrated.

### 1.3 Voice Fit Assistant Component (`src/components/VoiceChatModal.tsx`)
- **Full Implementation Present** (`src/components/VoiceChatModal.tsx:1-677`):
  The component is fully implemented with:
  - SpeechRecognition API (`SpeechRecognition` / `webkitSpeechRecognition`) for hands-free speech input.
  - SpeechSynthesis API (`SpeechSynthesisUtterance`) for voice audio feedback.
  - Guided step-by-step body measurement flow: Chest, Waist, Hips, Shoulders, Inseam (`MEASUREMENT_STEPS:39-75`).
  - Natural language parsing for spoken numbers and word numbers (`parseNumberFromText:209-250`).
  - Direct measurement verbal updates (e.g., `"My chest is 98 cm"`).
  - Spoken fit preference alterations (`"slim fit"`, `"regular fit"`, `"loose fit"`).
  - Plain-language explanation queries (`"Why this size?"`, `"Will size M fit?"`).
  - Interactive controls: mic toggle, mute toggle, reset conversation, guided progress bar, and voice prompt chips.
- **Props Interface (`src/components/VoiceChatModal.tsx:28-37`)**:
  ```typescript
  interface VoiceChatModalProps {
    isOpen: boolean;
    onClose: () => void;
    activeProfile: UserProfile;
    onUpdateProfileMeasurements: (measurements: Partial<UserProfile['measurements']>) => void;
    currentProduct: GarmentProduct | null;
    currentResult: MatchResult | null;
    unit: Unit;
    onSetFitPreference: (fit: 'slim' | 'regular' | 'loose') => void;
  }
  ```

### 1.4 Main UI Integration Gaps
- **VoiceChatModal Omission** (`src/app/page.tsx`, `src/app/layout.tsx`, `src/components/Header.tsx`):
  Search across all project files confirms `VoiceChatModal` is referenced **only in its own file**.
  Neither `Header.tsx`, `page.tsx`, nor `layout.tsx` imports or renders `VoiceChatModal`.
  There is currently no UI button or trigger to launch `VoiceChatModal`.

---

## 2. Logic Chain

### 2.1 Brand Fit Calibration (R2)

1. **Brand Fit Discrepancy Phenomenon**:
   - In apparel retail, sizing varies significantly by brand due to vanity sizing or target demographic cuts (e.g., Zara runs slim/tight; Levi's/Uniqlo regular cuts run truer or relaxed).
   - Post-purchase user ratings (`too_small`, `perfect`, `too_large`) indicate whether a brand's cut deviates from standard dimensional tables.
2. **Directionality of Ease Offsets**:
   - When a garment is rated `'too_small'`: The item felt tighter than standard. The brand runs small. To make future recommendations fit comfortably, the engine must require **more ease** (shift target ease upward), nudging recommendations toward a larger size.
   - When a garment is rated `'too_large'`: The item felt looser than standard. The brand runs large. The engine must require **less ease** (shift target ease downward), nudging recommendations toward a smaller size.
   - When a garment is rated `'perfect'`: The recommendation was optimal. It acts as a dampener, pulling the net offset toward $0\text{ cm}$.
3. **Mathematical Formulation**:
   - Standard size grading increments in circumference (chest/waist) are approximately $4\text{ cm}$ to $6\text{ cm}$ for letter sizes ($S \to M \to L$) and $2.5\text{ cm}$ for numbered waist sizes ($31 \to 32$).
   - A single-step calibration unit $\delta = 1.5\text{ cm}$ provides enough shift to break ties and cross size boundaries when a user is in-between or at the border of a size grade, without causing erratic multi-size jumps.
   - Let $N_{small}$ = count of `too_small`, $N_{large}$ = count of `too_large`, $N_{perf}$ = count of `perfect` for a given `(brand, garmentType)`.
   - Weighted score: $S = (N_{small} - N_{large}) \times 1.5\text{ cm}$.
   - Damping factor: $D = 1 + 0.5 \times N_{perf}$.
   - Offset: $\text{calibrationOffset} = \text{clamp}\left(\frac{S}{D}, -3.5\text{ cm}, +3.5\text{ cm}\right)$, rounded to 1 decimal place.
4. **Engine Calibration Mechanism**:
   - In `matching-engine.ts`, calibrate the ease config intervals for circumference dimensions (`chest`, `waist`, `hip`):
     - $\text{target}_{\text{calibrated}} = [\text{minTarget} + \text{offset}, \text{maxTarget} + \text{offset}]$
     - $\text{acceptable}_{\text{calibrated}} = [\text{minAcceptable} + \text{offset}, \text{maxAcceptable} + \text{offset}]$
   - Because physical garment ease remains $\text{garmentVal} - \text{userVal}$, shifting the target interval upward means a larger garment is required to hit the new target midpoint.
   - Verifiable test case:
     - Alex (chest $98\text{ cm}$), Zara Linen Shirt (M chest $106\text{ cm}$, ease $+8\text{ cm}$; L chest $112\text{ cm}$, ease $+14\text{ cm}$).
     - Default regular target: $[8, 14]$ (midpoint 11). Size M ease is 8 cm ($|\Delta| = 3\text{ cm}$), recommended size = M.
     - When feedback `too_small` is submitted, $\text{offset} = +1.5\text{ cm}$.
     - Calibrated target: $[9.5, 15.5]$ (midpoint 12.5).
     - Size M ease ($8\text{ cm}$) is below target minimum ($9.5\text{ cm}$).
     - Size L ease ($14\text{ cm}$) is inside target, $|\Delta| = 1.5\text{ cm}$.
     - Result: Size L becomes the recommended size!

### 2.2 Voice Fit Assistant Integration (R5)

1. **Readiness of Component**:
   `src/components/VoiceChatModal.tsx` already contains complete, bug-free, self-contained logic for Web Speech API speech-to-text, Web Speech Synthesis text-to-speech, guided measuring state machine, and plain-language explanation generation.
2. **Missing Mount**:
   The component is simply omitted from `src/app/page.tsx` and has no entry point button.
3. **Required Wiring**:
   - In `src/app/page.tsx`:
     - Add `const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);`
     - Provide callbacks:
       - `onUpdateProfileMeasurements`: merges partial measurements into `activeProfile` and calls `handleSaveProfile`.
       - `onSetFitPreference`: updates `activeProfile.defaultFitPreference` and calls `handleSaveProfile`.
     - Mount `<VoiceChatModal ... />` inside the modal block.
   - In `src/components/Header.tsx`:
     - Add `onOpenVoiceAssistant: () => void` prop.
     - Add a dedicated button with `Mic` icon and text `"Voice Assistant"`.
   - In `src/app/page.tsx`:
     - Add a floating mic button (`fixed bottom-6 right-6 z-40`) so hands-free assistance can be activated anytime, even when standing away from the keyboard.

---

## 3. Caveats

1. **Browser Speech API Availability**:
   Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) is supported natively in Chromium-based browsers (Chrome, Edge, Brave), but limited or disabled in Firefox and Safari by default. `VoiceChatModal.tsx:116-119` already guards against this gracefully (`if (!SpeechRecognition) return;`).
2. **Offline vs Supabase Sync**:
   Brand calibration offsets must be computable both purely client-side from `localStorage` (for offline/anonymous operation) and server-side from Supabase/API data when online.
3. **Sample Size Boundaries**:
   Brand calibration should avoid over-indexing on a single feedback if contradicting data exists. The damping formula with bounding to $\pm 3.5\text{ cm}$ ensures stability and prevents recommendations from jumping by more than $\sim 1$ size.

---

## 4. Conclusion & Concrete Architectural Design

### 4.1 Required Changes for Brand Fit Calibration (R2)

1. **Type Definitions (`src/types/index.ts`)**:
   - Add `garmentType?: GarmentType` to `FitFeedback`.
   - Add `calibrationOffset?: number` and `calibrationNote?: string` to `MatchResult`.
2. **Calibration Utility Module (`src/lib/calibration.ts`)**:
   Create a dedicated calculation engine:
   - `calculateBrandCalibrationOffset(brand: string, garmentType?: GarmentType, feedbacks?: FitFeedback[]): { offset: number; sampleCount: number; note: string }`
   - Handles case-insensitive brand matching, garment type filtering, damping, and clamping to $[-3.5, +3.5]$.
3. **Matching Engine (`src/lib/matching-engine.ts`)**:
   - Update `matchSize(profile, garment, overrideFitPreference, calibrationEaseOffset = 0)`.
   - In `evaluateDimension`, apply `calibrationEaseOffset` to `target` and `acceptable` ranges for circumference dimensions (`chest`, `waist`, `hip`).
   - Append calibration transparency message to `explanation` and populate `calibrationOffset` in returned `MatchResult`.
4. **API Endpoints**:
   - `src/app/api/feedback/route.ts`: Support storing `garmentType` and return computed calibrations in GET/POST response.
   - `src/app/api/match/route.ts`: Accept optional `calibrationEaseOffset` in request payload.
5. **UI Integration (`src/app/page.tsx` & `RecommendationCard.tsx`)**:
   - In `page.tsx`, compute the current product's brand offset from stored feedbacks and pass it to `matchSize`.
   - When feedback is submitted in `handleSubmitFeedback`, immediately re-match `currentProduct` with the new offset.
   - In `RecommendationCard.tsx`, display a visual badge: e.g., `"Brand Fit Calibrated: +1.5 cm ease applied based on user feedback"`.

### 4.2 Required Changes for Voice Fit Assistant (R5)

1. **Header Navigation (`src/components/Header.tsx`)**:
   - Add `onOpenVoiceAssistant: () => void` to `HeaderProps`.
   - Render a button in the top action bar:
     ```tsx
     <button
       onClick={onOpenVoiceAssistant}
       className="flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shadow-xs"
       title="Hands-free Voice Fit Assistant"
     >
       <Mic className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
       <span className="hidden sm:inline">Voice Assistant</span>
     </button>
     ```
2. **Main Page (`src/app/page.tsx`)**:
   - Import `VoiceChatModal`.
   - Add `isVoiceModalOpen` state.
   - Pass `onOpenVoiceAssistant={() => setIsVoiceModalOpen(true)}` to `Header`.
   - Render floating action button in bottom-right corner.
   - Mount `<VoiceChatModal ... />` with `onUpdateProfileMeasurements` and `onSetFitPreference`.

---

## 5. Verification Method

### 5.1 Automated Engine Verification
Run the existing engine test script:
```powershell
npx tsx scripts/test-engine.ts
```
Expected output: All 4 base tests pass.

### 5.2 Brand Fit Calibration Automated Test Script
Create and run a new test script (e.g. `scripts/test-calibration.ts`):
1. **Initial Match**: Alex (chest $98\text{ cm}$) on Zara Shirt (M: $106\text{ cm}$, L: $112\text{ cm}$) with `regular` fit $\to$ Recommended Size is **M**.
2. **Ingest `too_small` Feedback**: Add `{ brand: 'Zara', garmentType: 'shirt', rating: 'too_small' }` $\to$ Computed calibration offset is **$+1.5\text{ cm}$**.
3. **Calibrated Match**: Re-run `matchSize(Alex, ZaraShirt, 'regular', +1.5)` $\to$ Recommended Size shifts to **L**.
4. **Ingest `too_large` Feedback on Jeans**: Levi's 511 (31W: $82.5\text{ cm}$, 32W: $85\text{ cm}$). With offset $-1.5\text{ cm}$, recommendation shifts from **32W** to **31W**.
5. Invalidation condition: If recommendation does not shift or jumps multiple sizes inappropriately, verification fails.

### 5.3 UI & Voice Assistant Independent Verification
1. Run `npm run build` to verify type safety and layout compilation.
2. In browser (`http://localhost:3000`):
   - Inspect Header: verify `"Voice Assistant"` button is visible and clickable.
   - Inspect viewport: verify floating microphone action button is rendered in bottom-right corner.
   - Click either button: verify `VoiceChatModal` opens with backdrop, animated greeting, and mic control.
   - Speak or click `"Start Guided Measuring"`: verify progress bar activates and prompts for Chest measurement.
   - Click `"Why this size?"`: verify assistant speaks explanation for current product.
   - Submit a feedback of `"Too Small"` on Zara shirt: verify that the recommendation updates to Size L with a `"Brand Fit Calibrated"` badge.
