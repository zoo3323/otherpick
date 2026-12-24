// 매장에서 전파가 약해도 열리게 하는 서비스워커.
// 등록할 때 데이터 판 번호를 붙인다: navigator.serviceWorker.register('/sw.js?v=2026-11-29')
// 번호가 바뀌면 새 판을 먼저 받아 두고, 그다음에 옛 저장분을 지운다. 이 파일의 동작을 바꾸면 REV를 올린다.
const REV = 17;
const PREFIX = 'local-pick-';
const CACHE = `${PREFIX}${REV}-${new URL(self.location).searchParams.get('v') || 'dev'}`;
const CORE = ['/', '/us/', '/shelf/', '/list/', '/my/'];
const PAGE_TIMEOUT = 3000;
const WAIT_LIMIT = 15000; // 저장된 것이 없을 때 기다리는 한도
const INSTALL_LIMIT = 40000;

// 이름에 내용 지문이 들어 있어 절대 바뀌지 않는 파일
const isHashed = (path) => path.startsWith('/_astro/');
const isStatic = (path) => isHashed(path) || (/\.(css|js|mjs|woff2?|png|jpe?g|webp|avif|svg|webmanifest)$/.test(path) && path !== '/sw.js' && !path.startsWith('/og/'));
// utm 같은 꼬리표와 끝 슬래시 차이를 없앤 저장 이름
const pageKey = (path) => (path.endsWith('/') || /\.[a-z0-9]+$/i.test(path) ? path : `${path}/`);
const storable = (res) => res.ok && res.type === 'basic' && !res.redirected;

/** HTML이나 CSS 글에서 화면을 그리는 데 필요한 파일 주소를 찾는다. */
function assetsIn(text, base) {
  const found = new Set();
  for (const [, a, b] of text.matchAll(/(?:href|src)=["']([^"']+)["']|url\(["']?([^"')]+)["']?\)/g)) {
    const url = new URL((a || b).replace(/&amp;/g, '&'), base);
    if (url.origin === self.location.origin && isStatic(url.pathname)) found.add(url.pathname);
  }
  return [...found];
}

async function saveFile(cache, path) {
  if (await cache.match(path)) return;
  const res = await fetch(path);
  if (!storable(res)) throw new Error(`${res.status} ${path}`);
  await cache.put(path, res.clone());
  if (path.endsWith('.css')) await Promise.allSettled(assetsIn(await res.text(), new URL(path, self.location)).map((p) => saveFile(cache, p)));
}
async function savePage(cache, path) {
  let res = await cache.match(path);
  if (!res) {
    res = await fetch(path, { cache: 'no-cache' });
    if (!storable(res)) throw new Error(`${res.status} ${path}`);
    await cache.put(path, res.clone());
  }
  await Promise.allSettled(assetsIn(await res.text(), new URL(path, self.location)).map((p) => saveFile(cache, p)));
}
async function inTurns(list, job, width = 4) {
  const queue = [...list];
  await Promise.all(Array.from({ length: width }, async () => {
    while (queue.length) await job(queue.shift()).catch(() => {});
  }));
}
const oldCaches = async () => (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);

async function sitemapPages() {
  if (self.navigator.connection?.saveData) return []; // 데이터 절약을 켠 사람에게는 미리 받지 않는다
  const res = await fetch('/sitemap.xml');
  return res.ok ? [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname).filter((p) => p.split('/').length < 5) : []; // 제품과 질문 화면은 열었을 때만 저장한다
}
async function seenPages() {
  const paths = new Set();
  for (const name of await oldCaches()) {
    for (const req of await (await caches.open(name)).keys()) {
      const { pathname } = new URL(req.url);
      if (pathname.endsWith('/')) paths.add(pathname);
    }
  }
  return [...paths];
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map((path) => savePage(cache, path)));
    // 나머지 품목은 되는 만큼만 미리 받는다. 하나 실패해도 설치는 된다.
    const all = [...new Set([...(await seenPages()), ...(await sitemapPages().catch(() => []))])];
    await Promise.race([inTurns(all, (path) => savePage(cache, path)), new Promise((done) => setTimeout(done, INSTALL_LIMIT))]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const name of await oldCaches()) {
      // 새 판을 못 받은 페이지가 있으면 옛 판이라도 옮겨 둔다. 한 번 본 것은 다시 열려야 한다.
      const old = await caches.open(name);
      const requests = await old.keys();
      const missing = [];
      for (const req of requests) if (new URL(req.url).pathname.endsWith('/') && !(await cache.match(req))) missing.push(req);
      if (missing.length) {
        for (const req of requests) {
          const { pathname } = new URL(req.url);
          if ((missing.includes(req) || isHashed(pathname)) && !(await cache.match(req))) await cache.put(req, await old.match(req));
        }
      }
      await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

const OFFLINE = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>저장되지 않은 화면</title>
<style>body{margin:0;padding:12vh 20px;font:500 17px/1.55 "Pretendard Sub",Pretendard,"Apple SD Gothic Neo",sans-serif;color:#14171c;background:#fff;word-break:keep-all}h1{font-size:30px;line-height:1.2;letter-spacing:-.03em;margin:0 0 10px}p{margin:0 0 28px}a{display:flex;align-items:center;justify-content:center;min-height:56px;margin-bottom:8px;border-radius:10px;background:#f3f5f7;color:#14171c;font-weight:800;text-decoration:none}a.go{background:#ffd21f}</style>
<h1>저장되지 않은 화면</h1><p>인터넷이 연결되면 열 수 있습니다. 한 번 연 품목은 인터넷 없이도 열립니다.</p><a class="go" href="">다시 열기</a><a href="/">저장된 첫 화면으로</a></html>`;

/** 새로 받지 못해 저장본을 보여줄 때 그 화면에 까닭을 알린다. why: slow(늦음), error(서버 오류), offline(연결 안 됨) */
async function tellWhy(event, why) {
  for (let i = 0; i < 20; i++) {
    const client = event.resultingClientId && await self.clients.get(event.resultingClientId);
    if (client) client.postMessage({ stale: why });
    if (client && i > 2) return;
    await new Promise((done) => setTimeout(done, 400));
  }
}
const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));

async function pageFirstFromNetwork(event) {
  const key = pageKey(new URL(event.request.url).pathname);
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(async (res) => {
    if (storable(res)) await cache.put(key, res.clone());
    return res;
  });
  event.waitUntil(network.catch(() => {})); // 늦게 온 답도 다음을 위해 저장한다
  const saved = await cache.match(key);
  try {
    const res = await Promise.race([network, timeout(saved ? PAGE_TIMEOUT : WAIT_LIMIT)]);
    if (res.status < 500 || !saved) return res;
    event.waitUntil(tellWhy(event, 'error'));
    return saved;
  } catch (e) {
    if (saved) event.waitUntil(tellWhy(event, e.message === 'timeout' ? 'slow' : 'offline'));
    return saved ?? new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function staticFirstFromCache(event) {
  const { pathname } = new URL(event.request.url);
  const cache = await caches.open(CACHE);
  const saved = await cache.match(pathname);
  if (saved && isHashed(pathname)) return saved;
  const network = fetch(event.request).then(async (res) => {
    if (storable(res)) await cache.put(pathname, res.clone());
    return res;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {})); // 이름이 안 바뀌는 파일은 저장본을 쓰고 뒤에서 새로 받아 둔다
  return saved;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  if (request.mode === 'navigate') event.respondWith(pageFirstFromNetwork(event));
  else if (isStatic(url.pathname)) event.respondWith(staticFirstFromCache(event));
});
