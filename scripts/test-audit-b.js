// Spreadsheet tools: regressions from the 2027-01-01 audit. Runs the real tool files against a small stand-in page.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const XLSX = require('../xlsx.full.min.js');
const text = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

function element() {
  const listeners = {};
  return {
    value: '', textContent: '', innerHTML: '', disabled: false, checked: false, readOnly: false, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    appendChild() {}, removeChild() {}, replaceChildren() { this.value = ''; }, setAttribute() {}, click() {},
    fire(type, event) { (listeners[type] || []).forEach(fn => fn(event || { target: this })); }
  };
}

function open(tool, setup = {}) {
  const els = {};
  const downloads = [];
  const toasts = [];
  const get = (id) => els[id] || (els[id] = element());
  const document = {
    getElementById: get, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    documentElement: element(), head: element(), body: element(), readyState: 'loading',
    createElement: () => { const e = element(); e.click = () => { if (e.download) downloads.push({ name: e.download, body: e.href }); }; return e; }
  };
  const window = { XLSX, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { pathname: '/', search: '' } };
  const context = vm.createContext({
    window, document, console, TextDecoder, TextEncoder, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {} }, navigator: { clipboard: { writeText() {} } },
    Blob: class { constructor(parts) { this.body = parts.join(''); } },
    URL: { createObjectURL: (blob) => blob.body, revokeObjectURL() {} },
    FileReader: class {
      readAsArrayBuffer(file) { file.arrayBuffer().then(result => this.onload({ target: { result } })); }
      readAsText(file) { file.arrayBuffer().then(b => this.onload({ target: { result: new TextDecoder().decode(b) } })); }
    }
  });
  vm.runInContext(text('utils.js'), context);
  context.showToast = (message) => toasts.push(message);
  vm.runInContext(text(`tools/${tool}.js`), context);
  window.XLSX = Object.assign({}, XLSX, { writeFile: (wb, name) => downloads.push({ name, wb }) });
  const el = (id) => get(`t_${id}`);
  for (const [id, props] of Object.entries(setup)) Object.assign(el(id), props);
  window.TOOLS_REGISTRY[tool].init('t');
  const wait = () => new Promise(resolve => setTimeout(resolve, 60));
  const load = async (name, data) => {
    const bytes = Buffer.from(data);
    const file = { name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) };
    el('fileInput').fire('change', { target: { files: [file] } });
    await wait();
  };
  const press = async (id) => { downloads.length = 0; el(id).fire('click'); await wait(); return downloads[0]; };
  return { el, load, press, toasts, context };
}

const broken = Buffer.concat([Buffer.from('PK\u0003\u0004'), Buffer.alloc(40, 7)]);
const big = 'id,name,val\n' + Array.from({ length: 150000 }, (_, i) => `${i + 1},row${i + 1},x`).join('\n');

