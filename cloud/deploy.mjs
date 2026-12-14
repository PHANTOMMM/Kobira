import { build } from "esbuild";
const token = process.env.KOBIRA_BACKEND_ACCESS_TOKEN;
if (!token || process.argv[2] !== "--deploy")
  throw Error("Explicit deployment required");
const base =
    "https://api.supabase.com/v1/projects/uwyffutwnujutjndbpmo/functions",
  headers = { Authorization: "Bearer " + token };
const { outputFiles } = await build({
  entryPoints: ["cloud/edge.mjs"],
  bundle: true,
  format: "esm",
  platform: "neutral",
  write: false,
});
const body = new FormData();
body.append(
  "metadata",
  JSON.stringify({
    name: "kobira-sync",
    entrypoint_path: "index.js",
    verify_jwt: true,
  }),
);
body.append(
  "file",
  new Blob([outputFiles[0].contents], { type: "application/javascript" }),
  "index.js",
);
const res = await fetch(base + "/deploy?slug=kobira-sync", {
  method: "POST",
  headers,
  body,
});
if (!res.ok) throw Error("Deployment HTTP " + res.status);
const deployed = await res.json();
const current = await (await fetch(base + "/kobira-sync", { headers })).json();
if (
  !current.verify_jwt ||
  current.status !== "ACTIVE" ||
  current.version !== deployed.version
)
  throw Error("Deployment not verified");
console.log(
  "Verified",
  current.slug,
  current.status,
  current.version,
  "JWT required",
);
