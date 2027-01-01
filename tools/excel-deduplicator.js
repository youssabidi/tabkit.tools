// Tool: excel-deduplicator (Spreadsheet Row Deduplicator & Cleaner)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['excel-deduplicator'] = Object.assign(window.TOOLS_REGISTRY['excel-deduplicator'] || {}, {
  id: 'excel-deduplicator',
  name: 'Spreadsheet Row Deduplicator',
  category: 'Spreadsheets',
  standaloneUrl: '/excel-deduplicator',
  description: 'Find and remove duplicate rows in Excel and CSV files, by one column or by the whole row.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept=".xlsx,.xls,.csv" class="hidden" aria-label="Choose a file" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your spreadsheet here</div>
          <p class="tk-drop-hint">Excel or CSV. Read on this device, never uploaded.</p>
        </div>
        <button type="button">Choose a file</button>
      </div>

      <!-- Controls & Filter Settings -->
      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <div class="grid grid-cols-2 gap-2 text-xs font-mono">
          <div>
            <label for="${toolId}_columnSelect" class="text-workspace-muted block mb-0.5">Deduplicate Based On:</label>
            <select id="${toolId}_columnSelect" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none disabled:opacity-50">
              <option value="__ALL__">All Columns (Exact Duplicate Rows)</option>
            </select>
          </div>
          <div class="flex flex-col justify-end space-y-1 text-xs font-mono">
            <label class="flex items-center gap-1.5 text-workspace-text cursor-pointer">
              <input type="checkbox" id="${toolId}_chkTrim" checked class="rounded text-workspace-accent focus:ring-0">
              <span>Trim Whitespace</span>
            </label>
            <label class="flex items-center gap-1.5 text-workspace-text cursor-pointer">
              <input type="checkbox" id="${toolId}_chkCase" class="rounded text-workspace-accent focus:ring-0">
              <span>Ignore Letter Case (A=a)</span>
            </label>
          </div>
        </div>
      </div>

      <!-- Stats Summary Banner -->
      <div id="${toolId}_statsBanner" class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-workspace-surface border border-workspace-border text-center font-mono">
        <div>
          <span class="text-xs text-workspace-muted block">Total rows</span>
          <span id="${toolId}_statOriginal" class="font-semibold text-sm text-workspace-text">0</span>
        </div>
        <div>
          <span class="text-xs text-red-400 block">Duplicates removed</span>
          <span id="${toolId}_statRemoved" class="font-semibold text-sm text-red-400">0</span>
        </div>
        <div>
          <span class="text-xs text-emerald-400 block">Clean rows</span>
          <span id="${toolId}_statClean" class="font-semibold text-sm text-emerald-400">0</span>
        </div>
      </div>

      <!-- Output Table Preview -->
      <div class="flex-1 flex flex-col min-h-[110px] bg-workspace-bg border border-workspace-border rounded-xl p-2 font-mono overflow-hidden">
        <div class="text-xs text-workspace-muted mb-1 pb-1 border-b border-workspace-border">
          Cleaned Data Sample (First 5 Rows)
        </div>
        <div id="${toolId}_previewTable" tabindex="0" role="region" aria-label="Preview table" class="flex-1 overflow-auto text-xs text-workspace-text">
          <p class="text-workspace-muted text-center py-4">No data loaded yet</p>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a file to clean</span>
        <div class="flex items-center gap-2">
          <button id="${toolId}_btnDownloadCsv" disabled class="px-2.5 py-1.5 rounded-lg border border-workspace-border text-workspace-text hover:bg-workspace-surface disabled:opacity-40 transition">Export CSV</button>
          <button id="${toolId}_btnDownloadXlsx" disabled class="px-3 py-1.5 rounded-lg bg-workspace-accent text-workspace-bg font-semibold hover:brightness-110 disabled:opacity-40 transition">Download .xlsx</button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const columnSelect = document.getElementById(`${toolId}_columnSelect`);
    const chkTrim = document.getElementById(`${toolId}_chkTrim`);
    const chkCase = document.getElementById(`${toolId}_chkCase`);
    const statOriginal = document.getElementById(`${toolId}_statOriginal`);
    const statRemoved = document.getElementById(`${toolId}_statRemoved`);
    const statClean = document.getElementById(`${toolId}_statClean`);
    const previewTable = document.getElementById(`${toolId}_previewTable`);
    const btnDownloadCsv = document.getElementById(`${toolId}_btnDownloadCsv`);
    const btnDownloadXlsx = document.getElementById(`${toolId}_btnDownloadXlsx`);
    const status = document.getElementById(`${toolId}_status`);

    let rawData = [];
    let headers = [];
    let cleanedData = [];
    let csvDelim = '';
    let originalBaseName = 'cleaned_spreadsheet';
    const idlePreview = previewTable.innerHTML;

    function ensureXlsx() {
      return new Promise((resolve, reject) => {
        if (window.XLSX) return resolve(window.XLSX);
        const script = document.createElement('script');
        script.src = '/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('Failed to load SheetJS.'));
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

    async function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['xlsx', 'xls', 'csv']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      status.textContent = 'Reading spreadsheet...';
      fileName.textContent = file.name;
      originalBaseName = file.name.replace(/\.[^/.]+$/, "");
      rawData = [];
      cleanedData = [];
      statOriginal.textContent = statRemoved.textContent = statClean.textContent = '0';
      previewTable.innerHTML = idlePreview;
      columnSelect.value = '__ALL__';
      columnSelect.disabled = true;
      btnDownloadCsv.disabled = true;
      btnDownloadXlsx.disabled = true;

      try {
        const XLSX = await ensureXlsx();
        const arrayBuffer = await file.arrayBuffer();
        const wb = readSpreadsheet(XLSX, arrayBuffer, file.name, { cellDates: true });
        csvDelim = wb.csvDelimiter || '';
        const firstSheetName = wb.SheetNames[0];
        const sheet = wb.Sheets[firstSheetName];

        const json2d = excelRows(sheet);
        if (!json2d || json2d.length === 0) throw new Error('File appears to be empty.');

        headers = json2d[0].map(h => excelCellText(h).trim());
        rawData = json2d.slice(1).filter(row => row.some(cell => cell !== undefined && cell !== null && cell !== ''));
        if (!rawData.length) throw new Error('No data rows below the header row.');

        columnSelect.innerHTML = '<option value="__ALL__">All Columns (Exact Duplicate Rows)</option>';
        headers.forEach((h, idx) => {
          const opt = document.createElement('option');
          opt.value = String(idx);
          opt.textContent = `Column ${idx + 1}: ${h || `[Col ${idx + 1}]`}`;
          columnSelect.appendChild(opt);
        });
        columnSelect.disabled = false;

        processDeduplication();
        status.textContent = 'Deduplication ready';
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      }
    }

    function processDeduplication() {
      if (!rawData || rawData.length === 0) return;

      const selectedCol = columnSelect.value;
      const doTrim = chkTrim.checked;
      const doIgnoreCase = chkCase.checked;

      const seenKeys = new Set();
      cleanedData = [];
      let removedCount = 0;

      rawData.forEach(row => {
        let key = '';
        if (selectedCol === '__ALL__') {
          key = row.map(val => normalizeVal(val, doTrim, doIgnoreCase)).join('|||');
        } else {
          const colIdx = parseInt(selectedCol, 10);
          key = normalizeVal(row[colIdx], doTrim, doIgnoreCase);
        }

        // An empty cell says nothing about who the row belongs to, so it never makes a row a duplicate.
        if (selectedCol !== '__ALL__' && key.trim() === '') {
          cleanedData.push(row);
        } else if (seenKeys.has(key)) {
          removedCount++;
        } else {
          seenKeys.add(key);
          cleanedData.push(row);
        }
      });

      statOriginal.textContent = rawData.length;
      statRemoved.textContent = removedCount;
      statClean.textContent = cleanedData.length;

      renderPreview();

      btnDownloadCsv.disabled = cleanedData.length === 0;
      btnDownloadXlsx.disabled = cleanedData.length === 0;
    }

    function normalizeVal(val, doTrim, doIgnoreCase) {
      let str = excelCellText(val);
      if (doTrim) str = str.trim();
      if (doIgnoreCase) str = str.toLowerCase();
      return str;
    }

    function renderPreview() {
      if (cleanedData.length === 0) {
        previewTable.innerHTML = '<p class="text-workspace-muted text-center py-4">No rows left</p>';
        return;
      }

      const sampleRows = cleanedData.slice(0, 5);
      let html = '<table class="w-full border-collapse border border-workspace-border text-left"><thead><tr class="bg-workspace-surface">';
      headers.forEach(h => {
        html += `<th class="p-1 border border-workspace-border text-workspace-accent font-semibold truncate max-w-[120px]">${escapeHtml(h)}</th>`;
      });
      html += '</tr></thead><tbody>';

      sampleRows.forEach(row => {
        html += '<tr class="hover:bg-workspace-surface/50">';
        headers.forEach((_, idx) => {
          html += `<td class="p-1 border border-workspace-border truncate max-w-[120px]">${escapeHtml(excelCellText(row[idx]))}</td>`;
        });
        html += '</tr>';
      });
      html += '</tbody></table>';

      previewTable.innerHTML = html;
    }

    columnSelect.addEventListener('change', processDeduplication);
    chkTrim.addEventListener('change', processDeduplication);
    chkCase.addEventListener('change', processDeduplication);

    btnDownloadCsv.addEventListener('click', () => {
      if (cleanedData.length === 0) return;
      const ws = window.XLSX.utils.aoa_to_sheet(excelExportRows([headers, ...cleanedData], false, !!csvDelim));
      const csv = sheetToCsvText(window.XLSX, ws, {}, true);
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${originalBaseName}_deduped.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    btnDownloadXlsx.addEventListener('click', () => {
      if (cleanedData.length === 0) return;
      const ws = window.XLSX.utils.aoa_to_sheet(excelExportRows(csvDelim ? typeCsvRows([headers, ...cleanedData], csvDelim, true) : [headers, ...cleanedData], true, !!csvDelim));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "CleanedData");
      window.XLSX.writeFile(wb, `${originalBaseName}_deduped.xlsx`);
    });
  }
});
