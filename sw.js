// 화면과 차량 목록을 기기에 저장해 통신이 없어도 열리게 한다. 파일을 바꾸면 V 값을 올린다.
const V = 'app-2026-12-24-52', KEEP = 'sheets-v2', GUIDES = 'https://raw.githubusercontent.com/jobless-fish/rescuesheet-KR/guides/pages/';
// 고쳐서 다시 만든 그림과 고친 횟수. 같은 그림을 또 고치면 숫자를 올린다.
const FIXED = { 'sheets/55bc79f6fb/1.webp': 1, 'img/logo/alfa-romeo.webp': 1, 'img/logo/alfa-romeo-d.webp': 1, 'img/logo/mazda-d.webp': 1, 'img/logo/suzuki-d.webp': 1, 'sheets/2e5f28d739/1.webp': 1, 'sheets/4f1f1ed58c/1.webp': 1, 'sheets/4f1f1ed58c/2.webp': 1, 'sheets/4ff4d13fce/1.webp': 1, 'sheets/a30cad9f9b/1.webp': 1, 'sheets/a30cad9f9b/2.webp': 1, 'sheets/c347335454/1.webp': 1 };
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'lib/search.js', 'lib/icons.js', 'lib/viewer.js', 'lib/sections.js', 'lib/settings.js', 'lib/saved.js', 'lib/install.js', 'font/pretendard-Medium.woff2', 'font/pretendard-SemiBold.woff2', 'font/pretendard-Bold.woff2', 'data/index.json', 'data/rev.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== KEEP).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => { renew(); })));

// 고친 그림은 새것을 다 받은 뒤에 바꿔 넣는다. 받지 못하면 저장해 둔 사본을 그대로 두고, 다음에 앱을 열 때 다시 받는다.
let busy;
function renew() {
  return busy ??= (async () => {
    const c = await caches.open(KEEP), m = await c.match('fixed.json'), done = m ? await m.json() : {}, L = Object.keys(FIXED).filter(f => done[f] !== FIXED[f]);
    await Promise.all(L.map(async f => { if (await c.match(f)) { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) return; await c.put(f, r); } done[f] = FIXED[f]; }).map(p => p.catch(() => {})));
    if (L.length) await c.put('fixed.json', new Response(JSON.stringify(done)));
  })().catch(() => {}).finally(() => { busy = null; });
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.search === '?new' || (u.origin !== location.origin && !u.href.startsWith(GUIDES))) return;
  if (e.request.mode === 'navigate') e.waitUntil(renew());
  // 시트·사진·로고는 이름이 바뀌지 않는 사본이라 한 번 받으면 기기 것을 그대로 쓴다. 계속 쓸 것이므로 받을 때는 브라우저에 임시로 남은 옛 파일 대신 서버 것을 확인한다.
  const keep = u.origin !== location.origin || /\/(sheets|img)\//.test(u.pathname), ko = /\/(ko\.json|p\d+\.webp)$/.test(u.pathname), path = u.href.split('?')[0].slice(self.registration.scope.length);
  e.respondWith(caches.open(keep ? KEEP : V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    // 앱 파일은 설치할 때 한꺼번에 받은 것만 쓴다. 하나씩 새로 받으면 도중에 끊겼을 때 새것과 옛것이 섞인다.
    if (hit && !ko) { if (!FIXED[path] || !path.startsWith('sheets/')) return hit; await Promise.race([renew(), new Promise(r => setTimeout(r, 3000))]); return await c.match(e.request, { ignoreSearch: true }) || hit; }
    const net = fetch(keep ? new Request(e.request, { cache: 'no-cache' }) : e.request).then(async r => { if (r.ok) await c.put(e.request, r.clone()).catch(() => {}); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; } // 한글 자료는 고쳐질 수 있어 뒤에서 새로 받아 둔다
    return net;
  }));
});
