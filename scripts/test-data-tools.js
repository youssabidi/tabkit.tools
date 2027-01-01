// Checks the CSS minifier and the JSON to CSV direction of the CSV/JSON converter.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const load = (file, names) => {
  const sandbox = { window: {} };
  const code = fs.readFileSync(path.join(__dirname, '..', 'tools', file), 'utf8');
  vm.runInNewContext(`${code};this.out = { ${names} };`, sandbox);
  return sandbox.out;
};

const { minifyCss, minifyHtml } = load('css-html-minifier.js', 'minifyCss, minifyHtml');
const css = [
  ['.a { width: calc(100% + 20px); }', '.a{width:calc(100% + 20px)}'],
  ['.a { width: calc(100% - 20px); }', '.a{width:calc(100% - 20px)}'],
  ['.a { width: calc(0px + 10px); }', '.a{width:calc(0px + 10px)}'],
  ['.menu :hover { color: red; }', '.menu :hover{color:red}'],
  ['.menu:hover > a , b { color: red; }', '.menu:hover>a,b{color:red}'],
  ['.a { margin: 1.0em 0.50em; }', '.a{margin:1.0em 0.50em}'],
  ['@keyframes x { 0% { top: 0 } 100% { top: 1px } }', '@keyframes x{0%{top:0}100%{top:1px}}'],
  ['.a::before { content: "a : b"; } /* note */', '.a::before{content:"a : b"}'],
  ['.empty { } .b { top: 1px }', '.b{top:1px}']
];
css.forEach(([input, want]) => assert.equal(minifyCss(input), want));

const html = [
  ['<a href="/x">One</a>\n  <a href="/y">Two</a>', '<a href="/x">One</a> <a href="/y">Two</a>'],
  ['<b>a</b><i>b</i>', '<b>a</b><i>b</i>'],
  ['<ul>\n  <li>x</li>\n  <!-- note -->\n</ul>', '<ul> <li>x</li> </ul>'],
  ['<pre>a\n   b</pre>\n<p>c   d</p>', '<pre>a\n   b</pre> <p>c d</p>']
];
html.forEach(([input, want]) => assert.equal(minifyHtml(input), want));

const { jsonRowsToCsv } = load('csv-json-converter.js', 'jsonRowsToCsv');
const csv = [
  [[{ a: 1 }, { a: 2, b: 'x' }], 'a,b\n1,\n2,x'],
  [[{ a: { b: 1 }, c: [1, 2] }], 'a,c\n"{""b"":1}","[1,2]"'],
  [[{ 'last, first': 'say "hi"' }], '"last, first"\n"say ""hi"""'],
  [[{ a: null, b: false, c: 0, d: 'x\ny' }], 'a,b,c,d\n,false,0,"x\ny"'],
  [[1, null, 'x'], 'value\n1\n\nx'],
  [[null, { a: 1 }], 'value,a\n,\n,1']
];
csv.forEach(([input, want]) => assert.equal(jsonRowsToCsv(input), want));

// Dates in the Excel tools: real dates in .xlsx, text in .csv, in any time zone.
const XLSX = require('../xlsx.full.min.js');
const utils = fs.readFileSync(path.join(__dirname, '..', 'utils.js'), 'utf8').replace(/\r\n/g, '\n');
const pick = (name) => {
  const start = utils.lastIndexOf(`\nfunction ${name}(`); // the last definition is the one the browser uses
  assert.ok(start >= 0, `${name} not found in utils.js`);
  return utils.slice(start, utils.indexOf('\n}\n', start) + 3);
};
const names = ['sanitizeSpreadsheetCell', 'excelDateText', 'excelRows', 'excelCellText', 'excelExportRows'];
const { excelRows, excelCellText, excelExportRows } = new Function('window', `${names.map(pick).join('')}return { ${names} };`)({ XLSX });
const source = XLSX.utils.aoa_to_sheet([
  ['Day', 'Moment', 'Time', 'Amount', 'Text'],
  [{ t: 'n', v: 46387, z: 'dd/mm/yyyy' }, { t: 'n', v: 46387 + 14.5 / 24, z: 'dd/mm/yyyy hh:mm' }, { t: 'n', v: 0.5, z: 'hh:mm' }, 12.5, '=1+1']
]);
const book = (sheet) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, sheet, 'S'); return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }); };
const file = book(source);
const zone = process.env.TZ;
['America/New_York', 'Asia/Tokyo', 'UTC'].forEach((tz) => {
  process.env.TZ = tz;
  const wb = XLSX.read(file, { type: 'buffer', cellDates: true });
  const rows = excelRows(wb.Sheets.S);
  assert.equal(excelCellText(rows[1][0]), '2026-12-31', tz);
  const csvOut = XLSX.utils.sheet_to_csv(XLSX.utils.aoa_to_sheet(excelExportRows(rows, false))).split('\n')[1].split(',');
  assert.deepEqual(csvOut, ['2026-12-31', '2026-12-31 14:30', '12:00', '12.5', "'=1+1"], tz);
  const out = XLSX.read(book(XLSX.utils.aoa_to_sheet(excelExportRows(rows, true))), { type: 'buffer', cellNF: true }).Sheets.S;
  assert.deepEqual([out.A2.t, out.A2.v, out.A2.w], ['n', 46387, '2026-12-31'], tz);
  assert.deepEqual([out.B2.t, Math.round(out.B2.v * 86400), out.B2.w], ['n', 46387 * 86400 + 52200, '2026-12-31 14:30'], tz);
  assert.deepEqual([out.C2.t, out.C2.v, out.C2.w], ['n', 0.5, '12:00'], tz);
  assert.deepEqual([out.D2.v, out.E2.v], [12.5, "'=1+1"], tz);
});
if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;

