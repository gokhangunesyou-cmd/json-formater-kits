// Map to store request timings and headers temporarily in-memory.
// We also use session storage (or local storage as fallback) to survive service worker sleep.
const requestTracker = new Map();

// Helper to save tab metadata
async function saveTabMetadata(tabId, data) {
  requestTracker.set(tabId, data);
  const storageArea = chrome.storage.session || chrome.storage.local;
  try {
    await storageArea.set({ [`tab_${tabId}`]: data });
  } catch (e) {
    console.error("Storage error:", e);
  }
}

// Helper to get tab metadata
async function getTabMetadata(tabId) {
  if (requestTracker.has(tabId)) {
    return requestTracker.get(tabId);
  }
  const storageArea = chrome.storage.session || chrome.storage.local;
  const key = `tab_${tabId}`;
  try {
    const res = await storageArea.get(key);
    if (res[key]) {
      requestTracker.set(tabId, res[key]);
      return res[key];
    }
  } catch (e) {
    console.error("Storage error:", e);
  }
  return null;
}

// 1. Capture request details when the request starts
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (details.type !== "main_frame") return;

    const tabId = details.tabId;
    const requestHeaders = details.requestHeaders || [];
    
    const existing = requestTracker.get(tabId) || {};
    requestTracker.set(tabId, {
      ...existing,
      url: details.url,
      method: details.method,
      startTime: details.timeStamp,
      requestHeaders: requestHeaders.map(h => ({ name: h.name, value: h.value || "" })),
      status: "pending"
    });
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders"]
);

// 2. Capture response headers and status
chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.type !== "main_frame") return;

    const tabId = details.tabId;
    const responseHeaders = details.responseHeaders || [];
    const existing = requestTracker.get(tabId) || {};

    requestTracker.set(tabId, {
      ...existing,
      status: details.statusCode,
      responseHeaders: responseHeaders.map(h => ({ name: h.name, value: h.value || "" }))
    });
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

// 3. Compute duration when request completes
chrome.webRequest.onCompleted.addListener(
  async (details) => {
    if (details.type !== "main_frame") return;

    const tabId = details.tabId;
    const existing = requestTracker.get(tabId);
    if (existing && existing.startTime) {
      const duration = Math.round(details.timeStamp - existing.startTime);
      const updated = {
        ...existing,
        duration: duration,
        status: details.statusCode || existing.status
      };
      await saveTabMetadata(tabId, updated);
    }
  },
  { urls: ["<all_urls>"] }
);

// 4. Handle request failure
chrome.webRequest.onErrorOccurred.addListener(
  async (details) => {
    if (details.type !== "main_frame") return;

    const tabId = details.tabId;
    const existing = requestTracker.get(tabId);
    if (existing) {
      const updated = {
        ...existing,
        status: "Failed",
        error: details.error,
        duration: existing.startTime ? Math.round(details.timeStamp - existing.startTime) : 0
      };
      await saveTabMetadata(tabId, updated);
    }
  },
  { urls: ["<all_urls>"] }
);

// 5. Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  requestTracker.delete(tabId);
  const storageArea = chrome.storage.session || chrome.storage.local;
  storageArea.remove(`tab_${tabId}`).catch(() => {});
});

// Helper to check if a declarativeNetRequest rule condition matches a URL
function getMatchingInjectedHeaders(url, dynamicRules) {
  const injected = [];
  dynamicRules.forEach(rule => {
    if (rule.action && rule.action.type === "modifyHeaders" && rule.action.requestHeaders) {
      const cond = rule.condition || {};
      let isMatch = false;
      
      if (!cond.urlFilter || cond.urlFilter === "*") {
        isMatch = true;
      } else {
        const pattern = cond.urlFilter;
        // Convert wildcard pattern to regex
        const regexPattern = pattern
          .replace(/[.+^${}()|[\]\\]/g, '\\$&') // escape regex characters
          .replace(/\\\*/g, '.*')               // replace * with .*
          .replace(/\\\?/g, '.');                // replace ? with .
        try {
          const rx = new RegExp(regexPattern);
          isMatch = rx.test(url);
        } catch (e) {
          isMatch = url.includes(pattern.replace(/\*/g, ''));
        }
      }
      
      if (isMatch) {
        rule.action.requestHeaders.forEach(h => {
          if (h.operation === "set" || h.operation === "append") {
            injected.push({ name: h.header, value: h.value + " (Injected)" });
          }
        });
      }
    }
  });
  return injected;
}

// 6. Handle messages from content script requesting tab request details
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "get_request_metadata") {
    const tabId = sender.tab ? sender.tab.id : null;
    if (!tabId) {
      sendResponse({ error: "No tab associated with sender" });
      return true;
    }
    
    getTabMetadata(tabId).then(async (metadata) => {
      if (metadata && metadata.url) {
        try {
          const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
          const injectedHeaders = getMatchingInjectedHeaders(metadata.url, dynamicRules);
          
          if (injectedHeaders.length > 0) {
            const existing = metadata.requestHeaders || [];
            const merged = [...existing];
            
            injectedHeaders.forEach(injectedH => {
              const idx = merged.findIndex(h => h.name.toLowerCase() === injectedH.name.toLowerCase());
              if (idx > -1) {
                merged[idx] = injectedH;
              } else {
                merged.push(injectedH);
              }
            });
            metadata.requestHeaders = merged;
          }
        } catch (err) {
          console.error("Error overlaying injected headers:", err);
        }
      }
      sendResponse({ metadata: metadata });
    });
    return true; // Keeps the sendResponse channel open for async response
  }
});
