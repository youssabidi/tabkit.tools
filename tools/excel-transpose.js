// Tool: excel-transpose (Row <-> Column Transposer)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['excel-transpose'] = Object.assign(window.TOOLS_REGISTRY['excel-transpose'] || {}, {
  id: 'excel-transpose',
  name: 'Spreadsheet Row & Column Transposer',
  category: 'Spreadsheets',
  standaloneUrl: '/excel-transpose',
  description: 'Flip spreadsheet rows to columns and columns to rows in Excel and CSV files.',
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

      <!-- Stats Summary Banner -->
      <div id="${toolId}_statsBanner" class="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-workspace-surface border border-workspace-border text-center font-mono">
        <div>
          <span class="text-xs text-workspace-muted block">Before</span>
          <span id="${toolId}_statBefore" class="font-semibold text-xs text-workspace-text">0 rows × 0 cols</span>
        </div>
        <div>
          <span class="text-xs text-workspace-accent block">After</span>
          <span id="${toolId}_statAfter" class="font-semibold text-xs text-workspace-accent">0 rows × 0 cols</span>
        </div>
      </div>

      <!-- Preview Table -->
      <div class="flex-1 flex flex-col min-h-[140px] bg-workspace-bg border border-workspace-border rounded-xl p-2 font-mono overflow-hidden">
        <div class="text-xs text-workspace-muted mb-1 pb-1 border-b border-workspace-border">
          Transposed Table Preview (Sample)
        </div>
        <div id="${toolId}_previewTable" tabindex="0" role="region" aria-label="Preview table" class="flex-1 overflow-auto text-xs text-workspace-text">
          <p class="text-workspace-muted text-center py-4">No data loaded yet</p>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a spreadsheet file</span>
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
    const statBefore = document.getElementById(`${toolId}_statBefore`);
    const statAfter = document.getElementById(`${toolId}_statAfter`);
    const previewTable = document.getElementById(`${toolId}_previewTable`);
    const btnDownloadCsv = document.getElementById(`${toolId}_btnDownloadCsv`);
    const btnDownloadXlsx = document.getElementById(`${toolId}_btnDownloadXlsx`);
    const status = document.getElementById(`${toolId}_status`);

    let transposedData = [];
    let excelData = [];
    let fromCsv = false;
    let originalBaseName = 'transposed';
    const idlePreview = previewTable.innerHTML;
    const idleBefore = statBefore.textContent;
    const idleAfter = statAfter.textContent;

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
      transposedData = [];
      excelData = [];
      previewTable.innerHTML = idlePreview;
      statBefore.textContent = idleBefore;
      statAfter.textContent = idleAfter;
      btnDownloadCsv.disabled = true;
      btnDownloadXlsx.disabled = true;

      try {
        const XLSX = await ensureXlsx();
        const arrayBuffer = await file.arrayBuffer();
        const wb = readSpreadsheet(XLSX, arrayBuffer, file.name, { cellDates: true });
        const sheet = wb.Sheets[wb.SheetNames[0]];

        const json2d = excelRows(sheet);
        if (!json2d || json2d.length === 0) throw new Error('File has no readable cells.');

        const origRows = json2d.length;
        const origCols = json2d.reduce((max, r) => Math.max(max, r.length), 0);

        // Perform 2D Array Matrix Transposition: matrix[col][row]
        const transpose = (rows) => Array.from({ length: origCols }, (_, c) => rows.map(row => row && row[c] !== undefined ? row[c] : ''));
        fromCsv = !!wb.csvDelimiter;
        transposedData = transpose(json2d);
        // Numbers are recognised per column, so before turning the table.
        excelData = fromCsv ? transpose(typeCsvRows(json2d, wb.csvDelimiter, true)) : transposedData;

        statBefore.textContent = `${origRows} rows × ${origCols} cols`;
        statAfter.textContent = `${transposedData.length} rows × ${origRows} cols`;

        renderPreview();
        // Rows become columns, and an Excel sheet stops at column XFD.
        const tooWide = origRows > 16384;
        status.textContent = tooWide ? 'Transposed. Over 16,384 columns is too wide for .xlsx, so download CSV.' : 'Transposed successfully';

        btnDownloadCsv.disabled = false;
        btnDownloadXlsx.disabled = tooWide;
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      }
    }

    function renderPreview() {
      if (!transposedData.length) return;
      const sample = transposedData.slice(0, 6);
      let html = '<table class="w-full border-collapse border border-workspace-border text-left"><tbody>';

      sample.forEach((row, rIdx) => {
        html += `<tr class="${rIdx === 0 ? 'bg-workspace-surface font-semibold text-workspace-accent' : 'hover:bg-workspace-surface/50'}">`;
        row.slice(0, 6).forEach(cell => {
          html += `<td class="p-1 border border-workspace-border truncate max-w-[100px]">${escapeHtml(excelCellText(cell))}</td>`;
        });
        if (row.length > 6) html += '<td class="p-1 border border-workspace-border text-workspace-muted">...</td>';
        html += '</tr>';
      });
      if (transposedData.length > 6) html += '<tr><td colspan="7" class="p-1 text-center text-workspace-muted text-xs">... more rows ...</td></tr>';
      html += '</tbody></table>';

      previewTable.innerHTML = html;
    }

    btnDownloadCsv.addEventListener('click', () => {
      if (!transposedData.length) return;
      const ws = window.XLSX.utils.aoa_to_sheet(excelExportRows(transposedData, false, fromCsv));
      const csv = sheetToCsvText(window.XLSX, ws, {}, true);
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${originalBaseName}_transposed.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    btnDownloadXlsx.addEventListener('click', () => {
      if (!transposedData.length) return;
      const ws = window.XLSX.utils.aoa_to_sheet(excelExportRows(excelData, true, fromCsv));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "Transposed");
      window.XLSX.writeFile(wb, `${originalBaseName}_transposed.xlsx`);
    });
  }
});
