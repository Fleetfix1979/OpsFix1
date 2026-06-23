// Minimal service worker required for PWA installability.
// Intentionally does NOT cache responses: it lets every request pass through
// to the network untouched, so auth and API calls always stay fresh.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // No-op: do not call event.respondWith, so the browser handles the
  // request normally. Presence of this handler satisfies installability.
});