// Bookmarks in the PDF merger: page targets follow the copied pages; loops and web links do no harm.
const lib = require('../pdf-lib.min.js');
const { readPdfBookmarks, writePdfBookmarks } = load('pdf-merger.js', 'readPdfBookmarks, writePdfBookmarks');
const bookmarkTest = async () => {
  const { PDFDocument, PDFName, PDFString, PDFHexString } = lib;
  const n = (x) => PDFName.of(x);
  const make = async (pages, build) => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < pages; i++) doc.addPage([200 + i, 300]);
    if (build) build(doc, doc.context, doc.getPages().map(p => p.ref));
    return PDFDocument.load(await doc.save());
  };
  const first = await make(3, (doc, ctx, refs) => {
    const [a, a1, b, c, d, root] = Array.from({ length: 6 }, () => ctx.nextRef());
    const text = (s) => PDFHexString.fromText(s);
    ctx.assign(root, ctx.obj({ Type: 'Outlines', First: a, Last: d, Count: 5 }));
    ctx.assign(a, ctx.obj({ Title: text('Räume'), Parent: root, Next: b, First: a1, Last: a1, Count: 1, Dest: [refs[0], 'Fit'] }));
    ctx.assign(a1, ctx.obj({ Title: text('Child'), Parent: a, A: { S: 'GoTo', D: [refs[2], 'XYZ', 0, 100, null] } }));
    ctx.assign(b, ctx.obj({ Title: text('Named'), Parent: root, Prev: a, Next: c, Dest: PDFString.of('chapter') }));
    ctx.assign(c, ctx.obj({ Title: text('Web'), Parent: root, Prev: b, Next: d, A: { S: 'URI', URI: PDFString.of('https://example.com') } }));
    ctx.assign(d, ctx.obj({ Title: text('Loop'), Parent: root, Prev: c, Next: a, Dest: [refs[1], 'Fit'] }));
    doc.catalog.set(n('Outlines'), root);
    doc.catalog.set(n('Names'), ctx.obj({ Dests: { Names: [PDFString.of('chapter'), { D: [refs[1], 'Fit'] }] } }));
  });
  const plain = await make(2);
  const merged = await PDFDocument.create();
  const all = [];
  for (const src of [plain, first]) {
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach(p => merged.addPage(p));
    all.push(...readPdfBookmarks(lib, src, pages.map(p => p.ref)));
  }
  writePdfBookmarks(lib, merged, all);
  const out = await PDFDocument.load(await merged.save());
  assert.equal(out.getPageCount(), 5);
  assert.equal(out.context.enumerateIndirectObjects().filter(([, o]) => o instanceof lib.PDFDict && o.get(n('Type')) === n('Page')).length, 5); // no second copy of a page
  const pageOf = (dict) => out.getPages().findIndex(p => p.ref === dict.lookup(n('Dest')).get(0));
  const walk = (dict) => {
    const list = [];
    for (let item = dict.lookup(n('First')); item; item = item.lookup(n('Next'))) list.push([item.lookup(n('Title')).decodeText(), pageOf(item), walk(item)]);
    return list;
  };
  const root = out.catalog.lookup(n('Outlines'));
  assert.deepEqual(walk(root), [['Räume', 2, [['Child', 4, []]]], ['Named', 3, []], ['Loop', 3, []]]);
  assert.equal(root.lookup(n('Count')).asNumber(), 4);
};

// Tools that change a PDF must refuse a protected one: saving it would damage the file.
['pdf-page-numberer.js', 'pdf-rotator.js', 'pdf-watermarker.js', 'pdf-metadata-editor.js', 'pdf-merger.js'].forEach((name) => {
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'tools', name), 'utf8'), /if \(doc\.isEncrypted\)/, name);
});

