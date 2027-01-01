// Checks the bank statement parser against real-world line shapes.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tools/bank-statement-to-excel.js'), 'utf8'), sandbox);
const parse = sandbox.window.TOOLS_REGISTRY['bank-statement-to-excel'].parseLines;
const rows = (lines) => JSON.parse(JSON.stringify(parse(lines)));

// US statement: withdrawals are unsigned; the running balance tells debit from credit.
// The last two rows' wording points the wrong way, so only the balance check can get them right.
assert.deepEqual(rows([
  '01/15 STARBUCKS STORE 1234 5.40 1,234.60',
  '01/16 ZELLE J SMITH 2,000.00 3,234.60',
  '01/17 CREDIT CARD PAYMENT 500.00 2,734.60'
]).map(r => [r.debit, r.credit, r.balance]), [[5.4, '', 1234.6], ['', 2000, 3234.6], [500, '', 2734.6]]);

// European format, and the date is never read as an amount.
assert.deepEqual(rows(['15.01.2026 Miete 1.234,56- 2.000,00']).map(r => [r.date, r.debit, r.balance]), [['15.01.2026', 1234.56, 2000]]);

// A total with no date is not a transaction.
assert.equal(parse(['Total monthly service fee 12.50']).length, 0);

// No balance to compare: signs and wording decide.
assert.deepEqual(rows(['Jan 3 Refund AMAZON 19.99', 'Jan 4 UBER (12.30)', 'Jan 5 SHELL 40.00']).map(r => [r.debit, r.credit]), [['', 19.99], [12.3, ''], [40, '']]);

// UK statement: an opening-balance line is a balance (not a 2,000 payment) and seeds the running
// balance, so the next unsigned amount is classified by it.
assert.deepEqual(rows([
  '02/11/2026 Opening balance 2,000.00',
  '03/11/2026 TESCO STORES 45.20 1,954.80',
  '04/11/2026 Balance brought forward 1,954.80'
]).map(r => [r.debit, r.credit, r.balance]), [['', '', 2000], [45.2, '', 1954.8], ['', '', 1954.8]]);

// Month names, day first or month first, with or without a year. The date is kept as printed.
assert.deepEqual(rows([
  '2 Mar Start balance 500.00',
  '2 Mar TESCO STORES 45.20 454.80',
  '02 Mar 2026 J SMITH 100.00 554.80',
  '3rd March 2026 Rent 54.80 500.00',
  '04-Mar-26 Coffee 5.00 495.00',
  'Mar 5, 2026 Uber 10.00 485.00',
  'Sept 6 Lunch 5.00 480.00'
]).map(r => [r.date, r.description, r.debit, r.credit, r.balance]), [
  ['2 Mar', 'Start balance', '', '', 500],
  ['2 Mar', 'TESCO STORES', 45.2, '', 454.8],
  ['02 Mar 2026', 'J SMITH', '', 100, 554.8],
  ['3rd March 2026', 'Rent', 54.8, '', 500],
  ['04-Mar-26', 'Coffee', 5, '', 495],
  ['Mar 5, 2026', 'Uber', 10, '', 485],
  ['Sept 6', 'Lunch', 5, '', 480]
]);

// Look-alikes: a shop name is not a month, and an amount is not a year.
assert.equal(parse(['12 Marks & Spencer 45.00', 'Unit 40 Mayfair 12.00']).length, 0);
assert.deepEqual(rows(['2 Mar 2000.00', '02/03/2026 12 MARKET ST 9.99']).map(r => [r.date, r.description, r.debit]), [['2 Mar', '', 2000], ['02/03/2026', '12 MARKET ST', 9.99]]);

