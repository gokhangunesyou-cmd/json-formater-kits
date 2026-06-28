// State variables
let rules = [];
let isGlobalActive = true;
let currentTheme = "dark";

// UI Elements
const rulesList = document.getElementById("rules-list");
const ruleForm = document.getElementById("rule-form");
const globalToggle = document.getElementById("global-toggle");
const ruleCount = document.getElementById("rule-count");
const clearAllBtn = document.getElementById("clear-all-btn");

// Init
document.addEventListener("DOMContentLoaded", async () => {
  await loadSettings();
  setupEventListeners();
  renderRules();
});

// Load settings from storage
async function loadSettings() {
  const result = await chrome.storage.local.get(["headerRules", "isGlobalActive", "theme"]);
  rules = result.headerRules || [];
  isGlobalActive = result.isGlobalActive !== undefined ? result.isGlobalActive : true;
  globalToggle.checked = isGlobalActive;
  
  currentTheme = result.theme || "dark";
  applyTheme(currentTheme);
}

// Apply selected theme to body
function applyTheme(theme) {
  const themeIcon = document.getElementById("theme-icon");
  if (theme === "light") {
    document.body.classList.add("light-theme");
    themeIcon.textContent = "🌙";
  } else {
    document.body.classList.remove("light-theme");
    themeIcon.textContent = "☀";
  }
}

// Setup listeners
function setupEventListeners() {
  // Theme Toggle click
  const themeToggleBtn = document.getElementById("theme-toggle-btn");
  themeToggleBtn.addEventListener("click", async () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    await chrome.storage.local.set({ theme: currentTheme });
    applyTheme(currentTheme);
  });

  // Global active toggle change
  globalToggle.addEventListener("change", async (e) => {
    isGlobalActive = e.target.checked;
    await chrome.storage.local.set({ isGlobalActive });
    await syncDeclarativeNetRules();
  });

  // Save new rule
  ruleForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const domain = document.getElementById("rule-domain").value.trim();
    const headerName = document.getElementById("rule-header").value.trim();
    const headerValue = document.getElementById("rule-value").value.trim();

    if (!domain || !headerName || !headerValue) return;

    const newRule = {
      id: Date.now().toString(), // String ID for storage representation
      domain,
      headerName,
      headerValue,
      active: true
    };

    rules.push(newRule);
    await chrome.storage.local.set({ headerRules: rules });
    
    // Reset form
    ruleForm.reset();
    
    // Re-render and sync
    renderRules();
    await syncDeclarativeNetRules();
  });

  // Clear all rules
  clearAllBtn.addEventListener("click", async () => {
    if (confirm("Are you sure you want to clear all injection rules?")) {
      rules = [];
      await chrome.storage.local.set({ headerRules: rules });
      renderRules();
      await syncDeclarativeNetRules();
    }
  });
}

// Render rules list
function renderRules() {
  ruleCount.textContent = rules.length;
  
  if (rules.length === 0) {
    rulesList.innerHTML = `
      <div class="empty-state" id="empty-state">
        <p>No header rules configured yet.</p>
        <p class="empty-hint">Requests will not be modified.</p>
      </div>
    `;
    return;
  }

  rulesList.innerHTML = "";
  rules.forEach((rule) => {
    const ruleItem = document.createElement("div");
    ruleItem.className = `rule-item ${rule.active ? "" : "disabled"}`;
    
    ruleItem.innerHTML = `
      <div class="rule-details">
        <div class="rule-domain-badge" title="${escapeHtml(rule.domain)}">${escapeHtml(rule.domain)}</div>
        <div class="rule-header-detail" title="${escapeHtml(rule.headerName)}: ${escapeHtml(rule.headerValue)}">
          ${escapeHtml(rule.headerName)}: <span>${escapeHtml(rule.headerValue)}</span>
        </div>
      </div>
      <div class="rule-actions">
        <label class="switch">
          <input type="checkbox" class="rule-toggle" data-id="${rule.id}" ${rule.active ? "checked" : ""}>
          <span class="slider"></span>
        </label>
        <button class="delete-rule-btn" data-id="${rule.id}" title="Delete rule">
          &times;
        </button>
      </div>
    `;
    
    // Toggle active state
    ruleItem.querySelector(".rule-toggle").addEventListener("change", async (e) => {
      const id = e.target.getAttribute("data-id");
      const active = e.target.checked;
      
      rules = rules.map(r => r.id === id ? { ...r, active } : r);
      await chrome.storage.local.set({ headerRules: rules });
      await syncDeclarativeNetRules();
    });

    // Delete rule
    ruleItem.querySelector(".delete-rule-btn").addEventListener("click", async (e) => {
      const id = e.target.getAttribute("data-id");
      rules = rules.filter(r => r.id !== id);
      await chrome.storage.local.set({ headerRules: rules });
      renderRules();
      await syncDeclarativeNetRules();
    });

    rulesList.appendChild(ruleItem);
  });
}

// Synchronize rules from storage to declarativeNetRequest
async function syncDeclarativeNetRules() {
  try {
    // 1. Get existing dynamic rules
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existingRules.map(r => r.id);
    
    // 2. Generate new rules
    const addRules = [];
    if (isGlobalActive) {
      rules.forEach((rule, index) => {
        if (!rule.active) return;
        
        const ruleId = index + 1; // ID must be integer >= 1
        const condition = {
          resourceTypes: [
            "main_frame", "sub_frame", "stylesheet", "script", "image", 
            "font", "object", "xmlhttprequest", "ping", "csp_report", 
            "media", "websocket", "other"
          ]
        };
        
        if (rule.domain) {
          if (rule.domain === "*") {
            condition.urlFilter = "*";
          } else if (rule.domain.includes("*") || rule.domain.includes("/")) {
            condition.urlFilter = rule.domain;
          } else {
            condition.urlFilter = `*://${rule.domain}/*`;
          }
        }
        
        addRules.push({
          id: ruleId,
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              {
                header: rule.headerName,
                operation: "set",
                value: rule.headerValue
              }
            ]
          },
          condition: condition
        });
      });
    }

    // 3. Update dynamic rules on chrome
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules
    });
    console.log("Synced rules successfully:", addRules);
  } catch (error) {
    console.error("Failed to sync declarativeNetRequest rules:", error);
  }
}

// Utility to escape HTML and prevent XSS
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
