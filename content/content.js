/**
 * JSON DevKit - Content Script
 */

let viewer = null;
let metadata = null;

// Initialize on page load
function init() {
  const jsonMatch = detectAndParseJSON();
  if (!jsonMatch) {
    return; // Not a JSON page, do nothing
  }

  const { data, rawText } = jsonMatch;
  viewer = new JSONViewer(data, rawText);

  // Get request metadata from background worker, then render UI
  chrome.runtime.sendMessage({ action: "get_request_metadata" }, (response) => {
    if (response && response.metadata) {
      metadata = response.metadata;
    }
    renderExtensionUI();
  });
}

// 1. Detect if the page content is JSON
function detectAndParseJSON() {
  const contentType = document.contentType || "";
  const body = document.body;
  if (!body) return null;

  let rawText = "";
  const preElements = body.getElementsByTagName("pre");
  
  // Chrome default renders raw pages inside a single <pre> element
  if (preElements.length === 1 && body.children.length === 1) {
    rawText = preElements[0].textContent.trim();
  } else if (body.children.length === 0) {
    rawText = body.textContent.trim();
  } else {
    // If headers explicitly declare JSON
    if (contentType.includes("json")) {
      rawText = body.textContent.trim();
    } else {
      return null;
    }
  }

  // Quick structure check
  if ((rawText.startsWith("{") && rawText.endsWith("}")) || 
      (rawText.startsWith("[") && rawText.endsWith("]"))) {
    try {
      const data = JSON.parse(rawText);
      return { data, rawText };
    } catch (e) {
      return null;
    }
  }
  return null;
}

// 2. Render the DevKit HTML interface
function renderExtensionUI() {
  // Clear default page body and stylesheets
  document.body.innerHTML = "";
  
  // Clear any existing style tags on the page that could override our styles
  const styles = document.querySelectorAll("style, link[rel='stylesheet']");
  styles.forEach(s => s.remove());

  // Add class to activate our custom layout and scroll styles
  document.documentElement.classList.add("devkit-active");
  document.body.classList.add("devkit-active");

  // Set document title
  const filename = window.location.pathname.substring(window.location.pathname.lastIndexOf('/') + 1) || "JSON Data";
  document.title = `JSON Formatter DevKit - ${filename}`;

  // Build root structure
  const rootContainer = document.createElement("div");
  rootContainer.id = "json-devkit-root";
  rootContainer.className = "devkit-app-container";

  // Build Navbar
  const navbar = createNavbar();
  rootContainer.appendChild(navbar);

  // Build Workspace (Left Content + Right Drawer)
  const workspace = document.createElement("div");
  workspace.className = "devkit-workspace";

  const mainViewerArea = document.createElement("div");
  mainViewerArea.className = "devkit-main-viewer";
  mainViewerArea.id = "main-viewer-viewport";
  workspace.appendChild(mainViewerArea);

  const sidebar = createSidebar();
  workspace.appendChild(sidebar);

  rootContainer.appendChild(workspace);
  document.body.appendChild(rootContainer);

  // Set default view (Pretty)
  switchView("pretty");

  // Create fixed LinkedIn link in bottom right corner
  const fixedLinkedIn = document.createElement("a");
  fixedLinkedIn.href = "https://www.linkedin.com/in/gokhan-gunes/";
  fixedLinkedIn.target = "_blank";
  fixedLinkedIn.className = "devkit-fixed-linkedin";
  fixedLinkedIn.title = "Gökhan Güneş LinkedIn";
  fixedLinkedIn.innerHTML = `
    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
    <span>Gökhan Güneş</span>
  `;
  rootContainer.appendChild(fixedLinkedIn);

  // Load theme and apply it
  chrome.storage.local.get(["theme"], (res) => {
    const activeTheme = res.theme || "dark";
    const themeBtn = document.getElementById("navbar-theme-toggle-btn");
    if (activeTheme === "light") {
      rootContainer.classList.add("light-theme");
      if (themeBtn) themeBtn.textContent = "🌙";
    } else {
      rootContainer.classList.remove("light-theme");
      if (themeBtn) themeBtn.textContent = "☀";
    }
  });

  // Setup Event Listeners & Keyboard Shortcuts
  setupAppEvents();
}

