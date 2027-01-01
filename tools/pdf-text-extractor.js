// Tool: pdf-text-extractor (Client-Side PDF Text & Markdown Extractor with WebAssembly OCR)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-text-extractor'] = Object.assign(window.TOOLS_REGISTRY['pdf-text-extractor'] || {}, {
  id: 'pdf-text-extractor',
  name: 'PDF Text & Markdown Extractor',
  category: 'PDF',
  standaloneUrl: '/pdf-text-extractor',
  description: 'Extract plain text from PDF files, with English text recognition for scanned pages.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="application/pdf" class="hidden" aria-label="Choose a PDF" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your PDF here</div>
          <p class="tk-drop-hint">Read on this device, never uploaded</p>
        </div>
        <button type="button">Choose a PDF</button>
      </div>

      <!-- Controls -->
      <div class="space-y-2 bg-workspace-bg/60 p-2 rounded-xl border border-workspace-border">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <label class="flex items-center gap-1.5 text-workspace-text cursor-pointer">
            <input type="checkbox" id="${toolId}_chkHeaders" checked class="rounded text-workspace-accent focus:ring-0">
            <span>Page Separators</span>
          </label>
          <label class="flex items-center gap-1.5 text-workspace-text cursor-pointer text-workspace-accent">
            <input type="checkbox" id="${toolId}_chkOcr" class="rounded text-workspace-accent focus:ring-0">
            <span>Auto-OCR Scanned Pages (WebAssembly)</span>
          </label>
          <div class="flex items-center gap-2">
            <span id="${toolId}_statsBadge" class="text-workspace-muted">0 pages • 0 words</span>
          </div>
        </div>
      </div>

      <!-- Output Text Area -->
      <div class="flex-1 flex flex-col min-h-[140px] bg-workspace-bg border border-workspace-border rounded-xl p-2 font-mono">
        <div class="flex items-center justify-between text-xs text-workspace-muted mb-1 pb-1 border-b border-workspace-border">
          <span>Extracted Text</span>
          <button id="${toolId}_btnCopy" disabled class="text-workspace-accent hover:underline disabled:opacity-40">Copy to Clipboard</button>
        </div>
        <textarea id="${toolId}_output" aria-label="Extracted text" readonly placeholder="Extracted text will appear here..." class="w-full flex-1 bg-transparent text-workspace-text text-xs focus:outline-none resize-none font-mono"></textarea>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a PDF document</span>
        <div class="flex items-center gap-2">
          <button id="${toolId}_btnDownloadTxt" disabled class="px-2.5 py-1.5 rounded-lg border border-workspace-border text-workspace-text hover:bg-workspace-surface disabled:opacity-40 transition">Download .txt</button>
          <button id="${toolId}_btnDownloadMd" disabled class="px-3 py-1.5 rounded-lg bg-workspace-accent text-workspace-bg font-semibold hover:brightness-110 disabled:opacity-40 transition">Download .md</button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const chkHeaders = document.getElementById(`${toolId}_chkHeaders`);
    const chkOcr = document.getElementById(`${toolId}_chkOcr`);
    const statsBadge = document.getElementById(`${toolId}_statsBadge`);
    const output = document.getElementById(`${toolId}_output`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);
    const btnDownloadTxt = document.getElementById(`${toolId}_btnDownloadTxt`);
    const btnDownloadMd = document.getElementById(`${toolId}_btnDownloadMd`);
    const status = document.getElementById(`${toolId}_status`);

    let extractedPages = [];
    let latestRun = 0;
    let originalBaseName = 'document';
    const ensurePdfJs = () => window.ensurePdfJs();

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
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['pdf']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      // A new file replaces the old result at once and stops the previous run.
      const run = ++latestRun;
      extractedPages = [];
      statsBadge.textContent = '0 pages • 0 words';
      btnCopy.disabled = true;
      btnDownloadTxt.disabled = true;
      btnDownloadMd.disabled = true;
      status.textContent = 'Extracting text...';
      fileName.textContent = file.name;
      originalBaseName = file.name.replace(/\.[^/.]+$/, "");
      output.value = 'Processing PDF pages...';

      try {
        const pdfjs = await ensurePdfJs();
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data: arrayBuffer, isEvalSupported: false, cMapUrl: '/vendor/pdfjs/cmaps/', cMapPacked: true });
        const pdf = await loadingTask.promise;

        const pages = [];
        let ocrWorker = null;
        let ocrProblem = '';

        for (let i = 1; i <= pdf.numPages && run === latestRun; i++) {
          status.textContent = `Extracting page ${i} of ${pdf.numPages}...`;
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          
          let pageText = joinTextItems(textContent.items);

          // If page has no text layer or user requested OCR
          if ((!pageText.trim() || chkOcr.checked) && typeof window !== 'undefined') {
            try {
              status.textContent = `Running WebAssembly OCR on page ${i} of ${pdf.numPages}...`;
              if (!ocrWorker) {
                const tesseract = await ensureTesseract();
                ocrWorker = await tesseract.createWorker('eng');
              }
              const viewport = page.getViewport({ scale: 2.0 });
              const canvas = document.createElement('canvas');
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              const ctx = canvas.getContext('2d');
              await page.render({ canvasContext: ctx, viewport }).promise;

              const { data } = await ocrWorker.recognize(canvas);
              if (data && data.text) {
                pageText = data.text;
              }
            } catch(ocrErr) {
              ocrProblem = ocrWorker ? 'Text recognition failed on some pages' : 'Text recognition could not be loaded';
              console.warn('OCR error on page ' + i, ocrErr);
            }
          }

          pages.push(pageText.trim());
        }

        if (ocrWorker) {
          await ocrWorker.terminate();
        }

        if (run !== latestRun) return;
        extractedPages = pages;
        renderOutput();
        status.textContent = ocrProblem || 'Text extracted successfully';
      } catch (err) {
        if (run !== latestRun) return;
        status.textContent = 'Error: ' + err.message;
        output.value = 'Failed to extract text from this PDF.';
      }
    }

    // pdf.js often splits one word into several pieces: add a space only where there is a visible gap.
    function joinTextItems(items) {
      let text = '';
      let prev;
      for (const item of items) {
        if (!item.str) continue;
        const x = item.transform[4];
        const y = item.transform[5];
        if (prev) {
          const size = Math.hypot(item.transform[2], item.transform[3]) || 10;
          const prevX = prev.transform[4];
          // Distance between the two pieces, whichever side the next one is on (right-to-left text).
          const gap = Math.max(x - (prevX + prev.width), prevX - (x + item.width));
          if (Math.abs(y - prev.transform[5]) > 5) text += '\n';
          else if (gap > size * 0.15 && !/\s$/.test(text) && !/^\s/.test(item.str)) text += ' ';
        }
        text += item.str;
        prev = item;
      }
      return text;
    }

    function renderOutput() {
      if (!extractedPages.length) return;
      const withHeaders = chkHeaders.checked;

      let fullText = '';
      extractedPages.forEach((pText, idx) => {
        if (withHeaders) {
          fullText += `--- Page ${idx + 1} ---\n\n`;
        }
        fullText += (pText || '[Empty or Unscanned Page]') + '\n\n';
      });

      output.value = fullText.trim();
      const words = extractedPages.join(' ').split(/\s+/).filter(Boolean).length;
      statsBadge.textContent = `${extractedPages.length} pages • ${words} words`;

      btnCopy.disabled = !fullText;
      btnDownloadTxt.disabled = !fullText;
      btnDownloadMd.disabled = !fullText;
    }

    chkHeaders.addEventListener('change', renderOutput);

    btnCopy.addEventListener('click', () => {
      if (!output.value) return;
      navigator.clipboard.writeText(output.value);
      btnCopy.textContent = 'Copied!';
      setTimeout(() => { btnCopy.textContent = 'Copy to Clipboard'; }, 1500);
    });

    btnDownloadTxt.addEventListener('click', () => {
      if (!output.value) return;
      const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${originalBaseName}_extracted.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    btnDownloadMd.addEventListener('click', () => {
      if (!output.value) return;
      const blob = new Blob([output.value], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${originalBaseName}_extracted.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }
});
