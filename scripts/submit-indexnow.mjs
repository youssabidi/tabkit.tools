// Submit this site's URLs to IndexNow (Bing, Yandex, Seznam, Naver; not Google).
//   npm run indexnow                          all URLs in the live sitemap
//   npm run indexnow -- --changed <base-sha>  only pages whose file changed in <base-sha>..HEAD
//   add --dry-run to print the list without sending
// The URL list comes from the live sitemap, so run it after the deploy is live.
// --changed maps each sitemap URL to its source file (/ -> index.html, /x/ -> x/index.html, /x -> x.html)
// and keeps it if that file is in `git diff --name-only <base-sha>..HEAD`. Shared files (JS, CSS, data,
// workers) do not expand to pages. Same-host hreflang alternates of a changed page (e.g. ?lang=en) go too.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'tabkit.tools';
const KEY = '2d8f4a1c9e7b3065f1a4c8e2d9b7304a';
const PAGE_ROOT = ''; // where page files live, relative to the repo root
const PAGE_EXT = '.html';
const NOTE = '';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const ci = args.indexOf('--changed');
const base = ci >= 0 ? args[ci + 1] : null;
if (ci >= 0 && (!base || base.startsWith('--'))) {
  console.error('Usage: --changed <base-sha>');
  process.exit(1);
}

const res = await fetch(`https://${HOST}/sitemap.xml`, { headers: { 'Cache-Control': 'no-cache' } });
if (!res.ok) {
  console.error(`Failed to fetch https://${HOST}/sitemap.xml: HTTP ${res.status}`);
  process.exit(1);
}
const xml = await res.text();
const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => {
  const loc = (m[1].match(/<loc>([^<]+)<\/loc>/) || [])[1]?.trim();
  const alts = [...m[1].matchAll(/<xhtml:link[^>]*href="([^"]+)"/g)].map((a) => a[1].replace(/&amp;/g, '&'));
  return { loc, alts };
}).filter((e) => e.loc && new URL(e.loc).host === HOST);
if (entries.length === 0) {
  console.error('No URLs found in the live sitemap');
  process.exit(1);
}

let urls;
if (base) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
  const changed = new Set(execFileSync('git', ['diff', '--name-only', `${base}..HEAD`], { cwd: repo, encoding: 'utf8' })
    .split('\n').map((s) => s.trim()).filter(Boolean));
  const filesFor = (path) => {
    const p = decodeURIComponent(path).replace(/^\//, '');
    if (p === '') return [`index${PAGE_EXT}`];
    if (p.endsWith('/')) return [`${p}index${PAGE_EXT}`, `${p.slice(0, -1)}${PAGE_EXT}`];
    return [`${p}${PAGE_EXT}`, `${p}/index${PAGE_EXT}`];
  };
  const out = new Set();
  for (const e of entries) {
    if (filesFor(new URL(e.loc).pathname).some((f) => changed.has(PAGE_ROOT + f))) {
      out.add(e.loc);
      for (const a of e.alts) if (new URL(a).host === HOST) out.add(a);
    }
  }
  urls = [...out];
  if (NOTE) console.log(NOTE);
  if (urls.length === 0) {
    console.log(`IndexNow ${HOST}: 0 changed URLs since ${base}, nothing sent`);
    process.exit(0);
  }
} else {
  urls = entries.map((e) => e.loc);
}

if (dryRun) {
  console.log(`[dry-run] ${HOST}: ${urls.length} URLs ready for IndexNow`);
  if (base) for (const u of urls) console.log('  ' + u);
  process.exit(0);
}

for (let i = 0; i < urls.length; i += 10000) {
  const batch = urls.slice(i, i + 10000);
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: batch }),
  });
  console.log(`IndexNow ${HOST} batch ${i / 10000 + 1}: HTTP ${r.status} (${batch.length} URLs)`);
  if (!r.ok) {
    console.error(await r.text());
    process.exit(1);
  }
}
