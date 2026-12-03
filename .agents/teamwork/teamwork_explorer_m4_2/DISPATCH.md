# Task Assignment: Explorer 2 (DOM Extractors & Extension Messaging)

Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Objective:
Investigate and design DOM extraction logic for shopping websites and runtime messaging:
1. Identify DOM selectors and extraction strategies for Zara (`zara.com`), ASOS (`asos.com`), and H&M (`hm.com`), including product title, brand name, primary image URL, product price/currency, and available size options.
2. Design a robust generic e-commerce fallback using JSON-LD (`schema.org/Product`), OpenGraph meta tags (`og:title`, `og:image`), standard microdata, and standard class/id naming conventions (`.product-title`, `h1`, `select[name*="size"]`, `.size-selector`).
3. Detail the Chrome runtime messaging protocol (`chrome.runtime.sendMessage`, `chrome.tabs.sendMessage`, `chrome.runtime.onMessage`) connecting `content.js`, `background.js` (service worker), and `popup.js`.
4. Address the mixed-content restriction: when shopping on HTTPS sites (e.g. `https://www.zara.com`), fetching `http://localhost:3000` directly from the content script page context can be blocked or trigger mixed content warnings. Explain how performing API calls from `popup.js` or `background.js` avoids mixed-content blocks, and how content script passes extracted product data to the popup.

Output requirements:
Write a comprehensive report to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\handoff.md`.
Deliver your report and send a message when done.


## 2026-11-12T06:57:47Z
Read your task assignment in c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\DISPATCH.md.
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\

Mandatory inputs to read:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m4_extension\SCOPE.md

Investigate DOM extraction logic for Zara, ASOS, H&M, generic e-commerce fallbacks, and the Chrome runtime messaging protocol between content script, background service worker, and popup.
Write your findings and handoff report to:
c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_2\handoff.md.
When finished, send a message back with your report path.
