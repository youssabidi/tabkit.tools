// Regression checks for the 2027-01-01 audit of the text and code tools (D1-D33). Run: node scripts/test-audit-d.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const els = {};
const el = (id) => els[id] || (els[id] = {
  id, value: '', textContent: '', innerHTML: '', className: '', scrollTop: 0, dataset: {}, style: {}, on: {}, buttons: [],
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener(t, f) { this.on[t] = f; }, dispatchEvent() {}, focus() {}, click() {},
  querySelectorAll() { return this.buttons; }, querySelector: () => null, replaceChildren() {}, appendChild() {}
});
const ctx = {
  console, URL, TextEncoder, TextDecoder, Blob, atob, btoa, setTimeout, clearTimeout, setInterval: () => 0, Uint8Array, Uint32Array, Int32Array,
  unescape, encodeURIComponent, decodeURIComponent, showToast() {}, navigator: {},
  localStorage: { getItem: () => null, setItem() {} },
  location: { pathname: '/', hostname: 'localhost', search: '', protocol: 'http:' },
  document: { getElementById: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: el('html'), body: el('body'), createElement: () => el('new'), head: el('head') }
};
ctx.window = { TOOLS_REGISTRY: {}, addEventListener() {}, location: ctx.location };
vm.createContext(ctx);
const load = (f) => vm.runInContext(read(f), ctx, { filename: f });
const utils = read('utils.js').split('/* PULSE:START')[0];
vm.runInContext(utils, ctx);
['css-html-minifier', 'sql-formatter', 'markdown-preview', 'curl-converter', 'jwt-decoder', 'regex-tester', 'unix-timestamp-converter', 'url-link-cleaner', 'base64-encoder-decoder'].forEach((n) => load(`tools/${n}.js`));
const run = (code) => vm.runInContext(code, ctx);
run('showToast = () => {}');

let failed = 0, passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { failed++; console.log('FAIL', name, '-', e.message.split('\n').slice(0, 6).join(' | ')); }
};
const fn = (name, ...args) => { ctx.__a = args; return run(`${name}(...__a)`); };
const has = (s, part) => assert.ok(String(s).includes(part), `missing ${JSON.stringify(part)} in ${JSON.stringify(s)}`);
const hasNot = (s, part) => assert.ok(!String(s).includes(part), `unwanted ${JSON.stringify(part)} in ${JSON.stringify(s)}`);
const eq = (a, b) => assert.strictEqual(a, b);

// D1-D6 minifier
test('D1 comment apostrophes', () => {
  eq(fn('minifyCss', ".a{color:red} /* Bob's fix */ .b{color:blue} /* Al's */ .c{margin:0}"), '.a{color:red}.b{color:blue}.c{margin:0}');
  has(fn('minifyCss', "/* it's */ .a{color:red} .b::after{content:'x'} /* end */ .c{margin:0}"), '.a{color:red}');
  has(fn('beautifyCss', ".a{color:red} /* Bob's */ .b{color:blue} /* Al's */"), '.b {');
});
const minifier = (mode, action, text) => {
  el('m_mode').value = mode; el('m_input').value = text; fn('processMinifier', 'm', action); return el('m_input').value;
};
test('D2 auto stays auto', () => {
  minifier('auto', 'minify', '.a { color : red }');
  eq(el('m_mode').value, 'auto');
  const out = minifier('auto', 'minify', '<ul> <li><a href="#">One</a> <a href="#">Two</a></li> </ul><pre>line 1\n    line 2</pre><!-- c -->');
  has(out, '</a> <a'); has(out, 'line 1\n    line 2'); hasNot(out, '<!--');
});
test('D4 strip comments', () => {
  eq(minifier('css', 'comments', 'a::after{content:"/* keep me */"}'), 'a::after{content:"/* keep me */"}');
  const h = '<script>var s="<!-- keep -->";</script><textarea><!-- user text --></textarea>';
  eq(minifier('html', 'comments', h), h);
  eq(minifier('html', 'comments', '<p title="<!--x-->">a<!-- gone --></p>'), '<p title="<!--x-->">a</p>');
});
test('D5 html minify', () => {
  eq(fn('minifyHtml', 'Price:\u00a0\u00a0\u00a010 USD'), 'Price:\u00a0\u00a0\u00a010 USD');
  const pre = '<div style="white-space:pre">col1    col2\n  <div>in    ner</div>\n  indented</div>';
  eq(fn('minifyHtml', pre), pre);
  eq(fn('minifyHtml', '<input   value="a    b">'), '<input value="a    b">');
  eq(fn('minifyHtml', '<div>\n  <a>x</a>\n  <a>y</a>\n</div>'), '<div> <a>x</a> <a>y</a> </div>');
});
test('D5 html beautify', () => {
  has(fn('beautifyHtml', '<p><b>un</b><i>believable</i> H<sub>2</sub>O</p>'), '<b>un</b><i>believable</i> H<sub>2</sub>O');
  has(fn('beautifyHtml', '<div data-x="a>b">x</div>'), 'data-x="a>b"');
  eq(fn('beautifyHtml', '<ul><li>a</li></ul>'), '<ul>\n  <li>\n    a\n  </li>\n</ul>');
});
test('D6 url()', () => has(fn('beautifyCss', '.a{background:url(data:image/png;base64,iVBOR) no-repeat}'), 'url(data:image/png;base64,iVBOR)'));

