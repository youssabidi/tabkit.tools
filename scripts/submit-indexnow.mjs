import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'tabkit.tools';
const KEY = '2d8f4a1c9e7b3065f1a4c8e2d9b7304a';
const SITEMAP_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'sitemap.xml');

const dryRun = process.argv.includes('--dry-run');
const xml = readFileSync(SITEMAP_PATH, 'utf8');
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

if (urls.length === 0) {
  console.error('No URLs found in sitemap.xml');
  process.exit(1);
}

if (dryRun) {
  console.log(`[dry-run] ${HOST}: ${urls.length} URLs ready for IndexNow`);
  process.exit(0);
}

for (let i = 0; i < urls.length; i += 10000) {
  const batch = urls.slice(i, i + 10000);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: `https://${HOST}/${KEY}.txt`,
      urlList: batch,
    }),
  });
  console.log(`IndexNow ${HOST} batch ${i / 10000 + 1}: HTTP ${res.status} (${batch.length} URLs)`);
  if (!res.ok) {
    console.error(await res.text());
    process.exit(1);
  }
}
