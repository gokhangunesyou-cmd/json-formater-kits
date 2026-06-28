/**
 * JSON DevKit - JSON Viewer DOM Builder and Search Engine
 */

class JSONViewer {
  constructor(jsonData, rawString) {
    this.data = jsonData;
    this.raw = rawString;
    this.searchMatches = [];
    this.currentSearchIndex = -1;
  }

  // 1. Render Pretty HTML Tree
  renderPretty() {
    const container = document.createElement("div");
    container.className = "json-tree-container";
    
    // Start recursion
    const rootNode = this.buildNode(null, this.data, "$");
    container.appendChild(rootNode);
    return container;
  }

  // Recursively build DOM tree nodes
  buildNode(key, value, path) {
    const nodeEl = document.createElement("div");
    nodeEl.className = "json-node";
    nodeEl.dataset.path = path;

    const lineEl = document.createElement("div");
    lineEl.className = "json-line";

    // Action buttons (Copy Value, Copy Path)
    const actionsEl = document.createElement("span");
    actionsEl.className = "json-actions";
    
    const copyPathBtn = document.createElement("button");
    copyPathBtn.className = "action-btn copy-path";
    copyPathBtn.title = "Copy JSON Path";
    copyPathBtn.textContent = "Path";
    copyPathBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.copyToClipboard(path, copyPathBtn);
    });

    const copyValBtn = document.createElement("button");
    copyValBtn.className = "action-btn copy-val";
    copyValBtn.title = "Copy Value";
    copyValBtn.textContent = "Copy";
    copyValBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.copyToClipboard(typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value), copyValBtn);
    });

    actionsEl.appendChild(copyPathBtn);
    actionsEl.appendChild(copyValBtn);

    // Key Render
    if (key !== null) {
      const keyEl = document.createElement("span");
      keyEl.className = "json-key";
      keyEl.textContent = `"${key}"`;
      lineEl.appendChild(keyEl);

      const colonEl = document.createElement("span");
      colonEl.className = "json-colon";
      colonEl.textContent = ": ";
      lineEl.appendChild(colonEl);
    }

    // Value Render
    const valueType = typeof value;

    if (value === null) {
      const nullEl = document.createElement("span");
      nullEl.className = "json-value val-null";
      nullEl.textContent = "null";
      lineEl.appendChild(nullEl);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);
    } 
    else if (valueType === "boolean") {
      const boolEl = document.createElement("span");
      boolEl.className = `json-value val-boolean val-${value}`;
      boolEl.textContent = String(value);
      lineEl.appendChild(boolEl);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);
    } 
    else if (valueType === "number") {
      const numEl = document.createElement("span");
      numEl.className = "json-value val-number";
      numEl.textContent = String(value);
      lineEl.appendChild(numEl);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);
    } 
    else if (valueType === "string") {
      const strEl = document.createElement("span");
      strEl.className = "json-value val-string";
      // Handle URLs differently (make clickable)
      if (value.startsWith("http://") || value.startsWith("https://")) {
        const linkEl = document.createElement("a");
        linkEl.href = value;
        linkEl.target = "_blank";
        linkEl.className = "json-link";
        linkEl.textContent = `"${value}"`;
        strEl.appendChild(linkEl);
      } else {
        strEl.textContent = `"${value}"`;
      }
      lineEl.appendChild(strEl);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);
    } 
    else if (Array.isArray(value)) {
      nodeEl.classList.add("collapsible-node");
      
      const toggleEl = document.createElement("span");
      toggleEl.className = "toggle-icon expanded";
      toggleEl.textContent = "▼";
      lineEl.insertBefore(toggleEl, lineEl.firstChild || null);

      const bracketOpen = document.createElement("span");
      bracketOpen.className = "json-bracket";
      bracketOpen.textContent = ` [  // ${value.length} items`;
      lineEl.appendChild(bracketOpen);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);

      const childrenContainer = document.createElement("div");
      childrenContainer.className = "json-children";
      
      value.forEach((item, index) => {
        const childNode = this.buildNode(null, item, `${path}[${index}]`);
        childrenContainer.appendChild(childNode);
      });
      
      nodeEl.appendChild(childrenContainer);

      const closeLine = document.createElement("div");
      closeLine.className = "json-line json-close-bracket";
      closeLine.innerHTML = `<span class="json-bracket">]</span>`;
      nodeEl.appendChild(closeLine);

      // Handle collapse click
      lineEl.addEventListener("click", (e) => {
        if (e.target.closest(".json-actions")) return;
        this.toggleNode(nodeEl, toggleEl, childrenContainer, bracketOpen, ` [  // ${value.length} items`, " [...]");
      });
    } 
    else if (valueType === "object") {
      nodeEl.classList.add("collapsible-node");
      
      const toggleEl = document.createElement("span");
      toggleEl.className = "toggle-icon expanded";
      toggleEl.textContent = "▼";
      lineEl.insertBefore(toggleEl, lineEl.firstChild || null);

      const keys = Object.keys(value);
      const bracketOpen = document.createElement("span");
      bracketOpen.className = "json-bracket";
      bracketOpen.textContent = ` {  // ${keys.length} keys`;
      lineEl.appendChild(bracketOpen);
      lineEl.appendChild(actionsEl);
      nodeEl.appendChild(lineEl);

      const childrenContainer = document.createElement("div");
      childrenContainer.className = "json-children";
      
      keys.forEach((k) => {
        const escapedKey = k.includes(".") || k.includes("-") ? `['${k}']` : `.${k}`;
        const childNode = this.buildNode(k, value[k], `${path}${escapedKey}`);
        childrenContainer.appendChild(childNode);
      });
      
      nodeEl.appendChild(childrenContainer);

      const closeLine = document.createElement("div");
      closeLine.className = "json-line json-close-bracket";
      closeLine.innerHTML = `<span class="json-bracket">}</span>`;
      nodeEl.appendChild(closeLine);

      // Handle collapse click
      lineEl.addEventListener("click", (e) => {
        if (e.target.closest(".json-actions")) return;
        this.toggleNode(nodeEl, toggleEl, childrenContainer, bracketOpen, ` {  // ${keys.length} keys`, " {...}");
      });
    }

    return nodeEl;
  }

  // Toggle Collapse/Expand
  toggleNode(nodeEl, toggleEl, childrenEl, bracketOpenEl, expandedText, collapsedText) {
    const isCollapsed = nodeEl.classList.toggle("node-collapsed");
    if (isCollapsed) {
      toggleEl.textContent = "▶";
      toggleEl.classList.remove("expanded");
      toggleEl.classList.add("collapsed");
      childrenEl.style.display = "none";
      bracketOpenEl.textContent = collapsedText;
    } else {
      toggleEl.textContent = "▼";
      toggleEl.classList.remove("collapsed");
      toggleEl.classList.add("expanded");
      childrenEl.style.display = "block";
      bracketOpenEl.textContent = expandedText;
    }
  }

  // Helper to expand node programmatically (for search hits)
  expandNode(nodeEl) {
    if (nodeEl.classList.contains("node-collapsed")) {
      nodeEl.classList.remove("node-collapsed");
      
      const toggleEl = nodeEl.querySelector(":scope > .json-line > .toggle-icon");
      if (toggleEl) {
        toggleEl.textContent = "▼";
        toggleEl.classList.remove("collapsed");
        toggleEl.classList.add("expanded");
      }

      const childrenEl = nodeEl.querySelector(":scope > .json-children");
      if (childrenEl) {
        childrenEl.style.display = "block";
      }

      const bracketOpenEl = nodeEl.querySelector(":scope > .json-line > .json-bracket");
      if (bracketOpenEl) {
        // Re-calculate keys/values display
        const path = nodeEl.dataset.path;
        // Simple heuristic to recover original preview text
        if (bracketOpenEl.textContent.includes("{")) {
          // Object key count check
          const keysCount = nodeEl.querySelectorAll(":scope > .json-children > .json-node").length;
          bracketOpenEl.textContent = ` {  // ${keysCount} keys`;
        } else if (bracketOpenEl.textContent.includes("[")) {
          const itemsCount = nodeEl.querySelectorAll(":scope > .json-children > .json-node").length;
          bracketOpenEl.textContent = ` [  // ${itemsCount} items`;
        }
      }
    }
  }

  // Helper to expand all ancestors of a element to make it visible
  expandAncestors(element) {
    let parent = element.parentElement;
    while (parent) {
      if (parent.classList.contains("collapsible-node")) {
        this.expandNode(parent);
      }
      parent = parent.parentElement;
    }
  }

  // Copy to clipboard helper
  copyToClipboard(text, buttonEl) {
    navigator.clipboard.writeText(text).then(() => {
      const originalText = buttonEl.textContent;
      buttonEl.textContent = "Copied!";
      buttonEl.classList.add("copied");
      setTimeout(() => {
        buttonEl.textContent = originalText;
        buttonEl.classList.remove("copied");
      }, 1500);
    });
  }

  // 2. Render Raw HTML View
  renderRaw() {
    const wrapper = document.createElement("div");
    wrapper.className = "json-raw-wrapper";

    // Toolbar
    const toolbar = document.createElement("div");
    toolbar.className = "raw-toolbar";
    
    const copyBtn = document.createElement("button");
    copyBtn.className = "btn btn-primary btn-sm";
    copyBtn.textContent = "Copy Raw JSON";
    copyBtn.addEventListener("click", () => this.copyToClipboard(this.raw, copyBtn));

    const wrapToggle = document.createElement("button");
    wrapToggle.className = "btn btn-link btn-sm";
    wrapToggle.textContent = "Toggle Wrap";
    wrapToggle.addEventListener("click", () => {
      pre.classList.toggle("word-wrap");
    });

    toolbar.appendChild(copyBtn);
    toolbar.appendChild(wrapToggle);
    wrapper.appendChild(toolbar);

    // Code lines container
    const codeArea = document.createElement("div");
    codeArea.className = "raw-code-area";

    // Line Numbers
    const lines = this.raw.split("\n");
    const lineNumbers = document.createElement("div");
    lineNumbers.className = "line-numbers";
    for (let i = 1; i <= lines.length; i++) {
      const lineNum = document.createElement("div");
      lineNum.className = "line-num";
      lineNum.textContent = i;
      lineNumbers.appendChild(lineNum);
    }
    codeArea.appendChild(lineNumbers);

    // Pre/Code content
    const pre = document.createElement("pre");
    pre.className = "raw-pre";
    const code = document.createElement("code");
    code.textContent = this.raw;
    pre.appendChild(code);
    codeArea.appendChild(pre);

    wrapper.appendChild(codeArea);
    return wrapper;
  }

  // 3. Render Preview/Analytics View
  renderPreview() {
    const wrapper = document.createElement("div");
    wrapper.className = "json-preview-wrapper";

    // Statistics Section
    const statsSection = document.createElement("section");
    statsSection.className = "preview-section";
    statsSection.innerHTML = `<h3>JSON Statistics</h3>`;

    const statsGrid = document.createElement("div");
    statsGrid.className = "stats-grid";

    // Calculate metadata metrics
    const byteSize = new Blob([this.raw]).size;
    const formattedSize = byteSize > 1024 * 1024 
      ? (byteSize / (1024 * 1024)).toFixed(2) + " MB"
      : byteSize > 1024 
        ? (byteSize / 1024).toFixed(2) + " KB"
        : byteSize + " Bytes";

    let keyCount = 0;
    let maxNestingDepth = 0;
    let typeCounts = { strings: 0, numbers: 0, booleans: 0, nulls: 0, arrays: 0, objects: 0 };

    const analyzeObj = (val, depth) => {
      maxNestingDepth = Math.max(maxNestingDepth, depth);
      const t = typeof val;

      if (val === null) {
        typeCounts.nulls++;
      } else if (Array.isArray(val)) {
        typeCounts.arrays++;
        val.forEach(item => analyzeObj(item, depth + 1));
      } else if (t === "object") {
        typeCounts.objects++;
        const keys = Object.keys(val);
        keyCount += keys.length;
        keys.forEach(k => analyzeObj(val[k], depth + 1));
      } else if (t === "string") {
        typeCounts.strings++;
      } else if (t === "number") {
        typeCounts.numbers++;
      } else if (t === "boolean") {
        typeCounts.booleans++;
      }
    };

    analyzeObj(this.data, 1);

    statsGrid.innerHTML = `
      <div class="stat-card">
        <span class="stat-label">File Size</span>
        <span class="stat-val">${formattedSize}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Total Keys</span>
        <span class="stat-val">${keyCount}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Max Depth</span>
        <span class="stat-val">${maxNestingDepth}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Root Structure</span>
        <span class="stat-val badge">${Array.isArray(this.data) ? "Array" : typeof this.data === "object" && this.data !== null ? "Object" : typeof this.data}</span>
      </div>
    `;

    statsSection.appendChild(statsGrid);
    wrapper.appendChild(statsSection);

    // Types distribution section
    const typesSection = document.createElement("section");
    typesSection.className = "preview-section";
    typesSection.innerHTML = `
      <h3>Data Types Distribution</h3>
      <div class="types-distribution">
        <div class="type-bar-item" style="--val-pct: ${Math.max(5, (typeCounts.strings / keyCount) * 100 || 0)}%">
          <span class="type-name">Strings</span>
          <span class="type-badge val-string">${typeCounts.strings}</span>
        </div>
        <div class="type-bar-item" style="--val-pct: ${Math.max(5, (typeCounts.numbers / keyCount) * 100 || 0)}%">
          <span class="type-name">Numbers</span>
          <span class="type-badge val-number">${typeCounts.numbers}</span>
        </div>
        <div class="type-bar-item" style="--val-pct: ${Math.max(5, (typeCounts.booleans / keyCount) * 100 || 0)}%">
          <span class="type-name">Booleans</span>
          <span class="type-badge val-boolean">${typeCounts.booleans}</span>
        </div>
        <div class="type-bar-item" style="--val-pct: ${Math.max(5, (typeCounts.nulls / keyCount) * 100 || 0)}%">
          <span class="type-name">Nulls</span>
          <span class="type-badge val-null">${typeCounts.nulls}</span>
        </div>
      </div>
    `;
    wrapper.appendChild(typesSection);

    // Dynamic schema generation section
    const schemaSection = document.createElement("section");
    schemaSection.className = "preview-section";
    schemaSection.innerHTML = `<h3>Generated JSON Schema (Draft-07)</h3>`;
    
    const schemaPre = document.createElement("pre");
    schemaPre.className = "schema-pre";
    schemaPre.textContent = JSON.stringify(this.generateSchema(this.data), null, 2);
    schemaSection.appendChild(schemaPre);
    wrapper.appendChild(schemaSection);

    return wrapper;
  }

  // Schema Generator Utility
  generateSchema(val) {
    if (val === null) return { type: "null" };
    if (Array.isArray(val)) {
      const schema = { type: "array" };
      if (val.length > 0) {
        schema.items = this.generateSchema(val[0]); // Infer items from first element
      }
      return schema;
    }
    const t = typeof val;
    if (t === "object") {
      const schema = { type: "object", properties: {} };
      Object.keys(val).forEach(k => {
        schema.properties[k] = this.generateSchema(val[k]);
      });
      return schema;
    }
    return { type: t };
  }

  // 4. Advanced Search Engine
  search(query, searchMode = "all") {
    // Clear existing matches
    this.clearSearchHighlights();
    this.searchMatches = [];
    this.currentSearchIndex = -1;

    if (!query) return { index: -1, count: 0 };

    const queryLower = query.toLowerCase();

    // Find all matchable text nodes/labels in Pretty DOM
    // Matches keys (.json-key) or values (.json-value)
    const treeContainer = document.querySelector(".json-tree-container");
    if (!treeContainer) return { index: -1, count: 0 };

    const searchTargets = [];
    
    if (searchMode === "all" || searchMode === "keys") {
      searchTargets.push(...Array.from(treeContainer.querySelectorAll(".json-key")));
    }
    
    if (searchMode === "all" || searchMode === "values") {
      searchTargets.push(...Array.from(treeContainer.querySelectorAll(".json-value")));
    }

    // Filter targets based on search query
    searchTargets.forEach((el) => {
      const text = el.textContent.toLowerCase();
      // Remove starting/ending quotes for matches comparison
      const cleanText = text.replace(/^"|"$/g, "");
      
      if (cleanText.includes(queryLower)) {
        this.searchMatches.push(el);
        el.classList.add("search-match");
      }
    });

    if (this.searchMatches.length > 0) {
      this.currentSearchIndex = 0;
      this.highlightActiveMatch();
    }

    return {
      index: this.currentSearchIndex,
      count: this.searchMatches.length
    };
  }

  // Highlight and focus the currently active match
  highlightActiveMatch() {
    // Clear previous active highlights
    document.querySelectorAll(".search-match-active").forEach(el => {
      el.classList.remove("search-match-active");
    });

    if (this.currentSearchIndex < 0 || this.currentSearchIndex >= this.searchMatches.length) return;

    const activeEl = this.searchMatches[this.currentSearchIndex];
    activeEl.classList.add("search-match-active");

    // Auto-expand all ancestors so it's visible in the tree
    this.expandAncestors(activeEl);

    // Smooth scroll into viewport center
    activeEl.scrollIntoView({
      behavior: "smooth",
      block: "center",
      inline: "nearest"
    });
  }

  // Next Match
  nextMatch() {
    if (this.searchMatches.length === 0) return { index: -1, count: 0 };
    this.currentSearchIndex = (this.currentSearchIndex + 1) % this.searchMatches.length;
    this.highlightActiveMatch();
    return {
      index: this.currentSearchIndex,
      count: this.searchMatches.length
    };
  }

  // Prev Match
  prevMatch() {
    if (this.searchMatches.length === 0) return { index: -1, count: 0 };
    this.currentSearchIndex = (this.currentSearchIndex - 1 + this.searchMatches.length) % this.searchMatches.length;
    this.highlightActiveMatch();
    return {
      index: this.currentSearchIndex,
      count: this.searchMatches.length
    };
  }

  // Clear search effects
  clearSearchHighlights() {
    document.querySelectorAll(".search-match").forEach(el => {
      el.classList.remove("search-match");
    });
    document.querySelectorAll(".search-match-active").forEach(el => {
      el.classList.remove("search-match-active");
    });
    this.searchMatches = [];
    this.currentSearchIndex = -1;
  }
}
