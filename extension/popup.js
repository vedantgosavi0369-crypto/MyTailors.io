// trialRoom.ai Chrome Extension Popup Script

const DEFAULT_PROFILES = [
  {
    id: 'profile-me',
    name: 'Alex (Myself)',
    defaultFitPreference: 'regular',
    measurements: { chest: 98, waist: 82, hip: 98, shoulder: 45, sleeve: 63, inseam: 80, height: 178, unit: 'cm' },
  },
  {
    id: 'profile-partner',
    name: 'Taylor (Partner)',
    defaultFitPreference: 'slim',
    measurements: { chest: 88, waist: 68, hip: 94, shoulder: 39, sleeve: 58, inseam: 74, height: 165, unit: 'cm' },
  },
  {
    id: 'profile-dad',
    name: 'Dad',
    defaultFitPreference: 'loose',
    measurements: { chest: 106, waist: 96, hip: 104, shoulder: 47, sleeve: 62, inseam: 77, height: 174, unit: 'cm' },
  },
];

let state = {
  apiUrl: 'http://localhost:3000',
  currentProduct: null,
  selectedFit: 'regular',
  selectedProfileId: 'profile-me',
};

// DOM References
const mainView = document.getElementById('main-view');
const settingsView = document.getElementById('settings-view');
const settingsToggleBtn = document.getElementById('settings-toggle-btn');
const settingsCloseBtn = document.getElementById('settings-close-btn');
const apiUrlInput = document.getElementById('api-url-input');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const testConnectionBtn = document.getElementById('test-connection-btn');
const resetSettingsBtn = document.getElementById('reset-settings-btn');
const connectionStatus = document.getElementById('connection-status');

const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');

const productCard = document.getElementById('product-card');
const productImg = document.getElementById('product-img');
const productBrand = document.getElementById('product-brand');
const productTitle = document.getElementById('product-title');
const productType = document.getElementById('product-type');

const profileSelect = document.getElementById('profile-select');
const fitPills = document.querySelectorAll('.pill-btn');
const calculateBtn = document.getElementById('calculate-btn');

const resultCard = document.getElementById('result-card');
const recommendedSize = document.getElementById('recommended-size');
const matchScore = document.getElementById('match-score');
const confidenceBadge = document.getElementById('confidence-badge');
const explanationText = document.getElementById('explanation-text');
const runnerUpRow = document.getElementById('runner-up-row');
const runnerUpSize = document.getElementById('runner-up-size');

// Storage helper with fallback
function getStorage(keys, callback) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(keys, callback);
  } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(keys, callback);
  } else {
    callback({});
  }
}

function setStorage(items, callback) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.set(items, callback);
  } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set(items, callback);
  } else if (callback) {
    callback();
  }
}

// URL sanitizer
function sanitizeBackendUrl(input) {
  if (!input || !input.trim()) {
    return { url: 'http://localhost:3000', isValid: false, error: 'URL cannot be empty' };
  }
  let clean = input.trim();
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `http://${clean}`;
  }
  clean = clean.replace(/\/+$/, '');
  const portMatch = clean.match(/:(\d+)/);
  if (portMatch) {
    const portNum = parseInt(portMatch[1], 10);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      return { url: clean, isValid: false, error: `Invalid port number: ${portMatch[1]}. Must be between 1 and 65535.` };
    }
  }
  try {
    new URL(clean);
    return { url: clean, isValid: true };
  } catch (err) {
    return { url: clean, isValid: false, error: err.message || 'Malformed URL' };
  }
}

// Initialize Popup
document.addEventListener('DOMContentLoaded', () => {
  // Load settings
  getStorage(['apiUrl', 'defaultFitPreference'], (res) => {
    state.apiUrl = res.apiUrl || 'http://localhost:3000';
    apiUrlInput.value = state.apiUrl;

    if (res.defaultFitPreference) {
      state.selectedFit = res.defaultFitPreference;
      updateFitPillUI();
    }
  });

  // Event Listeners
  settingsToggleBtn.addEventListener('click', toggleSettings);
  settingsCloseBtn.addEventListener('click', toggleSettings);
  saveSettingsBtn.addEventListener('click', saveSettings);
  testConnectionBtn.addEventListener('click', testConnection);
  resetSettingsBtn.addEventListener('click', resetSettings);
  calculateBtn.addEventListener('click', performSizeMatching);
  retryBtn.addEventListener('click', scanCurrentTab);

  fitPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedFit = btn.getAttribute('data-fit');
      updateFitPillUI();
    });
  });

  profileSelect.addEventListener('change', () => {
    state.selectedProfileId = profileSelect.value;
  });

  // Scan current tab on open
  scanCurrentTab();
});