// Date printed once a day: undated lines are added when the next balance proves them, with in/out worked out from it.
const pick = (r) => [r.date, r.description, r.debit, r.credit, r.balance];
assert.deepEqual(rows([
  '2 Mar Start balance 500.00',
  '2 Mar Card TESCO 45.20',
  'Ref: 8841 On 1 card',
  'J SMITH 100.00',
  'Direct debit EE 20.00 534.80',
  '3 Mar Coffee 4.80 530.00',
  'Lunch 10.00 520.00',
  'Balance carried forward 520.00'
]).map(pick), [
  ['2 Mar', 'Start balance', '', '', 500],
  ['2 Mar', 'Card TESCO', 45.2, '', ''],
  ['2 Mar', 'J SMITH', '', 100, ''],
  ['2 Mar', 'Direct debit EE', 20, '', 534.8],
  ['3 Mar', 'Coffee', 4.8, '', 530],
  ['3 Mar', 'Lunch', 10, '', 520]
]);

// The same across a page break: totals and repeated balances between pages are not payments.
assert.deepEqual(rows([
  '2 Mar Opening balance 100.00', '2 Mar Shop 10.00', 'Balance carried forward 90.00', 'Total payments 10.00',
  'Balance brought forward 90.00', 'Bakery 5.00 85.00'
]).map(pick), [['2 Mar', 'Opening balance', '', '', 100], ['2 Mar', 'Shop', 10, '', ''], ['2 Mar', 'Bakery', 5, '', 85]]);

// Undated amounts the balance does not confirm are details, not payments: fees, exchange lines, summaries.
assert.deepEqual(rows([
  '2 Mar Opening balance 100.00', '2 Mar Hotel Paris 50.00 50.00', 'Fee: 1.25', 'Rate 1.17 58.50', '3 Mar Taxi 10.00 40.00', 'Overdraft limit 250.00'
]).map(r => [r.description, r.debit, r.balance]), [['Opening balance', '', 100], ['Hotel Paris', 50, 50], ['Taxi', 10, 40]]);

// No balance at all, or two ways to reach it: nothing is added.
assert.equal(parse(['2 Mar Shop 10.00', 'Bakery 5.00']).length, 1);
assert.equal(parse(['2 Mar Opening balance 100.00', '2 Mar Alpha 10.00', 'Beta 10.00', 'Gamma 30.00 130.00']).length, 2);

// A page header's dates are not carried down to the payments; a date on a line of its own is.
assert.deepEqual(rows([
  '2 Mar Opening balance 100.00', '2 Mar Shop 10.00 90.00', '31 March 2026', '1 Mar - 31 Mar statement', 'Bakery 5.00 85.00', '4 Mar', 'Taxi 8.00 77.00'
]).map(r => [r.date, r.description]), [['2 Mar', 'Opening balance'], ['2 Mar', 'Shop'], ['2 Mar', 'Bakery'], ['4 Mar', 'Taxi']]);

// A payment abroad prints its own amount and rate: the balance shows which amount was paid. Both ways, money in and out.
assert.deepEqual(rows([
  '01/12/2026 Opening balance 5,000.00', '02/12/2026 Hotel EUR 100.00 @ 4.00 400.00 4,600.00', '03/12/2026 Refund USD 50.00 @ 3.64 182.00 4,782.00'
]).slice(1), [
  { date: '02/12/2026', description: 'Hotel EUR 100.00 @ 4.00', debit: 400, credit: '', balance: 4600 },
  { date: '03/12/2026', description: 'Refund USD 50.00 @ 3.64', debit: '', credit: 182, balance: 4782 }
]);

// Debit, credit and balance columns stay as they are, also newest first with equal amounts.
assert.deepEqual(rows(['03/12 Shop 20.00 0.00 60.00', '02/12 Shop 20.00 0.00 80.00', '01/12 Pay 0.00 100.00 100.00']).map(r => [r.debit, r.credit, !!r.check]),
  [[20, '', false], [20, '', false], ['', 100, false]]);

// Rows the balance cannot confirm are marked: a guessed first row, an amount that does not add up, a rate line with no balance before it.
assert.deepEqual(rows(['01/12 Transfer in 77 3,000.00 5,000.00', '02/12 Rent 1,000.00 4,000.00', '03/12 Shop 10.00 3,900.00', '04/12 Rent 900.00 3,000.00']).map(r => [r.debit, !!r.check]),
  [[3000, true], [1000, false], [10, true], [900, false]]);
