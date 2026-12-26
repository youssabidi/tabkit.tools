const fs = require('fs');

const HIGH_PRIORITY_TOOLS = [
  'bank-statement-to-excel',
  'pdf-splitter',
  'pdf-merger',
  'json-formatter',
  'csv-to-excel',
  'invoice-generator',
  'image-compressor',
  'base64-encoder-decoder',
  'convert-chase-statement-to-excel',
  'secure-password-generator'
];

const SUPPORT_PAGES = {
  'about.html': { priority: '0.8', freq: 'monthly' },
  'guide.html': { priority: '0.8', freq: 'monthly' },
  'faq.html': { priority: '0.8', freq: 'monthly' },
  'privacy.html': { priority: '0.7', freq: 'monthly' },
  'terms.html': { priority: '0.7', freq: 'monthly' },
  'contact.html': { priority: '0.7', freq: 'monthly' },
  'report-issue.html': { priority: '0.6', freq: 'monthly' }
};

const today = new Date().toLocaleDateString('en-CA'); // local day, as git's %cs
const { execFileSync } = require('child_process');

// Day the page's own content (page + its tool script) last changed, so Google sees which pages changed.
// Uncommitted edits count as today. Lines that differ only in ?v= tags or spacing do not count:
// every asset build rewrites those tags in all pages.
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const norm = (l) => l.slice(1).replace(/\?v=[\w.-]+/g, '').replace(/\s+/g, '');
function changed(diff) {
  const lines = diff.split('\n').filter((l) => /^[-+](?![-+]{2} )/.test(l));
  const side = (c) => lines.filter((l) => l[0] === c).map(norm).filter(Boolean).join('\n');
  return side('-') !== side('+');
}
function lastmodOf(paths) {
  const dates = paths.filter((p) => fs.existsSync(p)).map((file) => {
    if (changed(git('diff', 'HEAD', '-U0', '--', file))) return today;
    for (const part of git('log', '-p', '-U0', '--format=@@@%cs', '--', file).split('@@@').slice(1)) {
      if (changed(part.slice(10))) return part.slice(0, 10);
    }
    return today;
  });
  return dates.sort().pop();
}

const files = fs.readdirSync('.').filter(f => f.endsWith('.html') && f !== '404.html');
const entries = [];

// 1. Root page
entries.push({
  url: 'https://tabkit.tools/',
  lastmod: lastmodOf(['index.html']),
  changefreq: 'daily',
  priority: '1.0'
});

// 2. Support pages
Object.keys(SUPPORT_PAGES).forEach(page => {
  if (fs.existsSync(page)) {
    const slug = page.replace('.html', '');
    entries.push({
      url: `https://tabkit.tools/${slug}`,
      lastmod: lastmodOf([page]),
      changefreq: SUPPORT_PAGES[page].freq,
      priority: SUPPORT_PAGES[page].priority
    });
  }
});

// 3. Tool pages (only canonical pages, skip aliases pointing elsewhere)
files.forEach(f => {
  if (f === 'index.html' || SUPPORT_PAGES[f]) return;
  const content = fs.readFileSync(f, 'utf8');
  const canonMatch = content.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const slug = f.replace('.html', '');
  const expectedUrl = `https://tabkit.tools/${slug}`;

  // noindex pages (e.g. the per-bank statement pages) stay out of the sitemap
  if (/name=["']robots["'][^>]*noindex/i.test(content)) {
    console.log(`Skipping noindex ${f}`);
    return;
  }

  // If canonical points elsewhere (e.g. random-password-generator -> secure-password-generator), skip
  if (canonMatch && canonMatch[1] !== expectedUrl) {
    console.log(`Skipping alias ${f} -> canonical: ${canonMatch[1]}`);
    return;
  }

  const isHighPri = HIGH_PRIORITY_TOOLS.includes(slug);
  entries.push({
    url: expectedUrl,
    lastmod: lastmodOf([f, `tools/${slug}.js`]),
    changefreq: isHighPri ? 'daily' : 'weekly',
    priority: isHighPri ? '0.9' : '0.8'
  });
});

let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
entries.forEach(e => {
  xml += `  <url>\n    <loc>${e.url}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>\n`;
});
xml += `</urlset>\n`;

fs.writeFileSync('sitemap.xml', xml, 'utf8');
console.log(`Generated sitemap.xml with ${entries.length} canonical URLs and date ${today}!`);
