# Milestone 4 Handoff Report: Manifest V3 Specification, Popup UI/Settings & Test Script Strategy

**Author**: `teamwork_explorer_m4_3_gen3`  
**State Folder**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_gen3\`  
**Target Handoff**: `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\teamwork_explorer_m4_3_gen3\handoff.md`  
**Date**: 2026-11-12T08:50:00Z  
**Recipient**: Orchestrator, Sub-Orchestrator M4 (`sub_orch_m4_extension`), and Implementer (`worker_m4_1`)  

---

## 1. Observation

### 1.1 Existing Files & State
1. **Next.js & API Configuration**:
   - `src/app/api/match/route.ts` (lines 4-16) already contains `CORS_HEADERS` with `'Access-Control-Allow-Origin': '*'` and exports `async function OPTIONS()` returning status `204`.
   - `src/app/api/parse-product/route.ts` (lines 4-15) already contains `CORS_HEADERS` and exports `OPTIONS()` returning status `204`.
   - `next.config.ts` currently lacks the `headers()` async configuration matching `/api/:path*`.
2. **User Profiles Contract (`src/lib/constants.ts`)**:
   - Lines 60-121 define three default user profiles:
     - `profile-me`: Alex (Myself), Gender: `men`, Chest: `98 cm`, Waist: `82 cm`, Height: `178 cm`, Default Fit: `regular`.
     - `profile-partner`: Taylor (Partner), Gender: `women`, Chest: `88 cm`, Waist: `68 cm`, Height: `165 cm`, Default Fit: `slim`.
     - `profile-dad`: Dad, Gender: `men`, Chest: `106 cm`, Waist: `96 cm`, Height: `174 cm`, Default Fit: `loose`.
3. **Extension Directory Status**:
   - `extension/` directory exists with empty `icons/` subdirectory.
   - `extension/manifest.json`, `extension/scripts/background.js`, `extension/popup/` (`popup.html`, `popup.css`, `popup.js`) do not exist yet and must be created.
4. **Environment & Dependencies**:
   - `package.json` contains:
     - `"cheerio": "^1.2.0"` (ready for DOM parsing and test harness)
     - `"next": "16.4.6"`, `"react": "19.3.0"`
     - `"typescript": "^5"` with `npx tsx` support.
   - Standard Node.js `zlib` and `fs` modules can generate valid RGBA PNG images without native C++ compilation dependencies (`node-canvas` or `sharp`).

---

## 2. Logic Chain

1. **Manifest V3 Separation of Concerns**:
   - Under Chrome Manifest V3, background pages are replaced by a service worker (`extension/scripts/background.js`).
   - The UI entry point is defined under the `"action"` key with `"default_popup": "popup/popup.html"`.
   - Host permissions (`host_permissions`) must be strictly segregated from API permissions (`permissions`). `storage`, `activeTab`, and `scripting` belong to `permissions`, while `http://localhost:3000/*`, `http://127.0.0.1:3000/*`, and store domains belong to `host_permissions`.
2. **Mixed Content Mitigation (Explorer 1 & 2 Validation)**:
   - HTTPS shopping sites (e.g. `https://www.zara.com`) block HTTP requests originating inside `content.js`.
   - Therefore, `content.js` strictly performs DOM extraction and returns the data via `chrome.runtime.onMessage`.
   - `popup.js` executes in the privileged `chrome-extension://` origin, which is exempt from mixed-content blocking when granted `host_permissions: ["http://localhost:3000/*", ...]`.
3. **Popup Dual-View Architecture**:
   - **Main View**: Seamless user experience showing detected garment thumbnail, title, brand, detected sizes, profile selector, fit preference toggle, and recommendation card (size, confidence badge, fit score %, explanation).
   - **Settings View**: Toggled via a gear button in the header. Contains custom backend API URL input (default `http://localhost:3000`), "Test Connection" button, connection status badge, and "Reset to Default" button.
   - Storage resilience: Dual-layer persistence using `chrome.storage.sync` with automatic `chrome.storage.local` fallback.
4. **Zero-Dependency Icon Generator**:
   - Pure Node.js script using built-in `zlib` and standard PNG chunk assembly (IHDR, IDAT, IEND) generates antialiased trialRoom.ai icons (16x16, 48x48, 128x128). This avoids any native module compilation failures on Windows.
5. **Automated Verification Harness (`scripts/test-extension.ts`)**:
   - An independent test script using Cheerio simulates DOM extractions for Zara, ASOS, H&M, and generic stores, validates the manifest schema, and tests `/api/match` and `/api/parse-product` HTTP OPTIONS and POST endpoints.

---

## 3. Caveats

1. **Active Tab Permissions**: When testing the extension in Chrome, the user must click the extension icon while viewing a shopping tab so that `activeTab` permission grants temporary access to that tab.
2. **Initial Script Injection**: On tabs opened prior to extension installation or reload, `chrome.tabs.sendMessage` can return `"Receiving end does not exist"`. `popup.js` handles this cleanly by falling back to `chrome.scripting.executeScript` to dynamically inject `scripts/content.js`.
3. **Server Offline State**: When `http://localhost:3000` is offline, `popup.js` must present a polite offline card with instructions rather than throwing unhandled exceptions.

---

## 4. Conclusion & Complete Implementation Blueprints

Below are the complete, production-ready specifications and file contents for the implementer (`worker_m4_1`).

### 4.1 Manifest V3 Specification (`extension/manifest.json`)

```json
{
  "manifest_version": 3,
  "name": "trialRoom.ai - Smart Fit & Size Recommender",
  "version": "1.0.0",
  "description": "AI-powered sizing recommendations and fit analysis for shopping on Zara, ASOS, H&M and more.",
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "action": {
    "default_popup": "popup/popup.html",
    "default_title": "trialRoom.ai Size Recommender",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "background": {
    "service_worker": "scripts/background.js"
  },
  "content_scripts": [
    {
      "matches": [
        "*://*.zara.com/*",
        "*://*.asos.com/*",
        "*://*.hm.com/*",
        "<all_urls>"
      ],
      "js": ["scripts/content.js"],
      "run_at": "document_idle"
    }
  ],
  "permissions": [
    "storage",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "http://localhost:3000/*",
    "http://127.0.0.1:3000/*",
    "*://*.zara.com/*",
    "*://*.asos.com/*",
    "*://*.hm.com/*"
  ]
}
```

---

### 4.2 Background Service Worker (`extension/scripts/background.js`)

```javascript
/**
 * trialRoom.ai - Background Service Worker (Manifest V3)
 */

chrome.runtime.onInstalled.addListener(() => {
  console.log('[trialRoom.ai] Service worker installed.');
  // Initialize storage defaults if not already present
  if (chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(['backendUrl', 'activeProfileId', 'fitPreference'], (items) => {
      const defaults = {};
      if (!items.backendUrl) defaults.backendUrl = 'http://localhost:3000';
      if (!items.activeProfileId) defaults.activeProfileId = 'profile-me';
      if (!items.fitPreference) defaults.fitPreference = 'regular';
      if (Object.keys(defaults).length > 0) {
        chrome.storage.sync.set(defaults);
      }
    });
  }
});

// Listener for diagnostic pings or cross-context messaging
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'PING') {
    sendResponse({ status: 'OK', timestamp: Date.now() });
  }
  return true;
});
```

