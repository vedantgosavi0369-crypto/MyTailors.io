## 2026-11-12T06:25:01Z
You are the Sub-Orchestrator for Milestone 4 (Manifest V3 Chrome Browser Extension).
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\
Parent conversation ID: db509932-9ce9-401d-94e3-640ffb71e526

Mandatory Documents:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Your Mission:
Execute Milestone 4 via the standard iteration cycle:
1. Dispatch Worker (teamwork_worker) to:
   - Create `extension/manifest.json` conforming to Chrome Manifest V3 specifications (service worker `background.js`, content script `content.js` with matches for Zara, ASOS, H&M, popup action, storage & activeTab permissions, host permissions for localhost:3000 and the shopping sites).
   - Create `extension/scripts/background.js` (service worker proxying or handling lifecycle).
   - Create `extension/scripts/content.js` (DOM extraction for Zara, ASOS, H&M, and generic fallback; extracts product title, brand, image, available sizes; communicates via runtime messaging to popup to prevent HTTPS-to-HTTP mixed content blocks).
   - Create `extension/popup/` (`popup.html`, `popup.css`, `popup.js`):
     - Displays extracted product information.
     - Lets user pick profile / measurements / fit preference.
     - Calls backend API (`${backendUrl}/api/match` and/or `/api/parse-product`) to get recommended size.
     - Displays recommended size card with confidence, fit score, and explanation.
     - Includes Settings tab / view to configure custom backend API URL (defaulting to `http://localhost:3000`) with connection test button, persisted via `chrome.storage.sync` or `local`.
   - Create clean icons in `extension/icons/` (icon16.png, icon48.png, icon128.png) or SVG/canvas generators.
   - Update `next.config.ts` and Next.js routes to allow CORS headers from extension origins.
   - Create automated verification script in `scripts/test-extension.ts`.
2. Dispatch Reviewer (teamwork_reviewer) to verify Manifest V3 schema validity, DOM extractor logic, and CORS compliance.
3. Dispatch Challenger (teamwork_challenger) to test with mock DOMs for Zara, ASOS, H&M, custom backend URL changes, and error handling.
4. Dispatch Forensic Auditor (teamwork_auditor) to verify genuine implementation (NO hardcoding).
5. Gate check and write handoff.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Report back to parent db509932-9ce9-401d-94e3-640ffb71e526 via send_message when complete.
