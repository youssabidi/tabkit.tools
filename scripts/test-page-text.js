// Page text and structured data must match what the site does.
const fs = require('fs');
const assert = require('assert');
const pages = fs.readdirSync('.').filter((f) => f.endsWith('.html'));
const texts = [...pages, 'registry.js', 'llms.txt', 'llms-full.txt', 'components.js', ...fs.readdirSync('tools').map((f) => `tools/${f}`)];

// Statements that were wrong once and must not come back.
const GONE = ['25,000+ cities', '25,000+ global', '25,000+ searchable', 'immediately destroys', 'same-day review', 'public engineering roadmap',
  '24–48', 'capture group badges', 'PWA Manifest Generator', 'memory-hard', 'industry-grade', 'formula-injection neutralization', '&amp;amp;'];
for (const f of texts) {
  const s = fs.readFileSync(f, 'utf8');
  for (const g of GONE) assert(!s.includes(g), `${f}: "${g}" is not true or not wanted`);
}

// The claim is about files and inputs: the site also loads ads and counts page views.
for (const f of [...pages, 'components.js', 'badges/tabkit-private.svg']) assert(!/100% (client-side|in-browser|of its computation)/i.test(fs.readFileSync(f, 'utf8')), `${f}: say "your files and inputs never leave your browser"`);

const cities = JSON.parse(fs.readFileSync('cities.min.json', 'utf8'));
const count = Array.isArray(cities) ? cities.length : Object.keys(cities).length;
assert(count >= 7000, `the pages say 7,000+ cities, the file has ${count}`);

// FAQ data holds questions only (sync-schemas once read other headings as questions).
let questions = 0;
for (const f of pages) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    for (const g of data['@graph'] || [data]) {
      if (g['@type'] !== 'FAQPage') continue;
      for (const q of g.mainEntity) { questions++; assert(/\?$/.test(q.name), `${f}: FAQ entry is not a question: ${q.name}`); }
    }
  }
}

// Every tool page links to other tools without JavaScript.
const registry = {};
new Function('window', fs.readFileSync('registry.js', 'utf8'))(registry);
const ids = Object.keys(registry.TOOLS_REGISTRY);
for (const id of ids) {
  const main = fs.readFileSync(`${id}.html`, 'utf8').match(/<main[\s\S]*<\/main>/)[0];
  const links = [...main.matchAll(/href="\/([a-z0-9-]+)"/g)].map((x) => x[1]).filter((x) => x !== id && ids.includes(x));
  assert(links.length >= 1, `${id}.html has no link to another tool`);
}
console.log(`Page text test passed: ${texts.length} files, ${questions} FAQ questions, ${ids.length} tool pages linked.`);
