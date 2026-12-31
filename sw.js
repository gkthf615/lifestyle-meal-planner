// 설치한 앱이 인터넷 없이도 열리게 한다. 연결되어 있으면 항상 새 파일을 먼저 받아서 예전 화면이 남지 않는다.
const CACHE = 'meal-planner-1';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const keep = async (req, res) => { if (res.ok) (await caches.open(CACHE)).put(req, res.clone()); return res; };

async function fresh(req) {
  const old = await caches.match(req, {ignoreSearch: true});
  const net = fetch(req, {cache: 'no-cache'}).then(res => keep(req, res));
  if (!old) return net;
  // 연결이 아주 느리면 3초만 기다리고 저장해 둔 화면을 먼저 보여 준다
  return Promise.race([net.catch(() => old), new Promise(done => setTimeout(done, 3000, old))]);
}

// 영수증 읽는 도구(ocr/)는 한 번만 받는다. 주소 끝의 ?v= 숫자가 바뀌면 새로 받고 옛 파일은 지운다.
async function once(req, url) {
  const c = await caches.open(CACHE), old = await c.match(req); if (old) return old;
  const res = await fetch(req);
  if (res.ok) { const copy = res.clone(); c.keys().then(ks => ks.filter(k => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).forEach(k => c.delete(k))).then(() => c.put(req, copy)).catch(() => {}); }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (/\/ocr\//.test(url.pathname)) e.respondWith(once(req, url));
    else if (req.mode === 'navigate' || /\/(icons\/|manifest)/.test(url.pathname)) e.respondWith(fresh(req));
  } else if (url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(old => old || fetch(req).then(res => keep(req, res))));
  } else if (url.hostname === 'fonts.googleapis.com') {
    e.respondWith(fresh(req));
  }
});
