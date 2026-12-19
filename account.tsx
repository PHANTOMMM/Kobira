import { sessionChanged } from "./session.mjs";
import { useEffect, useState } from "react";
import { backup, view, fmt, readBook, apply } from "./global.mjs";
import { cache, drain } from "./outbox.mjs";
import { hosted, cloudRequest, SignIn, endSession } from "./cloud/browser";
export async function rpc(action, fields = {}) {
  if (location.protocol === "file:")
    throw Error("Cloud access is unavailable in this file.");
  let response = hosted
    ? await cloudRequest({ action, ...fields })
    : await fetch("/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action, ...fields }),
        signal: AbortSignal.timeout(20000),
      });
  if (!response.ok)
    throw Object.assign(
      Error(
        response.status === 401
          ? "Sign in again"
          : response.status === 409
            ? "Conflict: review current records."
            : "Action needed. Check your account.",
      ),
      { status: response.status },
    );
  return response.json();
}
import { combine } from "./merge.mjs";
export function Login({ prompt = false }) {
  const [dismissed, hide] = useState(false);
  let [enabled, U] = useState(false);
  useEffect(() => {
    if (!hosted && location.protocol !== "file:")
      fetch("/availability", { cache: "no-store" })
        .then((x) => x.json())
        .then((x) => U(x.enabled === true))
        .catch(() => {});
  }, []);
  if (hosted && !prompt) return <SignIn />;
  if (prompt && (dismissed || (!hosted && !enabled))) return null;
  if (prompt)
    return (
      <section className="continuity">
        <p>
          Your guest records are only on this device. Sign in here, preview and
          approve the import, then wait for verification before switching devices.
        </p>
        <Login />
        <button onClick={() => hide(true)}>Not now</button>
      </section>
    );
  return (
    <details className="join">
      <summary>Sign in or create account</summary>
      {enabled ? (
        <>
          <a href="/login?method=google">Continue with Google</a>
          <a href="/login?method=email">Email link or recover access</a>
          <a href="#account">Open signed-in workspace</a>
        </>
      ) : (
        <p>
          Cloud access is unavailable. Continue as guest and export a backup
          before switching devices.
        </p>
      )}
    </details>
  );
}
export function RestoreReview({ current, snapshot }) {
  const now = view(current);
  const retained = new Set(
    view(snapshot).active.filter((e) => e.kind === "Payment").map((e) => e.id),
  );
  const missing = now.active.filter((e) => e.kind === "Payment" && !retained.has(e.id));
  if (!missing.length) return <p>No current payments will disappear.</p>;
  const jobs = new Map(now.jobs.map((j) => [j.id, j]));
  return (
    <section>
      <strong>
        {missing.length} {missing.length === 1 ? "payment" : "payments"} will disappear from active records if you restore this copy:
      </strong>
      <ul>
        {missing.map((e) => {
          const job = jobs.get(e.order);
          return (
            <li key={e.id} style={{ overflowWrap: "anywhere" }}>
              {current.people[job.c]} · {job.description} · {fmt(e.amount, e.currency, current.locale)} · {e.date}
              <br /><small>Payment ID: {e.id}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
function Stats({ book }) {
  if (!book) return <p>No saved records</p>;
  let v = view(book);
  return (
    <section>
      <strong>{book.name}</strong>
      <p>
        {book.people.length} customers · {v.jobs.filter((j) => j.due).length}{" "}
        open · {v.active.filter((e) => e.kind === "Payment").length} payments ·{" "}
        {v.expenses.length} costs ·{" "}
        {v.history.filter((e) => e.kind === "Reverse").length} corrections
      </p>
      {v.jobs.map((j) => (
        <p key={j.id}>
          {book.people[j.c]} · {j.description}:{" "}
          {fmt(j.due, j.currency, book.locale)}
        </p>
      ))}
      {v.stock.map((n, i) => (
        <p key={i}>
          {book.products[i].name}: {n / 1000} {book.products[i].unit}
        </p>
      ))}
    </section>
  );
}
export function Account({ defaults, App }) {
  let [state, S] = useState(null),
    [error, E] = useState(""),
    [verified, V] = useState(""),
    [manage, M] = useState(false),
    [guest, G] = useState(null),
    [preview, P] = useState(null),
    [sessions, D] = useState(null),
    [pending, Q] = useState(false),
    [conflict, C] = useState(null),
    [stamp, T] = useState(""),
    [busy, B] = useState(false);
  async function attempt(fn) {
    try {
      E("");
      B(true);
      await fn();
    } catch (e) {
      if (e.status === 401) S(null);
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function refresh(scope) {
    let result = await rpc("pull", { scope });
    if (result.scope !== scope && scope) throw Error("Wrong account");
    let local = await cache(result.scope, (x) => {
      if (!x.queue.length) x.book = result.book;
      return x;
    });
    S({ ...result, book: local.book });
    Q(!!local.queue.length);
    if (!local.queue.length) T(new Date().toLocaleString());
    return result;
  }
  useEffect(() => {
    function changed(e) {
      if (e.key === 'kobira-session-ended' ||
          (hosted && sessionChanged(e))) {
        document.getElementById('root')?.setAttribute('hidden', '');
        location.reload();
      }
    }
    globalThis.window?.addEventListener('storage', changed);
    attempt(() => refresh());
    return () => globalThis.window?.removeEventListener('storage', changed);
  }, []);
  let scope = state?.scope;
  useEffect(() => {
    if (!scope) return;
    let disposed = false,
      timer,
      tries = 0;
    async function run() {
      if (disposed) return;
      try {
        await drain(scope, (d) =>
          rpc("push", { scope, id: d.id, d, rev: d.rev }),
        );
        if (disposed) return;
        await refresh(scope);
        E("");
        tries = 0;
        timer = setTimeout(run, 30000);
      } catch (e) {
        if (disposed) return;
        if (e.status === 401) {
          S(null);
          E("Sign in again with the same account. Pending work stays here.");
          return;
        }
        if (e.status === 409) {
          let current = await rpc("pull", { scope });
          C(current.book);
          M(true);
          E(
            "Conflict. Compare the latest balance before entering the change again.",
          );
          return;
        }
        E(navigator.onLine ? "Action needed. Waiting to retry." : "Offline");
        if (tries++ < 5)
          timer = setTimeout(run, Math.min(30000, 1000 * 2 ** tries));
      }
    }
    function online() {
      clearTimeout(timer);
      run();
    }
    window.addEventListener("online", online);
    run();
    return () => {
      disposed = true;
      clearTimeout(timer);
      window.removeEventListener("online", online);
    };
  }, [scope, pending, state?.book?.rev]);
  if (!state)
    return (
      <div className="global">
        <section className="continuity">
          <p role="status">{error || "Checking your session…"}</p>
          <Login />
          <a href="#">Back</a>
        </section>
      </div>
    );
  async function importBook(book) {
    let data = backup(book),
      id = "import:" + JSON.parse(data).checksum;
    if (guest) {
      const current = await readBook("v3:personal");
      if (!current || backup(current) !== data) {
        G(null);
        throw Error("Guest records changed. Preview the latest copy before approving.");
      }
    }
    const expected = state.book ? combine(state.book, book) : book;
    let result = await rpc(state.book ? "merge" : "import", {
      data,
      id,
      scope,
      rev: state.book?.rev ?? 0,
      approved: true,
    });
    if (backup(result.book) !== backup(expected))
      throw Error("Import differs. Guest copy retained.");
    M(true);
    const saved = await refresh(scope);
    if (!saved.book || backup(saved.book)!==backup(expected)) throw Error('Could not verify the latest copy. Guest records retained.');
    V(`Verified ${saved.book.log.length} entries in your account. Guest records retained on this device.`);
    G(null);
  }
  let status =
    error ||
    (!navigator.onLine
      ? "Offline"
      : pending
        ? "Pending"
        : stamp
          ? "Synced · " + stamp
          : "Checking…");
  if (!manage && state.book)
    return (
      <App
        cloud={{
          scope,
          status,
          open: () => M(true),
          changed: (book) => {
            S((x) => ({ ...x, book }));
            Q(true);
          },
          book: state.book,
        }}
      />
    );
  return (
    <div className="global">
      <section className="continuity">
        <h1>Account</h1>
        <p>{status}</p>
        {verified && <p role="status">{verified}</p>}
        <p>
          Account reference {scope.slice(0, 10)}. Check the account before
          importing.
        </p>
        <fieldset disabled={busy}>
          <Stats book={state.book} />
          {!pending && (
            <>
              <button
                onClick={() =>
                  attempt(async () => {
                    V("");
                    G((await readBook("v3:personal")) || false);
                  })
                }
              >
                Preview guest import
              </button>
              {!state.book && !guest && (
                <button
                  onClick={() =>
                    attempt(() => importBook(defaults("v3:personal")))
                  }
                >
                  Start empty and keep guest records separate
                </button>
              )}
              {guest === false && <p>No guest records found.</p>}
              {guest && (
                <>
                  <h2>Guest copy</h2>
                  <Stats book={guest} />
                  {state.book && (
                    <p>
                      Check both lists. Shared histories, matching customer or
                      product names and legacy imports are blocked. Existing
                      settings stay unchanged.
                    </p>
                  )}
                  <button onClick={() => attempt(() => importBook(guest))}>
                    Approve import and retain original
                  </button>
                  <button onClick={() => G(null)}>Cancel</button>
                </>
              )}
            </>
          )}
          {conflict && (
            <>
              <h2>Latest server copy</h2>
              <Stats book={conflict} />
              <button
                onClick={() =>
                  attempt(async () => {
                    if (
                      !confirm(
                        "Archive unsynced changes on this device and reload the current balance? Re-enter approved changes manually.",
                      )
                    )
                      return;
                    await cache(scope, (x) => ({
                      ...x,
                      archive: [
                        ...(x.archive || []),
                        { queue: x.queue, book: x.book },
                      ],
                      book: conflict,
                      queue: [],
                    }));
                    C(null);
                    await refresh(scope);
                  })
                }
              >
                Archive pending copy and review latest
              </button>
            </>
          )}
          {state.book && (
            <>
              <button onClick={() => M(false)}>Open records</button>
              <h2>Recovery</h2>
              <p>
                Versioned copies after confirmed writes. Signing in does not
                undo changes.
              </p>
              {state.snapshots.map((x) => (
                <button
                  key={x.id}
                  disabled={pending}
                  onClick={() =>
                    attempt(async () => {
                      P(null);
                      P({
                        id: x.id,
                        at: x.at,
                        scope,
                        ...(await rpc("preview", { scope, snapshot: x.id })),
                        rev: state.book.rev,
                      });
                    })
                  }
                >
                  Preview {new Date(x.at).toLocaleString()}
                </button>
              ))}
              {preview && preview.scope === scope && (preview.rev !== state.book.rev ? (
                <p role="alert">Records changed. Preview the copy again before restoring.</p>
              ) : (
                <>
                  <h3>After restore · {new Date(preview.at).toLocaleString()}</h3>
                  <Stats book={preview.book} />
                  <RestoreReview current={state.book} snapshot={preview.book} />
                  <button
                    disabled={pending}
                    onClick={() =>
                      attempt(async () => {
                        if (
                          !confirm(
                            "Save a safety copy and replace current records with this version?",
                          )
                        )
                          return;
                        await rpc("restore", {
                          scope,
                          rev: preview.rev,
                          id: crypto.randomUUID(),
                          snapshot: preview.id,
                          approved: true,
                        });
                        P(null);
                        await refresh(scope);
                      })
                    }
                  >
                    Restore reviewed copy
                  </button>
                  <button onClick={() => P(null)}>Cancel</button>
                </>
              ))}
            </>
          )}
          <button
            onClick={() =>
              attempt(async () => D(await rpc("sessions", { scope })))
            }
          >
            Active sessions
          </button>
          {sessions?.list.map((x) => (
            <button
              key={x.device}
              onClick={() =>
                attempt(async () => {
                  if (
                    !confirm(
                      "Revoke access? Any pending changes will need the same account to sign in again.",
                    )
                  )
                    return;
                  await rpc("revoke", { scope, device: x.device });
                  if (x.device === sessions.current) {
                    try { localStorage.setItem('kobira-session-ended', crypto.randomUUID()); } catch {}
                    if (hosted) await endSession();
                    location.replace("/");
                    location.reload();
                  } else D(await rpc("sessions", { scope }));
                })
              }
            >
              {x.device === sessions.current ? "Sign out" : "Revoke " + x.label}
            </button>
          ))}
          <a href="#">Back to home</a>
        </fieldset>
      </section>
    </div>
  );
}
