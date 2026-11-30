// Structural HTML guard: catches the kind of markup bugs that silently break a tool page.
//  - raw <pre>/<textarea>/<title>/<script>/<style> in prose (swallows the rest of the page)
//  - unbalanced container tags
//  - undefined custom elements used as header/footer
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
const KNOWN_CUSTOM = new Set(['tool-header', 'tool-footer', 'tabkit-footer']);
let failures = 0;

for (const f of files) {
  const html = fs.readFileSync(path.join(root, f), 'utf8');
  const problems = [];

  for (const tag of ['title', 'pre', 'textarea', 'script', 'style', 'xmp', 'plaintext', 'iframe', 'noscript', 'select', 'template']) {
    const open = (html.match(new RegExp('<' + tag + '(\\s|>)', 'gi')) || []).length;
    const close = (html.match(new RegExp('</' + tag + '\\s*>', 'gi')) || []).length;
    if (open !== close) problems.push(`<${tag}> opened ${open}x but closed ${close}x (escape literal tags in prose as &lt;${tag}&gt;)`);
  }
  for (const tag of ['main', 'article', 'section', 'div']) {
    const open = (html.match(new RegExp('<' + tag + '(\\s|>)', 'gi')) || []).length;
    const close = (html.match(new RegExp('</' + tag + '>', 'gi')) || []).length;
    if (open !== close) problems.push(`<${tag}> opened ${open}x but closed ${close}x`);
  }

  const custom = new Set((html.match(/<(tool|tabkit)-[a-z-]+/g) || []).map((s) => s.slice(1)));
  for (const c of custom) if (!KNOWN_CUSTOM.has(c)) problems.push(`unknown custom element <${c}> (never defined, renders nothing)`);

  if (f !== '404.html' && f !== 'index.html') {
    if (!/<tool-header\b/.test(html)) problems.push('missing <tool-header>');
    if (!/<tabkit-footer\b|<tool-footer\b|<footer\b/.test(html)) problems.push('missing footer');
  }

  if (problems.length) {
    failures += problems.length;
    console.error(`FAIL ${f}\n  - ${problems.join('\n  - ')}`);
  }
}

if (failures) {
  console.error(`\nverify-html: ${failures} problem(s) in ${files.length} pages`);
  process.exit(1);
}
console.log(`verify-html: ${files.length} pages OK`);
