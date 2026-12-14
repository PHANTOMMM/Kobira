import { sync } from "./sync.mjs";
const url = Deno.env.get("SUPABASE_URL"),
  service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "https://kobira.vercel.app",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const reply = (status, x = {}) => Response.json(x, { status, headers });
  if (origin && origin !== headers["Access-Control-Allow-Origin"])
    return reply(403);
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return reply(401);
  try {
    const res = await fetch(url + "/auth/v1/user", {
      headers: { authorization: auth, apikey: service },
    });
    if (!res.ok) return reply(res.status >= 500 ? 503 : 401);
    const user = await res.json();
    if (!user.id || !user.email_confirmed_at || user.is_anonymous)
      return reply(401);
    const claims = JSON.parse(
      atob(auth.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    if (claims.sub !== user.id || !claims.session_id) return reply(401);
    if (Number(req.headers.get("content-length")) > 20000000) return reply(413);
    const q = await req.json();
    const data = await sync(q, user.id, async (args) => {
      const result = await fetch(url + "/rest/v1/rpc/kobira_sync", {
        method: "POST",
        headers: {
          apikey: service,
          authorization: "Bearer " + service,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_owner: user.id,
          p_device: claims.session_id,
          q: {
            ...args,
            label: req.headers.get("user-agent")?.slice(0, 100) || "Browser",
          },
        }),
      });
      if (!result.ok) throw Error("database");
      return result.json();
    });
    return reply(200, data);
  } catch (e) {
    return reply(
      { conflict: 409, revoked: 401, "wrong account": 403, database: 503 }[
        e.message
      ] || (e instanceof TypeError ? 503 : 400),
    );
  }
});
