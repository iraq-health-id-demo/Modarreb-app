// يعمل التطبيق بدون إنترنت: ملفات التطبيق + مكتبة Firebase + الخطوط تُحفظ على الجهاز.
// ملفات التطبيق: الشبكة أولاً (حتى تصل التحديثات) بمهلة قصيرة ثم النسخة المحفوظة.
const CACHE = 'modarrebi-v3';
const FIREBASE_VERSION = '10.12.2'; // يجب أن يطابق V في store.js
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'sync.js', 'ui.js', 'shared.js', 'trainee.js', 'coach.js', 'exercises.js', 'art.js', 'config.js', 'manifest.webmanifest',
  'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png', 'img/hero.jpg', 'img/hero2.jpg', 'img/workout.jpg'];
const SDK_PREFIX = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
const SDK = ['app', 'auth', 'firestore'].map(m => `${SDK_PREFIX}firebase-${m}.js`);
const NET_WAIT = 3000; // بعدها نعرض النسخة المحفوظة إن كان الإنترنت بطيئاً جداً

// مكتبة Firebase تُحمَّل بـ import() ديناميكياً وتستورد ملفات أخرى: نجلبها كلها مسبقاً
async function precacheSdk(cache) {
  const seen = new Set(), queue = [...SDK];
  while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue; seen.add(url);
    const r = await fetch(url);
    if (!r.ok) continue;
    await cache.put(url, r.clone());
    const text = await r.text();
    for (const m of text.matchAll(/(?:from|import)\s*["']((?:https:\/\/www\.gstatic\.com\/firebasejs\/|\.{1,2}\/)[^"']+\.js)["']/g)) queue.push(new URL(m[1], url).href);
  }
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES);
  try { await precacheSdk(cache); } catch {} // محاولة إضافية: تُحفظ أيضاً أثناء الاستخدام العادي
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const isStatic = url => url.href.startsWith(SDK_PREFIX) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
const storable = r => r && (r.ok || r.type === 'opaque');

// ملفات ثابتة الإصدار (Firebase والخطوط): النسخة المحفوظة أولاً
async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (storable(r)) cache.put(req, r.clone());
  return r;
}

async function networkFirst(e) {
  const req = e.request, cache = await caches.open(CACHE);
  const opts = { ignoreVary: true, ignoreSearch: req.mode === 'navigate' };
  const hit = await cache.match(req, opts) || (req.mode === 'navigate' ? await cache.match('index.html', opts) : undefined);
  const net = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  if (!hit) return net;
  return Promise.race([net.then(r => r.ok ? r : hit), new Promise(res => setTimeout(() => res(hit), NET_WAIT))]).catch(() => hit);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isStatic(url)) return e.respondWith(cacheFirst(req));
  if (url.origin === location.origin) e.respondWith(networkFirst(e));
});
