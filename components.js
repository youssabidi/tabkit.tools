// TabKit Tools - Shared Web Components & Agency-Grade Navigation
const TABKIT_TOOLS_MAP = {
  "bank-statement-to-excel": {
    "n": "PDF Bank Statement to Excel Converter",
    "c": "PDF"
  },
  "convert-chase-statement-to-excel": {
    "n": "Convert Chase Statement to Excel",
    "c": "PDF"
  },
  "convert-bank-of-america-statement-to-excel": {
    "n": "Convert Bank of America Statement to Excel",
    "c": "PDF"
  },
  "convert-wells-fargo-statement-to-excel": {
    "n": "Convert Wells Fargo Statement to Excel",
    "c": "PDF"
  },
  "convert-revolut-statement-to-excel": {
    "n": "Convert Revolut Statement to Excel",
    "c": "PDF"
  },
  "convert-barclays-statement-to-excel": {
    "n": "Convert Barclays Statement to Excel",
    "c": "PDF"
  },
  "invoice-generator": {
    "n": "Free Invoice Generator & Excel Exporter",
    "c": "Work and money"
  },
  "excel-shortcuts": {
    "n": "Excel & Google Sheets Shortcuts Studio",
    "c": "Spreadsheets"
  },
  "base64-encoder-decoder": {
    "n": "Base64 Encoder / Decoder",
    "c": "Text and code"
  },
  "case-converter": {
    "n": "Case Converter & Word Counter",
    "c": "Text and code"
  },
  "chmod-calculator": {
    "n": "Visual chmod Permissions Calculator",
    "c": "Text and code"
  },
  "curl-converter": {
    "n": "cURL to Fetch / Axios / Python / Go Converter",
    "c": "Text and code"
  },
  "css-html-minifier": {
    "n": "CSS & HTML Minifier & Beautifier",
    "c": "Text and code"
  },
  "date-calculator": {
    "n": "Days Between Dates Calculator",
    "c": "Work and money"
  },
  "excel-formula-builder": {
    "n": "Excel Formula Builder Cheat Sheet",
    "c": "Spreadsheets"
  },
  "exif-metadata-stripper": {
    "n": "Photo EXIF & GPS Metadata Stripper",
    "c": "Images"
  },
  "favicon-generator": {
    "n": "Favicon & PWA App Icon Generator",
    "c": "Images"
  },
  "color-palette-contrast": {
    "n": "WCAG Color Contrast & Palette Studio",
    "c": "Images"
  },
  "hex-color-converter": {
    "n": "HEX to RGB Color Converter",
    "c": "Images"
  },
  "image-compressor": {
    "n": "Image Compressor & WebP",
    "c": "Images"
  },
  "json-formatter": {
    "n": "JSON Formatter & Validator",
    "c": "Text and code"
  },
  "json-to-typescript": {
    "n": "JSON to TypeScript & Zod Schema",
    "c": "Text and code"
  },
  "pdf-splitter": {
    "n": "PDF Splitter & Page Remover",
    "c": "PDF"
  },
  "timesheet-calculator": {
    "n": "Timesheet Calculator with Lunch & Overtime",
    "c": "Work and money"
  },
  "overtime-calculator": {
    "n": "Overtime & Time and a Half Calculator",
    "c": "Work and money"
  },
  "blended-overtime-calculator": {
    "n": "Blended Overtime Rate Calculator",
    "c": "Work and money"
  },
  "percentage-calculator": {
    "n": "Online Percentage Calculator",
    "c": "Work and money"
  },
  "pomodoro-timer": {
    "n": "Pomodoro Timer Online",
    "c": "Work and money"
  },
  "qr-code-generator": {
    "n": "Free QR Code Generator",
    "c": "Images"
  },
  "random-name-picker": {
    "n": "Random Name Picker & Number Generator",
    "c": "Work and money"
  },
  "secure-password-generator": {
    "n": "Secure Password Generator",
    "c": "Text and code"
  },
  "sha256-hash-generator": {
    "n": "SHA-256 Hash Generator",
    "c": "Text and code"
  },
  "social-seo-previewer": {
    "n": "Social Media & Google SERP Previewer",
    "c": "Images"
  },
  "svg-optimizer": {
    "n": "SVG Optimizer & React / CSS Exporter",
    "c": "Images"
  },
  "text-diff-checker": {
    "n": "Text Diff Checker & Notepad",
    "c": "Text and code"
  },
  "time-zone-converter": {
    "n": "World Time Zone Converter",
    "c": "Work and money"
  },
  "unit-converter": {
    "n": "Universal Unit Converter",
    "c": "Work and money"
  },
  "unix-timestamp-converter": {
    "n": "Unix Timestamp & Epoch Converter",
    "c": "Text and code"
  },
  "url-link-cleaner": {
    "n": "URL Tracking Link Cleaner",
    "c": "Text and code"
  },
  "markdown-preview": {
    "n": "Markdown Live Editor & HTML Preview",
    "c": "Text and code"
  },
  "csv-json-converter": {
    "n": "CSV ↔ JSON Converter",
    "c": "Spreadsheets"
  },
  "regex-tester": {
    "n": "Regular Expression (Regex) Live Tester",
    "c": "Text and code"
  },
  "jwt-decoder": {
    "n": "JSON Web Token (JWT) Decoder",
    "c": "Text and code"
  },
  "image-to-base64": {
    "n": "Image to Base64 (Data URI) Generator",
    "c": "Images"
  },
  "uuid-generator": {
    "n": "Bulk UUID / GUID v4 Generator",
    "c": "Text and code"
  },
  "sql-formatter": {
    "n": "SQL Query Beautifier & Formatter",
    "c": "Text and code"
  },
  "pdf-merger": {
    "n": "PDF Merger & Combiner",
    "c": "PDF"
  },
  "pdf-rotator": {
    "n": "PDF Page Rotator",
    "c": "PDF"
  },
  "images-to-pdf": {
    "n": "Images to PDF Converter",
    "c": "PDF"
  },
  "pdf-watermarker": {
    "n": "PDF Watermark & Stamp",
    "c": "PDF"
  },
  "pdf-metadata-editor": {
    "n": "PDF Metadata Inspector & Stripper",
    "c": "PDF"
  },
  "pdf-page-numberer": {
    "n": "PDF Page Numberer",
    "c": "PDF"
  },
  "excel-to-csv": {
    "n": "Excel to CSV Converter",
    "c": "Spreadsheets"
  },
  "excel-to-json": {
    "n": "Excel to JSON Converter",
    "c": "Spreadsheets"
  },
  "excel-deduplicator": {
    "n": "Spreadsheet Row Deduplicator",
    "c": "Spreadsheets"
  },
  "pdf-text-extractor": {
    "n": "PDF Text & Markdown Extractor",
    "c": "PDF"
  },
  "csv-to-excel": {
    "n": "CSV to Excel (.xlsx) Converter",
    "c": "Spreadsheets"
  },
  "json-to-csv": {
    "n": "JSON to CSV & TSV Converter",
    "c": "Spreadsheets"
  },
  "json-to-excel": {
    "n": "JSON to Excel (.xlsx) Converter",
    "c": "Spreadsheets"
  },
  "excel-to-markdown": {
    "n": "Excel to Markdown Table Generator",
    "c": "Spreadsheets"
  },
  "excel-transpose": {
    "n": "Spreadsheet Row & Column Transposer",
    "c": "Spreadsheets"
  },
  "excel-empty-cleaner": {
    "n": "Empty Rows & Whitespace Stripper",
    "c": "Spreadsheets"
  },
  "pdf-to-images": {
    "n": "PDF to Images (PNG/JPG)",
    "c": "PDF"
  },
  "pdf-password-protect": {
    "n": "PDF Password Protect",
    "c": "PDF"
  },
  "pdf-sign-stamp": {
    "n": "PDF Signature & Stamp",
    "c": "PDF"
  },
  "svg-to-png": {
    "n": "SVG to PNG & WebP Converter",
    "c": "Images"
  },
  "password-strength": {
    "n": "Password Strength & Entropy Meter",
    "c": "Text and code"
  },
  "cron-expression-generator": {
    "n": "Cron Expression Generator & Explainer",
    "c": "Text and code"
  }
};

