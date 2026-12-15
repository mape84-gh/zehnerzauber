// Offline-Modus: mit Netz immer die neueste Version, ohne (oder bei lahmem) Netz aus dem Speicher; Aufnahmen einmal laden.
const NAME = "zehnerzauber-v13", STIMME = "zehnerzauber-stimme-1";
const DATEIEN = ["./", "index.html", "stimme.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png",
  "arcade/arcade.css", "arcade/geld.js", "arcade/spiele.js", "arcade/raubkatze.js", "arcade/arcade.js", "arcade/abgleich.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(DATEIEN.map(d => new Request(d, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n !== NAME && n !== STIMME).map(n => caches.delete(n)))).then(() => self.clients.claim())));

// Safari holt Audio in Teilstücken (Range) und erwartet dann die Antwort 206.
async function teilstueck(antwort, bereich) {
  const daten = await antwort.arrayBuffer(), m = /bytes=(\d+)-(\d*)/.exec(bereich);
  const von = Number(m[1]), bis = m[2] ? Math.min(Number(m[2]), daten.byteLength - 1) : daten.byteLength - 1;
  return new Response(daten.slice(von, bis + 1), {status:206, headers:{"Content-Type":"audio/mpeg",
    "Content-Range":`bytes ${von}-${bis}/${daten.byteLength}`, "Content-Length":String(bis - von + 1), "Accept-Ranges":"bytes"}});
}

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith(".mp3")) {
    e.respondWith((async () => {
      const c = await caches.open(STIMME);
      let a = await c.match(url.href);
      if (!a) { a = await fetch(url.href); if (!a.ok) return a; await c.put(url.href, a.clone()); }
      const bereich = e.request.headers.get("range");
      return bereich ? teilstueck(a, bereich) : a;
    })());
    return;
  }
  e.respondWith(caches.open(NAME).then(async c => {
    const alt = await c.match(e.request, {ignoreSearch:true});
    const neu = fetch(e.request, {cache:"no-cache"}).then(a => { if (a.ok) c.put(e.request, a.clone()); return a; });
    if (!alt) return neu;
    e.waitUntil(neu.catch(() => {}));
    const spaeter = new Promise(f => setTimeout(f, 3000, alt));
    return Promise.race([neu.then(a => a.ok ? a : alt, () => alt), spaeter]);
  }));
});
