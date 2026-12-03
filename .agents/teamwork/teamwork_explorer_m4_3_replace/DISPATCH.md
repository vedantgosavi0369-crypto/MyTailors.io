# Task Assignment: Explorer 3 Replacement (Manifest V3, Popup UI/Settings & Test Strategy)

Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_replace\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Context:
Predecessor agent encountered an executor network disconnect. You are replacing it to complete the Manifest V3, Popup UI/Settings, and verification strategy investigation.

Objective:
1. Specify the exact `extension/manifest.json` conforming to Manifest V3 (`manifest_version: 3`, `service_worker: "scripts/background.js"`, `content_scripts`, `action.default_popup: "popup/popup.html"`, permissions `["activeTab", "storage", "scripting"]`, `host_permissions: ["http://localhost:3000/*", "http://127.0.0.1:3000/*", "*://*.zara.com/*", "*://*.asos.com/*", "*://*.hm.com/*", "<all_urls>"]`).
2. Design `extension/popup/` UI architecture:
   - Product banner (image, title, brand, detected sizes).
   - Profile selection / measurement inputs (chest, waist, hips, height, weight, unit cm/in).
   - Fit preference selector (`slim`, `regular`, `loose`).
   - "Find My Size" action button and recommended size card (recommended size badge, fit score %, confidence rating, explanation).
   - Settings tab / modal: allows user to enter custom Backend API URL (default: `http://localhost:3000`), a "Test Connection" button that pings `${backendUrl}/api/parse-product` or health endpoint, and status indicator, stored via `chrome.storage.sync` (with `chrome.storage.local` fallback).
3. Specify icon requirements (`extension/icons/icon16.png`, `icon48.png`, `icon128.png`) and how to generate clean canvas/PNG icons.
4. Design automated verification script `scripts/test-extension.ts` (using Node.js / JSDOM / tsx) to validate manifest schema, content script DOM extraction on mock HTML pages, popup message handling, and backend connectivity.

Output requirements:
Write a comprehensive report to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_replace\handoff.md`.
Deliver your report and send a message when done.


## 2026-11-12T07:23:01Z
From: 3ed32d3e-b23f-41ee-8fe8-f15edc82ff10
Priority: MESSAGE_PRIORITY_HIGH
Content: Read your task assignment in c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_replace\DISPATCH.md.
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_replace\

Mandatory inputs to read:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Investigate Manifest V3 configuration, popup UI design, backend settings configuration (default http://localhost:3000), icons generation, and automated verification test strategy (`scripts/test-extension.ts`).
Write your findings and handoff report to:
c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_replace\handoff.md.
When finished, send a message back with your report path.