// D7, D8 SQL
const sql = (text, min) => { el('s_input').value = text; fn('formatSqlTool', 's', min); return el('s_input').value; };
test('D7 sql protected text', () => {
  const a = sql("select * from t where name = 'O\\'Brien and co' and city = 'order by the sea'", false);
  has(a, "'O\\'Brien and co'"); has(a, "'order by the sea'");
  has(sql('select 1 # note\nfrom t\nwhere a = 2', true), '# note\nfrom t where a = 2');
  has(sql('select 1 # note from x\nfrom t', false), '# note from x\nFROM t');
  has(sql('select * from #tmp\nwhere a = 2', true), 'from #tmp where a = 2');
  has(sql("select 'C:\\' as p, x from t where y = 'from here'", false), "'from here'");
  for (const min of [false, true]) {
    const c = sql('select [order from list], [a  and  b] from t', min);
    has(c, '[order from list]'); has(c, '[a  and  b]');
  }
  has(sql('select $$a  and  b$$', true), '$$a  and  b$$');
});
test('D8 accented names', () => {
  const o = sql('select trésor, créas, préon from données where préas = 1', false);
  for (const w of ['créas', 'préon', 'préas']) has(o, w);
  has(o, '\nWHERE préas');
});

// D9-D12 markdown
const md = (s) => fn('parseMarkdownToHtml', s);
test('D9 fences', () => {
  for (const open of ['```c#', '```js title="a.js"', '~~~']) {
    const h = md(`${open}\nvar x = 1;\n${open.slice(0, 3)}\n\n## After heading`);
    has(h, '>After heading</h2>'); has(h, '<pre');
  }
});
test('D10 escaped pipe', () => { const h = md('| a | b |\n|---|---|\n| p\\|q | 3 |'); has(h, '>p|q</td>'); has(h, '>3</td>'); });
test('D12 markdown forms', () => {
  has(md('[t](https://e.com "title")'), 'href="https://e.com"');
  const q = md('> # H\n> - a'); has(q, '<blockquote'); has(q, '>H</h1>'); has(q, '<li>a</li>');
  const l = md('- one\n  more\n- two'); eq(l.match(/<ul/g).length, 1); has(l, 'one more');
  has(md('3. c\n4. d'), '<ol start="3"');
});

test('D11 copied html', () => {
  let copied = null; ctx.navigator.clipboard = { writeText: (s) => { copied = s; } };
  el('md_input').value = '# Hi\n\ntext'; fn('copyMarkdownHtml', 'md'); eq(copied, '<h1>Hi</h1>\n<p>text</p>');
  copied = null; el('md_input').value = '  '; fn('copyMarkdownHtml', 'md'); eq(copied, null);
});

// D13-D18 curl
el('c_tabs').buttons = ['fetch', 'axios', 'python', 'go'].map((l) => Object.assign(el('c_' + l), { dataset: { lang: l } }));
run("window.TOOLS_REGISTRY['curl-converter'].init('c')");
const curl = (cmd, lang) => { el('c_' + lang).onclick(); el('c_input').value = cmd; el('c_input').on.input(); return el('c_output').value; };
const U = 'http://127.0.0.1:1/a';
test('D13 data-urlencode', () => {
  for (const l of ['fetch', 'axios', 'python', 'go']) has(curl(`curl ${U} --data-urlencode 'q=a&b=c d+e'`, l), 'q=a%26b%3Dc+d%2Be');
  has(curl(`curl -G ${U} --data-urlencode 'q=fish & chips' -d page=2`, 'fetch'), '?q=fish+%26+chips&page=2');
});
test('D14 @file', () => {
  for (const l of ['fetch', 'axios', 'python', 'go']) {
    const o = curl(`curl ${U} -d @body.json`, l); has(o, 'Not converted: @body.json'); eq((o.match(/@body\.json/g) || []).length, 1);
  }
  has(curl(`curl ${U} --data-raw @body.json`, 'fetch'), 'body: "@body.json"');
});
test('D15 ansi and cmd quoting', () => {
  const a = curl(`curl ${U} --data-raw $'{"msg":"line1\\nline2 it\\'s!"}'`, 'go');
  has(a, '{"msg":"line1\nline2 it\'s!"}');
  const c = curl('curl ^"https://a.test/x^" ^\n  -H ^"accept: */*^" ^\n  --data-raw ^"^{^\\^"a^\\^":1^}^"', 'fetch');
  has(c, 'fetch("https://a.test/x"'); has(c, '"accept": "*/*"'); has(c, 'body: JSON.stringify({"a":1})'); hasNot(c, '^');
});
test('D16 big numbers', () => {
  for (const l of ['fetch', 'axios', 'python']) has(curl(`curl ${U} -d '{"id":12345678901234567890,"x":1.0}'`, l), '12345678901234567890');
  has(curl(`curl ${U} -d '{"a": [1, 2]}'`, 'axios'), 'data: {"a": [1, 2]}');
});
test('D17 runnable code', () => {
  for (const l of ['fetch', 'axios']) {
    const o = curl(`curl "${U}?q=O'Brien"`, l);
    new Function('require', 'fetch', o);
  }
  const g = curl(`curl -X GET ${U} -d '{"q":1}'`, 'fetch'); hasNot(g, 'body:'); has(g, 'fetch cannot send a body');
});
test('D14 no false "Not converted"', () => hasNot(curl(`curl -X PUT -H 'A: b' --json '{}' -u a:b ${U}`, 'fetch'), 'Not converted'));
test('D18 repeated header', () => has(curl(`curl ${U} -H 'X-A: 1' -H 'X-A: 2'`, 'fetch'), '"X-A": "1, 2"'));