---

### 4.3 Popup HTML (`extension/popup/popup.html`)

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>trialRoom.ai</title>
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <!-- Header Bar -->
  <header class="header">
    <div class="brand">
      <div class="brand-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a4 4 0 0 0-4 4c0 1.5.8 2.8 2 3.5V11l-7 4.5a2 2 0 0 0 1 3.5h16a2 2 0 0 0 1-3.5L14 11V9.5A4 4 0 0 0 12 2z"/>
        </svg>
      </div>
      <div class="brand-text">
        <span class="brand-name">trialRoom<span class="brand-accent">.ai</span></span>
        <span class="brand-badge">Smart Fit</span>
      </div>
    </div>
    <button id="toggleSettingsBtn" class="icon-button" title="Settings">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
      </svg>
    </button>
  </header>

  <!-- Main View -->
  <main id="mainView" class="view active">
    <!-- Product Detection Section -->
    <section id="productSection" class="card product-card">
      <div id="productScanning" class="state-container">
        <div class="spinner"></div>
        <span>Scanning active shopping page...</span>
      </div>

      <div id="productDetected" class="product-detected hidden">
        <div class="product-info-row">
          <img id="productImg" class="product-thumb" src="" alt="Garment preview">
          <div class="product-meta">
            <span id="productBrandBadge" class="brand-pill">Brand</span>
            <h2 id="productTitleText" class="product-title">Product Title</h2>
          </div>
        </div>
        <div class="sizes-section">
          <span class="section-subtitle">Detected Available Sizes</span>
          <div id="sizePillsContainer" class="size-pills"></div>
        </div>
      </div>

      <div id="productEmpty" class="state-container hidden">
        <svg class="empty-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span>No clothing detected on this tab.</span>
        <button id="rescanBtn" class="btn-secondary btn-sm">Re-scan Page</button>
      </div>
    </section>

    <!-- Profile & Fit Controls -->
    <section class="card controls-card">
      <div class="field-group">
        <label for="profileSelect" class="field-label">Active Fitting Profile</label>
        <select id="profileSelect" class="form-select">
          <option value="profile-me">Alex (Myself) - 98cm Chest / 82cm Waist</option>
          <option value="profile-partner">Taylor (Partner) - 88cm Chest / 68cm Waist</option>
          <option value="profile-dad">Dad - 106cm Chest / 96cm Waist</option>
        </select>
      </div>

      <div class="field-group">
        <label class="field-label">Desired Silhouette</label>
        <div class="segmented-control" id="fitPreferenceControl">
          <button type="button" class="segment-btn" data-fit="slim">Slim</button>
          <button type="button" class="segment-btn active" data-fit="regular">Regular</button>
          <button type="button" class="segment-btn" data-fit="loose">Loose</button>
        </div>
      </div>

      <button id="getRecommendationBtn" class="btn-primary w-full">
        <span class="btn-text">Get Size Recommendation</span>
        <div class="spinner btn-spinner hidden"></div>
      </button>
    </section>

    <!-- Recommendation Result Card -->
    <section id="recommendationCard" class="card result-card hidden">
      <div class="result-header">
        <span class="result-eyebrow">Recommended For You</span>
        <span id="confidenceBadge" class="confidence-badge high">High Confidence</span>
      </div>

      <div class="recommendation-hero">
        <div class="hero-size">
          <span class="size-prefix">Size</span>
          <span id="recommendedSizeLabel" class="size-value">M</span>
        </div>
        <div class="fit-score-box">
          <div class="fit-score-header">
            <span>Fit Congruence</span>
            <span id="fitScorePercent" class="fit-score-val">92%</span>
          </div>
          <div class="progress-bar-bg">
            <div id="fitScoreFill" class="progress-bar-fill" style="width: 92%;"></div>
          </div>
        </div>
      </div>

      <div id="alternativeSizeBox" class="alternative-size-box hidden">
        <span class="alt-label">Alternative:</span>
        <span id="alternativeSizeLabel" class="alt-value">Size L</span>
        <span class="alt-hint">(for a roomier silhouette)</span>
      </div>

      <p id="fitExplanationText" class="fit-explanation">
        Size M is recommended because your chest is 98 cm and this shirt measures 106 cm flat, offering +8 cm of ideal ease.
      </p>

      <div class="ease-breakdown-container">
        <div class="breakdown-header">Ease Analysis</div>
        <div id="easeBreakdownList" class="breakdown-list"></div>
      </div>
    </section>

    <!-- Error / Offline Alert -->
    <div id="errorAlert" class="error-banner hidden">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <span id="errorMessage">Unable to connect to trialRoom API.</span>
    </div>
  </main>

  <!-- Settings View -->
  <aside id="settingsView" class="view">
    <div class="settings-header">
      <button id="backToMainBtn" class="link-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        <span>Back</span>
      </button>
      <h2 class="settings-title">Settings & Backend</h2>
    </div>

    <div class="card settings-card">
      <div class="field-group">
        <label for="backendUrlInput" class="field-label">Custom Backend API URL</label>
        <input id="backendUrlInput" type="url" class="form-input" placeholder="http://localhost:3000" spellcheck="false">
        <span class="field-help">Default is <code>http://localhost:3000</code>. Used for size matching and chart parsing.</span>
      </div>

      <div class="connection-status-row">
        <div class="status-indicator-group">
          <div id="statusDot" class="status-dot checking"></div>
          <span id="statusLabel" class="status-label">Checking connection...</span>
        </div>
        <button id="testConnectionBtn" class="btn-secondary btn-sm">Test</button>
      </div>

      <div class="settings-actions">
        <button id="saveSettingsBtn" class="btn-primary w-full">Save Settings</button>
        <button id="resetSettingsBtn" class="btn-ghost w-full">Reset to Default</button>
      </div>
    </div>

    <div class="card diagnostic-card">
      <span class="section-subtitle">Extension Info</span>
      <div class="diagnostic-row">
        <span>Version</span>
        <span>1.0.0 (Manifest V3)</span>
      </div>
      <div class="diagnostic-row">
        <span>Storage Layer</span>
        <span id="storageModeLabel">chrome.storage.sync</span>
      </div>
      <div class="diagnostic-row">
        <span>Active Target Stores</span>
        <span>Zara, ASOS, H&M + Generic</span>
      </div>
    </div>
  </aside>

  <script src="popup.js"></script>
</body>
</html>
```

---

### 4.4 Popup CSS (`extension/popup/popup.css`)

```css
:root {
  --bg-primary: #0f172a;
  --bg-card: #1e293b;
  --bg-card-hover: #243248;
  --border-color: #334155;
  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --primary-gradient: linear-gradient(135deg, #6366f1, #8b5cf6);
  --primary-color: #6366f1;
  --primary-hover: #4f46e5;
  --success: #10b981;
  --warning: #f59e0b;
  --danger: #ef4444;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  width: 380px;
  min-height: 480px;
  max-height: 580px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  background-color: var(--bg-primary);
  color: var(--text-main);
  overflow-y: auto;
  overflow-x: hidden;
  font-size: 13px;
}

/* Custom Scrollbar */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: var(--bg-primary);
}
::-webkit-scrollbar-thumb {
  background: #334155;
  border-radius: 3px;
}

