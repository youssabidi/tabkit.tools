// Tool: exif-metadata-stripper
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['exif-metadata-stripper'] = Object.assign(window.TOOLS_REGISTRY['exif-metadata-stripper'] || {}, {
  id: 'exif-metadata-stripper',
  name: 'Photo EXIF & Privacy Metadata Stripper',
  category: 'Privacy & Security',
  description: 'Strip hidden GPS coordinates, camera serial numbers, and device metadata from photos before sharing.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div id="${toolId}_dropzone" class="border-2 border-dashed border-workspace-border hover:border-workspace-accent/60 rounded-xl p-3 text-center cursor-pointer bg-workspace-bg transition-colors flex flex-col items-center justify-center space-y-1">
        <input type="file" id="${toolId}_fileInput" accept="image/*" class="hidden" aria-label="file Input" />
        <svg aria-hidden="true" class="w-6 h-6 text-workspace-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
        <span id="${toolId}_fileName" class="text-xs font-mono text-workspace-text truncate max-w-[200px]">Click or Drop Photo to Clean</span>
        <span class="text-xs text-workspace-muted">Strips GPS, Camera Model, Timestamp</span>
      </div>

      <!-- Checklist of metadata stripped -->
      <div class="space-y-1.5 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border text-xs font-mono">
        <div class="text-xs font-semibold text-workspace-muted">Sanitization Status</div>
        <div class="flex items-center gap-2 text-workspace-text">
          <span class="w-1.5 h-1.5 rounded-full bg-workspace-accent"></span>
          <span>GPS Geolocation Coordinates: <strong class="text-workspace-accent">Stripped</strong></span>
        </div>
        <div class="flex items-center gap-2 text-workspace-text">
          <span class="w-1.5 h-1.5 rounded-full bg-workspace-accent"></span>
          <span>Camera & Lens Model / Serial: <strong class="text-workspace-accent">Stripped</strong></span>
        </div>
        <div class="flex items-center gap-2 text-workspace-text">
          <span class="w-1.5 h-1.5 rounded-full bg-workspace-accent"></span>
          <span>Timestamp & Software History: <strong class="text-workspace-accent">Stripped</strong></span>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">100% Local Sandbox</span>
        <button id="${toolId}_btnDownload" disabled class="px-3 py-1 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition">Download Sanitized</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const status = document.getElementById(`${toolId}_status`);
    const btnDownload = document.getElementById(`${toolId}_btnDownload`);

    let cleanedBlob = null;
    let cleanedExt = 'jpg';
    let originalName = 'sanitized-photo';

    function cleanPhoto(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, []);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      if (!file || !file.type.startsWith('image/')) return;
      fileName.textContent = file.name;
      originalName = file.name.replace(/\.[^/.]+$/, "");
      status.textContent = 'Sanitizing pixels...';

      // Keep a format that can hold transparency: PNG/GIF -> PNG, WebP -> WebP, everything else -> JPEG.
      const keepsAlpha = file.type === 'image/png' || file.type === 'image/gif';
      const isWebp = file.type === 'image/webp';
      const outMime = keepsAlpha ? 'image/png' : (isWebp ? 'image/webp' : 'image/jpeg');
      cleanedExt = keepsAlpha ? 'png' : (isWebp ? 'webp' : 'jpg');

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => {
          status.textContent = 'Could not read this image';
          if (typeof showToast !== 'undefined') showToast('Your browser cannot read this image (damaged file, or a format like HEIC). Save it as JPG or PNG first.', 'error');
        };
        img.onload = () => {
          // Re-render to offscreen canvas to completely discard EXIF/IPTC/XMP headers
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (outMime === 'image/jpeg') {
            // JPEG has no transparency; without this, see-through pixels turn black.
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0);

          canvas.toBlob((blob) => {
            cleanedBlob = blob;
            status.textContent = 'Sanitized & Ready';
            btnDownload.disabled = false;
            if (typeof showToast !== 'undefined') showToast('Metadata stripped successfully!');
          }, outMime, 0.95);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    if (dropzone && fileInput) {
      dropzone.onclick = () => fileInput.click();
      fileInput.onchange = (e) => cleanPhoto(e.target.files[0]);

      dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); };
      dropzone.ondragleave = () => dropzone.classList.remove('border-workspace-accent');
      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('border-workspace-accent');
        if (e.dataTransfer.files.length) cleanPhoto(e.dataTransfer.files[0]);
      };
    }

    if (btnDownload) {
      btnDownload.onclick = () => {
        if (!cleanedBlob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(cleanedBlob);
        a.download = `${originalName}-clean.${cleanedExt}`;
        a.click();
        URL.revokeObjectURL(a.href);
      };
    }
  }
});