// D19 - D21
test('D19 case converter', () => {
  eq(fn('convertCase', 'Йод и ёлка', 'snake').text, 'йод_и_ёлка');
  eq(fn('convertCase', 'école', 'snake').text, 'ecole');
});
test('D20 count', () => { has(read('case-converter.html'), '[...val].length'); has(read('tools/case-converter.js'), '[...val].length'); });
test('D21 diff', () => {
  const a = Array.from({ length: 5000 }, (_, i) => 'l' + i), b = a.slice(); b[0] = 'X'; b[4999] = 'Y';
  eq(fn('computeLCSDiff', a, b).filter((x) => x.type !== 'same').length, 4);
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const lcs = (x, y) => { let p = new Array(y.length + 1).fill(0); for (const c of x) { const q = [0]; for (let j = 0; j < y.length; j++) q.push(c === y[j] ? p[j] + 1 : Math.max(q[j], p[j + 1])); p = q; } return p[y.length]; };
  for (let k = 0; k < 500; k++) {
    const mk = () => Array.from({ length: rnd(25) }, () => 'abcde'[rnd(5)]);
    const x = mk(), y = mk(), d = fn('computeLCSDiff', x, y);
    eq(d.filter((r) => r.type !== 'add').map((r) => r.text).join(), x.join());
    eq(d.filter((r) => r.type !== 'del').map((r) => r.text).join(), y.join());
    eq(d.filter((r) => r.type === 'same').length, lcs(x, y));
  }
  const big = fn('computeLCSDiff', a, a.map((s) => s + '!')); eq(big.length, 10000);
});
test('D3 handoff never targets notes', () => { eq(fn('handoffInput', 'text-diff-checker', el('root')).id, 'text-diff-checker_diffA'); });

// D22 - D24
test('D22 negative ms', () => {
  run("window.TOOLS_REGISTRY['unix-timestamp-converter'].init('u')");
  const at = (v) => { el('u_epochInput').value = v; el('u_epochInput').on.input({ target: el('u_epochInput') }); return el('u_outUtc').textContent; };
  has(at('-2208988800000'), '01 Jan 1900'); has(at('-86400'), '31 Dec 1969'); has(at('1767225600'), '01 Jan 2026');
});
const b64 = (s) => Buffer.from(s).toString('base64url');
const jwt = (payload, wrap) => {
  const t = `${b64('{"alg":"HS256"}')}.${b64(payload)}.sig`;
  el('j_input').value = wrap ? wrap(t) : t; fn('decodeJwtTool', 'j'); return [el('j_status').textContent, el('j_payload').textContent];
};
test('D23 big claims', () => has(jwt('{"user_id":1234567890123456789}')[1], '1234567890123456789'));
test('D24 badges', () => {
  const now = Math.floor(Date.now() / 1000);
  has(jwt(`{"nbf":${now + 86400},"exp":${now + 90000}}`)[0], 'Not valid yet');
  has(jwt('{"exp":0}')[0], 'Expired');
  hasNot(jwt('{"exp":1e20}')[0], 'Invalid Date');
  has(jwt('{"a":1}', (t) => 'Bearer ' + t)[0], 'No exp');
  has(jwt('{"a":1}', (t) => t.slice(0, 10) + '\n' + t.slice(10))[0], 'No exp');
  for (const bad of ['abc.def.ghi', `${b64('5')}.${b64('null')}.x`]) { el('j_input').value = bad; fn('decodeJwtTool', 'j'); has(el('j_status').textContent, 'Not a readable JWT'); hasNot(el('j_status').textContent, 'atob'); }
});

