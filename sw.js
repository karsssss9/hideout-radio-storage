const cacheName = 'hideout-radio-storage-v1';
const files = ['./', './bridge.js'].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || !files.includes(event.request.url)) return;
    event.respondWith(caches.open(cacheName).then(async cache => {
        const cached = await cache.match(event.request);
        return cached || fetch(event.request);
    }));
});
