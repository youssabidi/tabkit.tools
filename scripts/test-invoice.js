// The invoice must start empty: sample names or text left in the form end up in the client's file.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const source = fs.readFileSync(path.join(__dirname, '..', 'tools', 'invoice-generator.js'), 'utf8');

// A small stand-in for the page: each field starts with the value written in the tool's markup.
const elements = {};
const element = () => ({
  value: '', textContent: '', className: '', dataset: {}, children: [], listeners: {},
  classList: { add() {}, remove() {} },
  addEventListener(type, fn) { this.listeners[type] = fn; },
  append(...nodes) { this.children.push(...nodes); },
  appendChild(node) { this.children.push(node); },
  replaceChildren() { this.children = []; },
  remove() {},
});
let sheet, rows;
const document = {
  title: '', body: { ...element(), append: (node) => { sheet = node; } },
  createElement: element, getElementById: (id) => elements[id], querySelectorAll: () => [],
};
const XLSX = {
  utils: { aoa_to_sheet: (aoa) => { rows = aoa; return {}; }, book_new: () => ({}), book_append_sheet() {} },
  writeFile() {},
};
const window = { XLSX, print() {}, addEventListener() {} };
new Function('window', 'document', 'escapeHtml', 'showToast', source)(window, document, String, (m) => assert.fail(m));

const tool = window.TOOLS_REGISTRY['invoice-generator'];
const markup = tool.render('t');
for (const [, tag, attrs, inner] of markup.matchAll(/<(input|select|textarea|tbody|span|button)\b([^>]*)>(?:([^<]*)<\/textarea>)?/g)) {
  const id = attrs.match(/ id="([^"]+)"/);
  if (!id) continue;
  const el = elements[id[1]] = element();
  el.value = tag === 'textarea' ? inner : (attrs.match(/ value="([^"]*)"/) || [])[1] || '';
}
elements.t_currency.value = '$';
tool.init('t');

const click = (id) => elements[id].listeners.click();
const textOf = (node) => [node.textContent, ...node.children.map(textOf)];

(async () => {
  const check = async (step) => {
    await click('t_btnExportXlsx');
    const items = rows.slice(rows.findIndex((r) => r[0] === '#') + 1, rows.findIndex((r) => r[3] === 'Subtotal:') - 1);
    assert.deepEqual([rows[3][1], rows[4][1], rows[3][4], rows[4][4]], ['', '', '', ''], `${step}: names and emails are empty`);
    assert.deepEqual(items.map((r) => r[1]), items.map(() => ''), `${step}: item descriptions are empty`);
    assert.equal(rows.at(-1)[0], '', `${step}: notes are empty`);
    // A blank price cell, not text: the line formula must still work in Excel.
    assert.deepEqual(items.map((r) => [r[2], r[3], r[4].v]), items.map(() => [1, null, 0]), `${step}: quantity 1, no price`);
    assert.equal(rows.find((r) => r[3] === 'TOTAL DUE:')[4].v, 0, `${step}: total is zero`);
    assert.equal(elements.t_grandTotal.textContent, '$0.00', `${step}: balance due`);

    click('t_btnPrintPdf');
    const printed = textOf({ textContent: '', children: sheet.children.slice(1) }).flat(Infinity).join(' '); // [0] is the style
    assert.doesNotMatch(printed, /undefined|NaN|Notes|Acme|example\.com/, `${step}: print sheet`);
  };
  await check('first load');
  click('t_btnAddItem');
  await check('added row');
  const del = { target: { classList: { contains: () => true }, dataset: { index: '0' } } };
  for (let i = 0; i < 3; i++) elements.t_itemsTbody.listeners.click(del);
  await check('all rows removed');
  console.log('Invoice test passed: the form, Excel file and print sheet start with no sample text.');
})().catch((err) => { console.error(err.message); process.exit(1); });
