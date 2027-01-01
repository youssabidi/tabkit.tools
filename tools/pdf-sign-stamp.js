// Tool: pdf-sign-stamp (Client-Side PDF Signature & Stamp Tool)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-sign-stamp'] = Object.assign(window.TOOLS_REGISTRY['pdf-sign-stamp'] || {}, {
  id: 'pdf-sign-stamp',
  name: 'PDF Signature & Stamp',
  category: 'PDF',
  standaloneUrl: '/pdf-sign-stamp',
  description: 'Draw your signature and stamp it on the first, last or every page of a PDF.',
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

      <!-- Signature Pad Area -->
      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <div class="flex items-center justify-between text-xs font-mono">
          <span class="text-workspace-muted">Draw Signature Below:</span>
          <div class="flex items-center gap-2">
            <button id="${toolId}_btnClearSign" type="button" class="text-workspace-muted hover:text-red-400">Clear Pad</button>
          </div>
        </div>

        <div class="bg-white rounded-lg border border-workspace-border overflow-hidden h-24 relative cursor-crosshair">
          <canvas id="${toolId}_sigCanvas" class="w-full h-full block"></canvas>
          <div id="${toolId}_sigPlaceholder" class="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-600 font-mono text-xs">
            Sign with mouse or finger here
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
          <div>
            <label for="${toolId}_pageSelect" class="text-workspace-muted block mb-0.5">Target Page:</label>
            <select id="${toolId}_pageSelect" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none disabled:opacity-50">
              <option value="last">Last Page</option>
              <option value="1">Page 1</option>
              <option value="all">All Pages</option>
            </select>
          </div>
          <div>
            <label for="${toolId}_positionSelect" class="text-workspace-muted block mb-0.5">Stamp Position:</label>
            <select id="${toolId}_positionSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1.5 py-1 text-xs text-workspace-text focus:outline-none">
              <option value="bottom-right" selected>Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="bottom-center">Bottom Center</option>
              <option value="center">Center</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a PDF to sign</span>
        <button id="${toolId}_btnSign" disabled class="px-3 py-1.5 rounded-lg bg-workspace-accent text-workspace-bg font-semibold hover:brightness-110 disabled:opacity-40 transition shadow-sm">Stamp & Download PDF</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const sigCanvas = document.getElementById(`${toolId}_sigCanvas`);
    const sigPlaceholder = document.getElementById(`${toolId}_sigPlaceholder`);
    const btnClearSign = document.getElementById(`${toolId}_btnClearSign`);
    const pageSelect = document.getElementById(`${toolId}_pageSelect`);
    const positionSelect = document.getElementById(`${toolId}_positionSelect`);
    const btnSign = document.getElementById(`${toolId}_btnSign`);
    const status = document.getElementById(`${toolId}_status`);

    let currentFile = null;
    let isDrawing = false;
    let hasSignature = false;
    let strokeStart = null;
    let latestLoad = 0;
    let originalBaseName = 'signed_doc';

    function ensurePdfLib() {
      return new Promise((resolve, reject) => {
        if (window.PDFLib) return resolve(window.PDFLib);
        const script = document.createElement('script');
        script.src = '/pdf-lib.min.js';
        script.onload = () => resolve(window.PDFLib);
        script.onerror = () => reject(new Error('Failed to load PDF-Lib.'));
        document.head.appendChild(script);
      });
    }

    // The drawn strokes alone, cut out of the empty pad around them.
    function cropInk() {
      const { width, height } = sigCanvas;
      const data = sigCanvas.getContext('2d').getImageData(0, 0, width, height).data;
      let left = width, top = height, right = -1, bottom = -1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (data[(y * width + x) * 4 + 3] === 0) continue;
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
      if (right < 0) return null;
      const pad = 4;
      left = Math.max(0, left - pad);
      top = Math.max(0, top - pad);
      const ink = document.createElement('canvas');
      ink.width = Math.min(width, right + pad + 1) - left;
      ink.height = Math.min(height, bottom + pad + 1) - top;
      ink.getContext('2d').drawImage(sigCanvas, left, top, ink.width, ink.height, 0, 0, ink.width, ink.height);
      return ink;
    }

    // Set up canvas resolution; again whenever the pad changes size, keeping the signature's shape.
    function initCanvas() {
      const rect = sigCanvas.getBoundingClientRect();
      const w = Math.round(rect.width * 2);
      const h = Math.round(rect.height * 2);
      if (!w || !h || (sigCanvas.width === w && sigCanvas.height === h)) return;
      const old = hasSignature ? cropInk() : null;
      sigCanvas.width = w;
      sigCanvas.height = h;
      const ctx = sigCanvas.getContext('2d');
      ctx.scale(2, 2);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (old) {
        const fit = Math.min(1, w / old.width, h / old.height);
        ctx.drawImage(old, (w - old.width * fit) / 4, (h - old.height * fit) / 4, old.width * fit / 2, old.height * fit / 2);
      }
    }
    new ResizeObserver(initCanvas).observe(sigCanvas);

    function getCoords(e) {
      const rect = sigCanvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      // The drawing context is scaled by 2, so bitmap size / 2 is its coordinate space.
      return {
        x: (clientX - rect.left) * (sigCanvas.width / 2) / rect.width,
        y: (clientY - rect.top) * (sigCanvas.height / 2) / rect.height
      };
    }

    function startDraw(e) {
      e.preventDefault();
      isDrawing = true;
      const ctx = sigCanvas.getContext('2d');
      const pos = getCoords(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      strokeStart = pos;
    }

    function draw(e) {
      if (!isDrawing) return;
      e.preventDefault();
      const ctx = sigCanvas.getContext('2d');
      const pos = getCoords(e);
      // A click or tap alone is not a signature: wait for the pointer to move.
      if (strokeStart) {
        if (Math.hypot(pos.x - strokeStart.x, pos.y - strokeStart.y) < 3) return;
        strokeStart = null;
        hasSignature = true;
        sigPlaceholder.classList.add('hidden');
        checkReady();
      }
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }

    function stopDraw(e) {
      if (isDrawing) {
        isDrawing = false;
        checkReady();
      }
    }

    sigCanvas.addEventListener('mousedown', startDraw);
    sigCanvas.addEventListener('mousemove', draw);
    sigCanvas.addEventListener('mouseup', stopDraw);
    sigCanvas.addEventListener('mouseleave', stopDraw);

    sigCanvas.addEventListener('touchstart', startDraw, { passive: false });
    sigCanvas.addEventListener('touchmove', draw, { passive: false });
    sigCanvas.addEventListener('touchend', stopDraw);

    btnClearSign.addEventListener('click', () => {
      const ctx = sigCanvas.getContext('2d');
      ctx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      hasSignature = false;
      sigPlaceholder.classList.remove('hidden');
      checkReady();
    });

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
      const load = ++latestLoad;
      currentFile = null;
      pageSelect.disabled = true;
      checkReady();
      fileName.textContent = file.name;
      status.textContent = 'Reading PDF...';
      let problem = '';
      try {
        const lib = await ensurePdfLib();
        const doc = await lib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        if (doc.isEncrypted) problem = 'This PDF is protected. Save an unlocked copy first.';
        else doc.getPageCount();
      } catch (err) {
        console.error(err);
        problem = 'This file could not be read';
      }
      if (load !== latestLoad) return;
      if (problem) {
        status.textContent = problem;
        if (typeof showToast === 'function') showToast(problem, 'error');
        return;
      }
      currentFile = file;
      originalBaseName = file.name.replace(/\.[^/.]+$/, "");
      pageSelect.disabled = false;
      status.textContent = 'PDF loaded. Sign above and stamp.';
      checkReady();
    }

    function checkReady() {
      btnSign.disabled = !(currentFile && hasSignature);
    }

    btnSign.addEventListener('click', async () => {
      if (!currentFile || !hasSignature) return;
      status.textContent = 'Stamping signature onto PDF...';

      try {
        const PDFLib = await ensurePdfLib();
        const arrayBuffer = await currentFile.arrayBuffer();
        const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer);

        // Export signature canvas as PNG bytes
        const ink = cropInk();
        const sigPngDataUrl = ink.toDataURL('image/png');
        const sigImage = await pdfDoc.embedPng(sigPngDataUrl);

        const pages = pdfDoc.getPages();
        const targetOption = pageSelect.value;
        const targetPages = [];

        if (targetOption === 'last') targetPages.push(pages[pages.length - 1]);
        else if (targetOption === '1') targetPages.push(pages[0]);
        else if (targetOption === 'all') targetPages.push(...pages);

        const pos = positionSelect.value;
        // Fit the strokes into 150 x 60 pt; a small mark is not blown up past 0.75 pt per pixel.
        const fit = Math.min(150 / ink.width, 60 / ink.height, 0.75);
        const sigWidth = ink.width * fit;
        const sigHeight = ink.height * fit;

        targetPages.forEach(p => {
          const { width, height, angle, at } = pdfVisiblePage(p);
          let x = width - sigWidth - 40;
          let y = 40;

          if (pos === 'bottom-left') {
            x = 40;
            y = 40;
          } else if (pos === 'bottom-center') {
            x = (width - sigWidth) / 2;
            y = 40;
          } else if (pos === 'center') {
            x = (width - sigWidth) / 2;
            y = (height - sigHeight) / 2;
          }

          p.drawImage(sigImage, {
            ...at(x, y),
            rotate: PDFLib.degrees(angle),
            width: sigWidth,
            height: sigHeight
          });
        });

        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${originalBaseName}_signed.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        status.textContent = 'Signed PDF downloaded!';
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      }
    });
  }
});