// Create top navigation bar
function createNavbar() {
  const nav = document.createElement("nav");
  nav.className = "devkit-navbar";

  // Logo
  const logo = document.createElement("div");
  logo.className = "devkit-logo";
  logo.innerHTML = `<span class="logo-brackets">{ }</span> <span class="logo-text">JSON Formatter DevKit</span>`;
  nav.appendChild(logo);

  // Tab Selectors
  const tabs = document.createElement("div");
  tabs.className = "devkit-tabs";
  tabs.innerHTML = `
    <button class="tab-btn active" data-tab="pretty">Pretty</button>
    <button class="tab-btn" data-tab="raw">Raw</button>
    <button class="tab-btn" data-tab="preview">Preview</button>
  `;
  nav.appendChild(tabs);

  // Custom Search Controls
  const searchArea = document.createElement("div");
  searchArea.className = "devkit-search-area";
  searchArea.innerHTML = `
    <div class="search-input-wrapper">
      <input type="text" id="search-input" placeholder="Search keys or values (Ctrl + F)..." autocomplete="off">
      <select id="search-mode-select" class="search-select">
        <option value="all">All Fields</option>
        <option value="keys">Keys Only</option>
        <option value="values">Values Only</option>
      </select>
      <span class="search-count" id="search-count-badge">0/0</span>
      <button class="search-nav-btn" id="search-prev" title="Previous match">&uarr;</button>
      <button class="search-nav-btn" id="search-next" title="Next match">&darr;</button>
    </div>
  `;
  nav.appendChild(searchArea);

  // Right actions (Theme, Sidebar drawer toggle)
  const actions = document.createElement("div");
  actions.className = "devkit-nav-actions";

  // Theme Toggle Button
  const themeToggle = document.createElement("button");
  themeToggle.className = "btn-theme-toggle";
  themeToggle.id = "navbar-theme-toggle-btn";
  themeToggle.title = "Toggle Light/Dark Theme";
  themeToggle.textContent = "☀";
  actions.appendChild(themeToggle);
  
  const headersToggle = document.createElement("button");
  headersToggle.className = "btn-sidebar-toggle";
  headersToggle.id = "sidebar-toggle-btn";
  headersToggle.innerHTML = `Headers <span class="badge-shortcut">Ctrl+H</span>`;
  actions.appendChild(headersToggle);

  nav.appendChild(actions);
  return nav;
}

// Create Right Drawer Sidebar for headers & timing details
function createSidebar() {
  const aside = document.createElement("aside");
  aside.className = "devkit-sidebar closed";
  aside.id = "devkit-sidebar-panel";

  // Header Title
  const header = document.createElement("div");
  header.className = "sidebar-header";
  header.innerHTML = `
    <h2>Metadata & Headers</h2>
    <button class="close-sidebar-btn" id="close-sidebar-btn">&times;</button>
  `;
  aside.appendChild(header);

  // Stats Card
  const statsCard = document.createElement("div");
  statsCard.className = "sidebar-stats-card";

  // Compute status classes
  let statusVal = "N/A";
  let statusClass = "status-unknown";
  if (metadata && metadata.status) {
    statusVal = metadata.status;
    if (metadata.status >= 200 && metadata.status < 300) statusClass = "status-success";
    else if (metadata.status >= 300 && metadata.status < 400) statusClass = "status-redirect";
    else statusClass = "status-error";
  }

  const durationVal = metadata && metadata.duration ? `${metadata.duration} ms` : "N/A";
  const methodVal = metadata && metadata.method ? metadata.method : "GET";

  statsCard.innerHTML = `
    <div class="stat-row">
      <span class="stat-label">Response Time</span>
      <span class="stat-val duration">${durationVal}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Status</span>
      <span class="stat-val status ${statusClass}">${statusVal}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Method</span>
      <span class="stat-val method">${methodVal}</span>
    </div>
  `;
  aside.appendChild(statsCard);

  // Refresh Request Action
  const refreshBtn = document.createElement("button");
  refreshBtn.className = "btn-refresh-request";
  refreshBtn.innerHTML = `&#x21BB; Re-send Request`;
  refreshBtn.addEventListener("click", () => {
    window.location.reload();
  });
  aside.appendChild(refreshBtn);

  // Collapsible Headers List
  const headersWrapper = document.createElement("div");
  headersWrapper.className = "sidebar-headers-wrapper";

  // 1. Response Headers
  const respHeadersSec = createHeaderSection("Response Headers", metadata ? metadata.responseHeaders : []);
  headersWrapper.appendChild(respHeadersSec);

  // 2. Request Headers
  const reqHeadersSec = createHeaderSection("Request Headers", metadata ? metadata.requestHeaders : []);
  headersWrapper.appendChild(reqHeadersSec);

  aside.appendChild(headersWrapper);
  return aside;
}

// Create Collapsible Request/Response Headers Sections
function createHeaderSection(title, headersArray) {
  const section = document.createElement("details");
  section.className = "headers-details";
  section.open = title.startsWith("Response"); // Default open Response headers

  const summary = document.createElement("summary");
  summary.innerHTML = `${title} <span class="headers-count">(${headersArray ? headersArray.length : 0})</span>`;
  section.appendChild(summary);

  const container = document.createElement("div");
  container.className = "headers-list-container";

  if (!headersArray || headersArray.length === 0) {
    container.innerHTML = `<div class="headers-empty">No headers captured.</div>`;
  } else {
    const list = document.createElement("ul");
    list.className = "headers-ul";
    headersArray.forEach(h => {
      const li = document.createElement("li");
      li.className = "header-li";
      li.innerHTML = `<strong class="header-name">${escapeHtml(h.name)}:</strong> <span class="header-val" title="${escapeHtml(h.value)}">${escapeHtml(h.value)}</span>`;
      list.appendChild(li);
    });
    container.appendChild(list);
  }

  section.appendChild(container);
  return section;
}