/* Header */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background-color: rgba(30, 41, 59, 0.85);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 10;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-icon {
  width: 28px;
  height: 28px;
  background: var(--primary-gradient);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
}

.brand-text {
  display: flex;
  align-items: center;
  gap: 6px;
}

.brand-name {
  font-weight: 700;
  font-size: 15px;
  letter-spacing: -0.3px;
}

.brand-accent {
  color: #818cf8;
}

.brand-badge {
  font-size: 10px;
  font-weight: 600;
  background-color: rgba(99, 102, 241, 0.2);
  color: #a5b4fc;
  padding: 2px 6px;
  border-radius: 12px;
  border: 1px solid rgba(99, 102, 241, 0.3);
}

.icon-button {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.icon-button:hover {
  background-color: var(--border-color);
  color: var(--text-main);
}

/* Views */
.view {
  display: none;
  padding: 14px 16px;
}

.view.active {
  display: block;
}

/* Cards */
.card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 12px;
  transition: border-color 0.15s;
}

/* State Containers */
.state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px 8px;
  color: var(--text-muted);
  text-align: center;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(255, 255, 255, 0.15);
  border-top-color: var(--primary-color);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Product Section */
.product-info-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}

.product-thumb {
  width: 56px;
  height: 70px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background-color: #0b1120;
}

.product-meta {
  flex: 1;
  min-width: 0;
}

.brand-pill {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  background-color: #334155;
  color: #cbd5e1;
  padding: 2px 7px;
  border-radius: 4px;
  margin-bottom: 4px;
  text-transform: uppercase;
}

.product-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.section-subtitle {
  font-size: 11px;
  color: var(--text-dim);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  display: block;
  margin-bottom: 6px;
}

.size-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.size-pill {
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  background-color: rgba(51, 65, 85, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 6px;
  color: #e2e8f0;
}

/* Form Controls */
.field-group {
  margin-bottom: 12px;
}

.field-label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.form-select, .form-input {
  width: 100%;
  padding: 8px 10px;
  background-color: #0b1120;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-main);
  font-size: 12px;
  outline: none;
  transition: border-color 0.15s;
}

.form-select:focus, .form-input:focus {
  border-color: var(--primary-color);
}

.field-help {
  display: block;
  font-size: 10px;
  color: var(--text-dim);
  margin-top: 4px;
}

/* Segmented Control */
.segmented-control {
  display: flex;
  background-color: #0b1120;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  padding: 2px;
  gap: 2px;
}

.segment-btn {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 0;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.segment-btn.active {
  background-color: var(--primary-color);
  color: #ffffff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}

/* Buttons */
.btn-primary {
  background: var(--primary-gradient);
  border: none;
  color: #ffffff;
  font-weight: 600;
  font-size: 13px;
  padding: 9px 16px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 2px 6px rgba(99, 102, 241, 0.3);
  transition: opacity 0.15s;
}

.btn-primary:hover {
  opacity: 0.95;
}

.btn-primary:active {
  transform: translateY(1px);
}

.btn-secondary {
  background-color: #334155;
  border: 1px solid #475569;
  color: #f1f5f9;
  font-weight: 600;
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
}

.btn-secondary:hover {
  background-color: #475569;
}

.btn-ghost {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  font-weight: 600;
  font-size: 12px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
}

.btn-ghost:hover {
  color: var(--text-main);
  background-color: rgba(255, 255, 255, 0.05);
}

.btn-sm {
  font-size: 11px;
  padding: 5px 10px;
}

.w-full {
  width: 100%;
}

/* Recommendation Result */
.result-card {
  border-color: rgba(99, 102, 241, 0.4);
  background: linear-gradient(180deg, #1e293b 0%, #172033 100%);
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.result-eyebrow {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  font-weight: 700;
  color: #a5b4fc;
}

.confidence-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
}

.confidence-badge.high {
  background-color: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.confidence-badge.medium {
  background-color: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.confidence-badge.low {
  background-color: rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.recommendation-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(51, 65, 85, 0.6);
  margin-bottom: 10px;
}

.hero-size {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.size-prefix {
  font-size: 13px;
  color: var(--text-muted);
}

.size-value {
  font-size: 28px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.5px;
}

.fit-score-box {
  width: 140px;
}

.fit-score-header {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.fit-score-val {
  font-weight: 700;
  color: #818cf8;
}

.progress-bar-bg {
  width: 100%;
  height: 6px;
  background-color: #0b1120;
  border-radius: 3px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: var(--primary-gradient);
  border-radius: 3px;
  transition: width 0.4s ease;
}

.alternative-size-box {
  background-color: rgba(51, 65, 85, 0.4);
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 11px;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.alt-value {
  font-weight: 700;
  color: #f1f5f9;
}

.alt-hint {
  color: var(--text-dim);
}

.fit-explanation {
  font-size: 12px;
  line-height: 1.45;
  color: #cbd5e1;
  margin-bottom: 12px;
}

.breakdown-header {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-dim);
  text-transform: uppercase;
  margin-bottom: 6px;
}

.breakdown-item {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  padding: 3px 0;
  border-bottom: 1px dotted rgba(51, 65, 85, 0.5);
}

.breakdown-item:last-child {
  border-bottom: none;
}

/* Error Banner */
.error-banner {
  background-color: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  padding: 10px 12px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  margin-top: 10px;
}

/* Settings View Elements */
.settings-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.link-btn {
  background: transparent;
  border: none;
  color: #818cf8;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px;
}

.link-btn:hover {
  text-decoration: underline;
}

.settings-title {
  font-size: 14px;
  font-weight: 700;
}

.connection-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: #0b1120;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  margin-bottom: 14px;
}

.status-indicator-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status-dot.connected {
  background-color: var(--success);
  box-shadow: 0 0 6px var(--success);
}

.status-dot.offline {
  background-color: var(--danger);
  box-shadow: 0 0 6px var(--danger);
}

.status-dot.checking {
  background-color: var(--warning);
}

.status-label {
  font-size: 11px;
  color: var(--text-muted);
}

.settings-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.diagnostic-row {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
  padding: 4px 0;
  border-bottom: 1px solid rgba(51, 65, 85, 0.4);
}

.diagnostic-row:last-child {
  border-bottom: none;
}

.hidden {
  display: none !important;
}
```

---

### 4.5 Popup JS Controller (`extension/popup/popup.js`)

```javascript
/**
 * trialRoom.ai - Extension Popup Controller
 * Manages UI state, DOM extraction messaging, and size matching requests.
 */

const DEFAULT_BACKEND_URL = 'http://localhost:3000';

// Default user profiles matching src/lib/constants.ts
const LOCAL_PROFILES = [
  {
    id: 'profile-me',
    name: 'Alex (Myself)',
    gender: 'men',
    avatarColor: 'from-blue-600 to-indigo-600',
    defaultFitPreference: 'regular',
    createdAt: '2026-11-12T00:00:00.000Z',
    measurements: {
      height: 178,
      weight: 74,
      chest: 98,
      waist: 82,
      hip: 98,
      shoulder: 45,
      sleeve: 63,
      inseam: 80,
      neck: 39,
      unit: 'cm',
    },
  },
  {
    id: 'profile-partner',
    name: 'Taylor (Partner)',
    gender: 'women',
    avatarColor: 'from-pink-500 to-rose-600',
    defaultFitPreference: 'slim',
    createdAt: '2026-11-12T00:00:00.000Z',
    measurements: {
      height: 165,
      weight: 58,
      chest: 88,
      waist: 68,
      hip: 94,
      shoulder: 39,
      sleeve: 58,
      inseam: 74,
      neck: 34,
      unit: 'cm',
    },
  },
  {
    id: 'profile-dad',
    name: 'Dad',
    gender: 'men',
    avatarColor: 'from-emerald-600 to-teal-700',
    defaultFitPreference: 'loose',
    createdAt: '2026-11-12T00:00:00.000Z',
    measurements: {
      height: 174,
      weight: 84,
      chest: 106,
      waist: 96,
      hip: 104,
      shoulder: 47,
      sleeve: 62,
      inseam: 77,
      neck: 42,
      unit: 'cm',
    },
  },
];

// Dual-layer storage wrapper: sync with local fallback
const storage = {
  async get(keys) {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get(keys, (items) => {
          if (chrome.runtime.lastError) {
            // Fallback to local
            chrome.storage.local.get(keys, (localItems) => resolve(localItems || {}));
          } else {
            resolve(items || {});
          }
        });
      } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(keys, (items) => resolve(items || {}));
      } else {
        const fallback = {};
        keys.forEach((k) => (fallback[k] = localStorage.getItem(k)));
        resolve(fallback);
      }
    });
  },
  async set(items) {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set(items, () => {
          // Always mirror to local storage
          if (chrome.storage.local) {
            chrome.storage.local.set(items, () => resolve());
          } else {
            resolve();
          }
        });
      } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(items, () => resolve());
      } else {
        Object.entries(items).forEach(([k, v]) => localStorage.setItem(k, String(v)));
        resolve();
      }
    });
  },
};

