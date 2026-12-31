// Checks the sums behind the timesheet, overtime and blended overtime calculators.
// Expected figures were worked out by hand from the federal and California rules.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'utils.js'), 'utf8').match(/\/\/ work-hours:start[^\n]*\n([\s\S]*?)\/\/ work-hours:end/);
assert.ok(code, 'work-hours block not found in utils.js');
const box = {};
vm.runInNewContext(code[1], box);
const same = (a, b, note) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, note);

const shift = (...a) => { const r = box.shiftMinutes(...a); return r.error || r.minutes; };
assert.equal(shift('09:00', '17:00', '30'), 450);
assert.equal(shift('09:00', '17:00', ''), 480);
assert.equal(shift('22:00', '06:00', '30'), 450); // past midnight
assert.equal(shift('00:00', '23:59', ''), 1439);
assert.equal(shift('17:00', '00:00', ''), 420);
assert.equal(shift('', '', '30'), 0);
assert.equal(shift('09:00', '', ''), 'Add a finish time');
assert.equal(shift('', '17:00', ''), 'Add a start time');
assert.equal(shift('09:00', '09:00', ''), 'Start and finish are the same');
assert.equal(shift('09:00', '09:30', '30'), 'The break is longer than the shift');
assert.equal(shift('09:00', '17:00', '-5'), 'Check the break');

for (const [text, minutes] of [['7:30', 450], ['7.5', 450], ['7,5', 450], ['.25', 15], ['40', 2400], ['', 0], ['7:75', null], ['-3', null], ['abc', null], ['1e3', null]])
  assert.equal(box.hoursToMinutes(text), minutes, text);

const h = (...a) => a.map((x) => x * 60);
const split = (days, rule) => { const r = box.splitWeekMinutes(h(...days), rule); assert.equal(r.regular + r.overtime + r.double, r.total); return [r.regular / 60, r.overtime / 60, r.double / 60]; };
const weeks = [
  [[8, 8, 8, 8, 8, 0, 0], 'federal', [40, 0, 0]],
  [[10, 10, 10, 10, 0, 0, 0], 'federal', [40, 0, 0]], // long days alone are not federal overtime
  [[10, 10, 10, 10, 5, 0, 0], 'federal', [40, 5, 0]],
  [[10, 10, 10, 10, 5, 0, 0], 'none', [45, 0, 0]],
  [[10, 10, 10, 10, 0, 0, 0], 'california', [32, 8, 0]],
  [[13, 0, 0, 0, 0, 0, 0], 'california', [8, 4, 1]],
  [[8, 8, 8, 8, 8, 8, 0], 'california', [40, 8, 0]], // the sixth day is over 40
  [[10, 8, 8, 8, 8, 0, 0], 'california', [40, 2, 0]], // daily overtime is not counted again at 40
  [[4, 4, 4, 4, 4, 4, 10], 'california', [24, 8, 2]], // seventh day in a row
  [[8, 8, 8, 8, 8, 8, 8], 'california', [40, 16, 0]],
  [[0, 4, 4, 4, 4, 4, 10], 'california', [28, 2, 0]] // a day off: no seventh day
];
for (const [days, rule, expected] of weeks) same(split(days, rule), expected, rule + ' ' + days);

same(box.splitPay({ regular: 2400, overtime: 300, double: 60 }, 20), { regular: 800, overtime: 150, double: 40, total: 990 });
assert.equal(box.splitPay({ regular: 0, overtime: 60, double: 0 }, 17.35).total, 26.03); // 26.025 rounds up

// 30 h at $20 and 20 h at $15: 900 / 50 = $18 an hour, 10 overtime hours x $9 = $90
same(box.blendedOvertime([{ minutes: 1800, rate: 20 }, { minutes: 1200, rate: 15 }]),
  { total: 3000, overtime: 600, regularRate: 18, straight: 900, premium: 90, pay: 990 });
assert.equal(box.blendedOvertime([{ minutes: 2700, rate: 20 }]).pay, 950); // one rate: same as 40 x 20 + 5 x 30
assert.equal(box.blendedOvertime([]).pay, 0);

assert.equal(box.clockHours(2465), '41:05');
assert.equal(box.decimalHours(2465), '41.08');
console.log('Work hours test passed: shifts, hour entries, ' + weeks.length + ' weeks, pay and blended rates.');
