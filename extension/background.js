// trialRoom.ai Chrome Extension - Service Worker (Manifest V3)

chrome.runtime.onInstalled.addListener(() => {
  // Set default settings
  chrome.storage.sync.get(['apiUrl', 'defaultFitPreference'], (res) => {
    if (!res.apiUrl) {
      chrome.storage.sync.set({
        apiUrl: 'http://localhost:3000',
        defaultFitPreference: 'regular',
      });
    }
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'PING') {
    sendResponse({ pong: true, time: Date.now() });
    return true;
  }

  if (request.action === 'CHECK_HEALTH') {
    const url = request.url || 'http://localhost:3000';
    const startTime = Date.now();
    fetch(`${url}/api/parse-product`, {
      method: 'OPTIONS',
    })
      .then((res) => {
        const latency = Date.now() - startTime;
        sendResponse({ success: res.ok || res.status === 204, latency, status: res.status });
      })
      .catch((err) => {
        sendResponse({ success: false, error: err.message, latency: Date.now() - startTime });
      });
    return true;
  }
});
