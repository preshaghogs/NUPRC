const VERSION = 'nuprc-minute-v2';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;
const MODEL = 'nuprc-minute-model-cache';
const CORE = ['./', './index.html', './manifest.json', './icon.svg', './guide.html', './sw.js'];
const MAX_RUNTIME_ENTRIES = 300;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(CORE);
    // Cache every generated JS/CSS/WASM asset so the whole app bundle remains available offline.
    try {
      const manifestUrl = new URL('./precache-manifest.json', self.registration.scope);
      const manifestResponse = await fetch(manifestUrl).catch(() => null);
      const manifest = manifestResponse?.ok ? await manifestResponse.json() : { assets: [] };
      if (manifestResponse?.ok) await cache.put(manifestUrl, manifestResponse.clone());
      for (const asset of manifest.assets || []) {
        try { await cache.add(new URL(`./${asset}`, self.registration.scope).href); }
        catch (error) { console.info('Optional build asset could not be cached:', asset, error); }
      }
    } catch (error) { console.info('Build asset manifest is not available yet.', error); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('nuprc-minute-') && ![SHELL, RUNTIME, MODEL, 'nuprc-minute-v1-model'].includes(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isModelRequest(url) {
  return /huggingface.co|hf.co|cdn-lfs|xethub.hf/.test(url.hostname);
}
async function trimCache(cache, limit) {
  const keys = await cache.keys();
  if (keys.length > limit) await Promise.all(keys.slice(0, keys.length - limit).map(key => cache.delete(key)));
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (isModelRequest(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(MODEL);
      const saved = await cache.match(request);
      if (saved) return saved;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') {
          try { await cache.put(request, response.clone()); } catch (error) { console.warn('Model cache write failed', error); }
        }
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(RUNTIME);
          await cache.put(request, response.clone());
          await trimCache(cache, MAX_RUNTIME_ENTRIES);
        }
        return response;
      } catch (error) {
        if (request.mode === 'navigate') {
          const shell = await caches.open(SHELL);
          return await shell.match('./index.html') || Response.error();
        }
        throw error;
      }
    })());
  }
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
