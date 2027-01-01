// Tool: excel-to-csv (Client-Side Excel to CSV Converter)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['excel-to-csv'] = Object.assign(window.TOOLS_REGISTRY['excel-to-csv'] || {}, {
  id: 'excel-to-csv',
  name: 'Excel to CSV Converter',
  category: 'Spreadsheets',
  standaloneUrl: '/excel-to-csv',
  description: 'Convert Excel (.xlsx, .xls) spreadsheets to clean UTF-8 CSV.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept=".xlsx,.xls,.csv" class="hidden" aria-label="Choose a file" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your Excel file here</div>
          <p class="tk-drop-hint">.xlsx, .xls or .csv. Read on this device, never uploaded.</p>
        </div>
        <button type="button">Choose a file</button>
      </div>

      <!-- Settings & Controls -->
      <div class="tk-controls space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <div class="tk-field">
          <label for="${toolId}_sheetSelect" class="text-workspace-muted block mb-0.5">Select Sheet:</label>
          <select id="${toolId}_sheetSelect" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none disabled:opacity-50">
            <option value="">No spreadsheet loaded</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="${toolId}_delimiterSelect" class="text-workspace-muted block mb-0.5">Delimiter:</label>
          <select id="${toolId}_delimiterSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none">
            <option value="," selected>Comma (,)</option>
            <option value=";">Semicolon (;)</option>
            <option value="&#9;">Tab (\t)</option>
            <option value="|">Pipe (|)</option>
          </select>
        </div>
      </div>

      <!-- Preview Box -->
      <div class="tk-editor flex-1 flex flex-col min-h-[140px] bg-workspace-bg border border-workspace-border rounded-xl p-2 font-mono">
        <div class="tk-editor-head flex items-center justify-between text-xs text-workspace-muted mb-1 pb-1 border-b border-workspace-border">
          <span id="${toolId}_stats">CSV Output Preview</span>
          <button id="${toolId}_btnCopy" disabled class="text-workspace-accent hover:underline disabled:opacity-40">Copy to Clipboard</button>
        </div>
        <textarea id="${toolId}_output" aria-label="CSV output" readonly placeholder="Converted CSV text will appear here..." class="w-full flex-1 bg-transparent text-workspace-text text-xs focus:outline-none resize-none font-mono"></textarea>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select an Excel file</span>
        <button id="${toolId}_btnDownload" disabled class="px-3 py-1.5 rounded-lg bg-workspace-accent text-workspace-bg font-semibold hover:brightness-110 disabled:opacity-40 transition">Download .csv</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const sheetSelect = document.getElementById(`${toolId}_sheetSelect`);
    const delimiterSelect = document.getElementById(`${toolId}_delimiterSelect`);
    const output = document.getElementById(`${toolId}_output`);
    const stats = document.getElementById(`${toolId}_stats`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);
    const btnDownload = document.getElementById(`${toolId}_btnDownload`);
    const status = document.getElementById(`${toolId}_status`);

    let currentWorkbook = null;
    let originalBaseName = 'spreadsheet';
    const idleStats = stats.textContent;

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

    async function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['xlsx', 'xls', 'csv']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      status.textContent = 'Reading spreadsheet...';
      fileName.textContent = file.name;
      originalBaseName = file.name.replace(/\.[^/.]+$/, "");
      currentWorkbook = null;
      sheetSelect.replaceChildren();
      sheetSelect.disabled = true;
      output.value = '';
      stats.textContent = idleStats;
      btnCopy.disabled = true;
      btnDownload.disabled = true;

      try {
        const XLSX = await ensureXlsx();
        const arrayBuffer = await file.arrayBuffer();
        currentWorkbook = readSpreadsheet(XLSX, arrayBuffer, file.name, { cellNF: true });

        sheetSelect.replaceChildren();
        currentWorkbook.SheetNames.forEach((name, idx) => {
          const opt = document.createElement('option');
          opt.value = name;
          opt.textContent = `${idx + 1}. ${name}`;
          sheetSelect.appendChild(opt);
        });
        sheetSelect.disabled = false;

        renderCsv();
        status.textContent = 'Spreadsheet parsed successfully';
      } catch (err) {
        status.textContent = 'Error parsing file: ' + err.message;
      }
    }

    function renderCsv() {
      if (!currentWorkbook) return;
      const sheetName = sheetSelect.value || currentWorkbook.SheetNames[0];
      const sheet = currentWorkbook.Sheets[sheetName];
      if (!sheet) return;

      const delimiter = delimiterSelect.value;
      const csv = sheetToCsvText(window.XLSX, sheet, { FS: delimiter });
      output.value = csv;

      const lineCount = csv.split('\n').filter(l => l.trim()).length;
      stats.textContent = `${sheetName} • ${lineCount} rows`;

      btnCopy.disabled = !csv;
      btnDownload.disabled = !csv;
    }

    sheetSelect.addEventListener('change', renderCsv);
    delimiterSelect.addEventListener('change', renderCsv);

    btnCopy.addEventListener('click', () => {
      if (!output.value) return;
      navigator.clipboard.writeText(output.value);
      btnCopy.textContent = 'Copied!';
      setTimeout(() => { btnCopy.textContent = 'Copy to Clipboard'; }, 1500);
    });

    btnDownload.addEventListener('click', () => {
      if (!output.value) return;
      const blob = new Blob(['\uFEFF' + output.value], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${originalBaseName}_${sheetSelect.value || 'sheet'}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }
});