assert.equal(rows(['01/12 Hotel EUR 100.00 @ 4.00 400.00 4,600.00'])[0].check, true);
assert.equal(rows(['01/12 CREDIT CARD PAYMENT 500.00 2,734.60'])[0].check, true);
// A printed minus is clear, also when the newest payment comes first.
assert.ok(rows(['03/12 Shop -4.50 90.00', '02/12 Bus -5.50 94.50', '01/12 Pay -1.00 100.00']).every(r => r.debit && !r.check));

// Statements with a debit and a credit column, 0.00 in the unused one, no balance and text centred over several lines.
const { excelDates } = sandbox.window.TOOLS_REGISTRY['bank-statement-to-excel'];
const serials = (list) => JSON.parse(JSON.stringify(excelDates(list)));
// 46327 is 1 November 2026.
for (const text of ['1 Nov 2026', '1st November 2026', '01-Nov-26', 'Nov 1, 2026', '2026-11-01', '01.11.2026']) assert.deepEqual(serials([text]), [46327], text);
assert.deepEqual(serials(['01/11/2026', '13/11/2026']), [46327, 46339]);
assert.deepEqual(serials(['11/01/2026', '11/13/2026']), [46327, 46339]);
assert.deepEqual(serials(['01/11/2026', '02/11/2026']), [null, null]); // order unknown
assert.deepEqual(serials(['13/11/2026', '11/14/2026']), [null, null]); // the dates disagree
assert.deepEqual(serials(['26-10-14', '26/10/01', '26.10.01', '31/10/26']), [null, null, null, null]); // may start with the year
assert.deepEqual(serials(['10.05.2026', '10.26.2026']), [46300, 46321]); // the second shows the month comes first
assert.deepEqual(serials(['12-34-2026', '01/02/2026']), [null, null]); // an impossible date proves nothing
assert.deepEqual(serials(['71/02/2026', '01/02/2026']), [null, null]);
assert.deepEqual(serials(['1 Nov 0206', '15 Jun 98', '2098-06-15', '15/06/1989']), [null, null, null, null]);
assert.deepEqual(serials(['1 Nov', '11/13', '31 Feb 2026', '1 Marks 2026', '']), [null, null, null, null, null]);

