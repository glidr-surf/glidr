const CACHE = 'glidr-app';

const partsOf = (html) => [...html.matchAll(/(?:src|href)="(\/(?:_expo|assets)\/[^"]+)"/g)].map(([, path]) => path);

async function keepShell() {
  const response = await fetch('/', { cache: 'no-cache' });
  if (!response.ok) return;
  const parts = partsOf(await response.clone().text());
  const cache = await caches.open(CACHE);
  await Promise.all(parts.map(async (part) => (await cache.match(part)) ?? cache.add(part)));
  await cache.put('/', response);
  const known = new Set(['/', ...parts]);
  for (const { url } of await cache.keys()) if (!known.has(new URL(url).pathname)) await cache.delete(url);
}

self.addEventListener('install', (event) => event.waitUntil(keepShell().then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== location.origin) return;
  if (pathname === '/catalogue.json' || /^\/(privacy|terms|community|data)(\.html|\/)?$/.test(pathname)) return;
  if (request.mode === 'navigate') {
    const kept = caches.open(CACHE).then((cache) => cache.match('/'));
    event.respondWith(kept.then((shell) => shell ?? fetch(request)));
    event.waitUntil(keepShell().catch(() => undefined));
  } else if (/^\/(_expo|assets)\//.test(pathname)) {
    event.respondWith(caches.match(pathname).then((part) => part ?? fetch(request)));
  }
});