// Handle switching tabs
function switchView(tabType) {
  const viewport = document.getElementById("main-viewer-viewport");
  if (!viewport || !viewer) return;

  // Update tabs active state
  document.querySelectorAll(".tab-btn").forEach(btn => {
    if (btn.dataset.tab === tabType) btn.classList.add("active");
    else btn.classList.remove("active");
  });

  // Clear viewport
  viewport.innerHTML = "";

  // Render view depending on tab selection
  if (tabType === "pretty") {
    viewport.appendChild(viewer.renderPretty());
    // Restore search if query existed
    const searchInput = document.getElementById("search-input");
    if (searchInput && searchInput.value) {
      triggerSearch(searchInput.value);
    }
  } else if (tabType === "raw") {
    viewport.appendChild(viewer.renderRaw());
  } else if (tabType === "preview") {
    viewport.appendChild(viewer.renderPreview());
  }
}

// Hook all UI actions
function setupAppEvents() {
  // Tab Switch clicks
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      switchView(btn.dataset.tab);
    });
  });

  // Sidebar Toggles
  const sidebar = document.getElementById("devkit-sidebar-panel");
  const toggleBtn = document.getElementById("sidebar-toggle-btn");
  const closeBtn = document.getElementById("close-sidebar-btn");

  const toggleSidebar = () => {
    sidebar.classList.toggle("closed");
    toggleBtn.classList.toggle("active");
  };

  toggleBtn.addEventListener("click", toggleSidebar);
  closeBtn.addEventListener("click", toggleSidebar);

  // Search input listeners
  const searchInput = document.getElementById("search-input");
  const searchModeSelect = document.getElementById("search-mode-select");
  const prevBtn = document.getElementById("search-prev");
  const nextBtn = document.getElementById("search-next");

  const executeSearch = () => {
    // Only search on "Pretty" view
    const activeTab = document.querySelector(".tab-btn.active").dataset.tab;
    if (activeTab !== "pretty") {
      switchView("pretty");
    }
    triggerSearch(searchInput.value, searchModeSelect.value);
  };

  searchInput.addEventListener("input", executeSearch);
  searchModeSelect.addEventListener("change", executeSearch);

  // Next/Prev click handlers
  nextBtn.addEventListener("click", () => {
    if (!viewer) return;
    const res = viewer.nextMatch();
    updateSearchBadge(res.index, res.count);
  });

  prevBtn.addEventListener("click", () => {
    if (!viewer) return;
    const res = viewer.prevMatch();
    updateSearchBadge(res.index, res.count);
  });

  // Enter/Shift+Enter for navigating searches
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!viewer) return;
      if (e.shiftKey) {
        const res = viewer.prevMatch();
        updateSearchBadge(res.index, res.count);
      } else {
        const res = viewer.nextMatch();
        updateSearchBadge(res.index, res.count);
      }
    }
  });

  // Keyboard Shortcuts:
  // Ctrl + F Focus Search
  // Ctrl + H Toggle Sidebar
  // Escape Clear Search
  window.addEventListener("keydown", (e) => {
    // Ctrl + F
    if ((e.ctrlKey || e.metaKey) && e.key === "f") {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    // Ctrl + H
    if ((e.ctrlKey || e.metaKey) && e.key === "h") {
      e.preventDefault();
      toggleSidebar();
    }
    // Escape
    if (e.key === "Escape") {
      if (document.activeElement === searchInput) {
        searchInput.blur();
      }
      searchInput.value = "";
      triggerSearch("");
    }
  });

  // Theme toggle button click listener
  const themeBtn = document.getElementById("navbar-theme-toggle-btn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const container = document.getElementById("json-devkit-root");
      const isLight = container.classList.toggle("light-theme");
      const nextTheme = isLight ? "light" : "dark";
      themeBtn.textContent = isLight ? "🌙" : "☀";
      chrome.storage.local.set({ theme: nextTheme });
    });
  }
}

// Trigger searching in viewer
function triggerSearch(query, mode = "all") {
  if (!viewer) return;
  const res = viewer.search(query, mode);
  updateSearchBadge(res.index, res.count);
}

// Update the search count UI badge
function updateSearchBadge(index, count) {
  const badge = document.getElementById("search-count-badge");
  if (!badge) return;

  if (count === 0) {
    badge.textContent = "0/0";
    badge.className = "search-count";
  } else {
    badge.textContent = `${index + 1}/${count}`;
    badge.className = "search-count active";
  }
}

// Escape HTML utility
function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Execute on start
init();
