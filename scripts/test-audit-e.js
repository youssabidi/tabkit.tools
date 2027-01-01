// Regression checks for the group E audit (generators and calculators).
// Loads each tool's real script against a tiny fake DOM; no browser needed.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const nodeCrypto = require('crypto');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const inline = (f, marker) => [...read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes(marker));

function element(id) {
  const classes = new Set();
  const handlers = {};
  return {
    id, value: '', textContent: '', innerHTML: '', className: '', checked: false, title: '', handlers, options: [{ text: '' }], selectedIndex: 0, style: {},
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, on) => ((on === undefined ? !classes.has(c) : on) ? classes.add(c) : classes.delete(c)),
      replace: (a, b) => { classes.delete(a); classes.add(b); }, contains: (c) => classes.has(c),
    },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    setAttribute() {}, replaceChildren() {}, append() {},
    querySelector: () => element(id + ':child'),
  };
}

function load(source, extra = {}) {
  const els = {};
  const clock = { now: 1_800_000_000_000, timers: new Map(), n: 0 };
  class FakeDate extends Date {
    constructor(...a) { super(...(a.length ? a : [clock.now])); }
    static now() { return clock.now; }
  }
  const document = {
    title: 'page', hidden: false,
    getElementById: (id) => (els[id] ||= element(id)),
    addEventListener() {}, createElement: () => element('new'),
  };
  const context = {
    document, Date: FakeDate, TextEncoder, crypto: nodeCrypto.webcrypto, navigator: {},
    setInterval: (fn) => { clock.timers.set(++clock.n, fn); return clock.n; },
    clearInterval: (i) => clock.timers.delete(i), setTimeout: () => 0,
    showToast() {}, ...extra,
  };
  context.window = context;
  context.window.addEventListener = () => {};
  vm.createContext(context);
  vm.runInContext(source, context);
  const pass = (ms) => { clock.now += ms; [...clock.timers.values()].forEach(fn => fn()); };
  return { context, els, clock, pass, $: (id) => document.getElementById(id), run: (code) => vm.runInContext(code, context) };
}
const tool = (slug, extra, prefix = '') => {
  const t = load(prefix + read(`tools/${slug}.js`), extra);
  t.def = t.context.TOOLS_REGISTRY[slug];
  return t;
};

const tests = {};

tests['E3 QR keeps IPs, dates and decimals as text'] = () => {
  for (const [file, src] of [['page', inline('qr-code-generator.html', 'isPhoneNumber')], ['card', read('tools/qr-code-generator.js')]]) {
    const body = src.match(/function isPhoneNumber\(str\) \{[\s\S]*?\n\s*\}\n/)[0];
    const isPhone = vm.runInNewContext(`(${body})`);
    for (const s of ['192.168.1.1', '2027-01-01', '01/02/2027', '31.12.2026', '3.14159', '10.0.26300', '120.0.6099', '1.2.3', '1990-2000', '1990 – 2000', '2019-2024']) assert.equal(isPhone(s), false, `${file} ${s}`);
    for (const s of ['+974 5555 1234', '55551234', '(100) 200-300', '555.123.4567', '01.23.45.67.89', '+33.123456789', '1.555.123.4567', '4444-5555', '2000-1000', '2019 2024', '+1.2.345678', '8.800.555.35.35', '7.495.123.4567', '2.123.4567']) assert.equal(isPhone(s), true, `${file} ${s}`);
  }
};

function cron(m, h = '*', dom = '*', mon = '*', dow = '*') {
  const t = tool('cron-expression-generator');
  t.def.init('c');
  Object.entries({ min: m, hour: h, dom, month: mon, dow }).forEach(([k, v]) => { t.$('c_' + k).value = v; });
  t.$('c_min').handlers.input();
  return { text: t.$('c_explanation').textContent, runs: t.$('c_nextRuns').innerHTML };
}
const runCount = (r) => (r.runs.match(/Scheduled/g) || []).length;

