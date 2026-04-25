// ============================================================
// A tiny service worker that makes this app installable
// and lets it load when the user is offline.
// ============================================================

// Bump this version string whenever you change the cached files.
const CACHE_NAME = "today-in-history-v6";

// Files we want available offline (the "app shell").
const APP_SHELL = [
  "/",
  "/index.html",
  "/src/styles.css",
  "/src/app.js",
  "/manifest.webmanifest",
  "/icon.svg",
];

// On install: cache the app shell so the page works offline.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

// On activate: delete any old caches from previous versions,
// then ask any open pages to reload so they get the fresh files.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();

      // Tell every open tab to reload itself.
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        client.postMessage({ type: "SW_UPDATED" });
      }
    })()
  );
});

// On fetch: try the network first, fall back to the cache.
// This way the page is always fresh when online,
// but still works when the user is offline.
self.addEventListener("fetch", (event) => {
  // Only handle GET requests.
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Don't cache requests to other origins (like the Wikipedia API).
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Save a copy in the cache for next time.
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((r) => r || caches.match("/")))
  );
});
