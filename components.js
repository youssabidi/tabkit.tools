// TabKit Tools - Shared Web Components & Agency-Grade Navigation
const TABKIT_TOOLS_MAP = {
  "bank-statement-to-excel": {
    "n": "PDF Bank Statement to Excel Converter",
    "c": "Documents & PDF"
  },
  "convert-chase-statement-to-excel": {
    "n": "Convert Chase Statement to Excel",
    "c": "Documents & PDF"
  },
  "convert-bank-of-america-statement-to-excel": {
    "n": "Convert Bank of America Statement to Excel",
    "c": "Documents & PDF"
  },
  "convert-wells-fargo-statement-to-excel": {
    "n": "Convert Wells Fargo Statement to Excel",
    "c": "Documents & PDF"
  },
  "convert-revolut-statement-to-excel": {
    "n": "Convert Revolut Statement to Excel",
    "c": "Documents & PDF"
  },
  "convert-barclays-statement-to-excel": {
    "n": "Convert Barclays Statement to Excel",
    "c": "Documents & PDF"
  },
  "invoice-generator": {
    "n": "Free Invoice Generator & Excel Exporter",
    "c": "Productivity & Math"
  },
  "excel-shortcuts": {
    "n": "Excel & Google Sheets Shortcuts Studio",
    "c": "Productivity & Math"
  },
  "base64-encoder-decoder": {
    "n": "Base64 Encoder / Decoder",
    "c": "Privacy & Security"
  },
  "case-converter": {
    "n": "Case Converter & Word Counter",
    "c": "Text & Data"
  },
  "chmod-calculator": {
    "n": "Visual chmod Permissions Calculator",
    "c": "Developer & Code"
  },
  "curl-converter": {
    "n": "cURL to Fetch / Axios / Python Converter",
    "c": "Developer & Code"
  },
  "css-html-minifier": {
    "n": "CSS & HTML Minifier & Beautifier",
    "c": "Developer & Code"
  },
  "date-calculator": {
    "n": "Days Between Dates Calculator",
    "c": "Productivity & Math"
  },
  "excel-formula-builder": {
    "n": "Excel Formula Builder Cheat Sheet",
    "c": "Text & Data"
  },
  "exif-metadata-stripper": {
    "n": "Photo EXIF & GPS Metadata Stripper",
    "c": "Privacy & Security"
  },
  "favicon-generator": {
    "n": "Favicon & PWA App Icon Generator",
    "c": "Media & Design"
  },
  "color-palette-contrast": {
    "n": "WCAG Color Contrast & Palette Studio",
    "c": "Media & Design"
  },
  "hex-color-converter": {
    "n": "HEX to RGB Color Converter",
    "c": "Media & Design"
  },
  "image-compressor": {
    "n": "Client-Side Image Compressor & WebP",
    "c": "Media & Design"
  },
  "json-formatter": {
    "n": "JSON Formatter & Validator",
    "c": "Text & Data"
  },
  "json-to-typescript": {
    "n": "JSON to TypeScript & Zod Schema",
    "c": "Developer & Code"
  },
  "pdf-splitter": {
    "n": "Client-Side PDF Splitter & Page Remover",
    "c": "Documents & PDF"
  },
  "percentage-calculator": {
    "n": "Online Percentage Calculator",
    "c": "Productivity & Math"
  },
  "pomodoro-timer": {
    "n": "Pomodoro Timer Online",
    "c": "Productivity & Math"
  },
  "qr-code-generator": {
    "n": "Free QR Code Generator",
    "c": "Media & Design"
  },
  "random-name-picker": {
    "n": "Random Name Picker & Wheel",
    "c": "Productivity & Math"
  },
  "secure-password-generator": {
    "n": "Secure Password Generator",
    "c": "Privacy & Security"
  },
  "sha256-hash-generator": {
    "n": "SHA-256 Hash Generator",
    "c": "Privacy & Security"
  },
  "social-seo-previewer": {
    "n": "Social Media & Google SERP Previewer",
    "c": "Media & Design"
  },
  "svg-optimizer": {
    "n": "SVG Optimizer & React / CSS Exporter",
    "c": "Media & Design"
  },
  "text-diff-checker": {
    "n": "Text Diff Checker & Notepad",
    "c": "Text & Data"
  },
  "time-zone-converter": {
    "n": "World Time Zone Converter",
    "c": "Productivity & Math"
  },
  "unit-converter": {
    "n": "Universal Unit Converter",
    "c": "Productivity & Math"
  },
  "unix-timestamp-converter": {
    "n": "Unix Timestamp & Epoch Converter",
    "c": "Developer & Code"
  },
  "url-link-cleaner": {
    "n": "URL Tracking Link Cleaner",
    "c": "Privacy & Security"
  },
  "markdown-preview": {
    "n": "Markdown Live Editor & HTML Preview",
    "c": "Text & Data"
  },
  "csv-json-converter": {
    "n": "CSV ↔ JSON Converter",
    "c": "Text & Data"
  },
  "regex-tester": {
    "n": "Regular Expression (Regex) Live Tester",
    "c": "Developer & Code"
  },
  "jwt-decoder": {
    "n": "JSON Web Token (JWT) Decoder",
    "c": "Developer & Code"
  },
  "image-to-base64": {
    "n": "Image to Base64 (Data URI) Generator",
    "c": "Media & Design"
  },
  "uuid-generator": {
    "n": "Bulk UUID / GUID v4 Generator",
    "c": "Productivity & Math"
  },
  "sql-formatter": {
    "n": "SQL Query Beautifier & Formatter",
    "c": "Developer & Code"
  },
  "pdf-merger": {
    "n": "Client-Side PDF Merger & Combiner",
    "c": "Documents & PDF"
  },
  "pdf-rotator": {
    "n": "Client-Side PDF Page Rotator",
    "c": "Documents & PDF"
  },
  "images-to-pdf": {
    "n": "Client-Side Images to PDF Converter",
    "c": "Documents & PDF"
  },
  "pdf-watermarker": {
    "n": "Client-Side PDF Watermark & Stamp",
    "c": "Documents & PDF"
  },
  "pdf-metadata-editor": {
    "n": "PDF Metadata Inspector & Stripper",
    "c": "Documents & PDF"
  },
  "pdf-page-numberer": {
    "n": "Client-Side PDF Page Numberer",
    "c": "Documents & PDF"
  },
  "excel-to-csv": {
    "n": "Excel to CSV Converter",
    "c": "Text & Data"
  },
  "excel-to-json": {
    "n": "Excel to JSON Converter",
    "c": "Text & Data"
  },
  "excel-deduplicator": {
    "n": "Spreadsheet Row Deduplicator",
    "c": "Text & Data"
  },
  "pdf-text-extractor": {
    "n": "PDF Text & Markdown Extractor",
    "c": "Documents & PDF"
  },
  "csv-to-excel": {
    "n": "CSV to Excel (.xlsx) Converter",
    "c": "Text & Data"
  },
  "json-to-csv": {
    "n": "JSON to CSV & TSV Converter",
    "c": "Text & Data"
  },
  "json-to-excel": {
    "n": "JSON to Excel (.xlsx) Converter",
    "c": "Text & Data"
  },
  "excel-to-markdown": {
    "n": "Excel to Markdown Table Generator",
    "c": "Text & Data"
  },
  "excel-transpose": {
    "n": "Spreadsheet Row & Column Transposer",
    "c": "Text & Data"
  },
  "excel-empty-cleaner": {
    "n": "Empty Rows & Whitespace Stripper",
    "c": "Text & Data"
  },
  "pdf-to-images": {
    "n": "Client-Side PDF to Images (PNG/JPG)",
    "c": "Documents & PDF"
  },
  "pdf-password-protect": {
    "n": "Client-Side PDF Password Protect",
    "c": "Documents & PDF"
  },
  "pdf-sign-stamp": {
    "n": "Client-Side PDF Signature & Stamp",
    "c": "Documents & PDF"
  },
  "svg-to-png": {
    "n": "SVG to PNG & WebP Converter",
    "c": "Media & Design"
  },
  "password-strength": {
    "n": "Password Strength & Entropy Meter",
    "c": "Privacy & Security"
  },
  "cron-expression-generator": {
    "n": "Cron Expression Generator & Explainer",
    "c": "Developer & Code"
  }
};