// The homepage's five groups and the anchors its blocks already carry.
const CATEGORY_SLUGS_MAP = {
  "PDF": "documents-pdf",
  "Spreadsheets": "text-data",
  "Images": "media-design",
  "Work and money": "productivity-math",
  "Text and code": "developer-code"
};

function hydrateDeferredLinks(root) {
  if (!root) return;
  root.querySelectorAll('a[data-tk-href]').forEach(a => {
    a.setAttribute('href', a.getAttribute('data-tk-href'));
    a.removeAttribute('data-tk-href');
  });
}

function recordRecentTool(toolId) {
  if (!toolId || !TABKIT_TOOLS_MAP[toolId]) return;
  try {
    let recents = typeof getSanitizedRecentTools === 'function' ? getSanitizedRecentTools() : [];
    if (!recents.length) {
      try {
        const raw = JSON.parse(localStorage.getItem('tabkit_recent_tools') || '[]');
        if (Array.isArray(raw)) recents = raw.filter(x => typeof x === 'string' && /^[a-z0-9\-]{1,64}$/.test(x));
      } catch (err) {}
    }
    recents = recents.filter(x => x !== toolId);
    recents.unshift(toolId);
    if (recents.length > 8) recents = recents.slice(0, 8);
    localStorage.setItem('tabkit_recent_tools', JSON.stringify(recents));
  } catch (e) {}
}

