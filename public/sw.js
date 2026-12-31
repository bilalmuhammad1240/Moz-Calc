// Só guarda a página offline e ficheiros estáticos. Nunca guarda páginas com dados financeiros.
const C = 'mizan-v1';
async function precache() {
  const cache = await caches.open(C);
  const res = await fetch('/offline', { cache: 'reload' });
  if (!res.ok || res.redirected) return;
  const html = await res.clone().text();
  await cache.addAll([...new Set(html.match(/\/_next\/static\/[^"'\\ )]+\.(js|css)/g) || [])]);
  await cache.put('/offline', res);
}
self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('message', (e) => e.waitUntil(precache().catch(() => {})));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match('/offline')));
  } else if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      const copy = res.clone();
      if (res.ok) caches.open(C).then((c) => c.put(request, copy));
      return res;
    })));
  }
});
