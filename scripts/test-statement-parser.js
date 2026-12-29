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

console.log('statement parser: 15 cases OK');
