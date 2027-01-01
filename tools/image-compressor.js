// Tool: image-compressor (Batch & Single Image Compressor)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['image-compressor'] = Object.assign(window.TOOLS_REGISTRY['image-compressor'] || {}, {
  id: 'image-compressor',
  name: 'Image Compressor & WebP',
  category: 'Images',
  standaloneUrl: '/image-compressor',
  description: 'Batch compress PNG, JPEG, and WebP images with dimension scaling.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="image/*" multiple class="hidden" aria-label="Choose images" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your images here</div>
          <p class="tk-drop-hint">PNG, JPG or WebP. One image or several.</p>
        </div>
        <button type="button">Choose images</button>
      </div>

      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span class="text-workspace-muted">Quality: <strong id="${toolId}_qualityLabel" class="text-workspace-accent">80%</strong></span>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-workspace-muted">Scale:</span>
            <select id="${toolId}_scale" aria-label="Scale" class="bg-workspace-surface border border-workspace-border rounded px-1.5 py-0.5 text-xs text-workspace-text font-mono focus:outline-none">
              <option value="1">100% (Original)</option>
              <option value="0.75">75% Size</option>
              <option value="0.5">50% Size</option>
              <option value="0.25">25% Size</option>
            </select>
            <select id="${toolId}_format" aria-label="Output format" class="bg-workspace-surface border border-workspace-border rounded px-1.5 py-0.5 text-xs text-workspace-accent font-mono focus:outline-none">
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
            </select>
          </div>
        </div>
        <input id="${toolId}_quality" type="range" min="10" max="100" value="80" class="w-full accent-workspace-accent h-1.5 bg-workspace-border rounded-lg cursor-pointer" aria-label="quality" />
      </div>

      <div id="${toolId}_batchList" class="hidden max-h-20 overflow-y-auto space-y-1 bg-workspace-bg p-1.5 rounded-lg border border-workspace-border text-xs font-mono"></div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_stats" class="text-workspace-muted text-xs">No files selected</span>
        <div class="flex items-center gap-1.5">
          <button id="${toolId}_btnDownload" disabled class="px-3 py-1 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition">Download</button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const quality = document.getElementById(`${toolId}_quality`);
    const qualityLabel = document.getElementById(`${toolId}_qualityLabel`);
    const format = document.getElementById(`${toolId}_format`);
    const scale = document.getElementById(`${toolId}_scale`);
    const stats = document.getElementById(`${toolId}_stats`);
    const btnDownload = document.getElementById(`${toolId}_btnDownload`);
    const batchList = document.getElementById(`${toolId}_batchList`);

    let fileQueue = [];
    let processedResults = [];
    let latestRun = 0;
    let rejected = 0;

    function formatBytes(bytes) {
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / 1048576).toFixed(2) + ' MB';
    }

    async function processQueue() {
      if (fileQueue.length === 0) return;
      // Moving the slider starts a new run; an older run stops as soon as it notices.
      const run = ++latestRun;
      const results = [];
      processedResults = [];
      btnDownload.disabled = true;
      const qVal = parseInt(quality.value, 10) / 100;
      const fmt = format.value;
      const scaleVal = parseFloat(scale.value || '1');

      if (batchList) {
        batchList.innerHTML = '<div class="text-workspace-muted text-center py-1">Compressing images locally...</div>';
        batchList.classList.remove('hidden');
      }

      let totalOrig = 0;
      let totalComp = 0;
      let unreadable = 0;
      let tooLarge = 0;
      let animationsLost = 0;
      let shrunk = '';

      for (let i = 0; i < fileQueue.length; i++) {
        const file = fileQueue[i];

        const objUrl = URL.createObjectURL(file);
        const img = await new Promise((resolve) => {
          const image = new Image();
          image.onload = () => { URL.revokeObjectURL(objUrl); resolve(image); };
          image.onerror = () => { URL.revokeObjectURL(objUrl); resolve(null); };
          image.src = objUrl;
        });
        if (run !== latestRun) return;
        if (!img) { unreadable++; continue; }

        const canvas = document.createElement('canvas');
        let width = Math.round(img.width * scaleVal);
        let height = Math.round(img.height * scaleVal);
        // A WebP cannot be wider or taller than 16383 px; the browser would cut the picture off.
        if (fmt === 'image/webp' && Math.max(width, height) > 16383) {
          const fit = 16383 / Math.max(width, height);
          width = Math.max(1, Math.floor(width * fit));
          height = Math.max(1, Math.floor(height * fit));
          shrunk = `${width} x ${height} px`;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (fmt === 'image/jpeg') {
          // JPEG has no transparency; without this, see-through pixels turn black.
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let blob = await new Promise(resolve => canvas.toBlob(resolve, fmt, qVal));
        if (run !== latestRun) return;
        if (!blob) { tooLarge++; continue; }

        const baseName = file.name.replace(/\.[^/.]+$/, "");
        let ext = fmt === 'image/webp' ? '.webp' : (fmt === 'image/jpeg' ? '.jpg' : '.png');
        let name = `${baseName}-compressed${ext}`;
        // Re-encoding an already small file can make it bigger; same format at full size -> keep the original.
        if (blob.size >= file.size && scaleVal === 1 && file.type === fmt) {
          blob = file;
          name = file.name;
        }
        const animated = file.type === 'image/gif' || (file.type === 'image/webp' && (await file.slice(12, 40).text()).includes('ANIM'));
        if (run !== latestRun) return;
        if (animated && blob !== file) animationsLost++;
        totalOrig += file.size;
        totalComp += blob.size;
        results.push({ name, blob, origSize: file.size, compSize: blob.size, kept: blob === file });
      }

      processedResults = results;
      // Render batch list preview
      if (batchList) {
        batchList.innerHTML = processedResults.map((r, idx) => `
          <div class="flex items-center justify-between p-1 rounded bg-workspace-surface/50 border border-workspace-border">
            <span class="truncate max-w-[130px] text-workspace-text">${escapeHtml(r.name)}</span>
            <span class="text-workspace-accent font-semibold">${r.kept ? 'Already smaller as is' : `${formatBytes(r.origSize)} → ${formatBytes(r.compSize)}${r.compSize > r.origSize ? ` (${Math.round((r.compSize / r.origSize - 1) * 100)}% bigger)` : ''}`}</span>
          </div>
        `).join('');
      }

      if (typeof showToast !== 'undefined') {
        const skipped = unreadable + rejected;
        if (skipped) showToast(`${skipped} file(s) skipped: damaged or unsupported format (like HEIC).`, 'error');
        if (tooLarge) showToast(`${tooLarge} file(s) too large for this browser. Choose a smaller scale.`, 'error');
        if (shrunk) showToast(`Resized to ${shrunk}: WebP cannot be larger than 16383 px.`, 'info');
        if (animationsLost) showToast('Animation is not kept: only one still frame is saved.', 'info');
      }
      const savedPct = totalOrig ? Math.round((1 - (totalComp / totalOrig)) * 100) : 0;
      stats.textContent = `${processedResults.length} file(s) • ${savedPct < 0 ? `${-savedPct}% bigger` : `Saved ${savedPct}%`}`;
      btnDownload.disabled = processedResults.length === 0;
      btnDownload.textContent = processedResults.length > 1 ? `Save All (${processedResults.length})` : 'Download';
    }

    function handleFiles(files) {
      if (typeof validateInputFile === 'function') {
        const list = Array.from(files || []);
        const bad = list.map(f => validateInputFile(f, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, [])).find(r => !r.valid);
        if (bad) { if (typeof showToast === 'function') showToast(bad.error, 'error'); return; }
      }
      if (!files || files.length === 0) return;
      fileQueue = Array.from(files).filter(f => f.type.startsWith('image/'));
      rejected = files.length - fileQueue.length;
      if (fileQueue.length === 0) {
        // Drop the earlier result, so it is not mistaken for this file's.
        latestRun++;
        processedResults = [];
        btnDownload.disabled = true;
        btnDownload.textContent = 'Download';
        batchList.classList.add('hidden');
        stats.textContent = 'No files selected';
        fileName.textContent = 'Drop your images here';
        if (typeof showToast === 'function') showToast('This file type is not supported. Use PNG, JPG or WebP (save HEIC as JPG first).', 'error');
        return;
      }

      fileName.textContent = fileQueue.length === 1 ? fileQueue[0].name : `${fileQueue.length} images selected`;
      processQueue();
    }

    if (dropzone && fileInput) {
      dropzone.onclick = () => fileInput.click();
      fileInput.onchange = (e) => handleFiles(e.target.files);

      dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); };
      dropzone.ondragleave = () => dropzone.classList.remove('border-workspace-accent');
      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('border-workspace-accent');
        if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
      };
    }

    quality.oninput = (e) => {
      qualityLabel.textContent = e.target.value + '%';
      processQueue();
    };
    format.onchange = () => processQueue();
    scale.onchange = () => processQueue();

    btnDownload.onclick = () => {
      if (processedResults.length === 0) return;
      processedResults.forEach((res, i) => {
        setTimeout(() => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(res.blob);
          a.download = res.name;
          a.click();
          URL.revokeObjectURL(a.href);
        }, i * 200);
      });
      if (typeof showToast !== 'undefined') showToast(`Downloaded ${processedResults.length} compressed image(s)!`);
    };
  }
});
