// Server only. Mount behind HTTPS on the application origin.
import * as oidc from "openid-client";
import { Vault } from "./vault.mjs";
export async function access(
  db,
  { origin, issuer, clientId, secret, google, email },
) {
  const vault = new Vault(db),
    redirect_uri = origin + "/callback",
    pending = new Map();
  let config =
    issuer && clientId && secret && google && email
      ? await oidc.discovery(new URL(issuer), clientId, secret)
      : null;
  return async (req) => {
    const url = new URL(req.url),
      path = url.pathname,
      cookie = (name) =>
        req.headers
          .get("cookie")
          ?.split(/; */)
          .find((x) => x.startsWith("__Host-" + name + "="))
          ?.split("=")[1],
      send = (status, data, extra = {}) =>
        Response.json(data, {
          status,
          headers: {
            "cache-control": "private, no-store",
            "referrer-policy": "no-referrer",
            ...extra,
          },
        }),
      redirect = (location, name, value, age) =>
        send(
          303,
          {},
          {
            location,
            "set-cookie": `__Host-${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`,
          },
        );
    if (url.origin !== origin) return send(403, {});
    if (path === "/availability") return send(200, { enabled: !!config });
    if (path === "/login") {
      if (!config) return send(503, {});
      for (let [id, x] of pending) if (x.until < Date.now()) pending.delete(id);
      if (pending.size >= 500) return send(429, {});
      const state = oidc.randomState(),
        nonce = oidc.randomNonce(),
        verifier = oidc.randomPKCECodeVerifier();
      pending.set(state, { nonce, verifier, until: Date.now() + 600000 });
      let dest = oidc.buildAuthorizationUrl(config, {
        redirect_uri,
        scope: "openid email",
        state,
        nonce,
        prompt: "login",
        connection:
          url.searchParams.get("method") === "google" ? google : email,
        code_challenge_method: "S256",
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      });
      return redirect(dest.href, "flow", state, 600);
    }
    if (path === "/callback") {
      let state = cookie("flow"),
        x = pending.get(state);
      pending.delete(state);
      try {
        if (!x || x.until < Date.now()) throw Error();
        let token = await oidc.authorizationCodeGrant(config, url, {
          expectedNonce: x.nonce,
          expectedState: state,
          pkceCodeVerifier: x.verifier,
        });
        let c = token.claims();
        if (!c?.sub || c.email_verified !== true) throw Error();
        return redirect(
          "/#account",
          "session",
          vault.issue(
            c.iss + "|" + c.sub,
            (req.headers.get("user-agent") || "Browser").slice(0, 100),
          ),
          604800,
        );
      } catch {
        return redirect("/#expired", "flow", "", 0);
      }
    }
    if (
      path !== "/sync" ||
      req.method !== "POST" ||
      req.headers.get("origin") !== origin
    )
      return send(403, {});
    if (!cookie("session")) return send(401, {});
    try {
      const q = await req.json();
      if (!["pull", "sessions"].includes(q.action) && !q.scope)
        return send(403, {});
      return send(200, vault.handle(cookie("session"), q));
    } catch (e) {
      let status = /Sign in/.test(e.message)
        ? 401
        : /conflict/.test(e.message)
          ? 409
          : 400;
      return send(status, {
        error:
          status === 401
            ? "Sign in again"
            : status === 409
              ? "Revision conflict"
              : "Review this request",
      });
    }
  };
}
