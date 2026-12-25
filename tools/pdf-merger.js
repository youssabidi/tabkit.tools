// Tool: pdf-merger (Client-Side PDF Merger & Combiner)

// Bookmarks of one source file as a plain tree. pageRefs[i] is the merged copy of source page i.
// Only bookmarks that open a page (or hold ones that do) are kept: web links and scripts are left out.
function readPdfBookmarks(lib, srcDoc, pageRefs) {
  const { PDFName, PDFDict, PDFArray, PDFString, PDFHexString, PDFNumber, PDFNull } = lib;
  const name = (n) => PDFName.of(n);
  const ctx = srcDoc.context;
  const isText = (o) => o instanceof PDFString || o instanceof PDFHexString;
  const newRef = new Map(srcDoc.getPages().map((p, i) => [p.ref.toString(), pageRefs[i]]));

  // Named destinations: the old /Dests dictionary and the newer /Names tree.
  const named = new Map();
  const oldDests = ctx.lookup(srcDoc.catalog.get(name('Dests')));
  if (oldDests instanceof PDFDict) oldDests.entries().forEach(([k, v]) => named.set(k.decodeText(), v));
  const seenNodes = new Set();
  const readNames = (value) => {
    const node = ctx.lookup(value);
    if (!(node instanceof PDFDict) || seenNodes.has(node)) return;
    seenNodes.add(node);
    const names = node.lookup(name('Names'));
    if (names instanceof PDFArray) {
      for (let i = 0; i + 1 < names.size(); i += 2) {
        const key = names.lookup(i);
        if (isText(key)) named.set(key.decodeText(), names.get(i + 1));
      }
    }
    const kids = node.lookup(name('Kids'));
    if (kids instanceof PDFArray) kids.asArray().forEach(readNames);
  };
  const nameTrees = ctx.lookup(srcDoc.catalog.get(name('Names')));
  if (nameTrees instanceof PDFDict) readNames(nameTrees.get(name('Dests')));

  const readDest = (value) => {
    let dest = ctx.lookup(value);
    if (dest instanceof PDFName || isText(dest)) dest = ctx.lookup(named.get(dest.decodeText()));
    if (dest instanceof PDFDict) dest = dest.lookup(name('D'));
    if (!(dest instanceof PDFArray) || !dest.size()) return null;
    const target = dest.get(0);
    const ref = target instanceof PDFNumber ? pageRefs[target.asNumber()] : newRef.get(String(target));
    if (!ref) return null;
    const view = dest.asArray().slice(1).map(v => ctx.lookup(v));
    return [ref, ...view.map(v => (v instanceof PDFName || v instanceof PDFNumber ? v : PDFNull))];
  };

  const seen = new Set();
  const readItems = (value, depth) => {
    const items = [];
    let item = ctx.lookup(value);
    while (item instanceof PDFDict && !seen.has(item)) {
      seen.add(item);
      const title = item.lookup(name('Title'));
      const action = item.lookup(name('A'));
      const dest = item.get(name('Dest'))
        ? readDest(item.get(name('Dest')))
        : action instanceof PDFDict && action.lookup(name('S')) === name('GoTo') ? readDest(action.get(name('D'))) : null;
      const count = item.lookup(name('Count'));
      const children = depth < 32 ? readItems(item.get(name('First')), depth + 1) : [];
      if (dest || children.length) {
        items.push({ title: isText(title) ? title.decodeText() : '', dest, children, open: count instanceof PDFNumber && count.asNumber() > 0 });
      }
      item = ctx.lookup(item.get(name('Next')));
    }
    return items;
  };
  const root = ctx.lookup(srcDoc.catalog.get(name('Outlines')));
  return root instanceof PDFDict ? readItems(root.get(name('First')), 0) : [];
}

