const shell = "kobira-shell-submission-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      await cache.add(
        new Request("/", { cache: "reload", credentials: "omit" }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  let u = new URL(e.request.url);
  if (
    e.request.mode === "navigate" &&
    u.origin === self.location.origin &&
    u.pathname === "/" &&
    !u.search
  )
    e.respondWith(
      fetch(e.request).catch(async () => (await caches.open(shell)).match("/")),
    );
});
