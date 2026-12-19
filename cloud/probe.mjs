import assert from "node:assert/strict";
const ref = "uwyffutwnujutjndbpmo",
  base = `https://${ref}.supabase.co`,
  origin = "https://kobira.vercel.app";
const response = await fetch(origin + '/');
assert(response.ok);
const keys = new Set((await response.text()).match(/sb_publishable_[a-zA-Z0-9_-]+/g));
assert.equal(keys.size,1);
const [apikey]=keys;
const config = await fetch(base + "/auth/v1/settings", { headers: { apikey } });
console.log("Public auth capabilities:", config.status);
assert(config.ok);
if (config.ok) {
  const x = await config.json();
  assert(x.external.google && x.external.email && !x.mailer_autoconfirm);
  console.log({
    google: x.external.google,
    email: x.external.email,
    emailVerification: !x.mailer_autoconfirm,
  });
}
const url = base + "/functions/v1/kobira-sync";
const options = await fetch(url, {
  method: "OPTIONS",
  headers: { origin, "access-control-request-method": "POST" },
});
console.log(
  "CORS",
  options.status,
  options.headers.get("access-control-allow-origin"),
);
const r = await fetch(url, {
  method: "POST",
  headers: { origin, apikey, "content-type": "application/json" },
  body: JSON.stringify({ action: "pull" }),
});
console.log("No login", r.status);
assert.equal(r.status, 401);
assert.equal(options.headers.get("access-control-allow-origin"), origin);
