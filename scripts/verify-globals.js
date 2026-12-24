// Fails when a page's inline <script> re-declares a top-level let/const/class that a shared
// script (utils.js, components.js, registry.js) already declares. Browsers throw
// "Identifier has already been declared" and skip the whole inline script, so the tool silently
// stops working (time-zone-converter was dead for two months this way).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SHARED = ['utils.js', 'components.js', 'registry.js'];
const declared = (src) => [...src.matchAll(/^(?:let|const|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);

const owner = {};
for (const f of SHARED) declared(fs.readFileSync(path.join(root, f), 'utf8')).forEach(n => { owner[n] = f; });

const functionOwner = {};
for (const f of SHARED) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) functionOwner[m[1]] = f;
// Same job in both places, so it does not matter which one wins.
const SAME_ON_PURPOSE = ['time-zone-converter.html:loadCitiesDatabase', 'time-zone-converter.html:fallbackIntlZones'];

let problems = 0;
for (const page of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const loaded = SHARED.filter(f => new RegExp(`src="/?${f.replace('.', '\\.')}`).test(html));
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  // Top level of an inline script = indented at most 4 spaces in these pages.
  for (const m of inline.matchAll(/^\s{0,4}(?:let|const|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    const name = m[1];
    if (owner[name] && loaded.includes(owner[name])) {
      console.error(`${page}: "${name}" is already declared in ${owner[name]}`);
      problems++;
    }
  }
  // Shared scripts are deferred, so they run after the inline script and silently replace a function
  // of the same name (the case converter's Copy button did nothing for that reason).
  for (const m of inline.matchAll(/^\s{0,6}(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
    const name = m[1];
    if (SAME_ON_PURPOSE.includes(`${page}:${name}`)) continue;
    if (functionOwner[name] && loaded.includes(functionOwner[name])) {
      console.error(`${page}: function "${name}" is replaced by the one in ${functionOwner[name]}`);
      problems++;
    }
  }
}

// tools/*.js are loaded next to the shared scripts on the homepage workbench, so the same rule applies.
for (const f of fs.readdirSync(path.join(root, 'tools')).filter(f => f.endsWith('.js'))) {
  for (const name of declared(fs.readFileSync(path.join(root, 'tools', f), 'utf8'))) {
    if (owner[name]) {
      console.error(`tools/${f}: "${name}" is already declared in ${owner[name]}`);
      problems++;
    }
  }
}

if (problems) process.exit(1);
console.log('verify-globals: no duplicate globals');
