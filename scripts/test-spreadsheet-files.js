// CSV files must come through the spreadsheet tools as written; numbers must still be numbers in Excel files.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const XLSX = require('../xlsx.full.min.js');
const source = fs.readFileSync(path.join(root, 'utils.js'), 'utf8').replace(/\r\n/g, '\n');
const pick = (name) => {
  const start = source.lastIndexOf(`\nfunction ${name}(`) + 1;
  assert.ok(start > 0, name);
  return source.slice(start, source.indexOf('\n}', start) + 2);
};
const names = ['decodeCsvBytes', 'csvDelimiter', 'readSpreadsheet', 'typeCsvColumn', 'typeCsvRows', 'typeCsvSheet', 'sheetToCsvText',
  'sanitizeSpreadsheetCell', 'excelDateText', 'excelRows', 'excelExportRows', 'pdfVisiblePage'];
const u = new Function('window', `${names.map(pick).join('\n')}\nreturn { ${names.join(', ')} };`)({ XLSX });

const read = (data) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const wb = u.readSpreadsheet(XLSX, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), 'a.csv', { cellDates: true });
  return { wb, rows: u.excelRows(wb.Sheets[wb.SheetNames[0]]) };
};
const toCsv = (rows) => u.sheetToCsvText(XLSX, XLSX.utils.aoa_to_sheet(u.excelExportRows(rows, false, true)), {}, true);
const typed = (data) => { const { wb, rows } = read(data); return u.typeCsvRows(rows, wb.csvDelimiter, true); };

// As written: accents, Arabic, leading zeros, 1/2, a 13-digit barcode, a 20-digit ID, trailing zeros, signs.
const plain = 'Name,Zip,Part,Barcode,ID,Price,Phone,Change\nJosé Müller,00501,1/2,4006381333931,12345678901234567890,2.50,+97455512345,-5\nمريم,10001,3-4,4006381333948,12345678901234567891,10.00,+97455512346,7';
assert.equal(toCsv(read(plain).rows), plain);
assert.equal(toCsv(read('\ufeff' + plain).rows), plain);

// In Excel: quantities and prices are numbers, codes are text for the whole column.
const t = typed(plain);
assert.deepEqual(t[1], ['José Müller', '00501', '1/2', 4006381333931, '12345678901234567890', 2.5, '+97455512345', -5]);
assert.equal(t[2][1], '10001');

// A text that could run as a formula still gets the apostrophe.
assert.deepEqual(u.excelExportRows([['=1+1', '-5', '-A1', '@x', '+1+1']], true, true), [["'=1+1", '-5', "'-A1", "'@x", "'+1+1"]]);
assert.deepEqual(u.excelExportRows([['-5']], true), [["'-5"]]); // Excel files: unchanged

// Older Excel, Western languages, semicolons and decimal commas.
const old = Buffer.from('Désignation;Qté;Prix;Poids\nCâble, noir;3;12,50;1,234\n"Vis ""M4""; inox";10;1.234,50;0,500\n', 'latin1');
assert.deepEqual(typed(old), [['Désignation', 'Qté', 'Prix', 'Poids'], ['Câble, noir', 3, 12.5, 1.234], ['Vis "M4"; inox', 10, 1234.5, 0.5]]);
// 1.234 alone in a ;-file could be 1234 or 1.234: left as written.
assert.deepEqual(typed('a;b\n1.234;1,234\n5.678;2,345')[1], ['1.234', '1,234']);
assert.deepEqual(typed('a;b\n1.234;x\n5.5;y').map(r => r[0]), ['a', 1.234, 5.5]);
// Comma files: 1,234.50 is a number as before, 12,50 is not guessed at.
assert.deepEqual(typed('a,b\n"1,234.50","12,50"\n"2,000","1"')[1], [1234.5, '12,50']);

// Long decimals are numbers; month headings do not turn a column into text; money, percent and signs as before.
assert.deepEqual(typed('p,01/2026,02/2026\n0.1234567890123456,10,20')[1], [0.1234567890123456, 10, 20]);
assert.deepEqual(typed('0044,a\n5,6'), [['0044', 'a'], [5, 6]]);
assert.deepEqual(typed('a,b,c,d,e,f,g\n"$1,200.00",12%,-12%,(5.00),1.5E-05,-$12.50,1E5')[1], [1200, 0.12, -0.12, -5, 0.000015, -12.5, '1E5']);
assert.equal(toCsv([['-12%', '-$12.50', '-1.5E-05', '-A1', '+1+1', '-1-1']]), "-12%,-$12.50,-1.5E-05,'-A1,'+1+1,'-1-1");