function updateFitPillUI() {
  fitPills.forEach((btn) => {
    if (btn.getAttribute('data-fit') === state.selectedFit) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

function toggleSettings() {
  const isSettingsVisible = settingsView.style.display !== 'none';
  settingsView.style.display = isSettingsVisible ? 'none' : 'flex';
  mainView.style.display = isSettingsVisible ? 'flex' : 'none';
  connectionStatus.style.display = 'none';
}

function saveSettings() {
  const sanitized = sanitizeBackendUrl(apiUrlInput.value);
  if (!sanitized.isValid) {
    showConnectionStatus(sanitized.error, 'error');
    return;
  }

  state.apiUrl = sanitized.url;
  apiUrlInput.value = sanitized.url;

  setStorage({ apiUrl: state.apiUrl }, () => {
    showConnectionStatus('Settings saved successfully!', 'success');
    setTimeout(() => {
      toggleSettings();
    }, 800);
  });
}

function resetSettings() {
  state.apiUrl = 'http://localhost:3000';
  apiUrlInput.value = state.apiUrl;
  setStorage({ apiUrl: state.apiUrl }, () => {
    showConnectionStatus('Reset to default (http://localhost:3000)', 'success');
  });
}

async function testConnection() {
  showConnectionStatus('Testing connection to backend...', 'normal');
  const sanitized = sanitizeBackendUrl(apiUrlInput.value);
  if (!sanitized.isValid) {
    showConnectionStatus(sanitized.error, 'error');
    return;
  }

  const startTime = Date.now();
  try {
    const res = await fetch(`${sanitized.url}/api/parse-product`, {
      method: 'OPTIONS',
      headers: { 'Content-Type': 'application/json' },
    });
    const latency = Date.now() - startTime;
    if (res.ok || res.status === 204) {
      showConnectionStatus(`Connected! Server responded in ${latency}ms (HTTP ${res.status})`, 'success');
    } else {
      showConnectionStatus(`Server reachable but responded with HTTP ${res.status}`, 'error');
    }
  } catch (err) {
    showConnectionStatus(`Cannot connect to ${sanitized.url}. Is next dev running? (${err.message})`, 'error');
  }
}

function showConnectionStatus(msg, type) {
  connectionStatus.textContent = msg;
  connectionStatus.className = `connection-status ${type}`;
  connectionStatus.style.display = 'block';
}

// Tab Scanning via Content Script
function scanCurrentTab() {
  loadingState.style.display = 'flex';
  errorState.style.display = 'none';
  resultCard.style.display = 'none';

  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) {
    // Non-extension preview mode
    mockPreviewScan();
    return;
  }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || tabs.length === 0) {
      showError('No active browser tab found.');
      return;
    }

    const activeTab = tabs[0];
    chrome.tabs.sendMessage(activeTab.id, { action: 'EXTRACT_PRODUCT' }, (response) => {
      loadingState.style.display = 'none';

      if (chrome.runtime.lastError || !response || !response.isProduct) {
        showError('No clothing product detected on this tab. Open an item on Zara, ASOS, or H&M.');
        return;
      }

      state.currentProduct = response;
      renderProductInfo(response);
    });
  });
}

function mockPreviewScan() {
  loadingState.style.display = 'none';
  const mockProduct = {
    isProduct: true,
    brand: 'Zara',
    title: '100% Linen Regular Fit Shirt',
    imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80',
    garmentType: 'shirt',
    url: 'https://www.zara.com/sample/linen-shirt',
  };
  state.currentProduct = mockProduct;
  renderProductInfo(mockProduct);
}

function renderProductInfo(prod) {
  productBrand.textContent = prod.brand || 'STORE';
  productTitle.textContent = prod.title || 'Garment Item';
  productType.textContent = prod.garmentType || 'Garment';

  if (prod.imageUrl) {
    productImg.src = prod.imageUrl;
    productImg.style.display = 'block';
  } else {
    productImg.style.display = 'none';
  }

  productCard.style.display = 'flex';
}

function showError(msg) {
  loadingState.style.display = 'none';
  errorMessage.textContent = msg;
  errorState.style.display = 'flex';
}

// Perform Size Matching via Backend API
async function performSizeMatching() {
  if (!state.currentProduct) {
    showError('Please wait for product scan to finish or retry.');
    return;
  }

  loadingState.style.display = 'flex';
  resultCard.style.display = 'none';
  errorState.style.display = 'none';

  const profile = DEFAULT_PROFILES.find((p) => p.id === state.selectedProfileId) || DEFAULT_PROFILES[0];

  try {
    // 1. Parse product data with 3-tier cascade fallback
    const parseRes = await fetch(`${state.apiUrl}/api/parse-product`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: state.currentProduct.url,
        html: state.currentProduct.tableHtml || undefined,
        text: state.currentProduct.title || undefined,
      }),
    });

    const parseData = await parseRes.json();
    const garment = parseData.product || state.currentProduct;

    // 2. Query matching engine with selected profile and fit preference
    const matchRes = await fetch(`${state.apiUrl}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile,
        garment,
        fitPreference: state.selectedFit,
      }),
    });

    const matchData = await matchRes.json();
    loadingState.style.display = 'none';

    if (!matchData.success || !matchData.result) {
      showError(matchData.error || 'Could not compute size match.');
      return;
    }

    renderRecommendation(matchData.result);
  } catch (err) {
    loadingState.style.display = 'none';
    showError(`Failed to reach trialRoom backend (${state.apiUrl}). Please make sure next dev is running. (${err.message})`);
  }
}

function renderRecommendation(res) {
  recommendedSize.textContent = res.recommendedSize || 'M';
  matchScore.textContent = `${res.fitScore || 85}% Match`;

  confidenceBadge.textContent = res.confidence || 'Medium';
  confidenceBadge.className = `badge-confidence ${(res.confidence || 'medium').toLowerCase()}`;

  explanationText.textContent = res.explanation || 'Optimal dimensional ease based on your body measurements.';

  if (res.alternativeSize) {
    runnerUpSize.textContent = `Size ${res.alternativeSize}`;
    runnerUpRow.style.display = 'flex';
  } else {
    runnerUpRow.style.display = 'none';
  }

  resultCard.style.display = 'flex';
}