tests['E4 cron names'] = () => {
  assert.equal(cron('0', '9', '*', '*', 'MON-FRI').runs, cron('0', '9', '*', '*', '1-5').runs);
  assert.equal(cron('0', '0', '1', 'jan', '*').runs, cron('0', '0', '1', '1', '*').runs);
  assert.equal(cron('0', '0', '*', '*', 'FRI-SUN').runs, cron('0', '0', '*', '*', '5-7').runs);
  assert.match(cron('0', '0', '*', 'JAN', 'MON').text, /in Jan, on Monday/);
};
tests['E5 cron rejects invalid fields'] = () => {
  for (const bad of ['*/0', '5-70', '1.5', '5x', '1,,5', '1-2-3', '*/5/5', '60', '5-1', '-5', 'abc', '@daily', '1, 5']) {
    const r = cron(bad);
    assert.match(r.text, /^Invalid minute/, bad);
    assert.equal(runCount(r), 0, bad);
  }
  assert.match(cron('*', '24').text, /^Invalid hour/);
  assert.match(cron('*', '*', '32').text, /^Invalid day-of-month/);
  assert.match(cron('*', '*', '*', '13').text, /^Invalid month/);
  assert.match(cron('*', '*', '*', '*', '8').text, /^Invalid day-of-week/);
  for (const ok of ['*', '*/5', '1,5', '1-10/2', '5/10', '0']) assert.equal(runCount(cron(ok)), 3, ok);
};
tests['E6 cron step larger than the field'] = () => assert.equal(cron('*/90').text, 'At minute 0');
tests['E7 cron day-of-month OR day-of-week wording'] = () => {
  assert.match(cron('0', '0', '13', '*', '5').text, /on day 13 of the month or on Friday/);
  assert.match(cron('0', '0', '13', '*', '1-5').text, /of the month or Monday through Friday/);
  assert.match(cron('0', '0', '*/2').text, /every 2 days of the month/);
  assert.match(cron('0', '0', '*', '*', '*/2').text, /every 2 days of the week/);
};
tests['E8 cron leap day'] = () => {
  const r = cron('0', '0', '29', '2');
  assert.equal(runCount(r), 3);
  assert.match(r.runs, /2028/);
  assert.match(cron('0', '0', '30', '2').runs, /never happens/);
};

const pickerPage = () => load(inline('random-name-picker.html', 'secureRandomInt'));
const pickerCard = () => { const t = tool('random-name-picker'); return t; };
function roll(kind, min, max) {
  const t = kind === 'page' ? pickerPage() : pickerCard();
  const p = kind === 'page' ? 'rnd_' : 'r_';
  t.$(p + 'min').value = min; t.$(p + 'max').value = max;
  // A hang shows up as a timeout instead of freezing the test run.
  vm.runInContext(kind === 'page' ? 'rollNumber()' : "rollNumber('r')", t.context, { timeout: 500 });
  return String(t.$(p + 'numRes').textContent);
}
tests['E9 huge range does not hang'] = () => assert.match(roll('page', '1', '5000000000'), /too large/i);
tests['E10 long winner name wraps'] = () => {
  for (const f of ['random-name-picker.html', 'tools/random-name-picker.js']) {
    const tag = read(f).match(/<div id="[^"]*_listRes"[^>]*>/)[0];
    assert.doesNotMatch(tag, /truncate/, f);
    assert.match(tag, /overflow-wrap:\s*anywhere/, f);
  }
};
tests['E11 number boxes are read exactly'] = () => {
  for (const kind of ['page', 'card']) {
    assert.equal(roll(kind, '1e3', '1e3'), '1000', kind);
    for (const [a, b] of [['', ''], ['1.5', '2.5'], ['1', '']]) assert.match(roll(kind, a, b), /whole numbers/i, `${kind} ${a}..${b}`);
    assert.equal(roll(kind, '5', '5'), '5', kind);
    assert.match(roll(kind, '9', '3'), /^[3-9]$/, kind);
  }
};

const converterSources = () => {
  const pick = (src) => [src.match(/const CONVERTER_CONFIG = \{[\s\S]*?\n\s*\};/)[0], src.match(/^( +)function formatNumber\(num\) \{[\s\S]*?\n\1\}/m)[0]];
  return [pick(inline('unit-converter.html', 'CONVERTER_CONFIG')), pick(read('tools/unit-converter.js'))];
};
tests['E12 small results are not shown as 0'] = () => {
  for (const [, fmt] of converterSources()) {
    for (const [dec, n, want] of [['2', 0.001, '0.001'], ['0', 0.4, '0.4'], ['4', 1.5, '1.5'], ['2', 0, '0'], ['2', -0.001, '-0.001']]) {
      const ctx = { precSelect: { value: dec }, precisionSelect: { value: dec } };
      assert.equal(vm.runInNewContext(`${fmt}; formatNumber(${n})`, ctx), want);
    }
  }
};
tests['E13 exact km/h and knot factors'] = () => {
  for (const [config] of converterSources()) {
    const u = vm.runInNewContext(`${config}; CONVERTER_CONFIG`).speed.units;
    assert.equal((1000000 * u.kn.ratio / u.kmh.ratio).toFixed(4), '1852000.0000');
    assert.equal((1000000 / u.kmh.ratio).toFixed(4), '3600000.0000');
  }
};

