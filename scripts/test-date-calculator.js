// Checks the date calculator: real dates only, the day and business-day counts, and that the page
// does not promise functions the tool lacks.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const page = fs.readFileSync(path.join(__dirname, '..', 'date-calculator.html'), 'utf8').replace(/\r\n/g, '\n');
const block = page.match(/\/\/ date-math:start[^\n]*\n([\s\S]*?)\/\/ date-math:end/);
assert.ok(block, 'date-math block not found in date-calculator.html');
const box = {};
vm.runInNewContext(block[1] + ';this.parse = parseDateInput; this.diff = dateDiff;', box);

const dates = [
  ['2026-02-31', null], ['2026-04-31', null], ['2025-02-29', null], ['1900-02-29', null], ['2026-13-01', null],
  ['2026-00-10', null], ['31/02/2026', null], ['02/31/2026', null], ['20260231', null], ['', null], ['soon', null],
  ['2024-02-29', '2024-02-29'], ['2000-02-29', '2000-02-29'], ['2026/1/5', '2026-01-05'], ['20261231', '2026-12-31'],
  ['03/04/2026', '2026-03-04'], ['31/12/2026', '2026-12-31'], ['12.31.2026', '2026-12-31'], [' 2026-01-01 ', '2026-01-01']
];
for (const [input, expected] of dates) assert.equal(box.parse(input), expected, JSON.stringify(input));

const count = (a, b) => { const r = box.diff(a, b); return [r.days, r.weekdays, r.weekendDays]; };
const spans = [
  ['2026-01-01', '2026-01-11', [10, 6, 4]], // Thursday to Sunday, counted by hand
  ['2026-01-11', '2026-01-01', [10, 6, 4]], // order does not matter
  ['2026-01-01', '2026-01-01', [0, 0, 0]],
  ['2026-01-02', '2026-01-05', [3, 1, 2]], // Friday to Monday
  ['2026-01-03', '2026-01-04', [1, 0, 1]], // Saturday to Sunday
  ['2024-02-28', '2024-03-01', [2, 2, 0]], // leap year
  ['2026-12-24', '2027-12-24', [365, 261, 104]]
];
for (const [a, b, expected] of spans) assert.deepEqual(count(a, b), expected, `${a} to ${b}`);

// Same answer as counting day by day, from every weekday and over a leap day.
const DAY = 86400000;
for (let s = 0; s < 7; s++) {
  const start = Date.UTC(2024, 1, 20 + s);
  let weekdays = 0;
  for (let n = 1; n <= 40; n++) {
    const day = new Date(start + n * DAY).getUTCDay();
    if (day !== 0 && day !== 6) weekdays++;
    const iso = (t) => new Date(t).toISOString().slice(0, 10);
    assert.deepEqual(count(iso(start), iso(start + n * DAY)), [n, weekdays, n - weekdays]);
  }
}

for (const claim of [/toggle business day/i, /legal filing deadlines/i, /months\/years/i, /hours, and minutes/i, /weeks, months/i, /weeks and months/i, /offset mode/i]) {
  assert.ok(!claim.test(page), `page promises something the tool does not do: ${claim}`);
}
for (const id of ['d1A', 'd1B', 'd2A']) {
  for (const part of ['_text', '_hint', '_err']) assert.ok(page.includes(`id="${id}${part}"`), `missing #${id}${part}`);
}
console.log('test-date-calculator: OK');
