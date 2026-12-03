# SCOPE: Milestone 5 — Voice Fit Assistant UI Integration

## Mission
Ensure the Voice Fit Assistant component (`src/components/VoiceChatModal.tsx`) is fully integrated and accessible in the main trialRoom application UI.

## Features Owned
- F16: Header Voice Assistant Trigger (`src/components/Header.tsx` button with Mic icon)
- F17: Floating Mic Action Button (`src/app/page.tsx` fixed bottom-right corner button)
- F18: VoiceChatModal UI Mounting & Callbacks (`src/app/page.tsx` wired to `onUpdateProfileMeasurements` and `onSetFitPreference`)

## Write Ownership
- `src/components/Header.tsx`
- `src/app/page.tsx`

## Mandatory Constraints & Requirements
- `VoiceChatModal` must be mounted in `src/app/page.tsx` and can be launched/interacted with by the user.
- Speech recognition callbacks must cleanly update active profile measurements and fit preferences.
- Zero TypeScript errors or Next.js build compilation warnings.
- All implementations must be genuine. DO NOT CHEAT.
