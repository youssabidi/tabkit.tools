// Tool: pdf-page-numberer (Client-Side PDF Page Numbering & Pagination Tool)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-page-numberer'] = Object.assign(window.TOOLS_REGISTRY['pdf-page-numberer'] || {}, {
  id: 'pdf-page-numberer',
  name: 'PDF Page Numberer',
  category: 'PDF',
  standaloneUrl: '/pdf-page-numberer',
  description: 'Add page numbers, pagination headers, or footers to PDF documents.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="application/pdf" class="hidden" aria-label="Choose a PDF" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your PDF here</div>
          <p id="${toolId}_pageMeta" class="tk-drop-hint">Read on this device, never uploaded</p>
        </div>
        <button type="button">Choose a PDF</button>
      </div>

      <!-- Settings Grid -->
      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border text-xs font-mono">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="${toolId}_formatSelect" class="text-workspace-muted block mb-0.5">Format:</label>
            <select id="${toolId}_formatSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none focus:border-workspace-accent">
              <option value="page_n_of_total" selected>Page {n} of {total}</option>
              <option value="n_slash_total">{n} / {total}</option>
              <option value="n_only">{n}</option>
              <option value="hyphen_n">- {n} -</option>
            </select>
          </div>
          <div>
            <label for="${toolId}_posSelect" class="text-workspace-muted block mb-0.5">Position:</label>
            <select id="${toolId}_posSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none focus:border-workspace-accent">
              <option value="bottom-center" selected>Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="top-right">Top Right</option>
            </select>
          </div>
        </div>

        <div class="flex items-center justify-between pt-1 border-t border-workspace-border">
          <label class="flex items-center gap-1.5 cursor-pointer text-workspace-text">
            <input type="checkbox" id="${toolId}_skipFirst" class="accent-workspace-accent" />
            <span>Skip 1st Page (Cover)</span>
          </label>
          <div class="flex items-center gap-1">
            <span class="text-workspace-muted">Start At:</span>
            <input type="number" inputmode="numeric" pattern="[0-9]*" id="${toolId}_startNum" value="1" min="1" max="999" class="w-12 bg-workspace-surface border border-workspace-border rounded px-1 py-0.5 text-center text-workspace-text focus:outline-none" aria-label="start Num" />
          </div>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a PDF</span>
        <button id="${toolId}_btnPaginate" disabled class="px-3.5 py-1.5 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Add Numbers & Save</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const pageMeta = document.getElementById(`${toolId}_pageMeta`);
    const formatSelect = document.getElementById(`${toolId}_formatSelect`);
    const posSelect = document.getElementById(`${toolId}_posSelect`);
    const skipFirst = document.getElementById(`${toolId}_skipFirst`);
    const startNum = document.getElementById(`${toolId}_startNum`);
    const status = document.getElementById(`${toolId}_status`);
    const btnPaginate = document.getElementById(`${toolId}_btnPaginate`);

    let pdfBytes = null;
    let totalPages = 0;
    let originalName = 'document';

    function ensurePdfLib() {
      return new Promise((resolve, reject) => {
        if (window.PDFLib) return resolve(window.PDFLib);
        const script = document.createElement('script');
        script.src = '/pdf-lib.min.js';
        script.onload = () => resolve(window.PDFLib);
        script.onerror = () => {
          if (status) status.textContent = 'Error: Failed to load PDF engine';
          reject(new Error('Failed to load PDF engine'));
        };
        document.head.appendChild(script);
      });
    }

    dropzone.onclick = () => fileInput.click();
    dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); };
    dropzone.ondragleave = () => dropzone.classList.remove('border-workspace-accent');
    dropzone.ondrop = (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-workspace-accent');
      if (e.dataTransfer.files?.length) handleFile(e.dataTransfer.files[0]);
    };

    fileInput.onchange = (e) => {
      if (e.target.files?.length) handleFile(e.target.files[0]);
    };

    async function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['pdf']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        if (typeof showToast !== 'undefined') showToast('Please select a valid PDF', 'error');
        return;
      }

      status.textContent = 'Loading document...';
      originalName = file.name.replace(/\.pdf$/i, '');
      fileName.textContent = file.name;
      pdfBytes = null;
      pageMeta.textContent = '';
      btnPaginate.disabled = true;

      try {
        const lib = await ensurePdfLib();
        pdfBytes = await file.arrayBuffer();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true });

        // The pages of a protected PDF are encrypted, so saving here would damage the file.
        if (doc.isEncrypted) {
          pdfBytes = null;
          pageMeta.textContent = 'Protected PDF: save an unlocked copy first';
          status.textContent = 'Protected PDF';
          btnPaginate.disabled = true;
          if (typeof showToast !== 'undefined') showToast('This PDF is protected. Save an unlocked copy first.', 'error');
          return;
        }
        totalPages = doc.getPageCount();

        pageMeta.textContent = `${totalPages} page${totalPages === 1 ? '' : 's'} • ${(file.size / 1024).toFixed(1)} KB`;
        btnPaginate.disabled = false;
        status.textContent = `Ready (${totalPages} pages)`;
        if (typeof showToast !== 'undefined') showToast(`Loaded ${totalPages} pages`);
      } catch (err) {
        console.error(err);
        status.textContent = 'Failed to load PDF';
        pdfBytes = null;
        pageMeta.textContent = 'This file could not be read';
        btnPaginate.disabled = true;
      }
    }

    btnPaginate.onclick = async () => {
      if (!pdfBytes) return;
      status.textContent = 'Adding page numbers...';
      btnPaginate.disabled = true;

      try {
        const lib = await ensurePdfLib();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const font = await doc.embedFont(lib.StandardFonts.Helvetica);
        const count = doc.getPageCount();
        const skipCover = skipFirst.checked;
        const initialNum = Math.max(1, parseInt(startNum.value, 10) || 1);
        startNum.value = initialNum;
        const fmt = formatSelect.value;
        const pos = posSelect.value;

        const effectiveTotal = skipCover ? count - 1 : count;
        if (effectiveTotal < 1) {
          status.textContent = 'No pages to number: the only page is the cover';
          if (typeof showToast !== 'undefined') showToast('No pages to number: the only page is the cover', 'error');
          btnPaginate.disabled = false;
          return;
        }
        const lastNum = initialNum + effectiveTotal - 1;
        let currentNum = initialNum;

        for (let i = 0; i < count; i++) {
          if (skipCover && i === 0) continue;

          const page = doc.getPage(i);
          const { width, height, angle, at } = pdfVisiblePage(page);
          const fontSize = 10;

          let label = '';
          if (fmt === 'page_n_of_total') label = `Page ${currentNum} of ${lastNum}`;
          else if (fmt === 'n_slash_total') label = `${currentNum} / ${lastNum}`;
          else if (fmt === 'n_only') label = `${currentNum}`;
          else if (fmt === 'hyphen_n') label = `- ${currentNum} -`;

          const textWidth = font.widthOfTextAtSize(label, fontSize);
          const textHeight = font.heightAtSize(fontSize);

          let x = 0;
          let y = 0;
          const margin = 28;

          if (pos === 'bottom-center') {
            x = (width - textWidth) / 2;
            y = margin;
          } else if (pos === 'bottom-right') {
            x = width - textWidth - margin;
            y = margin;
          } else if (pos === 'bottom-left') {
            x = margin;
            y = margin;
          } else if (pos === 'top-right') {
            x = width - textWidth - margin;
            y = height - textHeight - margin;
          }

          page.drawText(label, {
            ...at(x, y),
            rotate: lib.degrees(angle),
            size: fontSize,
            font: font,
            color: lib.rgb(0.35, 0.4, 0.45)
          });

          currentNum++;
        }

        const paginatedBytes = await doc.save();
        const blob = new Blob([paginatedBytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${originalName}-numbered.pdf`;
        a.click();
        URL.revokeObjectURL(a.href);

        status.textContent = `Numbered ${effectiveTotal} page${effectiveTotal === 1 ? '' : 's'}!`;
        btnPaginate.disabled = false;
        if (typeof showToast !== 'undefined') showToast(`Successfully added page numbers!`);
      } catch (err) {
        console.error(err);
        status.textContent = 'Pagination failed';
        btnPaginate.disabled = false;
        if (typeof showToast !== 'undefined') showToast('Failed to paginate PDF', 'error');
      }
    };
  }
});
