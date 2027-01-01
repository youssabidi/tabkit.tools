// Theme Initialization (Run immediately to prevent FOUC)
(function() {
  const savedTheme = localStorage.getItem('tabkit_theme') || 'dark';
  if (savedTheme === 'light') {
    document.documentElement.classList.add('theme-light');
  } else {
    document.documentElement.classList.remove('theme-light');
  }
})();

function updateThemeUI() {
  const isLight = document.documentElement.classList.contains('theme-light');
  document.querySelectorAll('.theme-toggle-icon').forEach(el => {
    if (isLight) {
      // Moon icon (to switch to dark)
      el.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />';
    } else {
      // Sun icon (to switch to light)
      el.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />';
    }
  });
  document.querySelectorAll('.theme-toggle-label').forEach(el => {
    el.textContent = isLight ? 'Dark' : 'Light';
  });
}

function toggleTheme() {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  const isLight = root.classList.toggle('theme-light');
  localStorage.setItem('tabkit_theme', isLight ? 'light' : 'dark');
  updateThemeUI();
  void root.offsetHeight;
  requestAnimationFrame(() => root.classList.remove('theme-switching'));
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', updateThemeUI);
}


// ==========================================
// SHARED UTILITY HELPERS
// ==========================================

// Screen readers only announce text added to a region that is already on the page, so both regions
// (polite for messages, assertive for errors) are created on load.
function toastRegion(type) {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'fixed bottom-6 right-4 z-50 flex flex-col gap-2 pointer-events-none';
    document.body.appendChild(container);
  }
  if (!container.querySelector('[role]')) {
    ['status', 'alert'].forEach((role) => {
      const region = document.createElement('div');
      region.setAttribute('role', role);
      region.className = 'flex flex-col items-end gap-2';
      container.appendChild(region);
    });
  }
  return container.querySelector(type === 'error' ? '[role="alert"]' : '[role="status"]');
}

