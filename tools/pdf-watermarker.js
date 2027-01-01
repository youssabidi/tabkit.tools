// Tool: pdf-watermarker (Client-Side PDF Watermark & Stamp Tool)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-watermarker'] = Object.assign(window.TOOLS_REGISTRY['pdf-watermarker'] || {}, {
  id: 'pdf-watermarker',
  name: 'PDF Watermark & Stamp',
  category: 'PDF',
  standaloneUrl: '/pdf-watermarker',
  description: 'Stamp custom text or diagonal watermark overlays onto every page of a PDF document.',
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

      <!-- Watermark Settings -->
      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <!-- Text Input & Presets -->
        <div>
          <label for="${toolId}_textInput" class="text-xs font-mono text-workspace-muted block mb-1">Watermark Text:</label>
          <input id="${toolId}_textInput" type="text" value="CONFIDENTIAL" placeholder="e.g. DRAFT, CONFIDENTIAL, COPY" class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2.5 py-1 text-xs font-mono text-workspace-text focus:border-workspace-accent focus:outline-none mb-1.5" aria-label="e.g. DRAFT, CONFIDENTIAL, COPY" />
          <div class="flex flex-wrap gap-1" id="${toolId}_presetChips">
            <button type="button" class="preset-chip text-xs font-mono px-1.5 py-0.5 rounded bg-workspace-surface border border-workspace-border hover:border-workspace-accent text-workspace-muted hover:text-workspace-accent">CONFIDENTIAL</button>
            <button type="button" class="preset-chip text-xs font-mono px-1.5 py-0.5 rounded bg-workspace-surface border border-workspace-border hover:border-workspace-accent text-workspace-muted hover:text-workspace-accent">DRAFT</button>
            <button type="button" class="preset-chip text-xs font-mono px-1.5 py-0.5 rounded bg-workspace-surface border border-workspace-border hover:border-workspace-accent text-workspace-muted hover:text-workspace-accent">COPY</button>
            <button type="button" class="preset-chip text-xs font-mono px-1.5 py-0.5 rounded bg-workspace-surface border border-workspace-border hover:border-workspace-accent text-workspace-muted hover:text-workspace-accent">FOR REVIEW</button>
          </div>
        </div>

        <!-- Controls: Opacity & Angle & Color -->
        <div class="grid grid-cols-3 gap-2 pt-1 border-t border-workspace-border text-xs font-mono">
          <div>
            <label class="text-workspace-muted block mb-0.5">Opacity: <span id="${toolId}_opacityLabel" class="text-workspace-text">25%</span></label>
            <input id="${toolId}_opacityRange" type="range" min="10" max="75" value="25" class="w-full accent-workspace-accent cursor-pointer" aria-label="opacity Range" />
          </div>
          <div>
            <label for="${toolId}_colorSelect" class="text-workspace-muted block mb-0.5">Color:</label>
            <select id="${toolId}_colorSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1 py-1 text-xs text-workspace-text focus:outline-none">
              <option value="red" selected>Red</option>
              <option value="gray">Gray</option>
              <option value="blue">Blue</option>
              <option value="emerald">Emerald</option>
            </select>
          </div>
          <div>
            <label for="${toolId}_styleSelect" class="text-workspace-muted block mb-0.5">Style:</label>
            <select id="${toolId}_styleSelect" class="w-full bg-workspace-surface border border-workspace-border rounded px-1 py-1 text-xs text-workspace-text focus:outline-none">
              <option value="diagonal" selected>Diagonal (45°)</option>
              <option value="horizontal">Horizontal</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Select a PDF</span>
        <button id="${toolId}_btnApply" disabled class="px-3.5 py-1.5 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Stamp & Save</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const pageMeta = document.getElementById(`${toolId}_pageMeta`);
    const textInput = document.getElementById(`${toolId}_textInput`);
    const presetChips = document.getElementById(`${toolId}_presetChips`);
    const opacityRange = document.getElementById(`${toolId}_opacityRange`);
    const opacityLabel = document.getElementById(`${toolId}_opacityLabel`);
    const colorSelect = document.getElementById(`${toolId}_colorSelect`);
    const styleSelect = document.getElementById(`${toolId}_styleSelect`);
    const status = document.getElementById(`${toolId}_status`);
    const btnApply = document.getElementById(`${toolId}_btnApply`);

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

    presetChips.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        textInput.value = btn.textContent;
      };
    });

    opacityRange.oninput = () => {
      opacityLabel.textContent = opacityRange.value + '%';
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
      btnApply.disabled = true;

      try {
        const lib = await ensurePdfLib();
        pdfBytes = await file.arrayBuffer();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true });

        // The pages of a protected PDF are encrypted, so saving here would damage the file.
        if (doc.isEncrypted) {
          pdfBytes = null;
          pageMeta.textContent = 'Protected PDF: save an unlocked copy first';
          status.textContent = 'Protected PDF';
          btnApply.disabled = true;
          if (typeof showToast !== 'undefined') showToast('This PDF is protected. Save an unlocked copy first.', 'error');
          return;
        }
        totalPages = doc.getPageCount();

        pageMeta.textContent = `${totalPages} page${totalPages === 1 ? '' : 's'} • ${(file.size / 1024).toFixed(1)} KB`;
        btnApply.disabled = false;
        status.textContent = `Ready (${totalPages} pages)`;
        if (typeof showToast !== 'undefined') showToast(`Loaded ${totalPages} pages`);
      } catch (err) {
        console.error(err);
        status.textContent = 'Failed to load PDF';
        pdfBytes = null;
        pageMeta.textContent = 'This file could not be read';
        btnApply.disabled = true;
      }
    }

    // Same colours as the text version below, as CSS.
    function drawTextPicture(text, colorName) {
      const css = { red: 'rgb(230,51,51)', gray: 'rgb(128,128,128)', blue: 'rgb(51,115,230)', emerald: 'rgb(15,184,128)' };
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const lineHeight = 1.4;
      let px = 200;
      const fontOf = () => `bold ${px}px Helvetica, Arial, sans-serif`;
      ctx.font = fontOf();
      px = Math.min(px, px * 4000 / ctx.measureText(text).width); // stay within canvas limits
      ctx.font = fontOf();
      canvas.width = Math.ceil(ctx.measureText(text).width + px * 0.2);
      canvas.height = Math.ceil(px * lineHeight);
      ctx.font = fontOf();
      ctx.fillStyle = css[colorName] || css.red;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
      const drawn = ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 0);
      if (!drawn) {
        const err = new Error('Nothing was drawn for the watermark text');
        err.userMessage = 'This text cannot be drawn. Try different characters.';
        throw err;
      }
      return { dataUrl: canvas.toDataURL('image/png'), ratio: canvas.width / canvas.height, lineHeight };
    }

    btnApply.onclick = async () => {
      if (!pdfBytes) return;
      const stampText = textInput.value.trim();
      if (!stampText) {
        if (typeof showToast !== 'undefined') showToast('Enter watermark text', 'error');
        return;
      }

      status.textContent = 'Applying watermark...';
      btnApply.disabled = true;

      try {
        const lib = await ensurePdfLib();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const font = await doc.embedFont(lib.StandardFonts.HelveticaBold);
        const count = doc.getPageCount();

        // The built-in PDF font covers Latin text only. Anything else is drawn by the browser
        // on a canvas and placed on the page as a picture.
        let picture = null;
        try {
          font.encodeText(stampText);
        } catch (e) {
          picture = drawTextPicture(stampText, colorSelect.value);
        }
        const image = picture && await doc.embedPng(picture.dataUrl);
        const widthAt = (size) => picture ? size * picture.ratio * picture.lineHeight : font.widthOfTextAtSize(stampText, size);
        const heightAt = (size) => picture ? size * picture.lineHeight : font.heightAtSize(size);

        // Color mapping
        const colors = {
          red: lib.rgb(0.9, 0.2, 0.2),
          gray: lib.rgb(0.5, 0.5, 0.5),
          blue: lib.rgb(0.2, 0.45, 0.9),
          emerald: lib.rgb(0.06, 0.72, 0.5)
        };
        const chosenColor = colors[colorSelect.value] || colors.red;
        const opacity = parseFloat(opacityRange.value) / 100;
        const isDiagonal = styleSelect.value === 'diagonal';

        for (let i = 0; i < count; i++) {
          const page = doc.getPage(i);
          const { width, height, angle, at } = pdfVisiblePage(page);
          
          // Adaptive font size based on page width; longer text gets smaller letters so that all of it fits.
          const side = Math.min(width, height);
          const fullSize = side / 8;
          const fullWidth = widthAt(fullSize);
          const needed = isDiagonal ? (fullWidth + heightAt(fullSize)) / Math.SQRT2 / side : fullWidth / width;
          const fontSize = fullSize * Math.min(1, 0.95 / needed);
          const textWidth = widthAt(fontSize);
          const textHeight = heightAt(fontSize);
          const stamp = (x, y, rotation) => {
            const place = { ...at(x, y), opacity: opacity, rotate: lib.degrees(rotation) };
            if (image) page.drawImage(image, { ...place, width: textWidth, height: textHeight });
            else page.drawText(stampText, { ...place, size: fontSize, font: font, color: chosenColor });
          };

          if (isDiagonal) {
            // Center of the page
            const centerX = width / 2;
            const centerY = height / 2;
            const angleDeg = 45;
            const angleRad = (angleDeg * Math.PI) / 180;

            // Offset to rotate around the text's visual center
            const x = centerX - (textWidth / 2) * Math.cos(angleRad) + (textHeight / 2) * Math.sin(angleRad);
            const y = centerY - (textWidth / 2) * Math.sin(angleRad) - (textHeight / 2) * Math.cos(angleRad);

            stamp(x, y, angleDeg + angle);
          } else {
            stamp((width - textWidth) / 2, (height - textHeight) / 2, angle);
          }
        }

        const watermarkedBytes = await doc.save();
        const blob = new Blob([watermarkedBytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${originalName}-watermarked.pdf`;
        a.click();
        URL.revokeObjectURL(a.href);

        status.textContent = `Watermarked ${count} pages!`;
        btnApply.disabled = false;
        if (typeof showToast !== 'undefined') showToast(`Successfully watermarked ${count} pages!`);
      } catch (err) {
        console.error(err);
        status.textContent = 'Watermarking failed';
        btnApply.disabled = false;
        if (typeof showToast !== 'undefined') showToast(err.userMessage || 'Failed to apply watermark', 'error');
      }
    };
  }
});
