const C = "cubebld-esm-v52";
const F = ["./", "bld-filter.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html", "main.js", "manifest.json", "scramble-worker.js", "scramble.js", "smartcube.js", "solver-lp-data.js", "solver-main.js", "solver-stopwatch.js", "solver.css", "solver.html", "storage.js", "style.css", "timer-coaching.js", "timer-main.js", "timer.css", "timer.html"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(C).then((c) => c.addAll(F)));
});
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((k) => Promise.all(k.filter((n) => n.startsWith("cubebld-") && n !== C).map((n) => caches.delete(n))))
      .then(() => clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(registration.scope)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const x = r.clone();
          caches.open(C).then((c) => c.put(e.request, x));
        }
        return r;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then(
          (m) => m || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error())
        )
      )
  );
});
