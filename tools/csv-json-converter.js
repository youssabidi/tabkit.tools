// Tool: csv-json-converter (Bi-directional CSV & JSON Data Converter)
// RFC 4180: quoted fields may hold the delimiter, newlines and "" escaped quotes.
function parseCsvRows(text, delimiter) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field.trim() === '') { field = ''; inQuotes = true; }
    else if (c === delimiter) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  row.push(field); rows.push(row);
  return rows;
}

// Delimiter = the one found most often in the first line, outside quotes.
function detectCsvDelimiter(text) {
  const firstLine = (text.match(/^[^\r\n]*/) || [''])[0].replace(/"[^"]*"/g, '');
  let best = ',', bestCount = 0;
  for (const d of [',', '\t', ';', '|']) {
    const n = firstLine.split(d).length - 1;
    if (n > bestCount) { best = d; bestCount = n; }
  }
  return best;
}

// Numbers only when they read back the same, so zip codes (00123), long IDs and "1e5" stay text.
function csvCellValue(raw) {
  const v = raw.trim();
  if (v === '') return '';
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v)) return Number(v);
  const low = v.toLowerCase();
  if (low === 'true') return true;
  if (low === 'false') return false;
  return v;
}

// One column for every key found in any object. Lists and objects are written as JSON in one cell.
function jsonRowsToCsv(arr) {
  const isObject = (r) => r !== null && typeof r === 'object' && !Array.isArray(r);
  const rows = arr.map(r => isObject(r) ? r : { value: r });
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const cell = (raw) => {
    if (raw === null || raw === undefined) return '';
    const plain = typeof raw === 'object' ? JSON.stringify(raw) : raw;
    // A plain signed number such as -5 cannot run as a formula, so it keeps its own spelling.
    const v = String(typeof sanitizeSpreadsheetCell === 'function' && !/^[+-]?\d+(\.\d+)?$/.test(plain) && !isLongNumberText(plain) ? sanitizeSpreadsheetCell(plain) : plain);
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return [keys.map(cell).join(','), ...rows.map(r => keys.map(k => cell(Object.prototype.hasOwnProperty.call(r, k) ? r[k] : '')).join(','))].join('\n');
}

function convertCsvToJsonTool(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  const output = document.getElementById(`${toolId}_output`);
  if (!input || !output) return;
  output.value = '';
  const fail = (message) => { if (typeof showToast !== 'undefined') showToast(message, 'error'); };
  if (!input.value.trim()) return fail('Paste CSV or JSON first.');

  try {
    const raw = input.value.trim();
    // Check if input is JSON
    if (raw.startsWith('[') || raw.startsWith('{')) {
      const parsed = parseJsonKeepingLongNumbers(raw);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      if (arr.length === 0) return fail('The JSON array is empty.');

      output.value = jsonRowsToCsv(arr);
      if (typeof showToast !== 'undefined') showToast('Converted JSON to CSV!');
      return;
    }

    // CSV to JSON
    // A tab at the start is an empty first heading, so only blank lines and spaces are cut there.
    const csv = input.value.replace(/^[ \uFEFF\r\n]+/, '').trimEnd();
    const delimiter = detectCsvDelimiter(csv);
    const rows = parseCsvRows(csv, delimiter).filter(r => r.some(c => c.trim() !== ''));
    if (rows.length < 2) return fail('Please enter at least header + 1 row');

    // Every cell gets its own field: repeated names are numbered, unnamed columns are called column_N.
    const width = rows.reduce((max, r) => {
      let last = r.length;
      while (last > max && r[last - 1].trim() === '') last--;
      return Math.max(max, last);
    }, rows[0].length);
    const used = new Set();
    const headers = Array.from({ length: width }, (_, idx) => {
      const name = (rows[0][idx] || '').trim();
      // An unnamed column with nothing in it is only a trailing delimiter.
      if (!name && rows.slice(1).every(r => (r[idx] || '').trim() === '')) return null;
      const base = name || `column_${idx + 1}`;
      let key = base;
      for (let n = 1; used.has(key); n++) key = `${base}_${n}`;
      used.add(key);
      return key;
    });
    const result = [];
    for (let i = 1; i < rows.length; i++) {
      const parts = rows[i];
      const obj = {};
      headers.forEach((h, idx) => {
        if (h === null || h === '__proto__' || h === 'constructor' || h === 'prototype') return;
        obj[h] = csvCellValue(parts[idx] !== undefined ? parts[idx] : '');
      });
      result.push(obj);
    }

    output.value = JSON.stringify(result, null, 2);
    if (typeof showToast !== 'undefined') showToast(`Converted ${result.length} rows to JSON!`);
  } catch (e) {
    if (typeof showToast !== 'undefined') showToast('Conversion failed: ' + e.message, 'error');
  }
}

function chainCsvJsonTo(toolId, targetTool) {
  const output = document.getElementById(`${toolId}_output`);
  const input = document.getElementById(`${toolId}_input`);
  const payload = (output && output.value.trim()) ? output.value.trim() : (input ? input.value.trim() : '');
  if (!payload) {
    if (typeof showToast !== 'undefined') showToast('No data to send', 'error');
    return;
  }
  if (typeof sendToTool === 'function') {
    sendToTool(targetTool, payload);
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['csv-json-converter'] = Object.assign(window.TOOLS_REGISTRY['csv-json-converter'] || {}, {
  id: 'csv-json-converter',
  name: 'CSV ↔ JSON Converter',
  category: 'Spreadsheets',
  standaloneUrl: '/csv-json-converter',
  description: 'Convert CSV spreadsheets to JSON arrays or transform JSON objects back into CSV tables.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <div class="tk-split-editors grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-h-[170px]">
        <div class="tk-editor">
          <div class="tk-editor-head"><span>Input (CSV or JSON)</span></div>
          <textarea id="${toolId}_input" aria-label="CSV or JSON input" class="w-full h-full min-h-[150px] bg-workspace-bg border border-workspace-border rounded-lg p-2.5 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" placeholder="id,name,role&#10;1,Alex,Developer&#10;2,Sarah,Designer"></textarea>
        </div>
        <div class="tk-editor">
          <div class="tk-editor-head">
            <span>Output</span>
            <button type="button" onclick="copyOutputTool('${toolId}')">Copy Result</button>
          </div>
          <textarea id="${toolId}_output" aria-label="Converted output" readonly class="w-full h-full min-h-[150px] bg-workspace-surface/50 border border-workspace-border rounded-lg p-2.5 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:outline-none resize-none leading-relaxed select-text" placeholder="Resulting JSON or CSV output will appear here..."></textarea>
        </div>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <button type="button" onclick="convertCsvToJsonTool('${toolId}')" class="px-3 py-1 bg-workspace-accent text-black font-semibold rounded-lg hover:bg-workspace-accentHover transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Convert &harr;</button>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="chainCsvJsonTo('${toolId}', 'json-formatter')" title="Send result to JSON Formatter" class="tk-btn-secondary px-2 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-accent hover:text-workspace-accent text-workspace-muted rounded-lg text-xs font-mono transition">&rarr; JSON Formatter</button>
        </div>
      </div>
    </div>
  `,
  init: () => {}
});
