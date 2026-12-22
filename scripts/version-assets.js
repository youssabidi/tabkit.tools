// Cache-busting: append ?v=<content hash> to the shared CSS/JS references in every page.
//
// Why: the CDN/edge keeps /styles.css and /*.js for hours and a deploy does not purge them, so
// visitors could get new HTML with old CSS/JS. A content hash in the URL makes every change a new URL.
// Idempotent: run after `npm run build` (wired into the build script).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const SHARED = ['styles.css', 'utils.js', 'components.js', 'registry.js', 'home.css', 'home.js', 'tool.css'];

const hashOf = (files) => {
  const h = crypto.createHash('sha1');
  for (const f of files) h.update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 8);
};

const toolFiles = fs.readdirSync(path.join(root, 'tools')).filter((f) => f.endsWith('.js')).sort().map((f) => path.join(root, 'tools', f));
const hashes = {};
for (const f of SHARED) hashes[f] = hashOf([path.join(root, f)]);
// registry.js appends its own ?v= to lazily loaded tool scripts, so tools must change that hash too.
hashes['registry.js'] = hashOf([path.join(root, 'registry.js'), ...toolFiles]);

const ref = new RegExp('((?:href|src)=")(/?)(' + SHARED.map((s) => s.replace('.', '\\.')).join('|') + ')(\\?v=[0-9a-f]+)?(")', 'g');
let changedPages = 0;
for (const page of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
  const p = path.join(root, page);
  const before = fs.readFileSync(p, 'utf8');
  const after = before.replace(ref, (_, a, slash, name, _old, q) => `${a}${slash}${name}?v=${hashes[name]}${q}`);
  if (after !== before) {
    fs.writeFileSync(p, after);
    changedPages++;
  }
}
console.log(`version-assets: ${changedPages} pages updated`, hashes);
