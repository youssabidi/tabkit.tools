// Regression checks for the PDF tool fixes (audit group A). Node only, no browser.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const tool = (name) => read(`tools/${name}.js`);

// Cut one named function out of a tool file.
function extract(name, fn) {
  const src = tool(name);
  const start = src.indexOf(`function ${fn}(`);
  assert(start >= 0, `${name}: ${fn}() not found`);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`${name}: ${fn}() is not closed`);
}
const load = (name, fn, scope = {}) =>
  new Function(...Object.keys(scope), `return (${extract(name, fn)});`)(...Object.values(scope));

const tests = [];
const test = (title, run) => tests.push([title, run]);

test('A1 signature is cut down to its strokes', () => {
  const width = 100, height = 50;
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of [[10, 20], [49, 29]]) data[(y * width + x) * 4 + 3] = 255;
  const sigCanvas = { width, height, getContext: () => ({ getImageData: () => ({ data }) }) };
  const document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) };
  const ink = load('pdf-sign-stamp', 'cropInk', { sigCanvas, document })();
  assert.deepStrictEqual([ink.width, ink.height], [48, 18]);
});

test('A8 pointer maps onto the bitmap after the pad changes size', () => {
  const sigCanvas = { width: 2320, height: 188, getBoundingClientRect: () => ({ left: 0, top: 0, width: 290, height: 94 }) };
  const pos = load('pdf-sign-stamp', 'getCoords', { sigCanvas })({ clientX: 145, clientY: 47 });
  assert.deepStrictEqual(pos, { x: 580, y: 47 });
});

test('A14 a single click is not a signature', () => {
  assert(!extract('pdf-sign-stamp', 'startDraw').includes('hasSignature = true'));
  assert(extract('pdf-sign-stamp', 'draw').includes('hasSignature = true'));
});

test('A7 protected and damaged files are reported when chosen', () => {
  for (const name of ['pdf-sign-stamp', 'pdf-password-protect']) {
    const body = extract(name, 'handleFile');
    assert(body.includes('isEncrypted'), name);
    assert(body.includes('This file could not be read'), name);
  }
});

test('A2 A9 a new file clears the previous result', () => {
  assert(/extractedPages = \[\];[\s\S]*await/.test(extract('pdf-text-extractor', 'handleFile')));
  assert(/run !== latestRun/.test(extract('pdf-text-extractor', 'handleFile')));
  for (const name of ['pdf-splitter', 'pdf-rotator', 'pdf-watermarker', 'pdf-page-numberer', 'pdf-metadata-editor']) {
    const body = extract(name, 'handleFile');
    assert(/pdfBytes = null;[\s\S]*await/.test(body), name);
  }
  assert(/replaceChildren\(\)[\s\S]*await/.test(extract('pdf-to-images', 'handleFile')));
});

test('A3 words split into pieces stay whole', () => {
  const join = load('pdf-text-extractor', 'joinTextItems');
  const item = (str, x, width, y = 700) => ({ str, width, transform: [12, 0, 0, 12, x, y] });
  assert.strictEqual(join([item('un', 10, 12), item('believ', 22, 30), item('able', 52, 20), item('next', 80, 20)]), 'unbelievable next');
  assert.strictEqual(join([item('left', 100, 20), item('right', 60, 30)]), 'left right'); // right-to-left
  assert.strictEqual(join([item('a', 10, 6), item('b', 10, 6, 680)]), 'a\nb');
});

test('A4 every pdf.js caller gets the character maps', () => {
  for (const name of fs.readdirSync(path.join(root, 'tools')).filter((f) => f.endsWith('.js'))) {
    for (const line of read(`tools/${name}`).split('\n').filter((l) => l.includes('.getDocument('))) {
      assert(line.includes("cMapUrl: '/vendor/pdfjs/cmaps/'") && line.includes('cMapPacked: true'), name);
    }
  }
  assert(fs.existsSync(path.join(root, 'vendor/pdfjs/cmaps/UniJIS-UCS2-H.bcmap')));
});

test('A5 photos stay JPEG', () => {
  assert(tool('images-to-pdf').includes('embedJpg('));
});

test('A6 text outside the PDF font is drawn as a picture', () => {
  const src = tool('pdf-watermarker');
  assert(/encodeText\(stampText\)[\s\S]*drawTextPicture\(/.test(src));
  assert(src.includes('embedPng(picture.dataUrl)'));
});

test('A10 page ranges: dashes accepted, other text refused', () => {
  for (const [name, fn] of [['pdf-splitter', 'parsePageRange'], ['pdf-rotator', 'parseRange']]) {
    const parse = load(name, fn);
    const run = (s) => { const r = parse(s, 5); return r && Array.from(r); };
    assert.deepStrictEqual(run('1–3'), [1, 2, 3], name);
    assert.deepStrictEqual(run('1 — 2, 5'), [1, 2, 5], name);
    assert.deepStrictEqual(run('2-99'), [2, 3, 4, 5], name);
    assert.deepStrictEqual(run('1,,3'), [1, 3], name);
    for (const bad of ['1 3', '1.5', '3-', '-2', 'abc']) assert.strictEqual(run(bad), null, `${name} ${bad}`);
  }
});

test('A11 a failed text recognition is not reported as success', () => {
  assert(tool('pdf-text-extractor').includes("status.textContent = ocrProblem || 'Text extracted successfully'"));
});

test('A12 word count leaves out page separators', () => {
  assert(extract('pdf-text-extractor', 'renderOutput').includes("extractedPages.join(' ').split("));
});

test('A13 start number and page count', () => {
  const src = tool('pdf-page-numberer');
  assert(src.includes('Math.max(1, parseInt(startNum.value, 10) || 1)'));
  assert(src.includes('effectiveTotal < 1'));
  assert(src.includes('Numbered ${effectiveTotal}'));
});

test('A15 an image that cannot be decoded is refused by name', () => {
  assert(tool('images-to-pdf').includes('probe.onerror = unreadable'));
  assert(tool('images-to-pdf').includes('Could not read: '));
});

let failed = 0;
for (const [title, run] of tests) {
  try { run(); } catch (err) { failed++; console.error(`FAIL ${title}: ${err.message}`); }
}
console.log(`test-audit-a: ${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
