import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const root='dist';
async function listFiles(dir) {
  const entries=await readdir(dir,{withFileTypes:true});
  const files=await Promise.all(entries.map(entry=>{
    const path=join(dir,entry.name);
    return entry.isDirectory()?listFiles(path):[path];
  }));
  return files.flat().filter(path=>!path.endsWith('sw.js'));
}
const files=await listFiles(root);
const hash=createHash('sha256');
for (const file of files.sort()) {
  hash.update(relative(root,file));
  hash.update(await readFile(file));
}
const version=hash.digest('hex').slice(0,12);
const urls=files.map(file=>relative(root,file).split(sep).join('/'));
const worker=`const CACHE = 'aurex-static-${version}';
const SCOPE = self.registration.scope;
const FILES = ${JSON.stringify(urls)}.map(path => new URL(path,SCOPE).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('aurex-static-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(new URL('index.html',SCOPE).href)));
  } else if (FILES.includes(url.href)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});
`;
await writeFile(join(root,'sw.js'),worker);
console.log('Aurex offline worker generated:',version);
