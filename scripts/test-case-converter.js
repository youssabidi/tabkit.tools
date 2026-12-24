// Checks the case converter: results, and that the page's guide matches its buttons.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');

// Only the converter block of utils.js: the rest of the file needs a browser.
const block = read('utils.js').match(/const CASE_LABELS = [\s\S]*?\nfunction convertCase[\s\S]*?\n}\n/);
assert.ok(block, 'convertCase not found in utils.js');
const sandbox = {};
vm.runInNewContext(block[0] + ';this.convertCase = convertCase; this.labels = CASE_LABELS;', sandbox);
const to = (type, text) => sandbox.convertCase(text, type).text;

const cases = [
  ['snake', 'getHTTPResponse', 'get_http_response'],
  ['camel', 'getHTTPResponse', 'getHttpResponse'],
  ['snake', 'parseJSONPayload', 'parse_json_payload'],
  ['snake', 'utf8 decoder', 'utf8_decoder'],
  ['snake', 'MP3Player', 'mp3_player'],
  ['camel', 'user_profile_data', 'userProfileData'],
  ['pascal', 'user profile data', 'UserProfileData'],
  ['kebab', "Don't Stop: Café & Bar", 'dont-stop-cafe-bar'],
  ['constant', 'max retry count', 'MAX_RETRY_COUNT'],
  ['snake', 'user.firstName', 'user_first_name'],
  ['snake', 'First Name\n  lastName\n\nE-mail', 'first_name\n  last_name\n\ne_mail'],
  ['snake', '한국어 이름', '한국어_이름'],
  ['title', "école supérieure don't STOP", "École Supérieure Don't Stop"],
  ['upper', 'straße é', 'STRASSE É'],
  ['lower', 'ÉCOLE', 'école'],
  ['sentence', 'HELLO WORLD. HOW ARE YOU? fine\nnext LINE', 'Hello world. How are you? Fine\nNext line'],
  ['sentence', '"WHAT?" SHE ASKED. "i\'m here," i said', '"What?" She asked. "I\'m here," I said'],
  ['sentence', '1. FIRST ITEM\n- SECOND, VERSION 3.5 IS OUT, i.e. NOW', '1. First item\n- Second, version 3.5 is out, i.e. now'],
  ['dedupe', 'a\nb\na\nc\nb', 'a\nb\nc']
];
for (const [type, input, expected] of cases) assert.equal(to(type, input), expected, `${type}: ${JSON.stringify(input)}`);
assert.equal(sandbox.convertCase('a\na\na', 'dedupe').message, 'Removed 2 duplicate line(s)');

// Every button calls a style that exists, on the page and in the deck, and both offer the same set.
const types = (src, re) => [...src.matchAll(re)].map((m) => m[1]).sort();
const page = read('case-converter.html');
const known = [...Object.keys(sandbox.labels), 'dedupe'].sort();
assert.deepEqual(types(page, /onclick="transformCase\('(\w+)'\)"/g), known);
assert.deepEqual(types(read('tools/case-converter.js'), /onclick="transformCase\('\$\{toolId\}', '(\w+)'\)"/g), known);

// The guide's step names each button exactly as printed, and the examples table shows real results.
const buttons = [...page.matchAll(/onclick="transformCase\('\w+'\)"[^>]*>([^<]+)</g)].map((m) => m[1]);
const steps = [...page.matchAll(/Click UPPERCASE,[^<"]*/g)].map((m) => m[0]);
assert.equal(steps.length, 2, 'the step is printed on the page and in the structured data');
for (const step of steps) for (const b of buttons) assert.ok(step.includes(b), `guide does not name the "${b}" button`);
for (const [type, label] of Object.entries(sandbox.labels)) {
  const row = page.match(new RegExp(`text-workspace-text">${label}</td>\\s*<td[^>]*>([^<]+)</td>`));
  assert.ok(row, `no example for ${label}`);
  assert.equal(row[1], to(type, 'getHTTPResponse for école'), `example for ${label}`);
}

console.log(`test-case-converter: ${cases.length} conversions, ${buttons.length} buttons match the guide`);
