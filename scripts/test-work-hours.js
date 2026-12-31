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
assert.equal(shift('', '', ''), 0);
assert.equal(shift('', '', '30'), 'Add the times, or clear the break');
assert.equal(shift('09:00', '', ''), 'Add a finish time');
assert.equal(shift('', '17:00', ''), 'Add a start time');
assert.equal(shift('09:00', '09:00', ''), 'Start and finish are the same');
assert.equal(shift('09:00', '09:30', '30'), 'The break is longer than the shift');
assert.equal(shift('09:00', '17:00', '-5'), 'Check the break');

const check = (...a) => box.shiftMinutes(...a).check;
assert.equal(check('09:00', '05:00', '30'), 'Over 16 hours. Check AM and PM'); // 5 AM typed for 5 PM
assert.equal(check('22:00', '06:00', '30'), '');
assert.equal(check('06:00', '22:00', ''), ''); // exactly 16 hours
assert.equal(check('09:00', '17:00', '0.5'), 'Breaks are in minutes');
assert.equal(check('09:00', '17:00', '0'), '');
assert.equal(check('09:00', '17:00', '5'), '');
for (const [t, shown] of [['00:05', '12:05 AM'], ['09:00', '9:00 AM'], ['12:00', '12:00 PM'], ['17:30', '5:30 PM'], ['', '']]) assert.equal(box.clockTime(t), shown);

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
// Excel cells: real dates and times, and formulas whose stored results equal the page
const sheetFor = (rule, times, rate) => {
  const days = times.map(([start, finish, rest], i) => ({ date: [2026, 12, 21 + i], start, finish, rest, ...box.shiftMinutes(start, finish, rest) }));
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    const w = box.splitWeekMinutes(days.slice(i, i + 7).map((d) => d.minutes), rule);
    weeks.push({ ...w, pay: rate ? box.splitPay(w, rate) : null });
  }
  return { weeks, cells: box.timesheetCells({ days, weeks, rule, rate, note: '' }) };
};
const week = [['09:00', '19:00', '30'], ...Array(5).fill(['09:00', '17:00', '']), ['08:00', '18:00', '']];
for (const rule of ['federal', 'california', 'none']) {
  const { weeks: w, cells } = sheetFor(rule, [...week, ...week.slice(0, 5), ['', '', ''], ['', '', '']], 20);
  assert.equal(cells[1][0].v, 46377); // 21 December 2026
  assert.equal(cells[1][1].v, 0.375);
  assert.match(cells[1][4].f, /MOD\(C2-B2,1\)/);
  const line = cells.find((r) => r[0] === 'Week 1'), total = cells.find((r) => r[0] === 'Total');
  assert.equal(line[1].v, w[0].total / 60);
  assert.equal(line.at(-1).v, w[0].pay.total);
  assert.equal(total.at(-1).v, w[0].pay.total + w[1].pay.total);
  for (const r of [line, total]) for (const c of r.slice(1)) assert.ok(c.f || c.v === 0);
  if (rule === 'california') for (const [col, key] of [[5, 'regular'], [6, 'overtime'], [7, 'double']])
    if (key !== 'regular') assert.ok(cells.slice(1, 8).reduce((n, r) => n + r[col].v, 0) <= w[0][key] / 60 + 1e-9);
}
assert.ok(!sheetFor('federal', week, 0).cells.flat().includes('Hourly pay ($)'));
// 40:50 at $10.10 has a half cent of overtime pay: the formula must not lose it to a fraction of an hour
const cent = sheetFor('federal', [...Array(5).fill(['09:00', '17:10', '']), ['', '', ''], ['', '', '']], 10.1).cells;
const centLine = cent.find((r) => r[0] === 'Week 1');
const excelHours = Array(5).fill(490 / 60).reduce((n, h) => n + h, 0);
const excelPay = centLine.at(-1).f.replace(/B\d+/g, '10.1').replace(/C\d+/g, 'Math.min(' + excelHours + ', 40)').replace(/D\d+/g, '(' + excelHours + ' - 40)');
const ROUND = (n, places) => Number(Math.round(Number(n.toPrecision(15) + 'e' + places)) + 'e-' + places);
assert.equal(Number(new Function('ROUND', 'return ' + excelPay)(ROUND).toFixed(2)), 416.63);
assert.equal(centLine.at(-1).v, 416.63);
assert.ok(box.shiftMinutes('', '', '0').empty); // a day off with a 0 break
assert.ok(box.shiftMinutes('', '', '30').error);

// Saved timesheet: comes back as typed, broken or foreign data is refused or emptied
const rows14 = Array.from({ length: 14 }, () => ({ start: '09:00', finish: '17:00', rest: '30' }));
const savedSheet = { weeks: '1', first: '2026-12-20', rule: 'california', rate: '20.5', rows: rows14 };
same(box.readSavedTimesheet(JSON.stringify(savedSheet)), savedSheet);
for (const bad of [null, '', '{', '[]', '{"rows":[]}']) assert.equal(box.readSavedTimesheet(bad), null);
same(box.readSavedTimesheet(JSON.stringify({ rows: rows14.map(() => ({ start: '"><b>', finish: 7, rest: '-1' })), rule: 'x', rate: 'abc', first: 'y' })),
  { weeks: '2', first: '', rule: 'federal', rate: '', rows: rows14.map(() => ({ start: '', finish: '', rest: '' })) });

console.log('Work hours test passed: shifts, hour entries, ' + weeks.length + ' weeks, pay and blended rates.');
