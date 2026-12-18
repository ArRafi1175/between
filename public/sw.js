const cacheName = 'between-public-v2'
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'])
    const shell = await cache.match('/')
    const html = await shell.text()
    const assets = [...new Set([...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g)].map(match => match[1]))]
    await cache.addAll(assets)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('between-public-') && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (event.request.mode !== 'navigate' && !url.pathname.startsWith('/_next/static/') && !['/manifest.webmanifest','/icon-192.png','/icon-512.png'].includes(url.pathname)) return
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone()
      void caches.open(cacheName).then(cache => cache.put(event.request, copy))
    }
    return response
  }).catch(async () => (await caches.match(event.request)) || (event.request.mode === 'navigate' && await caches.match('/')) || Response.error()))
})
