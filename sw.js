// Service worker de King of Gamers TCG.
// Sube el número de VERSION cuando quieras forzar que todos descarguen archivos nuevos.
const VERSION = "kog-v10";
const BASE = ["./", "index.html", "manifest.webmanifest", "fondo.css", "logo.jpg", "wordmark.webp", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.startsWith("/api/")) return; // el pago nunca se guarda en caché

  // Página: primero la red (así los precios nuevos llegan), y si no hay internet, la copia guardada.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(r => { const copia = r.clone(); caches.open(VERSION).then(c => c.put("index.html", copia)); return r; })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Fotos y demás archivos: copia guardada al tiro y se actualiza en segundo plano.
  e.respondWith(
    caches.match(req).then(hit => {
      const red = fetch(req).then(r => {
        if (r && r.ok) { const copia = r.clone(); caches.open(VERSION).then(c => c.put(req, copia)); }
        return r;
      }).catch(() => hit);
      return hit || red;
    })
  );
});
