// Tool: image-to-base64 (Image to Base64 & Data URI Generator)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['image-to-base64'] = Object.assign(window.TOOLS_REGISTRY['image-to-base64'] || {}, {
  id: 'image-to-base64',
  name: 'Image to Base64 (Data URI) Generator',
  category: 'Images',
  standaloneUrl: '/image-to-base64',
  description: 'Convert PNG, JPG, or SVG images into copy-pasteable Base64 Data URIs, HTML tags, and CSS snippets.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="image/*" class="hidden" aria-label="Choose an image" />
        <div class="tk-drop-text">
          <div id="${toolId}_fileName" class="tk-drop-title">Drop your image here</div>
          <p class="tk-drop-hint">PNG, SVG, JPG or WebP.</p>
        </div>
        <button type="button">Choose an image</button>
      </div>

      <div class="flex-1 min-h-[110px] space-y-1.5">
        <div class="flex items-center justify-between text-xs font-mono text-workspace-muted">
          <span>Output Format:</span>
          <select id="${toolId}_mode" aria-label="Output format" class="bg-workspace-surface border border-workspace-border rounded px-1.5 py-0.5 text-xs text-workspace-accent font-mono focus:outline-none">
            <option value="raw">Raw Data URI</option>
            <option value="html">HTML &lt;img&gt; Tag</option>
            <option value="css">CSS background-image</option>
          </select>
        </div>
        <textarea id="${toolId}_output" aria-label="Base64 output" readonly class="w-full h-24 bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:outline-none resize-none select-text break-all" placeholder="data:image/png;base64,..."></textarea>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_stats" class="text-workspace-muted text-xs">No file loaded</span>
        <button id="${toolId}_btnCopy" disabled class="px-3 py-1 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition">Copy URI</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const output = document.getElementById(`${toolId}_output`);
    const mode = document.getElementById(`${toolId}_mode`);
    const stats = document.getElementById(`${toolId}_stats`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);

    let rawDataUri = '';

    function updateOutput() {
      if (!rawDataUri) return;
      const m = mode.value;
      if (m === 'raw') {
        output.value = rawDataUri;
      } else if (m === 'html') {
        output.value = `<img src="${rawDataUri}" alt="embedded image" />`;
      } else if (m === 'css') {
        output.value = `background-image: url("${rawDataUri}");`;
      }
    }

    function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, []);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        // Drop the earlier result, so it is not mistaken for this file's.
        rawDataUri = '';
        output.value = '';
        btnCopy.disabled = true;
        stats.textContent = 'No file loaded';
        fileName.textContent = 'File type not supported';
        if (typeof showToast === 'function') showToast('This file type is not supported. Use an image such as PNG, JPG, WebP or SVG (save HEIC as JPG first).', 'error');
        return;
      }
      fileName.textContent = file.name;
      const reader = new FileReader();
      reader.onload = (e) => {
        rawDataUri = e.target.result;
        updateOutput();
        const kb = (rawDataUri.length / 1024).toFixed(1);
        stats.textContent = `${kb} KB Base64 string`;
        btnCopy.disabled = false;
        if (typeof showToast !== 'undefined') showToast('Converted to Base64!');
      };
      reader.readAsDataURL(file);
    }

    if (dropzone && fileInput) {
      dropzone.onclick = () => fileInput.click();
      fileInput.onchange = (e) => handleFile(e.target.files[0]);
      dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); };
      dropzone.ondragleave = () => dropzone.classList.remove('border-workspace-accent');
      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('border-workspace-accent');
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
      };
    }

    mode.onchange = () => updateOutput();

    btnCopy.onclick = () => {
      if (!output.value) return;
      navigator.clipboard.writeText(output.value);
      if (typeof showToast !== 'undefined') showToast('Copied Base64 snippet!');
    };
  }
});