const { parseColumns } = sandbox.window.TOOLS_REGISTRY['bank-statement-to-excel'];
const columns = (pages) => JSON.parse(JSON.stringify(parseColumns(pages)));
const at = (str, middle, y, perWord) => { // text centred on a position, as one piece or as one piece per word
  const words = perWord ? str.split(' ') : [str];
  let x = middle - str.length * 2.5;
  return words.map(w => { const piece = { str: w, x, y, width: w.length * 5, height: 10 }; x += (w.length + 1) * 5; return piece; });
};
// Each payment: [date, description lines, debit, credit]. Returns the pieces of one page.
const sheet = (payments, { pitch = 12, pad = 6, heading = ['Date', 'Description', 'Debit', 'Credit'], footer = 40, top = false, perWord = false } = {}) => {
  let y = 800;
  const out = [];
  const row = (cells, ys) => cells.forEach((c, i) => c && out.push(...at(c, [50, 220, 400, 500][i], ys, perWord)));
  if (heading) { row(heading, y); y -= 30; }
  payments.forEach(([date, lines, debit, credit]) => {
    const first = y;
    lines.forEach((l, i) => out.push(...at(l, 220, first - i * pitch, perWord)));
    row([date, '', debit, credit], top ? first : first - (lines.length - 1) * pitch / 2);
    y = first - (lines.length - 1) * pitch - pitch - pad;
  });
  if (footer) out.push(...at('This is a sample statement', 220, y + pitch + pad - footer, perWord), ...at('Page 1 of 1', 220, y + pitch + pad - footer - 12, perWord));
  return out;
};
const texts = { 1: ['MONTHLY FEE'], 2: ['010126-3.94QAR', 'SAMPLE SHOP'], 3: ['CARD PAYMENT', '010126-11.98EUR', 'SAMPLE CAFE'] };
const wanted = (payments) => payments.filter(p => p[0]).map(([date, lines, debit, credit]) => {
  const n = (v) => Number(v.replace(/,/g, '')) || '';
  return { date, description: lines.join(' '), debit: n(debit), credit: n(credit), balance: '' };
});
// Every order of one, two and three lines, for four payments on a page, in several styles of page.
const styles = [{}, { top: true }, { perWord: true }, { pitch: 10, pad: 2 }, { pitch: 16, pad: 10 }, { footer: 14 + 10 }, { footer: 12 }, { heading: null }];
for (const style of styles) {
  for (let n = 0; n < 81; n++) {
    if (style.top && n >= 27 && n % 27 === 0) continue; // only the last payment has more lines: could be a footer, read as centred
    const payments = [0, 1, 2, 3].map(i => ['0' + (i + 1) + '/01/2026', texts[1 + Math.floor(n / 3 ** i) % 3], i % 2 ? '0.00' : '1,250.40', i % 2 ? '30.10' : '0.00']);
    const read = columns([sheet(payments, style), sheet(payments, style)]);
    assert.deepEqual(read.rows, [...wanted(payments), ...wanted(payments)], JSON.stringify([style, n]));
    assert.deepEqual([read.total, read.matches], [null, false]);
  }
}
// Amounts and dates inside a description stay there, also when they stand alone.
const mixed = [['01/01/2026', ['EUR 11.98 rate 4.00', 'SAMPLE HOTEL'], '47.92', '0.00'], ['02/01/2026', ['TRANSFER', 'VALUE DATE 03/01/2026', 'RENT'], '0.00', '2,000.00'], ['03/01/2026', ['MONTHLY FEE'], '5.00', '0.00'], ['04/01/2026', ['SAMPLE SHOP'], '5.00', '0.00']];
for (const perWord of [false, true]) {
  const withTotal = (debit) => columns([sheet([...mixed, ['', ['Total'], debit, '2,000.00']], { perWord })]);
  assert.deepEqual(withTotal('57.92').rows, wanted(mixed));
  assert.equal(withTotal('57.92').matches, true);
  assert.deepEqual([withTotal('67.92').matches, withTotal('67.92').total, withTotal('67.92').sums], [false, [67.92, 2000], [57.92, 2000]]);
}
// Credit printed before debit. A payment with two amounts is kept and marked.
const swapped = columns([sheet(mixed.map(([d, l, a, b]) => [d, l, b, a]), { heading: ['Date', 'Description', 'Credit', 'Debit'] })]);
assert.deepEqual(swapped.rows, wanted(mixed));
const odd = [...Array(12)].map((_, i) => ['0' + (1 + i % 9) + '/01/2026', ['SAMPLE SHOP'], '5.00', i === 5 ? '7.00' : '0.00']);
assert.deepEqual(columns([sheet(odd)]).rows.map(r => !!r.check), odd.map((_, i) => i === 5));
// A summary above the table does not decide the columns, also when it is dated or the table has no heading.
const box = [['Opening balance', 'Total debit', 'Total credit', 'Closing balance'], ['0.00', '57.92', '2,000.00', '1,942.08']]
  .flatMap((cells, i) => cells.flatMap((c, k) => at(c, 80 + k * 140, 860 - i * 14)));
