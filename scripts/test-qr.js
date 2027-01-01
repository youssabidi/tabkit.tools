// QR codes: both tools use the self-hosted library, encode exact UTF-8, and size modules to stay readable.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

for (const f of ['index.html', 'qr-code-generator.html']) {
  assert.match(read(f), /src="\/vendor\/qrcode-generator-2\.0\.4\.js"/, f + ' loads the self-hosted QR library');
  assert.doesNotMatch(read(f), /qrcodejs/, f + ' still loads qrcodejs');
}
for (const f of ['qr-code-generator.html', 'tools/qr-code-generator.js']) {
  assert.match(read(f), /drawQrCode\(textToEncode/, f + ' draws with drawQrCode');
}

const fills = [];
const ctx = { fillRect: (x, y, w) => fills.push([x, y, w]), fillStyle: '' };
const document = { createElement: () => ({ style: {}, setAttribute() {}, getContext: () => ctx }) };
const helper = read('utils.js').match(/function drawQrCode[\s\S]*?\r?\n}\r?\n/)[0];
const context = { document, TextEncoder };
vm.createContext(context);
vm.runInContext(read('vendor/qrcode-generator-2.0.4.js') + helper, context);

const samples = ['a', '👋', '€5', 'Hi 👋🏽 🇶🇦 ✅', 'Café Zürich', 'مرحبا بالعالم', 'م'.repeat(100),
  ...Array.from({ length: 1273 }, (_, i) => 'a'.repeat(i + 1))];
for (const text of samples) {
  fills.length = 0;
  const canvas = context.drawQrCode(text, 200, '#000000');
  const cell = fills[1][2];
  assert.ok(cell >= 4 && Number.isInteger(cell), 'whole pixels, 4 or more per module');
  assert.ok(canvas.width >= 200 && canvas.width % cell === 0);
  assert.ok(fills.slice(1).every(([x, y]) => x >= 4 * cell && y >= 4 * cell && x < canvas.width - 4 * cell), '4-module border');
}
assert.deepEqual(Array.from(context.qrcode.stringToBytes('é✅')), [...Buffer.from('é✅')]);
assert.throws(() => context.drawQrCode('a'.repeat(1274), 200, '#000000'));
// A huge paste must be refused at once, not after encoding it 40 times.
const started = Date.now();
assert.throws(() => context.drawQrCode('a'.repeat(1000000), 200, '#000000'));
assert.ok(Date.now() - started < 1000, 'huge text took ' + (Date.now() - started) + ' ms');
console.log(`test-qr: ${samples.length} texts passed`);
