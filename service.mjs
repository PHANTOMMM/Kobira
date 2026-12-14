import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { access } from "./access.mjs";
import { pathToFileURL } from "node:url";
export async function listen(db, options, path) {
  const handle = await access(db, options),
    html = readFileSync(new URL("./Kobira-3.html", import.meta.url)),
    worker = readFileSync(new URL("./sw.js", import.meta.url));
  let server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Cache-Control", "no-store");
    try {
      let url = new URL(req.url, options.origin),
        p = url.pathname;
      if (url.origin !== options.origin) return res.writeHead(403).end();
      if (req.method === "GET" && (p === "/" || p === "/sw.js"))
        return res
          .writeHead(200, {
            "Content-Type":
              p === "/" ? "text/html; charset=utf-8" : "application/javascript",
            "Cache-Control": "no-cache",
          })
          .end(p === "/" ? html : worker);
      if (!(
        (req.method === "GET" &&
          ["/availability", "/login", "/callback"].includes(p)) ||
        (req.method === "POST" && p === "/sync")
      ))
        return res.writeHead(404).end();
      let bytes = 0,
        chunks = [];
      for await (let c of req) {
        bytes += c.length;
        if (bytes > 24000000) return res.writeHead(413).end();
        chunks.push(c);
      }
      let r = await handle(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: bytes ? Buffer.concat(chunks) : undefined,
        }),
      );
      res
        .writeHead(r.status, Object.fromEntries(r.headers))
        .end(await r.text());
    } catch {
      res.writeHead(400).end();
    }
  });
  return new Promise((ok, no) =>
    server.once("error", no).listen(path, () => ok(server)),
  );
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  process.umask(0o077);
  const e = process.env;
  if (
    !e.KOBIRA_DB ||
    !e.KOBIRA_SOCKET ||
    new URL(e.KOBIRA_ORIGIN).protocol !== "https:"
  )
    throw Error("Provide private database, socket and HTTPS origin");
  await listen(
    new DatabaseSync(e.KOBIRA_DB),
    {
      origin: e.KOBIRA_ORIGIN,
      issuer: e.OIDC_ISSUER,
      clientId: e.OIDC_CLIENT_ID,
      secret: e.OIDC_CLIENT_SECRET,
      google: e.OIDC_GOOGLE,
      email: e.OIDC_EMAIL,
    },
    e.KOBIRA_SOCKET,
  );
}
