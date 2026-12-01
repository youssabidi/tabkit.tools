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

console.log('statement parser: 4 cases OK');
