# SCOPE: Milestone 4 — Manifest V3 Chrome Browser Extension

## Mission
Implement a Manifest V3 Chrome extension in the `extension/` directory that extracts product information from shopping sites (including Zara, ASOS, H&M) and queries the trialRoom API to display recommended sizes directly in the extension popup. The extension must connect to the local development server (`http://localhost:3000`) by default, and include a settings or options field in the popup to configure a custom backend API URL. Also configure CORS headers on the Next.js API endpoints.

## Features Owned
- F11: Manifest V3 Extension Core (`extension/manifest.json` conforming to V3 with background service worker, popup action, activeTab/storage permissions, and host_permissions)
- F12: E-commerce Content Script (`extension/scripts/content.js` extracting product title, brand, image, available sizes for Zara, ASOS, H&M, and generic e-commerce fallback)
- F13: Extension Popup UI & Backend Matching (`extension/popup/` showing product info, active profile selector, fit preference, "Get My Size" button, and size recommendation card with confidence and score)
- F14: Extension Custom Backend Settings (Popup settings tab to configure backend API URL, defaulting to `http://localhost:3000`, with connection testing and persistent storage in `chrome.storage.sync` / `local`)
- F15: Next.js API CORS Headers (`next.config.ts` and API routes `/api/parse-product` and `/api/match` supporting CORS headers and OPTIONS preflights)

## Write Ownership
- `extension/manifest.json`
- `extension/scripts/background.js`
- `extension/scripts/content.js`
- `extension/popup/popup.html`
- `extension/popup/popup.css`
- `extension/popup/popup.js`
- `extension/icons/` (icon16.png, icon48.png, icon128.png)
- `extension/README.md`
- `next.config.ts` (CORS headers configuration)
- Dedicated tests: `scripts/test-extension.ts`

## Mandatory Constraints & Requirements
- Strict Manifest V3 conformance (`"manifest_version": 3`).
- Supported brands: Zara (`zara.com`), ASOS (`asos.com`), H&M (`hm.com`), plus generic e-commerce fallback.
- Default backend URL: `http://localhost:3000`. Configurable in popup settings.
- Content script communicates via messaging to popup/background to avoid HTTPS-to-HTTP mixed content blocks.
- All implementations must be genuine. DO NOT CHEAT. DO NOT hardcode test results.