bookmarkTest().then(() => {
  // --- Small faults of the 2026-12-29 audit ---
{
  const toolSource = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
  const cut = (file, from, to, result) => {
    const code = toolSource(file);
    const start = code.indexOf(from);
    assert.ok(start >= 0 && code.indexOf(to, start) > start, file);
    return new Function(`${code.slice(start, code.indexOf(to, start))}\nreturn ${result};`)();
  };

  // Whole numbers above 15 digits survive as text; decimals, exponents and text in quotes are left alone.
  const keep = cut('utils.js', 'function parseJsonKeepingLongNumbers', 'function findJsonRecords', 'parseJsonKeepingLongNumbers');
  assert.deepEqual(keep('[{"a":12345678901234567890,"b":-1234567890123456789,"c":123456789012345,"d":0.1234567890123456,"e":1e20,"f":"x 12345678901234567890 \\"1"}]'),
    [{ a: '12345678901234567890', b: '-1234567890123456789', c: 123456789012345, d: 0.1234567890123456, e: 1e20, f: 'x 12345678901234567890 "1' }]);
  assert.throws(() => keep('{"a":}'), SyntaxError);
  const image = 'A'.repeat(20e6); // a picture saved as text
  const big = keep(`[{"id":12345678901234567890,"img":"${image}"}]`)[0];
  assert.ok(big.id === '12345678901234567890' && big.img === image);

  // formatJsonKeepingBigNumbers handles a 20 MB string without regex stack overflow and keeps big numbers intact.
  const formatBig = cut('utils.js', 'function formatJsonKeepingBigNumbers', '// First-party cookieless visit statistics', 'formatJsonKeepingBigNumbers');
  const formattedBig = formatBig(`[{"id":12345678901234567890,"img":"${image}"}]`, true);
  assert.ok(formattedBig === `[{"id":12345678901234567890,"img":"${image}"}]`);

  // 1 US gallon is 128 fl oz, 16 cups and 8 pints, in the page and on the homepage.
  ['unit-converter.html', 'tools/unit-converter.js'].forEach((file) => {
    const code = toolSource(file);
    const ratio = (unit) => Number(new RegExp(unit + ': \\{ label: \'US [^}]*ratio: ([\\d.]+)').exec(code)[1]);
    [['floz', 128], ['cup', 16], ['pt', 8]].forEach(([unit, n]) => assert.equal(Number((ratio('gal') / ratio(unit)).toFixed(9)), n, file + ' ' + unit));
  });

  // Every shortcut splits into named keys, also the ones with + itself.
  const keys = [...toolSource('tools/excel-shortcuts.js').matchAll(/(?:win|mac): '([^']+)'/g)].map(m => m[1].split(' + '));
  assert.ok(keys.length > 40 && keys.every(k => k.every(Boolean)));
  assert.deepEqual(keys.find(k => k.join() === 'Ctrl,Shift,+'), ['Ctrl', 'Shift', '+']);

  // curl: attached values, grouped letters, --name=value, and options that are named because they are not converted.
  const curl = cut('tools/curl-converter.js', '    function shellSplit', '    // JSON value -> Python', 'parseCurl');
  const got = (cmd) => { const p = curl(cmd); return [p.method, p.url, p.headers, p.body, p.skipped.join()]; };
  assert.deepEqual(got("curl -d'a=1' -H'X-A: b' https://x.test"), ['POST', 'https://x.test', { 'X-A': 'b' }, 'a=1', '']);
  assert.deepEqual(got('curl --data=a=1 --request=PUT https://x.test'), ['PUT', 'https://x.test', {}, 'a=1', '']);
  assert.deepEqual(got('curl -sSLI https://x.test'), ['HEAD', 'https://x.test', {}, null, '']);
  assert.deepEqual(got('curl -sXPOST -k --cacert ca.pem -F file=@a.png https://x.test -o out.txt'), ['POST', 'https://x.test', {}, null, '--insecure,--cacert,--form']);
  assert.deepEqual(got("curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs"), ['GET', 'https://sh.rustup.rs', {}, null, '--proto,--tlsv1.2']);
  assert.deepEqual(got('curl --unknown thing https://x.test')[1], 'https://x.test');
  assert.equal(got('curl example.test/a')[1], 'http://example.test/a');
  assert.deepEqual(got('curl -G -d q=1 https://x.test'), ['GET', 'https://x.test?q=1', {}, null, '']);
  assert.deepEqual(got('curl -X POST https://x.test -H "A: b" -u me:pw --compressed'), ['POST', 'https://x.test', { A: 'b', Authorization: 'Basic bWU6cHc=' }, null, '']);

  // An empty first heading in tab-separated text stays a column.
  ['tools/csv-to-excel.js', 'tools/csv-json-converter.js'].forEach((file) => {
    const chain = /(?:input\.value|csvText\(\))(\.replace\(.*?\)\.trimEnd\(\))/.exec(toolSource(file));
    assert.ok(chain, file);
    assert.equal(new Function('text', 'return text' + chain[1])('\uFEFF\n\tQ1\tQ2\nNorth\t1\t2\n'), '\tQ1\tQ2\nNorth\t1\t2');
  });
}

console.log(`Data tools: ${css.length + html.length} minifier, ${csv.length} JSON to CSV, Excel date and PDF bookmark, and 6 groups of small-fault cases passed.`);
}).catch((err) => { console.error(err); process.exit(1); });