function strength(pwd) {
  const t = tool('password-strength');
  t.def.init('p');
  t.$('p_input').value = pwd;
  t.$('p_input').handlers.input();
  const ok = (id) => t.$('p_' + id).className.includes('emerald');
  return { score: t.$('p_scoreLabel').textContent, online: t.$('p_onlineTime').textContent, offline: t.$('p_offlineTime').textContent, len: ok('checkLen'), seq: ok('checkPatterns') };
}
tests['E14 emoji count as one character each'] = () => {
  const r = strength('😀'.repeat(6));
  assert.deepEqual([r.score, r.len, r.seq], ['Very Weak', false, false]);
  assert.equal(strength('Xk9#mQ2$vL7@nR4&').score, 'Very strong (80+ bits)');
};
tests['E15 reversed runs and singular units'] = () => {
  for (const s of ['987654321', '654321', 'zyxwvu', 'mnbvcxz', 'Xk#dcbaQ']) assert.equal(strength(s).seq, false, s);
  assert.equal(strength('Xk9#mQ2$vL7@nR4&').seq, true);
  assert.equal(strength('iloveyou').online, '1 second');
  assert.equal(strength('19900101').online, '1 hour');
};

tests['E16 SHA never writes the hash of old text'] = async () => {
  const cases = [
    [inline('sha256-hash-generator.html', 'generateHashes'), 'generateHashes()', 'hash_'],
    [read('tools/sha256-hash-generator.js'), "generateHashes('h')", 'h_'],
  ];
  for (const [src, call, p] of cases) {
    const t = load(src);
    const input = p === 'hash_' ? 'hash_input' : 'h_input';
    t.$(input).value = 'old';
    const first = t.run(call);
    t.$(input).value = '';
    await t.run(call);
    await first;
    assert.equal(t.$(p + 'sha256').value, '');
    t.$(input).value = 'abc';
    await t.run(call);
    assert.equal(t.$(p + 'sha512').value, nodeCrypto.createHash('sha512').update('abc').digest('hex'));
  }
};

tests['E17 chmod preset resets after a manual change'] = () => {
  const t = tool('chmod-calculator');
  t.def.init('m');
  const preset = () => { t.$('m_presets').value = '644'; t.$('m_presets').handlers.change({ target: t.$('m_presets') }); };
  preset();
  assert.equal(t.$('m_presets').value, '644');
  t.$('m_o_w').checked = true; t.$('m_o_w').handlers.change();
  assert.equal(t.$('m_presets').value, '');
  preset();
  assert.equal(t.$('m_cmd').value, 'chmod 644 filename.sh');
  t.$('m_octal').handlers.input({ target: { value: '700' } });
  assert.equal(t.$('m_presets').value, '');
};

const pomodoroPage = () => load(inline('pomodoro-timer.html', 'toggleTimer'));
const pomodoroCard = (permission = 'denied') => {
  const t = tool('pomodoro-timer', { Notification: { permission, requestPermission: () => Promise.resolve(permission) } });
  t.def.init('f');
  return t;
};
tests['E18 Start after time is up counts down again'] = () => {
  const p = pomodoroPage();
  p.run('setTimer(5); toggleTimer()'); p.pass(6 * 60000);
  assert.equal(p.$('pomo_display').textContent, '00:00');
  p.run('toggleTimer()'); p.pass(1000);
  assert.equal(p.$('pomo_display').textContent, '04:59');
  const c = pomodoroCard();
  c.run("setPomodoroTimer('f', 15); togglePomodoroTimer('f')"); c.pass(16 * 60000);
  c.run("togglePomodoroTimer('f')"); c.pass(1000);
  assert.equal(c.$('f_display').textContent, '14:59');
};
tests['E19 reopening the card keeps its running timer'] = () => {
  const c = pomodoroCard();
  c.run("setPomodoroTimer('f', 15); togglePomodoroTimer('f')"); c.pass(3000);
  c.els.f_display = element('f_display'); c.els.f_btnToggle = element('f_btnToggle');
  c.def.init('f');
  assert.equal(c.$('f_display').textContent, '14:57');
  assert.equal(c.$('f_btnToggle').textContent, 'Pause');
  c.pass(3000);
  assert.equal(c.$('f_display').textContent, '14:54');
  assert.equal(c.clock.timers.size, 1);
  c.pass(20 * 60000);
  assert.equal(c.$('f_btnToggle').textContent, 'Start');
};
tests['E21 card alert caption and number box'] = () => {
  assert.equal(pomodoroCard('denied').$('f_alerts').textContent, 'Sound on, desktop alerts blocked');
  const c = pomodoroCard('granted');
  assert.equal(c.$('f_alerts').textContent, 'Sound and desktop alerts on');
  c.run("togglePomodoroNotifications('f')");
  assert.equal(c.$('f_alerts').textContent, 'Sound on, desktop alerts off');
  assert.doesNotMatch(read('tools/random-name-picker.js').match(/<div id="\$\{toolId\}_numRes"[^>]*>/)[0], /\bw-12\b/);
};

(async () => {
  let failed = 0;
  for (const [name, test] of Object.entries(tests)) {
    try { await test(); console.log('PASS', name); }
    catch (e) { failed++; console.log('FAIL', name, '-', String(e.message).split('\n').slice(0, 3).join(' ')); }
  }
  console.log(failed ? `${failed} failed` : 'All group E checks passed');
  process.exit(failed ? 1 : 0);
})();
