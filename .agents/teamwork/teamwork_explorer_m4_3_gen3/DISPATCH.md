# Task Assignment: Explorer 3 Gen 3 (Manifest V3, Popup UI/Settings & Test Script Strategy)

Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_gen3\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md
- Explorer 1 handoff: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_1\handoff.md
- Explorer 2 handoff: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\handoff.md

Objective:
1. Specify the exact `extension/manifest.json` schema conforming to Chrome Manifest V3:
   - `manifest_version: 3`, name, version, description
   - `action`: `default_popup: "popup/popup.html"`, icons
   - `background`: `service_worker: "scripts/background.js"`
   - `content_scripts`: `matches` for Zara, ASOS, H&M, and `<all_urls>`, `js: ["scripts/content.js"]`
   - `permissions`: `["storage", "activeTab", "scripting"]`
   - `host_permissions`: `["http://localhost:3000/*", "http://127.0.0.1:3000/*", "*://*.zara.com/*", "*://*.asos.com/*", "*://*.hm.com/*"]`
   - `icons`: 16, 48, 128
2. Design `extension/popup/` UI (`popup.html`, `popup.css`, `popup.js`):
   - Header with brand logo / title and Settings gear icon toggle
   - Product section: thumbnail image, title, detected brand, detected sizes
   - Profile & Fit section: profile selector (Alex, Taylor, Dad), fit preference selector (`slim`, `regular`, `loose`), "Get Size Recommendation" button
   - Recommendation card: recommended size, confidence badge, fit score %, explanation
   - Settings view: custom backend URL input (default `http://localhost:3000`), "Test Connection" button, connection status badge (`Connected` / `Offline`), persisted via `chrome.storage.sync` with `chrome.storage.local` fallback
3. Specify icon strategy for `extension/icons/icon16.png`, `icon48.png`, `icon128.png` (Node canvas / PNG generator script)
4. Design the automated verification test script `scripts/test-extension.ts`:
   - Validates `manifest.json` against Chrome Manifest V3 schema
   - Tests DOM extraction using JSDOM / Cheerio with mock HTML for Zara, ASOS, H&M, and generic store
   - Tests API connectivity and CORS response on `/api/match` and `/api/parse-product`

Output: Write handoff report to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_gen3\handoff.md`.
