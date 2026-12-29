// Tool: exif-metadata-stripper
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['exif-metadata-stripper'] = Object.assign(window.TOOLS_REGISTRY['exif-metadata-stripper'] || {}, {
  id: 'exif-metadata-stripper',
  name: 'Photo EXIF & Privacy Metadata Stripper',
  category: 'Privacy & Security',
  description: 'Strip hidden GPS coordinates, camera serial numbers, and device metadata from photos before sharing.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="image/*" class="hidden" aria-label="Choose a photo" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your photo here</div>
          <p class="tk-drop-hint">Removes the location, camera model and time taken.</p>
        </div>
        <button type="button">Choose a photo</button>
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

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Runs in your browser</span>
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
    let latestPhoto = 0;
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
      // The previous photo must not be offered under this name; a slower earlier photo is ignored.
      const photo = ++latestPhoto;
      cleanedBlob = null;
      btnDownload.disabled = true;

      // Keep a format that can hold transparency: PNG/GIF -> PNG, WebP -> WebP, everything else -> JPEG.
      const keepsAlpha = file.type === 'image/png' || file.type === 'image/gif';
      const isWebp = file.type === 'image/webp';
      const outMime = keepsAlpha ? 'image/png' : (isWebp ? 'image/webp' : 'image/jpeg');
      cleanedExt = keepsAlpha ? 'png' : (isWebp ? 'webp' : 'jpg');

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => {
          if (photo !== latestPhoto) return;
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
            if (photo !== latestPhoto) return;
            if (!blob) { status.textContent = 'Could not read this image'; return; }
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