function writePdfBookmarks(lib, mergedDoc, items) {
  if (!items.length) return;
  const { PDFName, PDFHexString } = lib;
  const ctx = mergedDoc.context;
  // Returns how many entries a reader shows below this parent.
  const write = (list, parent, parentRef) => {
    const refs = list.map(() => ctx.nextRef());
    let shown = 0;
    list.forEach((item, i) => {
      const dict = ctx.obj({ Parent: parentRef });
      dict.set(PDFName.of('Title'), PDFHexString.fromText(item.title));
      if (item.dest) dict.set(PDFName.of('Dest'), ctx.obj(item.dest));
      if (i > 0) dict.set(PDFName.of('Prev'), refs[i - 1]);
      if (i < refs.length - 1) dict.set(PDFName.of('Next'), refs[i + 1]);
      ctx.assign(refs[i], dict);
      shown++;
      if (item.children.length) {
        const below = write(item.children, dict, refs[i]);
        dict.set(PDFName.of('Count'), ctx.obj(item.open ? below : -below));
        if (item.open) shown += below;
      }
    });
    parent.set(PDFName.of('First'), refs[0]);
    parent.set(PDFName.of('Last'), refs[refs.length - 1]);
    return shown;
  };
  const root = ctx.obj({ Type: 'Outlines' });
  const rootRef = ctx.register(root);
  root.set(PDFName.of('Count'), ctx.obj(write(items, root, rootRef)));
  mergedDoc.catalog.set(PDFName.of('Outlines'), rootRef);
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['pdf-merger'] = Object.assign(window.TOOLS_REGISTRY['pdf-merger'] || {}, {
  id: 'pdf-merger',
  name: 'PDF Merger & Combiner',
  category: 'Documents & PDF',
  standaloneUrl: '/pdf-merger',
  description: 'Combine multiple PDF documents into a single file.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="application/pdf" multiple class="hidden" aria-label="Choose PDFs" />
        <div class="tk-drop-text">
          <div class="tk-drop-title">Drop your PDF files here</div>
          <p class="tk-drop-hint">They are joined in the order listed below.</p>
        </div>
        <button type="button">Choose PDFs</button>
      </div>

      <!-- File List -->
      <div class="space-y-1.5 bg-workspace-bg/60 p-2.5 rounded-xl border border-workspace-border flex-1 flex flex-col min-h-[140px]">
        <div class="flex justify-between items-center text-xs font-mono pb-1 border-b border-workspace-border">
          <span class="text-workspace-muted">Files to Merge (<span id="${toolId}_countBadge" class="text-workspace-accent font-semibold">0</span>):</span>
          <button id="${toolId}_btnClear" class="text-workspace-muted hover:text-workspace-danger text-xs hidden transition-colors">Clear All</button>
        </div>
        
        <div id="${toolId}_fileList" class="flex-1 overflow-y-auto space-y-1 max-h-[330px] pr-1">
          <div id="${toolId}_emptyHint" class="text-center py-6 text-workspace-muted text-xs">No PDFs added yet</div>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Add at least 2 PDFs</span>
        <button id="${toolId}_btnMerge" disabled class="px-3.5 py-1.5 bg-workspace-accent disabled:opacity-40 text-black font-semibold rounded-lg transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Merge & Save</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileList = document.getElementById(`${toolId}_fileList`);
    const countBadge = document.getElementById(`${toolId}_countBadge`);
    const btnClear = document.getElementById(`${toolId}_btnClear`);
    const status = document.getElementById(`${toolId}_status`);
    const btnMerge = document.getElementById(`${toolId}_btnMerge`);
    const emptyHint = document.getElementById(`${toolId}_emptyHint`);

    let loadedFiles = [];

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
      if (e.dataTransfer.files?.length) {
        handleFiles(Array.from(e.dataTransfer.files));
      }
    };

    fileInput.onchange = (e) => {
      if (e.target.files?.length) {
        handleFiles(Array.from(e.target.files));
      }
      fileInput.value = '';
    };

    btnClear.onclick = () => {
      loadedFiles = [];
      renderFileList();
    };

    async function handleFiles(newFiles) {
      if (typeof validateInputFile === 'function') {
        const list = Array.from(newFiles || []);
        const bad = list.map(f => validateInputFile(f, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['pdf'])).find(r => !r.valid);
        if (bad) { if (typeof showToast === 'function') showToast(bad.error, 'error'); return; }
      }
      const pdfs = newFiles.filter(f => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');
      if (!pdfs.length) {
        if (typeof showToast !== 'undefined') showToast('Please select valid PDF documents', 'error');
        return;
      }

      status.textContent = 'Analyzing files...';
      const lib = await ensurePdfLib();

      for (const file of pdfs) {
        try {
          const buffer = await file.arrayBuffer();
          const doc = await lib.PDFDocument.load(buffer, { ignoreEncryption: true });
          if (doc.isEncrypted) {
            if (typeof showToast !== 'undefined') showToast(`${file.name} is protected. Save an unlocked copy first.`, 'error');
            continue;
          }
          const pages = doc.getPageCount();
          loadedFiles.push({
            id: 'file_' + Math.random().toString(36).substr(2, 9),
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            pages: pages,
            bytes: buffer
          });
        } catch (err) {
          console.warn('Could not read PDF:', file.name, err);
          if (typeof showToast !== 'undefined') showToast(`Could not parse ${file.name}`, 'error');
        }
      }

      renderFileList();
    }

    function renderFileList() {
      countBadge.textContent = loadedFiles.length;
      if (loadedFiles.length === 0) {
        fileList.replaceChildren();
        fileList.appendChild(emptyHint);
        emptyHint.classList.remove('hidden');
        btnClear.classList.add('hidden');
        btnMerge.disabled = true;
        status.textContent = 'Add at least 2 PDFs';
        return;
      }

      emptyHint.classList.add('hidden');
      btnClear.classList.remove('hidden');
      btnMerge.disabled = loadedFiles.length < 2;
      status.textContent = loadedFiles.length >= 2 
        ? `Ready to merge ${loadedFiles.reduce((acc, f) => acc + f.pages, 0)} total pages` 
        : 'Add at least 1 more PDF to merge';

      fileList.innerHTML = loadedFiles.map((f, idx) => `
        <div class="flex flex-wrap items-center justify-end gap-x-2 p-2 rounded-lg bg-workspace-surface border border-workspace-border text-xs group">
          <div class="flex items-center gap-2 flex-[1_1_220px] min-w-0">
            <span class="text-xs font-mono text-workspace-muted shrink-0">${idx + 1}.</span>
            <span class="font-mono text-workspace-text min-w-0 [overflow-wrap:anywhere]" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
            <span class="text-xs px-1.5 py-0.5 rounded bg-workspace-bg text-workspace-accent font-mono shrink-0">${f.pages} ${f.pages === 1 ? 'page' : 'pages'}</span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="window._pdfMergerMove('${toolId}', ${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="text-workspace-muted hover:text-workspace-text disabled:opacity-20 w-11 h-11 text-lg" title="Move up" aria-label="Move ${escapeHtml(f.name)} up">&uarr;</button>
            <button onclick="window._pdfMergerMove('${toolId}', ${idx}, 1)" ${idx === loadedFiles.length - 1 ? 'disabled' : ''} class="text-workspace-muted hover:text-workspace-text disabled:opacity-20 w-11 h-11 text-lg" title="Move down" aria-label="Move ${escapeHtml(f.name)} down">&darr;</button>
            <button onclick="window._pdfMergerRemove('${toolId}', ${idx})" class="text-workspace-muted hover:text-workspace-danger w-11 h-11 text-lg" title="Remove" aria-label="Remove ${escapeHtml(f.name)}">&times;</button>
          </div>
        </div>
      `).join('');
    }

    window._pdfMergerMove = (id, idx, direction) => {
      if (id !== toolId) return;
      const target = idx + direction;
      if (target < 0 || target >= loadedFiles.length) return;
      const item = loadedFiles.splice(idx, 1)[0];
      loadedFiles.splice(target, 0, item);
      renderFileList();
    };

    window._pdfMergerRemove = (id, idx) => {
      if (id !== toolId) return;
      loadedFiles.splice(idx, 1);
      renderFileList();
    };

    // copyPages copies the boxes on the page but not the form list, and without that list a reader
    // treats them as pictures. Rebuild it from the copied boxes.
    function keepFormFields(lib, srcDoc, mergedDoc, pages, usedNames) {
      const { PDFName, PDFDict, PDFArray, PDFHexString } = lib;
      const name = (n) => PDFName.of(n);
      const ctx = mergedDoc.context;
      const srcForm = srcDoc.catalog.lookup(name('AcroForm'));
      if (!(srcForm instanceof PDFDict)) return;

      const roots = new Set();
      pages.forEach(page => {
        const annots = page.node.lookup(name('Annots'));
        if (!(annots instanceof PDFArray)) return;
        annots.asArray().forEach(ref => {
          const widget = ctx.lookup(ref);
          if (!(widget instanceof PDFDict) || widget.get(name('Subtype')) !== name('Widget')) return;
          widget.set(name('P'), page.ref);
          let root = ref;
          let type = widget.lookup(name('FT'));
          for (let depth = 0; depth < 32; depth++) {
            const parent = ctx.lookup(root).get(name('Parent'));
            if (!parent || !(ctx.lookup(parent) instanceof PDFDict)) break;
            root = parent;
            type = type || ctx.lookup(root).lookup(name('FT'));
          }
          // A signature is no longer valid in a merged file, so it stays a picture.
          if (type !== name('Sig')) roots.add(root);
        });
      });
      if (!roots.size) return;

      let form = mergedDoc.catalog.lookup(name('AcroForm'));
      if (!(form instanceof PDFDict)) {
        form = ctx.obj({ Fields: [] });
        mergedDoc.catalog.set(name('AcroForm'), ctx.register(form));
      }
      const copier = lib.PDFObjectCopier.for(srcDoc.context, ctx);
      const defaultLook = srcForm.lookup(name('DA'));
      if (defaultLook && !form.get(name('DA'))) form.set(name('DA'), copier.copy(defaultLook));
      const srcRes = srcForm.lookup(name('DR'));
      if (srcRes instanceof PDFDict) {
        if (!form.get(name('DR'))) form.set(name('DR'), ctx.obj({}));
        const res = form.lookup(name('DR'));
        srcRes.entries().forEach(([kind, value]) => {
          const group = srcDoc.context.lookup(value);
          if (!(group instanceof PDFDict)) return;
          if (!res.get(kind)) res.set(kind, ctx.obj({}));
          const target = res.lookup(kind);
          group.entries().forEach(([k, v]) => { if (!target.get(k)) target.set(k, copier.copy(v)); });
        });
      }

      const fields = form.lookup(name('Fields'));
      roots.forEach(ref => {
        const field = ctx.lookup(ref);
        const t = field.lookup(name('T'));
        const base = t && t.decodeText ? t.decodeText() : 'field';
        // Two fields with one name share one value, so a second "Name" becomes "Name_2".
        let unique = base;
        for (let i = 2; usedNames.has(unique); i++) unique = `${base}_${i}`;
        usedNames.add(unique);
        if (unique !== base || !t) field.set(name('T'), PDFHexString.fromText(unique));
        if (defaultLook && !field.get(name('DA'))) field.set(name('DA'), copier.copy(defaultLook));
        fields.push(ref);
      });
    }

    btnMerge.onclick = async () => {
      if (loadedFiles.length < 2) return;
      status.textContent = 'Merging PDFs...';
      btnMerge.disabled = true;

      try {
        const lib = await ensurePdfLib();
        const mergedDoc = await lib.PDFDocument.create();

        const usedNames = new Set();
        const bookmarks = [];
        for (const f of loadedFiles) {
          const srcDoc = await lib.PDFDocument.load(f.bytes);
          const indices = srcDoc.getPageIndices();
          const copiedPages = await mergedDoc.copyPages(srcDoc, indices);
          copiedPages.forEach(p => mergedDoc.addPage(p));
          keepFormFields(lib, srcDoc, mergedDoc, copiedPages, usedNames);
          try {
            bookmarks.push(...readPdfBookmarks(lib, srcDoc, copiedPages.map(p => p.ref)));
          } catch (err) {
            console.warn('Bookmarks not copied:', f.name, err); // damaged bookmarks must not stop the merge
          }
        }

        writePdfBookmarks(lib, mergedDoc, bookmarks);
        const mergedBytes = await mergedDoc.save({ updateFieldAppearances: false });
        const blob = new Blob([mergedBytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `merged-document-${Date.now().toString().slice(-4)}.pdf`;
        a.click();
        URL.revokeObjectURL(a.href);

        status.textContent = 'Merge complete!';
        btnMerge.disabled = false;
        if (typeof showToast !== 'undefined') showToast(`Successfully merged ${loadedFiles.length} PDFs!`);
      } catch (err) {
        console.error(err);
        status.textContent = 'Merge failed';
        btnMerge.disabled = false;
        if (typeof showToast !== 'undefined') showToast('Failed to merge PDFs', 'error');
      }
    };
  }
});