const dates = [...at('31/01/2026', 50, 830), ...at('0.00', 300, 830), ...at('5,000.00', 560, 830)];
for (const heading of [['Date', 'Description', 'Debit', 'Credit'], ['Date', 'Description', 'Paid out', 'Paid in'], ['التاريخ', 'البيان', 'مدين', 'دائن'], null]) {
  const many = [...mixed, ...mixed];
  for (const above of [box, dates, [...box, ...dates]]) assert.deepEqual(columns([[...above, ...sheet(many, { heading })]]).rows, wanted(many));
}
assert.deepEqual(columns([sheet(mixed.map(([d, l, a, b]) => [d, l, b, a]), { heading: ['التاريخ', 'البيان', 'دائن', 'مدين'] })]).rows, wanted(mixed));
// Arabic glyphs are written with normal letters, so a search in Excel finds them.
assert.equal(columns([sheet([...mixed, ['05/01/2026', ['\uFE91\uFBFF\uFE96'], '5.00', '0.00']])]).rows[4].description, 'بيت');
// A layout with a balance is left to the reader above.
const three = ['20.00 0.00 60.00', '20.00 0.00 80.00', '15.00 0.00 100.00', '0.00 40.00 115.00'].map((t, i) => [...at('0' + (i + 1) + '/12/2026', 50, 700 - i * 20), ...at('SAMPLE SHOP', 200, 700 - i * 20), ...t.split(' ').flatMap((a, k) => at(a, 350 + k * 80, 700 - i * 20))]).flat();
assert.equal(parseColumns([three]), null);
assert.equal(parseColumns([[...three, ...at('Debit', 350, 730), ...at('Credit', 430, 730), ...at('Balance', 510, 730)]]), null);
assert.equal(parseColumns([sheet([['01/12/2026', ['SAMPLE SHOP'], '20.00', '60.00'], ['02/12/2026', ['SAMPLE SHOP'], '20.00', '40.00']])]), null);
assert.equal(parseColumns([[]]), null);

// The downloaded Excel file itself: written with the site's library, then read back.
const XLSX = require('../xlsx.full.min.js');
const utils = fs.readFileSync(path.join(__dirname, '../utils.js'), 'utf8');
// The last definition in utils.js is the one the browser uses.
vm.runInNewContext(utils.match(/function sanitizeSpreadsheetCell\(val\) \{[\s\S]*?\n\}/g).pop(), sandbox);
const { excelSheet } = sandbox.window.TOOLS_REGISTRY['bank-statement-to-excel'];
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, excelSheet(XLSX, [
  { date: '1 Nov 2026', description: 'SAMPLE SHOP', debit: 20, credit: '', balance: 0 },
  { date: '2 Nov', description: '=SAMPLE()', debit: '', credit: 5.5, balance: '' }
]), 'Transactions');
const saved = XLSX.read(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }), { cellNF: true }).Sheets.Transactions;
const cell = (at) => saved[at] && [saved[at].t, saved[at].v];
assert.deepEqual(['A2', 'B2', 'C2', 'E2'].map(cell), [['n', 46327], ['s', 'SAMPLE SHOP'], ['n', 20], ['n', 0]]);
assert.equal(saved.A2.z, 'yyyy-mm-dd');
assert.deepEqual(['A3', 'B3', 'D3'].map(cell), [['s', '2 Nov'], ['s', "'=SAMPLE()"], ['n', 5.5]]); // no year; formula defused