function showToast(message, type = 'info') {
  if (type === 'error' && window.__pulse) {
    var errSlug = (location.pathname || '/').replace(/^\//, '').replace(/\.html$/, '') || 'home';
    window.__pulse('tool_error', errSlug, 1, false);
  }
  const container = toastRegion(type);
  // The same message again replaces the one on screen instead of stacking under it.
  Array.from(container.children).filter((t) => t.dataset.message === String(message)).forEach((t) => t.remove());
  const toast = document.createElement('div');
  toast.dataset.message = String(message);
  toast.className = 'pointer-events-auto max-w-[min(26rem,calc(100vw-2rem))] px-4 py-3 rounded-lg bg-workspace-surface border border-workspace-text shadow-xl text-base font-sans flex items-start gap-2 text-workspace-text transition duration-300 opacity-0 translate-y-2';
  const indicator = type === 'error' ? 'text-workspace-danger' : 'text-workspace-accent';
  toast.innerHTML = `<span class="${indicator}" aria-hidden="true">●</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.remove('opacity-0', 'translate-y-2'));
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, type === 'error' ? 9000 : 3500);
}
document.addEventListener('DOMContentLoaded', () => toastRegion('info'));

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Myers diff in linear space: finds a point halfway along a shortest edit path, then solves both halves.
function diffLargeMiddle(a, b) {
  // A line that is nowhere in the other text is a change for certain, so it is left out of the search.
  const inA = new Set(a), inB = new Set(b);
  const ai = [], bi = [];
  a.forEach((s, i) => { if (inB.has(s)) ai.push(i); });
  b.forEach((s, j) => { if (inA.has(s)) bi.push(j); });
  const x = ai.map(i => a[i]), y = bi.map(j => b[j]);
  const pairs = [];

  const middle = (x0, x1, y0, y1) => {
    const n = x1 - x0, m = y1 - y0, max = Math.ceil((n + m) / 2), size = 2 * max + 2;
    const fwd = new Int32Array(size).fill(-1), back = new Int32Array(size).fill(-1);
    fwd[max + 1] = back[max + 1] = 0;
    const delta = n - m, odd = delta % 2 !== 0;
    for (let d = 0; d < max; d++) {
      for (let k = -d; k <= d; k += 2) {
        let i = k === -d || (k !== d && fwd[max + k - 1] < fwd[max + k + 1]) ? fwd[max + k + 1] : fwd[max + k - 1] + 1;
        let j = i - k;
        while (i < n && j < m && x[x0 + i] === y[y0 + j]) { i++; j++; }
        fwd[max + k] = i;
        const o = max + delta - k;
        if (odd && o >= 0 && o < size && back[o] !== -1 && i >= n - back[o]) return [x0 + i, y0 + j];
      }
      for (let k = -d; k <= d; k += 2) {
        let i = k === -d || (k !== d && back[max + k - 1] < back[max + k + 1]) ? back[max + k + 1] : back[max + k - 1] + 1;
        let j = i - k;
        while (i < n && j < m && x[x1 - i - 1] === y[y1 - j - 1]) { i++; j++; }
        back[max + k] = i;
        const o = max + delta - k;
        if (!odd && o >= 0 && o < size && fwd[o] !== -1 && fwd[o] >= n - i) return [x0 + fwd[o], y0 + fwd[o] - (o - max)];
      }
    }
    return null; // nothing in common
  };

  const solve = (x0, x1, y0, y1) => {
    while (x0 < x1 && y0 < y1 && x[x0] === y[y0]) pairs.push([ai[x0++], bi[y0++]]);
    const end = [];
    while (x0 < x1 && y0 < y1 && x[x1 - 1] === y[y1 - 1]) end.push([ai[--x1], bi[--y1]]);
    const split = x0 < x1 && y0 < y1 && middle(x0, x1, y0, y1);
    if (split) { solve(x0, split[0], y0, split[1]); solve(split[0], x1, split[1], y1); }
    while (end.length) pairs.push(end.pop());
  };
  solve(0, x.length, 0, y.length);

  const out = [];
  let i = 0, j = 0;
  pairs.concat([[a.length, b.length]]).forEach(([pa, pb]) => {
    while (i < pa) out.push({ type: 'del', text: a[i++] });
    while (j < pb) out.push({ type: 'add', text: b[j++] });
    if (pa < a.length) { out.push({ type: 'same', text: a[i++] }); j++; }
  });
  return out;
}

// LCS Difference Algorithm for Text Diff
function computeLCSDiff(linesA, linesB) {
  // Unchanged lines at the start and end are matched directly, so a small edit in a long file
  // only runs the table over the changed middle.
  let start = 0;
  while (start < linesA.length && start < linesB.length && linesA[start] === linesB[start]) start++;
  let endA = linesA.length, endB = linesB.length;
  while (endA > start && endB > start && linesA[endA - 1] === linesB[endB - 1]) { endA--; endB--; }

  const head = linesA.slice(0, start).map(text => ({ type: 'same', text }));
  const tail = linesA.slice(endA).map(text => ({ type: 'same', text }));
  const a = linesA.slice(start, endA);
  const b = linesB.slice(start, endB);
  const m = a.length, n = b.length;

  // Past ~4M cells (2,000 x 2,000 changed lines, 16 MB) the table is too big: diffLargeMiddle needs
  // memory only in proportion to the number of lines.
  if ((m + 1) * (n + 1) > 4000000) return head.concat(diffLargeMiddle(a, b), tail);

  const w = n + 1;
  const dp = new Uint32Array((m + 1) * w);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      dp[(i + 1) * w + j + 1] = a[i] === b[j]
        ? dp[i * w + j] + 1
        : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }

  const mid = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      mid.push({ type: 'same', text: a[i - 1] }); i--; j--;
    } else if (j > 0 && (i === 0 || dp[i * w + j - 1] >= dp[(i - 1) * w + j])) {
      mid.push({ type: 'add', text: b[j - 1] }); j--;
    } else {
      mid.push({ type: 'del', text: a[i - 1] }); i--;
    }
  }
  return head.concat(mid.reverse(), tail);
}

// Where to draw on a PDF page as the reader sees it: turned pages (/Rotate) and cropped pages included.
// width and height are the visible size; at(x, y) turns a visible position into page coordinates; add angle to the drawing.
function pdfVisiblePage(page) {
  const box = page.getCropBox();
  const angle = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360;
  const sideways = angle === 90 || angle === 270;
  const at = {
    0: (x, y) => ({ x: box.x + x, y: box.y + y }),
    90: (x, y) => ({ x: box.x + box.width - y, y: box.y + x }),
    180: (x, y) => ({ x: box.x + box.width - x, y: box.y + box.height - y }),
    270: (x, y) => ({ x: box.x + y, y: box.y + box.height - x })
  }[angle];
  return { width: sideways ? box.height : box.width, height: sideways ? box.width : box.height, angle, at };
}

// Cities Database Loader
function sanitizeSpreadsheetCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
    return "'" + val;
  }
  return val;
}

function sanitizeSpreadsheetRows(rows) {
  if (!Array.isArray(rows)) return rows;
  return rows.map(row => {
    if (Array.isArray(row)) {
      return row.map(sanitizeSpreadsheetCell);
    }
    if (typeof row === 'object' && row !== null) {
      const clean = {};
      for (const [k, v] of Object.entries(row)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        clean[k] = sanitizeSpreadsheetCell(v);
      }
      return clean;
    }
    return sanitizeSpreadsheetCell(row);
  });
}

// ==========================================
// CLIENT-SIDE FILE SIZE & SAFETY GUARDS
// ==========================================
const TABKIT_MAX_FILE_BYTES = 50 * 1024 * 1024; // 50MB ceiling to prevent tab lockup/OOM

function validateInputFile(file, maxBytes = TABKIT_MAX_FILE_BYTES, allowedExtensions = []) {
  if (!file) {
    return { valid: false, error: 'No file provided.' };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    const actualMb = (file.size / (1024 * 1024)).toFixed(1);
    return { 
      valid: false, 
      error: 'File is too large (' + actualMb + 'MB). Maximum allowed size is ' + maxMb + 'MB to prevent browser memory crashes.' 
    };
  }
  if (Array.isArray(allowedExtensions) && allowedExtensions.length > 0) {
    const ext = (file.name || '').split('.').pop().toLowerCase();
    const isAllowed = allowedExtensions.some(e => e.toLowerCase().replace('.', '') === ext);
    if (!isAllowed) {
      return { 
        valid: false, 
        error: 'Invalid file extension .' + ext + '. Allowed types: ' + allowedExtensions.join(', ') 
      };
    }
  }
  return { valid: true, error: null };
}

function getSanitizedRecentTools() {
  try {
    const raw = localStorage.getItem('tabkit_recent_tools');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(id => typeof id === 'string' && /^[a-z0-9\-]{1,64}$/.test(id))
      .slice(0, 10);
  } catch (e) {
    return [];
  }
}

let citiesDataset = null;
let isFetchingCities = false;

async function loadCitiesDatabase(onProgress) {
  if (citiesDataset) return citiesDataset;
  if (isFetchingCities) return null;
  isFetchingCities = true;

  try {
    if (onProgress) onProgress('Loading cities...');
    const res = await fetch('/cities.min.json');
    if (!res.ok) throw new Error('cities.min.json not found');
    const raw = await res.json();

    if (Array.isArray(raw)) {
      citiesDataset = raw.map(item => {
        if (Array.isArray(item)) {
          const country = item[1] === -99 ? '' : (item[1] || '');
          const iana = item[2] || '';
          return { city: item[0], country, iana, tokens: `${item[0]} ${country} ${iana}`.toLowerCase() };
        }
        const city = item.name || item.city || '';
        const country = item.country || '';
        const iana = item.timezone || item.tz || item.iana || '';
        return { city, country, iana, tokens: `${city} ${country} ${iana}`.toLowerCase() };
      }).filter(x => x.city && x.iana && x.iana !== 'null');
    }
    if (onProgress) onProgress('');
    return citiesDataset;
  } catch (e) {
    if (onProgress) onProgress('');
    return fallbackIntlZones();
  } finally {
    isFetchingCities = false;
  }
}

function fallbackIntlZones() {
  let raw = [];
  if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
    try { raw = Intl.supportedValuesOf('timeZone'); } catch (e) {}
  }
  if (!raw || !raw.length) {
    raw = ['UTC', 'Asia/Tokyo', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris'];
  }
  return raw.map(iana => {
    const parts = iana.split('/');
    const city = parts[parts.length - 1].replace(/_/g, ' ');
    return { city, country: parts[0], iana, tokens: `${city} ${parts[0]} ${iana}`.toLowerCase() };
  });
}

// ==========================================
// PWA INSTALL LOGIC
// ==========================================
let deferredInstallPrompt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('btnInstallApp');
    if (btn) {
      btn.classList.remove('hidden');
      btn.classList.add('flex');
    }
  });

  window.addEventListener('appinstalled', () => {
    const btn = document.getElementById('btnInstallApp');
    if (btn) btn.classList.add('hidden');
    if (typeof showToast !== 'undefined') showToast('TabKit Tools installed successfully!');
  });
}

function installPwaApp() {
  if (!deferredInstallPrompt) {
    if (typeof showToast !== 'undefined') {
      showToast('To install, tap Share -> Add to Home Screen (Mobile) or the install icon in your address bar (Desktop).', 'info');
    }
    return;
  }
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then((choiceResult) => {
    if (choiceResult.outcome === 'accepted') {
      if (typeof showToast !== 'undefined') showToast('TabKit Tools installed!');
      const btn = document.getElementById('btnInstallApp');
      if (btn) btn.classList.add('hidden');
    }
    deferredInstallPrompt = null;
  });
}

function sanitizeSpreadsheetCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function copyOutputTool(toolId) {
  const el = document.getElementById(`${toolId}_output`) || document.getElementById(`${toolId}_payload`) || document.getElementById(`${toolId}_input`);
  const text = el ? ('value' in el && el.value !== undefined ? el.value : el.textContent) : '';
  if (text && String(text).trim()) {
    navigator.clipboard.writeText(String(text));
    if (window.__pulse) window.__pulse('tool_export', 'copy:' + toolId, 1, true);
    if (typeof showToast === 'function') showToast('Copied to clipboard!');
  } else if (typeof showToast === 'function') {
    showToast('Nothing to copy.', 'error');
  }
}

function copyTextTool(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  const val = input && input.value ? input.value : '';
  if (val) {
    navigator.clipboard.writeText(val);
    if (window.__pulse) window.__pulse('tool_export', 'copy:' + toolId, 1, true);
    if (typeof showToast === 'function') showToast('Text copied to clipboard!');
  } else {
    copyOutputTool(toolId);
  }
}

// ==========================================
// TOOL CHAINING & DATA HANDOFF ("Send To...")
// ==========================================
// The field that receives text sent from another tool. The diff checker's first textarea is its notes
// pad, which is saved, so there the text goes to the "Original text" box of the Diff tab.
function handoffInput(toolId, root) {
  if (toolId === 'text-diff-checker') {
    const card = document.getElementById(`${toolId}_diffA`);
    const page = document.getElementById('diffA');
    if (typeof toggleScratchMode === 'function') {
      if (card) toggleScratchMode(toolId, 'diff');
      else if (page) toggleScratchMode('diff');
    }
    return card || page;
  }
  return document.getElementById(`${toolId}_input`) || root.querySelector('textarea, input[type="text"]');
}

async function sendToTool(targetToolId, payload) {
  if (window.__pulse) window.__pulse('tool_chain', targetToolId, 1, false);
  if (typeof payload !== 'string') {
    payload = JSON.stringify(payload, null, 2);
  }
  
  // If we are on index.html with active workbench
  if (typeof activePinnedTools !== 'undefined' && typeof pinTool === 'function') {
    if (!activePinnedTools.includes(targetToolId)) {
      await pinTool(targetToolId);
    }
    setTimeout(() => {
      // Find the primary input in the tool card
      const card = document.getElementById(`card_${targetToolId}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('ring-2', 'ring-workspace-accent');
        setTimeout(() => card.classList.remove('ring-2', 'ring-workspace-accent'), 1500);

        const inputEl = handoffInput(targetToolId, card);
        if (inputEl) {
          inputEl.value = payload;
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
          inputEl.dispatchEvent(new Event('change', { bubbles: true }));
          if (typeof showToast !== 'undefined') showToast(`Sent data to ${targetToolId}!`);
        }
      }
    }, 100);
  } else {
    // Navigate directly to standalone tool page or workbench with handoff
    localStorage.setItem('tabkit_handoff_data', JSON.stringify({ toolId: targetToolId, payload }));
    window.location.href = `/${targetToolId}`;
  }
}