const CATEGORY_SLUGS_MAP = {
  "Documents & PDF": "documents-pdf",
  "Developer & Code": "developer-code",
  "Privacy & Security": "privacy-security",
  "Text & Data": "text-data",
  "Media & Design": "media-design",
  "Productivity & Math": "productivity-math"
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
      wsData = { activeId: 'main', list: [{ id: 'main', name: 'Main Deck', tools: [toolId] }] };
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
      showToast(added ? 'Pinned to your TabKit Workbench!' : '✓ Already pinned in Workbench');
    }
  } catch(e) {}
}

class TabkitFooter extends HTMLElement {
  connectedCallback() {
    const rawPath = window.location.pathname.replace(/^\/|\/+$|\.html$/g, '');
    const currentId = rawPath === 'random-password-generator' ? 'secure-password-generator' : rawPath;
    const currentTool = TABKIT_TOOLS_MAP[currentId];

    let relatedHtml = '';
    if (currentTool) {
      const catTools = Object.keys(TABKIT_TOOLS_MAP).filter(id => TABKIT_TOOLS_MAP[id].c === currentTool.c);
      const curIdx = catTools.indexOf(currentId);
      const otherCatTools = curIdx >= 0
        ? [...catTools.slice(curIdx + 1), ...catTools.slice(0, curIdx)]
        : catTools.filter(id => id !== currentId);
      const fallbackTools = ['json-formatter', 'bank-statement-to-excel', 'pdf-merger', 'secure-password-generator', 'cron-expression-generator'];
      const chosenIds = otherCatTools.length >= 4 
        ? otherCatTools.slice(0, 4) 
        : [...otherCatTools, ...fallbackTools.filter(id => id !== currentId && !otherCatTools.includes(id))].slice(0, 4);

      this._relatedIds = [...new Set([...otherCatTools, ...fallbackTools])].filter(id => id !== currentId && !/^convert-.*-statement/.test(id)).slice(0, 4);
      const catSlug = CATEGORY_SLUGS_MAP[currentTool.c] || '';

      relatedHtml = `
        <div class="tabkit-related-tools max-w-4xl mx-auto px-4 pt-8 pb-2 w-full text-left">
          <div class="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-workspace-border text-xs">
            <div class="flex items-center gap-2">
              <span class="font-semibold text-workspace-text text-xs">Related Offline Utilities</span>
              <span class="text-xs text-workspace-muted hidden sm:inline">(${currentTool.c})</span>
            </div>
            <a data-tk-href="/#${catSlug}" class="text-workspace-muted hover:text-workspace-accent text-xs transition-colors flex items-center gap-1 group">
              <span>View category</span>
              <span class="group-hover:translate-x-0.5 transition-transform">&rarr;</span>
            </a>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${chosenIds.map(id => {
              const t = TABKIT_TOOLS_MAP[id];
              return `
                <a data-tk-href="/${id}" class="spotlight-card card-specular p-3.5 rounded-2xl bg-workspace-surface/60 border border-workspace-border hover:border-workspace-accent/50 hover:bg-workspace-surfaceHover transition flex flex-col justify-between group shadow-sm">
                  <div class="text-xs font-semibold text-workspace-text group-hover:text-workspace-accent transition-colors line-clamp-1">${t.n}</div>
                  <div class="text-xs text-workspace-muted mt-3 flex items-center justify-between">
                    <span class="text-emerald-400/90 font-medium">100% Private</span>
                    <span class="group-hover:translate-x-0.5 transition-transform text-workspace-accent">&rarr;</span>
                  </div>
                </a>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    if (document.body.classList.contains('ledger')) {
      const related = currentTool ? (this._relatedIds || []) : [];
      this.innerHTML = `
        ${related.length ? `
          <div class="stripes"><h2 class="in">More ${currentTool.c} tools</h2></div>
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
      return;
    }

    this.innerHTML = `
      ${relatedHtml}
      <footer class="border-t border-workspace-border bg-workspace-surface/90 px-4 py-4 md:py-3.5 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-workspace-muted relative z-20 mt-8">
        <div class="flex flex-col sm:flex-row items-center gap-2">
          <div class="flex items-center gap-2">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>&copy; ${new Date().getFullYear()} TabKit Tools &bull; Local-first browser workbench (${Object.keys(TABKIT_TOOLS_MAP).filter(k => !/^convert-.*-statement-to-excel$/.test(k)).length} tools).</span>
          </div>
          <span class="hidden sm:inline text-workspace-border">&bull;</span>
          <span class="text-xs text-workspace-muted/80">As an Amazon Associate I earn from qualifying purchases.</span>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-3 md:gap-4">
          <a href="/" class="inline-block py-2 hover:text-workspace-accent transition-colors">Workbench</a>
          <span>&bull;</span>
          <a href="/guide" class="inline-block py-2 hover:text-workspace-accent transition-colors">Guides</a>
          <span>&bull;</span>
          <a href="/about" class="inline-block py-2 hover:text-workspace-accent transition-colors">About</a>
          <span>&bull;</span>
          <a href="/faq" class="inline-block py-2 hover:text-workspace-accent transition-colors">FAQ</a>
          <span>&bull;</span>
          <a href="/contact" class="inline-block py-2 hover:text-workspace-accent transition-colors">Contact</a>
          <span>&bull;</span>
          <a href="/privacy" class="inline-block py-2 hover:text-workspace-accent transition-colors">Privacy</a>
          <span>&bull;</span>
          <a href="/terms" class="inline-block py-2 hover:text-workspace-accent transition-colors">Terms</a>
          <span>&bull;</span>
          <a href="/report-issue" class="inline-block py-2 whitespace-nowrap text-rose-400 hover:text-rose-300 font-semibold transition-colors">Report Issue</a>
        </div>
      </footer>
    `;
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

    if (document.body.classList.contains('ledger')) {
      this.innerHTML = `
        <div class="stripes">
          <header class="top in">
            <a href="/" class="brand"><img src="/favicon.svg?v=2" alt="" width="34" height="34"><span>tabkit.tools</span></a>
            <nav aria-label="Main">
              <a data-tk-href="/#allTools">All 60 tools</a>
              ${categorySlug ? `<a data-tk-href="/#${categorySlug}">${categoryName}</a>` : ''}
              <a data-tk-href="/guide">Guides</a>
            </nav>
            ${toolMeta ? `<button type="button" class="tool-btn deck-btn" onclick="pinCurrentToolToWorkbench('${currentId}')" aria-label="Keep in my deck" title="Keep in my deck">
              <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
              <span class="long">Keep in my deck</span>
            </button>` : ''}
            <button type="button" class="tool-btn bare" onclick="toggleTheme()" aria-label="Switch between light and dark" title="Switch between light and dark">
              <svg aria-hidden="true" class="w-5 h-5 theme-toggle-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25"></svg>
            </button>
          </header>
        </div>`;
      hydrateDeferredLinks(this);
      if (typeof updateThemeUI === 'function') updateThemeUI();
      return;
    }

    this.innerHTML = `
      <header class="h-14 border-b border-workspace-border bg-workspace-surface/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40 gap-3">
        <!-- Brand & Breadcrumbs -->
        <div class="flex items-center gap-2.5 sm:gap-3 truncate">
          <a href="/" class="flex items-center gap-2 group shrink-0">
            <img src="/favicon.svg?v=2" alt="" width="28" height="28" class="w-7 h-7 rounded-lg transition-transform">
            <span class="font-semibold text-workspace-text text-sm">tabkit<span class="text-workspace-accent font-mono font-medium">.tools</span></span>
          </a>

          <span class="text-workspace-borderLight text-xs hidden sm:inline">&bull;</span>

          <nav class="hidden sm:flex items-center gap-1.5 text-xs text-workspace-muted truncate" aria-label="Breadcrumb">
            ${categorySlug ? `<a data-tk-href="/#${categorySlug}" class="hover:text-workspace-accent transition-colors truncate">${categoryName}</a><span class="text-workspace-borderLight">/</span>` : ''}
            <span class="text-workspace-text font-medium truncate">${toolName}</span>
          </nav>

        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-2 sm:gap-2.5 font-mono text-xs shrink-0">
          ${currentId && TABKIT_TOOLS_MAP[currentId] ? `
            <button onclick="pinCurrentToolToWorkbench('${currentId}')" class="btn-tactile inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-workspace-border hover:border-workspace-accent/60 bg-workspace-bg/80 hover:bg-workspace-surfaceHover text-workspace-text hover:text-workspace-accent transition text-xs shadow-xs" title="Pin this tool into your multi-deck workbench">
              <svg aria-hidden="true" class="w-3.5 h-3.5 text-workspace-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span class="hidden md:inline">Pin to Workbench</span>
            </button>
          ` : ''}

          <button onclick="copyCitation('${toolName.replace(/'/g, "\\'")}')" aria-label="Copy Markdown citation to clipboard" class="btn-tactile hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-workspace-border hover:border-workspace-borderLight bg-workspace-bg/80 text-workspace-muted hover:text-workspace-text transition text-xs" title="Copy Markdown citation to clipboard">
            <svg aria-hidden="true" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
            <span class="hidden lg:inline">Cite</span>
          </button>

          <button onclick="toggleTheme()" class="btn-tactile p-2 rounded-xl border border-workspace-border hover:border-workspace-borderLight text-workspace-muted hover:text-workspace-accent transition" title="Toggle Theme" aria-label="Toggle visual theme">
            <svg aria-hidden="true" class="w-3.5 h-3.5 theme-toggle-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </button>

          <a href="/" class="btn-tactile px-3 py-1.5 rounded-xl bg-workspace-accent hover:bg-workspace-accentHover text-black font-semibold transition flex items-center gap-1.5 text-xs shadow-sm">
            <span>&larr;</span>
            <span class="hidden xs:inline">Workbench</span>
          </a>
        </div>
      </header>
    `;
    hydrateDeferredLinks(this);
    if (typeof updateThemeUI === 'function') {
      updateThemeUI();
    }
  }
}

function copyCitation(toolName) {
  const name = toolName || document.title.split('|')[0].trim() || 'TabKit Tool';
  const url = window.location.href.split('?')[0].split('#')[0];
  const mdCitation = `[${name}](${url}) — Free in-browser developer utility (100% private, client-side).`;
  const badgeMarkdown = `[![Privacy: 100% Client-Side](https://tabkit.tools/badges/tabkit-private.svg)](${url})`;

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
          <img src="/badges/tabkit-private.svg" alt="TabKit Privacy Badge" width="120" height="20" class="h-5 shrink-0" />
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

      <div class="pt-2 text-xs text-workspace-muted/80 flex items-center justify-between">
        <span>100% Client-Side &bull; Zero Uploads</span>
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

// Register service worker across all pages (T2)
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
