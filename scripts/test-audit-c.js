// Checks for the 2027-01-01 audit, group C: city search and pinned names, invoice amounts, homepage drop.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Country names find cities, the zone's own city first.
const searchCities = vm.runInNewContext('(' + read('utils.js').match(/function searchCities\(data, q, limit\) \{[\s\S]*?\n\}/)[0] + ')', { Intl });
const city = (name, country, iana) => ({ city: name, country, iana, tokens: `${name} ${country} ${iana}`.toLowerCase() });
const data = [city('Ube', 'JP', 'Asia/Tokyo'), city('Tokyo', 'JP', 'Asia/Tokyo'), city('Berlin', 'DE', 'Europe/Berlin'), city('Nowhere', '', 'Etc/UTC')];
assert.deepEqual(Array.from(searchCities(data, 'japan', 20), (c) => c.city), ['Tokyo', 'Ube']);
assert.deepEqual(Array.from(searchCities(data, 'germany', 20), (c) => c.city), ['Berlin']);
// Both copies of the converter keep the picked city's name.
for (const file of ['time-zone-converter.html', 'tools/time-zone-converter.js']) assert.match(read(file), /`\$\{pickIana\}\|\$\{pickCity\}`/, file);

// Invoice: a negative discount or tax counts as none.
const totalsSource = read('tools/invoice-generator.js').match(/function invoiceTotals\(\) \{[\s\S]*?\n    \}/)[0];
const totals = (rate, taxRate, discount) => new Function('items', 'taxRate', 'discount', `${totalsSource}; return invoiceTotals();`)(
  [{ qty: 1, rate }], { value: taxRate }, { value: discount });
assert.deepEqual([totals(100, -5, -20).total, totals(100, -5, -20).discAmt, totals(-40, 0, 0).discAmt], [100, 0, 0]);

// Homepage drop: a tool that refuses an extension is not offered for it.
for (const line of ["tsv: ['json-to-excel', 'json-to-csv']", "gif: ['favicon-generator']", "bmp: ['images-to-pdf', 'favicon-generator']", '!refused.includes(t[0])']) {
  assert.ok(read('home.js').includes(line), line);
}

console.log('audit group C: OK');
