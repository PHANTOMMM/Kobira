const shell = "kobira-shell-inbox-2",
  incoming = new Map();
self.addEventListener("message", (e) => {
  let id = e.data?.take;
  if (typeof id !== "string" || !e.ports[0]) return;
  let item = incoming.get(id);
  incoming.delete(id);
  e.ports[0].postMessage(item && item.until > Date.now() ? item.data : null);
});
async function receive(r) {
  const redirect = (hash) =>
    Response.redirect(self.location.origin + "/#shared-" + hash, 303);
  if (Number(r.headers.get("content-length")) > 51000000 || incoming.size >= 3)
    return redirect("invalid");
  try {
    const data = await r.formData(),
      files = data.getAll("files"),
      text =
        [data.get("text"), data.get("url")]
          .filter((x) => typeof x === "string")
          .join("\n") || String(data.get("title") || "");
    if (
      files.length > 5 ||
      files.some((f) => !f.size || f.size > 10000000) ||
      text.length > 100000 ||
      (!text && !files.length)
    )
      return redirect("invalid");
    let id = crypto.randomUUID();
    incoming.set(id, { data: { files, text }, until: Date.now() + 60000 });
    setTimeout(() => incoming.delete(id), 60000);
    return redirect(id);
  } catch {
    return redirect("invalid");
  }
}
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
    u.origin === self.location.origin &&
    u.pathname === "/receive" &&
    e.request.method === "POST"
  ) {
    e.respondWith(receive(e.request));
    return;
  }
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
