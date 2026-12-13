// Offline-Modus: sofort aus dem Speicher, im Hintergrund die neue Version holen.
const NAME = "zehnerzauber-v1";
const DATEIEN = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const alt = await c.match(e.request, {ignoreSearch:true});
    const neu = fetch(e.request, {cache:"no-cache"}).then(a => { if (a.ok) c.put(e.request, a.clone()); return a; });
    if (alt) { e.waitUntil(neu.catch(() => {})); return alt; }
    return neu;
  }));
});