// Check for pending handoff data on load (supports both Standalone Pages and Full Workbench)
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    const rawHandoff = localStorage.getItem('tabkit_handoff_data');
    if (rawHandoff) {
      try {
        const { toolId, payload } = JSON.parse(rawHandoff);
        const currentPath = window.location.pathname.replace(/^\/|\.html$/g, '');
        if (currentPath === toolId) {
          localStorage.removeItem('tabkit_handoff_data');
          setTimeout(() => {
            const inputEl = handoffInput(toolId, document);
            if (inputEl) {
              inputEl.value = payload;
              inputEl.dispatchEvent(new Event('input', { bubbles: true }));
              inputEl.dispatchEvent(new Event('change', { bubbles: true }));
              if (typeof showToast !== 'undefined') showToast(`Piped data from previous tool!`);
            }
          }, 350);
        } else if (typeof activePinnedTools !== 'undefined' && typeof pinTool === 'function') {
          localStorage.removeItem('tabkit_handoff_data');
          setTimeout(() => sendToTool(toolId, payload), 500);
        }
      } catch (e) {}
    }
  });
}

// ==========================================
// SYNTAX HIGHLIGHTING (Zero-dependency JSON)
// ==========================================
function syntaxHighlightJson(json) {
  if (typeof json !== 'string') {
    json = JSON.stringify(json, null, 2);
  }
  json = escapeHtml(json);
  return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
    let cls = 'text-amber-500 font-mono'; // number
    if (/^"/.test(match)) {
      if (/:$/.test(match)) {
        cls = 'text-sky-400 font-semibold font-mono'; // key
      } else {
        cls = 'text-emerald-400 font-mono'; // string
      }
    } else if (/true|false/.test(match)) {
      cls = 'text-purple-400 font-semibold font-mono'; // boolean
    } else if (/null/.test(match)) {
      cls = 'text-rose-400 font-semibold font-mono'; // null
    }
    return '<span class="' + cls + '">' + match + '</span>';
  });
}

// ==========================================
// WEB AUDIO CHIME (Gentle notification bell)
// ==========================================
function playAudioChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.15); // D6

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.8);
    osc2.stop(now + 0.8);
  } catch (e) {}
}


// Developer Ergonomics: Ctrl+Enter / Cmd+Enter to execute primary action
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const primaryBtn = document.querySelector('button[onclick*="format"], button[onclick*="convert"], button[onclick*="process"], button[onclick*="encode"], button[onclick*="generate"], button[onclick*="run"], button[onclick*="execute"], #btnFormat, #btnConvert, #btnProcess, #btnGenerate, .btn-primary');
      if (primaryBtn && !primaryBtn.disabled && primaryBtn.offsetParent !== null) {
        e.preventDefault();
        primaryBtn.click();
      }
    }
  });
}


