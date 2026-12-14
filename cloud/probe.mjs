import assert from "node:assert/strict";
const ref = "uwyffutwnujutjndbpmo",
  base = `https://${ref}.supabase.co`,
  origin = "https://kobira.vercel.app";
const response = await fetch(
  `https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=false`,
  {
    headers: {
      authorization: "Bearer " + process.env.KOBIRA_BACKEND_ACCESS_TOKEN,
    },
  },
);
assert(response.ok);
const keys = await response.json();
const apikey = keys.find((k) => k.type === "publishable").api_key;
const config = await fetch(base + "/auth/v1/settings", { headers: { apikey } });
console.log("Public auth capabilities:", config.status);
if (config.ok) {
  const x = await config.json();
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
