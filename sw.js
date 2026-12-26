const CACHE_NAME = "gkk-cache-v1";
const ASSETS = [
  "index.html", "index.css",
  "menu.html", "menu.css",
  "billing.html", "billing.css",
  "profile.html", "profile.css",
  "admin.html", "admin.css",
  "app.js", "manifest.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
});

self.addEventListener("fetch", (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});