// Excel stores dates as day counts (46327 = 2026-11-01). Read workbooks with { cellDates: true },
// then call this so date cells come out as "2026-11-01" (plus time when there is one)
// instead of raw serial numbers in JSON, Markdown, CSV and previews.
// API responses usually wrap the rows: {"data":[...]}, {"results":[...], "count": 3}. Use the
// wrapped array of objects as the rows instead of writing the whole response into one cell.
// JSON.parse rounds whole numbers above 15 digits (12345678901234567890 -> ...567000), so they are read as text.
function parseJsonKeepingLongNumbers(text) {
  const plain = JSON.parse(text); // first the original, so an error names the right place
  if (!/\d{16}/.test(text)) return plain;
  return JSON.parse(text.replace(/"[^"\\]*(?:\\.[^"\\]*)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (token) => isLongNumberText(token) ? `"${token}"` : token));
}

function isLongNumberText(value) {
  return typeof value === 'string' && /^-?\d{16,}$/.test(value);
}

function findJsonRecords(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [parsed];
  const isRows = (v) => Array.isArray(v) && v.length > 0 && v.every(x => x && typeof x === 'object' && !Array.isArray(x));
  const keys = Object.keys(parsed).filter(k => isRows(parsed[k]));
  if (keys.length === 1) return parsed[keys[0]];
  const preferred = keys.find(k => /^(data|rows|items|results|records|entries|list)$/i.test(k));
  if (preferred) return parsed[preferred];
  if (keys.length === 0) {
    // One level deeper: {"data": {"items": [...]}}
    for (const v of Object.values(parsed)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const inner = Object.keys(v).filter(k => isRows(v[k]));
        if (inner.length === 1) return v[inner[0]];
      }
    }
  }
  return [parsed];
}

function excelDateText(date) {
  const pad = (n) => String(n).padStart(2, '0');
  // SheetJS 0.20 returns the sheet's wall-clock value as UTC; round off float noise (14:30:00.002).
  const d = new Date(Math.round(date.getTime() / 1000) * 1000);
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${d.getUTCSeconds() ? ':' + pad(d.getUTCSeconds()) : ''}`;
  if (d.getTime() < Date.UTC(1900, 0, 1)) return time; // a time without a day
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return d.getTime() % 86400000 ? `${day} ${time}` : day;
}

// Rows of a sheet read with { cellDates: true }. Dates stay Date objects holding the sheet's time as UTC.
function excelRows(sheet) {
  return window.XLSX.utils.sheet_to_json(sheet, { header: 1, UTC: true });
}

function excelCellText(val) {
  if (val === undefined || val === null) return '';
  return val instanceof Date && !isNaN(val) ? excelDateText(val) : String(val);
}

// Safe rows for a download: real dates in Excel files, 2026-12-31 text in CSV files.
// fromCsv: "-5", "-12%" and "+97455512345" are text read from a CSV; a signed number is no formula, so it stays as written.
function excelExportRows(rows, keepDates, fromCsv) {
  return rows.map(row => row.map(val => {
    if (fromCsv && typeof val === 'string' && /^[+-][$€£]?\d+(?:[.,]\d+)*(?:%|E[+-]?\d+)?$/i.test(val)) return val;
    if (!(val instanceof Date) || isNaN(val)) return sanitizeSpreadsheetCell(val);
    if (!keepDates) return excelDateText(val);
    let seconds = Math.round((val.getTime() - Date.UTC(1899, 11, 30)) / 1000);
    if (seconds < 61 * 86400) seconds -= 86400; // Excel counts a 29 February 1900 that never was
    const time = seconds % 60 ? 'hh:mm:ss' : 'hh:mm';
    const format = seconds < 86400 ? time : seconds % 86400 === 0 ? 'yyyy-mm-dd' : `yyyy-mm-dd ${time}`;
    return { t: 'n', v: seconds / 86400, z: format };
  }));
}

// CSV files hold text only. Letting SheetJS guess the types drops leading zeros (00501), rounds long IDs,
// reads 1/2 as a date and breaks accents, so a CSV is read as plain text and typed only for Excel and JSON output.
function decodeCsvBytes(bytes) {
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch (e) { return new TextDecoder('windows-1252').decode(bytes); } // older Excel, Western languages
}

function csvDelimiter(text) {
  const count = { ',': 0, ';': 0, '\t': 0, '|': 0 };
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (ch === '\n' && Object.values(count).some(n => n)) break;
    else if (ch in count) count[ch]++;
  }
  return Object.keys(count).reduce((best, d) => count[d] > count[best] ? d : best, ',');
}

// Workbook of any accepted file. For a CSV, workbook.csvDelimiter is set and every cell is text as written.
function readSpreadsheet(XLSX, buffer, fileName, options) {
  const bytes = new Uint8Array(buffer);
  // An Excel file renamed to .csv still starts with the zip or old Excel signature.
  const isExcel = (bytes[0] === 0x50 && bytes[1] === 0x4B) || (bytes[0] === 0xD0 && bytes[1] === 0xCF);
  if (isExcel || !/\.csv$/i.test(fileName)) return XLSX.read(buffer, { type: 'array', ...options });
  let text = decodeCsvBytes(bytes);
  const sep = /^sep=(.)\r?\n/i.exec(text); // Excel's own first-line hint
  if (sep) text = text.slice(sep[0].length);
  const delimiter = sep ? sep[1] : csvDelimiter(text);
  const wb = XLSX.read(text, { type: 'string', raw: true, FS: delimiter });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  Object.keys(sheet).forEach((addr) => {
    const cell = sheet[addr];
    if (addr[0] === '!' || typeof cell.v !== 'string') return;
    const kept = /^="((?:[^"]|"")*)"$/.exec(cell.v); // ="00501" is how some exports protect zeros
    if (kept) sheet[addr] = { t: 's', v: kept[1].replace(/""/g, '"') };
  });
  wb.csvDelimiter = delimiter;
  return wb;
}

// Types one CSV column for Excel or JSON. A column holding codes (00501, or more than 15 digits) stays text;
// the first row is a heading and has no say in that. $1,200.00, 12%, (5.00) and 1.5E-05 are numbers too.
// In ;-files "1.234" can be 1234 or 1.234: it becomes a number only when another value in the column shows which.
function typeCsvColumn(values, delimiter, withDates) {
  const text = values.map(v => typeof v === 'string' ? v.trim() : '');
  const isCode = (s) => /^[+-]?0\d+$/.test(s) || (/^[+-]?\d+$/.test(s) && s.replace(/\D/g, '').length > 15);
  const keepText = text.slice(1).some(isCode);
  let decimal = '.';
  if (delimiter === ';') {
    const shows = (mark) => text.some(s => new RegExp('^-?\\d+\\' + mark + '(\\d{1,2}|\\d{4,})$|^-?0\\' + mark + '\\d+$|^-?\\d{1,3}(\\' + (mark === ',' ? '.' : ',') + '\\d{3})+\\' + mark + '\\d+$').test(s));
    decimal = shows(',') === shows('.') ? '' : shows(',') ? ',' : '.';
  }
  const group = decimal === ',' ? '.' : ',';
  const plain = decimal
    ? new RegExp('^-?(?:0|[1-9]\\d*|[1-9]\\d{0,2}(?:\\' + group + '\\d{3})+)(?:\\' + decimal + '\\d+)?$')
    : /^-?(?:0|[1-9]\d*)$/;
  return values.map((value, i) => {
    const s = text[i];
    if (!s) return value;
    if (!keepText && !isCode(s)) {
      if (/^-?\d(\.\d+E[+-]?|E-)\d+$/i.test(s)) return Number(s); // 1E5 can be a code, so it stays text
      const [, open, sign, core, percent, close] = /^(\()?(-?)\$?(-?[\d.,]+)(%)?(\))?$/.exec(s) || [];
      if (core && !open === !close && plain.test(core) && !(sign && core[0] === '-')) {
        const size = decimal ? core.split(group).join('').replace(decimal, '.') : core;
        if (size.split('.')[0].replace('-', '').length <= 15) {
          const n = Number(size) * (sign || open ? -1 : 1);
          return percent ? Number((n / 100).toPrecision(15)) : n || 0;
        }
      }
    }
    if (s === 'TRUE' || s === 'FALSE') return s === 'TRUE';
    if (withDates && /^(19|20)\d{2}-\d{2}-\d{2}$/.test(s)) {
      const day = new Date(s + 'T00:00:00Z');
      if (!isNaN(day) && day.toISOString().slice(0, 10) === s) return day;
    }
    return value;
  });
}

function typeCsvRows(rows, delimiter, withDates) {
  const width = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const typed = rows.map(r => Array.from(r));
  for (let c = 0; c < width; c++) {
    const column = typeCsvColumn(rows.map(r => r[c]), delimiter, withDates);
    typed.forEach((r, i) => { if (c < r.length) r[c] = column[i]; });
  }
  return typed;
}

function typeCsvSheet(XLSX, sheet, delimiter) {
  if (!sheet || !sheet['!ref']) return;
  const range = XLSX.utils.decode_range(sheet['!ref']);
  for (let c = range.s.c; c <= range.e.c; c++) {
    const addrs = [];
    for (let r = range.s.r; r <= range.e.r; r++) addrs.push(XLSX.utils.encode_cell({ r, c }));
    typeCsvColumn(addrs.map(a => sheet[a] && sheet[a].v), delimiter, false).forEach((v, i) => {
      // w keeps the text as written: JSON uses it for the heading names ("10%", "2.50").
      const w = sheet[addrs[i]] && sheet[addrs[i]].v;
      if (typeof v === 'number') sheet[addrs[i]] = { t: 'n', v, w };
      else if (typeof v === 'boolean') sheet[addrs[i]] = { t: 'b', v, w };
    });
  }
}

// CSV text of a sheet. SheetJS follows Excel's General format, which cuts 4006381333931 to 4.00638E+12.
// Numbers in a General cell are written in full; cells with a chosen format keep it.
function sheetToCsvText(XLSX, sheet, options, fullDecimals) {
  Object.keys(sheet).forEach((addr) => {
    const cell = sheet[addr];
    if (addr[0] === '!' || !cell || cell.t !== 'n' || (cell.z && cell.z !== 'General')) return;
    const size = Math.abs(cell.v);
    if (Number.isInteger(cell.v) ? size >= 1e11 && size < 1e21 : fullDecimals) cell.w = String(Number(cell.v.toPrecision(15)));
  });
  return XLSX.utils.sheet_to_csv(sheet, options);
}

function excelDatesToText(sheet) {
  Object.keys(sheet || {}).forEach((addr) => {
    const cell = sheet[addr];
    if (addr[0] === '!' || !cell || cell.t !== 'd' || !(cell.v instanceof Date) || isNaN(cell.v)) return;
    const text = excelDateText(cell.v);
    sheet[addr] = { t: 's', v: text, w: text };
  });
  return sheet;
}

// City search: exact name first, then names starting with the query, then other name matches,
// then country/zone matches ("Tokyo" used to list Okayama, Kanoya... before Tokyo itself).
function searchCities(data, q, limit) {
  const scored = [];
  const regions = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    // The data holds two-letter codes; visitors type the country's name.
    if (item.land === undefined) item.land = regions && /^[A-Z]{2}$/.test(item.country) ? regions.of(item.country).toLowerCase() : '';
    if (!item.tokens.includes(q) && !item.land.includes(q)) continue;
    const name = item.city.toLowerCase();
    // A whole country name lists its time-zone cities first (Tokyo, Berlin), then its other cities.
    const score = name === q ? 0 : item.land === q ? (item.iana.split('/').pop().replace(/_/g, ' ') === item.city ? 0.5 : 0.7)
      : name.startsWith(q) ? 1 : name.includes(q) ? 2 : 3;
    scored.push([score, name.length, item]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return scored.slice(0, limit).map(s => s[2]);
}

// Case Converter (page + deck). Returns the converted text and the message to show.
const CASE_LABELS = {
  upper: 'UPPERCASE', lower: 'lowercase', title: 'Title Case', sentence: 'Sentence case', camel: 'camelCase',
  pascal: 'PascalCase', snake: 'snake_case', kebab: 'kebab-case', constant: 'CONSTANT_CASE'
};
function convertCase(text, type) {
  if (type === 'dedupe') {
    const lines = text.split('\n');
    const unique = Array.from(new Set(lines));
    return { text: unique.join('\n'), message: `Removed ${lines.length - unique.length} duplicate line(s)` };
  }
  const cap = (w) => w.replace(/^./u, (c) => c.toUpperCase());
  // "getHTTPResponse v2" -> get, HTTP, Response, v2. Accents on Latin letters are dropped so the result works as a code name. In other scripts the
  // mark makes a different letter (Cyrillic "й" is not "и"), so it stays.
  const words = (line) => line.normalize('NFD').replace(/(?<=\p{Script=Latin})[\u0300-\u036f]+/gu, '').normalize('NFC').replace(/['’]/g, '')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).map((w) => w.toLowerCase());
  const join = {
    camel: (w) => w.map((x, i) => (i ? cap(x) : x)).join(''),
    pascal: (w) => w.map(cap).join(''),
    snake: (w) => w.join('_'),
    kebab: (w) => w.join('-'),
    constant: (w) => w.join('_').toUpperCase()
  };
  let out = text;
  if (type === 'upper') out = text.toUpperCase();
  else if (type === 'lower') out = text.toLowerCase();
  else if (type === 'title') out = text.replace(/[\p{L}\p{N}]\S*/gu, (w) => cap(w.toLowerCase()));
  else if (type === 'sentence') {
    out = text.toLowerCase()
      .replace(/(^|\n|[.!?…]["'”’)\]]*\s)([^\p{L}\p{N}\n]*)(\p{L})/gu, (m, end, gap, c, at, all) => (
        end[0] === '.' && /\.\p{L}$/u.test(all.slice(Math.max(0, at - 2), at)) ? m : end + gap + c.toUpperCase())) // not after "e.g."
      .replace(/(^|[^\p{L}\p{N}_.])i(?=$|[\s,;:!?)'’]|\.(?:\s|$))/gu, '$1I');
  } else if (join[type]) {
    // One name per line, so a list of headings becomes a list of names.
    out = text.split('\n').map((line) => line.match(/^\s*/)[0] + join[type](words(line))).join('\n');
  }
  return { text: out, message: `Converted to ${CASE_LABELS[type] || type}` };
}

// Click IDs and campaign tags from the big ad, email and social platforms. Only names that are
// tracking-only everywhere; generic names like "ref" or "source" are left alone so links keep working.
const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'ttclid', 'twclid', 'yclid',
  'li_fat_id', 'epik', 'igshid', 'igsh', 'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'hsctatracking',
  'mkt_tok', 'oly_anon_id', 'oly_enc_id', 'vero_id', 'wickedid', 'rb_clickid', 's_cid',
  'srsltid', 'ga_source', 'ga_medium', 'ga_campaign', '_ga', '_gl', '_bta_tid', '_bta_c',
  'trk', 'trkcampaign', 'sc_campaign', 'sc_channel', 'sc_content', 'sc_medium', 'sc_outcome',
  'sc_geo', 'sc_country', 'cmpid', 'icid', 'ncid', 'spm', 'scm', 'xtor', 'zanpid'
]);
// Removes tracking keys from one link found in pasted text. Everything else stays exactly as written,
// because re-encoding the query can break a signed link.
function cleanLink(raw) {
  // Sentence punctuation or a closing bracket right after a link is not part of it.
  const extraParen = (s) => s.endsWith(')') && s.split(')').length > s.split('(').length;
  let link = raw;
  while (/[.;:!?>]$/.test(link) || extraParen(link)) link = link.slice(0, -1);
  new URL(link); // throws when it is not a link
  const hash = link.indexOf('#') < 0 ? '' : link.slice(link.indexOf('#'));
  const rest = link.slice(0, link.length - hash.length);
  const q = rest.indexOf('?');
  if (q < 0) return link;
  const pairs = rest.slice(q + 1).split('&');
  const kept = pairs.filter(pair => {
    let key = pair.split('=')[0].replace(/\+/g, ' ');
    try { key = decodeURIComponent(key); } catch (e) {}
    return !isTrackingParam(key);
  });
  if (kept.length === pairs.length) return link;
  const query = kept.join('&');
  return rest.slice(0, q) + (query ? '?' + query : '') + hash;
}

function isTrackingParam(key) {
  const k = key.toLowerCase();
  return k.startsWith('utm_') || k.startsWith('pk_') || k.startsWith('mtm_') || TRACKING_PARAMS.has(k);
}

// JSON.parse rounds numbers past 2^53 (post IDs, 20-digit decimals). They are parked as marker
// strings during parse/stringify and put back as the original digits afterwards.
function formatJsonKeepingBigNumbers(text, minify) {
  JSON.parse(text); // rejects invalid JSON before any number is swapped for a string
  const big = [];
  const guarded = text.replace(/"[^"\\]*(?:\\.[^"\\]*)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (tok) => {
    if (tok[0] === '"' || String(Number(tok)) === tok || (Number.isFinite(Number(tok)) && tok.replace(/[-.]|[eE].*$/g, '').length < 16)) return tok;
    big.push(tok);
    return `"__tabkit_big_${big.length - 1}__"`;
  });
  const obj = JSON.parse(guarded);
  const out = minify ? JSON.stringify(obj) : JSON.stringify(obj, null, 2);
  return big.length ? out.replace(/"__tabkit_big_(\d+)__"/g, (_, i) => big[Number(i)]) : out;
}

// First-party cookieless visit statistics, shared by the 5 sites.
/* PULSE:START generated, do not edit here (traffic-worker/client/pulse.js) */
/* Pulse collector. Source: traffic-worker/client/pulse.js. Edit it there, then run `node scripts/sync-client.mjs`. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__pulseLoaded) return;
  window.__pulseLoaded = 1;
  // Site code can always call window.__pulse, also when counting is off.
  window.__pulse = function () {};
  try {
    var w = window, d = document, n = navigator, l = location;
    var OFF_KEY = 'pulse_off';
    var HUB = 'https://traffic.brutosab.workers.dev';

    function isOff() { try { return w.localStorage.getItem(OFF_KEY) === '1'; } catch (_) { return false; } }
    function notice(text) {
      var show = function () {
        var el = d.createElement('div');
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483647;padding:14px 16px;border-radius:10px;background:#111827;color:#fff;font:600 15px/1.4 system-ui,sans-serif;text-align:center';
        el.textContent = text;
        d.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 8000);
      };
      if (d.body) show(); else d.addEventListener('DOMContentLoaded', show);
    }
    // ?pulse=off stops counting this browser on this site, ?pulse=on starts it again.
    var sw = (/[?&]pulse=(off|on)(?:&|$)/.exec(l.search) || [])[1];
    if (sw && d.prerendering) { d.addEventListener('prerenderingchange', function () { l.reload(); }); return; }
    if (sw) {
      var saved = false;
      try {
        if (sw === 'off') w.localStorage.setItem(OFF_KEY, '1'); else w.localStorage.removeItem(OFF_KEY);
        saved = isOff() === (sw === 'off');
      } catch (_) {}
      if (saved && /[?&]pulse_next=1(?:&|$)/.test(l.search)) {
        l.replace(HUB + '/skip?mode=' + sw + '&ok=' + encodeURIComponent(l.hostname));
        return;
      }
      var ar = (d.documentElement.lang || '').slice(0, 2).toLowerCase() === 'ar';
      notice(!saved ? (ar ? 'هذا المتصفح يمنع حفظ الإعدادات، لذلك ما زالت زياراته تُحتسب.' : 'This browser blocks saved settings, so its visits are still counted.') : sw === 'off' ? (ar ? 'لم تعد زيارات هذا المتصفح تُحتسب في هذا الموقع.' : 'Visits from this browser are no longer counted on this site.') : (ar ? 'عادت زيارات هذا المتصفح تُحتسب في هذا الموقع.' : 'Visits from this browser are counted again on this site.'));
    }
    if (isOff()) return;

    if (n.webdriver) return;
    var ua = n.userAgent || '';
    if (/bot|crawl|spider|headless|phantom|slurp|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|curl|wget|python/i.test(ua)) return;
    var site = l.hostname.replace(/^www\./i, '').toLowerCase();
    if (!site || site === 'localhost' || site === '127.0.0.1' || /\.pages\.dev$/i.test(site)) return;

    var REFS = {
      'chat.openai.com': 'chatgpt.com', 'l.instagram.com': 'instagram.com', 'lm.facebook.com': 'facebook.com',
      'm.facebook.com': 'facebook.com', 'l.facebook.com': 'facebook.com', 't.co': 'x.com', 'out.reddit.com': 'reddit.com'
    };
    function normRef() {
      try {
        if (!d.referrer) return '';
        var h = new URL(d.referrer).hostname.replace(/^www\./i, '').toLowerCase();
        if (!h || h === site) return '';
        return (REFS[h] || h).slice(0, 64);
      } catch (_) { return ''; }
    }
    function getUtm() {
      try {
        var sp = new URLSearchParams(l.search);
        return (sp.get('utm_source') || sp.get('ref') || '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32).toLowerCase();
      } catch (_) { return ''; }
    }
    function getLang() {
      var raw = (d.documentElement && d.documentElement.lang) || n.language || 'en';
      return String(raw).split('-')[0].toLowerCase().replace(/[^a-z]/g, '').slice(0, 8) || 'en';
    }
    function getDevice() {
      var vw = w.innerWidth || (d.documentElement && d.documentElement.clientWidth) || 1024;
      return vw < 768 ? 'm' : (vw < 1024 ? 't' : 'd');
    }
    // Map addresses hold coordinates: only "/map/" is ever sent.
    function cleanPath() {
      var p = String(l.pathname || '/').replace(/\/{2,}/g, '/');
      return /^\/map(\/|$)/.test(p) ? '/map/' : p.slice(0, 120) || '/';
    }
    function cleanProp(v) {
      if (v == null) return '';
      return String(v)
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
        .replace(/\+?\d[\d\s\-()]{6,}\d/g, '[num]')
        .trim().slice(0, 64);
    }
    function send(payload) {
      try {
        payload.s = site;
        payload.cv = 2;
        var body = JSON.stringify(payload);
        if (n.sendBeacon && n.sendBeacon(HUB + '/p', new Blob([body], { type: 'text/plain' }))) return;
        if (w.fetch) w.fetch(HUB + '/p', { method: 'POST', body: body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(function () {});
      } catch (_) {}
    }

    var activePath = cleanPath();
    var pvSent = false, engSent = false, visibleSince = 0, accMs = 0, sentMs = 0, engTimer = null, errCount = 0, convSent = {};
    var vitalsSent = false, lcpVal = 0, lcpOpen = d.visibilityState === 'visible' || !!d.prerendering;
    // Safari and Firefox cannot measure layout shift: send nothing, not a perfect 0.
    var clsOk = false;
    try { clsOk = PerformanceObserver.supportedEntryTypes.indexOf('layout-shift') > -1; } catch (_) {}
    var clsVal = 0, clsWin = 0, clsFirst = 0, clsLast = 0, inter = {};

    function currentActiveMs() { return accMs + (visibleSince ? Date.now() - visibleSince : 0); }
    function fireEng() {
      if (engSent || !pvSent) return;
      engSent = true;
      if (engTimer) { clearTimeout(engTimer); engTimer = null; }
      send({ e: 'eng', p: activePath });
    }
    function scheduleEng() {
      if (engSent || engTimer || !pvSent) return;
      var rem = 5000 - currentActiveMs();
      if (rem <= 0) { fireEng(); return; }
      engTimer = setTimeout(function () { engTimer = null; if (d.visibilityState === 'visible') fireEng(); }, rem);
    }

    function activationStart() {
      try { return w.performance.getEntriesByType('navigation')[0].activationStart || 0; } catch (_) { return 0; }
    }
    function navType() {
      try { return w.performance.getEntriesByType('navigation')[0].type || ''; } catch (_) { return ''; }
    }
    function observe(type, fn, extra) {
      try {
        var o = { type: type, buffered: true };
        for (var k in extra || {}) o[k] = extra[k];
        new PerformanceObserver(function (list) { list.getEntries().forEach(fn); }).observe(o);
      } catch (_) {}
    }
    function initVitals() {
      if (typeof PerformanceObserver === 'undefined') return;
      // Time from when the visitor opened the page, not from a background prerender.
      observe('largest-contentful-paint', function (e) {
        if (lcpOpen) lcpVal = Math.min(60000, Math.max(1, Math.round(e.startTime - activationStart())));
      });
      // Worst burst of shifts: gaps under 1 s, at most 5 s long (Google's definition).
      observe('layout-shift', function (e) {
        if (e.hadRecentInput) return;
        if (clsWin && e.startTime - clsLast < 1000 && e.startTime - clsFirst < 5000) clsWin += e.value;
        else { clsWin = e.value; clsFirst = e.startTime; }
        clsLast = e.startTime;
        if (clsWin > clsVal) clsVal = clsWin;
      });
      var onInter = function (e) {
        if (!e.interactionId) return;
        if (!(inter[e.interactionId] >= e.duration)) inter[e.interactionId] = e.duration;
      };
      observe('event', onInter, { durationThreshold: 40 });
      observe('first-input', onInter);
    }
    // Slowest interaction, skipping one per 50 interactions (Google's definition).
    function inpNow() {
      var v = Object.keys(inter).map(function (k) { return inter[k]; }).sort(function (a, b) { return b - a; });
      if (!v.length) return 0;
      var total = (w.performance && w.performance.interactionCount) || v.length;
      return Math.min(10000, Math.max(1, Math.round(v[Math.min(v.length - 1, Math.floor(total / 50))])));
    }

    function flushDur(isFinal) {
      if (!pvSent) return;
      if (visibleSince) {
        accMs += Date.now() - visibleSince;
        visibleSince = d.visibilityState === 'visible' ? Date.now() : 0;
      }
      var delta = Math.min(1800000, accMs) - sentMs, payload = null;
      if (delta >= 500) { sentMs += delta; payload = { e: 'dur', p: activePath, v: Math.round(delta) }; }
      var inp = inpNow();
      if (!vitalsSent && (isFinal || sentMs >= 1000) && (lcpVal > 0 || clsVal > 0 || inp > 0)) {
        vitalsSent = true;
        payload = payload || { e: 'vitals', p: activePath };
        if (lcpVal > 0) payload.lcp = lcpVal;
        if (clsOk) payload.cls = Math.round(clsVal * 1000) / 1000;
        if (inp > 0) payload.inp = inp;
      }
      if (payload) send(payload);
    }

    // Also runs when the browser restores the page from its back/forward cache (see pageshow in boot).
    function startPageView(isInitial) {
      if (engTimer) { clearTimeout(engTimer); engTimer = null; }
      activePath = cleanPath();
      pvSent = true;
      engSent = false;
      convSent = {};
      accMs = 0;
      sentMs = 0;
      visibleSince = d.visibilityState === 'visible' ? Date.now() : 0;
      // A reload or a Back/Forward is a page view, not a new visit.
      var nt = isInitial ? navType() : '';
      var fresh = isInitial && nt !== 'reload' && nt !== 'back_forward';
      var ref = fresh ? normRef() : '';
      send({ e: 'pv', p: activePath, r: ref, u: fresh ? getUtm() : '', l: getLang(), d: getDevice(), ent: fresh && (!d.referrer || ref !== '') ? 1 : 0 });
      scheduleEng();
    }
    function onRoute() {
      var next = cleanPath();
      // Moving the map or opening a station changes the address, not the page.
      if (next === activePath || next === '/map/') return;
      flushDur(false);
      startPageView(false);
    }

    function boot() {
      initVitals();
      startPageView(true);
      d.addEventListener('visibilitychange', function () {
        if (d.visibilityState === 'visible') { visibleSince = Date.now(); scheduleEng(); }
        else { if (engTimer) { clearTimeout(engTimer); engTimer = null; } flushDur(false); lcpOpen = false; }
      });
      w.addEventListener('pagehide', function () { flushDur(true); });
      w.addEventListener('pageshow', function (ev) {
        if (ev && ev.persisted && pvSent && d.visibilityState === 'visible') startPageView(false);
      });
      var onInteract = function () { if (pvSent && !engSent && currentActiveMs() >= 1200) fireEng(); };
      d.addEventListener('pointerdown', onInteract, { passive: true });
      d.addEventListener('keydown', onInteract, { passive: true });
      w.addEventListener('scroll', function () {
        if (!pvSent || engSent) return;
        var docH = Math.max(d.documentElement.scrollHeight || 0, d.body ? d.body.scrollHeight : 0) - (w.innerHeight || 0);
        if (docH > 0 && (w.scrollY / docH) >= 0.35 && currentActiveMs() >= 1000) fireEng();
      }, { passive: true });
      d.addEventListener('click', function (ev) {
        var el = ev.target && ev.target.closest ? ev.target.closest('[data-pulse]') : null;
        if (!el) return;
        var spec = el.getAttribute('data-pulse') || '', idx = spec.indexOf(':');
        var conv = el.hasAttribute('data-pulse-conv') && el.getAttribute('data-pulse-conv') !== '0';
        w.__pulse(idx > -1 ? spec.slice(0, idx) : spec, idx > -1 ? spec.slice(idx + 1) : '', 1, conv);
      }, { passive: true });

      var origPush = history.pushState;
      if (origPush) {
        history.pushState = function () {
          var res = origPush.apply(this, arguments);
          onRoute();
          return res;
        };
      }
      w.addEventListener('popstate', onRoute);

      // Privacy: send only the error type (never the message, which can quote user input).
      function errType(o, fallback) {
        var nm = o && typeof o === 'object' && typeof o.name === 'string' ? o.name : '';
        return /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(nm) ? nm : fallback;
      }
      w.addEventListener('error', function (ev) {
        if (errCount >= 2 || !ev || !ev.message || ev.message === 'Script error.') return;
        errCount++;
        send({ e: 'err', p: activePath, pr: errType(ev.error, 'Error') + (ev.lineno ? ':' + (ev.lineno | 0) : '') });
      });
      w.addEventListener('unhandledrejection', function (ev) {
        if (errCount >= 2) return;
        errCount++;
        send({ e: 'err', p: activePath, pr: errType(ev && ev.reason, 'Rejection') });
      });
    }

    w.__pulse = function (evName, prop, val, isConv) {
      try {
        var name = String(evName || '').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32);
        if (!name) return;
        var payload = { e: name, p: activePath, pr: cleanProp(prop) };
        if (typeof val === 'number' && isFinite(val)) payload.v = val;
        // At most one conversion per action and page view; every use is still counted as an action.
        if (isConv && !convSent[name]) { convSent[name] = 1; payload.c = 1; }
        send(payload);
        if (pvSent && !engSent) fireEng();
      } catch (_) {}
    };

    var whenVisible = function () {
      if (d.visibilityState === 'visible') { boot(); return; }
      var onVis = function () {
        if (d.visibilityState !== 'visible') return;
        d.removeEventListener('visibilitychange', onVis);
        boot();
      };
      d.addEventListener('visibilitychange', onVis);
    };
    if (d.prerendering) d.addEventListener('prerenderingchange', whenVisible, { once: true });
    else whenVisible();
  } catch (_) {}
})();
/* PULSE:END */

// Counts tool use by button (the tool name only, never files or text).
document.addEventListener('click', (ev) => {
  const el = ev.target && ev.target.closest ? ev.target.closest('button, a[download]') : null;
  if (!el || !window.__pulse) return;
  const card = el.closest('[id^="card_"]');
  const slug = card ? card.id.slice(5) : location.pathname.replace(/^\//, '').replace(/\.html$/, '') || 'home';
  if (el.tagName === 'A') { window.__pulse('tool_export', 'dl:' + slug, 1, true); return; }
  const id = (el.id || '').toLowerCase();
  const label = id + ' ' + (el.textContent || '').trim().toLowerCase();
  if (!label.trim() || /clear|reset|close|theme|menu|toggle|pin|cancel/i.test(label)) return;
  if (/download|export|save/i.test(label)) window.__pulse('tool_export', slug, 1, true);
  else if (/btn(merge|split|convert|format|minify|compress|generate|calc|parse|extract|encrypt|decrypt|rotate|watermark|hash|sign|stamp|test|diff|clean|dedup|transpose|opt)/i.test(id) || el.className.indexOf('bg-workspace-accent') !== -1) window.__pulse('tool_run', slug, 1, true);
}, { passive: true });

// work-hours:start  Sums for the three work hours calculators. Whole minutes until the last step.
// Rules: federal, 29 CFR 778 (over 40 h a workweek). California, Labor Code 510.
function parseShiftClock(text) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(text || '').trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

// One day. A finish earlier than the start means the shift ended the next day.
function shiftMinutes(start, finish, breakText) {
  const breakTyped = String(breakText ?? '').trim() !== '';
  if (!start && !finish) return breakTyped && Number(breakText) !== 0 ? { minutes: 0, error: 'Add the times, or clear the break' } : { minutes: 0, empty: true };
  const a = parseShiftClock(start), b = parseShiftClock(finish);
  if (a === null) return { minutes: 0, error: 'Add a start time' };
  if (b === null) return { minutes: 0, error: 'Add a finish time' };
  if (a === b) return { minutes: 0, error: 'Start and finish are the same' };
  const rest = breakTyped ? Number(breakText) : 0;
  if (!Number.isFinite(rest) || rest < 0) return { minutes: 0, error: 'Check the break' };
  const span = b > a ? b - a : b + 1440 - a;
  if (rest >= span) return { minutes: 0, error: 'The break is longer than the shift' };
  // Still counted: a long shift is possible, but AM typed for PM looks the same
  const check = span > 960 ? 'Over 16 hours. Check AM and PM' : rest > 0 && rest < 5 ? 'Breaks are in minutes' : '';
  return { minutes: span - Math.round(rest), overnight: b < a, check };
}

// "7:30", "7.5" or "7,5" hours -> minutes. null when it is not a length of time.
function hoursToMinutes(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (t === '') return 0;
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(t);
  if (clock) return +clock[1] * 60 + +clock[2];
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * 60) : null;
}

// days: minutes for each day of one workweek, in order. rule: 'none', 'federal' or 'california'.
function splitWeekMinutes(days, rule) {
  const total = days.reduce((sum, d) => sum + d, 0);
  if (rule === 'none') return { total, regular: total, overtime: 0, double: 0 };
  if (rule === 'federal') return { total, regular: Math.min(total, 2400), overtime: Math.max(total - 2400, 0), double: 0 };
  const everyDay = days.length === 7 && days.every((d) => d > 0);
  let regular = 0, overtime = 0, double = 0;
  days.forEach((d, i) => {
    if (everyDay && i === 6) { overtime += Math.min(d, 480); double += Math.max(d - 480, 0); return; }
    regular += Math.min(d, 480);
    overtime += Math.min(Math.max(d - 480, 0), 240);
    double += Math.max(d - 720, 0);
  });
  // Only hours not already paid as daily overtime count towards the 40.
  const extra = Math.max(regular - 2400, 0);
  return { total, regular: regular - extra, overtime: overtime + extra, double };
}

function roundMoney(n) { return Math.round((n + Number.EPSILON) * 100 + 1e-7) / 100; }

function splitPay(split, rate) {
  const regular = roundMoney(split.regular * rate / 60);
  const overtime = roundMoney(split.overtime * rate * 1.5 / 60);
  const double = roundMoney(split.double * rate * 2 / 60);
  return { regular, overtime, double, total: roundMoney(regular + overtime + double) };
}

// jobs: [{ minutes, rate }] worked in one workweek. The regular rate is the weighted average (29 CFR 778.115);
// hours over 40 were already paid once at their own rate, so they earn the other half of it.
function blendedOvertime(jobs) {
  const total = jobs.reduce((sum, j) => sum + j.minutes, 0);
  const straight = jobs.reduce((sum, j) => sum + j.minutes * j.rate / 60, 0);
  const regularRate = total ? straight / (total / 60) : 0;
  const overtime = Math.max(total - 2400, 0);
  const premium = roundMoney(overtime / 60 * regularRate / 2);
  return { total, overtime, regularRate, straight: roundMoney(straight), premium, pay: roundMoney(roundMoney(straight) + premium) };
}

function clockHours(minutes) { return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0'); }
// "17:30" -> "5:30 PM"
function clockTime(text) {
  const t = parseShiftClock(text);
  return t === null ? '' : (Math.floor(t / 60) % 12 || 12) + ':' + String(t % 60).padStart(2, '0') + (t < 720 ? ' AM' : ' PM');
}
function decimalHours(minutes) { return (minutes / 60).toFixed(2); }
function usd(n) { return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' }); }

// Cells of the Excel timesheet. Hours, overtime and pay are formulas, so a corrected time updates them.
// days: [{ date: [y, m, d], start, finish, rest, minutes, empty }]; weeks: splitWeekMinutes results, with pay when there is a rate.
function timesheetCells({ days, weeks, rule, rate, note }) {
  const ca = rule === 'california', pay = Boolean(weeks[0].pay);
  const f = (formula, v, z = '0.00') => ({ t: 'n', f: formula, v, z });
  const time = (text) => text ? { t: 'n', v: parseShiftClock(text) / 1440, z: 'h:mm AM/PM' } : '';
  const cells = [['Day', 'Start', 'Finish', 'Unpaid break (min)', 'Hours', ...(ca ? ['Regular', 'Overtime', 'Double time'] : [])]];
  days.forEach((d, i) => {
    const r = i + 2, first = r - i % 7, h = d.minutes / 60;
    const hours = `IF(COUNT(B${r}:C${r})<2,"",ROUND(MOD(C${r}-B${r},1)*1440-N(D${r}),0)/60)`;
    const row = [
      { t: 'n', v: Date.UTC(...[d.date[0], d.date[1] - 1, d.date[2]]) / 86400000 + 25569, z: 'ddd, mmm d, yyyy' },
      time(d.start), time(d.finish), d.empty ? '' : Math.round(Number(d.rest) || 0),
      d.empty ? { t: 's', f: hours, v: '' } : f(hours, h)
    ];
    if (ca) {
      // The seventh day has its own rates only when all seven days were worked
      const seventh = i % 7 === 6, all = seventh && days.slice(i - 6, i + 1).every((x) => x.minutes > 0);
      const pick = (yes, no) => seventh ? `IF(COUNTIF(E${first}:E${r},">0")=7,${yes},${no})` : no;
      const n = `N(E${r})`;
      row.push(
        f(pick('0', `MIN(${n},8)`), all ? 0 : Math.min(h, 8)),
        f(pick(`MIN(${n},8)`, `MIN(MAX(${n}-8,0),4)`), all ? Math.min(h, 8) : Math.min(Math.max(h - 8, 0), 4)),
        f(pick(`MAX(${n}-8,0)`, `MAX(${n}-12,0)`), Math.max(h - (all ? 8 : 12), 0)));
    }
    cells.push(row);
  });
  cells.push([]);
  if (pay) cells.push(['Hourly pay ($)', { t: 'n', v: rate, z: '0.00##' }]);
  const rateCell = 'B' + cells.length;
  cells.push(['', 'Total hours', 'Regular', 'Overtime', ...(ca ? ['Double time'] : []), ...(pay ? ['Gross pay ($)'] : [])]);
  const top = cells.length + 1;
  weeks.forEach((w, i) => {
    const r = cells.length + 1, a = i * 7 + 2, b = a + 6;
    const row = ['Week ' + (i + 1), f(`SUM(E${a}:E${b})`, w.total / 60)];
    if (ca) row.push(f(`MIN(SUM(F${a}:F${b}),40)`, w.regular / 60), f(`SUM(G${a}:G${b})+MAX(SUM(F${a}:F${b})-40,0)`, w.overtime / 60), f(`SUM(H${a}:H${b})`, w.double / 60));
    else if (rule === 'federal') row.push(f(`MIN(B${r},40)`, w.regular / 60), f(`MAX(B${r}-40,0)`, w.overtime / 60));
    else row.push(f(`B${r}`, w.regular / 60), { t: 'n', v: 0, z: '0.00' });
    // Back to whole minutes first: fractions of an hour can lose a cent
    const part = (col, times) => `ROUND(ROUND(${col}${r}*60,0)*${rateCell}*${times}/60,2)`;
    if (pay) row.push(f(part('C', 1) + '+' + part('D', 1.5) + (ca ? '+' + part('E', 2) : ''), w.pay.total));
    cells.push(row);
  });
  if (weeks.length > 1) {
    const last = cells.length;
    cells.push(['Total', ...cells[last - 1].slice(1).map((_, c) => {
      const col = 'BCDEF'[c];
      return f(`SUM(${col}${top}:${col}${last})`, cells.slice(top - 1, last).reduce((n, row) => n + row[c + 1].v, 0));
    })]);
  }
  if (note) cells.push([], [note]);
  return cells;
}

// A timesheet saved by an earlier visit, or null when it is missing or not in the expected form.
function readSavedTimesheet(text) {
  let s;
  try { s = JSON.parse(text); } catch (e) { return null; }
  if (!s || !Array.isArray(s.rows) || s.rows.length !== 14) return null;
  const clock = (v) => typeof v === 'string' && parseShiftClock(v) !== null ? v : '';
  const number = (v) => typeof v === 'string' && v !== '' && Number(v) >= 0 && Number.isFinite(Number(v)) ? v : '';
  return {
    weeks: s.weeks === '1' ? '1' : '2',
    first: /^\d{4}-\d{2}-\d{2}$/.test(s.first) ? s.first : '',
    rule: ['federal', 'california', 'none'].includes(s.rule) ? s.rule : 'federal',
    rate: number(s.rate),
    rows: s.rows.map((r) => ({ start: clock(r?.start), finish: clock(r?.finish), rest: number(r?.rest) }))
  };
}
// work-hours:end

// Shared self-hosted pdf.js 4.x loader (T1)
window.ensurePdfJs = window.ensurePdfJs || async function ensurePdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  const mod = await import('/vendor/pdfjs/pdf.min.mjs');
  const lib = mod.default || mod;
  if (lib.GlobalWorkerOptions) {
    lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
  }
  window.pdfjsLib = lib;
  return lib;
};

// Offline use after one visit
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  // The first visit loads before the worker takes control, so the worker never sees those requests.
  // Send it the list, so this tool opens offline after one visit. The second pass picks up late files.
  const cacheThisPage = () => {
    const files = performance.getEntriesByType('resource').filter((e) => e.initiatorType !== 'beacon').map((e) => e.name);
    navigator.serviceWorker.controller?.postMessage({ type: 'cache-page', urls: [location.origin + location.pathname, ...files] });
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    cacheThisPage();
    setTimeout(cacheThisPage, 5000);
  });
}

// QR codes (vendor/qrcode-generator). UTF-8 bytes, level H, 4-module white border,
// and whole pixels per module (at least 4), so long text stays readable.
function drawQrCode(text, minSize, dark) {
  qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));
  // Level H holds 1273 bytes. Longer text would be encoded 40 times before the library gave up.
  if (new TextEncoder().encode(text).length > 1273) throw new Error('too long for a QR code');
  const qr = qrcode(0, 'H');
  qr.addData(text, 'Byte');
  qr.make(); // throws when the text does not fit the largest code
  const modules = qr.getModuleCount();
  const cell = Math.max(4, Math.ceil(minSize / (modules + 8)));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = (modules + 8) * cell;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = dark;
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
    }
  }
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Generated QR code');
  canvas.style.display = 'block';
  canvas.style.maxWidth = '100%';
  canvas.style.height = 'auto';
  return canvas;
}
