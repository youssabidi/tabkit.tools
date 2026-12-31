// Tool: json-to-excel (Client-Side JSON to Excel .xlsx Converter)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['json-to-excel'] = Object.assign(window.TOOLS_REGISTRY['json-to-excel'] || {}, {
  id: 'json-to-excel',
  name: 'JSON to Excel (.xlsx) Converter',
  category: 'Spreadsheets',
  standaloneUrl: '/json-to-excel',
  description: 'Convert JSON arrays or objects directly into Microsoft Excel (.xlsx) workbooks.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept=".json,.txt" class="hidden" aria-label="Choose a file" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your JSON file here</div>
          <p class="tk-drop-hint">Or paste a JSON array into the box below.</p>
        </div>
        <button type="button">Choose a file</button>
      </div>

      <!-- Settings -->
      <div class="tk-controls space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <div class="tk-field">
          <label for="${toolId}_sheetNameInput" class="text-workspace-muted block mb-0.5">Worksheet Name:</label>
          <input id="${toolId}_sheetNameInput" type="text" value="JSON_Export" class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs text-workspace-text focus:outline-none" aria-label="sheet Name Input" />
        </div>
        <div class="tk-field">
          <label for="${toolId}_headerStyleSelect" class="text-workspace-muted block mb-0.5">Columns:</label>
          <select id="${toolId}_headerStyleSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none">
            <option value="all" selected>All keys (from every object)</option>
            <option value="first">Only the keys of the first object</option>
          </select>
        </div>
      </div>

      <!-- JSON Input Area -->
      <div class="tk-editor flex-1 flex flex-col min-h-[140px] bg-workspace-bg border border-workspace-border rounded-xl p-2 font-mono">
        <div class="tk-editor-head flex items-center justify-between text-xs text-workspace-muted mb-1 pb-1 border-b border-workspace-border">
          <span id="${toolId}_stats">JSON Input (Array of Objects)</span>
          <button id="${toolId}_btnLoadSample" class="text-workspace-accent hover:underline">Load Sample</button>
        </div>
        <textarea id="${toolId}_input" aria-label="JSON input" placeholder="Paste JSON here...&#10;[&#10;  { &quot;id&quot;: 1, &quot;name&quot;: &quot;Alice&quot;, &quot;city&quot;: &quot;Doha&quot; },&#10;  { &quot;id&quot;: 2, &quot;name&quot;: &quot;Bob&quot;, &quot;city&quot;: &quot;London&quot; }&#10;]" class="w-full flex-1 bg-transparent text-workspace-text text-xs focus:outline-none resize-none font-mono"></textarea>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" role="status" class="text-workspace-muted text-xs">Enter JSON data</span>
        <button id="${toolId}_btnDownload" class="px-3 py-1.5 rounded-lg bg-workspace-accent text-workspace-bg font-semibold hover:brightness-110 transition shadow-sm">Convert & Download .xlsx</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const sheetNameInput = document.getElementById(`${toolId}_sheetNameInput`);
    const headerStyleSelect = document.getElementById(`${toolId}_headerStyleSelect`);
    const input = document.getElementById(`${toolId}_input`);
    const stats = document.getElementById(`${toolId}_stats`);
    const btnLoadSample = document.getElementById(`${toolId}_btnLoadSample`);
    const btnDownload = document.getElementById(`${toolId}_btnDownload`);
    const status = document.getElementById(`${toolId}_status`);

    let originalBaseName = 'json_export';

    function ensureXlsx() {
      return new Promise((resolve, reject) => {
        if (window.XLSX) return resolve(window.XLSX);
        const script = document.createElement('script');
        script.src = '/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('Failed to load SheetJS library.'));
        document.head.appendChild(script);
      });
    }

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('border-workspace-accent'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-workspace-accent');
      if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files.length) handleFile(e.target.files[0]);
    });

    function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['json', 'txt']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      fileName.textContent = file.name;
      originalBaseName = file.name.replace(/\.[^/.]+$/, "");
      const reader = new FileReader();
      reader.onload = (e) => {
        input.value = e.target.result;
        updateStats();
        status.textContent = 'JSON file loaded';
      };
      reader.readAsText(file);
    }

    function updateStats() {
      const raw = input.value.trim();
      if (!raw) {
        stats.textContent = 'JSON Input (Array of Objects)';
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        const records = findJsonRecords(parsed);
        if (Array.isArray(parsed) || records.length > 1 || records[0] !== parsed) {
          stats.textContent = `${records.length} JSON objects detected`;
        } else if (typeof parsed === 'object' && parsed !== null) {
          stats.textContent = `1 root object (${Object.keys(parsed).length} keys)`;
        }
      } catch (e) {
        stats.textContent = 'JSON syntax incomplete...';
      }
    }

    input.addEventListener('input', updateStats);

    btnLoadSample.addEventListener('click', () => {
      input.value = JSON.stringify([
        { "id": 101, "customer": "Global Trade Co", "country": "Qatar", "tier": "Gold", "revenue": 145000 },
        { "id": 102, "customer": "Doha Logistics", "country": "Qatar", "tier": "Platinum", "revenue": 290000 },
        { "id": 103, "customer": "Atlas Ventures", "country": "UAE", "tier": "Silver", "revenue": 82000 },
        { "id": 104, "customer": "Apex Health", "country": "UK", "tier": "Gold", "revenue": 160000 }
      ], null, 2);
      updateStats();
      status.textContent = 'Sample data loaded';
    });

    btnDownload.addEventListener('click', async () => {
      const raw = input.value.trim();
      if (!raw) {
        status.textContent = 'Paste JSON or choose a JSON file first';
        showToast('Paste JSON or choose a JSON file first.', 'error');
        return;
      }

      let parsed;
      try {
        parsed = parseJsonKeepingLongNumbers(raw);
      } catch (err) {
        status.textContent = 'This is not valid JSON: ' + err.message;
        showToast('This is not valid JSON: ' + err.message, 'error');
        return;
      }

      status.textContent = 'Converting to Excel...';
      try {
        const XLSX = await ensureXlsx();
        let records = findJsonRecords(parsed);

        // Flatten nested objects if present and sanitize cells
        records = records.map(item => {
          if (typeof item !== 'object' || item === null) return { value: isLongNumberText(item) ? item : sanitizeSpreadsheetCell(item) };
          const flat = {};
          for (let [k, v] of Object.entries(item)) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
            const strVal = (typeof v === 'object' && v !== null) ? JSON.stringify(v) : v;
            flat[k] = isLongNumberText(strVal) ? strVal : sanitizeSpreadsheetCell(strVal);
          }
          return flat;
        });

        if (headerStyleSelect.value === 'first' && records.length) {
          const keys = Object.keys(records[0]);
          records = records.map(r => Object.fromEntries(keys.map(k => [k, r[k] === undefined ? '' : r[k]])));
        }

        const ws = XLSX.utils.json_to_sheet(records);
        const wb = XLSX.utils.book_new();
        const sheetName = sheetNameInput.value.replace(/[:\\/?*[\]]/g, '_').trim().slice(0, 31).replace(/^'+|'+$/g, '') || 'JSON_Export';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);

        XLSX.writeFile(wb, `${originalBaseName}.xlsx`);
        status.textContent = 'Excel file generated successfully!';
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      }
    });
  }
});
