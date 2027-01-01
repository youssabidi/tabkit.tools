// Tool: invoice-generator (Client-Side Invoice Builder with Excel & PDF Export)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['invoice-generator'] = Object.assign(window.TOOLS_REGISTRY['invoice-generator'] || {}, {
  id: 'invoice-generator',
  name: 'Free Invoice Generator & Excel Exporter',
  category: 'Work and money',
  standaloneUrl: '/invoice-generator',
  description: 'Make invoices with live totals, an Excel (.xlsx) file with working formulas, and a print button.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-4 font-sans text-xs">
      <!-- Top Meta Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl border border-workspace-border bg-workspace-bg">
        <!-- From -->
        <div class="space-y-1.5">
          <label for="${toolId}_fromName" class="text-xs font-mono text-workspace-muted font-semibold">From (Your Business)</label>
          <input type="text" id="${toolId}_fromName" placeholder="Business or Freelancer Name" class="w-full bg-workspace-surface border border-workspace-border rounded-lg px-2.5 py-1.5 text-workspace-text text-xs focus:border-workspace-accent focus:outline-hidden" aria-label="Business or Freelancer Name" />
          <input type="text" id="${toolId}_fromEmail" placeholder="Email & Address" class="w-full bg-workspace-surface border border-workspace-border rounded-lg px-2.5 py-1.5 text-workspace-text text-xs focus:border-workspace-accent focus:outline-hidden" aria-label="Email & Address" />
        </div>
        <!-- To -->
        <div class="space-y-1.5">
          <label for="${toolId}_toName" class="text-xs font-mono text-workspace-muted font-semibold">Billed To (Client)</label>
          <input type="text" id="${toolId}_toName" placeholder="Client Name or Company" class="w-full bg-workspace-surface border border-workspace-border rounded-lg px-2.5 py-1.5 text-workspace-text text-xs focus:border-workspace-accent focus:outline-hidden" aria-label="Client Name or Company" />
          <input type="text" id="${toolId}_toEmail" placeholder="Client Email & Address" class="w-full bg-workspace-surface border border-workspace-border rounded-lg px-2.5 py-1.5 text-workspace-text text-xs focus:border-workspace-accent focus:outline-hidden" aria-label="Client Email & Address" />
        </div>
      </div>

      <!-- Invoice Details Bar -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label for="${toolId}_invNumber" class="text-xs font-mono text-workspace-muted">Invoice #</label>
          <input type="text" id="${toolId}_invNumber" class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2.5 py-1.5 text-workspace-text text-xs font-mono" value="INV-2026-001" aria-label="Invoice number" />
        </div>
        <div>
          <label for="${toolId}_currency" class="text-xs font-mono text-workspace-muted">Currency</label>
          <select id="${toolId}_currency" class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2 py-1.5 text-workspace-text text-xs font-mono">
            <option value="$" selected>USD ($)</option>
            <option value="€">EUR (€)</option>
            <option value="£">GBP (£)</option>
            <option value="QAR">QAR (ر.ق)</option>
            <option value="SAR">SAR (ر.س)</option>
            <option value="AED">AED (د.إ)</option>
            <option value="TND">TND (د.ت)</option>
            <option value="CAD">CAD (C$)</option>
          </select>
        </div>
        <div>
          <label for="${toolId}_issueDate" class="text-xs font-mono text-workspace-muted">Issue Date</label>
          <input type="date" id="${toolId}_issueDate" class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2 py-1 text-workspace-text text-xs font-mono" aria-label="Issue date" />
        </div>
        <div>
          <label for="${toolId}_dueDate" class="text-xs font-mono text-workspace-muted">Due Date</label>
          <input type="date" id="${toolId}_dueDate" class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2 py-1 text-workspace-text text-xs font-mono" aria-label="Due date" />
        </div>
      </div>

      <!-- Line Items Section -->
      <div class="border border-workspace-border rounded-xl bg-workspace-bg overflow-hidden flex flex-col">
        <div class="p-2 border-b border-workspace-border flex items-center justify-between bg-workspace-surface/50">
          <span class="font-semibold text-workspace-text">Line Items</span>
          <button id="${toolId}_btnAddItem" class="text-xs bg-workspace-accent/10 border border-workspace-accent/30 text-workspace-accent hover:bg-workspace-accent hover:text-black font-semibold px-2.5 py-1 rounded-lg transition flex items-center gap-1 font-mono">
            + Add Row
          </button>
        </div>
        <div class="overflow-x-auto">
          <table class="tk-items w-full text-left border-collapse text-xs">
            <thead class="bg-workspace-surface text-workspace-muted font-mono border-b border-workspace-border text-xs">
              <tr>
                <th class="py-2 px-3">Description</th>
                <th class="py-2 px-2 w-16 text-center">Qty</th>
                <th class="py-2 px-2 w-24 text-right">Unit Rate</th>
                <th class="py-2 px-3 w-24 text-right">Total</th>
                <th class="py-2 px-2 w-8 text-center"></th>
              </tr>
            </thead>
            <tbody id="${toolId}_itemsTbody" class="divide-y divide-workspace-border/50 text-workspace-text">
              <!-- Dynamically populated -->
            </tbody>
          </table>
        </div>
      </div>

      <!-- Summary & Totals -->
      <div class="flex flex-col sm:flex-row justify-between items-start gap-3 p-3.5 rounded-xl border border-workspace-border bg-workspace-bg">
        <div class="w-full sm:w-1/2 space-y-1">
          <label for="${toolId}_notes" class="text-xs font-mono text-workspace-muted">Notes / Payment Terms</label>
          <textarea id="${toolId}_notes" rows="2" class="w-full bg-workspace-surface border border-workspace-border rounded-lg p-2 text-workspace-text text-xs focus:border-workspace-accent focus:outline-hidden" placeholder="Payment due within 14 days via Wire Transfer or Stripe. Thank you for your business!"></textarea>
        </div>
        <div class="w-full sm:w-1/2 space-y-1.5 font-mono text-xs">
          <div class="flex justify-between text-workspace-muted">
            <span>Subtotal:</span>
            <span id="${toolId}_subtotal">$0.00</span>
          </div>
          <div class="flex justify-between items-center text-workspace-muted">
            <span class="flex items-center gap-1">Tax / VAT (%): <input type="number" id="${toolId}_taxRate" class="w-12 bg-workspace-surface border border-workspace-border rounded px-1 text-center text-workspace-text text-xs" value="0" min="0" max="100" aria-label="Tax or VAT, percent" /></span>
            <span id="${toolId}_taxAmount">$0.00</span>
          </div>
          <div class="flex justify-between items-center text-workspace-muted">
            <span class="flex items-center gap-1">Discount: <input type="number" id="${toolId}_discount" class="w-16 bg-workspace-surface border border-workspace-border rounded px-1 text-center text-workspace-text text-xs" value="0" min="0" aria-label="Discount" /></span>
            <span id="${toolId}_discountDisplay">-$0.00</span>
          </div>
          <div class="flex justify-between text-sm font-semibold text-white border-t border-workspace-border pt-1.5">
            <span>Balance Due:</span>
            <span id="${toolId}_grandTotal" class="text-workspace-accent">$0.00</span>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center space-x-2 pt-1">
        <button id="${toolId}_btnExportXlsx" class="flex-1 bg-workspace-accent hover:bg-workspace-accent/90 text-black font-semibold py-2.5 px-4 rounded-xl shadow-lg transition flex items-center justify-center space-x-2 text-xs">
          <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
          </svg>
          <span>Download Excel (.xlsx)</span>
        </button>
        <button id="${toolId}_btnPrintPdf" class="px-5 py-2.5 rounded-xl border border-workspace-border bg-workspace-surface hover:bg-workspace-border text-workspace-text font-semibold transition text-xs flex items-center gap-1.5">
          <svg aria-hidden="true" class="w-4 h-4 text-workspace-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/>
          </svg>
          <span>Print / PDF</span>
        </button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const fromName = document.getElementById(`${toolId}_fromName`);
    const fromEmail = document.getElementById(`${toolId}_fromEmail`);
    const toName = document.getElementById(`${toolId}_toName`);
    const toEmail = document.getElementById(`${toolId}_toEmail`);
    const invNumber = document.getElementById(`${toolId}_invNumber`);
    const currency = document.getElementById(`${toolId}_currency`);
    const issueDate = document.getElementById(`${toolId}_issueDate`);
    const dueDate = document.getElementById(`${toolId}_dueDate`);
    const btnAddItem = document.getElementById(`${toolId}_btnAddItem`);
    const itemsTbody = document.getElementById(`${toolId}_itemsTbody`);
    const notes = document.getElementById(`${toolId}_notes`);
    const taxRate = document.getElementById(`${toolId}_taxRate`);
    const discount = document.getElementById(`${toolId}_discount`);
    const subtotalEl = document.getElementById(`${toolId}_subtotal`);
    const taxAmountEl = document.getElementById(`${toolId}_taxAmount`);
    const discountDisplayEl = document.getElementById(`${toolId}_discountDisplay`);
    const grandTotalEl = document.getElementById(`${toolId}_grandTotal`);
    const btnExportXlsx = document.getElementById(`${toolId}_btnExportXlsx`);
    const btnPrintPdf = document.getElementById(`${toolId}_btnPrintPdf`);

    // Set default dates
    const now = new Date();
    const localIso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
    issueDate.value = localIso(now);
    const due = new Date();
    due.setDate(now.getDate() + 14);
    dueDate.value = localIso(due);

    let items = [
      { desc: '', qty: 1, rate: null },
      { desc: '', qty: 1, rate: null }
    ];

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

    function renderItems() {
      itemsTbody.replaceChildren();
      items.forEach((item, index) => {
        const tr = document.createElement('tr');
        const curr = currency.value;
        const lineTotal = (item.qty * item.rate).toFixed(2);
        tr.innerHTML = `
          <td class="py-1.5 px-2" data-label="Description">
            <input type="text" class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-workspace-text text-xs item-desc" data-index="${index}" value="${escapeHtml(item.desc)}" placeholder="Item description" aria-label="Item ${index + 1} description" />
          </td>
          <td class="py-1.5 px-1" data-label="Qty">
            <input type="number" min="0" step="any" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-center text-workspace-text text-xs item-qty font-mono tabular-nums" data-index="${index}" value="${Number(item.qty) || 0}" aria-label="Item ${index + 1} quantity" />
          </td>
          <td class="py-1.5 px-1" data-label="Unit rate">
            <input type="number" min="0" step="any" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-right text-workspace-text text-xs item-rate font-mono tabular-nums" data-index="${index}" value="${item.rate === null ? '' : Number(item.rate) || 0}" placeholder="0.00" aria-label="Item ${index + 1} unit rate" />
          </td>
          <td data-label="Total" class="line-total py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-workspace-accent">
            ${escapeHtml(curr)}${Number(lineTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </td>
          <td class="py-1.5 px-1 text-center">
            <button class="text-red-400 hover:text-red-300 font-semibold p-1 btn-del" data-index="${index}" title="Remove item" aria-label="Remove item ${index + 1}">×</button>
          </td>
        `;
        itemsTbody.appendChild(tr);
      });

      calculateTotals();
    }

    // Used by the page and the Excel file, so both show the same amounts.
    function invoiceTotals() {
      let sub = 0;
      items.forEach(i => {
        sub += (Number(i.qty) || 0) * (Number(i.rate) || 0);
      });

      // Discount comes off before tax, as on a normal invoice.
      const tRate = Math.max(0, Number(taxRate.value) || 0);
      const discAmt = Math.max(0, Math.min(Number(discount.value) || 0, sub));
      const taxAmt = ((sub - discAmt) * tRate) / 100;
      const total = Math.max(0, sub - discAmt + taxAmt);
      return { sub, tRate, discAmt, taxAmt, total };
    }

    function calculateTotals() {
      const curr = currency.value;
      const { sub, discAmt, taxAmt, total } = invoiceTotals();

      subtotalEl.textContent = `${curr}${sub.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      taxAmountEl.textContent = `${curr}${taxAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      discountDisplayEl.textContent = `-${curr}${discAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      grandTotalEl.textContent = `${curr}${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    itemsTbody.addEventListener('input', (e) => {
      const idx = e.target.dataset.index;
      if (idx === undefined) return;
      if (e.target.classList.contains('item-desc')) items[idx].desc = e.target.value;
      if (e.target.classList.contains('item-qty')) items[idx].qty = Number(e.target.value) || 0;
      if (e.target.classList.contains('item-rate')) items[idx].rate = Number(e.target.value) || 0;
      // Update this row's total in place: re-rendering the table would drop focus after every keystroke.
      const totalCell = e.target.closest('tr') && e.target.closest('tr').querySelector('.line-total');
      if (totalCell) {
        const lineTotal = (Number(items[idx].qty) || 0) * (Number(items[idx].rate) || 0);
        totalCell.textContent = `${currency.value}${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }
      calculateTotals();
    });

    itemsTbody.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-del')) {
        const idx = parseInt(e.target.dataset.index);
        items.splice(idx, 1);
        if (items.length === 0) items.push({ desc: '', qty: 1, rate: null });
        renderItems();
      }
    });

    btnAddItem.addEventListener('click', () => {
      items.push({ desc: '', qty: 1, rate: null });
      renderItems();
    });

    taxRate.addEventListener('input', calculateTotals);
    discount.addEventListener('input', calculateTotals);
    currency.addEventListener('change', renderItems);

    btnExportXlsx.addEventListener('click', async () => {
      try {
        const XLSX = await ensureXlsx();
        const curr = currency.value;
        const aoa = [
          ['INVOICE', '', '', '', invNumber.value || 'INV-001'],
          ['Date:', issueDate.value, '', 'Due Date:', dueDate.value],
          [''],
          ['FROM:', fromName.value, '', 'BILLED TO:', toName.value],
          ['Email:', fromEmail.value, '', 'Email:', toEmail.value],
          [''],
          ['#', 'Description', 'Quantity', 'Unit Price (' + curr + ')', 'Line Total (' + curr + ')']
        ];

        let startRow = 8;
        items.forEach((item, i) => {
          const rowNum = startRow + i;
          aoa.push([
            i + 1,
            item.desc,
            item.qty,
            item.rate,
            { t: 'n', f: `C${rowNum}*D${rowNum}`, v: (Number(item.qty) || 0) * (Number(item.rate) || 0) } // Active Excel formula!
          ]);
        });

        const endRow = startRow + items.length - 1;
        const { sub, tRate, discAmt, taxAmt, total } = invoiceTotals();
        aoa.push(['']);
        aoa.push(['', '', '', 'Subtotal:', { t: 'n', f: `SUM(E${startRow}:E${endRow})`, v: sub }]);
        aoa.push(['', '', '', 'Discount:', discAmt]);
        aoa.push(['', '', '', `Tax (${tRate}%):`, { t: 'n', f: `(E${endRow + 2}-E${endRow + 3})*${tRate / 100}`, v: taxAmt }]);
        aoa.push(['', '', '', 'TOTAL DUE:', { t: 'n', f: `E${endRow + 2}-E${endRow + 3}+E${endRow + 4}`, v: total }]);
        aoa.push(['']);
        aoa.push(['Notes & Terms:']);
        aoa.push([notes.value]);

        const ws = XLSX.utils.aoa_to_sheet(aoa);
        // Money shows with two decimals, as on the page; the cells keep their exact values.
        Object.keys(ws).filter(k => /^[DE]\d+$/.test(k) && Number(k.slice(1)) >= startRow && ws[k].t === 'n').forEach(k => { ws[k].z = '#,##0.00'; });
        ws['!cols'] = [{ wch: 6 }, { wch: 38 }, { wch: 12 }, { wch: 16 }, { wch: 18 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
        XLSX.writeFile(wb, `${invNumber.value || 'invoice'}.xlsx`);
      } catch (err) {
        showToast('The Excel file could not be made: ' + err.message, 'error');
      }
    });

    const PRINT_CSS = `
      .tk-print-sheet { display: none; }
      @media print {
        @page { margin: 16mm; }
        html, body.tk-printing { background: #fff !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; }
        body.tk-printing > *:not(.tk-print-sheet) { display: none !important; }
        body.tk-printing::before, body.tk-printing::after { display: none !important; }
        .tk-print-sheet { display: block; font: 11pt/1.45 Arial, Helvetica, sans-serif; color: #000; background: #fff; }
        .tk-print-sheet h1 { font: 700 22pt/1.2 Arial, Helvetica, sans-serif; margin: 0 0 4mm; color: #000; }
        .tk-print-sheet p { margin: 0; color: #000; overflow-wrap: anywhere; white-space: pre-line; }
        .tk-print-sheet .pair { display: flex; gap: 12mm; margin-bottom: 8mm; }
        .tk-print-sheet .pair > div { flex: 1; min-width: 0; }
        .tk-print-sheet table { width: 100%; border-collapse: collapse; }
        .tk-print-sheet thead { display: table-header-group; }
        .tk-print-sheet tr, .tk-print-sheet .totals, .tk-print-sheet .notes { break-inside: avoid; }
        .tk-print-sheet th, .tk-print-sheet td { padding: 2mm; text-align: right; vertical-align: top; border-bottom: 1px solid #bbb; color: #000; white-space: nowrap; }
        .tk-print-sheet th { border-bottom: 2px solid #000; }
        .tk-print-sheet :is(th, td):first-child { text-align: left; white-space: normal; overflow-wrap: anywhere; }
        .tk-print-sheet .totals { margin: 6mm 0 0 auto; width: 80mm; }
        .tk-print-sheet .totals p { display: flex; justify-content: space-between; padding: 1mm 2mm; }
        .tk-print-sheet .totals p:last-child { border-top: 2px solid #000; font-weight: 700; font-size: 13pt; }
        .tk-print-sheet .notes { margin-top: 10mm; }
      }`;

    // The sheet is built with textContent only, so nothing typed into the form can become HTML.
    function buildPrintSheet() {
      const el = (tag, text, cls) => {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (cls) node.className = cls;
        return node;
      };
      const box = (cls, ...children) => { const d = el('div', '', cls); d.append(...children); return d; };
      const strong = (text) => { const p = el('p'); p.append(el('strong', text)); return p; };
      const row = (label, value) => { const p = el('p'); p.append(el('span', label), el('span', value)); return p; };
      const money = (n) => currency.value + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      const sheet = el('div', '', 'tk-print-sheet');
      const style = el('style', PRINT_CSS);
      const table = el('table');
      const head = el('tr');
      ['Description', 'Qty', 'Unit rate', 'Total'].forEach(h => head.append(el('th', h)));
      const thead = el('thead');
      thead.append(head);
      const tbody = el('tbody');
      items.forEach(i => {
        const tr = el('tr');
        const qty = Number(i.qty) || 0;
        const rate = Number(i.rate) || 0;
        [i.desc, String(qty), money(rate), money(qty * rate)].forEach(v => tr.append(el('td', v)));
        tbody.append(tr);
      });
      table.append(thead, tbody);

      const totals = box('totals', row('Subtotal', subtotalEl.textContent));
      if (Number(discount.value)) totals.append(row('Discount', discountDisplayEl.textContent));
      if (Number(taxRate.value)) totals.append(row(`Tax / VAT (${Number(taxRate.value)}%)`, taxAmountEl.textContent));
      totals.append(row('Balance due', grandTotalEl.textContent));

      sheet.append(
        style,
        el('h1', 'Invoice'),
        box('pair', box('', strong('Invoice number'), el('p', invNumber.value)), box('', strong('Issue date'), el('p', issueDate.value)), box('', strong('Due date'), el('p', dueDate.value))),
        box('pair', box('', strong('From'), el('p', fromName.value), el('p', fromEmail.value)), box('', strong('Billed to'), el('p', toName.value), el('p', toEmail.value))),
        table,
        totals
      );
      if (notes.value.trim()) sheet.append(box('notes', strong('Notes'), el('p', notes.value)));
      return sheet;
    }

    btnPrintPdf.addEventListener('click', () => {
      document.querySelectorAll('.tk-print-sheet').forEach(n => n.remove());
      const sheet = buildPrintSheet();
      const pageTitle = document.title;
      document.body.append(sheet);
      document.body.classList.add('tk-printing');
      // Browsers suggest the page title as the PDF file name.
      document.title = invNumber.value.trim() || 'Invoice';
      window.addEventListener('afterprint', () => {
        sheet.remove();
        document.body.classList.remove('tk-printing');
        document.title = pageTitle;
      }, { once: true });
      window.print();
    });

    renderItems();
  }
});
