import { GoTrueClient } from "@supabase/auth-js";
import { useState, useEffect } from "react";
const origin = "https://kobira.vercel.app",
  base = "https://uwyffutwnujutjndbpmo.supabase.co",
  apikey = __KOBIRA_PUBLIC__,
  redirectTo = origin + "/";
export const hosted = location.origin === origin;
const client =
  hosted && apikey
    ? new GoTrueClient({
        url: base + "/auth/v1",
        headers: { apikey },
        storageKey: "kobira-verified-session",
        flowType: "pkce",
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      })
    : null;
export async function finishLogin() {
  if (!hosted) return;
  const q = new URLSearchParams(location.search);
  if (!q.has("code") && !q.has("error") && !/^#error=/.test(location.hash))
    return;
  history.replaceState(null, "", "/#expired");
  if (client && q.get("code") && !q.has("error")) {
    try {
      const { data, error } = await client.exchangeCodeForSession(
        q.get("code"),
      );
      if (!error && data.session) history.replaceState(null, "", "/#account");
    } catch {}
  }
}
export async function cloudRequest(body) {
  const session = (await client?.getSession())?.data.session;
  if (!session) throw Object.assign(Error("Sign in again"), { status: 401 });
  return fetch(base + "/functions/v1/kobira-sync", {
    method: "POST",
    headers: {
      apikey,
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
}
export async function endSession() {
  const result = await client?.signOut({ scope: "local" });
  if (result?.error) throw Error("Sign-out incomplete. Reconnect and try again.");
}
async function signOutHere() {
  const scope = (await client?.getSession())?.data.session?.user.id;
  if (scope) {
    const sessions = await cloudRequest({action:'sessions',scope});
    if (sessions.ok) {
      const {current} = await sessions.json();
      if (!current) throw Error('Missing device');
      const revoked = await cloudRequest({action:'revoke',scope,device:current});
      if (!revoked.ok || !(await revoked.json()).ok) throw Error('Not revoked');
    } else if (sessions.status !== 401) throw Error('Unavailable');
  }
  await endSession();
  location.reload();
}
export function SignIn() {
  const [message, set] = useState(""),
    [busy, B] = useState(false),
    [recover, R] = useState(false),
    [providers, P] = useState(null),
    [signed, S] = useState(false);
  useEffect(() => {
    if (!client) return;
    client.getSession().then((x) => S(!!x.data.session));
    fetch(base + "/auth/v1/settings", {
      headers: { apikey },
      signal: AbortSignal.timeout(9000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => P(x?.external || {}))
      .catch(() => P({}));
  }, []);
  async function start(email) {
    B(true);
    set("");
    try {
      let { error } = email
        ? await client.signInWithOtp({
            email,
            options: { emailRedirectTo: redirectTo, shouldCreateUser: !recover },
          })
        : await client.signInWithOAuth({
            provider: "google",
            options: { redirectTo, queryParams: { prompt: "select_account" } },
          });
      if (error) {
        set(
          error.status === 429
            ? "Too many requests. Wait before trying again."
            : "Sign-in unavailable. Try again or continue as guest.",
        );
      } else if (email)
        set("Check your email. Open the link in this browser on this device.");
    } catch {
      set("Check your connection and try again.");
    } finally {
      B(false);
    }
  }
  return (
    <details className="join">
      <summary>Sign in or create account</summary>
      {signed && (
        <>
          <a href="#account">Open signed-in workspace</a>
          <button
            onClick={() => {
              if (
                confirm(
                  "Sign out? Pending changes will not sync until you sign back in to this account.",
                )
              )
                signOutHere().catch(() => set('Sign-out incomplete. Reconnect and try again before sharing this device.'));
            }}
          >
            Sign out on this device
          </button>
        </>
      )}
      {!signed && providers?.google && (
        <button disabled={busy} onClick={() => start(null)}>
          Continue with Google
        </button>
      )}
      {!signed && providers?.email && (
        <form
          className="loginForm"
          onSubmit={(e) => {
            e.preventDefault();
            start(new FormData(e.currentTarget).get("email").trim());
          }}
        >
          <label>
            Email address
            <input
              name="email"
              autoComplete="email"
              type="email"
              required
              maxLength={254}
            />
          </label>
          <button disabled={busy}>{recover ? 'Send recovery link' : 'Email me a sign-in link'}</button>
          <button type="button" disabled={busy} onClick={() => {R(!recover); set('')}}>{recover ? 'Back to sign in' : 'Recover account'}</button>
          {recover && <small>Use your existing email and open the link in this browser. If you joined with Google, choose the same Google account above.</small>}
          <small>
            Email delivery is limited. If no link arrives, check spam or continue as a guest. Guest records stay on this device.
          </small>
        </form>
      )}
      {!signed && !providers?.google && !providers?.email && (
        <p>
          {providers === null && client
            ? "Checking sign-in…"
            : "Cloud sign-in unavailable. Guest records stay on this device."}
        </p>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
