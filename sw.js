/* 디에이치 아델스타 59A 평면도 뷰어 서비스 워커
   - 범위: /adelstar-59a/
   - 껍데기(index·3D 뷰어·three.js·manifest·아이콘·평면도)는 미리 캐시하고,
     방 사진은 한 번 본 것만 캐시에 담아 오프라인에서도 다시 보이게 합니다.
   - 온라인일 때는 network-first — 고친 파일이 바로 반영됩니다. */
const CACHE = 'adelstar-59a-v4-3d-ne48';
const SCOPE_PATH = new URL('./', self.location).pathname;
const SHELL = [
  './',
  './index.html',
  './viewer-3d.html',
  './assets/three.module.min.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './assets/floorplan.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;

  /* 방 사진처럼 잘 바뀌지 않는 파일은 캐시를 먼저 씁니다. */
  if (/\/assets\/(room-\d+\.jpg|floorplan\.png)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(hit =>
        hit || fetch(req).then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => {
          if (hit) return hit;
          if (req.mode === 'navigate') {
            return caches.match('./index.html').then(page => page || Response.error());
          }
          return Response.error();
        })
      )
  );
});
