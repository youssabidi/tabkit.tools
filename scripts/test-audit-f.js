// Regression checks for the image and design tools (audit findings F1-F21). Run: node scripts/test-audit-f.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const between = (file, name) => {
  const m = read(file).match(new RegExp(`// audit-f:${name}-start\\n([\\s\\S]*?)// audit-f:${name}-end`));
  assert(m, `${file}: ${name} block not found`);
  return m[1];
};
const has = (file, text) => assert(read(file).includes(text), `${file}: missing ${text}`);
const lacks = (file, text) => assert(!read(file).includes(text), `${file}: still has ${text}`);

// F1, F3: SVG numbers
const { trimPath, trimNumbers, canRound } = new Function(`${between('tools/svg-optimizer.js', 'numbers')}; return { trimPath, trimNumbers, canRound };`)();
for (const lossy of [true, false]) {
  assert.strictEqual(trimPath('a1 1 0 01.707.293', lossy), 'a1 1 0 0 1 .707 .293', 'arc flags');
  assert.strictEqual(trimPath('a1 1 0 1110 10 1 1 0 00-5 5', lossy), 'a1 1 0 1 1 10 10 1 1 0 0 0-5 5', 'packed arcs');
}
assert.strictEqual(trimPath('M10-.0001L90 90L10 90Z', true), 'M10 0L90 90L10 90Z');
assert.strictEqual(trimPath('l5-.0003 40 60z', true), 'l5 0 40 60z');
assert.strictEqual(trimPath('L50.9999.5', true), 'L51 .5');
assert.strictEqual(trimPath('l40.0001.5', true), 'l40 .5');
assert.strictEqual(trimPath('M1.500.25', false), 'M1.5 .25');
assert.strictEqual(trimPath('M1 2 nonsense', true), 'M1 2 nonsense', 'unreadable paths stay as they are');
assert.strictEqual(trimNumbers('0.5,0.25 10-0.0001', true), '.5,.25 10 0');
assert.strictEqual(trimNumbers('matrix(0.0264583,0,0,0.0264583,0,0)', false), 'matrix(.0264583,0,0,.0264583,0,0)');
assert.strictEqual(trimNumbers('scale(.0004)', false), 'scale(.0004)');
assert(canRound('<svg viewBox="0 0 24 24">'));
assert(!canRound('<svg viewBox="0 0 1 1">'));
assert(!canRound('<svg><g transform="scale(100)"/></svg>'));

// F2, F4, F5
lacks('tools/svg-optimizer.js', "s.replace(/\\s+/g, ' ')");
has('tools/svg-optimizer.js', 'const styleObject');
has('tools/svg-optimizer.js', 'Not valid SVG');

// F6: SVG to PNG sizes
const { svgSize } = new Function(`${between('tools/svg-to-png.js', 'length')}; return { svgSize };`)();
assert.deepStrictEqual(svgSize('100%', '100%', '0 0 800 200'), { w: 800, h: 200 });
assert.deepStrictEqual(svgSize('2in', '1in', null), { w: 192, h: 96 });
assert.deepStrictEqual(svgSize('10em', '5em', null), { w: 160, h: 80 });
assert.deepStrictEqual(svgSize('400', null, '0 0 100 50'), { w: 400, h: 200 });
assert.deepStrictEqual(svgSize(null, null, null), { w: 300, h: 300 });

// F7-F14
has('tools/svg-to-png.js', 'clearRaster();');
const favicon = read('tools/favicon-generator.js');
assert(favicon.indexOf('ctx.clip()') < favicon.indexOf('ctx.fillRect(0, 0, target.size'), 'F8: clip before the background');
assert(favicon.indexOf('fileName.textContent = file.name') > favicon.indexOf('loadedImage = img;'), 'F9');
has('tools/image-compressor.js', '16383');
has('tools/image-compressor.js', '% bigger');
has('tools/image-compressor.js', 'too large for this browser');
has('tools/image-compressor.js', 'Animation is not kept');
has('tools/exif-metadata-stripper.js', "file.type === 'image/avif'");
for (const f of ['image-compressor', 'exif-metadata-stripper', 'image-to-base64']) has(`tools/${f}.js`, 'This file type is not supported');

// F15-F17, F20: contrast, both copies
for (const f of ['color-palette-contrast.html', 'tools/color-palette-contrast.js']) {
  has(f, 'maxlength="7"');
  lacks(f, 'maxlength="6"');
  lacks(f, 'ratio.toFixed(2)');
  lacks(f, 'rgb.r * mult');
}
lacks('tools/color-palette-contrast.js', 'getElementById(`card_${toolId}`)');

// F18: hex converter, both copies
for (const f of ['hex-color-converter.html', 'tools/hex-color-converter.js']) has(f, 'Not a valid HEX color');

// F19, F21
has('tools/social-seo-previewer.js', '[...inputTitle.value].length');
has('index.html', "k !== 'tabkit_workspaces'");
has('index.html', 'Array.isArray(w.tools) ? w.tools : []');

console.log('test-audit-f: all checks passed');
