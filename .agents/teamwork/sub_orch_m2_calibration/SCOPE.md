# SCOPE: Milestone 2 — Brand Fit Calibration Ease Offsets

## Mission
Dynamically calculate calibration ease offsets per brand and garment type using post-purchase feedback data (`too_small`, `perfect`, `too_large`), and adjust future size recommendations for that brand based on these calculated offsets.

## Features Owned
- F4: Feedback Ingestion with Garment Type (update types, modal, API)
- F5: Brand Fit Calibration Math (offset calculation engine with damping and clamping to $\pm 3.5\text{ cm}$)
- F6: Calibrated Size Matching (update `matchSize`, API routes, and recommendation UI)

## Write Ownership
- `src/lib/calibration.ts`
- `src/lib/matching-engine.ts`
- `src/types/index.ts`
- `src/app/api/feedback/route.ts`
- `src/app/api/match/route.ts`
- `src/components/FeedbackModal.tsx`
- `src/components/RecommendationCard.tsx`
- Dedicated tests: `scripts/test-calibration.ts`

## Mandatory Constraints & Requirements
- `too_small` rating -> positive offset (e.g. $+1.5\text{ cm}$), brand runs small, user needs more ease, shifts recommendation toward larger size.
- `too_large` rating -> negative offset (e.g. $-1.5\text{ cm}$), brand runs large, user needs less ease, shifts recommendation toward smaller size.
- `perfect` rating -> dampens offset toward 0.
- Clamped offset range: $[-3.5\text{ cm}, +3.5\text{ cm}]$.
- All implementations must be genuine. DO NOT CHEAT. DO NOT hardcode test results.