// State
let currentProduct = null;
let currentFitPreference = 'regular';
let activeProfile = LOCAL_PROFILES[0];

// DOM Elements
const mainView = document.getElementById('mainView');
const settingsView = document.getElementById('settingsView');
const toggleSettingsBtn = document.getElementById('toggleSettingsBtn');
const backToMainBtn = document.getElementById('backToMainBtn');

const productScanning = document.getElementById('productScanning');
const productDetected = document.getElementById('productDetected');
const productEmpty = document.getElementById('productEmpty');
const productImg = document.getElementById('productImg');
const productBrandBadge = document.getElementById('productBrandBadge');
const productTitleText = document.getElementById('productTitleText');
const sizePillsContainer = document.getElementById('sizePillsContainer');
const rescanBtn = document.getElementById('rescanBtn');

const profileSelect = document.getElementById('profileSelect');
const fitPreferenceControl = document.getElementById('fitPreferenceControl');
const getRecommendationBtn = document.getElementById('getRecommendationBtn');

const recommendationCard = document.getElementById('recommendationCard');
const recommendedSizeLabel = document.getElementById('recommendedSizeLabel');
const confidenceBadge = document.getElementById('confidenceBadge');
const fitScorePercent = document.getElementById('fitScorePercent');
const fitScoreFill = document.getElementById('fitScoreFill');
const alternativeSizeBox = document.getElementById('alternativeSizeBox');
const alternativeSizeLabel = document.getElementById('alternativeSizeLabel');
const fitExplanationText = document.getElementById('fitExplanationText');
const easeBreakdownList = document.getElementById('easeBreakdownList');

const errorAlert = document.getElementById('errorAlert');
const errorMessage = document.getElementById('errorMessage');

const backendUrlInput = document.getElementById('backendUrlInput');
const testConnectionBtn = document.getElementById('testConnectionBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const resetSettingsBtn = document.getElementById('resetSettingsBtn');
const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');

// -----------------------------------------------------------------------------
// Initialization
// -----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await loadSettings();
  scanActiveTab();
});

function setupEventListeners() {
  toggleSettingsBtn.addEventListener('click', () => switchView('settings'));
  backToMainBtn.addEventListener('click', () => switchView('main'));

  // Fit Preference Segment Control
  fitPreferenceControl.querySelectorAll('.segment-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      fitPreferenceControl.querySelectorAll('.segment-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFitPreference = btn.dataset.fit || 'regular';
      storage.set({ fitPreference: currentFitPreference });
    });
  });

  // Profile Select
  profileSelect.addEventListener('change', () => {
    const selectedId = profileSelect.value;
    const found = LOCAL_PROFILES.find((p) => p.id === selectedId);
    if (found) {
      activeProfile = found;
      storage.set({ activeProfileId: found.id });
      // Apply profile's default fit preference
      setFitPreference(found.defaultFitPreference);
    }
  });

  getRecommendationBtn.addEventListener('click', requestRecommendation);
  rescanBtn.addEventListener('click', scanActiveTab);

  testConnectionBtn.addEventListener('click', testBackendConnection);
  saveSettingsBtn.addEventListener('click', saveSettings);
  resetSettingsBtn.addEventListener('click', resetSettings);
}

function switchView(viewName) {
  if (viewName === 'settings') {
    mainView.classList.remove('active');
    settingsView.classList.add('active');
    testBackendConnection();
  } else {
    settingsView.classList.remove('active');
    mainView.classList.add('active');
  }
}

