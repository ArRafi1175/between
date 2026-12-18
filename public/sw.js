const cacheName = 'between-public-v1'
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'])))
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
