/* LumaLayer service worker — generated at build time. Do not edit dist/sw.js directly. */
const VERSION = "6532d5e9bf";
const CORE = [{"url":"./assets/heic-Byv6pMRE.js","size":1352103},{"url":"./assets/index-C9Nop6Yv.css","size":37376},{"url":"./assets/index-Xfw5WfIP.js","size":169189},{"url":"./assets/mediapipe-wxSNdiKj.js","size":153124},{"url":"./assets/ort-BE1dXMfd.js","size":51141},{"url":"./assets/rolldown-runtime-C_36Fl_j.js","size":980},{"url":"./icons/apple-touch-icon.png","size":16406},{"url":"./icons/favicon-32.png","size":1789},{"url":"./icons/icon-192.png","size":17657},{"url":"./icons/icon-512.png","size":52680},{"url":"./icons/maskable-512.png","size":55140},{"url":"./index.html","size":4706},{"url":"./manifest.webmanifest","size":830}];
const RUNTIME = [{"url":"./mediapipe/vision_wasm_internal.js","size":336883},{"url":"./mediapipe/vision_wasm_internal.wasm","size":14754812},{"url":"./models/face-parser-q8.onnx","size":13399055},{"url":"./models/face_landmarker.task","size":3758596},{"url":"./models/hand_landmarker.task","size":7819105},{"url":"./models/human-parser-q8.onnx","size":28837959},{"url":"./models/pose_landmarker_full.task","size":9398198},{"url":"./models/ppmatting-human.onnx","size":35947281},{"url":"./ort/ort-wasm-simd-threaded.mjs","size":24738},{"url":"./ort/ort-wasm-simd-threaded.wasm","size":14848852}];
const ALL = CORE.concat(RUNTIME);
const RUNTIME_URLS = new Set(RUNTIME.map(function (x) { return x.url; }));
const CACHE = 'luma-layer-' + VERSION;
const NAV_TIMEOUT_MS = 3500;
const OFFLINE_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#0c0d10;color:#f2efe8;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center"><div><h2>当前处于离线状态</h2><p style="color:#9b9eaa">请联网打开一次光栈以缓存应用，然后即可离线使用。</p></div></body>';
let prefetching = false;

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(function (x) { return new Request(x.url, { cache: 'reload' }); }));
    await self.skipWaiting();
  })());
});

async function migrateRuntimeInto(cache) {
  // Carry unchanged runtime assets (models / wasm) over from older versioned caches before they are deleted.
  const keys = await caches.keys();
  const olds = keys.filter(function (k) { return k.indexOf('luma-layer-') === 0 && k !== CACHE; });
  for (let oi = 0; oi < olds.length; oi++) {
    let old = null;
    try { old = await caches.open(olds[oi]); } catch (e) { continue; }
    for (let i = 0; i < RUNTIME.length; i++) {
      const item = RUNTIME[i];
      try {
        if (await cache.match(item.url, { ignoreSearch: true })) continue;
        const hit = await old.match(item.url, { ignoreSearch: true });
        if (!hit) continue;
        const len = Number(hit.headers.get('content-length') || 0);
        if (len && len !== item.size) continue; // file changed between builds: fetch the fresh copy instead
        await cache.put(item.url, hit);
      } catch (e) { /* skip this asset */ }
    }
    try { await caches.delete(olds[oi]); } catch (e) { /* ignore */ }
  }
}

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    try { await migrateRuntimeInto(cache); } catch (e) { /* ignore */ }
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k.indexOf('luma-layer-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(handleFetch(req));
});

async function fetchNavigation(req) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* ignore */ } }, NAV_TIMEOUT_MS);
  try {
    return await fetch(req, { cache: 'no-cache', signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function handleFetch(req) {
  const cache = await caches.open(CACHE);
  if (req.mode === 'navigate') {
    // Online: network-first with a short timeout so a freshly deployed index.html (new asset hashes) is picked up at once.
    // Offline / timeout / error / bad status: fall back to the latest cached shell (install copy or last online navigation).
    try {
      const res = await fetchNavigation(req);
      if (res && res.ok) {
        cache.put('./index.html', res.clone()).catch(function () { /* ignore */ });
        return res;
      }
    } catch (e) { /* offline or timeout -> cached shell */ }
    const cached = await cache.match('./index.html', { ignoreSearch: true });
    if (cached) return cached;
    return new Response(OFFLINE_HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  const cached = await cache.match(req, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(function () { /* ignore */ });
    return res;
  } catch (e) {
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

async function computeStatus() {
  const cache = await caches.open(CACHE);
  let cachedBytes = 0, done = 0, totalBytes = 0;
  const missing = [];
  for (let i = 0; i < ALL.length; i++) {
    const item = ALL[i];
    totalBytes += item.size;
    const hit = await cache.match(item.url, { ignoreSearch: true });
    if (hit) { done++; cachedBytes += item.size; } else { missing.push(item.url); }
  }
  const runtimeMissing = missing.filter(function (u) { return RUNTIME_URLS.has(u); });
  return {
    version: VERSION,
    done: done,
    total: ALL.length,
    cachedBytes: cachedBytes,
    totalBytes: totalBytes,
    ready: missing.length === 0,
    prefetching: prefetching,
    missing: runtimeMissing
  };
}

async function broadcastStatus() {
  const st = await computeStatus();
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (let i = 0; i < clients.length; i++) clients[i].postMessage({ type: 'STATUS', payload: st });
  return st;
}

async function prefetchAll() {
  if (prefetching) return;
  prefetching = true;
  try {
    const cache = await caches.open(CACHE);
    await broadcastStatus();
    for (let i = 0; i < ALL.length; i++) {
      const item = ALL[i];
      const hit = await cache.match(item.url, { ignoreSearch: true });
      if (hit) continue;
      try {
        const res = await fetch(item.url, { cache: 'reload' });
        if (res && res.ok) await cache.put(item.url, res);
      } catch (e) { /* keep going; next status shows what is still missing */ }
      await broadcastStatus();
    }
  } finally {
    prefetching = false;
    await broadcastStatus();
  }
}

self.addEventListener('message', function (event) {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  if (data.type === 'GET_STATUS') {
    event.waitUntil((async function () {
      const st = await computeStatus();
      if (port) port.postMessage({ type: 'STATUS', payload: st });
      else if (event.source) event.source.postMessage({ type: 'STATUS', payload: st });
    })());
  } else if (data.type === 'PREFETCH') {
    event.waitUntil(prefetchAll());
  } else if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