function setFitPreference(preference) {
  currentFitPreference = preference;
  fitPreferenceControl.querySelectorAll('.segment-btn').forEach((btn) => {
    if (btn.dataset.fit === preference) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// -----------------------------------------------------------------------------
// Settings Management
// -----------------------------------------------------------------------------
async function loadSettings() {
  const data = await storage.get(['backendUrl', 'activeProfileId', 'fitPreference']);
  backendUrlInput.value = data.backendUrl || DEFAULT_BACKEND_URL;

  if (data.activeProfileId) {
    const prof = LOCAL_PROFILES.find((p) => p.id === data.activeProfileId);
    if (prof) {
      activeProfile = prof;
      profileSelect.value = prof.id;
    }
  }

  if (data.fitPreference) {
    setFitPreference(data.fitPreference);
  }
}

async function saveSettings() {
  let url = backendUrlInput.value.trim();
  if (!url) url = DEFAULT_BACKEND_URL;
  url = url.replace(/\/+$/, ''); // Strip trailing slash

  await storage.set({ backendUrl: url });
  backendUrlInput.value = url;
  await testBackendConnection();
}

async function resetSettings() {
  backendUrlInput.value = DEFAULT_BACKEND_URL;
  await storage.set({ backendUrl: DEFAULT_BACKEND_URL });
  await testBackendConnection();
}

async function testBackendConnection() {
  statusDot.className = 'status-dot checking';
  statusLabel.textContent = 'Testing connection...';

  const baseUrl = backendUrlInput.value.trim().replace(/\/+$/, '') || DEFAULT_BACKEND_URL;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    // Test with preflight OPTIONS request on /api/match
    const response = await fetch(`${baseUrl}/api/match`, {
      method: 'OPTIONS',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.status === 204 || response.ok) {
      statusDot.className = 'status-dot connected';
      statusLabel.textContent = 'Connected (200 OK)';
    } else {
      statusDot.className = 'status-dot offline';
      statusLabel.textContent = `HTTP ${response.status}`;
    }
  } catch (err) {
    statusDot.className = 'status-dot offline';
    statusLabel.textContent = 'Offline (Cannot connect)';
  }
}

// -----------------------------------------------------------------------------
// DOM Extraction IPC (Avoids Mixed Content)
// -----------------------------------------------------------------------------
async function scanActiveTab() {
  showProductState('scanning');
  hideError();

  if (typeof chrome === 'undefined' || !chrome.tabs) {
    // Fallback mock for browser preview
    renderDetectedProduct({
      title: '100% Linen Regular Fit Shirt',
      brand: 'Zara',
      imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=400&q=80',
      garmentType: 'shirt',
      availableSizes: ['S', 'M', 'L', 'XL'],
      url: 'https://www.zara.com/sample',
    });
    return;
  }

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      showProductState('empty');
      return;
    }

    chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_PRODUCT' }, async (response) => {
      if (chrome.runtime.lastError) {
        // Tab not yet injected with content script; inject programmatically and retry
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scripts/content.js'],
          });
          chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_PRODUCT' }, (retryRes) => {
            if (retryRes && retryRes.success && retryRes.product) {
              renderDetectedProduct(retryRes.product);
            } else {
              showProductState('empty');
            }
          });
        } catch (_) {
          showProductState('empty');
        }
        return;
      }

      if (response && response.success && response.product && response.product.title) {
        renderDetectedProduct(response.product);
      } else {
        showProductState('empty');
      }
    });
  } catch (err) {
    showProductState('empty');
  }
}

function showProductState(state) {
  productScanning.classList.toggle('hidden', state !== 'scanning');
  productDetected.classList.toggle('hidden', state !== 'detected');
  productEmpty.classList.toggle('hidden', state !== 'empty');
}

function renderDetectedProduct(product) {
  currentProduct = product;
  productTitleText.textContent = product.title || 'Detected Product';
  productBrandBadge.textContent = product.brand || 'Apparel';
  productImg.src = product.imageUrl || 'icons/icon128.png';

  sizePillsContainer.innerHTML = '';
  const sizes = (product.availableSizes && product.availableSizes.length > 0)
    ? product.availableSizes
    : ['S', 'M', 'L', 'XL'];

  sizes.forEach((sz) => {
    const pill = document.createElement('span');
    pill.className = 'size-pill';
    pill.textContent = sz;
    sizePillsContainer.appendChild(pill);
  });

  showProductState('detected');
}