function pinCurrentToolToWorkbench(toolId) {
  if (!toolId) return;
  try {
    let added = false;
    let pinned = JSON.parse(localStorage.getItem('tabkit_pinned_tools') || '[]');
    if (!pinned.includes(toolId)) {
      pinned.push(toolId);
      localStorage.setItem('tabkit_pinned_tools', JSON.stringify(pinned));
      added = true;
    }

    const wsRaw = localStorage.getItem('tabkit_workspaces');
    let wsData = wsRaw ? JSON.parse(wsRaw) : null;
    if (!wsData || !Array.isArray(wsData.list) || wsData.list.length === 0) {
      wsData = { activeId: 'main', list: [{ id: 'main', name: 'My tools', tools: [toolId] }] };
      added = true;
    } else {
      const target = wsData.list.find(w => w.id === wsData.activeId) || wsData.list[0];
      if (target && Array.isArray(target.tools) && !target.tools.includes(toolId)) {
        target.tools.push(toolId);
        added = true;
      }
    }
    localStorage.setItem('tabkit_workspaces', JSON.stringify(wsData));

    if (typeof showToast === 'function') {
      showToast(added ? 'Saved to my tools on the homepage' : 'Already in my tools');
    }
  } catch(e) {}
}

class TabkitFooter extends HTMLElement {
  connectedCallback() {
    const rawPath = window.location.pathname.replace(/^\/|\/+$|\.html$/g, '');
    const currentId = rawPath === 'random-password-generator' ? 'secure-password-generator' : rawPath;
    const currentTool = TABKIT_TOOLS_MAP[currentId];

    if (currentTool) {
      const catTools = Object.keys(TABKIT_TOOLS_MAP).filter(id => TABKIT_TOOLS_MAP[id].c === currentTool.c);
      const curIdx = catTools.indexOf(currentId);
      const otherCatTools = curIdx >= 0
        ? [...catTools.slice(curIdx + 1), ...catTools.slice(0, curIdx)]
        : catTools.filter(id => id !== currentId);
      const fallbackTools = ['json-formatter', 'bank-statement-to-excel', 'pdf-merger', 'secure-password-generator', 'cron-expression-generator'];
      this._relatedIds = [...new Set([...otherCatTools, ...fallbackTools])].filter(id => id !== currentId && !/^convert-.*-statement/.test(id)).slice(0, 4);
    }

    const related = currentTool ? (this._relatedIds || []) : [];
    this.innerHTML = `
      ${related.length ? `
        <div class="stripes"><h2 class="in">More in ${currentTool.c}</h2></div>
        <ul class="rows">
          ${related.map(id => `<li><a class="row in" data-tk-href="/${id}"><span class="name">${TABKIT_TOOLS_MAP[id].n}</span><span class="gives"></span><span class="go">Open</span></a></li>`).join('')}
        </ul>` : ''}
      <footer class="foot in" style="margin-top:48px">
        <span style="margin-right:auto">As an Amazon Associate I earn from qualifying purchases.</span>
        ${currentTool ? `<button type="button" onclick="copyCitation(this.dataset.name)" data-name="${currentTool.n.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">Cite this tool</button>` : ''}
        <a href="/">Home</a>
        <a href="/guide">Guides</a>
        <a href="/about">About</a>
        <a href="/faq">FAQ</a>
        <a href="/contact">Contact</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="/report-issue">Report an issue</a>
      </footer>`;
    hydrateDeferredLinks(this);
  }
}

