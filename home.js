// Homepage: drop a file, list the tools that take it, open one with the file already loaded.
(function () {
  // kind -> [tool id, what it does, what you get, takes several files]
  const TOOLS_BY_KIND = {
    pdf: [
      ['bank-statement-to-excel', 'Turn a bank statement into a spreadsheet', '.xlsx or .csv'],
      ['pdf-text-extractor', 'Pull out the text', '.txt or .md'],
      ['pdf-splitter', 'Keep only some pages', '.pdf'],
      ['pdf-merger', 'Join PDFs together', 'one .pdf', true],
      ['pdf-password-protect', 'Lock it with a password', 'protected .pdf'],
      ['pdf-sign-stamp', 'Sign or stamp it', 'signed .pdf'],
      ['pdf-to-images', 'Save the pages as images', '.png or .jpg'],
      ['pdf-rotator', 'Turn pages the right way up', '.pdf'],
      ['pdf-page-numberer', 'Add page numbers', '.pdf'],
      ['pdf-watermarker', 'Add a watermark', '.pdf'],
      ['pdf-metadata-editor', 'See or remove its hidden details', '.pdf']
    ],
    sheet: [
      ['excel-to-csv', 'Save a sheet as CSV', '.csv'],
      ['excel-deduplicator', 'Remove duplicate rows', '.xlsx or .csv'],
      ['excel-empty-cleaner', 'Clear empty rows and stray spaces', '.xlsx or .csv'],
      ['excel-transpose', 'Swap rows and columns', '.xlsx or .csv'],
      ['excel-to-json', 'Turn it into JSON', '.json'],
      ['excel-to-markdown', 'Turn it into a Markdown table', '.md']
    ],
    json: [
      ['json-to-excel', 'Turn it into a spreadsheet', '.xlsx'],
      ['json-to-csv', 'Turn it into CSV', '.csv or .tsv']
    ],
    image: [
      ['image-compressor', 'Make the file smaller', 'smaller image', true],
      ['exif-metadata-stripper', 'Remove location and camera details', 'clean image'],
      ['images-to-pdf', 'Put images in a PDF', 'one .pdf', true],
      ['favicon-generator', 'Make website icons', 'icon set'],
      ['image-to-base64', 'Turn it into Base64 code', 'text to copy']
    ],
    svg: [
      ['svg-to-png', 'Turn it into a PNG', '.png or .webp'],
      ['image-to-base64', 'Turn it into Base64 code', 'text to copy']
    ]
  };
  const CSV_TO_EXCEL = ['csv-to-excel', 'Turn it into an Excel file', '.xlsx'];
  TOOLS_BY_KIND.csv = [CSV_TO_EXCEL, ...TOOLS_BY_KIND.sheet.slice(1)];
  TOOLS_BY_KIND.text = [CSV_TO_EXCEL, ...TOOLS_BY_KIND.json];

  // extension -> [kind, MIME type]. Some systems hand over files with no type, and a few tools check it.
  const EXTENSIONS = {
    pdf: ['pdf', 'application/pdf'],
    xlsx: ['sheet', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    xls: ['sheet', 'application/vnd.ms-excel'],
    csv: ['csv', 'text/csv'],
    tsv: ['text', 'text/tab-separated-values'],
    txt: ['text', 'text/plain'],
    json: ['json', 'application/json'],
    png: ['image', 'image/png'],
    jpg: ['image', 'image/jpeg'],
    jpeg: ['image', 'image/jpeg'],
    webp: ['image', 'image/webp'],
    gif: ['image', 'image/gif'],
    bmp: ['image', 'image/bmp'],
    svg: ['svg', 'image/svg+xml']
  };
  // Tools of the same kind that refuse this extension, so they are not offered for it.
  const REFUSED = {
    tsv: ['json-to-excel', 'json-to-csv'],
    gif: ['favicon-generator'],
    bmp: ['images-to-pdf', 'favicon-generator']
  };
  const HELP = {
    doc: 'In Word, choose Save as and pick PDF. Then drop the PDF here.',
    docx: 'In Word, choose Save as and pick PDF. Then drop the PDF here.',
    ppt: 'In PowerPoint, choose Save as and pick PDF. Then drop the PDF here.',
    pptx: 'In PowerPoint, choose Save as and pick PDF. Then drop the PDF here.',
    heic: 'Save the photo as JPG first. Then drop the JPG here.',
    heif: 'Save the photo as JPG first. Then drop the JPG here.',
    zip: 'Unzip it first. Then drop one of the files inside.',
    numbers: 'In Numbers, export it as Excel or CSV. Then drop that file here.',
    ods: 'Save it as Excel or CSV. Then drop that file here.'
  };
  const MAX_BYTES = 50 * 1024 * 1024; // same ceiling as the tools (TABKIT_MAX_FILE_BYTES)

  const $ = (id) => document.getElementById(id);
  const results = $('results');
  const fileInput = $('homeFileInput');
  let currentFiles = [];
  let turn = 0;

  const extensionOf = (name) => (/\.([a-z0-9]+)$/i.exec(name) || ['', ''])[1].toLowerCase();
  const sizeOf = (bytes) => bytes < 1024 ? bytes + ' bytes' : bytes < 1048576 ? Math.round(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';

  async function identify(file) {
    const ext = extensionOf(file.name);
    const quoted = '\u201c' + file.name + '\u201d';
    if (file.size === 0) return { problem: quoted + ' is empty', help: 'Save or download it again, then drop the new copy.' };
    if (file.size > MAX_BYTES) return { problem: quoted + ' is ' + sizeOf(file.size) + '. The limit is 50 MB', help: 'Your browser does the work, and bigger files can freeze it. Try a smaller file or part of this one.' };
    let head;
    try {
      head = new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer());
    } catch (e) {
      return { problem: quoted + ' can\u2019t be read', help: 'If it is a folder, drop the files inside it. If it is on a cloud drive, download it first.' };
    }
    const looksPdf = head.includes('%PDF-');
    if (ext === 'pdf' && !looksPdf) return { problem: quoted + ' isn\u2019t a working PDF', help: 'The download may have been cut short. Download it again, or open it in its own app and save it as PDF.' };
    const byType = Object.values(EXTENSIONS).find((e) => e[1] === file.type);
    const match = EXTENSIONS[ext] || (looksPdf ? EXTENSIONS.pdf : byType);
    if (!match) return { problem: 'No tool here opens ' + (ext ? '.' + ext + ' files' : quoted), help: HELP[ext] || 'Drop a PDF, Excel, CSV, JSON or image file.' };
    return { kind: match[0], file: file.type === match[1] ? file : new File([file], file.name, { type: match[1], lastModified: file.lastModified }) };
  }

  // In the columns below, the tools that take this file move to the top and the rest dim.
  const rows = Array.from(document.querySelectorAll('#allTools .group-block li'));
  const homes = rows.map((li) => li.parentNode);
  function markDirectory(ids) {
    rows.forEach((li, i) => homes[i].append(li));
    rows.forEach((li) => {
      const hit = !!ids && ids.includes(li.querySelector('[data-pin]').dataset.pin);
      li.classList.toggle('match', hit);
      li.classList.toggle('dim', !!ids && !hit);
    });
    if (ids) homes.forEach((ul) => ul.prepend(...ul.querySelectorAll(':scope > li.match')));
  }

  function showProblem(problem, help) {
    currentFiles = [];
    markDirectory(null);
    $('startFrom').hidden = false;
    results.innerHTML = '<div class="message in" role="alert"><strong>' + escapeHtml(problem) + '.</strong><p>' + escapeHtml(help) + '</p></div>';
    reveal();
  }

  function reveal() {
    results.hidden = false;
    const box = results.getBoundingClientRect();
    if (box.top > innerHeight * 0.75 || box.top < 0) results.scrollIntoView({ block: 'start' });
  }

  async function takeFiles(list) {
    const files = Array.from(list || []);
    if (!files.length) return;
    const mine = ++turn;
    const found = await Promise.all(files.map(identify));
    if (mine !== turn) return; // a newer drop won

    const bad = found.find((f) => f.problem);
    if (bad) return showProblem(bad.problem, bad.help);
    const kinds = new Set(found.map((f) => f.kind));
    if (kinds.size > 1) return showProblem('Those are different kinds of file', 'Drop one kind at a time, such as only PDFs or only images.');

    const refused = found.flatMap((f) => REFUSED[extensionOf(f.file.name)] || []);
    let tools = TOOLS_BY_KIND[found[0].kind].filter((t) => !refused.includes(t[0]));
    let label = found[0].file.name;
    let extra = sizeOf(found[0].file.size);
    if (found.length > 1) {
      tools = tools.filter((t) => t[3]);
      if (!tools.length) return showProblem('These tools take one file at a time', 'Drop just one of the ' + found.length + ' files.');
      label = found.length + ' files';
      extra = 'Tools that take several files';
    }
    currentFiles = found.map((f) => f.file);
    markDirectory(tools.map((t) => t[0]));
    $('startFrom').hidden = true;
    results.innerHTML =
      '<div class="rows printing">' +
      '<div class="row in" id="resultsHead" tabindex="-1" style="--i:0"><span class="mono filename" title="' + escapeHtml(label) + '">' + escapeHtml(label) + '</span><span class="gives">' + escapeHtml(extra) + '</span><button type="button" class="go linkish" data-clear>Clear</button></div>' +
      tools.map((t, i) => '<button type="button" class="row in" data-cat="' + toolCatKey(t[0]) + '" data-tool="' + t[0] + '" aria-expanded="false" style="--i:' + (i + 1) + '"><span class="name">' + t[1] + '</span><span class="gives">' + t[2] + '</span><span class="go">Open</span></button>').join('') +
      '</div>';
    reveal();
    $('homeStatus').textContent = label + ': ' + tools.length + ' tools can use this.';
    $('resultsHead').focus({ preventScroll: true });
  }

  function clearFiles() {
    turn++;
    currentFiles = [];
    markDirectory(null);
    results.hidden = true;
    results.replaceChildren();
    $('startFrom').hidden = false;
    $('btnChooseFile').focus();
  }

  function closePanel() {
    const open = results.querySelector('[aria-expanded="true"]');
    const panel = $('toolPanel');
    if (panel) panel.remove();
    if (open) {
      open.setAttribute('aria-expanded', 'false');
      open.querySelector('.go').textContent = 'Open';
    }
    return open;
  }

  async function handOver(instanceId, files) {
    let input = null;
    for (let i = 0; i < 60 && !(input = $(instanceId + '_fileInput')); i++) await new Promise((r) => setTimeout(r, 50));
    if (!input) throw new Error('file input missing: ' + instanceId);
    const transfer = new DataTransfer();
    files.forEach((f) => transfer.items.add(f));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function openTool(row) {
    const wasOpen = row.getAttribute('aria-expanded') === 'true';
    closePanel();
    if (wasOpen) return;
    const id = row.dataset.tool;
    const files = currentFiles;
    const mine = ++turn;
    row.setAttribute('aria-expanded', 'true');
    row.querySelector('.go').textContent = 'Opening';
    const instanceId = 'home_' + id;
    try {
      const tool = await loadTool(id);
      if (mine !== turn) return;
      const panel = document.createElement('section');
      panel.id = 'toolPanel';
      panel.className = 'panel in';
      panel.dataset.cat = row.dataset.cat;
      panel.setAttribute('aria-labelledby', 'toolPanelTitle');
      panel.innerHTML =
        '<header><h2 id="toolPanelTitle" tabindex="-1">' + escapeHtml(row.querySelector('.name').textContent) + '</h2>' +
        '<button type="button" class="tool-btn" data-deck="' + id + '">Save to my tools</button>' +
        '<a class="tool-btn" href="' + tool.standaloneUrl + '">Read the guide</a>' +
        '<button type="button" class="tool-btn" data-close>Close</button></header>' +
        '<div class="panel-body">' + tool.render(instanceId) + '</div>';
      results.append(panel);
      if (typeof tool.init === 'function') tool.init(instanceId);
      await handOver(instanceId, files);
      row.querySelector('.go').textContent = 'Close';
      $('toolPanelTitle').focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start', behavior: smooth() });
    } catch (e) {
      console.error(e);
      if (mine !== turn) return;
      closePanel();
      showToast('That tool didn\u2019t load. Check your connection and try again.', 'error');
    }
  }

  results.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-tool], [data-clear], [data-close], [data-deck]');
    if (!hit) return;
    if (hit.dataset.tool) openTool(hit);
    else if (hit.dataset.deck) pinTool(hit.dataset.deck);
    else if ('clear' in hit.dataset) clearFiles();
    else { const row = closePanel(); if (row) row.focus(); }
  });

  $('btnChooseFile').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    takeFiles(fileInput.files);
    fileInput.value = '';
  });

  // Anywhere on the page counts, unless a tool's own drop area already took the file.
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  let leaveTimer;
  const stopDragging = () => document.body.classList.remove('is-dragging');
  document.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(stopDragging, 200);
    if (e.defaultPrevented) return stopDragging();
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    document.body.classList.add('is-dragging');
  });
  document.addEventListener('drop', (e) => {
    stopDragging();
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    if (typeof closeFocusModal === 'function') closeFocusModal();
    takeFiles(e.dataTransfer.files);
  });

  // The deck sits above most buttons that fill it, so bring it into view.
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  document.querySelectorAll('.kits button').forEach((b) => b.addEventListener('click', async () => {
    // Wait for the cards: the opening text shrinks and the page moves while they load.
    for (let i = 0; i < 40 && !$('workbenchGrid').children.length; i++) await new Promise((r) => setTimeout(r, 50));
    $('deck').scrollIntoView({ block: 'start' });
  }));
  const addQuietly = window.pinTool;
  window.pinTool = async (id) => {
    await addQuietly(id);
    for (let i = 0; i < 40 && !$('card_' + id); i++) await new Promise((r) => setTimeout(r, 50));
    const card = $('card_' + id);
    if (card) card.scrollIntoView({ block: 'center', behavior: smooth() });
  };

  // Filter the directory
  const search = $('catalogSearchInput');
  function filterDirectory() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll('#allTools .group-block').forEach((block) => {
      let inBlock = 0;
      const category = block.querySelector('h3').textContent.toLowerCase();
      block.querySelectorAll('li').forEach((li) => {
        const text = (li.textContent + ' ' + li.querySelector('a').title).toLowerCase() + ' ' + category;
        li.hidden = !words.every((w) => text.includes(w));
        if (!li.hidden) inBlock++;
      });
      block.hidden = inBlock === 0;
      shown += inBlock;
    });
    $('catalogCountLabel').textContent = words.length ? shown + (shown === 1 ? ' tool' : ' tools') : '';
    $('noMatch').hidden = shown > 0;
    document.body.classList.toggle('searching', words.length > 0);
  }
  search.addEventListener('input', filterDirectory);
  $('noMatch').querySelector('button').addEventListener('click', () => { search.value = ''; filterDirectory(); search.focus(); });
  $('allTools').addEventListener('click', (e) => {
    const more = e.target.closest('.x');
    if (more) {
      const block = more.closest('.group-block');
      const open = block.classList.toggle('open');
      more.setAttribute('aria-expanded', open);
      more.setAttribute('aria-label', (open ? 'Show fewer ' : 'Show all ') + block.querySelector('h3 span').textContent + ' tools');
    }
    const add = e.target.closest('[data-pin]');
    if (add) addQuietly(add.dataset.pin);
  });
})();