// D25, D26 regex
test('D25 layer follows scroll', () => has(read('tools/regex-tester.js'), 'highlight.scrollTop = textInput.scrollTop;\n  };'));
test('D26 zero length with u', () => {
  for (const [f, t, n] of [['gu', 'a😀b', 4], ['g', 'abc', 4]]) {
    const out = []; const w = { postMessage: (m) => out.push(m) }; vm.createContext(w);
    vm.runInContext(run('REGEX_WORKER_SRC'), w); w.onmessage({ data: { p: 'x*', f, t } });
    eq(out[0].out.length, n);
  }
});

// D28, D29 links
const links = (text) => {
  el('l_input').value = text; fn('cleanUrls', 'l'); return el('l_output').value;
};
const pageLinks = (text) => {
  vm.runInContext(read('url-link-cleaner.html').split('<script>').pop().split('</script>')[0], ctx);
  el('url_input').value = text; run('cleanUrls()'); const r = el('url_output').value; load('tools/url-link-cleaner.js'); return r;
};
test('D28/D29 link cleaner, both copies', () => {
  for (const clean of [links, pageLinks]) {
    eq(clean('https://a.test/p?utm_source=x&q=a%20b&download#h'), 'https://a.test/p?q=a%20b&download#h');
    eq(clean('https://a.test/x?sig=a~b*c%2F&fbclid=1'), 'https://a.test/x?sig=a~b*c%2F');
    eq(clean('HTTPS://A.Test/Path?fbclid=2'), 'HTTPS://A.Test/Path');
    eq(clean('see https://a.test/page. and (https://a.test/b) end'), 'https://a.test/page\nhttps://a.test/b');
    eq(clean('https://en.wikipedia.org/wiki/Foo_(bar)?utm_medium=a'), 'https://en.wikipedia.org/wiki/Foo_(bar)');
    eq(clean('https://a.test?utm_a=1\nhttps://a.test\nhttps://a.test/').split('\n').length, 1);
  }
});

// D30, D31, D33
test('D30 invalid json', () => { for (const s of ['{12345678901234567890:1}', '{"a":01234567890123456789}', '[00000000000000001]']) assert.throws(() => fn('formatJsonKeepingBigNumbers', s, true), s); });
test('D31 huge numbers', () => { eq(fn('formatJsonKeepingBigNumbers', '{"a":1e400,"b":-1E999}', true), '{"a":1e400,"b":-1E999}'); eq(fn('formatJsonKeepingBigNumbers', '[12345678901234567890]', true), '[12345678901234567890]'); });
test('D33 BOM', () => {
  el('b_input').value = '77u/Ym9t'; fn('convertBase64', 'b', 'decode'); eq(el('b_input').value, '\uFEFFbom');
  has(read('base64-encoder-decoder.html'), 'ignoreBOM: true');
});

// Review of the fix pass
test('review 1 markdown placeholder injection', () => {
  const evil = '[z](https://x/onmouseover=alert(1)//)\n\n> [a](http://y "`q`")';
  for (const s of [evil, '[a](http://y "`q`")', '[a](http://y/`q`)', '[z](https://e.com) \u00000\u0000']) {
    const h = md(s); hasNot(h, '\u0000');
    for (const attr of h.match(/\w+="[^"]*"/g) || []) hasNot(attr, '<');
  }
});
test('review 2 sql standard backslash', () => {
  for (const min of [false, true]) {
    has(sql("select * from t where a like 'x\\_%' escape '\\' and b like '%foo and  bar%'", min), "'%foo and  bar%'");
    has(sql("select 'C:\\' as p from t where b = '(from  x)'", min), "'(from  x)'");
    has(sql("select * from t where n = 'O\\'Brien' and m = 'it\\'s  from'", min), "'it\\'s  from'");
    has(sql("select 'the dogs\\' order  by' from t", min), "'the dogs\\' order  by'");
  }
});
test('review 3 carets in bash data', () => {
  has(curl(`curl ${U} -d '{"re":"^","x":"a^b","y":" ^"}'`, 'fetch'), 'JSON.stringify({"re":"^","x":"a^b","y":" ^"})');
});
test('review 4 unclosed tags are linear', () => {
  for (const s of ['<a ', '<a x="', '<!-- ', '<! ', '<div style="white-space:pre"><div ']) {
    const big = s.repeat(Math.ceil(60000 / s.length));
    const t = Date.now(); fn('detectCodeType', big); fn('minifyHtml', big); fn('beautifyHtml', big);
    assert.ok(Date.now() - t < 300, s + ' took ' + (Date.now() - t) + ' ms');
  }
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
