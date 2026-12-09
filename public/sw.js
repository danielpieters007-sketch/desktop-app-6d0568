// Service worker: lets the installed De Keur app open and work fully offline.
// Bump CACHE_VERSION whenever the cached file list changes.
const CACHE_VERSION = "dekeur-v2";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/sync-config.js",
  "/app-sync.js",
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
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // Pages: try the network first so updates show up, fall back to the cached app offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok) {
            const copy = res.clone();
            const cacheCopy = copy.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put("/", cacheCopy));

            const text = await res.clone().text();
            if (text.includes("app-sync.js") && text.includes("sync-config.js")) {
              return res;
            }
            const injected = text.replace("</body>", '<script src="/sync-config.js"></script><script src="/app-sync.js"></script></body>');
            return new Response(injected, {
              status: res.status,
              statusText: res.statusText,
              headers: res.headers
            });
          }
          return res;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Static files: serve from cache instantly, refresh in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
