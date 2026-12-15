import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
let events = {},
  self = {
    location: { origin: "https://kobira.vercel.app" },
    addEventListener: (k, f) => (events[k] = f),
  };
vm.runInNewContext(fs.readFileSync("sw.js", "utf8"), {
  self,
  URL,
  Response,
  crypto,
  setTimeout: () => {},
});
let form = new FormData();
form.append("text", "test chat");
form.append("files", new Blob(["receipt"]), "image.png");
let url = self.location.origin + "/receive",
  result;
events.fetch({
  request: new Request(url, { method: "POST", body: form }),
  respondWith: (r) => (result = r),
});
let redirect = await result;
assert.equal(redirect.status, 303);
let id = new URL(redirect.headers.get("location")).hash.slice(8);
assert.equal(id.length, 36);
let take = () => {
  let value;
  events.message({
    data: { take: id },
    ports: [{ postMessage: (x) => (value = x) }],
  });
  return value;
};
let data = take();
assert.equal(data.text, "test chat");
assert.equal(data.files.length, 1);
assert.equal(take(), null);
console.log("PASS private one-time share transfer");