// Commas, quotes and line breaks inside quotes; tabs; Excel's sep= line; ="00501"; empty cells.
assert.deepEqual(read('a,b\n"x, ""y""\nz",2').rows[1], ['x, "y"\nz', '2']);
assert.deepEqual(read('a\tb\n1\t2').rows, [['a', 'b'], ['1', '2']]);
assert.deepEqual(read('sep=;\r\na;b\r\n1,5;2').rows, [['a', 'b'], ['1,5', '2']]);
assert.deepEqual(read('a,b\n="00501",x').rows[1], ['00501', 'x']);
assert.deepEqual(Object.keys(read('a,b,c\n1,,3').rows[1]), ['0', '2']);
assert.deepEqual(typed('d,e,f\n2026-12-05,2026-02-31,TRUE')[1], [new Date('2026-12-05T00:00:00Z'), '2026-02-31', true]);
assert.deepEqual(read(new Uint8Array([0xFF, 0xFE, ...Buffer.from('é,b\n1,2', 'utf16le')])).rows, [['é', 'b'], ['1', '2']]);

// JSON: numbers typed, codes text, no key for an empty cell.
const j = read('zip,qty,note\n00501,3,\n10001,4,x').wb;
u.typeCsvSheet(XLSX, j.Sheets[j.SheetNames[0]], j.csvDelimiter);
assert.deepEqual(XLSX.utils.sheet_to_json(j.Sheets[j.SheetNames[0]]), [{ zip: '00501', qty: 3 }, { zip: '10001', qty: 4, note: 'x' }]);

const heads = read('10%,2.50,TRUE\n1,2.50,FALSE').wb;
u.typeCsvSheet(XLSX, heads.Sheets[heads.SheetNames[0]], heads.csvDelimiter);
assert.deepEqual(XLSX.utils.sheet_to_json(heads.Sheets[heads.SheetNames[0]]), [{ '10%': 1, '2.50': 2.5, TRUE: false }]);
assert.deepEqual(typed('a,b\n1e-05,1E5')[1], [0.00001, '1E5']);

// Excel files: long whole numbers in full, chosen formats kept.
const ws = XLSX.utils.aoa_to_sheet([[4006381333931, 1234.567, 4006381333931, 123456789.123456, 12]]);
ws.B1.z = '0.00'; ws.C1.z = '0.00E+00';
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, ws, 'S');
['xlsx', 'biff8'].forEach((bookType) => {
  const bytes = new Uint8Array(XLSX.write(book, { type: 'array', bookType }));
  const wb = u.readSpreadsheet(XLSX, bytes.buffer, 'a.xlsx', { cellNF: true });
  assert.equal(wb.csvDelimiter, undefined);
  assert.equal(u.sheetToCsvText(XLSX, wb.Sheets.S, {}).split(',').slice(0, 3).join(), '4006381333931,1234.57,4.01E+12', bookType);
  assert.equal(u.readSpreadsheet(XLSX, bytes.buffer, 'renamed.csv', {}).Sheets.S.A1.v, 4006381333931);
});
assert.equal(toCsv([[4006381333931, 123456789.123456, 0.1 + 0.2]]), '4006381333931,123456789.123456,0.3');

// PDF pages: the visible lower-left corner in page coordinates, for every turn, with a cropped box.
const page = (angle) => ({ getCropBox: () => ({ x: 100, y: 50, width: 300, height: 400 }), getRotation: () => ({ angle }) });
[[0, 100, 50, 300], [90, 400, 50, 400], [180, 400, 450, 300], [-90, 100, 450, 400], [450, 400, 50, 400]].forEach(([angle, x, y, width]) => {
  const v = u.pdfVisiblePage(page(angle));
  assert.deepEqual([v.at(0, 0), v.width], [{ x, y }, width]);
});

// The wording of the cron page, the password times and an empty key in the deduplicator.
const fromTool = (file, start, end, name) => {
  const code = fs.readFileSync(path.join(root, 'tools', file), 'utf8').replace(/\r\n/g, '\n');
  return new Function(`${code.slice(code.indexOf(start), code.indexOf(end))}\nreturn ${name};`)();
};
const explain = fromTool('cron-expression-generator.js', '    function explainValues', '    function parseCronField', 'explainCron');
[['0 9 * * 1,3,5', 'At minute 0, past hour 9:00, on Monday, Wednesday and Friday'], ['0 0 1 1,6 *', 'At minute 0, past hour 0:00, on day 1 of the month, in Jan and Jun'],
  ['0,30 9-17 * * 1-5', 'At minute 0 and 30, past hour 9:00 through 17:00, Monday through Friday'], ['5 4 * * 1-5/2', 'At minute 5, past hour 4:00, every 2 days from Monday through Friday'],
  ['*/15 * * * *', 'Every 15 minutes'], ['0 */6 * * 7', 'At minute 0, every 6 hours, on Sunday'], ['0 9 * 3-5 *', 'At minute 0, past hour 9:00, in Mar through May']
].forEach(([cron, want]) => assert.equal(explain(...cron.split(' ')), want));
const time = fromTool('password-strength.js', '    function formatCrackTime', '  }\n});', 'formatCrackTime');
[[95 ** 8 / 1000, '210,000 years'], [95 ** 11 / 1e11, '1,800 years'], [2 ** 85 / 1e11, '12 million years'], [3600 * 5, '5 hours'], [31536000 * 50, '50 years'], [1e30, 'Trillions of years']]
  .forEach(([seconds, want]) => assert.equal(time(Math.log10(seconds)), want));

console.log('Spreadsheet files: CSV reading, number typing, CSV writing, PDF placement, cron and password wording passed.');