// Checks for audit 2027-01-01, group C.
const flow = (lines) => rows(lines).filter(r => r.debit !== '' || r.credit !== '').map(r => [r.debit, r.credit]);
// An account summary on top adds up to the ending balance, but its lines are not payments.
for (const [into, ...out] of [['Deposits and other additions', 'Withdrawals and other subtractions'], ['Deposits and Additions', 'ATM & Debit Card Withdrawals', 'Electronic Withdrawals']]) {
  const summary = ['Beginning balance on January 1, 2026 $1,000.00', into + ' 4,000.50', ...out.map((w, i) => w + (i ? ' -42.13' : out.length > 1 ? ' -100.00' : ' -142.13')), 'Ending balance on January 31, 2026 $4,858.37'];
  assert.deepEqual(flow([...summary, '01/05/26 ACME CORP 3,100.00', '01/21/26 MOBILE CHECK 900.50', '01/22/26 CITY WATER -142.13']), [['', 3100], ['', 900.5], [142.13, '']], into);
}
// The same shape with dates printed on their own lines is real payments.
assert.equal(flow(['2 Mar Opening balance 100.00', '4 Mar', 'Taxi 8.00', 'Bus 2.00', 'Closing balance 90.00']).length, 2);
// Card statement: a minus is money back, unsigned is spent, whatever the wording.
assert.deepEqual(flow(['Minimum Payment Due: $35.00', '01/03 Payment Thank You-Mobile -500.00', '01/11 BEST BUY RETURN -129.99', '01/12 INTEREST CHARGE 12.00']), [['', 500], ['', 129.99], [12, '']]);
// A bank's overdraft limit does not make it a card.
assert.deepEqual(flow(['Arranged overdraft credit limit 500.00', '01/03 GAS BILL -50.00', '01/04 Salary 900.00']), [[50, ''], ['', 900]]);
// A printed deposits total, or a section heading, shows that unsigned amounts are money in.
const signed = ['01/05 ACME 3,100.00', '01/06 SHOP -82.13', '01/09 MOBILE CHECK 900.50'];
assert.deepEqual(flow(['Total deposits and other additions 4,000.50', ...signed]), [['', 3100], [82.13, ''], ['', 900.5]]);
assert.deepEqual(flow(['Deposits and other additions', '01/09 MOBILE CHECK 900.50', 'Withdrawals and other subtractions', '01/10 CREDIT CARD BILL 20.00']), [['', 900.5], [20, '']]);
// With nothing to go by, the reading says it is a guess.
assert.equal(parse(signed).guessed, true);
assert.equal(parse(['Deposits', '01/09 MOBILE CHECK 900.50']).guessed, false);
// DR after a balance is an overdraft.
assert.deepEqual(rows(['01/01 Opening balance 50.00 CR', '02/01 RENT 80.00 30.00 DR', '03/01 TRANSFER IN 10.00 20.00 DR']).map(r => [r.debit, r.credit, r.balance]), [['', '', 50], [80, '', -30], ['', 10, -20]]);
assert.deepEqual(flow(['2 Mar 2026 Top-Up by *4411 500.00']), [['', 500]]);

// A heading that is not a known deposits or withdrawals one ends the section before it.
assert.deepEqual(flow(['Deposits', '01/05 Payroll 1,500.00', 'Card purchases', '01/06 Grocery 23.45', 'Fees', '01/07 Monthly fee 12.00']), [['', 1500], [23.45, ''], [12, '']]);
assert.deepEqual(flow(['Deposits', '01/05 Payroll 1,500.00', 'Subtotal: 1,500.00', 'Electronic Payments', '01/06 GAS BILL 50.00']), [['', 1500], [50, '']]);
assert.deepEqual(flow(['Withdrawals', '01/05 RENT 800.00', 'Credits', '01/06 Payroll 1,500.00']), [[800, ''], ['', 1500]]);
// One "credit limit" line is an advert, not a card statement.
for (const promo of [['Ask us about a higher credit limit'], ['Credit limit offers inside', 'Available credit on request', 'Your checking account'], ['Minimum payment due on your loan: see your savings letter']]) {
  assert.deepEqual(flow([...promo, '01/05 Payroll 900.00', '01/06 SHOP -23.45']), [['', 900], [23.45, '']], promo[0]);
}
assert.deepEqual(flow(['Credit Limit $5,000.00', 'Available Credit $4,000.00', '01/05 INTEREST CHARGE 12.00']), [[12, '']]);
// A card statement that mentions savings and a checking account is still a card statement.
assert.deepEqual(flow(['Minimum Payment Due $35.00', 'Payment Due Date 02/15/26', 'Credit Limit $5,000', '$62 36 months $2,232 (Savings=$1,234)', 'We will debit your checking account', '01/05 AMAZON 50.00', '01/06 AUTOPAY THANK YOU -200.00']).slice(-2), [[50, ''], ['', 200]]);
// Card evidence never overrides a section heading.
assert.deepEqual(flow(['Minimum Payment Due: $35.00', 'Deposits', '01/05 ACME 900.00']), [['', 900]]);

console.log('statement parser: 24 cases and Excel download OK');