const checks = {
  async 'B6 a failed load leaves nothing to download'() {
    for (const tool of ['excel-to-csv', 'excel-to-json', 'excel-to-markdown']) {
      const t = open(tool, { alignSelect: { value: 'left' }, styleSelect: { value: 'padded' }, formatSelect: { value: 'objects' }, indentSelect: { value: '2' }, delimiterSelect: { value: ',' } });
      await t.load('good.csv', 'a,b\n1,2');
      assert.ok(t.el('output').value, tool);
      await t.load('bad.xlsx', broken);
      assert.match(t.el('status').textContent, /Error/, tool);
      assert.equal(t.el('output').value, '', tool);
      assert.equal(t.el('btnDownload').disabled, true, tool);
      assert.equal(t.el('btnCopy').disabled, true, tool);
    }
  },
  async 'B7 Markdown from 150,000 rows'() {
    const t = open('excel-to-markdown', { alignSelect: { value: 'left' }, styleSelect: { value: 'compact' } });
    await t.load('big.csv', big);
    assert.equal(t.el('status').textContent, 'Markdown table generated');
    assert.match(t.el('stats').textContent, /150000 data rows/);
  },
  async 'B8 a file without rows does not keep the previous rows'() {
    const dedup = open('excel-deduplicator', { columnSelect: { value: '__ALL__' }, chkTrim: { checked: true } });
    const clean = open('excel-empty-cleaner', { chkEmptyRows: { checked: true }, chkEmptyCols: { checked: true }, chkTrimSpaces: { checked: true } });
    for (const [t, second] of [[dedup, ['head.csv', 'a,b']], [clean, ['empty.xlsx', XLSX.write({ SheetNames: ['S'], Sheets: { S: {} } }, { type: 'buffer' })]], [dedup, ['bad.xlsx', broken]], [clean, ['bad.xlsx', broken]]]) {
      await t.load('good.csv', 'h\nold');
      assert.equal(t.el('btnDownloadCsv').disabled, false);
      await t.load(...second);
      assert.match(t.el('status').textContent, /Error/);
      assert.equal(t.el('btnDownloadCsv').disabled, true);
      assert.equal(t.el('btnDownloadXlsx').disabled, true);
      assert.equal(await t.press('btnDownloadCsv'), undefined);
    }
  },
  async 'B9 more than 16,384 rows: CSV only'() {
    const t = open('excel-transpose');
    await t.load('wide.csv', 'v\n' + 'x\n'.repeat(16384));
    assert.equal(t.el('btnDownloadXlsx').disabled, true);
    assert.equal(t.el('btnDownloadCsv').disabled, false);
    assert.match(t.el('status').textContent, /16,384/);
    await t.load('fits.csv', 'v\n' + 'x\n'.repeat(16383));
    assert.equal(t.el('btnDownloadXlsx').disabled, false);
  },
  async 'B10 transpose of 150,000 rows, and no stale result'() {
    const t = open('excel-transpose');
    await t.load('big.csv', big);
    assert.match(t.el('status').textContent, /^Transposed/);
    await t.load('bad.xlsx', broken);
    assert.equal(t.el('btnDownloadCsv').disabled, true);
    assert.equal(await t.press('btnDownloadCsv'), undefined);
  },
  async 'B11 Windows-1252 CSV to Excel'() {
    for (const bytes of [Buffer.from('name,price\nJos\xe9,\x8045\nM\xfcller,3', 'latin1'), Buffer.from('\ufeffname,price\nJosé,€45\nMüller,3')]) {
      const t = open('csv-to-excel', { delimiterSelect: { value: 'auto' }, sheetNameInput: { value: 'S' } });
      await t.load('a.csv', bytes);
      const out = await t.press('btnDownload');
      assert.deepEqual(XLSX.utils.sheet_to_json(out.wb.Sheets.S, { header: 1 }), [['name', 'price'], ['José', '€45'], ['Müller', 3]]);
    }
  },
  async 'B12 a large CSV is not put into the text box, yet all of it converts'() {
    const t = open('csv-to-excel', { delimiterSelect: { value: 'auto' }, sheetNameInput: { value: 'S' } });
    await t.load('big.csv', big);
    assert.ok(t.el('input').value.length <= 5000);
    assert.equal(t.el('input').readOnly, true);
    const out = await t.press('btnDownload');
    assert.equal(out.wb.Sheets.S['!ref'], 'A1:C150001');
    await t.press('btnClear');
    assert.equal(t.el('input').readOnly, false);
    assert.equal(t.el('input').value, '');
  },
  async 'B13 to B15 CSV and JSON converter'() {
    const t = open('csv-json-converter');
    const convert = (input) => { t.el('input').value = input; t.context.convertCsvToJsonTool('t'); return t.el('output').value; };
    const json = (input) => JSON.parse(convert(input));
    assert.deepEqual(json('id,id,id\n1,2,3'), [{ id: 1, id_1: 2, id_2: 3 }]);
    assert.deepEqual(json('a,,\n1,2,3'), [{ a: 1, column_2: 2, column_3: 3 }]);
    assert.deepEqual(json('a,b,c\n1,2,3,4'), [{ a: 1, b: 2, c: 3, column_4: 4 }]);
    assert.deepEqual(json('a,b,,\n1,2,,\n3,4,'), [{ a: 1, b: 2 }, { a: 3, b: 4 }]);
    assert.equal(convert('[{"n":"-5","p":"+974","d":"- item","f":"=1+1","g":"-1+1"}]'), "n,p,d,f,g\n-5,+974,'- item,'=1+1,'-1+1");
    for (const nothing of ['[]', '', 'a,b', '[{"a":1,}']) {
      convert('a\n1');
      const before = t.toasts.length;
      assert.equal(convert(nothing), '', nothing);
      assert.equal(t.toasts.length, before + 1, nothing);
    }
  },
  async 'B16 JSON to CSV keeps both values of a colliding path'() {
    const t = open('json-to-csv', { delimSelect: { value: ',' }, sepSelect: { value: '.' }, bomSelect: { value: 'nobom' } });
    t.el('input').value = '[{"a.b":1,"a":{"b":2}}]';
    assert.equal((await t.press('btnDownload')).body, 'a.b,a.b_2\r\n1,2');
  },
  async 'B1 B2 formula builder, page and homepage copy'() {
    for (const file of ['excel-formula-builder.html', 'tools/excel-formula-builder.js']) {
      const source = text(file);
      assert.ok(source.includes(`placeholder="e.g. \${inp.pl.replace(/"/g, '&quot;')}"`), file);
      const formula = (id) => {
        const line = source.split('\n').find(l => l.includes(`{ id: '${id}', name:`));
        return new Function(`return ${line.trim().replace(/,$/, '')}`)();
      };
      assert.equal(formula('ifna').gen({}), '=IFNA(VLOOKUP(D1, A1:B10, 2, FALSE), "Not Found")', file);
      assert.equal(formula('index').gen({}), '=INDEX(A1:C10, 2, 3)', file);
      assert.equal(formula('index').gen({ arr: 'A1:A9', row: '4' }), '=INDEX(A1:A9, 4)', file);
    }
  },
  async 'B3 no claim that FILTER and SORT are written alike in Google Sheets'() {
    const page = text('excel-formula-builder.html');
    assert.ok(!page.includes('share identical syntax'));
    assert.equal(page.split('SORT takes TRUE or FALSE').length, 3);
  },
  async 'B4 B5 shortcuts'() {
    const source = text('tools/excel-shortcuts.js');
    for (const keys of ["mac: 'Ctrl + Fn + Left Arrow'", "mac: 'Ctrl + Fn + Right Arrow'", "mac: 'Ctrl + Shift + ='"]) assert.ok(source.includes(keys), keys);
    const examples = /\(e\.g\., ([^)]+)\)\.\.\./.exec(source)[1].split(', ');
    const actions = [...source.matchAll(/action: '([^']+)'/g)].map(m => m[1].toLowerCase());
    for (const word of examples) assert.ok(actions.some(a => a.includes(word)), word);
  }
};

(async () => {
  let failed = 0;
  for (const [name, check] of Object.entries(checks)) {
    try { await check(); } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e.message).split('\n').slice(0, 6).join(' | ')}`); }
  }
  console.log(failed ? `${failed} of ${Object.keys(checks).length} checks failed.` : `Audit B: ${Object.keys(checks).length} checks passed.`);
  process.exitCode = failed ? 1 : 0;
})();
