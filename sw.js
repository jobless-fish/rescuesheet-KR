// 화면과 차량 목록을 기기에 저장해 통신이 없어도 열리게 한다. 파일을 바꾸면 V 값을 올린다.
const V = 'app-2026-12-23-17', KEEP = 'sheets-v2';
// 고쳐서 다시 만든 그림. 기기에 남은 옛 사본을 지워 새로 받게 한다.
const FIXED = ['sheets/55bc79f6fb/1.webp', 'img/logo/alfa-romeo.webp', 'img/logo/alfa-romeo-d.webp', 'img/logo/mazda-d.webp', 'img/logo/suzuki-d.webp'];
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'lib/search.js', 'lib/icons.js', 'lib/viewer.js', 'lib/blocks.js', 'lib/glossary.js', 'data/index.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== KEEP).map(k => caches.delete(k)))).then(() => caches.open(KEEP)).then(c => Promise.all(FIXED.map(f => c.delete(f, { ignoreSearch: true })))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 시트·사진·로고는 이름이 바뀌지 않는 사본이라 한 번 받으면 기기 것을 그대로 쓴다. 계속 쓸 것이므로 받을 때는 브라우저에 임시로 남은 옛 파일 대신 서버 것을 확인한다.
  const keep = /\/(sheets|img|vendor)\//.test(u.pathname);
  e.respondWith(caches.open(keep ? KEEP : V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit && keep) return hit;
    const net = fetch(keep ? new Request(e.request, { cache: 'no-cache' }) : e.request).then(async r => { if (r.ok) await c.put(e.request, r.clone()).catch(() => {}); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