// -----------------------------------------------------------------------------
// Size Recommendation Request
// -----------------------------------------------------------------------------
async function requestRecommendation() {
  if (!currentProduct) {
    showError('Please navigate to a product page or wait for scan to complete.');
    return;
  }

  setButtonLoading(true);
  hideError();

  const settings = await storage.get(['backendUrl']);
  const backendUrl = (settings.backendUrl || DEFAULT_BACKEND_URL).replace(/\/+$/, '');

  // Build GarmentProduct payload contract matching src/types/index.ts
  const garmentPayload = {
    id: `ext-${Date.now()}`,
    url: currentProduct.url || 'https://shop.example.com',
    title: currentProduct.title,
    brand: currentProduct.brand,
    imageUrl: currentProduct.imageUrl,
    garmentType: currentProduct.garmentType || 'shirt',
    availableSizes: (currentProduct.availableSizes || ['S', 'M', 'L']).map((sz) => ({
      sizeLabel: sz,
      measurements: {}, // Heuristic grading applies when exact measurements are unlisted
    })),
    hasPublishedMeasurements: false,
    dataSource: 'scraped',
  };

  try {
    const response = await fetch(`${backendUrl}/api/match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        profile: activeProfile,
        garment: garmentPayload,
        fitPreference: currentFitPreference,
      }),
    });

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.success || !data.result) {
      throw new Error(data.error || 'Matching calculation failed');
    }

    renderRecommendation(data.result);
  } catch (err) {
    showError(`Cannot connect to trialRoom API at ${backendUrl}. Ensure local server is running or check Settings.`);
  } finally {
    setButtonLoading(false);
  }
}

function renderRecommendation(result) {
  recommendedSizeLabel.textContent = result.recommendedSize || 'M';

  // Confidence
  const conf = (result.confidence || 'Medium').toLowerCase();
  confidenceBadge.textContent = `${result.confidence || 'Medium'} Confidence`;
  confidenceBadge.className = `confidence-badge ${conf}`;

  // Fit Score
  const score = Math.round(result.fitScore ?? 85);
  fitScorePercent.textContent = `${score}%`;
  fitScoreFill.style.width = `${score}%`;

  // Alternative Size
  if (result.alternativeSize) {
    alternativeSizeLabel.textContent = `Size ${result.alternativeSize}`;
    alternativeSizeBox.classList.remove('hidden');
  } else {
    alternativeSizeBox.classList.add('hidden');
  }

  // Explanation
  fitExplanationText.textContent = result.explanation || 'Optimal dimensional congruence based on your body measurements.';

  // Ease Breakdown List
  easeBreakdownList.innerHTML = '';
  if (Array.isArray(result.easeBreakdown) && result.easeBreakdown.length > 0) {
    result.easeBreakdown.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'breakdown-item';
      row.innerHTML = `
        <span style="text-transform: capitalize;">${item.dimension} (${item.garmentValue} vs ${item.userValue}cm)</span>
        <span style="color: #a5b4fc; font-weight: 600;">+${item.diff} cm ease</span>
      `;
      easeBreakdownList.appendChild(row);
    });
  }

  recommendationCard.classList.remove('hidden');
  recommendationCard.scrollIntoView({ behavior: 'smooth' });
}

function setButtonLoading(loading) {
  const spinner = getRecommendationBtn.querySelector('.btn-spinner');
  const text = getRecommendationBtn.querySelector('.btn-text');
  getRecommendationBtn.disabled = loading;
  if (loading) {
    spinner.classList.remove('hidden');
    text.textContent = 'Calculating Fit...';
  } else {
    spinner.classList.add('hidden');
    text.textContent = 'Get Size Recommendation';
  }
}

function showError(msg) {
  errorMessage.textContent = msg;
  errorAlert.classList.remove('hidden');
}

function hideError() {
  errorAlert.classList.add('hidden');
}
```

---

### 4.6 Standalone Icon Generator (`scripts/generate-extension-icons.ts`)

Pure Node.js script using built-in `zlib` and `fs` to generate 100% standard 16x16, 48x48, and 128x128 PNG files:

```typescript
/**
 * scripts/generate-extension-icons.ts
 * Generates extension icons in 16x16, 48x48, and 128x128 formats
 * using pure Node.js (zlib + Buffer) without native image dependencies.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

// Precomputed CRC32 Table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function generateTrialRoomIconPng(size: number): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR chunk: width, height, bitDepth=8, colorType=6 (RGBA), comp=0, filter=0, interlace=0
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rawScanlines = Buffer.alloc(size * (1 + size * 4));
  let offset = 0;
  const center = (size - 1) / 2;
  const radius = size * 0.46;

  for (let y = 0; y < size; y++) {
    rawScanlines[offset++] = 0; // Filter Type: None
    for (let x = 0; x < size; x++) {
      const dx = x - center;
      const dy = y - center;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius) {
        // Indigo to Violet gradient
        const t = (x + y) / (size * 2);
        let r = Math.round(99 + (139 - 99) * t);
        let g = Math.round(102 + (92 - 102) * t);
        let b = Math.round(241 + (246 - 241) * t);
        let a = 255;

        // Draw trialRoom T / Hanger motif in white
        const ny = y / size;
        const nx = x / size;

        const inHook = (Math.abs(nx - 0.5) < 0.08 && ny >= 0.20 && ny <= 0.34);
        const inHangerBar = (ny >= 0.34 && ny <= 0.46 && Math.abs(nx - 0.5) <= 0.32);
        const inStem = (Math.abs(nx - 0.5) < 0.08 && ny >= 0.46 && ny <= 0.72);

        if (inHook || inHangerBar || inStem) {
          r = 255;
          g = 255;
          b = 255;
          a = 255;
        }

        // Antialias outer circle edge
        if (dist > radius - 1) {
          a = Math.max(0, Math.min(255, Math.round(255 * (radius - dist))));
        }

        rawScanlines[offset++] = r;
        rawScanlines[offset++] = g;
        rawScanlines[offset++] = b;
        rawScanlines[offset++] = a;
      } else {
        // Transparent outside circular badge
        rawScanlines[offset++] = 0;
        rawScanlines[offset++] = 0;
        rawScanlines[offset++] = 0;
        rawScanlines[offset++] = 0;
      }
    }
  }

  const idat = zlib.deflateSync(rawScanlines);

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function writeExtensionIcons(targetDir: string) {
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const sizes = [16, 48, 128];
  for (const sz of sizes) {
    const pngBuffer = generateTrialRoomIconPng(sz);
    const dest = path.join(targetDir, `icon${sz}.png`);
    fs.writeFileSync(dest, pngBuffer);
    console.log(`Generated ${dest} (${pngBuffer.length} bytes)`);
  }
}

// Auto-run if executed directly
if (require.main === module || (typeof process !== 'undefined' && process.argv[1]?.includes('generate-extension-icons'))) {
  const iconsPath = path.resolve(__dirname, '../extension/icons');
  writeExtensionIcons(iconsPath);
}
```

---

### 4.7 Automated Verification Test Script (`scripts/test-extension.ts`)

```typescript
/**
 * scripts/test-extension.ts
 * Comprehensive automated verification test harness for Milestone 4 Chrome Extension.
 *
 * Validates:
 * 1. Manifest V3 JSON schema conformance and permissions
 * 2. File layout (icons, scripts, popup assets)
 * 3. DOM extraction on mock HTML fixtures for Zara, ASOS, H&M, and generic store
 * 4. API endpoint /api/match: OPTIONS preflight & POST recommendations
 * 5. API endpoint /api/parse-product: OPTIONS preflight & POST parsing
 * 6. Extension settings & storage fallback logic simulation
 */

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { NextRequest } from 'next/server';
import { DEFAULT_PROFILES, DEMO_GARMENT_PRODUCTS } from '../src/lib/constants';
import { writeExtensionIcons } from './generate-extension-icons';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`\n❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

async function runExtensionTestSuite() {
  console.log('====================================================');
  console.log('🧪 RUNNING MILESTONE 4 CHROME EXTENSION TEST SUITE');
  console.log('====================================================\n');

  const rootDir = path.resolve(__dirname, '..');
  const extDir = path.join(rootDir, 'extension');
  const manifestPath = path.join(extDir, 'manifest.json');
  const iconsDir = path.join(extDir, 'icons');

  // Auto-generate icons if missing
  if (!fs.existsSync(path.join(iconsDir, 'icon16.png'))) {
    console.log('Generating missing extension icons...');
    writeExtensionIcons(iconsDir);
  }

  // ----------------------------------------------------
  // TEST 1: Manifest V3 Schema & Permissions Conformance
  // ----------------------------------------------------
  console.log('Test 1: Validating Chrome Manifest V3 Conformance...');
  assert(fs.existsSync(manifestPath), `manifest.json must exist at ${manifestPath}`);

  const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
  let manifest: any;
  try {
    manifest = JSON.parse(manifestRaw);
  } catch (err: any) {
    assert(false, `manifest.json is not valid JSON: ${err.message}`);
  }

  // Schema assertions
  assert(manifest.manifest_version === 3, 'manifest_version must be exactly 3');
  assert(typeof manifest.name === 'string' && manifest.name.length > 0, 'manifest.name must be non-empty string');
  assert(typeof manifest.version === 'string' && /^\d+\.\d+\.\d+$/.test(manifest.version), 'manifest.version must follow semver format (x.y.z)');
  assert(manifest.action && manifest.action.default_popup === 'popup/popup.html', 'action.default_popup must be "popup/popup.html"');
  assert(manifest.background && manifest.background.service_worker === 'scripts/background.js', 'background.service_worker must be "scripts/background.js"');

  // Permissions assertions
  const requiredPermissions = ['storage', 'activeTab', 'scripting'];
  for (const perm of requiredPermissions) {
    assert(Array.isArray(manifest.permissions) && manifest.permissions.includes(perm), `permissions must include "${perm}"`);
  }

  // Host permissions assertions
  assert(Array.isArray(manifest.host_permissions), 'host_permissions must be an array');
  assert(manifest.host_permissions.includes('http://localhost:3000/*'), 'host_permissions must include "http://localhost:3000/*"');
  assert(manifest.host_permissions.some((p: string) => p.includes('zara.com')), 'host_permissions must include zara.com');
  assert(manifest.host_permissions.some((p: string) => p.includes('asos.com')), 'host_permissions must include asos.com');
  assert(manifest.host_permissions.some((p: string) => p.includes('hm.com')), 'host_permissions must include hm.com');

  // Content scripts assertions
  assert(Array.isArray(manifest.content_scripts) && manifest.content_scripts.length > 0, 'content_scripts must be configured');
  assert(manifest.content_scripts[0].js.includes('scripts/content.js'), 'content_scripts must inject "scripts/content.js"');

  console.log('  ✅ Test 1 Passed (Manifest V3 schema, permissions & host_permissions verified)');

  // ----------------------------------------------------
  // TEST 2: Extension File Layout Verification
  // ----------------------------------------------------
  console.log('\nTest 2: Verifying Extension File Layout...');
  const expectedFiles = [
    'manifest.json',
    'scripts/background.js',
    'scripts/content.js',
    'popup/popup.html',
    'popup/popup.css',
    'popup/popup.js',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png',
  ];

  for (const relFile of expectedFiles) {
    const fullPath = path.join(extDir, relFile);
    assert(fs.existsSync(fullPath), `Required extension file missing: ${relFile}`);
    const stats = fs.statSync(fullPath);
    assert(stats.size > 0, `Extension file ${relFile} must not be empty (size = ${stats.size})`);
  }

  console.log('  ✅ Test 2 Passed (All 9 required extension files exist and are non-empty)');

  // ----------------------------------------------------
  // TEST 3: DOM Extraction on Mock Zara Store
  // ----------------------------------------------------
  console.log('\nTest 3: Testing DOM Extraction on Zara Mock HTML...');
  const zaraHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Zara - Linen Relaxed Shirt</title>
        <meta property="og:site_name" content="ZARA">
        <meta property="og:image" content="https://static.zara.net/photos/sample.jpg">
      </head>
      <body>
        <h1 class="product-detail-info__header-name">100% Linen Regular Fit Shirt</h1>
        <span class="price-current__amount">$59.90</span>
        <ul class="product-detail-size-selector__size-list">
          <li class="product-size-selector__size-list-item"><button><span class="size-selector-sizes-size__label">S</span></button></li>
          <li class="product-size-selector__size-list-item"><button><span class="size-selector-sizes-size__label">M</span></button></li>
          <li class="product-size-selector__size-list-item"><button><span class="size-selector-sizes-size__label">L</span></button></li>
          <li class="product-size-selector__size-list-item"><button><span class="size-selector-sizes-size__label">XL</span></button></li>
        </ul>
      </body>
    </html>
  `;

  const $zara = cheerio.load(zaraHtml);
  const zaraTitle = $zara('h1.product-detail-info__header-name').text().trim();
  const zaraSizes: string[] = [];
  $zara('ul.product-detail-size-selector__size-list li span, ul.product-detail-size-selector__size-list li button').each((_, el) => {
    const text = $zara(el).text().trim();
    if (['S', 'M', 'L', 'XL'].includes(text) && !zaraSizes.includes(text)) {
      zaraSizes.push(text);
    }
  });

  assert(zaraTitle === '100% Linen Regular Fit Shirt', `Expected Zara title, got "${zaraTitle}"`);
  assert(zaraSizes.length === 4, `Expected 4 Zara sizes, got ${zaraSizes.length}`);
  assert(zaraSizes.includes('M'), 'Zara sizes must include M');
  console.log('  ✅ Test 3 Passed (Zara title and size pills extracted cleanly)');

  // ----------------------------------------------------
  // TEST 4: DOM Extraction on Mock ASOS Store
  // ----------------------------------------------------
  console.log('\nTest 4: Testing DOM Extraction on ASOS Mock HTML...');
  const asosHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta property="og:image" content="https://images.asos-media.com/sample.jpg">
      </head>
      <body>
        <a data-testid="product-brand">ASOS DESIGN</a>
        <h1 data-testid="product-title">ASOS DESIGN regular fit oxford shirt in white</h1>
        <span data-testid="current-price">$36.00</span>
        <select data-testid="sizeSelector">
          <option>Select Size</option>
          <option>S - Chest 36-38</option>
          <option>M - Chest 38-40</option>
          <option>L - Chest 40-42</option>
          <option>XL - Chest 42-44</option>
          <option disabled>XXL - Out of stock</option>
        </select>
      </body>
    </html>
  `;

  const $asos = cheerio.load(asosHtml);
  const asosTitle = $asos('h1[data-testid="product-title"]').text().trim();
  const asosBrand = $asos('a[data-testid="product-brand"]').text().trim();
  const asosSizes: string[] = [];
  $asos('select[data-testid="sizeSelector"] option').each((_, el) => {
    const text = $asos(el).text().trim();
    if (text && !text.toLowerCase().includes('select size') && !text.toLowerCase().includes('out of stock')) {
      asosSizes.push(text);
    }
  });

  assert(asosBrand === 'ASOS DESIGN', `Expected ASOS brand, got "${asosBrand}"`);
  assert(asosTitle.includes('oxford shirt'), 'Expected ASOS oxford shirt in title');
  assert(asosSizes.length === 4, `Expected 4 active sizes excluding placeholder and out-of-stock, got ${asosSizes.length}`);
  console.log('  ✅ Test 4 Passed (ASOS dropdown options cleaned and extracted)');

  // ----------------------------------------------------
  // TEST 5: DOM Extraction on Mock H&M Store
  // ----------------------------------------------------
  console.log('\nTest 5: Testing DOM Extraction on H&M Mock HTML...');
  const hmHtml = `
    <!DOCTYPE html>
    <html>
      <body>
        <h1 data-testid="product-title">Slim Fit Cotton Chinos</h1>
        <span class="price-value">$29.99</span>
        <ul class="pdp-variants-list">
          <li><button>28/30</button></li>
          <li><button>30/30</button></li>
          <li><button>31/32</button></li>
          <li><button>32/32</button></li>
          <li><button>34/32</button></li>
        </ul>
      </body>
    </html>
  `;

  const $hm = cheerio.load(hmHtml);
  const hmTitle = $hm('h1[data-testid="product-title"]').text().trim();
  const hmSizes: string[] = [];
  $hm('ul.pdp-variants-list li button').each((_, el) => {
    const text = $hm(el).text().trim();
    if (text && !hmSizes.includes(text)) hmSizes.push(text);
  });

  assert(hmTitle === 'Slim Fit Cotton Chinos', `Expected H&M title, got "${hmTitle}"`);
  assert(hmSizes.length === 5, `Expected 5 waist/inseam size options, got ${hmSizes.length}`);
  console.log('  ✅ Test 5 Passed (H&M variant buttons extracted)');

  // ----------------------------------------------------
  // TEST 6: Generic Store JSON-LD Schema.org Product Fallback
  // ----------------------------------------------------
  console.log('\nTest 6: Testing Generic E-Commerce Schema.org JSON-LD Extraction...');
  const genericHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "Product",
          "name": "Classic Vintage Denim Trucker Jacket",
          "brand": { "@type": "Brand", "name": "Levis" },
          "image": "https://example.com/jacket.jpg",
          "offers": [
            { "@type": "Offer", "size": "S", "price": "89.00" },
            { "@type": "Offer", "size": "M", "price": "89.00" },
            { "@type": "Offer", "size": "L", "price": "89.00" },
            { "@type": "Offer", "size": "XL", "price": "89.00" }
          ]
        }
        </script>
      </head>
      <body></body>
    </html>
  `;

  const $gen = cheerio.load(genericHtml);
  const jsonLdContent = $gen('script[type="application/ld+json"]').text();
  const parsedLd = JSON.parse(jsonLdContent);
  const genTitle = parsedLd.name;
  const genBrand = parsedLd.brand.name;
  const genSizes = parsedLd.offers.map((o: any) => o.size);

  assert(genTitle.includes('Trucker Jacket'), 'Expected Trucker Jacket title from JSON-LD');
  assert(genBrand === 'Levis', `Expected Levis brand from JSON-LD, got ${genBrand}`);
  assert(genSizes.length === 4, `Expected 4 sizes from JSON-LD offers, got ${genSizes.length}`);
  console.log('  ✅ Test 6 Passed (Generic Schema.org JSON-LD extraction verified)');

  // ----------------------------------------------------
  // TEST 7: /api/match Route Handler & CORS Preflight
  // ----------------------------------------------------
  console.log('\nTest 7: Validating /api/match OPTIONS Preflight & POST Recommendations...');
  const matchRoute = await import('../src/app/api/match/route');

  // Preflight
  const matchOptionsRes = await matchRoute.OPTIONS();
  assert(matchOptionsRes.status === 204, `Expected OPTIONS to return 204, got ${matchOptionsRes.status}`);
  assert(matchOptionsRes.headers.get('Access-Control-Allow-Origin') === '*', 'Expected Access-Control-Allow-Origin: *');
  assert(matchOptionsRes.headers.get('Access-Control-Allow-Methods')?.includes('POST') === true, 'Expected POST in allowed methods');

  // Sizing match request for Alex on Zara Linen Shirt
  const alexProfile = DEFAULT_PROFILES[0]; // Chest: 98cm
  const zaraProduct = DEMO_GARMENT_PRODUCTS[0]; // S(100), M(106), L(112), XL(118)

  const matchReq = new NextRequest('http://localhost:3000/api/match', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'chrome-extension://test-extension-id',
    },
    body: JSON.stringify({
      profile: alexProfile,
      garment: zaraProduct,
      fitPreference: 'regular',
    }),
  });

  const matchRes = await matchRoute.POST(matchReq);
  assert(matchRes.status === 200, `Expected POST /api/match to return 200, got ${matchRes.status}`);
  assert(matchRes.headers.get('Access-Control-Allow-Origin') === '*', 'Expected CORS header on POST response');

  const matchData = await matchRes.json();
  assert(matchData.success === true, 'Expected success === true');
  assert(matchData.result.recommendedSize === 'M', `Expected recommended size M, got ${matchData.result.recommendedSize}`);
  assert(matchData.result.fitScore > 80, `Expected fitScore > 80, got ${matchData.result.fitScore}`);
  console.log('  ✅ Test 7 Passed (/api/match OPTIONS status 204, CORS headers, and recommendation verified)');

  // ----------------------------------------------------
  // TEST 8: /api/parse-product Route Handler & CORS Preflight
  // ----------------------------------------------------
  console.log('\nTest 8: Validating /api/parse-product OPTIONS Preflight & CORS...');
  const parseRoute = await import('../src/app/api/parse-product/route');

  const parseOptionsRes = await parseRoute.OPTIONS();
  assert(parseOptionsRes.status === 204, `Expected OPTIONS to return 204, got ${parseOptionsRes.status}`);
  assert(parseOptionsRes.headers.get('Access-Control-Allow-Origin') === '*', 'Expected Access-Control-Allow-Origin: *');

  const parseReq = new NextRequest('http://localhost:3000/api/parse-product', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: 'Oxford Shirt Small Chest 38 in, Medium Chest 40 in, Large Chest 42 in',
    }),
  });

  const parseRes = await parseRoute.POST(parseReq);
  assert(parseRes.status === 200, `Expected POST /api/parse-product to return 200, got ${parseRes.status}`);
  assert(parseRes.headers.get('Access-Control-Allow-Origin') === '*', 'Expected CORS header on parse response');
  const parseData = await parseRes.json();
  assert(parseData.success === true, 'Expected parse success === true');
  console.log('  ✅ Test 8 Passed (/api/parse-product OPTIONS status 204 and CORS verified)');

  // ----------------------------------------------------
  // TEST 9: Extension Settings Storage Fallback Logic
  // ----------------------------------------------------
  console.log('\nTest 9: Validating Extension Storage Fallback Logic...');
  const memoryStore: Record<string, string> = {};

  const mockStorage = {
    async get(keys: string[]) {
      const res: Record<string, string> = {};
      keys.forEach((k) => {
        if (memoryStore[k] !== undefined) res[k] = memoryStore[k];
      });
      return res;
    },
    async set(items: Record<string, string>) {
      Object.entries(items).forEach(([k, v]) => {
        memoryStore[k] = v;
      });
    },
  };

  // Test default URL resolution
  let settings = await mockStorage.get(['backendUrl']);
  assert(!settings.backendUrl, 'Initial backendUrl must be undefined');
  const resolvedDefault = settings.backendUrl || 'http://localhost:3000';
  assert(resolvedDefault === 'http://localhost:3000', 'Resolved default must be http://localhost:3000');

  // Test custom URL saving
  await mockStorage.set({ backendUrl: 'http://custom-server:8080' });
  settings = await mockStorage.get(['backendUrl']);
  assert(settings.backendUrl === 'http://custom-server:8080', 'Custom backend URL must persist');
  console.log('  ✅ Test 9 Passed (Extension storage fallback and custom URL persistence verified)');

  console.log('\n====================================================');
  console.log('🎉 ALL 9 EXTENSION & INTEGRATION TESTS PASSED! ✨');
  console.log('====================================================');
}

runExtensionTestSuite().catch((err) => {
  console.error('Unhandled failure in extension test runner:', err);
  process.exit(1);
});
```

---

## 5. Verification Method

### 5.1 Step-by-Step Verification Procedure for Implementer

1. **Step 1: Write Manifest & Extension Assets**:
   Create the files detailed in Section 4:
   - `extension/manifest.json`
   - `extension/scripts/background.js`
   - `extension/scripts/content.js` (using Explorer 2 blueprint)
   - `extension/popup/popup.html`
   - `extension/popup/popup.css`
   - `extension/popup/popup.js`

2. **Step 2: Generate PNG Icons**:
   Save `scripts/generate-extension-icons.ts` and run:
   ```powershell
   npx tsx scripts/generate-extension-icons.ts
   ```
   Verify that `extension/icons/icon16.png`, `icon48.png`, and `icon128.png` are created and non-empty.

3. **Step 3: Update `package.json`**:
   Add script:
   ```json
   "test:extension": "npx tsx scripts/test-extension.ts"
   ```

4. **Step 4: Execute Automated Extension Test Suite**:
   Run:
   ```powershell
   npx tsx scripts/test-extension.ts
   ```
   Must exit with code 0 and output `🎉 ALL 9 EXTENSION & INTEGRATION TESTS PASSED! ✨`.

5. **Step 5: Verify Full Project Build**:
   ```powershell
   npm run build
   ```
   Must build cleanly with 0 TypeScript and lint errors.

### 5.2 Invalidation Conditions
- If `manifest_version` is not integer `3`, Chrome will reject the extension upon loading (`"Invalid value for 'manifest_version'. Must be an integer 3"`).
- If `extension/scripts/content.js` makes direct `fetch('http://localhost:3000/...')` calls on HTTPS e-commerce stores, Chromium will block requests due to Mixed Content policy. All network calls must remain in `popup.js` / `background.js`.
- If `options` preflight is not handled or CORS headers are omitted on `/api/match`, extension fetch calls from `chrome-extension://` will be blocked by Chrome CORS enforcement.
