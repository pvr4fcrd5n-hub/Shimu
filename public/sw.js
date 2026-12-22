/*
 * Shimu service worker: the game opens with no connection after the first visit, and a new build
 * replaces the old one without anybody clearing caches.
 *
 *  - install: download every file of this build (asset-list.json, written by the build) into the
 *    cache. If one is missing the install fails and is tried again later, so an installed worker
 *    always has a complete game.
 *  - the page and the content/remote JSON: network first with a short wait (an update or a new
 *    study pack shows up as soon as there is a connection), cache when the network is slow or gone.
 *  - files under assets/ carry a hash in their name: cache first, they never change.
 *  - a new worker waits until the old page is closed, or until the page says 'activate' at a moment
 *    it can restart (see src/app/offline.ts). Only then are the old build's files removed.
 *
 *  - the recorded voices (`voces/`, docs/VOICES.md) are not files of the build: they have a cache of their
 *    own that no update touches. A recording is kept when it is first heard (cache first, its name carries
 *    a hash); their list is network first. The page drops the ones the list no longer has.
 *
 *  - the natural voice (`voz/`, docs/VOICES.md): the page downloads it into a cache of its own when a parent
 *    asks, and no update touches that either. Its files are answered from there first and are never kept by
 *    this worker; their list always comes from the network.
 *
 *  - the family cloud (`api/…`) is never touched: its answers always come from the network and are
 *    never stored on the device.
 *
 * Same origin only, GET only, no analytics, no third-party requests.
 */
const BUILD = '__SHIMU_BUILD__';
const CACHE = 'shimu-v1';
const VOICES = 'shimu-voces-v1'; // the same name is in src/audio/clipSet.ts
const VOZ = 'shimu-voz-v1'; // the same name is in src/audio/vozFiles.ts
const LIST = 'asset-list.json';
const PAGE_WAIT_MS = 3500;
const DATA_WAIT_MS = 2500;

const at = path => new URL(path, self.registration.scope).href;
const SHELL = at('./');
const sameOrigin = res => res.ok && new URL(res.url).origin === self.location.origin;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const listRes = await fetch(at(LIST), { cache: 'no-store' });
    if (!sameOrigin(listRes)) throw new Error('shimu: no asset list');
    const list = await listRes.clone().json();
    await Promise.all(list.files.map(async file => {
      const url = at(file);
      if (file.startsWith('assets/') && (await cache.match(url))) return; // hashed name: already right
      const res = await fetch(url, { cache: 'no-cache' });
      if (!sameOrigin(res)) throw new Error('shimu: missing ' + file);
      await cache.put(url, res);
    }));
    const shell = await fetch(SHELL, { cache: 'no-cache' });
    if (!sameOrigin(shell)) throw new Error('shimu: no page');
    await cache.put(SHELL, shell);
    await cache.put(at(LIST), listRes);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const listed = await cache.match(at(LIST));
    if (listed) {
      const keep = new Set((await listed.json()).files.map(at));
      const assets = at('assets/');
      for (const req of await cache.keys()) {
        if (req.url.startsWith(assets) && !keep.has(req.url)) await cache.delete(req);
      }
    }
    // answers of the family cloud that an earlier build stored by mistake: they hold a family's data
    for (const req of await cache.keys()) {
      if (/\/api\//.test(new URL(req.url).pathname)) await cache.delete(req);
      // recordings that an earlier worker, which did not know them, put among the game's files
      if (req.url.startsWith(at('voces/')) || req.url.startsWith(at('voz/'))) await cache.delete(req);
    }
    for (const key of await caches.keys()) {
      // older builds of this game, and the caches of the study site that lived at this address before it
      if ((key.startsWith('shimu-') && ![CACHE, VOICES, VOZ].includes(key)) || key.startsWith('club-')) await caches.delete(key);
    }
    await self.clients.claim();
    for (const client of await self.clients.matchAll({ type: 'window' })) {
      client.postMessage({ shimu: 'build', build: BUILD });
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate') self.skipWaiting();
});

const wait = ms => new Promise(resolve => setTimeout(() => resolve(null), ms));

/** Fresh copy when the network answers in time, else the stored one; the store is refreshed either way. */
async function networkFirst(event, key, ms, name = CACHE) {
  const cache = await caches.open(name);
  const stored = await cache.match(key);
  const fresh = fetch(event.request).then(async res => {
    if (sameOrigin(res)) await cache.put(key, res.clone());
    return res;
  });
  if (!stored) return fresh;
  event.waitUntil(fresh.catch(() => undefined));
  const res = await Promise.race([fresh.catch(() => null), wait(ms)]);
  return res && res.ok ? res : stored;
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request.url);
  if (stored) return stored;
  const res = await fetch(request);
  if (sameOrigin(res)) await cache.put(request.url, res.clone());
  return res;
}

/** A recording: kept once heard. A device with no room left still plays it. */
async function voice(key, request) {
  const cache = await caches.open(VOICES);
  const stored = await cache.match(key);
  if (stored) return stored;
  const res = await fetch(request);
  if (sameOrigin(res) && res.status === 200) {
    try { await cache.put(key, res.clone()); } catch { /* full: it is only not kept */ }
  }
  return res;
}

/** A file of the natural voice: only the page keeps it. */
async function natural(key, request) {
  const stored = (await caches.has(VOZ)) && (await (await caches.open(VOZ)).match(key));
  return stored || fetch(request);
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(event.request.url);
  const fresh = fetch(event.request).then(async res => {
    if (sameOrigin(res)) await cache.put(event.request.url, res.clone());
    return res;
  });
  if (!stored) return fresh;
  event.waitUntil(fresh.catch(() => undefined));
  return stored;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const path = url.pathname;
  const plain = url.origin + path; // the stored copy does not depend on ?flags
  if (path.endsWith('/' + LIST) || path.endsWith('/sw.js')) return; // always straight from the network
  if (plain === at('voz/index.json')) return; // what the site has now, not what this device keeps
  if (/\/api\//.test(path)) return; // the family cloud: always the network, never stored
  if (request.mode === 'navigate') {
    const isShell = plain === SHELL || plain === SHELL + 'index.html';
    event.respondWith(networkFirst(event, isShell ? SHELL : plain, PAGE_WAIT_MS));
  } else if (plain.startsWith(at('voces/'))) {
    event.respondWith(plain.endsWith('.mp3') ? voice(plain, request) : networkFirst(event, plain, DATA_WAIT_MS, VOICES));
  } else if (plain.startsWith(at('voz/'))) {
    event.respondWith(natural(plain, request));
  } else if (/\/(content|remote)\//.test(path)) {
    event.respondWith(networkFirst(event, plain, DATA_WAIT_MS));
  } else if (/\/assets\//.test(path)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(event));
  }
});
