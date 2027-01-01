// Tool: pdf-metadata-editor (Client-Side PDF Metadata Inspector & Stripper)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-metadata-editor'] = Object.assign(window.TOOLS_REGISTRY['pdf-metadata-editor'] || {}, {
  id: 'pdf-metadata-editor',
  name: 'PDF Metadata Inspector & Stripper',
  category: 'PDF',
  standaloneUrl: '/pdf-metadata-editor',
  description: 'View, edit or clear the title, author, subject, keywords and creator fields of a PDF file.',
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

      <!-- Metadata Fields Grid -->
      <div class="space-y-2 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border flex-1 flex flex-col min-h-[140px]">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="${toolId}_metaTitle" class="text-xs font-mono text-workspace-muted block">Title:</label>
            <input id="${toolId}_metaTitle" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
          <div>
            <label for="${toolId}_metaAuthor" class="text-xs font-mono text-workspace-muted block">Author:</label>
            <input id="${toolId}_metaAuthor" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="${toolId}_metaSubject" class="text-xs font-mono text-workspace-muted block">Subject:</label>
            <input id="${toolId}_metaSubject" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
          <div>
            <label for="${toolId}_metaKeywords" class="text-xs font-mono text-workspace-muted block">Keywords:</label>
            <input id="${toolId}_metaKeywords" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="${toolId}_metaCreator" class="text-xs font-mono text-workspace-muted block">Creator Application:</label>
            <input id="${toolId}_metaCreator" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
          <div>
            <label for="${toolId}_metaProducer" class="text-xs font-mono text-workspace-muted block">PDF Producer:</label>
            <input id="${toolId}_metaProducer" type="text" placeholder="Not set" disabled class="w-full bg-workspace-surface border border-workspace-border rounded px-2 py-1 text-xs font-mono text-workspace-text focus:outline-none focus:border-workspace-accent disabled:opacity-40" aria-label="Not set" />
          </div>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono gap-2">
        <button id="${toolId}_btnStrip" disabled class="px-2.5 py-1.5 bg-workspace-danger/15 border border-workspace-danger/40 text-workspace-danger disabled:opacity-30 disabled:border-transparent hover:bg-workspace-danger hover:text-white rounded-lg transition text-xs font-semibold">Clear all fields</button>
        <button id="${toolId}_btnSave" disabled class="px-3.5 py-1.5 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Save PDF</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const pageMeta = document.getElementById(`${toolId}_pageMeta`);
    const metaTitle = document.getElementById(`${toolId}_metaTitle`);
    const metaAuthor = document.getElementById(`${toolId}_metaAuthor`);
    const metaSubject = document.getElementById(`${toolId}_metaSubject`);
    const metaKeywords = document.getElementById(`${toolId}_metaKeywords`);
    const metaCreator = document.getElementById(`${toolId}_metaCreator`);
    const metaProducer = document.getElementById(`${toolId}_metaProducer`);
    const btnStrip = document.getElementById(`${toolId}_btnStrip`);
    const btnSave = document.getElementById(`${toolId}_btnSave`);

    let pdfBytes = null;
    let originalName = 'document';
    let clearAll = false;

    function ensurePdfLib() {
      return new Promise((resolve, reject) => {
        if (window.PDFLib) return resolve(window.PDFLib);
        const script = document.createElement('script');
        script.src = '/pdf-lib.min.js';
        script.onload = () => resolve(window.PDFLib);
        script.onerror = () => reject(new Error('Failed to load PDF engine'));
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

      originalName = file.name.replace(/\.pdf$/i, '');
      fileName.textContent = file.name;
      // Forget the previous file before reading the new one.
      pdfBytes = null;
      pageMeta.textContent = '';
      [metaTitle, metaAuthor, metaSubject, metaKeywords, metaCreator, metaProducer].forEach(input => {
        input.value = '';
        input.disabled = true;
      });
      btnStrip.disabled = true;
      btnSave.disabled = true;

      try {
        const lib = await ensurePdfLib();
        pdfBytes = await file.arrayBuffer();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });

        // The details in a protected PDF are encrypted, so saving here would damage the file.
        if (doc.isEncrypted) {
          pdfBytes = null;
          pageMeta.textContent = 'Protected PDF: save an unlocked copy first';
          [metaTitle, metaAuthor, metaSubject, metaKeywords, metaCreator, metaProducer].forEach(input => {
            input.value = '';
            input.disabled = true;
          });
          btnStrip.disabled = true;
          btnSave.disabled = true;
          if (typeof showToast !== 'undefined') showToast('This PDF is protected. Save an unlocked copy first.', 'error');
          return;
        }

        clearAll = false;
        pageMeta.textContent = `${doc.getPageCount()} pages • ${(file.size / 1024).toFixed(1)} KB`;

        metaTitle.value = doc.getTitle() || '';
        metaAuthor.value = doc.getAuthor() || '';
        metaSubject.value = doc.getSubject() || '';
        metaKeywords.value = doc.getKeywords() || '';
        metaCreator.value = doc.getCreator() || '';
        metaProducer.value = doc.getProducer() || '';

        [metaTitle, metaAuthor, metaSubject, metaKeywords, metaCreator, metaProducer].forEach(input => {
          input.disabled = false;
        });

        btnStrip.disabled = false;
        btnSave.disabled = false;
        if (typeof showToast !== 'undefined') showToast('Extracted document metadata');
      } catch (err) {
        console.error(err);
        pdfBytes = null;
        pageMeta.textContent = 'This file could not be read';
        if (typeof showToast !== 'undefined') showToast('Failed to parse metadata', 'error');
      }
    }

    // Many PDFs hold a second copy of these details in XMP streams, and pdf-lib writes back every
    // object it has read, used or not. So: unlink the XMP, then drop everything the file no longer uses.
    function removeHiddenCopies(lib, doc) {
      const { PDFName, PDFDict, PDFArray, PDFRef, PDFStream } = lib;
      const ctx = doc.context;
      const metadata = PDFName.of('Metadata');
      const used = new Set();
      const queue = [ctx.trailerInfo.Root, ctx.trailerInfo.Info];
      while (queue.length) {
        let obj = queue.pop();
        if (obj instanceof PDFRef) {
          if (used.has(obj)) continue;
          used.add(obj);
          obj = ctx.lookup(obj);
        }
        const dict = obj instanceof PDFStream ? obj.dict : obj;
        if (dict instanceof PDFDict) {
          dict.delete(metadata);
          dict.values().forEach(v => queue.push(v));
        } else if (obj instanceof PDFArray) {
          obj.asArray().forEach(v => queue.push(v));
        }
      }
      ctx.enumerateIndirectObjects().forEach(([ref]) => { if (!used.has(ref)) ctx.delete(ref); });
    }

    btnStrip.onclick = async () => {
      clearAll = true;
      metaTitle.value = '';
      metaAuthor.value = '';
      metaSubject.value = '';
      metaKeywords.value = '';
      metaCreator.value = '';
      metaProducer.value = '';
      if (typeof showToast !== 'undefined') showToast('Cleared fields! Click "Save PDF" to export.');
    };

    btnSave.onclick = async () => {
      if (!pdfBytes) return;
      btnSave.disabled = true;

      try {
        const lib = await ensurePdfLib();
        const doc = await lib.PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });

        const ctx = doc.context;
        // "Clear all fields" also drops the dates and any custom fields.
        if (clearAll) ctx.trailerInfo.Info = undefined;
        const info = ctx.trailerInfo.Info && ctx.lookup(ctx.trailerInfo.Info);
        const fields = [
          ['Title', metaTitle, v => doc.setTitle(v)],
          ['Author', metaAuthor, v => doc.setAuthor(v)],
          ['Subject', metaSubject, v => doc.setSubject(v)],
          ['Keywords', metaKeywords, v => doc.setKeywords([v])],
          ['Creator', metaCreator, v => doc.setCreator(v)],
          ['Producer', metaProducer, v => doc.setProducer(v)]
        ];
        fields.forEach(([key, box, set]) => {
          const value = box.value.trim();
          if (value) set(value);
          else if (info instanceof lib.PDFDict) info.delete(lib.PDFName.of(key));
        });
        removeHiddenCopies(lib, doc);

        const savedBytes = await doc.save();
        const blob = new Blob([savedBytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${originalName}-clean.pdf`;
        a.click();
        URL.revokeObjectURL(a.href);

        btnSave.disabled = false;
        if (typeof showToast !== 'undefined') showToast('PDF metadata updated and exported!');
      } catch (err) {
        console.error(err);
        btnSave.disabled = false;
        if (typeof showToast !== 'undefined') showToast('Failed to save metadata', 'error');
      }
    };
  }
});
