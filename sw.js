const C = "cubebld-esm-v79";
const F = ["./", "bld-filter.js", "diagnostics.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html", "main.js", "manifest.json", "scramble-worker.js", "scramble.js", "shared-ui.css", "smartcube.js", "solver-3d.js", "solver-guided.js", "solver-lp-data.js", "solver-main.js", "solver-pairs.js", "solver-scramble-track.js", "solver-stopwatch.js", "solver-trainer.js", "solver.css", "storage.js", "style.css", "timer-backup-io.js", "timer-coaching.js", "timer-dnf.js", "timer-main.js", "timer.css"];
self.addEventListener("install", (e) => {
  self.skipWaiting();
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
  const cachedExact = () => caches.match(e.request);
  const cachedOffline = () =>
    caches.match(e.request).then(
      (m) => m || caches.match(e.request, { ignoreSearch: true })
    ).then(
      (m) => m || (e.request.mode === "navigate" ? caches.match("index.html") : null)
    );
  const net = fetch(e.request, { cache: "no-cache" }).then((r) => {
    if (r && r.ok) {
      const x = r.clone();
      caches.open(C).then((c) => c.put(e.request, x));
    }
    return r;
  });
  /* Fast 2s network timeout fallback using exact version match; loose fallback only when offline */
  const fastFallback = new Promise((resolve, reject) => {
    let settled = false;
    const t = setTimeout(() => {
      cachedExact().then((m) => {
        if (!settled && m) { settled = true; resolve(m); }
      });
    }, 2000);
    net.then(
      (r) => { clearTimeout(t); if (!settled) { settled = true; resolve(r); } },
      () => {
        clearTimeout(t);
        if (!settled) {
          cachedOffline().then((m) => {
            settled = true;
            if (m) resolve(m);
            else reject(new Error("offline"));
          });
        }
      }
    );
  });
  e.respondWith(fastFallback.catch(() => Response.error()));
});
