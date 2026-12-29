// Tool: bank-statement-to-excel (Private In-Browser Bank Statement PDF to Excel & CSV Converter)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['bank-statement-to-excel'] = Object.assign(window.TOOLS_REGISTRY['bank-statement-to-excel'] || {}, {
  id: 'bank-statement-to-excel',
  name: 'PDF Bank Statement to Excel Converter',
  category: 'Documents & PDF',
  standaloneUrl: '/bank-statement-to-excel',
  description: 'Convert PDF bank statements into structured Excel (.xlsx) and CSV spreadsheets.',
  // Turns statement text lines into rows. Shared by the digital-text and OCR paths; tested in scripts/test-statement-parser.js.
  parseLines: (lines) => {
    // Dot dates need a year, so an amount like "12.50" is never read as a date.
    // Full month names only, so "12 Marks & Spencer" is not a date. A year must not be the start of an amount ("2 Mar 2000.00").
    const month = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\b\\.?';
    const day = '(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?';
    const year = "(?:,?\\s+(?:19|20)\\d{2}(?![.,']?\\d))?";
    const dateRegex = new RegExp('\\b(?:' + [
      '\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}',
      '\\d{1,2}[\\/\\-]\\d{1,2}(?:[\\/\\-]\\d{2,4})?',
      '\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}',
      day + '[\\-\\/]' + month + '(?:[\\-\\/](?:\\d{4}|\\d{2}))?',
      day + '\\s+' + month + year,
      month + '\\s+' + day + '\\b' + year
    ].join('|') + ')(?!\\w)', 'i');
    // 1,234.56 / 1.234,56 / 1'234.56 / 12,50, with optional currency, minus or (parentheses).
    const amountRegex = /\(?-?[$€£]?\s?-?(?:\d{1,3}(?:[,.']\d{3})+|\d+)[.,]\d{2}\)?-?(?!\d)/g;
    const toNumber = (tok) => {
      const neg = /[(-]/.test(tok);
      const digits = tok.replace(/[^\d.,']/g, '');
      const value = Number(digits.slice(0, -3).replace(/[.,']/g, '') + '.' + digits.slice(-2));
      return neg ? -value : value;
    };
    const creditWords = /\b(deposit|credit|refund|salary|payroll|interest|received|transfer from|reversal)\b/i;
    const balanceWords = /\b(opening|closing|previous|start|starting|beginning|end|ending)\s+balance\b|\bbalance\s+(brought|carried)\s+forward\b|\bbalance\s+[bc]\/f\b|\bbrought\s+forward\b/i;
    const rows = [];
    let prevBalance = null;
    let lastDate = '';
    // "2 Mar" and "31 March 2026" are different styles, so a page header does not change the date for the lines below it.
    const style = (d) => d.replace(/\d{4}/, 'Y').replace(/\d+/g, '9').replace(/[a-z]+\.?/gi, 'a');
    // Rows since the last printed balance. A line without its own date (statements that print the date once a day)
    // is kept only when the next balance proves it belongs; otherwise it is dropped.
    let pending = [];
    // Balance on an undated line that did not add up: a second starting point, so one odd line does not spoil the rest.
    let spare = null;
    const file = (row, isDebit) => { row.debit = isDebit ? row.amount : ''; row.credit = isDebit ? '' : row.amount; };
    const cents = (n) => Math.round(n * 100);
    const settle = (balance) => settleFrom(prevBalance, pending, balance) || (!!spare && settleFrom(spare.balance, pending.slice(spare.from), balance));
    const settleFrom = (start, group, balance) => {
      if (start === null || !group.length) return false;
      const target = cents(balance) - cents(start);
      const dated = group.filter(r => !r.undated);
      const sets = dated.length && dated.length < group.length ? [dated, group] : [group];
      const accept = (set, isDebit) => { set.forEach((r, i) => { file(r, isDebit(r, i)); r.undated = false; }); return true; };
      for (const set of sets) {
        if (set.reduce((sum, r) => sum + (r.guess ? -1 : 1) * cents(r.amount), 0) === target) return accept(set, r => r.guess);
      }
      // One undated line may be a detail such as a fee note: leave it out if that alone makes the sum right.
      const without = group.filter(r => r.undated).map(r => group.filter(x => x !== r))
        .filter(set => set.length && set.reduce((sum, r) => sum + (r.guess ? -1 : 1) * cents(r.amount), 0) === target);
      if (without.length === 1) return accept(without[0], r => r.guess);
      for (const set of sets) {
        if (set.length > 10) continue;
        // Try every in/out combination; use it only when exactly one gives the printed balance.
        const hits = [];
        for (let mask = 0; mask < (1 << set.length) && hits.length < 2; mask++) {
          if (set.some((r, i) => r.signed && !(mask & (1 << i)))) continue;
          if (set.reduce((sum, r, i) => sum + (mask & (1 << i) ? -1 : 1) * cents(r.amount), 0) === target) hits.push(mask);
        }
        if (hits.length === 1) return accept(set, (r, i) => !!(hits[0] & (1 << i)));
      }
      return false;
    };
    lines.forEach(raw => {
      const line = String(raw || '').trim();
      const dateMatch = line.match(dateRegex);
      if (!dateMatch && !lastDate && !balanceWords.test(line)) return;
      const rest = dateMatch ? line.replace(dateMatch[0], ' ') : line;
      const tokens = rest.match(amountRegex);
      if (dateMatch && (tokens || (dateMatch.index === 0 && !dateRegex.test(rest) && (!rows.length || style(dateMatch[0]) === style(rows[0].date))))) lastDate = dateMatch[0];
      if (!tokens) return;
      const amounts = tokens.map(toNumber);
      let description = rest;
      tokens.forEach(t => { description = description.replace(t, ' '); });
      description = description.replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
      const row = { date: lastDate, description, debit: '', credit: '', balance: '', undated: !dateMatch };

      if (amounts.length === 1 && balanceWords.test(description)) {
        // "Opening balance 2,000.00" is a balance, not a payment; it also seeds the running-balance check.
        const settled = settle(amounts[0]);
        if (dateMatch) { row.balance = amounts[0]; rows.push(row); }
        if (dateMatch || settled || (prevBalance === null && /\b(opening|start|starting|beginning|previous|brought)\b/i.test(description))) {
          prevBalance = amounts[0];
          pending = [];
          spare = null;
        }
        return;
      }
      if (amounts.length >= 3) {
        if (!dateMatch) return;
        row.debit = Math.abs(amounts[0]) || '';
        row.credit = Math.abs(amounts[1]) || '';
        row.balance = amounts[amounts.length - 1];
        // One payment is never money in and money out at once: "Hotel EUR 100.00 @ 4.00 400.00 4,600.00".
        // The step from the last balance shows which amount was paid. If it matches none, the row is marked.
        if (row.debit && row.credit) {
          const step = prevBalance === null || pending.length ? null : cents(row.balance) - cents(prevBalance);
          if (step === null || step !== cents(row.credit) - cents(row.debit)) {
            const paid = amounts.slice(0, -1).map((a, i) => i).filter(i => step && cents(Math.abs(amounts[i])) === Math.abs(step));
            if (paid.length === 1) {
              row.debit = step < 0 ? Math.abs(amounts[paid[0]]) : '';
              row.credit = step > 0 ? Math.abs(amounts[paid[0]]) : '';
              row.description = rest.replace(tokens[tokens.length - 1], ' ').replace(tokens[paid[0]], ' ').replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
            } else row.check = true;
          }
        }
        prevBalance = row.balance;
        pending = [];
        spare = null;
        rows.push(row);
        return;
      }
      if (!dateMatch && (/^(sub)?-?total/i.test(description) || !description)) return;
      row.amount = Math.abs(amounts[0]);
      row.signed = amounts[0] < 0;
      // shortcut: with no balance to check against, guess from the wording; upgrade to column x-positions if users report misfiled rows.
      row.guess = row.signed || !creditWords.test(description);
      file(row, row.guess);
      rows.push(row);
      pending.push(row);
      if (amounts.length === 2) {
        row.balance = amounts[1];
        const settled = settle(row.balance);
        if (!settled && dateMatch && prevBalance !== null) {
          // The rows before it do not add up, but this one may still follow directly from the last balance.
          const step = cents(row.balance) - cents(prevBalance);
          if (!row.signed && Math.abs(step) === cents(row.amount)) file(row, step < 0);
          if (!row.signed && Math.abs(step) !== cents(row.amount)) row.check = true;
        } else if (!settled && dateMatch && !row.signed) row.check = true; // first row, no opening balance: judged by its wording
        if (settled || dateMatch) { prevBalance = row.balance; pending = []; spare = null; }
        else { pending.pop(); spare = { balance: row.balance, from: pending.length }; }
      }
    });
    return rows.filter(r => !r.undated).map(({ date, description, debit, credit, balance, check }) => ({ date, description, debit, credit, balance, ...(check && { check }) }));
  },
  render: (toolId) => `
    <div class="tk-flush flex flex-col h-full justify-between space-y-4 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="application/pdf" class="hidden" aria-label="Choose a PDF" />
        <div class="tk-drop-text">
          <div class="tk-drop-title">Drop your bank statement PDF here</div>
          <p class="tk-drop-hint">One PDF at a time, up to 50 MB</p>
        </div>
        <button type="button">Choose a PDF</button>
      </div>

      <!-- OCR Toggle Banner -->
      <div class="tk-line flex items-center justify-between px-2 py-2 rounded-xl bg-workspace-surface/50 border border-workspace-border text-xs">
        <label class="flex items-center gap-2 cursor-pointer text-workspace-text hover:text-workspace-accent transition-colors">
          <input type="checkbox" id="${toolId}_chkOcr" class="rounded text-workspace-accent focus:ring-0">
          <span class="font-semibold">Read scanned statements (OCR)</span>
        </label>
        <span class="text-xs text-workspace-muted">Runs in your browser</span>
      </div>

      <!-- File Details & Parsing Controls -->
      <div id="${toolId}_fileDetails" class="tk-line hidden flex items-center justify-between p-3 rounded-xl border border-workspace-border bg-workspace-bg/80">
        <div class="flex items-center space-x-2 truncate">
          <svg aria-hidden="true" class="w-5 h-5 text-workspace-accent shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/>
          </svg>
          <div class="truncate">
            <div id="${toolId}_fileName" class="font-semibold text-workspace-text truncate">statement.pdf</div>
            <div id="${toolId}_fileInfo" class="text-xs text-workspace-muted font-mono">Ready to parse</div>
          </div>
        </div>
        <button id="${toolId}_btnRemove" class="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded transition-colors font-mono">Remove</button>
      </div>

      <!-- Parsing Status / Progress -->
      <div id="${toolId}_status" role="status" class="tk-status hidden p-3 rounded-xl border border-workspace-accent/30 bg-workspace-accent/10 text-workspace-accent text-center font-mono">
        <span class="inline-block animate-spin mr-2">⟳</span> Reading your statement...
      </div>

      <!-- Extracted Transactions Summary & Data Grid -->
      <div id="${toolId}_resultsContainer" class="hidden flex-1 flex flex-col space-y-3 min-h-0">
        <!-- Summary Stats -->
        <div class="tk-stats grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Transactions</div>
            <div id="${toolId}_statCount" class="text-base font-semibold text-white font-mono">0</div>
          </div>
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Total debits</div>
            <div id="${toolId}_statDebits" class="text-base font-semibold text-amber-400 font-mono">0.00</div>
          </div>
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Total credits</div>
            <div id="${toolId}_statCredits" class="text-base font-semibold text-emerald-400 font-mono">0.00</div>
          </div>
        </div>

        <!-- Scrollable Table Preview -->
        <div class="tk-preview flex-1 border border-workspace-border rounded-xl bg-workspace-bg overflow-hidden flex flex-col min-h-[220px] max-h-[300px]">
          <div class="p-2 border-b border-workspace-border flex items-center justify-between bg-workspace-surface/50 text-xs">
            <span class="font-semibold text-workspace-text">Your transactions</span>
            <span id="${toolId}_shown" class="text-workspace-muted font-mono text-xs"></span>
          </div>
          <div class="flex-1 overflow-auto" tabindex="0" role="region" aria-label="Transactions table">
            <table class="tk-rows w-full text-left border-collapse text-xs">
              <thead class="sticky top-0 bg-workspace-surface text-workspace-muted font-mono border-b border-workspace-border text-xs">
                <tr>
                  <th class="py-2 px-3">Date</th>
                  <th class="py-2 px-3">Description</th>
                  <th class="py-2 px-3 text-right">Debit</th>
                  <th class="py-2 px-3 text-right">Credit</th>
                  <th class="py-2 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody id="${toolId}_tableBody" class="divide-y divide-workspace-border/50 text-workspace-text font-mono">
                <!-- Dynamically populated -->
              </tbody>
            </table>
          </div>
        </div>

        <!-- Export Buttons -->
        <div id="${toolId}_actions" class="tk-actions flex items-center space-x-2 pt-1">
          <button id="${toolId}_btnDownloadXlsx" class="flex-1 bg-workspace-accent hover:bg-workspace-accent/90 text-black font-semibold py-2.5 px-4 rounded-xl shadow-lg transition flex items-center justify-center space-x-2 text-xs">
            <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <span>Download Excel (.xlsx)</span>
          </button>
          <button id="${toolId}_btnDownloadCsv" class="px-4 py-2.5 rounded-xl border border-workspace-border bg-workspace-surface hover:bg-workspace-border text-workspace-text font-semibold transition text-xs font-mono">
            Download CSV
          </button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileDetails = document.getElementById(`${toolId}_fileDetails`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const fileInfo = document.getElementById(`${toolId}_fileInfo`);
    const btnRemove = document.getElementById(`${toolId}_btnRemove`);
    const status = document.getElementById(`${toolId}_status`);
    const resultsContainer = document.getElementById(`${toolId}_resultsContainer`);
    const statCount = document.getElementById(`${toolId}_statCount`);
    const statDebits = document.getElementById(`${toolId}_statDebits`);
    const statCredits = document.getElementById(`${toolId}_statCredits`);
    const tableBody = document.getElementById(`${toolId}_tableBody`);
    const btnDownloadXlsx = document.getElementById(`${toolId}_btnDownloadXlsx`);
    const btnDownloadCsv = document.getElementById(`${toolId}_btnDownloadCsv`);
    const chkOcr = document.getElementById(`${toolId}_chkOcr`);

    let currentTransactions = [];
    let originalBaseName = 'statement';
    let loadedPdfDoc = null;
    const parseLines = window.TOOLS_REGISTRY['bank-statement-to-excel'].parseLines;
    const ensurePdfJs = () => window.ensurePdfJs();

    function ensureXlsx() {
      return new Promise((resolve, reject) => {
        if (window.XLSX) return resolve(window.XLSX);
        const script = document.createElement('script');
        script.src = '/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('Failed to load Excel export library.'));
        document.head.appendChild(script);
      });
    }

    function ensureTesseract() {
      return new Promise((resolve, reject) => {
        if (window.Tesseract) return resolve(window.Tesseract);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        script.integrity = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F'; script.crossOrigin = 'anonymous';
        script.onload = () => resolve(window.Tesseract);
        script.onerror = () => reject(new Error('Failed to load WebAssembly OCR engine.'));
        document.head.appendChild(script);
      });
    }

    async function runWebAssemblyOcr(pdf) {
      status.classList.remove('hidden');
      status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Loading the scan reader...`;
      
      const tesseract = await ensureTesseract();
      const worker = await tesseract.createWorker('eng');
      const ocrLines = [];

      try {
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Reading scanned page ${pageNum} of ${pdf.numPages}...`;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport }).promise;

          const { data } = await worker.recognize(canvas);
          if (data && data.lines) {
            data.lines.forEach(l => ocrLines.push(l.text));
          }
        }
      } finally {
        await worker.terminate().catch(() => {});
      }
      return parseLines(ocrLines).map(r => ({ ...r, description: r.description || 'Scanned Transaction' }));
    }

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('border-workspace-accent'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-workspace-accent');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    btnRemove.addEventListener('click', () => {
      fileInput.value = '';
      currentTransactions = [];
      loadedPdfDoc = null;
      fileDetails.classList.add('hidden');
      resultsContainer.classList.add('hidden');
      status.classList.add('hidden');
      dropzone.classList.remove('hidden');
    });

    async function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['pdf']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
        showToast('That is not a PDF. Choose a bank statement in PDF format.', 'error');
        return;
      }
      originalBaseName = file.name.replace(/\.[^/.]+$/, '');
      fileName.textContent = file.name;
      fileInfo.textContent = `${(file.size / 1024).toFixed(1)} KB`;
      dropzone.classList.add('hidden');
      fileDetails.classList.remove('hidden');
      status.classList.remove('hidden');
      resultsContainer.classList.add('hidden');

      try {
        const pdfjs = await ensurePdfJs();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer, isEvalSupported: false }).promise;
        loadedPdfDoc = pdf;
        fileInfo.textContent = `${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'}, ${(file.size / 1024).toFixed(1)} KB`;

        let parsedRows = [];

        // Check if user forced OCR or if we should try digital text first
        if (!chkOcr.checked) {
          status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Reading your statement...`;
          const allLines = [];
          for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            const items = textContent.items.map(item => ({
              str: item.str.trim(),
              x: Math.round(item.transform[4]),
              y: Math.round(item.transform[5])
            })).filter(i => i.str.length > 0);

            const lines = {};
            items.forEach(item => {
              const yKey = Object.keys(lines).find(y => Math.abs(Number(y) - item.y) <= 3);
              if (yKey) {
                lines[yKey].push(item);
              } else {
                lines[item.y] = [item];
              }
            });

            const sortedY = Object.keys(lines).map(Number).sort((a, b) => b - a);
            sortedY.forEach(y => allLines.push(lines[y].sort((a, b) => a.x - b.x).map(i => i.str).join(' ')));
          }
          parsedRows = parseLines(allLines).map(r => ({ ...r, description: r.description || 'Transaction' }));
        }

        // Auto-fallback to WebAssembly OCR if digital text yielded 0 rows or if OCR was checked
        if (parsedRows.length === 0) {
          try {
            parsedRows = await runWebAssemblyOcr(pdf);
          } catch(ocrErr) {
            console.warn('OCR processing fallback encountered issue:', ocrErr);
          }
        }

        currentTransactions = parsedRows;
        renderResults(parsedRows);
      } catch (err) {
        console.error('PDF parsing error:', err);
        status.innerHTML = `<span class="text-red-400 font-semibold">Error parsing PDF:</span> ${escapeHtml(err.message || 'Could not parse text table.')}`;
      }
    }

    function renderResults(rows) {
      status.classList.add('hidden');
      resultsContainer.classList.remove('hidden');

      statCount.textContent = rows.length;

      let totalDebits = 0;
      let totalCredits = 0;

      rows.forEach(r => {
        if (typeof r.debit === 'number') totalDebits += r.debit;
        if (typeof r.credit === 'number') totalCredits += r.credit;
      });

      statDebits.textContent = `${totalDebits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      statCredits.textContent = `${totalCredits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      // Rows whose direction the balance could not confirm: named here, so the reader can compare them with the PDF.
      const unsure = rows.filter(r => r.check);
      const names = unsure.slice(0, 5).map(r => `${r.date} ${r.description}`).join('; ') + (unsure.length > 5 ? ` and ${unsure.length - 5} more` : '');
      document.getElementById(`${toolId}_shown`).textContent = [
        rows.length > 100 ? `First 100 of ${rows.length}. The download has them all.` : '',
        unsure.length ? `Please check ${unsure.length === 1 ? 'this row' : `these ${unsure.length} rows`} against the PDF, the balance does not confirm money in or out: ${names}.` : ''
      ].filter(Boolean).join(' ');
      document.getElementById(`${toolId}_actions`).classList.toggle('hidden', rows.length === 0);
      tableBody.replaceChildren();
      if (rows.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="5" class="py-6 text-center text-workspace-muted font-mono space-y-2">
              <p>No transactions found, either in the text or by reading the pages as images. Check that the PDF lists dates and amounts.</p>
              <button id="${toolId}_btnManualOcr" class="inline-flex items-center gap-2 mt-2 bg-workspace-accent/20 hover:bg-workspace-accent text-workspace-accent hover:text-black border border-workspace-accent/50 px-3 py-1.5 rounded-lg font-semibold transition text-xs font-mono">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="shrink-0"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg> Read the pages again
              </button>
            </td>
          </tr>
        `;
        const btnManualOcr = document.getElementById(`${toolId}_btnManualOcr`);
        if (btnManualOcr && loadedPdfDoc) {
          btnManualOcr.addEventListener('click', async () => {
            resultsContainer.classList.add('hidden');
            const ocrRows = await runWebAssemblyOcr(loadedPdfDoc);
            currentTransactions = ocrRows;
            renderResults(ocrRows);
          });
        }
        return;
      }

      rows.slice(0, 100).forEach(r => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-workspace-surface/50 transition-colors';
        tr.innerHTML = `
          <td class="py-1.5 px-3 whitespace-nowrap text-workspace-muted">${escapeHtml(r.date)}</td>
          <td class="py-1.5 px-3 max-w-[200px] truncate" title="${escapeHtml(r.description)}">${escapeHtml(r.description)}</td>
          <td class="py-1.5 px-3 text-right text-amber-400 font-mono tabular-nums">${typeof r.debit === 'number' ? r.debit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
          <td class="py-1.5 px-3 text-right text-emerald-400 font-mono tabular-nums">${typeof r.credit === 'number' ? r.credit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
          <td class="py-1.5 px-3 text-right text-workspace-muted font-mono tabular-nums">${typeof r.balance === 'number' ? r.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
        `;
        tableBody.appendChild(tr);
      });
    }

    btnDownloadXlsx.addEventListener('click', async () => {
      if (currentTransactions.length === 0) return;
      try {
        const XLSX = await ensureXlsx();
        const aoa = [
          ['Date', 'Description', 'Withdrawals (Debit)', 'Deposits (Credit)', 'Balance']
        ];
        currentTransactions.forEach(t => {
          const d = typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.date) : t.date;
          const desc = typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.description) : t.description;
          aoa.push([d, desc, t.debit || '', t.credit || '', typeof t.balance === 'number' ? t.balance : '']);
        });

        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = [{ wch: 14 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 16 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
        XLSX.writeFile(wb, `${originalBaseName}_converted.xlsx`);
      } catch (err) {
        showToast('The Excel file could not be made: ' + err.message, 'error');
      }
    });

    btnDownloadCsv.addEventListener('click', () => {
      if (currentTransactions.length === 0) return;
      const headers = ['Date', 'Description', 'Debit', 'Credit', 'Balance'];
      const rows = currentTransactions.map(t => {
        const d = String(typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.date) : (t.date || '')).replace(/"/g, '""');
        const desc = String(typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.description) : (t.description || '')).replace(/"/g, '""');
        return [
          `"${d}"`,
          `"${desc}"`,
          t.debit || '',
          t.credit || '',
          typeof t.balance === 'number' ? t.balance : ''
        ];
      });
      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${originalBaseName}_transactions.csv`;
      link.click();
      URL.revokeObjectURL(url);
    });
  }
});
