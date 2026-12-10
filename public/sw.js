// Service worker: lets the installed De Keur app open and work fully offline.
// Bump CACHE_VERSION whenever the cached file list changes.
const CACHE_VERSION = "dekeur-v3";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/workspace-sync.js",
  "/data-format.js",
  "/identity-client.js",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  // Pages: try the network first so updates show up, fall back to the cached app offline.
  if (req.mode === "navigate" && ["/", "/index.html"].includes(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok) await caches.open(CACHE_VERSION).then(cache => cache.put("/", res.clone())).catch(() => {});
          return res;
        })
        .catch(async () => (await caches.match("/", { cacheName: CACHE_VERSION })) || Response.error())
    );
    return;
  }

  if (!APP_SHELL.includes(url.pathname)) return;

  // Static files: serve from cache instantly, refresh in the background.
  const store = caches.open(CACHE_VERSION);
  const network = fetch(req).then(async response => {
    if (response.ok) await store.then(cache => cache.put(req, response.clone())).catch(() => {});
    return response;
  }).catch(() => Response.error());
  event.waitUntil(network);
  event.respondWith(store.then(cache => cache.match(req)).then(cached => cached || network));
});
