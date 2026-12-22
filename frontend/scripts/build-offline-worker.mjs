import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../dist/', import.meta.url);
const base = (process.env.LEOGID_WEB_BASE_URL || '').replace(/\/$/, '');
const paths = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(fileURLToPath(root), join(entry.parentPath, entry.name)))
  .sort();
const offlinePage = `${base}/offline-walks.html`;
const offlineRoute = `${base}/offline-walks`;
const urls = paths.filter(path =>
  path === 'offline-walks.html' ||
  /\.(?:js|css|woff2?|ttf|svg|png)$/i.test(path) && /^(?:_expo\/|assets\/)/.test(path),
).map(path => base + '/' + path.split('/').map(part => encodeURIComponent(part).replace(/%40/g, '@')).join('/'));
if (!urls.includes(offlinePage) || !urls.some(url => url.endsWith('.js'))) {
  throw new Error('Offline route or Expo bundles are missing from the web export.');
}

const cacheName = 'leogid-app-shell-' + Date.now();
const worker = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8');
await writeFile(new URL('offline-worker.js', root), worker
  .replace('__SHELL_NAME__', JSON.stringify(cacheName))
  .replace('__OFFLINE_PAGE__', JSON.stringify(offlinePage))
  .replace('__OFFLINE_ROUTE__', JSON.stringify(offlineRoute))
  .replace('__SHELL_URLS__', JSON.stringify(urls)));
console.log(`Prepared offline shell: ${urls.length} app resources.`);
