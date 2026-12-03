// الشبكة أولاً حتى تصل التحديثات فوراً، والنسخة المخزنة عند انقطاع الإنترنت
const CACHE = 'modarrebi-v2';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'ui.js', 'shared.js', 'trainee.js', 'coach.js', 'exercises.js', 'art.js', 'config.js', 'manifest.webmanifest', 'img/icon-192.png', 'img/hero.jpg', 'img/workout.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const ok = url.origin === location.origin || url.href.startsWith('https://www.gstatic.com/firebasejs/');
  if (e.request.method !== 'GET' || !ok) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request)));
});