class ToolHeader extends HTMLElement {
  connectedCallback() {
    const rawPath = window.location.pathname.replace(/^\/|\/+$|\.html$/g, '');
    const currentId = rawPath === 'random-password-generator' ? 'secure-password-generator' : rawPath;
    recordRecentTool(currentId);

    const toolMeta = TABKIT_TOOLS_MAP[currentId];
    const toolName = (toolMeta && toolMeta.n) || this.getAttribute('tool-name') || 'Tool';
    const categoryName = toolMeta ? toolMeta.c : 'Tools';
    const categorySlug = CATEGORY_SLUGS_MAP[categoryName] || '';

    this.innerHTML = `
      <div class="stripes">
        <header class="top in">
          <a href="/" class="brand"><img src="/favicon.svg?v=2" alt="" width="34" height="34"><span>tabkit.tools</span></a>
          <nav aria-label="Main">
            <a data-tk-href="/#allTools">All 63 tools</a>
            ${categorySlug ? `<a data-tk-href="/#${categorySlug}">${categoryName}</a>` : ''}
            <a data-tk-href="/guide">Guides</a>
          </nav>
          <a class="tool-btn bare search-link" href="/#catalogSearchInput" aria-label="Search tools" title="Search tools">
            <svg aria-hidden="true" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
            <span class="long">Search</span>
          </a>
          ${toolMeta ? `<button type="button" class="tool-btn deck-btn" onclick="pinCurrentToolToWorkbench('${currentId}')" aria-label="Save to my tools" title="Save to my tools">
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
            <span class="long">Save to my tools</span>
          </button>` : ''}
          <button type="button" class="tool-btn bare" onclick="toggleTheme()" aria-label="Switch between light and dark" title="Switch between light and dark">
            <svg aria-hidden="true" class="w-5 h-5 theme-toggle-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25"></svg>
          </button>
          <details class="top-menu">
            <summary class="tool-btn bare" aria-label="More" title="More"><svg aria-hidden="true" class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary>
            <nav class="menu" aria-label="More">
              <a data-tk-href="/#allTools">All 63 tools</a>
              ${categorySlug ? `<a data-tk-href="/#${categorySlug}">${categoryName} tools</a>` : ''}
              <a data-tk-href="/guide">Guides</a>
              <a data-tk-href="/about">About</a>
              <a data-tk-href="/faq">FAQ</a>
              <a data-tk-href="/contact">Contact</a>
            </nav>
          </details>
        </header>
      </div>`;
    hydrateDeferredLinks(this);
    const menu = this.querySelector('.top-menu');
    document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
    this.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    if (typeof updateThemeUI === 'function') updateThemeUI();
  }
}

