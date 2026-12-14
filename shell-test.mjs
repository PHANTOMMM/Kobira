import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { access } from "./access.mjs";
import { DatabaseSync } from "node:sqlite";
let handler;
let server = createServer(async (req, res) => {
  if (req.url === "/" || req.url === "/sw.js") {
    res.setHeader(
      "content-type",
      req.url === "/" ? "text/html" : "text/javascript",
    );
    res.end(readFileSync(req.url === "/" ? "Kobira-3.html" : "sw.js"));
    return;
  }
  let response = await handler(new Request(origin + req.url));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
handler = await access(new DatabaseSync(":memory:"), { origin });
let b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: [...chrome.args, "--no-proxy-server"],
});
try {
  let p = await b.newPage({ viewport: { width: 360, height: 800 } });
  await p.context().route(origin + "/**", async (route) => {
    let u = route.request().url();
    if (u === origin + "/" || u === origin + "/sw.js")
      return route.fulfill({
        path: u.endsWith("js") ? "sw.js" : "Kobira-3.html",
        contentType: u.endsWith("js") ? "text/javascript" : "text/html",
      });
    let a = await handler(new Request(u));
    return route.fulfill({
      status: a.status,
      body: await a.text(),
      contentType: "application/json",
    });
  });
  await p.goto(origin);
  await p
    .getByText("Sign in or create account", { exact: true })
    .click({ timeout: 4000 });
  await p.getByText(/Cloud access is unavailable/).waitFor({ timeout: 4500 });
  console.log("PASS guest access without provider");
  if (process.argv.includes("--handlers")) {
    const check = await p.evaluate(
      async (code) => {
        const listeners = {};
        new Function("self", code)({
          location,
          addEventListener: (k, fn) => (listeners[k] = fn),
          skipWaiting: async () => {},
          clients: { claim: async () => {} },
        });
        await new Promise((resolve) =>
          listeners.install({ waitUntil: resolve }),
        );
        window.dispatchShell = (url) =>
          new Promise((resolve) => {
            let handled = false;
            listeners.fetch({
              request: {
                mode: "navigate",
                url,
                toString() {
                  return url;
                },
              },
              respondWith: (promise) => {
                handled = true;
                resolve(promise);
              },
            });
            if (!handled) resolve(null);
          });
        return (
          (await dispatchShell(location.origin + "/sync")) === null &&
          (await dispatchShell(location.origin + "/callback?code=x")) === null
        );
      },
      readFileSync("sw.js", "utf8"),
    );
    assert(check);
    await p.context().setOffline(true);
    let cached = await p.evaluate(
      async () => await (await dispatchShell(location.href)).text(),
    );
    assert.equal(cached, readFileSync("Kobira-3.html", "utf8"));
    console.log(
      "PASS worker handlers with browser Cache Storage: exact shell only, not service worker registration",
    );
  } else {
    await p.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
      null,
      { timeout: 15000 },
    );
    await p.context().setOffline(true);
    await p.reload();
    await p.getByText("Try demo", { exact: true }).click();
    await p.getByText("Type", { exact: true }).waitFor();
    console.log(
      "PASS unavailable auth has no false success, offline repeat navigation via service worker",
    );
  }
} finally {
  await b.close();
  server.close();
}
