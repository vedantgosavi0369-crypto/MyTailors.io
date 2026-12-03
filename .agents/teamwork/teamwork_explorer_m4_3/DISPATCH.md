# Task Assignment: Explorer 3 (Manifest V3, Popup UI/Settings & Test Strategy)

Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Objective:
Investigate Manifest V3 configuration, Popup UI design, custom settings architecture, and verification strategy:
1. Specify the exact `extension/manifest.json` schema conforming to Manifest V3 (`manifest_version: 3`, `service_worker: "scripts/background.js"`, `content_scripts`, `action.default_popup: "popup/popup.html"`, permissions `["activeTab", "storage"]`, `host_permissions: ["http://localhost:3000/*", "http://127.0.0.1:3000/*", "*://*.zara.com/*", "*://*.asos.com/*", "*://*.hm.com/*", "<all_urls>"]`).
2. Design `extension/popup/` UI architecture:
   - Extracted product banner (image, title, brand, detected sizes).
   - Profile selection / measurement inputs (chest, waist, hips, height, weight, unit cm/in).
   - Fit preference selector (`slim`, `regular`, `loose`).
   - "Find My Size" action button and recommended size card (recommended size badge, fit score %, confidence rating, explanation).
   - Settings tab / modal: allows user to enter custom Backend API URL (default: `http://localhost:3000`), a "Test Connection" button that pings `${backendUrl}/api/parse-product` or health endpoint, and status indicator, stored via `chrome.storage.sync` (with `chrome.storage.local` fallback).
3. Specify icon requirements (`extension/icons/icon16.png`, `icon48.png`, `icon128.png`) and how to generate or bundle clean icons.
4. Design automated verification script `scripts/test-extension.ts` (using Node.js / JSDOM / tsx or Playwright/Puppeteer/unit tests) to thoroughly validate manifest schema, content script DOM extraction on mock HTML pages, popup message handling, and backend connectivity.

Output requirements:
Write a comprehensive report to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3\handoff.md`.
Deliver your report and send a message when done.


## 2026-11-12T06:58:17Z
Read your task assignment in c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3\DISPATCH.md.
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3\

Mandatory inputs to read:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Investigate Manifest V3 configuration, popup UI design, backend settings configuration (default http://localhost:3000), icons generation, and automated verification test strategy (`scripts/test-extension.ts`).
Write your findings and handoff report to:
c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3\handoff.md.
When finished, send a message back with your report path.