function copyCitation(toolName) {
  const name = toolName || document.title.split('|')[0].trim() || 'TabKit Tool';
  const url = window.location.href.split('?')[0].split('#')[0];
  const mdCitation = `[${name}](${url}) — Free in-browser developer utility (files and inputs are not uploaded).`;
  const badgeMarkdown = `[![Privacy: no file uploads](https://tabkit.tools/badges/tabkit-private.svg?v=2)](${url})`;

  let modal = document.getElementById('citeModal');
  if (!modal) {
    modal = document.createElement('dialog');
    modal.id = 'citeModal';
    modal.setAttribute('closedby', 'any');
    modal.setAttribute('aria-labelledby', 'citeModalTitle');
    modal.className = 'm-auto w-full max-w-lg rounded-2xl border border-workspace-borderLight bg-workspace-surface shadow-2xl p-6 space-y-5 text-left font-sans backdrop:bg-black/70 backdrop:backdrop-blur-sm overscroll-contain';
    modal.addEventListener('click', (e) => {
      if (!('closedBy' in modal) && e.target === modal) modal.close();
    });
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
      <div class="flex items-center justify-between border-b border-workspace-border pb-3">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-workspace-accent"></span>
          <h3 id="citeModalTitle" class="text-sm font-semibold text-workspace-text">Cite &amp; Embed ${name}</h3>
        </div>
        <button type="button" onclick="document.getElementById('citeModal').close()" aria-label="Close citation dialog" class="text-workspace-muted hover:text-workspace-text text-sm font-mono">&times; ESC</button>
      </div>

      <div class="space-y-2">
        <label for="citeBadgeInput" class="block text-xs font-semibold text-workspace-muted">1. GitHub README Badge</label>
        <div class="flex items-center gap-2 p-2.5 rounded-xl bg-workspace-bg border border-workspace-border">
          <img src="/badges/tabkit-private.svg?v=2" alt="TabKit Privacy Badge" width="120" height="20" class="h-5 shrink-0" />
          <input id="citeBadgeInput" readonly type="text" value="${badgeMarkdown.replace(/"/g, '&quot;')}" class="flex-1 bg-transparent text-xs font-mono text-workspace-muted select-all focus:outline-none truncate" />
          <button type="button" onclick="navigator.clipboard.writeText('${badgeMarkdown.replace(/'/g, "\\'")}').then(() => (typeof showToast === 'function' ? showToast('Badge Markdown copied!') : alert('Badge copied!')))" class="btn-tactile px-3 py-1.5 rounded-lg bg-workspace-accent hover:bg-workspace-accentHover text-black font-semibold font-mono text-xs shrink-0">Copy</button>
        </div>
      </div>

      <div class="space-y-2">
        <label for="citeMdInput" class="block text-xs font-semibold text-workspace-muted">2. Plain Markdown Citation</label>
        <div class="flex items-center gap-2 p-2.5 rounded-xl bg-workspace-bg border border-workspace-border">
          <input id="citeMdInput" readonly type="text" value="${mdCitation.replace(/"/g, '&quot;')}" class="flex-1 bg-transparent text-xs font-mono text-workspace-muted select-all focus:outline-none truncate" />
          <button type="button" onclick="navigator.clipboard.writeText('${mdCitation.replace(/'/g, "\\'")}').then(() => (typeof showToast === 'function' ? showToast('Citation copied!') : alert('Citation copied!')))" class="btn-tactile px-3 py-1.5 rounded-lg bg-workspace-surface border border-workspace-border hover:border-workspace-accent text-workspace-text font-semibold font-mono text-xs shrink-0">Copy</button>
        </div>
      </div>

      <div class="pt-2 text-xs text-workspace-muted flex items-center justify-between">
        <span>Your files and inputs are never uploaded</span>
        <span class="text-emerald-400">Permissive Open Citation</span>
      </div>
  `;
  if (!modal.open) modal.showModal();
}


// A constructor can only be registered once, so the alias needs its own subclass.
if (!customElements.get('tabkit-footer')) customElements.define('tabkit-footer', TabkitFooter);
if (!customElements.get('tool-footer')) customElements.define('tool-footer', class ToolFooter extends TabkitFooter {});
if (!customElements.get('tool-header')) customElements.define('tool-header', ToolHeader);

// Ledger tool pages: a file dropped anywhere goes to the page's tool, instead of the browser opening it and leaving the page.
document.addEventListener('DOMContentLoaded', () => {
  if (!document.body.classList.contains('tool-page')) return;
  const input = () => document.querySelector('#tool-container input[type="file"]');
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  let timer;
  document.addEventListener('dragover', (e) => {
    if (!hasFiles(e) || !input()) return;
    e.preventDefault();
    document.body.classList.add('is-dragging');
    clearTimeout(timer);
    timer = setTimeout(() => document.body.classList.remove('is-dragging'), 200);
  });
  document.addEventListener('drop', (e) => {
    document.body.classList.remove('is-dragging');
    if (!hasFiles(e) || e.defaultPrevented || !input()) return;
    e.preventDefault();
    const target = input();
    const files = new DataTransfer();
    Array.from(e.dataTransfer.files).slice(0, target.multiple ? undefined : 1).forEach((f) => files.items.add(f));
    target.files = files.files;
    target.dispatchEvent(new Event('change', { bubbles: true }));
  });
});

// A table wider than the screen scrolls sideways: make that box reachable with the keyboard, and name it.
document.addEventListener('DOMContentLoaded', () => {
  const mark = () => document.querySelectorAll('main .overflow-x-auto, #toolExample').forEach((box) => {
    if (box.scrollWidth <= box.clientWidth) { box.removeAttribute('tabindex'); return; }
    box.tabIndex = 0;
    if (box.hasAttribute('role')) return;
    const heading = box.querySelector('caption') || box.parentElement.querySelector('h2, h3');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', `${heading ? heading.textContent.trim().replace(/\s+/g, ' ').slice(0, 80) : 'Table'}, scrolls sideways`);
  });
  mark();
  window.addEventListener('resize', mark);
});

// Register service worker across all pages (T2)
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
