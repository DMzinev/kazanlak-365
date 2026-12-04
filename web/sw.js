const SHELL_CACHE = "k365-shell-v2";
const MEDIA_CACHE = "k365-media-v1";
const TILE_CACHE = "k365-tiles-v1";
const MAX_TILES = 250;

const PRECACHE_URLS = [
  "/",
  "/web/styles.css",
  "/web/app.js",
  "/web/native-bridge.js",
  "/web/offline-store.js",
  "/web/bootstrap-state.js",
  "/web/precomputed-routes.json",
  "/vendor/leaflet/leaflet.css",
  "/vendor/leaflet/leaflet.js",
  "/vendor/qrcode.min.js",
  "/vendor/jsQR.min.js",
  "/icon.svg",
  "/manifest.json",
  "/images/passport-emblem.png",
  "/images/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((u) => cache.add(u).catch(() => null))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const valid = new Set([SHELL_CACHE, MEDIA_CACHE, TILE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !valid.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

async function trimTileCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_TILES) {
      const overflow = keys.length - MAX_TILES;
      for (let i = 0; i < overflow; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch {
    // ignore trim failure
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept or cache API or /download redirect endpoints
  if (
    url.origin === location.origin &&
    (url.pathname.startsWith("/api/") || url.pathname === "/download" || url.pathname.startsWith("/download/"))
  ) {
    return;
  }

  // OpenStreetMap tile cache (bounded cache-first with background refresh)
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone());
              trimTileCache(cache);
            }
            return res;
          })
          .catch(() => cached);
        return cached || netPromise;
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Navigation requests: network-first, fallback to cached offline shell
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put("/", copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match("/") || Response.error())
    );
    return;
  }

  // Static media assets: cache-first + background refresh
  if (
    url.pathname.startsWith("/photos/") ||
    url.pathname.startsWith("/badges/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname.startsWith("/vendor/") ||
    url.pathname.startsWith("/web/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/manifest.json"
  ) {
    const cacheName =
      url.pathname.startsWith("/photos/") || url.pathname.startsWith("/badges/")
        ? MEDIA_CACHE
        : SHELL_CACHE;
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        const cached = await cache.match(req);
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
  }
});
